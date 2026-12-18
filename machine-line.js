/* atelier · the machines' door, in the core's contract's own words (contract/machine-line.ts).
 *
 * The CLI cannot import the core, so this file carries its copy of what a machine reads there: the door's path on the
 * portal's address and its three routes, the joining's id and the header the pipe names it in, the line sign-in's mark,
 * a line key's one form, the words the kernel vouches for her computer's host key in, the two ways her computer's key
 * can change, the user and the beat of the machine's ssh, what rides a sealed joining alone and what the agent is told
 * where a machine is connected the older way, the door's word for a bell another one replaced, and the kernel's key's
 * fingerprint as a person compares it. test/machine-line.test.js holds each copy to the contract's values. Then the
 * check the machine makes of a vouch before its ssh starts (checkVouch).
 *
 * Inside the SSH session of a joining the frames of contract/machine.ts ride as they do on the older road, one JSON
 * object a line each way (frameLine): down, each MachineDown; up, each answer with its frame's `n`, and her own word
 * (MachineHere).
 *
 * Kept free of packages (node builtins, limits.js, machine.js and machine-key.js).
 */
import crypto from 'node:crypto';
import { KEY_TYPE, fingerprintOf } from './machine-key.js';
import { signedByKernel } from './machine.js';
import { MACHINE_SSH_ALIVE_S, MACHINE_SSH_ALIVE_COUNT, MACHINE_SSH_CONNECT_S } from './limits.js';

/* Where the system's door answers on the portal's address: services.yaml parts.machines.path. */
export const MACHINES_DOOR_PATH = '/machines';
/* A door's path: `/` and words of lower-case letters, digits and `-`, never ending in `/`. */
export const MACHINES_PATH = /^(?:\/[a-z0-9-]+)+$/;
/* The door's routes under its path: the bell, the machine's report, the pipe of one joining. */
export const MACHINES_ROUTES = Object.freeze({ bell: Object.freeze({ method: 'POST', at: 'line' }), report: Object.freeze({ method: 'POST', at: 'report' }), pipe: Object.freeze({ method: 'GET', at: 'pipe' }) });
export const machinesPathOf = (door, route) => `${door}/${MACHINES_ROUTES[route].at}`;
/* The door's path a system names in the portal's answer with its kernel's key ({ key, door }); `fallback` where it names
 * none, as an older core's does. */
export const doorPathOf = (answer, fallback = MACHINES_DOOR_PATH) => (typeof answer?.door === 'string' && MACHINES_PATH.test(answer.door) ? answer.door : fallback);

/* A joining by the id the door gives it: `jn-` and hex, the contract's idShape('jn'). */
export const JOINING_ID = /^jn-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* The header the pipe names its joining in, beside the line sign-in's Authorization. */
export const JOINING_HEADER = 'x-atelier-joining';

/* The start of a line sign-in's held secret: what accounts mints for `atelier connect` alone. */
export const LINE_HELD_MARK = 'line-';
export const isLineHeld = (held) => typeof held === 'string' && held.startsWith(LINE_HELD_MARK);

/* The one kind of key on the line, the machine's and her computer's host key alike. */
export const LINE_KEY_TYPE = KEY_TYPE;
const ED25519_BYTES = 32;
/* Base64's letters, its padding read by encoding the bytes again (lineKeyOf). */
const BASE64 = /^[A-Za-z0-9+/]+=*$/;
/* A public key's line in its one form, `ssh-ed25519 <base64>` with no comment, or null: the contract's lineKeyOf. */
export function lineKeyOf(text) {
  if (typeof text !== 'string') return null;
  const [type, blob] = text.trim().split(/\s+/);
  if (type !== LINE_KEY_TYPE || !blob || !BASE64.test(blob)) return null;
  const bytes = Buffer.from(blob, 'base64'), typed = 4 + type.length;
  if (bytes.toString('base64') !== blob || bytes.length !== typed + 4 + ED25519_BYTES) return null;
  if (bytes.readUInt32BE(0) !== type.length || bytes.subarray(4, typed).toString('latin1') !== type || bytes.readUInt32BE(typed) !== ED25519_BYTES) return null;
  return `${type} ${blob}`;
}

/* What atelier connect shows of the kernel's key, for a person to compare by eye with her approve page: the contract's
 * kernelKeyFingerprint, the fingerprint ssh-keygen prints of the same key written as an ssh-ed25519 line; null for a
 * text that is no Ed25519 public key in PEM. */
export function kernelKeyFingerprint(pem) {
  if (typeof pem !== 'string' || !pem.trimStart().startsWith('-----BEGIN PUBLIC KEY-----')) return null;
  let raw;
  try {
    const key = crypto.createPublicKey(pem);
    if (key.asymmetricKeyType !== 'ed25519') return null;
    raw = Buffer.from(key.export({ format: 'jwk' }).x ?? '', 'base64url');
  } catch { return null; }
  return raw.length === ED25519_BYTES ? fingerprintOf(ed25519Line(raw)) : null;
}
/* An Ed25519 key's 32 bytes as a line key in its one form (lineKeyOf). */
export function ed25519Line(raw) {
  const field = (b) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length); return Buffer.concat([n, b]); };
  return `${LINE_KEY_TYPE} ${Buffer.concat([field(Buffer.from(LINE_KEY_TYPE)), field(raw)]).toString('base64')}`;
}

