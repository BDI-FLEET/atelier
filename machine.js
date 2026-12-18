/* atelier · a person's machine connected to the computer of her own 1:1, in the contract's own words.
 *
 * The CLI cannot import the core, so this file carries its copy of what the core's contract/machine.ts and
 * contract/stamp.ts say a machine reads: a folder's one form and its digest, the places no press allows, the kinds of
 * file never copied, the shapes of the ids, the stamp's signed bytes, what a machine can do beyond folders, the shape of
 * a Claude Code chat's id, the door to her running sessions (a session's key, a question's id and checks, the door's
 * sentences and her words for it), the shapes of a secret hidden from what leaves it, and what a run of a command reads
 * (its ids, levels, answers and lines, beside the copy of contract/machine-run.ts in machine-run.js, which this file
 * names too). test/machine.test.js and test/machine-run.test.js hold each copy to the contract's values. Then the checks
 * a machine makes on her word before it obeys it: an allowance (checkWord), her switch for her Claude chats (checkChats),
 * and her press on a run (checkRun).
 *
 * Kept free of packages (node builtins, limits.js and machine-run.js).
 */
import crypto from 'node:crypto';
import { MACHINE_ID_BYTES, MACHINE_SAID_CHARS } from './limits.js';
import { RUN_SAYS, runDigest, runRefusedSaid } from './machine-run.js';

export {
  REFUSED_GROUPS, RUN_REFUSED_WHYS, REFUSED, ALWAYS_ASKS, ASKED_BY_WORD, RUN_SHELL, RUN_OWN_PLACES, runClass, RUN_REFUSED_SAYS, runRefusedSaid, RUN_ASKS_SAID, RUN_SAYS,
  runDigest, RUN_ENDS, MACHINE_CANNOT_SAYS,
} from './machine-run.js';

/* A machine by its id, made once at random by the program on it: `mc-` and hex, the contract's idShape('mc'). */
export const MACHINE_ID = /^mc-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* An ask of the agent by the id its computer's supervisor gives it: idShape('fa'). */
export const FOLDER_ASK_ID = /^fa-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
export const newMachineId = () => `mc-${crypto.randomBytes(MACHINE_ID_BYTES).toString('hex')}`;

export const ALLOW_KINDS = Object.freeze(['once', 'always']);
export const MACHINE_SYSTEMS = Object.freeze(['darwin', 'win32']);
/* What a run did, as its row lists it, each with the command's words and never what it printed: asked, ran, declined,
 * no answer in time, refused by the machine, stopped. */
export const RUN_DIDS = Object.freeze(['run-asked', 'ran', 'run-declined', 'run-unanswered', 'run-refused', 'run-stopped']);
export const MACHINE_DIDS = Object.freeze(['asked', 'allowed', 'declined', 'removed', 'looked', 'copied', 'refused', 'chats-listed', 'chat-asked', ...RUN_DIDS, 'door-sent', 'door-unsent', 'door-answered']);
/* What a machine can do beyond folders, said in its hello where it does each: list her Claude Code chats in the folders
 * she gave and ask one a question; run a command at the agent's ask; say that its own word for a run counts, only where
 * its system's wall keeps a command from the program's own files; and list her Claude Code sessions running there and
 * send one a question of her agent once she pressed Send. */
export const MACHINE_CANS = Object.freeze(['chats', 'run', 'run-here', 'door']);
/* The abilities of a run, which a program older than them does not say. MACHINE_CANS is said in its order, the contract's. */
export const RUN_CANS = Object.freeze(['run', 'run-here']);
/* What this program knows but cannot do on this machine, said in the hello in place of what it can: commands, where the
 * wall around a command does not hold here. */
export const MACHINE_CANNOTS = Object.freeze(['run']);
/* A run ask by the id its computer's supervisor gives it: idShape('ra'). */
export const RUN_ASK_ID = /^ra-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* How much runs on her machine without her answer each time, lowest first: every command asked (the start), a kind she
 * allowed always unasked, everything unasked for a set time. */
