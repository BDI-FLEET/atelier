/* atelier · the session with a host, shared by the identity verbs (login /
 * whoami / logout).
 *
 * The CLI knows a host only through its HTTP API. Signing in ends in a
 * session — the same kind the browser holds — kept in one file:
 *
 *   $XDG_CONFIG_HOME/atelier/credentials, else ~/.config/atelier/credentials   (mode 0600, directory 0700)
 *   {
 *     "<host>": { session, expires, person: { id, name }, network, number }
 *   }
 *
 * One entry per host, readable by you alone; the network and the number are
 * kept for the next login.
 * Nothing else is stored. The session value is never printed. On a Mac the
 * Atelier app connected, a verb needs none of it: each call goes on that
 * computer's own sign-in, signed by its key (connect-account.js).
 *
 * Which host, one rule for every verb (resolveHost): --host <url> for that
 * call, else ATELIER_HOST (how a machine names its default host), else the
 * host the remote atelier of the module folder it runs in names, else the
 * host this computer is paired with (connect-state.js pairedHosts), its line
 * up or not, signed in there or not, else the host of the one login this
 * machine holds; paired with several, or paired with none and signed in at
 * several, none of them chosen, the verb names them and how to choose one;
 * neither paired nor signed in, DEFAULT_HOST (the default host in dev), and a
 * verb that finds nothing there says that no host was chosen and how to choose
 * one. A verb that works only through this computer's line (connect-state.js
 * lineHost) takes neither the remote nor a login: --host, ATELIER_HOST, else
 * the paired host whose line is held now.
 *
 * Kept free of packages (node builtins, global fetch, limits.js and sandbox.js) and apart from the
 * server: nothing here runs in the serving process.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEV_HOST_PORT } from './limits.js';
import { inSandbox } from './sandbox.js';

export const DEFAULT_HOST = `http://127.0.0.1:${DEV_HOST_PORT}`;

/* The host's list of the computers a person is in. */
export const COMPUTERS_PATH = '/api/computers';

/* The host's list of the companies a person is a member of. */
export const COMPANIES_PATH = '/api/companies';

/* The host's list of the agents a person has. */
export const AGENTS_PATH = '/api/agents';

/* The host's record of what was live on an app and when: GET <path>?computer=&module=. */
export const RELEASES_PATH = '/api/releases';

/* The host's routes for a connected machine: the kernel's key, its quiet line, its answers and its report. */
export const MACHINES_PATH = '/api/machine';

/* The host's activation of a machine's sign-in, approved by its person on the page: POST <path>/new, GET <path>/<handle>. */
export const ACTIVATE_PATH = '/api/activate';

/* The host's sign-out of the session a call carries. */
export const LOGOUT_PATH = '/api/logout';

const home = () => process.env.HOME || os.homedir();
const configHome = () => (path.isAbsolute(process.env.XDG_CONFIG_HOME || '') ? process.env.XDG_CONFIG_HOME : path.join(home(), '.config'));
export const credentialsDir = () => path.join(configHome(), 'atelier');
export const credentialsPath = () => path.join(credentialsDir(), 'credentials');

/* "http://x:1/" and "http://x:1" are one host. */
export const normalHost = (h) => String(h).trim().replace(/\/+$/, '');

export function readCredentials() {
  try {
    const c = JSON.parse(fs.readFileSync(credentialsPath(), 'utf8'));
    return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
  } catch { return {}; }
}

/* Written whole, through a 0600 temp file renamed into place: the file is
 * never readable by anyone else, not even for a moment. */
export function writeCredentials(creds) {
  const dir = credentialsDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  const file = credentialsPath();
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(creds, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

/* The hosts this machine holds a session at, in the order they were first signed in to. */
const signedInHosts = (creds = readCredentials()) => Object.keys(creds).filter((h) => sessionFor(creds, h));

/* How the verb's host was chosen, set as the verb resolves it: 'flag', 'env', 'here', 'paired', 'login', or
 * 'default' when it fell to DEFAULT_HOST, nothing naming one. */
let chosenBy = null;
let chosenHost = null;

/* Whether `host` was chosen as the one this computer is paired with. */
export const chosenAsPaired = (host) => chosenBy === 'paired' && host === chosenHost;

/* Several hosts, none of them chosen: `at` says what they are. */
const severalHosts = (hosts, at) =>
  `${at} ${hosts.slice(0, -1).join(', ')} and ${hosts.at(-1)}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call`;

/* The host a verb acts on (the rule above). `here()` answers the host the module folder's remote names, or null; `paired()`
 * the hosts this computer is paired with, `pairedAt` the words for several; `unpaired()`, where given, ends a verb that
 * takes no login where there is none. `fail` ends the verb where several hosts are left and none was chosen (exit 2). */
export function resolveHost(flagHost, fail, { here = () => null, paired = () => [], pairedAt = 'this computer is paired with', unpaired } = {}) {
  const pick = (by, host) => { chosenBy = by; chosenHost = normalHost(host); return chosenHost; };
  if (flagHost) return pick('flag', flagHost);
  if (process.env.ATELIER_HOST) return pick('env', process.env.ATELIER_HOST);
  const local = here();
  if (local) return pick('here', local);
  const theOne = (hosts, at) => { if (hosts.length > 1) fail(severalHosts(hosts, at), 2); return hosts[0]; };
  const own = theOne(paired(), pairedAt);
  if (own) return pick('paired', own);
  if (unpaired) return unpaired();
  const login = theOne(signedInHosts(), 'signed in at');
  return login ? pick('login', login) : pick('default', DEFAULT_HOST);
}

/* One request to the host on `session`: the held words of a sign-in, or this computer's line (connect-account.js), which signs
 * each request it sends. Answers as fetch does. */
export function fetchHost(host, method, route, { headers = {}, body, session, signal } = {}) {
  const send = (more = {}) => fetch(host + route, { method, headers: { ...headers, ...more }, body, signal });
  if (!session) return send();
  return typeof session === 'string' ? send(onSession(session)) : session.sent({ method, route, body }, send);
}
export const onSession = (held) => ({ authorization: `Session ${held}` });

/* One call to the host's API. Answers { status, body, cookies }; a host that
 * cannot be reached answers { status: 0 }. `cookies` is what the host set in
 * its answer, as a call hands it back (`beside`): a host may take the second
 * call of an exchange only beside what it answered the first with; `signal` ends
 * a call before its answer, answered as one that cannot be reached. */
export async function askHost(host, method, route, { body, session, beside, signal } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (beside) headers.cookie = beside;
  let res;
  try {
    res = await fetchHost(host, method, route, { headers, body: body === undefined ? undefined : JSON.stringify(body), session, signal });
  } catch {
    return { status: 0, body: {}, cookies: '' };
  }
  let parsed = {};
  try { parsed = await res.json(); } catch {}
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0].trim()).filter(Boolean).join('; ');
  return { status: res.status, body: parsed && typeof parsed === 'object' ? parsed : {}, cookies };
}