/* The first word of the words her computer asks the kernel to vouch for. */
export const LINE_HOST_WORDS = 'machine-line-host';
export const lineHostWords = (hostKey) => { const k = lineKeyOf(hostKey); return k === null ? null : `${LINE_HOST_WORDS} ${k}`; };
/* The host key a vouch's words name, in its one form, or null where the words are not lineHostWords of a key. */
export function hostKeyVouched(words) {
  if (typeof words !== 'string' || !words.startsWith(`${LINE_HOST_WORDS} `)) return null;
  const key = lineKeyOf(words.slice(LINE_HOST_WORDS.length + 1));
  return key !== null && lineHostWords(key) === words ? key : null;
}

/* The kind of the kernel's ticket that vouches for a computer's words. */
export const VOUCH = 'vouch';
/* Her computer's key changed: `same`, the computer pinned vouches for a new key; `other`, another computer of hers vouches. */
export const HOST_CHANGES = Object.freeze(['same', 'other']);
/* The user her computer's sshd takes a joining as. */
export const LINE_USER = 'machine';
/* The machine's ssh: a sign of life every `aliveS`, the session ended after `aliveCount` unanswered, `connectS` the longest its connection waits. */
export const MACHINE_SSH = Object.freeze({ aliveS: MACHINE_SSH_ALIVE_S, aliveCount: MACHINE_SSH_ALIVE_COUNT, connectS: MACHINE_SSH_CONNECT_S });
/* The frames taken on a sealed joining alone, by their key: her own word on the machine, every frame that runs
 * anything here (the agent's run ask, her press, level and off on a run, and a run's stop), and every frame of the
 * door to her running sessions (the list, a question, the wait for what came of it), and every frame of a task (the
 * task, her press, the wait for what came of it). */
export const SEALED_ONLY = Object.freeze(['here', 'run', 'runWord', 'runStop', 'running', 'doorAsk', 'doorWord', 'doorWait', 'taskAsk', 'taskWord', 'taskWait']);
/* What the agent is told where it asks a machine connected the older way to run anything: one sentence it passes on to her. */
export const NOT_SEALED = (name) => `${name} is connected the older way and cannot run commands: ask her to update atelier there (Profile, Connect this computer, step 1 again)`;
/* Whether an answer's body is the door's own refusal, its mark beside its sentence and nothing else ({ refused, door: true }):
 * the portal's own refusals never carry it. */
export const isDoorRefusal = (body) => isObject(body) && Object.keys(body).length === 2 && typeof body.refused === 'string' && body.door === true;

/* The door's word in a bell's `closed` where another bell of the same sign-in opened. */
export const MACHINES_DOOR_SAYS = Object.freeze({ replaced: 'another line of this sign-in opened' });

/* One frame or answer as it rides the SSH session: one JSON object, then a line break. */
export const frameLine = (obj) => `${JSON.stringify(obj)}\n`;

/* What the machine says of a vouch it does not take, one sentence each. */
export const VOUCH_SAYS = Object.freeze({
  notAVouch: 'what came with the joining is not the system\'s vouch for your computer\'s key',
  unsigned: 'the vouch for your computer\'s key does not check with the system\'s key this computer kept',
  otherWords: 'the vouch\'s stamp is for other words than the ones it came with',
  otherPerson: 'the vouch for your computer\'s key is aimed at someone other than the person this computer is signed in as',
  expired: 'the vouch for your computer\'s key has expired',
  notComputer: 'the vouch is not a computer\'s own word',
  notHostKey: 'the vouch names no key of your computer',
});

const VOUCH_KEYS = new Set(['id', 'kind', 'body', 'stamp']);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sha256Hex = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

/**
 * A joining's vouch, checked here before anything of it is used: its shape, a ticket and nothing more; the kernel's
 * signature with the key kept for this sign-in; that its stamp covers these words, this id, no parent and no marks; that
 * it is a vouch, never an op's order; that it is aimed at the person this machine is signed in as; that it has not
 * expired, with `marginMs` for this clock and no more; that it is a computer's own word (who, from and word the same);
 * and that its words name a host key (hostKeyVouched). `ctx` = { key, person, pinned, now (ms), marginMs }, `pinned` the
 * computer this machine joined first, or null. → { why }, or { key, computer, chat, other }: the host key in its one form,
 * the computer that vouched, the chat its stamp names (her own 1:1, whose primary agent asked the kernel for it), and
 * whether it is another than the one pinned, which is never taken here.
 */
export function checkVouch(vouch, ctx) {
  if (!isObject(vouch) || !isObject(vouch.stamp) || typeof vouch.id !== 'string' || typeof vouch.body !== 'string'
    || Object.keys(vouch).some((k) => !VOUCH_KEYS.has(k))) return { why: VOUCH_SAYS.notAVouch };
  const s = vouch.stamp;
  if (typeof s.sig !== 'string' || !signedByKernel(s, ctx.key)) return { why: VOUCH_SAYS.unsigned };
  if (s.body !== sha256Hex(vouch.body) || (s.id ?? null) !== vouch.id || (s.parent ?? null) !== null || (s.marks ?? null) !== null
    || (s.kind ?? null) !== (vouch.kind ?? null)) return { why: VOUCH_SAYS.otherWords };
  if (vouch.kind !== VOUCH) return { why: VOUCH_SAYS.notAVouch };
  if (s.target !== ctx.person) return { why: VOUCH_SAYS.otherPerson };
  if (!(Date.parse(s.expires) + ctx.marginMs > ctx.now)) return { why: VOUCH_SAYS.expired };
  if (typeof s.from !== 'string' || s.who !== s.from || s.word !== s.from) return { why: VOUCH_SAYS.notComputer };
  const key = hostKeyVouched(vouch.body);
  if (key === null) return { why: VOUCH_SAYS.notHostKey };
  return { key, computer: s.from, chat: s.in, other: !!ctx.pinned && ctx.pinned !== s.from };
}