export const RUN_LEVELS = Object.freeze(['ask', 'kind', 'everything']);
export const RUN_LEVEL_START = 'ask';
/* The levels her page may set, lower only. */
export const PAGE_RUN_LEVELS = Object.freeze(['ask', 'kind']);
/* Her answer to a run ask: once, always this kind, or don't run. */
export const RUN_ANSWERS = Object.freeze(['once', 'kind', 'declined']);
/* Who let a command run: her press on her page, her level, or her answer at the machine itself. */
export const RUN_BY = Object.freeze(['press', 'level', 'here']);
/* Why a command always asks, whatever her level. */
export const RUN_ASKS_WHYS = Object.freeze(['deletes', 'sends', 'installs', 'script', 'claude', 'runsAnother', 'changes', 'notGiven', 'signs', 'env', 'path']);
/* A Claude Code chat by its session id: a UUID, as Claude Code writes it. */
export const CHAT_SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/* What a machine says to her agent when it does not list her chats or answer a question about one, one sentence each. */
export const CHATS_SAYS = Object.freeze({
  off: 'her Claude chats on that computer are off: she switches them on there when atelier connect starts, or in its row on her Profile page; tell her so, with no link',
  older: (name) => `her atelier program on ${name} is older and cannot do this: ask her to update it (Profile, Connect this computer, step 1 again), then to close atelier connect and start it once more`,
  notListed: 'that chat is not in the list of her Claude chats in the folders she gave there: list them again and name one by its id',
  noClaude: 'Claude Code was not found on that computer: she needs it installed and signed in there',
  oldClaude: (version) => `Claude Code on that computer is older than ${version}: she updates it there, then you ask again`,
  notSignedIn: 'Claude Code on that computer is not signed in: she signs in there once, then you ask again',
  busy: 'a question to one of her chats on that computer is still running: wait for its answer, then ask the next',
  ranOut: 'the chat did not answer within its limits of time, turns or cost: do not ask this chat again, and tell her it may be too long to ask this way',
  noCopy: 'a copy of that chat could not be made, so nothing was asked: ask again later',
  tooLong: (most) => `a question to a chat is at most ${most} characters: ask a shorter one`,
  tooMany: (most) => `${most} questions to her chats in the last hour already: no more until an hour has passed since the first of them`,
  tooLarge: 'that chat is too large to answer within its limits, so nothing was asked and none of her usage spent: tell her so, and do not ask it again',
});
/* The one lately line of a machine that names no folder: the agent looked at the list of her chats. */
export const DID_WITHOUT_FOLDER = 'chats-listed';

/* A Claude Code session running now, by the key the machine gives it at random the first time it lists it in one run. */
export const RUNNING_KEY = /^rs-[0-9a-f]{8}$/;
/* A question of the agent to a running session, by the id its computer's supervisor gives it: idShape('dq'). */
export const DOOR_ASK_ID = /^dq-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* What a running session is doing as Claude Code lists it: waiting for her next message, or anything else. */
export const RUNNING_STATES = Object.freeze(['idle', 'busy']);
/* What came of a question to a running session. */
export const DOOR_OUTCOMES = Object.freeze(['answered', 'unanswered', 'undelivered', 'unsent']);
/* What a machine says to her agent when it refuses a question to a running session before her press, one sentence each. */
export const DOOR_SAYS = Object.freeze({
  off: 'the door to her running Claude Code sessions on that computer is off: she switches it on only there, as atelier connect starts; tell her so, with no link',
  notListed: 'that session is not running now in the folders she gave there: list her running sessions again and name one by its key',
  sharedName: 'two of her running sessions there share that name: she renames one there with /rename, then you list them again',
  busy: 'a question to one of her chats or sessions on that computer still waits for her or its answer: wait for it, then ask the next',
  noQuestion: 'a question to a session needs words',
  tooLong: (most) => `a question to a session is at most ${most} characters: ask a shorter one`,
  unseen: 'that question holds characters a screen hides, so she could not read it as it would be sent: ask it in plain words',
  tooMany: (most) => `${most} questions to her sessions in the last hour already: no more until an hour has passed since the first of them`,
  notHeld: 'that computer holds no such question now: nothing more will come of it',
});
/* Her words for the door at her machine: the setup's question, what it means and its answers, No first; the question
 * before each question of the agent is sent, what sending means and its buttons, Don't send first; the notice when
 * nothing was sent. */
