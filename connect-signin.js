/* atelier connect · this computer's own sign-in at a host, for its line alone (core contract/signin.ts, a sign-in of the
 * kind `line`), kept apart from atelier login's:
 *
 *   line-signins   { "<host>": { session, expires, person: { id, name } } }   beside login's credentials, mode 0600,
 *                  its folder 0700
 *
 * One entry per host. It is asked by its own activation, { machine, line: true, key } (machine-key.js lineActivation):
 * the machine's name, and its own key's public line; its start's answer carries the system's key, and both keys'
 * fingerprints are said under the code for her to compare with the two the Activate page shows. A sign-in answered that is not of the line's kind (its held secret does not begin with
 * LINE_HELD_MARK, as an older host would mint) is signed out at once and never kept. It is used for the door, for the
 * two things a line sign-in may ask the portal unsigned, the kernel's key and its own sign-out, and, where the app keeps it,
 * for her account, each request signed (connect-account.js); login's is never used for the line. The session is never printed.
 *
 * Kept free of packages (node builtins, limits.js and the files beside it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { credentialsDir, askHost, sentenceOf, hostAnswered, unreachable, ACTIVATE_PATH, LOGOUT_PATH } from './session.js';
import { lineActivation, fingerprintOf } from './machine-key.js';
import { isLineHeld, kernelKeyFingerprint } from './machine-line.js';
import { hostName } from './connect-line.js';
import { readState } from './connect-state.js';
import { LOGIN_ASK_MS, LOGIN_CODE_MS, MACHINE_LOGOUT_MS } from './limits.js';

/* The portal's refusal of a line start while it cannot read the system's key (contract signin.ts LINE_KEY_UNREAD). */
export const LINE_KEY_UNREAD = "the system's key cannot be read now, so this computer cannot be connected: try again in a moment";

export const lineSigninsPath = () => path.join(credentialsDir(), 'line-signins');

