#!/usr/bin/env node
/* atelier connect · the relay of a sealed line: the program the machine's own ssh runs as its ProxyCommand for one
 * joining (connect-ssh.js), `node connect-pipe.js <signins> <host> <door> <joining>`.
 *
 * It dials the pipe of that joining at the machines' door (GET <door>/pipe on the host's address, upgraded to a web
 * socket: wss for https, ws for http), the joining in JOINING_HEADER and this computer's own line sign-in in
 * Authorization, read from the file `signins` (connect-signin.js) and never from its arguments, and copies what ssh
 * writes on its input into binary messages of at most PIPE_MESSAGE_BYTES, and every binary message into its output,
 * byte for byte. Nothing of it is read: SSH seals it end to end.
 *
 * Where the Atelier app keeps that sign-in, no program of ssh's is handed it: the run dials the pipe itself (relayHere) and
 * takes one connection at a socket of its own, and ssh's ProxyCommand, `node connect-pipe.js THROUGH <socket>`, only
 * carries ssh's bytes to it and back. On Windows that is a named pipe, and a third word names the file, in atelier's own
 * folder and gone with the joining, that holds the secret the two prove themselves with there (connect-endpoint.js).
 *
 * Node's own web socket client, no package: where the node running it has none, it says so in one line and ends 1.
 * That client says how much it holds unsent and never when it drained: past PIPE_HIGH_WATER_BYTES the relay stops
 * reading ssh and looks again every PIPE_DRAIN_MS. It cannot stop the door sending: what comes down is bounded by SSH's
 * own window, which ssh opens again only as it reads what the relay wrote. A text message ends it. It ends when either
 * side ends, ssh seeing its end as the connection's.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineSigninAt } from './connect-signin.js';
import { machinesPathOf, JOINING_HEADER } from './machine-line.js';
import { admitting, endpointAt, isPipe, reached } from './connect-endpoint.js';
import { PIPE_MESSAGE_BYTES, PIPE_HIGH_WATER_BYTES, PIPE_DRAIN_MS, PIPE_NAME_BYTES, RELAY_SECRET_BYTES } from './limits.js';

/* This file, as ssh runs it. */
export const RELAY = fileURLToPath(import.meta.url);
/* The word that has it carry ssh's bytes to the run's socket. */
export const THROUGH = '--through';

export const PIPE_SAYS = Object.freeze({
  noWebSocket: (version) => `atelier connect: this node (${version}) has no web socket client of its own, so the sealed line cannot be dialled: install node 24 or newer`,
  noSignin: 'atelier connect: this computer holds no sign-in of its own for that host, so the pipe was not dialled',
  closed: 'atelier connect: the door closed the pipe',
  text: 'atelier connect: the door sent a text message on the pipe, which carries bytes alone: it was ended',
});

/* The pipe's web-socket address for `host`'s door at `door`. */
export const pipeAddress = (host, door) => { const u = new URL(machinesPathOf(door, 'pipe'), host); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; return u.href; };

/**
 * One relay: `input` (what ssh writes) into the pipe, the pipe into `output`, until either ends. `o` = { host, door,
 * joining, session, input, output, error(text), settings? }. → the code it ends with: 0 once ended, 1 when it could not
 * be dialled or the door broke the pipe's rules.
 */