export const DOOR_HERS = Object.freeze({
  setup: (agent) => `Let ${agent} send questions to your Claude Code sessions running on this computer, in the folders you gave?`,
  setupMeans: 'You see each question here first, whole, with the session it goes to, and nothing is sent unless you press Send. That session has its tools: it is asked to answer in words, but it may read your files or act on it, as its own settings allow, and one that runs without asking you does so without asking you.',
  setupAnswers: Object.freeze(['No', 'Yes, until atelier connect ends']),
  press: (agent, name, project) => `${agent} asks to send this question to your Claude Code session ${name} in ${project}:`,
  pressMeans: 'That session has its tools and may act on this, as its own settings allow. Nothing is sent unless you press Send.',
  pressButtons: Object.freeze(["Don't send", 'Send']),
  notSent: (agent, name) => `${agent}'s question to ${name} was not sent`,
});

/* The shapes of a secret in words that leave the machine, each a regular expression's source, matched with SECRET_FLAGS:
 * a private key's block, prefixed keys and tokens, a JSON web token's three parts, a name holding KEY, TOKEN, SECRET or
 * PASSWORD given a value, and an address holding a password. */
export const SECRET_SHAPES = Object.freeze([
  '-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----(?:[\\s\\S]{0,8192}?-----END [A-Z ]{0,40}PRIVATE KEY-----|[\\s\\S]{0,8192})',
  '\\bsk-[A-Za-z0-9_-]{16,256}',
  '\\bgh[pousr]_[A-Za-z0-9]{20,255}',
  '\\bgithub_pat_[A-Za-z0-9_]{20,255}',
  '\\bglpat-[A-Za-z0-9_-]{20,64}',
  '\\bxox[abposr]-[A-Za-z0-9-]{10,255}',
  '\\bAKIA[0-9A-Z]{16}\\b',
  '\\bAIza[0-9A-Za-z_-]{35}',
  '\\bnpm_[A-Za-z0-9]{36}',
  '\\b[rs]k_(?:live|test)_[A-Za-z0-9]{10,255}',
  '\\beyJ[A-Za-z0-9_-]{8,4096}\\.[A-Za-z0-9_-]{8,4096}\\.[A-Za-z0-9_-]{8,4096}',
  '\\b[A-Za-z0-9_.-]{0,64}(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|[Kk]ey|[Tt]oken|[Ss]ecret|[Pp]assword|[Pp]asswd)[A-Za-z0-9_]{0,64}=["\']?[^\\s"\']{4,512}',
  '"[A-Za-z0-9_.-]{0,64}(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|[Kk]ey|[Tt]oken|[Ss]ecret|[Pp]assword|[Pp]asswd)[A-Za-z0-9_]{0,64}"\\s{0,4}:\\s{0,4}"[^"\\s]{4,512}"',
  '\\b[A-Z0-9_]{0,64}(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD)[A-Z0-9_]{0,64}\\s{0,4}[:=]\\s{0,4}[^\\s"\']{4,512}',
  '\\b[a-z][a-z0-9+.-]{1,20}://[^\\s:/@]{1,256}:[^\\s@/]{1,256}@',
]);
export const SECRET_FLAGS = 'g';
/* What stands where a secret was hidden. */
export const SECRET_HIDDEN = '[hidden: it looked like a key]';
const SECRETS = new RegExp(SECRET_SHAPES.map((source) => `(?:${source})`).join('|'), SECRET_FLAGS);
/* Words with every secret hidden in one pass over all the shapes, the match that starts first winning, so a named key
 * whose value has a shape of its own is hidden once, whole: → { text, hidden }, `hidden` how many were. */
