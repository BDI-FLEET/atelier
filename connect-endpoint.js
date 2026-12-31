/* atelier connect · the places on this computer where another program of hers, or ssh, reaches a run: the run's door
 * (connect-state.js openDoor), its door for streams (connect-workspace.js), the relay's (connect-pipe.js relayHere) and the
 * key's agent (connect-agent.js). Each is a socket in the run's own door folder, which no other user may enter; where a
 * system has none of those, on Windows, it is a named pipe, its name made at random and telling nothing. The app shell and
 * each backend it starts (backend-procs.js, backend-host.js) meet at the same two, the shell the program and the backend the
 * run: what the shell says there of who is asking is believed.
 *
 * node cannot say who may open a pipe it makes: Windows lets every account of the computer list its name, open it and read
 * what it says, and no other ordinary account write to it. So a run says nothing on a pipe before the program there proved
 * that it knows a secret of the run, which lies only in a file of her own profile, closed to other accounts, and the program
 * takes nothing from a pipe, whose name another could have taken, before the run proved the same:
 *
 *   the program   DOOR_NONCE_BYTES at random
 *   the run       as many of its own
 *   the program   the digest of the pipe's name and both, keyed with the secret, as the program
 *   the run       the same, as the run
 *
 * and from there on the connection is as a socket's. The secret is no part of it, and a digest is of no use on another
 * connection, at another pipe or from the other side. A connection that has not proved it within MACHINE_DOOR_MS, or that
 * proves it wrongly, is dropped; past MACHINE_DOOR_SILENT of them at once the oldest is.
 *
 * ssh speaks no such words to an agent: what keeps the agent's pipe from another account is that it only answers what is
 * written to it.
 *
 * Kept free of packages (node builtins and limits.js).
 */
import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import { DOOR_NONCE_BYTES, DOOR_PIPE_BYTES, MACHINE_DOOR_MS, MACHINE_DOOR_SILENT } from './limits.js';

const PIPES = '\\\\.\\pipe\\', DIGEST = 'sha256', DIGEST_BYTES = crypto.hash(DIGEST, '', 'buffer').length;
const PROGRAM = 'the program', RUN = 'the run';

export const isPipe = (at) => at.startsWith(PIPES);
/* Where the endpoint `name` of a run is: in its door `folder`, or a pipe of its own where the run has none (null). */
export const endpointAt = (folder, name) => (folder === null ? `${PIPES}atelier-${crypto.randomBytes(DOOR_PIPE_BYTES).toString('hex')}` : path.join(folder, name));

/* The next `n` bytes of `c`, those past them left in it, or null where it ended before. */
const next = (c, n) => new Promise((done) => {
  const over = (bytes) => { c.off('readable', look); for (const e of ['end', 'close']) c.off(e, gone); done(bytes); };
  const gone = () => over(null);
  const look = () => { const bytes = c.read(n); if (bytes) over(bytes.length === n ? bytes : null); };
  c.on('readable', look);
  for (const e of ['end', 'close']) c.on(e, gone);
});
const digestOf = (secret, who, at, ...nonces) => crypto.createHmac(DIGEST, secret).update(JSON.stringify([who, at, ...nonces.map((b) => b.toString('hex'))])).digest();
const isDigest = (said, digest) => said !== null && crypto.timingSafeEqual(said, digest);

/* The run's side of the exchange with the program at `c` of the endpoint `at`: → whether it knows `secret`. */
async function knownBy(c, at, secret) {
  const theirs = await next(c, DOOR_NONCE_BYTES), ours = crypto.randomBytes(DOOR_NONCE_BYTES);
  if (!theirs) return false;
  c.write(ours);
  if (!isDigest(await next(c, DIGEST_BYTES), digestOf(secret, PROGRAM, at, theirs, ours))) return false;
  c.write(digestOf(secret, RUN, at, theirs, ours));
  return true;
}
/* The program's side of it: → whether the run at `c` knows `secret`. */
async function knownAt(c, at, secret) {
  const ours = crypto.randomBytes(DOOR_NONCE_BYTES);
  c.write(ours);
  const theirs = await next(c, DOOR_NONCE_BYTES);
  if (!theirs) return false;
  c.write(digestOf(secret, PROGRAM, at, ours, theirs));
  return isDigest(await next(c, DIGEST_BYTES), digestOf(secret, RUN, at, ours, theirs));
}

/** What a server at `at` does with each connection so that `take(c)` is given only one whose program knows `secret`. */
export function proving(at, secret, take) {
  const silent = new Set();
  return async (c) => {
    c.on('error', () => {});
    // one that says nothing never keeps the run from its end
    c.unref();
    silent.add(c);
    if (silent.size > MACHINE_DOOR_SILENT) { const [oldest] = silent; silent.delete(oldest); oldest.destroy(); }
    const timer = setTimeout(() => c.destroy(), MACHINE_DOOR_MS).unref();
    const knows = await knownBy(c, at, secret);
    clearTimeout(timer);
    silent.delete(c);
    if (!knows || c.destroyed) { c.destroy(); return; }
    c.ref();
    take(c);
  };
}
/** `c`, connected to `at`, once the run there proved that it knows `secret`, else null and `c` ended. */
export async function proved(c, at, secret) {
  const timer = setTimeout(() => c.destroy(), MACHINE_DOOR_MS), knows = await knownAt(c, at, secret);
  clearTimeout(timer);
  if (knows) return c;
  c.destroy();
  return null;
}

/** What a server at the endpoint `at` of a run whose secret is `secret` does with each connection, `take(c)` once it may be served. */
export const admitting = (at, secret, take) => (isPipe(at) ? proving(at, secret, take) : take);
/** A connection to the endpoint `at` of the run whose secret is `secret`, `options` as net.connect takes them: → it, or null where no such run is there. */
export const reached = (at, secret, options = {}) => new Promise((done) => {
  const c = net.connect({ path: at, ...options }), late = isPipe(at) ? setTimeout(() => c.destroy(), MACHINE_DOOR_MS) : null;
  c.on('error', () => {});
  c.once('close', () => { clearTimeout(late); done(null); });
  c.once('connect', () => { clearTimeout(late); done(isPipe(at) ? proved(c, at, secret) : c); });
});
