/* atelier · the maintain verbs' client, shared by logs, ps, restart, run,
 * config, data, files and agent. Every verb that names a remote reaches the
 * live app through the host, which checks on each call that the caller may do
 * it.
 *
 * From a laptop (your session for the remote's host):
 *   POST /api/ops { computer, module?, workspace?, op, machine }  → 201 { op }
 *   GET  /api/ops/<id>/stream   JSON lines: { started }, { line }, { out }, … { done, code }
 *   POST /api/ops/<id>/in       what goes into the op once it started: a run's
 *                               input, config values, data and files in pieces
 * Inside a sandbox (ATELIER_SOCKET and ATELIER_SANDBOX set): no session; the
 * socket's `op { computer, module, op, … }`: the computer asks the host for it
 * as the sandbox and streams the same { line } and { out } back.
 *
 * What the computer says in its own words ({ line }) is printed as
 * `remote: …` on stderr, as git prints a receiver's lines; output ({ out }, a
 * run's, the log's) as it came, on stdout.
 *
 * Exit, the same for every verb: 0 done · 1 the host refused or the work
 * failed (a run whose command failed) · 2 written wrongly, outside a module
 * folder, no such remote · 3 not signed in at the remote's host · 4 signed
 * in, but the grant is missing (the host's sentence names it).
 *
 * Kept dependency-free (node builtins + global fetch).
 */
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { readCredentials, askHost, sessionFor, sentenceOf, notSignedIn, unreachable, hostAnswer, hostAnswered, exitOfRefusal, resolveHost } from './session.js';
import { inSandbox, askSocket } from './sandbox.js';
import { DEFAULT_REMOTE, NOT_A_MODULE_FOLDER, moduleHere, parseRemote, remoteOf, remoteHostHere } from './repo.js';
import { readArgs, REMOTE } from './args.js';
import { pairedHosts } from './connect-state.js';
import { outsideLine } from './terminal-select.js';
import { OP_QUIET_MS, OP_FOLLOW_MS, MACHINE_NAME_CHARS, PIECE, SAID_HOST_CHARS, MACHINE_PRESS_MS } from './limits.js';

export { inSandbox };

/* What went wrong for a verb that goes on: one sentence. */
export const complainer = (name) => (msg) => console.error(`\natelier ${name}: ${msg}\n`);

/* A verb's failure: one sentence, the exit code. */
export const failer = (name) => (msg, code = 2) => { complainer(name)(msg); process.exit(code); };

/* Where an app lives: this module folder's remote → { host, computer, module }; `remote` null when none was named (a
 * maintain verb without -r), which is the remote atelier. Outside a module folder a verb that named none would act on your
 * own instance, which the CLI does not do: it says so in one line and how to name an app. */
export function whereOf(remote, fail, verb) {
  const mod = moduleHere();
  if (!mod && remote === null) fail(`outside a module folder it would act on your own instance, which this CLI does not do · run it in the app's folder: atelier ${verb} takes its remote ${DEFAULT_REMOTE}, -r <remote> another`, 1);
  if (!mod) fail(NOT_A_MODULE_FOLDER);
  const name = remote ?? DEFAULT_REMOTE;
  const url = remoteOf(mod.dir, name);
  const where = url && parseRemote(url);
  if (!where) fail(`remote "${name}" not set: atelier remote <computer>${name === DEFAULT_REMOTE ? '' : ` --name ${name}`}`);
  return { ...where, dir: mod.dir };
}

/* The host a verb acts on, by the one rule (session.js resolveHost), the module folder's remote and the host this
 * computer is paired with among its choices. */
export const hostOf = (flagHost, fail) => resolveHost(flagHost, fail, { here: remoteHostHere, paired: pairedHosts });

/* What is stored for a host ({ session, person, … }) when it holds a session, or exit 3. */
export function sessionAt(host, fail) {
  const entry = sessionFor(readCredentials(), host);
  if (!entry) fail(notSignedIn(host), 3);
  return entry;
}

/* The computer's answer on the socket: its code, or the verb fails with the computer's sentence, its exit from the
 * refusal's status as from the host's (1 when the socket cannot be reached or the refusal has no status). */
export function socketAnswer(a, fail, what) {
  if (a.unreachable) fail(a.refused, 1);
  if (typeof a.refused === 'string') fail(a.refused, exitOfRefusal(a.status));
  if (!a.ok || typeof a.code !== 'number') fail(`the computer did not say how the ${what} ended`, 1);
  return a.code;
}

/* A verb as a person writes it, from its op's verb: `data backups` for data-backups. */
export const verbWords = (verb) => verb.replace(/-/g, ' ');

