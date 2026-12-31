/* atelier connect · this machine's own key for the line held in memory, and the ssh-agent that signs with it, where the
 * Atelier app keeps the key (connect-kept.js) and no file of it is there for ssh to read.
 *
 * The agent speaks the two requests of the agent protocol ssh needs (draft-ietf-sshm-ssh-agent): the list of its one
 * identity, and a signature by it; every other request is refused. It signs nothing but an ssh sign-in by that key (the
 * words of RFC 4252, publickey, and OpenSSH's own form of them that names the server's key too): never a file, a commit or
 * any other bytes. The protocol does not say which connection a sign-in is of, so it signs one asked by any program of this
 * user that reaches its socket.
 *
 * The socket stands only while an ssh of this line may sign in: `hold` opens it for one sign-in, and it is removed with its
 * folder once as many signatures were given as sign-ins it was held for, each needing one, whatever becomes of their
 * connections, or at the last release before that. It lies in a folder of its own, 0700, in the run's door folder
 * (connect-state.js openDoor), itself 0600, and `link`, one place that stays the same, points to it for as long, since the
 * lines atelier ssh-config prints are written once; a link too long for a program to reach a socket by (reaches) is not one a session is given.
 *
 * On Windows it stands on a named pipe in place of the socket (connect-endpoint.js), under another name each time it is
 * opened, so no other account can wait at a name it saw; there is no link to it, so only the run's own ssh is told of it.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { KEY_TYPE, fingerprintOf } from './machine-key.js';
import { endpointAt } from './connect-endpoint.js';
import { AGENT_MESSAGE_BYTES, SOCKET_PATH_BYTES, SSH_CONTROL_ADDED_BYTES } from './limits.js';

/* The bytes an Ed25519 private key is made of. */
export const SEED_BYTES = 32;
export const AGENT_SAYS = Object.freeze({ notOpened: 'this computer\'s key could not be offered to ssh, since its socket could not be opened' });
const FAILURE = 5, LIST = 11, LISTED = 12, SIGN = 13, SIGNED = 14, SIGN_IN = 50;
const FOLDER = 'agent', SOCKET = 'key.sock';
/* The bytes before the seed in a PKCS #8 Ed25519 private key. */
const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');
const METHODS = Object.freeze({ plain: 'publickey', bound: 'publickey-hostbound-v00@openssh.com' });

const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
/* An ssh string: its length, then its bytes. */
const str = (b) => { const bytes = Buffer.from(b); return Buffer.concat([u32(bytes.length), bytes]); };
/* What is read of `buf` in order: each step null, and `over` false, once it is short. */
export function sshReader(buf) {
  let at = 0, short = false;
  const take = (n) => { if (short || at + n > buf.length) { short = true; return null; } at += n; return buf.subarray(at - n, at); };
  const num = () => take(4)?.readUInt32BE(0) ?? null;
  return { take, num, string: () => { const n = num(); return n === null ? null : take(n); }, over: () => !short && at === buf.length };
}

/** Whether a program can reach a socket by the path `p`. */
export const reaches = (p) => Buffer.byteLength(p) <= SOCKET_PATH_BYTES;
/* Whether ssh can make its control socket at `p`. */
export const controls = (p) => Buffer.byteLength(p) + SSH_CONTROL_ADDED_BYTES <= SOCKET_PATH_BYTES;

/** The key made of `seed`: → { key, its public line with `comment`, fingerprint, blob, sign(bytes) }. */
export function keyOfSeed(seed, comment) {
  const own = crypto.createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: 'der', type: 'pkcs8' });
  const blob = Buffer.concat([str(KEY_TYPE), str(Buffer.from(crypto.createPublicKey(own).export({ format: 'jwk' }).x, 'base64url'))]);
  const key = `${KEY_TYPE} ${blob.toString('base64')} ${comment}`;
  return { key, fingerprint: fingerprintOf(key), blob, sign: (bytes) => crypto.sign(null, bytes, own) };
}

/** The seed of the Ed25519 private key in `text` as ssh-keygen writes one with no passphrase; null for anything else. */
export function seedIn(text) {
  const m = /^-----BEGIN OPENSSH PRIVATE KEY-----\n([A-Za-z0-9+/=\n]+)-----END OPENSSH PRIVATE KEY-----\n?$/.exec(String(text).replaceAll('\r\n', '\n'));
  if (!m) return null;
  const r = sshReader(Buffer.from(m[1], 'base64'));
  if (r.take(15)?.toString('latin1') !== 'openssh-key-v1\0' || r.string()?.toString() !== 'none' || r.string()?.toString() !== 'none') return null;
  r.string();
  if (r.num() !== 1) return null;
  r.string();
  const inner = sshReader(r.string() ?? Buffer.alloc(0)), check = inner.num();
  if (check === null || check !== inner.num() || inner.string()?.toString() !== KEY_TYPE) return null;
  const shown = inner.string(), both = inner.string();
  if (shown?.length !== SEED_BYTES || both?.length !== 2 * SEED_BYTES || !both.subarray(SEED_BYTES).equals(shown)) return null;
  return Buffer.from(both.subarray(0, SEED_BYTES));
}

