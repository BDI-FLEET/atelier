/* atelier · the session road into this machine and the streams up to her workspace, in the core's contract's own words
 * (contract/machine-session.ts).
 *
 * The CLI cannot import the core, so this file carries its copy of what the streams read: a stream's id, the places a
 * stream this machine opens goes, what a computer may take as lanes, the ask to let go of idle connections of the session road, the workspace's door and the private network her computer tells, and the one word her computer's ssh asks this machine's own sshd to run, the run as its
 * frame would carry it. The core's contract/machine-atelier.test.ts holds each copy to the contract itself.
 *
 * Kept free of packages (node builtins and machine.js).
 */
import { RUN_ASK_ID } from './machine.js';
import { lineKeyOf } from './machine-line.js';

/* A stream by the id the side that opens it gives it: idShape('st'), one space on a joining for the streams of both sides. */
export const STREAM_ID = /^st-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* Where a stream this machine opens goes: the workspace of her own 1:1 on the computer the joining reached; or, for one verb
 * of the atelier command asked as her of that computer, its supervisor, outside every sandbox (connect-verbs.js). */
export const STREAM_TO = Object.freeze(['workspace', 'verbs']);
/* What a computer may also take as lanes, each an SSH session of its own on the joining's one connection, where its first
 * frame names them (`lanes`): a stream of this machine's to that place, or `down`, a connection of the session road, opened
 * here only once that computer asked for it under an id. One line comes down first, { ok: true } or { refused }, then the
 * lane's bytes alone. */
export const LANE_TO = Object.freeze(['workspace', 'down', 'verbs']);
/* The word a lane's session asks for: its place, and for `down` the id asked, `stream`, after it. */
export const laneWord = (to, stream) => (stream === undefined ? to : `${to} ${stream}`);
/* The word of the hello that this machine asks its computer to let go of the session road's connections no command is on, said
 * beside `run-ssh` alone and only to a computer whose first frame said `letGo`: that computer opens them, keeps them for the
 * next command and alone knows which one a command is on. */
export const LET_GO_CAN = 'let-go';
/* That ask by the reference this machine gives it: 32 hex. Up, unasked and with no `n`: { letGo: { ref } }. Down once those
 * connections ended: { n, letGone: { ref, held } }, `held` how many still stand, a command on each, answered { n, ok: true }. */
export const LET_GO_REF = /^[0-9a-f]{32}$/;
export const letGoFrame = (ref) => ({ letGo: { ref } });
/* What the frame `f` says of an ask to let go: { ref, held }, or null where it is not that frame in its whole shape. */
export function letGoneOf(f) {
  const g = f?.letGone;
  return g && typeof g === 'object' && typeof g.ref === 'string' && LET_GO_REF.test(g.ref) && Number.isSafeInteger(g.held) && g.held >= 0 ? { ref: g.ref, held: g.held } : null;
}
/* The account an SSH server takes a session as, as a computer names it: one word of letters, digits, `_`, `.` and `-`, not starting with `-`, at most 64. */
export const SESSION_USER = /^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}$/;
/* The workspace's door her computer tells beside its bounds ({ key, user }: the host key of the SSH server that answers a
 * stream up there, a line key in its one form, and the account it takes the session as), or null where it tells none whole. */
export function workspaceDoorOf(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
  const k = lineKeyOf(w.key);
  return k !== null && k === w.key && typeof w.user === 'string' && SESSION_USER.test(w.user) ? Object.freeze({ key: k, user: w.user }) : null;
}

const OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)', IPV4 = new RegExp(`^${OCTET}(?:\\.${OCTET}){3}$`), HOST = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,252})$/;
/* The widest network taken as one the two share, by its length: one no wider than this. */
export const TUNNEL_LENGTH_LEAST = 24;
const ipv4Number = (a) => a.split('.').reduce((n, x) => n * 256 + Number(x), 0);
/* A host and its port as `host:port` names them, or null. */
export function hostPortOf(v, least = 1) {
  const [, host, port] = typeof v === 'string' ? /^(.+):([1-9]\d{0,4})$/.exec(v) ?? [] : [];
  return host !== undefined && HOST.test(host) && Number(port) >= least && Number(port) <= 65535 ? { host, port: Number(port) } : null;
}
/* The private network her computer's first frame names (TunnelRoad), taken only whole: `up`, an address and its port inside
 * `range`, that no wider than TUNNEL_LENGTH_LEAST, and `macPort`, a port an ordinary user may listen on; else null. */
export function tunnelRoadOf(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
  const { up, range, macPort } = t, at = hostPortOf(up);
  const [, address, said] = typeof range === 'string' ? /^([\d.]+)\/(\d{1,2})$/.exec(range) ?? [] : [], length = Number(said);
  if (!at || !IPV4.test(at.host) || address === undefined || !IPV4.test(address) || length < TUNNEL_LENGTH_LEAST || length > 32) return null;
  const size = 2 ** (32 - length);
  if (Math.floor(ipv4Number(at.host) / size) !== Math.floor(ipv4Number(address) / size)) return null;
  return Number.isInteger(macPort) && macPort >= 1024 && macPort <= 65535 ? { up: at, range: { address, length }, macPort } : null;
}

/* The keys of a run as its frame carries it (MachineRun `run`), in the order the word writes them. */
const RUN_KEYS = Object.freeze(['id', 'command', 'folder', 'why']);
const BASE64URL = /^[A-Za-z0-9_-]+$/;

/* The one word her computer's ssh asks to run: the run `{ id, command, folder, why }` as JSON, in base64url. */
export const sessionWord = (run) => Buffer.from(JSON.stringify(Object.fromEntries(RUN_KEYS.map((k) => [k, run[k]]))), 'utf8').toString('base64url');

/* The run a word names, or null: base64url written once, a JSON object of exactly those four keys, its id a run ask's,
 * its command and why strings, its folder a string or null. */
export function runOfSessionWord(word) {
  if (typeof word !== 'string' || !BASE64URL.test(word)) return null;
  const bytes = Buffer.from(word, 'base64url');
  if (bytes.toString('base64url') !== word) return null;
  let r;
  try { r = JSON.parse(bytes.toString('utf8')); } catch { return null; }
  if (!r || typeof r !== 'object' || Array.isArray(r) || Object.keys(r).length !== RUN_KEYS.length || !RUN_KEYS.every((k) => Object.hasOwn(r, k))) return null;
  if (typeof r.id !== 'string' || !RUN_ASK_ID.test(r.id) || typeof r.command !== 'string' || typeof r.why !== 'string' || !(r.folder === null || typeof r.folder === 'string')) return null;
  return Object.freeze({ id: r.id, command: r.command, folder: r.folder, why: r.why });
}