/* A refusal's sentence: the receiver contract says { error }, the host's other routes { refused }. */
export const sentenceOf = (r, fallback) =>
  (typeof r.body.error === 'string' && r.body.error) || (typeof r.body.refused === 'string' && r.body.refused) || fallback;

export const unreachable = (host) => `the host at ${host} cannot be reached${chosenBy === 'default' && host === DEFAULT_HOST
  ? ': no host was chosen, and nothing answers at the default · choose one: --host <url>, or ATELIER_HOST=<url> for every call' : ''}`;

/* Inside a sandbox, where no login exists: a verb that needs a session is a person's, on a machine. */
export const NO_LOGIN_IN_SANDBOX = 'inside a sandbox there is no login: a person runs this on a machine signed in at the host';

/* Not signed in at a host; with `hint`, the verb that signs in there: a bare `atelier login` when the same rule, run
 * from the same place, chose this host without --host; `or`, another way there. Inside a sandbox, that no login exists there. */
export const notSignedIn = (host, { hint = true, or } = {}) => inSandbox() ? NO_LOGIN_IN_SANDBOX
  : `not signed in at ${host}${hint ? ` · atelier login${chosenBy !== 'flag' && host === chosenHost ? '' : ` --host ${host}`}` : ''}${or ? ` · or ${or}` : ''}`;

/* A status the verb did not expect from the host. */
export const hostAnswered = (host, status) => `the host at ${host} answered ${status}`;

export const GRANT_MISSING = 'the grant is missing';

/* The grant a verb needs on `where` is not the person's. */
export const grantMissing = (where) => `${GRANT_MISSING}: maintain on ${where}`;

/* The exit a refusal gives by its status, the host's or a computer's on the socket: 2 written wrongly, 3 not signed in,
 * 4 the grant is missing, any other refusal 1. */
const REFUSAL_EXITS = Object.freeze({ 400: 2, 401: 3, 403: 4 });
export const exitOfRefusal = (status) => REFUSAL_EXITS[status] ?? 1;

/* The host's answer, when it is the one asked for (status `ok`); else the verb fails, as every verb does, its exit
 * from the status (1 when the host cannot be reached) and the host's sentence (`missing` for a 403 that gives none, `or`
 * another way there where the session is not valid). */
export function hostAnswer(r, host, fail, { ok = 200, missing = GRANT_MISSING, otherwise, or } = {}) {
  if (r.status === 0) fail(unreachable(host), 1);
  if (r.status === 401) fail(notSignedIn(host, { or }), exitOfRefusal(r.status));
  const fallback = r.status === 403 ? missing : r.status === 400 ? 'written wrongly' : otherwise ?? hostAnswered(host, r.status);
  if (r.status !== ok) fail(sentenceOf(r, fallback), exitOfRefusal(r.status));
  return r.body;
}

/* The stored entry for a host when it holds a session, or null. */
export function sessionFor(creds, host) {
  const e = creds[host] && typeof creds[host] === 'object' ? creds[host] : null;
  return e?.session ? e : null;
}

/* What atelier login stored for a host ({ session, person, … }) when it holds a session, or exit 3; `or`, another way there. A
 * verb that acts on her account asks connect-account.js accountAt, which takes this computer's own line first. */
export function sessionAt(host, fail, or) {
  const entry = sessionFor(readCredentials(), host);
  if (!entry) fail(notSignedIn(host, { or }), exitOfRefusal(401));
  return entry;
}

/* The session a host answered with, kept for that host. The file is read again first (another login may have landed
 * meanwhile); the network and the number stored for the host stay unless `extra` names others. */
export function keepSession(host, { session, expires, person = {} }, extra = {}) {
  const creds = readCredentials();
  const kept = creds[host] && typeof creds[host] === 'object' ? creds[host] : {};
  creds[host] = { session, expires, person: { id: person.id, name: person.name },
    ...(kept.network ? { network: kept.network } : {}), ...(kept.number ? { number: kept.number } : {}), ...extra };
  writeCredentials(creds);
}

/* expires (ISO string or epoch ms) → "2026-10-01 14:05", local time. */
export function localTime(expires) {
  const d = new Date(typeof expires === 'string' && /^\d+$/.test(expires) ? Number(expires) : expires);
  if (Number.isNaN(d.getTime())) return String(expires);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
