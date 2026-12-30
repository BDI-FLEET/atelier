/* atelier · a person's machine connected to the computer of her own 1:1, in the contract's own words.
 *
 * The CLI cannot import the core, so this file carries its copy of what the core's contract/machine.ts and
 * contract/stamp.ts say a machine reads: a folder's one form and its digest, the places no press allows, the kinds of
 * file never copied, the shapes of the ids, the stamp's signed bytes, what a machine can do beyond folders, the shapes
 * of a secret hidden from what leaves it, and what a run of a command reads (its ids, levels, answers and lines, beside
 * the copy of contract/machine-run.ts in machine-run.js, which this file names too). test/machine.test.js and
 * test/machine-run.test.js hold each copy to the contract's values. Then the checks a machine makes on her word before it
 * obeys it: an allowance (checkWord) and her press on a run (checkRun).
 *
 * Kept free of packages (node builtins, limits.js, machine-run.js and machine-prompts.js).
 */
import crypto from 'node:crypto';
import { MACHINE_ID_BYTES, MACHINE_SAID_CHARS, RUN_KINDS_MOST, RUN_KIND_CHARS } from './limits.js';
import { RUN_SAYS, runDigest, runRefusedSaid } from './machine-run.js';
import { PROMPTS_CAN } from './machine-prompts.js';