export function hideSecrets(text) {
  let hidden = 0;
  const out = String(text ?? '').replace(SECRETS, () => { hidden++; return SECRET_HIDDEN; });
  return { text: out, hidden };
}
/* Words with every secret hidden as hideSecrets hides them, then nothing kept from `end` on but the rest of a secret
 * that started before it, hidden whole with it: no cut at `end` ever leaves a piece of a secret. → { text, hidden }. */
export function hideSecretsBefore(text, end) {
  const words = String(text ?? '');
  let hidden = 0, out = '', at = 0;
  for (const m of words.matchAll(SECRETS)) {
    if (m.index >= end) break;
    out += words.slice(at, m.index) + SECRET_HIDDEN;
    hidden++;
    at = m.index + m[0].length;
  }
  return { text: out + words.slice(at, Math.max(at, end)), hidden };
}

/* A character a screen hides or reorders: a control character, a soft hyphen, a direction mark, embedding or isolate, a zero-width one, a line or paragraph separator. */
export const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/u;
const UNSEEN_ALL = new RegExp(UNSEEN.source, 'gu');
const DISK = /^[A-Za-z]:$/;

/* Why a question to a running session is refused before anything is asked of her, or null: no words, past `most`
 * characters, or a character a screen hides or reorders, a tab among them; a line break allowed. */
export function questionRefused(question, most) {
  if (typeof question !== 'string' || !question.trim()) return DOOR_SAYS.noQuestion;
  if (question.length > most) return DOOR_SAYS.tooLong(most);
  return UNSEEN.test(question.replaceAll('\n', ' ')) ? DOOR_SAYS.unseen : null;
}

/* Words of another part made safe to show in a terminal: every character a screen hides or reorders becomes a space. */
export const shown = (words) => String(words ?? '').replace(UNSEEN_ALL, ' ').trim();

/* A folder's path in its one form (`/` between names, `~` the home folder, a name of it alone, `/…` from the root,
 * `C:/…` from a disk), or null when it names no folder: the contract's folderPath. */
export function folderPath(path) {
  if (typeof path !== 'string') return null;
  const p = path.normalize('NFC').replaceAll('\\', '/');
  if (!p.trim() || UNSEEN.test(p) || p.startsWith('//')) return null;
  const names = p.split('/'), first = names[0];
  const start = first === '' ? '/' : DISK.test(first) ? `${first}/` : first === '~' ? '~' : '';
  const rest = (start ? names.slice(1) : names).filter((n) => n !== '' && n !== '.');
  if (rest.includes('..')) return null;
  if (start === '/' || DISK.test(first)) return `${start}${rest.join('/')}`;
  if (rest[0] === '~' || DISK.test(rest[0] ?? '')) return null;
  return rest.length ? rest.join('/') : '~';
}

const sha256Hex = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

/* The digest her press carries in place of the folder's path: sha256 of `machine-folder`, a line break and its one form. */
export const folderDigest = (path) => {
  const folder = folderPath(path);
  return folder === null ? null : sha256Hex(`machine-folder\n${folder}`);
};

/* The places no press allows, by system, each in folderPath's form, `*` any one name, `*:` any disk. */
export const NEVER_ALLOWED = Object.freeze({
  darwin: Object.freeze({ wide: Object.freeze(['/', '/Users', '/Volumes/*', '~']), apps: Object.freeze(['~/Library']) }),
  win32: Object.freeze({ wide: Object.freeze(['*:/', '*:/Users', '~']), apps: Object.freeze(['~/AppData']) }),
});
/* The kinds of file never listed nor copied from an allowed folder: a password store's and a mail store's. */
export const NEVER_COPIED_KINDS = Object.freeze(['.kdbx', '.1pux', '.pst', '.ost']);