/** Whether `data` is what an ssh client signs to sign in with the key `blob`, and nothing else. */
export function isSignIn(data, blob) {
  const r = sshReader(data);
  if (!r.string()?.length || r.take(1)?.[0] !== SIGN_IN || r.string() === null || r.string()?.toString() !== 'ssh-connection') return false;
  const method = r.string()?.toString();
  if (!Object.values(METHODS).includes(method) || r.take(1)?.[0] !== 1 || r.string()?.toString() !== KEY_TYPE || !r.string()?.equals(blob)) return false;
  if (method === METHODS.bound && r.string() === null) return false;
  return r.over();
}

/* The answer to one request, `message` its type and its body. */
function answerTo(message, own) {
  if (!own) return Buffer.from([FAILURE]);
  if (message.length === 1 && message[0] === LIST) return Buffer.concat([Buffer.from([LISTED]), u32(1), str(own.blob), str(own.key.split(' ')[2])]);
  if (message[0] !== SIGN) return Buffer.from([FAILURE]);
  const r = sshReader(message.subarray(1)), blob = r.string(), data = r.string();
  r.num();
  if (!r.over() || !blob.equals(own.blob) || !isSignIn(data, own.blob)) return Buffer.from([FAILURE]);
  return Buffer.concat([Buffer.from([SIGNED]), str(Buffer.concat([str(KEY_TYPE), str(own.sign(data))]))]);
}

/**
 * The agent of `own()`, the key now (keyOfSeed), its socket `at` under `folder`, pointed to by `link`, or a pipe where
 * `folder` is null, `at` then where it was opened last: → { at, hold(), end() }.
 * `hold()`, one for each sign-in, resolves once the socket stands, with the release that lets it go sooner, and fails with a
 * sentence where it could not be opened; `end()` removes it whoever holds it.
 */
export function keyAgent({ own, folder, link }) {
  const dir = folder === null ? null : path.join(folder, FOLDER), conns = new Set();
  const holders = new Set();
  let at = endpointAt(dir, SOCKET);
  /* `unsigned`: how many of the sign-ins it was held for since it opened no signature was given to. */
  let unsigned = 0, server = null, ended = false, chain = Promise.resolve();
  const gone = () => { for (const p of dir ? [link, dir] : []) try { fs.rmSync(p, { recursive: true, force: true }); } catch {} };

  function served(c) {
    conns.add(c);
    c.on('close', () => conns.delete(c));
    c.on('error', () => {});
    let held = Buffer.alloc(0);
    c.on('data', (d) => {
      held = Buffer.concat([held, d]);
      while (held.length >= 4) {
        const n = held.readUInt32BE(0);
        if (n < 1 || n > AGENT_MESSAGE_BYTES) { c.destroy(); return; }
        if (held.length < 4 + n) return;
        const message = held.subarray(4, 4 + n);
        held = held.subarray(4 + n);
        const answer = answerTo(message, own());
        c.write(str(answer), (e) => { if (!e && answer[0] === SIGNED) signed(); });
      }
    });
  }
  async function open() {
    gone();
    if (dir) fs.mkdirSync(dir, { mode: 0o700 });
    at = endpointAt(dir, SOCKET);
    const s = net.createServer(served);
    await new Promise((ok, no) => { s.once('error', no); s.listen(at, ok); });
    if (dir) try {
      fs.chmodSync(at, 0o600);
      fs.mkdirSync(path.dirname(link), { recursive: true, mode: 0o700 });
      fs.symlinkSync(at, link);
    } catch (e) { s.close(); throw e; }
    s.unref();
    process.once('exit', gone);
    server = s;
  }
  function shut() {
    const s = server;
    server = null;
    process.off('exit', gone);
    s.close();
    for (const c of conns) c.destroy();
    gone();
  }
  /* One signature given: the last one a sign-in here waited for lets every hold go. */
  function signed() {
    unsigned -= 1;
    if (unsigned > 0) return;
    unsigned = 0;
    holders.clear();
    void settled();
  }
  function release(holder) {
    if (!holders.delete(holder)) return;
    if (holders.size === 0) unsigned = 0;
    void settled();
  }
  /* The socket held to whether anyone holds it, one change at a time. */
  const settled = () => chain = chain.then(async () => {
    if (holders.size > 0 && !ended && !server) await open().catch(() => gone());
    else if ((holders.size === 0 || ended) && server) shut();
  });
  return {
    get at() { return at; },
    async hold() {
      const holder = {};
      holders.add(holder);
      unsigned += 1;
      await settled();
      if (!server) { release(holder); throw new Error(AGENT_SAYS.notOpened); }
      return () => release(holder);
    },
    async end() { ended = true; await settled(); },
  };
}
