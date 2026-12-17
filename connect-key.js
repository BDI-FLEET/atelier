/* atelier connect · this machine's own key: an Ed25519 pair made once for each host by the system's own ssh-keygen, found
 * on PATH by its name, with no passphrase and a comment that names nothing of the person or the machine (KEY_COMMENT),
 * and kept beside the sign-in (session.js credentialsDir) in a folder of its own:
 *
 *   machine-key/<host>/key, key.pub   each folder 0700 and the private half 0600, checked each time it is read
 *
 * never under ~/.ssh, never handed to an agent, nothing read from or written to her own SSH settings, and the private half
 * never read here at all. The pair is made in a folder of its own beside where it is kept, its public line checked by
 * shape (machine-key.js), then moved into place in one step, so a key is kept whole or not at all, and two runs making it
 * at once keep one. A new one is made only by her act at a terminal, the host's name typed (keyAgain), as the system's
 * key is taken (connect-line.js hostTypedAt). On Windows a mode says nothing of who may read a file: there the key is
 * kept in her own profile, as her sign-in is, and no mode is checked.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { credentialsDir } from './session.js';
import { stayName } from './connect-stay.js';
import { hostName, hostTypedAt } from './connect-line.js';
import { keyLineOf, fingerprintOf } from './machine-key.js';
import { MACHINE_KEYGEN_MS } from './limits.js';

/* The comment the key is made with, which its public line carries. */
export const KEY_COMMENT = 'atelier';
const KEYS = 'machine-key', FILE = 'key', PUB = `${FILE}.pub`, MAKING = '.making-', OLD = '.old-';
const KEYGEN = Object.freeze({ win32: 'ssh-keygen.exe', other: 'ssh-keygen' });
/* Who but the user a mode lets in: its group's and everyone's bits. */
const OTHERS = 0o077;

export const KEY_SAYS = Object.freeze({
  noKeygen: (system) => (system === 'win32'
    ? 'This computer has no ssh-keygen, the system\'s own tool that makes its key, so none was made: switch on OpenSSH Client in Settings, under System, Optional features, then try again.'
    : 'This computer has no ssh-keygen on its PATH, the system\'s own tool that makes its key, so none was made: it comes with macOS in /usr/bin, so put /usr/bin back on your PATH, then try again.'),
  notMade: 'ssh-keygen did not make this computer\'s key, so none was made and nothing changed.',
  notAKey: 'What ssh-keygen made is not one line of an Ed25519 key, so it was not kept and nothing changed.',
  madeOpen: 'ssh-keygen made this computer\'s key where another user could read it, so it was not kept and nothing changed.',
  open: (place) => `This computer's key is kept where another user could read it (${place}), so it is not used and nothing is sent: make a new one with atelier connect key again.`,
  broken: (place) => `This computer's key is not whole (${place}), so it is not used and nothing is sent: make a new one with atelier connect key again.`,
  none: (name) => `This computer keeps no key of its own for ${name}, so there is nothing to show or to make again.`,
  kept: (name, fingerprint) => `This computer's own key for ${name}: ${fingerprint}`,
  againAtTerminal: 'A new key for this computer is made only by a person at a terminal on it, so nothing was made: open a terminal on this computer and type atelier connect key again there.',
  question: (name) => [
    `A new key for this computer replaces the one it keeps for ${name}.`,
    'Your computer then asks you to approve this computer again before it connects, as the first time.',
    'Make one only if you know why, for example the key of this computer may have been copied.',
    `To make it, type ${name} and press Enter: `,
  ].map((line) => `  ${line}`).join('\n'),
  notConfirmed: 'Not confirmed: no new key was made and this computer keeps its key.',
  otherWord: (name) => `That is not ${name}: no new key was made and this computer keeps its key.`,
  madeAgain: (fingerprint) => `This computer has a new key: ${fingerprint}. Your computer will ask you to approve this computer again before it connects.`,
});

/* Where the key for `host` is kept: the folder of every host's key, the host's own folder in it, the private half and the public one. */
export function keyPlace(host) {
  const name = stayName(host);
  if (!name) throw new Error(`${host} is no http(s) address, so it has no key`);
  const base = path.join(credentialsDir(), KEYS), dir = path.join(base, name);
  return { base, dir, file: path.join(dir, FILE), pub: path.join(dir, PUB) };
}

/* Whether `p` is a folder (`folder`) or a plain file of this user, no link, that no other user may read; on Windows, whether it is there. */
function ownOnly(p, system, folder) {
  let st;
  try { st = fs.lstatSync(p); } catch { return false; }
  if (st.isSymbolicLink() || (folder ? !st.isDirectory() : !st.isFile())) return false;
  return system === 'win32' || (st.uid === process.getuid() && (st.mode & OTHERS) === 0);
}

/* What is said of a key kept, and of one just made, that may not be used: another user could read it, or it is not whole. */
const KEPT_SAYS = Object.freeze({ open: KEY_SAYS.open, broken: KEY_SAYS.broken });
const MADE_SAYS = Object.freeze({ open: () => KEY_SAYS.madeOpen, broken: () => KEY_SAYS.notAKey });

/* The public line in `at.dir` and its fingerprint, the folder and the private half beside it checked first: → { key,
 * fingerprint }, or { why } as `says` says it. */
function readKept(at, system, says) {
  if (!ownOnly(at.dir, system, true)) return { why: says.open(at.dir) };
  if (!fs.existsSync(at.file)) return { why: says.broken(at.dir) };
  if (!ownOnly(at.file, system, false)) return { why: says.open(at.file) };
  let text = null;
  try { text = fs.readFileSync(at.pub, 'utf8'); } catch {}
  const key = keyLineOf(text);
  return key ? { key, fingerprint: fingerprintOf(key) } : { why: says.broken(at.dir) };
}