/* A host, or the computer behind it, that does not know an op yet: the host answers it as no op (contract/ops.ts notAnOp),
 * a computer older than its host takes it and ends it saying nothing. */
const notAnOp = (verb) => `not an op: ${verb}`;
export const hostOlder = (host, verb) => `the host at ${host} does not know ${verbWords(verb)} yet: it runs an older version · nothing was asked of its computer`;
export const computerOlder = (computer, verb) => `the computer ${computer} does not know ${verbWords(verb)} yet: it runs a version older than its host's · nothing changed`;

/* Print what the computer says: its words as remote: lines, output as it came (a { closed } the op's end prints itself). */
export const printFrame = (f) => {
  if (typeof f.line === 'string') process.stderr.write(`remote: ${f.line}\n`);
  if (typeof f.out === 'string') process.stdout.write(f.out);
};

/**
 * One op, from wherever this runs. `target`: { host, computer, module?, workspace? }; `op` the verb and its arguments;
 * `during(into)`: what goes into the op once it started, on a laptop (`into(body)` answers the computer's reply);
 * `socket`: what a sandbox hands over on the socket instead (prompt, into, from). Answers the exit code of the op.
 */
export async function runOp(name, target, op, { during, socket, onFrame = printFrame, follow = false } = {}) {
  const fail = failer(name);
  if (inSandbox()) {
    const a = await askSocket({ verb: 'op', ...(target.computer ? { computer: target.computer } : {}), ...(target.module ? { module: target.module } : {}),
      ...(target.workspace ? { workspace: target.workspace } : {}), op, ...(socket || {}) },
      { timeoutMs: follow ? OP_FOLLOW_MS : OP_QUIET_MS, onFrame });
    if (a.refused === notAnOp(op.verb)) fail(hostOlder(target.host, op.verb), 1);
    return socketAnswer(a, fail, 'op');
  }
  const { session } = sessionAt(target.host, fail);
  const asked = await askHost(target.host, 'POST', '/api/ops', { session, body: { computer: target.computer,
    ...(target.module ? { module: target.module } : {}), ...(target.workspace ? { workspace: target.workspace } : {}), op, machine: machineName() } });
  if (asked.status === 400 && asked.body?.error === notAnOp(op.verb)) fail(hostOlder(target.host, op.verb), 1);
  const started = hostAnswer(asked, target.host, fail, { ok: 201 });
  if (typeof started.op !== 'string') fail(`the host at ${target.host} started no op`, 1);
  const id = started.op;
  const into = async (body) => {
    const x = await askHost(target.host, 'POST', `/api/ops/${id}/in`, { session, body });
    if (x.status !== 200) throw new Error(sentenceOf(x, hostAnswered(target.host, x.status)));
    return x.body;
  };
  const ac = new AbortController();
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { ac.abort(); process.exit(INTERRUPTED); });
  let res;
  try { res = await fetch(`${target.host}/api/ops/${id}/stream`, { headers: { authorization: `Session ${session}`, accept: 'application/x-ndjson' }, signal: ac.signal }); }
  catch { fail(unreachable(target.host), 1); }
  if (res.status !== 200) fail(`${hostAnswered(target.host, res.status)} for the op's stream`, 1);
  let code = null, side = null;
  try {
    for await (const f of opFrames(res.body)) {
      if (f.started && during) side = during(into).catch((e) => { process.stderr.write(`remote: ${e.message}\n`); });
      else if (f.done) code = codeOf(f);
      else if (typeof f.closed === 'string') { process.stderr.write(`remote: ${f.closed}\n`); code = 1; onFrame(f); }
      else onFrame(f);
      if (code !== null) break;
    }
  } catch (e) { if (!ac.signal.aborted) fail(`the stream broke: ${e.message}`, 1); }
  ac.abort();
  void side;   // what went in ended before the op did (a run's input may still be open: it is not waited for)
  if (code === null) fail(OP_WENT_QUIET, 1);
  return code;
}

const OP_WENT_QUIET = 'the computer went quiet before the op ended';
const codeOf = (done) => (typeof done.code === 'number' ? done.code : 1);

/* The frames of an op's stream, each JSON line as it came; a line that is no JSON is left out. */
export async function* opFrames(body) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true });
    for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
      let f;
      try { f = JSON.parse(buf.slice(0, nl)); } catch { f = null; }
      buf = buf.slice(nl + 1);
      if (f) yield f;
    }
  }
}

/* What a press says when its op did not end within its wait. */
export const PRESS_UNCONFIRMED = 'your computer did not confirm it in time';

