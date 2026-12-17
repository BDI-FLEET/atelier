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
 * Node's own web socket client, no package: where the node running it has none, it says so in one line and ends 1.
 * That client says how much it holds unsent and never when it drained: past PIPE_HIGH_WATER_BYTES the relay stops
 * reading ssh and looks again every PIPE_DRAIN_MS. It cannot stop the door sending: what comes down is bounded by SSH's
 * own window, which ssh opens again only as it reads what the relay wrote. A text message ends it. It ends when either
 * side ends, ssh seeing its end as the connection's.
 */
import { fileURLToPath } from 'node:url';
import { lineSigninAt } from './connect-signin.js';
import { machinesPathOf, JOINING_HEADER } from './machine-line.js';
import { PIPE_MESSAGE_BYTES, PIPE_HIGH_WATER_BYTES, PIPE_DRAIN_MS } from './limits.js';

/* This file, as ssh runs it. */
export const RELAY = fileURLToPath(import.meta.url);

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
    ws.onopen = () => { opened = true; o.input.resume(); };
    ws.onmessage = (m) => {
      if (typeof m.data === 'string') return finish(1, PIPE_SAYS.text);
      o.output.write(Buffer.from(m.data));
    };
    ws.onclose = () => finish(opened ? 0 : 1, opened ? null : PIPE_SAYS.closed);
    ws.onerror = () => finish(1, PIPE_SAYS.closed);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [signins, host, door, joining] = process.argv.slice(2);
  const entry = lineSigninAt(host, signins);
  const error = (text) => process.stderr.write(`${text}\n`);
  if (!entry) { error(PIPE_SAYS.noSignin); process.exit(1); }
  const code = await relay({ host, door, joining, session: entry.session, input: process.stdin, output: process.stdout, error });
  process.stdout.write('', () => process.exit(code));
}