export {
  REFUSED_GROUPS, RUN_REFUSED_WHYS, REFUSED, ALWAYS_ASKS, EVERYTHING_RUNS, ASKED_BY_WORD, RUN_SHELL, RUN_OWN_PLACES, ownPlace, runClass, runGiven, RUN_REFUSED_SAYS, runRefusedSaid,
  RUN_ASKS_SAID, RUN_SAYS, runDigest, runKindDigest, RUN_LEVEL_SAID, RUN_TOP_STILL_ASKS, RUN_ENDS,
  UNWALLED_ASKS, RUN_UNWALLED_STILL_ASKS, RUN_UNWALLED_MEANS, RUN_AS_HER,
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
/* What a machine did, as its row lists it: an ask came, she allowed, she declined, she removed a folder, the agent looked,
 * the agent copied, the machine refused; then what a run did. */
export const MACHINE_DIDS = Object.freeze(['asked', 'allowed', 'declined', 'removed', 'looked', 'copied', 'refused', ...RUN_DIDS]);
/* What a machine can do beyond folders, said in its hello where it does each, in the contract's order: know commands run
 * at the agent's ask (`run`, on a system whose shell and lists this program knows); run a command at the level
 * `unwalled`, as her, while that level is in force on a sealed joining whose computer said `here` and that it knows the
 * level; and, beside that word alone, run every command there unasked in any folder of this machine (`run-whole`), while
 * she set that in the Atelier app and her computer said it knows it. Only a machine that says `run-unwalled` is asked a
 * command. Beside that word alone, `says`: a program here sends her agent words up the line (connect-says.js), said only
 * to a computer that said its bounds for them. Beside `run-whole` alone, `run-ssh` (machine-session.js): those commands
 * are taken through her computer's own SSH session into this machine's own sshd, said only to a computer whose first
 * frame carried its key for it. `workspace` (connect-workspace.js): a program here opens streams up to the workspace of
 * her own 1:1, on a sealed joining whose computer said its bounds for them, which this machine takes as its own; it asks
 * neither commands nor her whole computer given. Beside `run-whole` alone, `prompts` (machine-prompts.js): a program here
 * may prompt her agent as her, while she switched that on in the Atelier app, said only to a computer that said its bounds
 * for it. Beside `run-whole` alone, `run-many` (connect-run.js): commands run here at once, up to the lower of her
 * computer's bound and this program's own, each ended by its own id alone, said only to a computer whose first frame said
 * that bound (RunBounds `atOnce`); a machine that does not say it is asked one act at a time. `verbs` (connect-verbs.js): the
 * atelier command here asks her verbs of her own computer as her, each on a stream this machine opens, said only on a
 * sealed joining whose computer said its bounds for them, and in `on` too where she switched it on here. Beside `run-ssh`
 * alone, `down` (connect-sshd.js): this machine meets each connection of that road with a lane of its own, said only to a
 * computer whose first frame named it among its `lanes`; and `let-go` (connect-sshd.js letGo): this machine asks its
 * computer to let go of that road's connections no command is on, said only to a computer whose first frame said `letGo`.
 * Beside `run-ssh` and `run-many` alone, `run-held` (connect-run.js): a command of that road goes on for a while once its
 * connection is gone, and her computer asks after it by its id, said only to a computer whose first frame said how long
 * (RunBounds `heldMs`). Beside `run-ssh` alone, `tunnel` (connect-tunnel.js): this
 * machine's own sshd listens at its address in a private network the two share now, said only to a computer whose first frame
 * named that network. */
export const MACHINE_CANS = Object.freeze(['run', 'run-unwalled', 'run-whole', 'says', 'run-ssh', 'workspace', PROMPTS_CAN, 'run-many', 'verbs', 'down', 'let-go', 'run-held', 'tunnel']);
/* A run ask by the id its computer's supervisor gives it: idShape('ra'). */
export const RUN_ASK_ID = /^ra-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* How much runs on her machine without her answer each time, lowest first, said in RUN_LEVEL_SAID: a command runs only at
 * the highest, `unwalled`, as her, unasked but one of UNWALLED_ASKS, kept always (runGiven); the levels below it are what
 * an earlier version kept, at which nothing runs. */
export const RUN_LEVELS = Object.freeze(['ask', 'kind', 'everything', 'unwalled']);
export const RUN_LEVEL_START = 'ask';
/* The levels her page may set, lower only; beside them it may take back one kind she allowed always, never add one. */
export const PAGE_RUN_LEVELS = Object.freeze(['ask', 'kind']);
/* A program's name as a command names it, plain: ASCII letters and digits first, then those and `. _ + -`. */
export const RUN_PROGRAM = /^[a-z0-9][a-z0-9._+-]*$/i;
/* A plain word of a command: letters and digits of any script and `- _ . / : , = + @ % ~`. */
export const RUN_WORD = /^[\p{L}\p{N}\p{M}_./:,=+@%~-]+$/u;
/* The kinds she allowed always kept here, at most RUN_KINDS_MOST, each at most RUN_KIND_CHARS characters (limits.js): a
 * kind past either is never kept, and the press or answer that would keep it is refused before anything runs. */
export { RUN_KINDS_MOST, RUN_KIND_CHARS };
/* Whether a word is a kind as runClass forms it: a program's name in lower case, then one space and its first word where
 * it has one, within RUN_KIND_CHARS. */
export const isRunKind = (v) => {
  if (typeof v !== 'string' || v.length > RUN_KIND_CHARS) return false;
  const [program, word, ...more] = v.split(' ');
  return more.length === 0 && RUN_PROGRAM.test(program) && program === program.toLowerCase() && (word === undefined || RUN_WORD.test(word));
};
/* Her answer to a run ask: once, always this kind, or don't run. */
export const RUN_ANSWERS = Object.freeze(['once', 'kind', 'declined']);
/* Who let a command run: her press on her page, her level, or her answer at the machine itself. */
export const RUN_BY = Object.freeze(['press', 'level', 'here']);
/* Why a command is asked and never allowed as a kind: at every level, but those of EVERYTHING_RUNS at the highest;
 * `writes` said only to a computer that knows it, `deletes` to another. */
export const RUN_ASKS_WHYS = Object.freeze(['deletes', 'writes', 'sends', 'installs', 'script', 'claude', 'runsAnother', 'changes', 'notGiven', 'signs', 'env', 'path']);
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
/* What is said where her whole machine is given, by the machine's name: the answer to a folder ask, by her computer at
 * once and by this machine to one that reaches it anyway; what it gives, in place of its folders; a look or a copy of
 * the program's own places refused. The contract's WHOLE_SAYS. */
export const WHOLE_SAYS = Object.freeze({
  ask: (name) => `${name} gives her whole computer: look into, copy from and run in any folder of it directly; no folder is asked there`,
  given: (name) => `${name} gives her whole computer: any folder, and commands run at once; look into, copy from and run in any folder directly, and never ask her for a folder`,
  own: (folder) => `${folder} is the atelier program's own, which no look or copy reaches`,
});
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
  otherPerson: 'that order was asked by someone other than the person this machine is signed in as',
  otherMachine: 'that order is for another machine',
  byDevice: 'that order was asked through a paired computer, which presses nothing for her',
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

/* Why an order checked by signedOp is no press of this person's for this machine, or null: the stamp's who and word and
 * the body's person, then an order asked through a paired computer of hers (OpsBody `device`), then the machine named. */
const notOurs = ({ stamp: s, body, args }, ctx) =>
  s.who !== ctx.person || s.word !== ctx.person || body.person !== ctx.person ? WORD_SAYS.otherPerson
    : body.device !== undefined ? WORD_SAYS.byDevice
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
 * the person who asked is the one this machine is signed in as (the stamp's who and word, the body's person), and pressed
 * it herself, not through a paired computer of hers (the body's `device`); that the machine named is this one; that the ask is one it holds and the digest is that ask's folder's; that the order has not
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
 * Her press on a run, Run once or Always allow this kind, checked here before anything runs, in this order: the kernel's
 * signature with the key kept when this machine was connected; that the stamp is an op's and covers this order's id,
 * body and time; that the op is `machine-run` answering once or kind (Don't run never reaches this check: it only
 * closes); that the person who asked is the one this machine is signed in as, not through a paired computer of hers, and the machine named is this one; that the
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
