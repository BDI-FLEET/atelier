/* atelier connect · streams up to her workspace (machine-session.js STREAM_TO; the core's contract/machine-session.ts): a
 * program on this computer, `atelier ssh-proxy` among them, reaches the workspace of her own 1:1 through the run of atelier
 * connect that holds the sealed line, each connection one stream of the joining (connect-streams.js), opened by this
 * machine, its bytes carried both ways. The hello says `workspace` only on a sealed joining whose computer said its bounds
 * for them within this program's own (limits.js), which this machine then holds both ways; it asks neither commands nor her
 * whole computer given.
 *
 * The run's door for them: a unix socket, work.sock, in the run's own door folder (connect-state.js openDoor), which only
 * this user may enter, its path kept as `work` beside the run's token in machine.json. A program connects and writes one
 * line, { token, to }: the token of the run that holds the line as machine.json keeps it, which only this user can read,
 * compared in constant time, and the place its stream goes, then its bytes. The door answers one line before any byte:
 * { ok: true } as the first bytes from her computer come, or { refused }, one sentence, and hangs up: no token or another
 * one, no joining standing, a computer that did not say it takes streams up, as many open as it takes, or her computer's
 * own refusal, passed on. A stream that ends before either is a stream that reached nothing, and its program says so. A program is let in on what any program run as this user can read:
 * the boundary is this user, as for a command run as her.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { STREAM_TO } from './machine-session.js';
import { streamsOf } from './connect-streams.js';
import { readState, answers } from './connect-state.js';
import { lineSigninAt } from './connect-signin.js';
import { failer, hostOf, inSandbox } from './ops.js';
import { NO_LOGIN_IN_SANDBOX } from './session.js';
import { readArgs, HOST } from './args.js';
import { outsideLine } from './terminal-select.js';
import { MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_WORKSPACE_STREAMS, MACHINE_WORKSPACE_ASK_BYTES, MACHINE_WORKSPACE_ASK_MS, SAID_HOST_CHARS } from './limits.js';

/* The word of the hello that this machine opens streams up to her workspace. */
export const WORKSPACE_CAN = 'workspace';
/* The door's socket, in the run's door folder, its name no longer than the run's own door's. */
export const WORK_SOCKET = 'work.sock';

