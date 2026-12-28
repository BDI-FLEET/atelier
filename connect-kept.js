/* atelier connect · what the run the Atelier app started keeps in the app's store (connect-store.js) in place of files: this
 * computer's key for the line, its sign-in there, and the key its state is sealed with (connect-state.js appHolds). The
 * run holds the three in memory while it lasts; ssh signs by the run's own agent (connect-agent.js) and the pipe is dialled
 * by the run itself (connect-pipe.js relayHere), so no other program is handed one.
 *
 * Files of a run before the app kept them (machine-key/<host>/, the host's entry in line-signins, its entry in machine.json
 * with seal.key) are moved in once, where the store holds nothing of this host yet and only on her press on Connect, since
 * any program of hers could have written them: each secret is put, read back and compared, the seal last, and only then is
 * any file removed. A step that fails leaves every file, said in one line, and the run goes on with them; the next start
 * tries again. seal.key stays, for the others, where machine.json holds another host's entry: this one is then sealed with
 * a new key.
 *
 * Where the store holds this host, a file never takes the place of what it holds, whoever wrote it: an older version of
 * this program, or any program of this user. It is left as it is and said in one line; only those with the very key
 * the store holds, as a move cut short leaves them, are its own, and are removed: with no state yet the move is finished
 * from them first, on her press again, since a copy of that key file made before the move opens the way to any state
 * written beside it. The seal without the state it seals, or a state that is not sealed with it, is of no use: both are
 * begun anew and the sign-in is let go, said in one line, so she approves this computer again.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KEY_COMMENT, KEY_SAYS, keptKey, keyPlace } from './connect-key.js';
import { keyOfSeed, seedIn, SEED_BYTES } from './connect-agent.js';
import { SECRETS } from './connect-store.js';
import { hostName } from './connect-line.js';
import { APP_SAYS } from './connect-app.js';
import { forgetLineSignin, lineSigninAt, signinIn, SIGNIN_FILE } from './connect-signin.js';
import { appForgotten, appHolds, appPlace, appSealed, byApp, changeEntry, fileEntryForgotten, movedToApp, othersInFile, ranInFile, sealKey, sealKeyIdle, sealKeyPath } from './connect-state.js';
import { RUN_SEAL_KEY_BYTES } from './limits.js';

export const KEPT_SAYS = Object.freeze({
  otherBack: 'it gave back something else than it was given',
  left: (why) => `Atelier goes on with its files on this Mac: ${why}`,
  found: (name, folder) => `Files of an older Atelier for ${name} lie unused in ${folder}. Remove them once no older Atelier runs here.`,
  joined: (person, agent) => `The files found on this Mac joined it to ${agent} as ${person}. If that is not you and your agent, press Disconnect.`,
  anew: (name) => `What Atelier kept for ${name} on this Mac was not whole, so you approve this Mac again.`,
  otherApp: (name, folder) => `This Atelier app has no way into the Mac's Keychain, where this computer's key and sign-in for ${name} are kept, so nothing was connected and nothing changed: open the Atelier app downloaded from your Profile page. If you want to do without it, remove the folder ${folder}, and this computer is approved again.`,
  key: "This computer's key",
  seal: 'The key this computer seals its settings with',
  notKept: (what, why) => `${what} could not be kept: ${why}. Unlock your keychain, then press Connect again.`,
  notRead: (why) => `What this computer keeps in the Mac's Keychain could not be read, so nothing was connected: ${why}. Press Connect to try again.`,
  signinLost: (why) => `You approve this Mac again at the next start: ${why}`,
});

/* A path under her home as `~/…`, any other as it is. */
const underHome = (p) => (p.startsWith(`${os.homedir()}/`) ? `~${p.slice(os.homedir().length)}` : p);

/* `bytes` put in the store as `secret`, read back and compared: → null, or why not. */
async function putWhole(store, secret, bytes) {
  try {
    await store.put(secret, bytes);
    return (await store.get(secret))?.equals(bytes) ? null : KEPT_SAYS.otherBack;
  } catch (e) { return e.message; }
}

/* The seed in this computer's key file for `host`: → { seed }, { why } where the file may not be used, or null where there is none. */
function keyInFile(host, system) {
  const at = keyPlace(host);
  if (!fs.existsSync(at.dir)) return null;
  const kept = keptKey({ host, system });
  if (kept.why) return kept;
  const seed = seedIn(fs.readFileSync(at.file, 'utf8'));
  return seed && keyOfSeed(seed, KEY_COMMENT).fingerprint === kept.fingerprint ? { seed } : { why: KEY_SAYS.broken(at.dir) };
}

/* The files of `host` moved into the store and removed, `seed` this computer's key in them: → null, or why nothing was. */
async function movedIn(store, host, seed) {
  const entry = lineSigninAt(host), seal = (!othersInFile(host) && sealKey()) || crypto.randomBytes(RUN_SEAL_KEY_BYTES);
  for (const [secret, bytes] of [[SECRETS.key, seed], [SECRETS.signin, entry && signinBytes(host, entry)], [SECRETS.seal, seal]]) {
    if (!bytes) { await store.forget(secret); continue; }
    const why = await putWhole(store, secret, bytes);
    if (why) { await store.forget(SECRETS.seal).catch(() => {}); return KEPT_SAYS.left(why); }
  }
  movedToApp(host, seal);
  fs.rmSync(keyPlace(host).dir, { recursive: true, force: true });
  if (entry) forgetLineSignin(host);
  return null;
}

/* The files of `host` found beside what the store holds, removed where they are its own, the entry in machine.json and the
 * key file with the very `seed`, the sign-in the very `entry`: → whether any is left. */