const START_DISK = /^(?:[A-Za-z]|\*):$/;
const namesOf = (folder) => {
  const [first, ...rest] = folder.split('/');
  const names = rest.filter(Boolean);
  return first === '' ? ['/', ...names] : START_DISK.test(first) ? [first, ...names] : first === '~' ? ['~', ...names] : ['~', first, ...names];
};
const sameName = (place, name) =>
  place === '*' ? name !== '~' && name !== '/' && !DISK.test(name) : place === '*:' ? DISK.test(name) : place.toLowerCase() === name.toLowerCase();
const holds = (folder, place) => folder.length <= place.length && folder.every((n, i) => sameName(place[i], n));
const inside = (folder, place) => place.length <= folder.length && place.every((p, i) => sameName(p, folder[i]));

/* Why a folder is never allowed on a machine of `system` ('wide', 'apps' or 'hidden'), or null; `home`, the home
 * folder's whole path, reads every path from the root: the contract's neverAllowed. */
export function neverAllowed(path, system, home) {
  const folder = folderPath(path);
  if (folder === null) return null;
  const written = namesOf(folder);
  if (written.slice(1).some((n) => n.startsWith('.'))) return 'hidden';
  const homeAt = home === undefined ? null : folderPath(home), homeNames = homeAt === null ? null : namesOf(homeAt);
  const whole = (names) => homeNames && homeNames[0] !== '~' && names[0] === '~' ? [...homeNames, ...names.slice(1)] : names;
  const names = whole(written), places = NEVER_ALLOWED[system];
  if (places.wide.some((place) => holds(names, whole(namesOf(place))))) return 'wide';
  if (places.apps.some((place) => { const at = whole(namesOf(place)); return holds(names, at) || inside(names, at); })) return 'apps';
  return null;
}
export const neverCopied = (name) => NEVER_COPIED_KINDS.some((kind) => String(name).toLowerCase().endsWith(kind));

export const NEVER_SAID = Object.freeze({
  wide: (folder) => `${folder} is never allowed: it is too wide; ask for the one folder inside it that you need`,
  apps: (folder) => `${folder} is never allowed: apps keep sign-ins, browsers, mail, messages and passwords there`,
  hidden: (folder) => `${folder} is never allowed: a name beginning with a dot is hidden, where keys and sign-ins are kept`,
});
/* A path as one line, as the contract's cutToLine makes it, every character a screen hides first made a space. */
export const cutToLine = (words) => { const one = shown(words).replace(/\s+/g, ' ').trim(); return one.length > MACHINE_SAID_CHARS ? `${one.slice(0, MACHINE_SAID_CHARS - 3)}…` : one; };
export const notAFolder = (path) => `"${cutToLine(path)}" is not a folder's path: name it from the home folder, like Documents/invoices`;
export function folderRefused(path, system, home) {
  const folder = folderPath(path);
  if (folder === null) return notAFolder(String(path));
  const why = neverAllowed(folder, system, home);
  return why ? NEVER_SAID[why](folder) : null;
}

/* The bytes the kernel signs: the stamp's fields in the contract's fixed order, its marks last when it has some. */
export function stampBytes(f) {
  const fields = [f.who, f.from, f.in, f.as, f.word, f.target, f.at, f.expires, f.kind ?? null, f.id ?? null, f.parent ?? null, f.body];
  return Buffer.from(JSON.stringify(f.marks ? [...fields, f.marks] : fields));
}
/* The marks an order carries beside its body, as the stamp covers them: an op's order carries its time alone. */
export const marksOf = ({ at }) => (at === undefined ? null : JSON.stringify({ at }));
export function signedByKernel(stamp, key) {
  try { return crypto.verify(null, stampBytes(stamp), key, Buffer.from(stamp.sig, 'base64')); }
  catch { return false; }
}