/* What asking and ending this computer's own sign-in says. */
export const SIGNIN_SAYS = Object.freeze({
  approve: (link, code, fingerprint, kernel) => [
    'This computer asks for a sign-in of its own, to hold its connection to your agent. It also lets this computer act as you on your account, except for money, your saved logins and cards, your approvals and what cannot be undone: the atelier command does so through the Atelier app, and with atelier connect alone only on your own computer, once you switch it on with atelier connect verbs on.',
    `Approve it in your browser: ${link}`,
    `The code: ${code}`,
    `This computer's key: ${fingerprint}`,
    `The system's key: ${kernel}`,
    'Approve only if your page shows the same two keys.',
  ].join('\n'),
  olderHost: (name) => `The host at ${name} did not give its system's key with the code, so you could not compare it: it runs an older version and must be updated before this computer connects. Nothing was kept.`,
  keyNotWhole: (name) => `The system's key the host at ${name} gave is not one this computer can show, so nothing was asked and nothing kept: type atelier connect again later.`,
  keyUnread: (name) => `The host at ${name} cannot read its system's key now, so this computer was not connected and nothing was kept: type atelier connect again in a moment.`,
  approved: (name) => `This computer is signed in for its connection${name ? `, as ${name}` : ''}.`,
  notALine: (name) => `${name} answered with a sign-in that acts as you, not one for this computer's connection alone: it was signed out at once and nothing was kept. The host may run an older version.`,
  spent: 'this code was used already: type atelier connect again',
  expired: 'the code expired before it was approved: type atelier connect again',
  atTerminal: (name) => `This computer has no sign-in of its own at ${name} yet: a person approves it, so type atelier connect in a terminal on this computer.`,
  ended: (name) => `This computer's own sign-in at ${name} ended, as when it is disconnected on your Profile page, so its line was closed: type atelier connect in a terminal on this computer to approve it again.`,
  signedOut: (name) => `This computer's own sign-in at ${name} is signed out and its line is closed. atelier login's sign-in here, if any, is as it was.`,
  untold: (name) => `This computer's own sign-in at ${name} is forgotten here and its line is closed, but ${name} did not answer: sign this computer out on your Profile page too.`,
  none: (name) => `This computer holds no sign-in of its own at ${name}: there is nothing to sign out.`,
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* Every host's entry as kept in `file`. */
export function readLineSignins(file = lineSigninsPath()) {
  try {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    return isObject(kept) ? kept : {};
  } catch { return {}; }
}

/* The line sign-in for `host` among the entries `kept`, { session, expires, person }, or null: an entry whose session is no line sign-in is none. */
export function signinIn(kept, host) {
  const e = isObject(kept) ? kept[host] : null;
  return isObject(e) && isLineHeld(e.session) ? { session: e.session, expires: e.expires, person: isObject(e.person) ? { id: e.person.id, name: e.person.name } : {} } : null;
}

/* The line sign-in kept for `host` in `file` (signinIn). */
export const lineSigninAt = (host, file = lineSigninsPath()) => signinIn(readLineSignins(file), host);

/* The id of the person the line at `host` is signed in as: of an entry the app's run keeps (connect-state.js), as that says it. */
export const linePerson = (host) => { const e = readState()[host]; return e?.byApp ? e.person : lineSigninAt(host)?.person?.id; };

/* Written whole through a 0600 file renamed into place, its folder 0700: never readable by another user, not for a moment;
 * removed with its last entry. */
function writeLineSignins(change) {
  const file = lineSigninsPath(), dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  const kept = readLineSignins(file);
  change(kept);
  if (Object.keys(kept).length === 0) { fs.rmSync(file, { force: true }); return; }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(kept, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

export function keepLineSignin(host, { session, expires, person = {} }) {
  if (!isLineHeld(session)) throw new Error('only a line sign-in is kept for the line');
  writeLineSignins((kept) => { kept[host] = { session, expires, person: { id: person.id, name: person.name } }; });
}

export function forgetLineSignin(host) {
  if (readLineSignins()[host] !== undefined) writeLineSignins((kept) => { delete kept[host]; });
}

/* Where a line sign-in is kept: this file, or the store of the app's run (connect-kept.js). */
export const SIGNIN_FILE = Object.freeze({ at: lineSigninAt, keep: keepLineSignin, forget: forgetLineSignin });

const pause = (ms, signal) => new Promise((done) => {
  const t = setTimeout(done, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); done(); }, { once: true });
});

/**
 * This computer's own sign-in at `host`, asked by its line activation with its name `name` and its key's public line
 * `key`: the start's answer carries the system's key (contract ActivationStarted `kernelKey`), without which, or with
 * one not in its form, nothing more is asked and no browser opened; the link, the code and both keys' fingerprints said
 * (`say`), under the labels her page shows them by, and handed apart to `asked` ({ link, code, thisKey, systemKey }), and the link handed to `open` (a browser opener, or nothing), then
 * the host asked every `askMs` until she approved, for as long as the code lives (`codeMs` when the host does not say).
 * → { entry, kernelKey } once kept in `kept`, `kernelKey` the one she compared, or { why } with nothing kept.
 */
export async function askLineSignin({ host, name, key, kept = SIGNIN_FILE, say, asked = () => {}, open = () => false, signal, askMs = LOGIN_ASK_MS, codeMs = LOGIN_CODE_MS }) {
  const made = await askHost(host, 'POST', `${ACTIVATE_PATH}/new`, { body: lineActivation({ machine: name, key }), signal });
  if (made.status === 0) return { why: unreachable(host) };
  if (made.status === 503 && made.body?.refused === LINE_KEY_UNREAD) return { why: SIGNIN_SAYS.keyUnread(hostName(host)) };
  if (made.status !== 201 || typeof made.body.code !== 'string' || typeof made.body.handle !== 'string') return { why: sentenceOf(made, hostAnswered(host, made.status)) };
  if (made.body.kernelKey === undefined) return { why: SIGNIN_SAYS.olderHost(hostName(host)) };
  const kernel = kernelKeyFingerprint(made.body.kernelKey);
  if (!kernel) return { why: SIGNIN_SAYS.keyNotWhole(hostName(host)) };
  const { code, handle, kernelKey } = made.body, link = `${host}/activate?code=${encodeURIComponent(code)}`;
  const until = Date.parse(made.body.expires) || Date.now() + codeMs;
  say(SIGNIN_SAYS.approve(link, code, fingerprintOf(key), kernel));
  asked({ link, code, thisKey: fingerprintOf(key), systemKey: kernel });
  open(link);
  for (const end = Math.min(until, Date.now() + codeMs); Date.now() < end && !signal?.aborted; await pause(askMs, signal)) {
    const r = await askHost(host, 'GET', `${ACTIVATE_PATH}/${encodeURIComponent(handle)}`, { signal });
    if (r.status === 0) continue;
    if (r.status !== 200) return { why: sentenceOf(r, hostAnswered(host, r.status)) };
    if (r.body.state === 'spent') return { why: SIGNIN_SAYS.spent };
    if (r.body.state !== 'approved' || typeof r.body.session !== 'string') continue;
    if (!isLineHeld(r.body.session)) {
      await askHost(host, 'POST', LOGOUT_PATH, { session: r.body.session });
      return { why: SIGNIN_SAYS.notALine(hostName(host)) };
    }
    await kept.keep(host, r.body);
    return { entry: kept.at(host), kernelKey };
  }
  return { why: SIGNIN_SAYS.expired };
}

/* This computer's own sign-in at `host` forgotten here, then signed out at the host with itself, `told` whether the host
 * took it: one that does not answer leaves none here either; login's is not touched. → { said, told }. */
export async function lineSignOut({ host, kept = SIGNIN_FILE }) {
  const entry = kept.at(host);
  if (!entry) { await kept.forget(host); return { said: SIGNIN_SAYS.none(hostName(host)), told: true }; }
  await kept.forget(host);
  const { status } = await askHost(host, 'POST', LOGOUT_PATH, { session: entry.session, signal: AbortSignal.timeout(MACHINE_LOGOUT_MS) });
  const told = status !== 0 && status < 500;
  return { said: SIGNIN_SAYS[told ? 'signedOut' : 'untold'](hostName(host)), told };
}
