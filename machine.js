/* atelier · a person's machine connected to the computer of her own 1:1, in the contract's own words.
 *
 * The CLI cannot import the core, so this file carries its copy of what the core's contract/machine.ts and
 * contract/stamp.ts say a machine reads: a folder's one form and its digest, the places no press allows, the kinds of
 * file never copied, the shapes of the ids, and the stamp's signed bytes. test/machine.test.js holds each copy to the
 * contract's values. Then the one check a machine makes on her word (checkWord) before it obeys an allowance.
 *
 * Kept free of packages (node builtins and limits.js).
 */
import crypto from 'node:crypto';
import { MACHINE_ID_BYTES, MACHINE_SAID_CHARS } from './limits.js';

/* A machine by its id, made once at random by the program on it: `mc-` and hex, the contract's idShape('mc'). */
export const MACHINE_ID = /^mc-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* An ask of the agent by the id its computer's supervisor gives it: idShape('fa'). */
export const FOLDER_ASK_ID = /^fa-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
export const newMachineId = () => `mc-${crypto.randomBytes(MACHINE_ID_BYTES).toString('hex')}`;

export const ALLOW_KINDS = Object.freeze(['once', 'always']);
export const MACHINE_SYSTEMS = Object.freeze(['darwin', 'win32']);
export const MACHINE_DIDS = Object.freeze(['asked', 'allowed', 'declined', 'removed', 'looked', 'copied', 'refused']);

/* A character a screen hides or reorders: a control character, a soft hyphen, a direction mark, embedding or isolate, a zero-width one, a line or paragraph separator. */
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/u;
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
const cutToLine = (words) => { const one = shown(words).replace(/\s+/g, ' ').trim(); return one.length > MACHINE_SAID_CHARS ? `${one.slice(0, MACHINE_SAID_CHARS - 3)}…` : one; };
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
  noAsk: 'that request is not waiting on this machine',
  otherFolder: 'that order names another folder than the one this machine showed',
  expired: 'that order has expired',
  seen: 'that order was obeyed already',
});
const ORDER_KEYS = new Set(['id', 'kind', 'body', 'at', 'stamp']);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* The arguments of an order's op ({ verb, … }), unchecked: a forget is obeyed as it comes, it only closes. */
export function argsOf(order) {
  try { const b = JSON.parse(order.body); return isObject(b) && isObject(b.args) ? b.args : null; }
  catch { return null; }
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
  if (!isObject(order) || !isObject(order.stamp) || typeof order.body !== 'string' || typeof order.id !== 'string'
    || Object.keys(order).some((k) => !ORDER_KEYS.has(k))) return { why: WORD_SAYS.notAnOrder };
  const s = order.stamp;
  if (typeof s.sig !== 'string' || !signedByKernel(s, ctx.key)) return { why: WORD_SAYS.unsigned };
  const marks = marksOf(order);
  if (s.kind !== 'op' || order.kind !== 'op' || s.id !== order.id || (s.parent ?? null) !== null || s.body !== sha256Hex(order.body)
    || (s.marks ?? null) !== (marks === null ? null : sha256Hex(marks))) return { why: WORD_SAYS.otherBody };
  let body;
  try { body = JSON.parse(order.body); } catch { return { why: WORD_SAYS.notAnOrder }; }
  const args = isObject(body) && isObject(body.args) ? body.args : null;
  if (!args || args.verb !== 'machine-allow' || !ALLOW_KINDS.includes(args.kind)) return { why: WORD_SAYS.notAnAllow };
  if (s.who !== ctx.person || s.word !== ctx.person || body.person !== ctx.person) return { why: WORD_SAYS.otherPerson };
  if (args.machine !== ctx.machine) return { why: WORD_SAYS.otherMachine };
  const ask = typeof args.ask === 'string' ? ctx.asks.get(args.ask) : undefined;
  if (!ask) return { why: WORD_SAYS.noAsk };
  if (args.folderDigest !== folderDigest(ask.folder)) return { why: WORD_SAYS.otherFolder };
  const until = Date.parse(s.expires) + ctx.marginMs;
  if (!(until > ctx.now)) return { why: WORD_SAYS.expired };
  if (ctx.seen(order.id)) return { why: WORD_SAYS.seen };
  const refused = folderRefused(ask.folder, ctx.system, ctx.home);
  if (refused) return { why: refused };
  return { args, ask, until };
}