/* What a machine says when it does not obey her word, one sentence each. */
export const WORD_SAYS = Object.freeze({
  notAnOrder: 'that is not an order of the kernel',
  unsigned: 'the stamp does not check',
  otherBody: 'the stamp is for another order',
  notAnAllow: 'that order is not an allowance',
  notChats: 'that order does not switch her Claude chats on',
  doorOnlyOff: 'that order does not close the door to her running sessions, and the door is opened only on this computer',
  otherPerson: 'that order was asked by someone other than the person this machine is signed in as',
  otherMachine: 'that order is for another machine',
  noAsk: 'that request is not waiting on this machine',
  otherFolder: 'that order names another folder than the one this machine showed',
  expired: 'that order has expired',
  seen: 'that order was obeyed already',
  notARun: 'that order does not answer a run with once or always this kind',
});
const ORDER_KEYS = new Set(['id', 'kind', 'body', 'at', 'stamp']);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* The arguments of an order's op ({ verb, … }), unchecked: a forget is obeyed as it comes, it only closes. */
export function argsOf(order) {
  try { const b = JSON.parse(order.body); return isObject(b) && isObject(b.args) ? b.args : null; }
  catch { return null; }
}

/* An op's order as the kernel signed it, with `key`: its shape, the signature, and a stamp that is an op's and covers
 * this order's id, body and time. → { why } or { stamp, body, args }. */
function signedOp(order, key) {
  if (!isObject(order) || !isObject(order.stamp) || typeof order.body !== 'string' || typeof order.id !== 'string'
    || Object.keys(order).some((k) => !ORDER_KEYS.has(k))) return { why: WORD_SAYS.notAnOrder };
  const s = order.stamp;
  if (typeof s.sig !== 'string' || !signedByKernel(s, key)) return { why: WORD_SAYS.unsigned };
  const marks = marksOf(order);
  if (s.kind !== 'op' || order.kind !== 'op' || s.id !== order.id || (s.parent ?? null) !== null || s.body !== sha256Hex(order.body)
    || (s.marks ?? null) !== (marks === null ? null : sha256Hex(marks))) return { why: WORD_SAYS.otherBody };
  let body;
  try { body = JSON.parse(order.body); } catch { return { why: WORD_SAYS.notAnOrder }; }
  return { stamp: s, body, args: isObject(body) && isObject(body.args) ? body.args : null };
}

/* Why an order checked by signedOp is not for this machine as this person, or null: the stamp's who and word and the
 * body's person, then the machine named. */
const notOurs = ({ stamp: s, body, args }, ctx) =>
  s.who !== ctx.person || s.word !== ctx.person || body.person !== ctx.person ? WORD_SAYS.otherPerson
    : args.machine !== ctx.machine ? WORD_SAYS.otherMachine : null;

/* Whether an order is still in time and new: → { why } or { until }, how long its id is kept as seen. */
function inTime(order, ctx) {
  const until = Date.parse(order.stamp.expires) + ctx.marginMs;
  if (!(until > ctx.now)) return { why: WORD_SAYS.expired };
  if (ctx.seen(order.id)) return { why: WORD_SAYS.seen };
  return { until };
}

/**
 * Her allowance, checked here before anything is read: the kernel's signature with the key kept when this machine was
 * connected; that the stamp is an op's and covers this order's id, body and time; that the op is `machine-allow`; that
 * the person who asked is the one this machine is signed in as (the stamp's who and word, the body's person); that the
 * machine named is this one; that the ask is one it holds and the digest is that ask's folder's; that the order has not
 * expired, with `marginMs` for this clock and no more; that its id was not obeyed before; and that the folder is not one
 * no press allows. `ctx` = { key, person, machine, asks: Map(id → { folder }), seen(id), now (ms), marginMs, system,
 * home }. Answers { why } or { args, ask, until }, `until` how long its id is kept as seen.
 */