export function relay(o) {
  const S = { messageBytes: PIPE_MESSAGE_BYTES, highWaterBytes: PIPE_HIGH_WATER_BYTES, drainMs: PIPE_DRAIN_MS, ...o.settings };
  if (typeof globalThis.WebSocket !== 'function') { o.error(PIPE_SAYS.noWebSocket(process.version)); return Promise.resolve(1); }
  return new Promise((done) => {
    let opened = false, finished = false, drain = null;
    const ws = new WebSocket(pipeAddress(o.host, o.door), { headers: { authorization: `Session ${o.session}`, [JOINING_HEADER]: o.joining } });
    ws.binaryType = 'arraybuffer';
    const finish = (code, said) => {
      if (finished) return;
      finished = true;
      if (drain) clearInterval(drain);
      if (said) o.error(said);
      o.input.pause();
      try { ws.close(); } catch {}
      done(code);
    };
    const drained = () => {
      if (ws.bufferedAmount <= S.highWaterBytes || drain) return;
      o.input.pause();
      drain = setInterval(() => { if (ws.bufferedAmount <= S.highWaterBytes) { clearInterval(drain); drain = null; o.input.resume(); } }, S.drainMs);
    };
    o.input.pause();
    o.input.on('data', (chunk) => {
      for (let at = 0; at < chunk.length; at += S.messageBytes) ws.send(chunk.subarray(at, at + S.messageBytes));
      drained();
    });
    o.input.on('end', () => finish(0));
    o.input.on('close', () => finish(0));
    ws.onopen = () => { opened = true; o.input.resume(); };
    ws.onmessage = (m) => {
      if (typeof m.data === 'string') return finish(1, PIPE_SAYS.text);
      o.output.write(Buffer.from(m.data));
    };
    ws.onclose = () => finish(opened ? 0 : 1, opened ? null : PIPE_SAYS.closed);
    ws.onerror = () => finish(1, PIPE_SAYS.closed);
  });
}

/**
 * One joining's pipe dialled by this process for the one ssh that comes to a socket made for it in `folder`, which only
 * this user may enter, or at a pipe where it is null, its secret then in a file of `secrets`, a folder of atelier's own:
 * `o` = { host, door, joining, session, error(text) } as relay takes them. → { words, end() }, the
 * relay's words for ssh's ProxyCommand; the socket is gone once taken, or at `end`. Fails where none could be opened.
 */
export async function relayHere({ folder, secrets, ...o }) {
  const name = `p${crypto.randomBytes(PIPE_NAME_BYTES).toString('hex')}`, at = endpointAt(folder, name);
  const secret = crypto.randomBytes(RELAY_SECRET_BYTES).toString('hex'), kept = isPipe(at) ? path.join(secrets, name) : null;
  let taken = false;
  const server = net.createServer(admitting(at, secret, (c) => {
    c.on('error', () => {});
    if (taken) { c.destroy(); return; }
    taken = true;
    end();
    void relay({ ...o, input: c, output: c }).then(() => c.end());
  }));
  const end = () => { server.close(); fs.rmSync(kept ?? at, { force: true }); };
  try {
    if (kept) {
      fs.mkdirSync(secrets, { recursive: true, mode: 0o700 });
      fs.writeFileSync(kept, secret, { mode: 0o600 });
    }
    await new Promise((ok, no) => { server.once('error', no); server.listen(at, ok); });
    if (!kept) fs.chmodSync(at, 0o600);
  } catch (e) { end(); throw e; }
  server.unref();
  return { words: [THROUGH, at, ...(kept ? [kept] : [])], end };
}

/* ssh's bytes carried to the run's socket at `at` and back, the file `kept` holding what it proves itself with at a pipe:
 * ends once the run hung up, 1 where it was not there. */
async function carried(at, kept) {
  const c = await reached(at, kept && fs.readFileSync(kept, 'utf8'));
  if (!c) process.exit(1);
  c.on('error', () => process.exit(1));
  c.on('close', () => process.exit(0));
  process.stdin.pipe(c);
  c.pipe(process.stdout);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2] === THROUGH) await carried(...process.argv.slice(3)).catch(() => process.exit(1));
else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [signins, host, door, joining] = process.argv.slice(2);
  const entry = lineSigninAt(host, signins);
  const error = (text) => process.stderr.write(`${text}\n`);
  if (!entry) { error(PIPE_SAYS.noSignin); process.exit(1); }
  const code = await relay({ host, door, joining, session: entry.session, input: process.stdin, output: process.stdout, error });
  process.stdout.write('', () => process.exit(code));
}
