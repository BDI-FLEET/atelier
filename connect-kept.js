/* atelier connect · what the run the Atelier app started keeps in the app's store (connect-store.js) in place of files: this
 * computer's key for the line, its sign-in there, and the key its state is sealed with (connect-state.js appHolds). The
 * run holds the three in memory while it lasts; ssh signs by the run's own agent (connect-agent.js) and the pipe is dialled
 * by the run itself (connect-pipe.js relayHere), so no other program is handed one.
 *
 * Files left by a run that kept them (machine-key/<host>/, the host's entry in line-signins, its entry in machine.json with
 * seal.key) are moved in at the start: each is read, put in the store, read back and compared, and only then removed. A
 * step that fails leaves its file, said in one line, and is tried again at the next start; the key and the sign-in are used
 * from memory meanwhile, and where the seal's own step fails nothing is moved and the run keeps files as it always did. A
 * file found beside a secret the store holds already was written after it, by a run without the store, and takes its place.
 * seal.key stays, for the others, where machine.json holds another host's entry: this one is then sealed with a new key.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { KEY_COMMENT, KEY_SAYS, keptKey, keyPlace } from './connect-key.js';
import { keyOfSeed, seedIn, SEED_BYTES } from './connect-agent.js';
import { SECRETS } from './connect-store.js';
import { forgetLineSignin, readLineSignins, signinIn } from './connect-signin.js';
import { appForgotten, appHolds, appPlace, byApp, movedToApp, othersInFile, ranInFile, sealKey, sealKeyIdle } from './connect-state.js';
import { RUN_SEAL_KEY_BYTES } from './limits.js';

export const KEPT_SAYS = Object.freeze({
  otherBack: 'it gave back something else than it was given',
  left: (what, why) => `${what} was not moved into this Mac's Keychain, so it stays in its file and is moved at a later start: ${why}`,
  key: "This computer's key",
  signin: "This computer's sign-in",
  seal: 'The key this computer seals its settings with',
  notKept: (what, why) => `${what} could not be kept: ${why}. Unlock your keychain, then press Connect again.`,
  notRead: (why) => `What this computer keeps in the Mac's Keychain could not be read, so nothing was connected: ${why}. Press Connect to try again.`,
  signinLost: (why) => `This computer's sign-in could not be kept, so it is asked again the next time the app starts: ${why}`,
});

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

/* The state of `host` sealed with a key of the store: what machine.json holds of it moved in, else as the store left it; one
 * whose key the store no longer has is let go whole with the sign-in, so she approves this computer again. → null, or why not. */
async function sealHeld(store, host) {
  const inFile = ranInFile(host), was = inFile ? null : await store.get(SECRETS.seal);
  if (was?.length === RUN_SEAL_KEY_BYTES) appHolds(host, was);
  else {
    if (!inFile && byApp(host)) { await store.forget(SECRETS.signin); appForgotten(host); }
    const key = (inFile && !othersInFile(host) && sealKey()) || crypto.randomBytes(RUN_SEAL_KEY_BYTES);
    const why = await putWhole(store, SECRETS.seal, key);
    if (why) return why;
    movedToApp(host, key);
  }
  sealKeyIdle();
  return null;
}

/**
 * What the app's `store` keeps for `host`, the files of a run before it moved in: → { kept }, { files: true } where nothing
 * could be moved and the run keeps files, said by `say`, or { why } where what is kept cannot be used and nothing may run.
 * `kept` = { at() the sign-in, { session, expires, person }, or null, as where the key it was approved with is gone; keep(host, answer) and forget() change it; own() the key,
 * keyOfSeed's, or null; make() the key, made where there is none, again() a new one, each { key, fingerprint } or { why } }.
 */
export async function keptIn({ store, host, system, say }) {
  let seed = null, own = null, entry = null;
  const place = appPlace(host);
  const taken = (s) => {
    seed = s;
    own = keyOfSeed(seed, KEY_COMMENT);
    fs.mkdirSync(place.dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(place.pub, `${own.key}\n`, { mode: 0o600 });
  };
  const file = keyInFile(host, system);
  if (file?.why) return file;
  try {
    const why = await sealHeld(store, host);
    if (why) { say(KEPT_SAYS.left(KEPT_SAYS.seal, why)); return { files: true }; }
    fs.rmSync(place.agent, { force: true });
    const kept = file?.seed ?? await store.get(SECRETS.key);
    if (kept?.length === SEED_BYTES) taken(kept);
    if (file) {
      const left = await putWhole(store, SECRETS.key, file.seed);
      if (left) say(KEPT_SAYS.left(KEPT_SAYS.key, left)); else fs.rmSync(keyPlace(host).dir, { recursive: true, force: true });
    }
    const inFile = readLineSignins(), found = signinIn(inFile, host);
    if (found) {
      entry = found;
      const left = await putWhole(store, SECRETS.signin, signinBytes(host, found));
      if (left) say(KEPT_SAYS.left(KEPT_SAYS.signin, left)); else forgetLineSignin(host);
    } else {
      const bytes = await store.get(SECRETS.signin);
      try { entry = signinIn(JSON.parse(String(bytes)), host); } catch {}
    }
  } catch (e) {
    if (byApp(host)) return { why: KEPT_SAYS.notRead(e.message) };
    say(KEPT_SAYS.left(KEPT_SAYS.seal, e.message));
    return { files: true };
  }
  async function again() {
    const next = crypto.randomBytes(SEED_BYTES), why = await putWhole(store, SECRETS.key, next);
    if (why) return { why: KEPT_SAYS.notKept(KEPT_SAYS.key, why) };
    taken(next);
    return own;
  }
  return { kept: {
    at: () => (own ? entry : null),
    async keep(_, answer) {
      entry = signinIn({ [host]: answer }, host);
      const why = await putWhole(store, SECRETS.signin, signinBytes(host, entry));
      if (why) say(KEPT_SAYS.signinLost(why));
    },
    async forget() {
      entry = null;
      forgetLineSignin(host);
      await store.forget(SECRETS.signin).catch((e) => say(e.message));
    },
    own: () => own,
    make: async () => own ?? again(),
    again,
  } };
}

/* A sign-in as the store keeps it: with its host, so it is never sent to another whose folder has the same name. */
const signinBytes = (host, entry) => Buffer.from(JSON.stringify({ [host]: entry }));