export function checkWord(order, ctx) {
  const op = signedOp(order, ctx.key);
  if (op.why) return op;
  const { args } = op;
  if (!args || args.verb !== 'machine-allow' || !ALLOW_KINDS.includes(args.kind)) return { why: WORD_SAYS.notAnAllow };
  const other = notOurs(op, ctx);
  if (other) return { why: other };
  const ask = typeof args.ask === 'string' ? ctx.asks.get(args.ask) : undefined;
  if (!ask) return { why: WORD_SAYS.noAsk };
  if (args.folderDigest !== folderDigest(ask.folder)) return { why: WORD_SAYS.otherFolder };
  const time = inTime(order, ctx);
  if (time.why) return time;
  const refused = folderRefused(ask.folder, ctx.system, ctx.home);
  if (refused) return { why: refused };
  return { args, ask, until: time.until };
}

/**
 * Her switch that opens her Claude chats to her agent, checked here as an allowance is, without its ask and digest: the
 * kernel's signature, an op's stamp over this order, the op `machine-chats` with `on` true, the person this machine is
 * signed in as, this machine, unexpired within `marginMs`, never obeyed before. Its off is obeyed as it comes, unchecked,
 * as a forget is: it only closes, and never reaches this check. `ctx` = { key, person, machine, seen(id), now, marginMs }.
 * Answers { why } or { until }, how long its id is kept as seen.
 */
export function checkChats(order, ctx) {
  const op = signedOp(order, ctx.key);
  if (op.why) return op;
  if (!op.args || op.args.verb !== 'machine-chats' || op.args.on !== true) return { why: WORD_SAYS.notChats };
  const other = notOurs(op, ctx);
  if (other) return { why: other };
  return inTime(order, ctx);
}

/**
 * Her press on a run, Run once or Always allow this kind, checked here before anything runs, in this order: the kernel's
 * signature with the key kept when this machine was connected; that the stamp is an op's and covers this order's id,
 * body and time; that the op is `machine-run` answering once or kind (Don't run never reaches this check: it only
 * closes); that the person who asked is the one this machine is signed in as, and the machine named is this one; that the
 * ask is one it holds and waiting; that the digest is that ask's (runDigest of its id, folder and command); that the
 * order has not expired, with `marginMs` for this clock and no more, and was never obeyed before; that the command,
 * classed again now, is not refused; that a kind is never pressed for a command always asked, nor where this machine's
 * own word does not count (`here` false), since a kind is kept here. `ctx` = { key, person, machine, asks: Map(id → {
 * id, folder, command }), seen(id), now, marginMs, classOf(command, folder), here }. Answers { why } or { args, ask,
 * class, until }, `until` how long its id is kept as seen.
 */
export function checkRun(order, ctx) {
  const op = signedOp(order, ctx.key);
  if (op.why) return op;
  const { args } = op;
  if (!args || args.verb !== 'machine-run' || !['once', 'kind'].includes(args.answer)) return { why: WORD_SAYS.notARun };
  const other = notOurs(op, ctx);
  if (other) return { why: other };
  const ask = typeof args.ask === 'string' ? ctx.asks.get(args.ask) : undefined;
  if (!ask) return { why: RUN_SAYS.notWaiting };
  if (args.commandDigest !== runDigest(ask.id, ask.folder, ask.command)) return { why: RUN_SAYS.otherCommand };
  const time = inTime(order, ctx);
  if (time.why) return time;
  const c = ctx.classOf(ask.command, ask.folder);
  if (c.refused) return { why: runRefusedSaid(c) };
  if (args.answer === 'kind' && c.asks) return { why: RUN_SAYS.alwaysAsks };
  if (args.answer === 'kind' && !ctx.here) return { why: RUN_SAYS.notHere };
  return { args, ask, class: c, until: time.until };
}
