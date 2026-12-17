/* atelier · a machine's own key as the host is handed it: the shape of its public line, its fingerprint, and the line
 * activation that carries it. The one place these words are written: the core's contract says them in its own words, and
 * a change there is a change here alone.
 *
 *   public line      `ssh-ed25519 <base64> [comment]`, one line, the base64 that of the key's blob (its type, then its 32
 *                    bytes, each as an ssh string), the comment plain letters, digits, dots, dashes and underscores, the
 *                    whole within MACHINE_KEY_LINE_CHARS
 *   fingerprint      `SHA256:` and the blob's SHA-256 in base64 with no padding, as ssh-keygen -lf prints it; the
 *                    kernel's Ed25519 key is shown in the same form, over the public line it would have
 *   line activation  { machine, line: true, key }: the machine's name and its public line, as `atelier connect` asks for
 *                    a sign-in of its own (core contract/signin.ts, activate)
 *
 * Kept free of packages (node builtins and limits.js).
 */
import crypto from 'node:crypto';
import { MACHINE_KEY_LINE_CHARS } from './limits.js';

export const KEY_TYPE = 'ssh-ed25519';
/* The bytes of an Ed25519 public key. */
const KEY_BYTES = 32;
/* The bytes that give an ssh string's length. */
const LENGTH_BYTES = 4;
const LINE = /^(\S+) ([A-Za-z0-9+/]+=*)(?: ([A-Za-z0-9._-]+))?$/;

/* The blob of an Ed25519 key written in `b64` as one base64 in its one form: its type and its key, nothing after; else null. */
function blobOf(b64) {
  const blob = Buffer.from(b64, 'base64');
  if (blob.toString('base64') !== b64) return null;
  let at = 0;
  const next = () => {
    if (at + LENGTH_BYTES > blob.length) return null;
    const n = blob.readUInt32BE(at), from = at + LENGTH_BYTES;
    if (from + n > blob.length) return null;
    at = from + n;
    return blob.subarray(from, at);
  };
  const type = next(), key = next();
  return type?.toString('latin1') === KEY_TYPE && key?.length === KEY_BYTES && at === blob.length ? blob : null;
}

/* The public line of a machine's key in `text`, the line ending of its file left out, when it is one in the shape above; else null. */
export function keyLineOf(text) {
  if (typeof text !== 'string') return null;
  const line = text.replace(/\r?\n$/, '');
  if (line.length > MACHINE_KEY_LINE_CHARS) return null;
  const m = LINE.exec(line);
  return m && m[1] === KEY_TYPE && blobOf(m[2]) ? line : null;
}

/* The fingerprint of a public line in the shape above, as ssh-keygen -lf prints it; null for any other text. */
export function fingerprintOf(text) {
  const line = keyLineOf(text);
  if (!line) return null;
  return `SHA256:${crypto.createHash('sha256').update(blobOf(line.split(' ')[1])).digest('base64').replace(/=+$/, '')}`;
}

/* The fingerprint of the kernel's Ed25519 public key `pem` in the form of a line key's (fingerprintOf), over the public
 * line it would have; null for a key of another kind or no key. */
export function kernelFingerprintOf(pem) {
  let jwk;
  try { jwk = crypto.createPublicKey(pem).export({ format: 'jwk' }); } catch { return null; }
  if (jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519') return null;
  const str = (b) => { const n = Buffer.alloc(LENGTH_BYTES); n.writeUInt32BE(b.length); return Buffer.concat([n, b]); };
  return fingerprintOf(`${KEY_TYPE} ${Buffer.concat([str(Buffer.from(KEY_TYPE)), str(Buffer.from(jwk.x, 'base64url'))]).toString('base64')}`);
}

/* The line activation's body for the machine named `machine` with its public line `key`: a key in no other shape never goes into one. */
export function lineActivation({ machine, key }) {
  if (keyLineOf(key) !== key) throw new Error('a line activation carries a machine\'s public line alone');
  return { machine, line: true, key };
}