/**
 * One op asked on `session` with nothing going into it, a press of a person's, and its stream read to its end; from a
 * running program, so it never ends the process. `machine` names this machine in the host's record; the computer is
 * the one the host picks for the op. The asking and the stream together wait at most `waitMs` (MACHINE_PRESS_MS unless
 * given), and no longer than `signal`. → { code, said }: the op's code and the computer's last line, or 1 and why it did
 * not run or end; `said` one bounded line (terminal-select.js outsideLine), as it is shown where she is.
 */
export async function opDone(host, session, op, { machine, signal, waitMs = MACHINE_PRESS_MS } = {}) {
  const late = AbortSignal.timeout(waitMs), within = signal ? AbortSignal.any([signal, late]) : late;
  const r = await opRead(host, session, op, { machine, signal: within });
  const said = late.aborted && !signal?.aborted ? PRESS_UNCONFIRMED : r.said;
  return { code: late.aborted && !signal?.aborted ? 1 : r.code, said: outsideLine(said, SAID_HOST_CHARS) };
}

async function opRead(host, session, op, { machine, signal }) {
  const asked = await askHost(host, 'POST', '/api/ops', { session, body: { op, machine }, signal });
  if (asked.status === 0) return { code: 1, said: unreachable(host) };
  if (asked.status !== 201 || typeof asked.body.op !== 'string') return { code: 1, said: sentenceOf(asked, hostAnswered(host, asked.status)) };
  let said = '';
  try {
    const res = await fetch(`${host}/api/ops/${encodeURIComponent(asked.body.op)}/stream`, { headers: { authorization: `Session ${session}`, accept: 'application/x-ndjson' }, signal });
    if (res.status !== 200) return { code: 1, said: hostAnswered(host, res.status) };
    for await (const f of opFrames(res.body)) {
      if (typeof f.line === 'string') said = f.line;
      else if (typeof f.closed === 'string') return { code: 1, said: f.closed };
      else if (f.done) return { code: codeOf(f), said };
    }
  } catch { return { code: 1, said: said || unreachable(host) }; }
  return { code: 1, said: said || OP_WENT_QUIET };
}

/* How the host's record names this machine ("from <name>"): ATELIER_MACHINE, else this machine's hostname. */
export const machineName = () => (process.env.ATELIER_MACHINE || os.hostname() || 'a machine').slice(0, MACHINE_NAME_CHARS);

/* A file's sha256, read as a stream. */
export const shaOf = (f) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('error', no).on('end', () => ok(h.digest('hex'))); });

/* A file's bytes from `from` up to `size` into an op as `put` pieces of at most PIECE, each read from the file's
 * descriptor when it goes; the computer answers where the next one starts. No piece goes once `signal` is aborted: its
 * reason is the error. → how many bytes it took. */
export async function putPieces(into, put, file, { from = 0, size, signal }) {
  const fd = fs.openSync(file, 'r');
  let took = 0;
  try {
    for (let at = Math.min(from, size); at < size;) {
      signal?.throwIfAborted();
      const buf = Buffer.alloc(Math.min(PIECE, size - at));
      fs.readSync(fd, buf, 0, buf.length, at);
      const p = await into({ put, at, data: buf.toString('base64') });
      if (!Number.isInteger(p.at)) throw new Error(p.refused || 'the computer took no bytes');
      took += Math.max(0, p.at - at);
      at = p.at;
    }
  } finally { fs.closeSync(fd); }
  return took;
}

/* A size in words: 812 B, 48.2 kB, 1.8 GB. */
export const sizeWords = (b) => b < 1000 ? `${b} B` : b < 1e6 ? `${(b / 1e3).toFixed(1)} kB` : b < 1e9 ? `${(b / 1e6).toFixed(1)} MB` : `${(b / 1e9).toFixed(1)} GB`;

/* The exit of a verb stopped by Ctrl-C, as a shell reports one ended by SIGINT. */
export const INTERRUPTED = 130;

/* The exit code from an op's code: 0 done, 2 written wrongly, anything else 1. */
export const exitOf = (code) => (code === 0 ? 0 : code === 2 ? 2 : 1);

/* A verb that is one op on the live app with nothing going into it (ps, restart, logs): its options read, the op run,
 * its exit. `op(opts)` is what the op asks; `follow(opts)` whether it streams until Ctrl-C. */
export async function opVerb(name, { usage, options = [], op = () => ({ verb: name }), follow = () => false }) {
  const fail = failer(name);
  const { opts } = readArgs(process.argv.slice(2), { usage, options: [...options, REMOTE] }, fail);
  const stream = follow(opts);
  process.exit(exitOf(await runOp(name, whereOf(opts.remote ?? null, fail, name), op(opts), { follow: stream })));
}