function filesLeft(host, system, seed, entry) {
  const file = keyInFile(host, system), signin = lineSigninAt(host);
  const sameKey = !!seed && !!file?.seed?.equals(seed), sameSignin = !!entry && !!signin && signinBytes(host, signin).equals(signinBytes(host, entry));
  if (sameKey) {
    fileEntryForgotten(host);
    fs.rmSync(keyPlace(host).dir, { recursive: true, force: true });
  }
  if (sameSignin) forgetLineSignin(host);
  return (file && !sameKey) || (signin && !sameSignin) || ranInFile(host);
}

/**
 * What the app's `store` keeps for `host`, the files of a run before it moved in only where `asks()` answers true, her press
 * on Connect, and once `before()` ended any run that still holds them: → { kept, pressed }, `pressed` whether she was asked
 * so, { files: true, pressed } where they could not be moved and the run goes on with them, said by `say`, or { why } where
 * nothing may run, as where she did not press, or the store cannot be read or keeps nothing it is given.
 * `kept` = { at() the sign-in, { session, expires, person }, or null, as where the key it was approved with is gone;
 * keep(host, answer) and forget() change it; own() the key, keyOfSeed's, or null; make() the key, made where there is none,
 * { key, fingerprint } or { why } }.
 */
export async function keptIn({ store, host, system, say, asks, before = async () => {} }) {
  let own = null, entry = null, pressed = false;
  const place = appPlace(host);
  const taken = (seed) => {
    own = keyOfSeed(seed, KEY_COMMENT);
    fs.mkdirSync(place.dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(place.pub, `${own.key}\n`, { mode: 0o600 });
  };
  const agreed = async () => (pressed = await asks() === true);
  try {
    const seal = await store.get(SECRETS.seal), sealed = seal?.length === RUN_SEAL_KEY_BYTES;
    const apart = byApp(host), files = () => ranInFile(host) || fs.existsSync(keyPlace(host).dir) || !!lineSigninAt(host);
    if (sealed && appSealed(host, seal)) appHolds(host, seal);
    else if (!sealed && !apart && files()) {
      const file = keyInFile(host, system);
      if (file?.why) return file;
      if (!await agreed()) return { why: APP_SAYS.declined };
      await before();
      const why = await movedIn(store, host, file?.seed);
      if (why) { say(why); return { files: true, pressed }; }
    } else if (sealed && !apart && keyInFile(host, system)?.seed?.equals(await store.get(SECRETS.key) ?? Buffer.alloc(0))) {
      if (!await agreed()) return { why: APP_SAYS.declined };
      await before();
      movedToApp(host, seal);
    } else {
      const was = apart || sealed || await store.get(SECRETS.signin) !== null;
      const fresh = crypto.randomBytes(RUN_SEAL_KEY_BYTES), why = await putWhole(store, SECRETS.seal, fresh);
      if (why) return { why: KEPT_SAYS.notKept(KEPT_SAYS.seal, why) };
      await store.forget(SECRETS.signin);
      appForgotten(host);
      appHolds(host, fresh);
      changeEntry(host, () => {});
      if (was) say(KEPT_SAYS.anew(hostName(host)));
    }
    fs.rmSync(place.agent, { force: true });
    const seed = await store.get(SECRETS.key), bytes = await store.get(SECRETS.signin);
    if (seed?.length === SEED_BYTES) taken(seed);
    entry = signinIn(storedIn(bytes), host);
    if (filesLeft(host, system, own && seed, entry)) say(KEPT_SAYS.found(hostName(host), underHome(path.dirname(sealKeyPath()))));
    sealKeyIdle();
  } catch (e) { return { why: KEPT_SAYS.notRead(e.message) }; }
  async function make() {
    if (own) return own;
    const next = crypto.randomBytes(SEED_BYTES), why = await putWhole(store, SECRETS.key, next);
    if (why) return { why: KEPT_SAYS.notKept(KEPT_SAYS.key, why) };
    taken(next);
    return own;
  }
  return { pressed, kept: {
    at: () => (own ? entry : null),
    async keep(_, answer) {
      entry = signinIn({ [host]: answer }, host);
      const why = await putWhole(store, SECRETS.signin, signinBytes(host, entry));
      if (why) say(KEPT_SAYS.signinLost(why));
    },
    async forget() {
      entry = null;
      await forgotten(store, say);
    },
    own: () => own,
    make,
  } };
}

/* Where the sign-in for `host` is kept, for a run that only signs it out, as SIGNIN_FILE is one: the app's `store`, this process
 * then holding the state it seals, else the file, which a run whose files could not be moved in goes on with. A store that
 * does not let it go is said by `say`, as keptIn's. */
export async function signinKept(store, host, say) {
  const [bytes, seal] = [await store.get(SECRETS.signin), await store.get(SECRETS.seal)];
  if (seal?.length === RUN_SEAL_KEY_BYTES && appSealed(host, seal)) appHolds(host, seal);
  const entry = signinIn(storedIn(bytes), host);
  return entry ? { at: () => entry, forget: () => forgotten(store, say) } : SIGNIN_FILE;
}

const forgotten = (store, say) => store.forget(SECRETS.signin).catch((e) => say(e.message));
/* The sign-ins the store's `bytes` hold by their host, null where they hold none. */
const storedIn = (bytes) => { try { return JSON.parse(String(bytes)); } catch { return null; } };
/* A sign-in as the store keeps it: with its host, so it is never sent to another whose folder has the same name. */
const signinBytes = (host, entry) => Buffer.from(JSON.stringify({ [host]: entry }));