/* The key kept for `host`, read and checked, never made: { key, fingerprint }; { why } when it may not be used, among
 * them every host's while the folder of keys is open to another user; or null when none is kept. */
export function keptKey({ host, system }) {
  const at = keyPlace(host);
  if (fs.existsSync(at.base) && !ownOnly(at.base, system, true)) return { why: KEY_SAYS.open(at.base) };
  if (!fs.existsSync(at.dir)) return null;
  return readKept(at, system, KEPT_SAYS);
}

/* The folder of keys closed to every other user, when it is a folder of this user and no link: her act on a key found open. */
function closeBase(base, system) {
  if (system === 'win32') return;
  let st;
  try { st = fs.lstatSync(base); } catch { return; }
  if (st.isDirectory() && !st.isSymbolicLink() && st.uid === process.getuid()) fs.chmodSync(base, 0o700);
}

/* The first of the system's own tools named by `names` ({ win32, other }) on `env`'s PATH that is a file this user may run, or null. */
export function toolOn(env, system, names) {
  const name = names[system] ?? names.other;
  for (const dir of String(env.PATH ?? env.Path ?? '').split(path.delimiter).filter((d) => path.isAbsolute(d))) {
    const file = path.join(dir, name);
    try { if (fs.statSync(file).isFile()) { fs.accessSync(file, fs.constants.X_OK); return file; } } catch {}
  }
  return null;
}

/* ssh-keygen making a pair at `file`, nothing it could ask ever answered, stopped past `ms`: → whether it ended well. */
const keygenRan = (keygen, file, env, ms) => new Promise((done) => {
  const child = execFile(keygen, ['-q', '-t', 'ed25519', '-N', '', '-C', KEY_COMMENT, '-f', file], { env, timeout: ms, shell: false, windowsHide: true }, (e) => done(!e));
  child.stdin?.end();
});

/* A pair made for `host` in a folder of its own beside where it is kept, and checked: → { made } (that folder's place) or
 * { why }, with nothing left of it then. */
async function madeAside({ host, env, system, ms }) {
  const keygen = toolOn(env, system, KEYGEN);
  if (!keygen) return { why: KEY_SAYS.noKeygen(system) };
  const { base } = keyPlace(host);
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  if (!ownOnly(base, system, true)) return { why: KEY_SAYS.open(base) };
  const dir = fs.mkdtempSync(path.join(base, `${MAKING}${stayName(host)}-`));
  const at = { dir, file: path.join(dir, FILE), pub: path.join(dir, PUB) };
  const kept = (await keygenRan(keygen, at.file, env, ms)) ? readKept(at, system, MADE_SAYS) : { why: KEY_SAYS.notMade };
  if (kept.why) { fs.rmSync(dir, { recursive: true, force: true }); return kept; }
  return { made: dir };
}

/**
 * This machine's key for `host`, made the first time it is asked for (`env` the environment ssh-keygen is found and run
 * in, `system` the platform): → { key, fingerprint }, its public line and its fingerprint, or { why }, one sentence,
 * when there is none to use: no ssh-keygen, one that failed or made something else, or a key kept where another user
 * could read it, which is never replaced by itself.
 */
export async function machineKey({ host, env, system, ms = MACHINE_KEYGEN_MS }) {
  const kept = keptKey({ host, system });
  if (kept) return kept;
  const aside = await madeAside({ host, env, system, ms });
  if (aside.why) return aside;
  try { fs.renameSync(aside.made, keyPlace(host).dir); } catch {}
  fs.rmSync(aside.made, { recursive: true, force: true });
  return keptKey({ host, system }) ?? { why: KEY_SAYS.notMade };
}

/* Her act at a terminal that makes this computer a new key (connect-line.js hostTypedAt). */
export const keyAgainAt = (input, screen) => hostTypedAt({ question: KEY_SAYS.question, notConfirmed: KEY_SAYS.notConfirmed, otherWord: KEY_SAYS.otherWord })(input, screen);

/* The key made aside at `made` put in the place of the one kept at `at.dir`, in two steps: → whether it is in place; when
 * not, the one kept is put back and the new one removed. */
function swapped(at, made, host) {
  const old = path.join(at.base, `${OLD}${stayName(host)}-${process.pid}`), had = fs.existsSync(at.dir);
  try {
    if (had) fs.renameSync(at.dir, old);
    try { fs.renameSync(made, at.dir); } catch (e) { if (had) fs.renameSync(old, at.dir); throw e; }
  } catch {
    fs.rmSync(made, { recursive: true, force: true });
    return false;
  }
  if (had) fs.rmSync(old, { recursive: true, force: true });
  return true;
}

/**
 * A new key for `host` in place of the one kept, or of one found open to another user, made only once `confirm(host,
 * signal)` (keyAgainAt) answered { taken: true }, which also closes the folder of keys to every other user: → { key,
 * fingerprint, said }, or { why } with what was kept left as it was. With none kept nothing is asked or made.
 */
export async function keyAgain({ host, env, system, confirm, signal, ms = MACHINE_KEYGEN_MS }) {
  const at = keyPlace(host);
  if (keptKey({ host, system }) === null) return { why: KEY_SAYS.none(hostName(host)) };
  const act = await confirm(host, signal);
  if (act?.taken !== true) return { why: act?.why ?? KEY_SAYS.notConfirmed };
  closeBase(at.base, system);
  const aside = await madeAside({ host, env, system, ms });
  if (aside.why) return aside;
  if (!swapped(at, aside.made, host)) return { why: KEY_SAYS.notMade };
  const kept = keptKey({ host, system });
  return kept?.key ? { ...kept, said: KEY_SAYS.madeAgain(kept.fingerprint) } : kept ?? { why: KEY_SAYS.notMade };
}