export const WORKSPACE_SAYS = Object.freeze({
  notAnAsk: 'a stream up starts with one line { token, to } and nothing else came',
  notYours: 'that is not the token of the atelier connect that holds this computer\'s line: nothing was opened',
  nowhere: 'a stream up goes to your workspace alone',
  notJoined: 'your computer is not joined to this one now: open the Atelier app and press Connect, then try again',
  notTaken: 'your computer does not take streams to its workspace: it may be older than this program',
  tooMany: (most) => `${most} streams to your computer are open already: close one and try again`,
  notHeld: 'no atelier connect holds this computer\'s sealed line for you now: open the Atelier app and press Connect, then try again',
  noDoor: 'the atelier connect that holds this computer\'s line opens no streams to your workspace: update the Atelier app',
  noAnswer: 'the stream to your computer ended before it answered',
  usage: 'usage: atelier ssh-proxy [--host <url>]',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/* Her computer's bounds for streams up (WorkspaceStreams), where each is a whole number above 0 within this program's own; else null. */
export function workspaceBoundsOf(b) {
  if (!isObject(b) || !['chunkBytes', 'windowBytes', 'streams'].every((k) => Number.isSafeInteger(b[k]) && b[k] > 0)) return null;
  if (b.chunkBytes > MACHINE_STREAM_CHUNK_BYTES || b.windowBytes > MACHINE_STREAM_WINDOW_BYTES || b.streams > MACHINE_WORKSPACE_STREAMS || b.windowBytes < b.chunkBytes) return null;
  return { chunkBytes: b.chunkBytes, windowBytes: b.windowBytes, streams: b.streams };
}
/* Whether `said` is `token`, their bytes compared in constant time. */
const sameToken = (said, token) => {
  if (typeof said !== 'string') return false;
  const a = Buffer.from(said, 'utf8'), b = Buffer.from(token, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * The run's part, while it holds the line: `token` the run's own, `folder` its door's folder (none: no door), `log(why)`,
 * `closed()` told after each stream ended. → { path, start(), joined(first frame's `joined`, joining) whether the hello says
 * WORKSPACE_CAN, said(joining) once that hello went up, has(id), heard(frame, joining), busy(), apart(joining?), end() }.
 */
export function workspaceAt({ token, folder, log = () => {}, closed = () => {} }) {
  const at = folder ? path.join(folder, WORK_SOCKET) : null;
  let joining = null, bounds = null, open = false, streams = null, server = null;

  /* Why a program's first line opens nothing, or null. */
  function refusalOf(ask) {
    if (!isObject(ask) || !sameToken(ask.token, token)) return WORKSPACE_SAYS.notYours;
    if (!STREAM_TO.includes(ask.to)) return WORKSPACE_SAYS.nowhere;
    if (!joining) return WORKSPACE_SAYS.notJoined;
    if (!bounds || !open || !streams) return WORKSPACE_SAYS.notTaken;
    if (streams.size() >= bounds.streams) return WORKSPACE_SAYS.tooMany(bounds.streams);
    return null;
  }

  /* One program at the door: its first line read, then its stream opened up, or one sentence and the door hangs up. */
  function served(c) {
    c.on('error', () => {});
    const refuse = (why) => { c.end(`${JSON.stringify({ refused: why })}\n`); log(why); };
    const timer = setTimeout(() => { c.off('data', first); refuse(WORKSPACE_SAYS.notAnAsk); }, MACHINE_WORKSPACE_ASK_MS);
    timer.unref?.();
    let head = Buffer.alloc(0);
    function first(chunk) {
      head = Buffer.concat([head, chunk]);
      const nl = head.indexOf(10);
      if (nl < 0) { if (head.length > MACHINE_WORKSPACE_ASK_BYTES) { clearTimeout(timer); c.off('data', first); refuse(WORKSPACE_SAYS.notAnAsk); } return; }
      clearTimeout(timer);
      c.off('data', first);
      c.pause();
      let ask = null;
      try { ask = JSON.parse(head.subarray(0, nl).toString('utf8')); } catch {}
      const why = refusalOf(ask);
      if (why) { refuse(why); return; }
      const rest = head.subarray(nl + 1);
      if (rest.length) c.unshift(rest);
      let answered = false;
      const answer = (line) => { if (!answered) { answered = true; c.write(`${JSON.stringify(line)}\n`); } };
      const opened = streams.up(c, { to: ask.to, first: () => answer({ ok: true }), refused: (said) => answer({ refused: outsideLine(said, SAID_HOST_CHARS) || WORKSPACE_SAYS.noAnswer }) });
      if (!opened) { refuse(WORKSPACE_SAYS.tooMany(bounds.streams)); return; }
      c.resume();
    }
    c.on('data', first);
  }

  function apart(j) {
    if (j !== undefined && j !== joining) return;
    streams?.end();
    streams = null;
    joining = null;
    bounds = null;
    open = false;
  }
  return {
    path: at,
    /* The door opened, only this user's: → whether it listens. */
    start: () => new Promise((done) => {
      if (!at || server) { done(!!server); return; }
      const s = net.createServer({ allowHalfOpen: true }, served);
      s.once('error', () => done(false));
      s.listen(at, () => { try { fs.chmodSync(at, 0o600); } catch {} s.unref(); server = s; done(true); });
    }),
    joined(first, via) {
      apart();
      joining = via ?? null;
      bounds = via ? workspaceBoundsOf(first?.workspace) : null;
      if (!bounds) return false;
      streams = streamsOf({ send: (f) => { if (joining === via) via.send(f); }, connect: () => null, own: bounds, peer: bounds, may: () => null, log, closed });
      return true;
    },
    said(via) { if (via === joining && streams) open = true; },
    has: (id) => streams?.has(id) === true,
    heard(f, via) { if (via === joining) streams?.heard(f); },
    busy: () => (streams?.size() ?? 0) > 0,
    apart,
    end() { apart(); server?.close(); server = null; if (at) fs.rmSync(at, { force: true }); },
  };
}

/**
 * One stream up from this program: `input` piped to the door of the run that holds the sealed line at `host` for
 * `person`, what comes back written to `output`, once the door said ok. → { code, err? }: 0 once the stream ended, 1 with
 * the sentence why nothing was opened.
 */
export async function sshProxy({ host, person, input, output }) {
  const e = readState()[host];
  if (!person || !e || e.person !== person || e.running?.sealed !== true || !(await answers(e.running))) return { code: 1, err: WORKSPACE_SAYS.notHeld };
  if (typeof e.running.work !== 'string') return { code: 1, err: WORKSPACE_SAYS.noDoor };
  return new Promise((done) => {
    const c = net.connect(e.running.work);
    let head = Buffer.alloc(0), answered = false, settled = false;
    const settle = (r) => { if (settled) return; settled = true; input.unpipe?.(c); input.pause?.(); done(r); };
    c.on('error', () => settle({ code: 1, err: WORKSPACE_SAYS.noDoor }));
    c.on('connect', () => {
      c.write(`${JSON.stringify({ token: e.running.token, to: STREAM_TO[0] })}\n`);
      input.pipe(c);
    });
    c.on('data', (chunk) => {
      if (answered) { if (!output.write(chunk)) { c.pause(); output.once('drain', () => c.resume()); } return; }
      head = Buffer.concat([head, chunk]);
      const nl = head.indexOf(10);
      if (nl < 0) { if (head.length > MACHINE_WORKSPACE_ASK_BYTES) { c.destroy(); settle({ code: 1, err: WORKSPACE_SAYS.noAnswer }); } return; }
      let said = null;
      try { said = JSON.parse(head.subarray(0, nl).toString('utf8')); } catch {}
      if (said?.ok !== true) { c.destroy(); settle({ code: 1, err: typeof said?.refused === 'string' ? outsideLine(said.refused, SAID_HOST_CHARS) : WORKSPACE_SAYS.noAnswer }); return; }
      answered = true;
      const rest = head.subarray(nl + 1);
      if (rest.length) output.write(rest);
    });
    c.on('close', () => settle(answered ? { code: 0 } : { code: 1, err: WORKSPACE_SAYS.noAnswer }));
  });
}

/* The verb `atelier ssh-proxy`: what `ssh -o ProxyCommand="atelier ssh-proxy"` runs, its input and output the stream's. */
export async function sshProxyVerb() {
  const fail = failer('ssh-proxy');
  const { opts } = readArgs(process.argv.slice(2), { usage: WORKSPACE_SAYS.usage.slice('usage: '.length), options: [HOST], most: 0 }, fail);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const host = hostOf(opts.host, fail);
  const r = await sshProxy({ host, person: lineSigninAt(host)?.person?.id, input: process.stdin, output: process.stdout });
  if (r.err) process.stderr.write(`atelier ssh-proxy: ${r.err}\n`);
  const exit = () => process.exit(r.code);
  if (process.stdout.writableLength) process.stdout.once('drain', exit); else exit();
}
