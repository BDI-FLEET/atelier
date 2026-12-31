/* atelier · a process per backend: the shell's side (backend-host.js is the process's side).
 *
 * The shell starts each module's backend as its own node process: a module that crashes or loops takes down its own
 * process and nothing else. Each backend.js is bundled by the shell and handed to a fresh node process running
 * backend-host.js, which mounts it with the same router and ctx and listens on a unix socket in a folder only this user
 * can open, or on Windows on a named pipe, where the two first prove to each other that they know a secret the shell made
 * for that process (connect-endpoint.js): any account may open a pipe, and what the shell says there of who is asking is
 * believed. The shell proxies the module's `/api/<ws>/<id>/…` lane to that socket and relays its `ctx.broadcast` (IPC)
 * onto the module's real-time topic.
 *
 *   • A crash (an uncaught throw, process.exit, out of memory) ends that process: the shell logs one line, the
 *     module's lane answers 500 with the error, and a fresh process starts after BACKEND_RESTART_FIRST_MS, the wait
 *     doubling up to BACKEND_RESTART_MAX_MS; it starts over once a process has stayed up BACKEND_STEADY_MS.
 *   • A loop: the shell pings every process every BACKEND_PING_MS; one that leaves BACKEND_LOOP_PINGS pings in a row
 *     unanswered is killed, then restarted the same way. Pings are counted, not the clock: a machine that slept kills
 *     nothing on waking.
 *   • A save restarts that module's process alone: the new code loads in a new process first; if it fails, the old
 *     one keeps serving. If it loads, the old process tears down, then the new one mounts.
 *
 * The configured auth module (the gate) is the one backend that stays in the shell's process: the shell calls its
 * `authenticate` / `authorize` / `handleUnauth` on every request and `handleUnauth` owns the response. It is the
 * shell's trusted layer, not a feature module.
 *
 * server.js hands `createBackendProcs` what a process is started with (its folder, the instance's settings, the
 * configured auth module, the bundler) and where its news goes (the module's topic, the backend-error state). `fork`,
 * when given, stands for node's own, `every` for the timer that runs the watchdog, and `system` for this one.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fork } from 'node:child_process';
import { GLOBAL_WORKSPACE } from './discovery.js';
import { endpointAt, isPipe, reached } from './connect-endpoint.js';
import { CALLER_HEADER, SHELL_HEADER } from './router.js';
import { BACKEND_LOOP_PINGS, BACKEND_PING_MS, BACKEND_STOP_MS, BACKEND_RESTART_FIRST_MS, BACKEND_RESTART_MAX_MS, BACKEND_STEADY_MS, BACKEND_SECRET_BYTES, SOCKET_HASH_CHARS } from './limits.js';

/* What http keeps its connections to the pipe `at` in, each made once the process there proved that it knows `secret`. */
const provingAgent = (at, secret) => Object.assign(new http.Agent({ keepAlive: true }), {
  createConnection: (_options, made) => { void reached(at, secret).then((c) => (c ? made(null, c) : made(new Error('the backend did not prove itself')))); },
});
const exitWords = (b, r) => b.crashMessage || (r.error ? `the backend process could not start: ${r.error}` : `the backend process ended (${r.signal || `exit ${r.code}`})`);

export function createBackendProcs(shell) {
  const { hostDir, auth, label, port, host, baseUrl } = shell;
  const forkProcess = shell.fork ?? fork;
  const onWindows = (shell.system ?? process.platform) === 'win32';
  const every = shell.every ?? ((round, ms) => setInterval(round, ms).unref());
  const backendProcs = new Map();       // qid → { m, b (current process or null), backoff, upSince, restartTimer, gone }
  const BACKEND_HOST = path.join(hostDir, 'backend-host.js');
  const SOCK_DIR = onWindows ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-'));   // 0700: the sockets are the shell's alone
  let sockGen = 0;
  let loads = 0;
  // qid → how many stops it has seen: a start or reload that began under an older count discards what it loaded.
  const generations = new Map();
  const generationOf = (qid) => { if (!generations.has(qid)) generations.set(qid, 0); return generations.get(qid); };
  const advance = (qid) => generations.set(qid, generationOf(qid) + 1);
  const stoppedSince = (qid) => { const gen = generationOf(qid); return () => generationOf(qid) !== gen; };

  function isGateModule(m) {
    if (!auth || m.workspace !== GLOBAL_WORKSPACE) return false;
    const wantId = path.basename(String(auth));
    return m.qualifiedId === auth || m.qualifiedId === `${GLOBAL_WORKSPACE}/${wantId}` || m.id === wantId;
  }

  // Fork one process for module m and hand it the bundled code. Returns the handle; `wait(types)` resolves with the
  // next message of those types, or { type: 'exit' } if the process ends first. `order` says when its load began.
  // A process that could not be forked (no pid: EAGAIN, ENOMEM) ends with its error's words, as no exit follows.
  function forkBackend(m, code, order) {
    const socketPath = endpointAt(SOCK_DIR, `${crypto.createHash('sha1').update(m.qualifiedId).digest('hex').slice(0, SOCKET_HASH_CHARS)}-${++sockGen}.sock`);
    const secret = isPipe(socketPath) ? crypto.randomBytes(BACKEND_SECRET_BYTES).toString('hex') : null, agent = secret ? provingAgent(socketPath, secret) : undefined;
    const child = forkProcess(BACKEND_HOST, [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    const b = { m, child, socketPath, agent, order, alive: true, crashMessage: null, unanswered: 0, stopping: false, loop: false, onExit: null, _wait: null };
    b.wait = (types) => new Promise((res) => { b._wait = { types, res }; });
    child.on('message', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'broadcast') { shell.broadcast(m.qualifiedId, msg.event || {}); return; }
      if (msg.type === 'pong') { b.unanswered = 0; return; }
      if (msg.type === 'crash') { b.crashMessage = msg.message; return; }
      if (b._wait && b._wait.types.includes(msg.type)) { const w = b._wait; b._wait = null; w.res(msg); }
    });
    const end = (r) => {
      if (!b.alive) return;
      b.alive = false;
      if (!isPipe(socketPath)) try { fs.unlinkSync(socketPath); } catch {}
      if (b._wait) { const w = b._wait; b._wait = null; w.res({ type: 'exit', ...r }); }
      b.onExit?.(r);
    };
    child.on('error', (err) => { if (child.pid === undefined) end({ error: err?.message || String(err) }); });
    child.on('exit', (code, signal) => end({ code, signal }));
    child.send({
      type: 'load',
      code,
      info: {
        id: m.id, workspace: m.workspace, qualifiedId: m.qualifiedId,
        label, port, host, baseUrl,
        dataDir: path.join(m.dir, 'data'), socketPath, ...(secret ? { secret } : {}),
      },
    });
    return b;
  }

  // Bundle and load module m in a new process, not yet mounted. → { b } or { error }
  async function loadBackendProcess(m) {
    const order = ++loads;
    let code;
    try { code = await shell.bundle(m); } catch (err) { return { error: err?.message || String(err) }; }
    let b;
    try { b = forkBackend(m, code, order); } catch (err) { return { error: exitWords({}, { error: err?.message || String(err) }) }; }
    const r = await b.wait(['loaded', 'load-error']);
    if (r.type === 'loaded') return { b };
    return { error: r.type === 'load-error' ? r.message : exitWords(b, r) };
  }
  // Mount a loaded process: mountRoutes runs, the socket listens. → null, or the error.
  async function mountBackendProcess(b) {
    b.child.send({ type: 'mount' });
    const r = await b.wait(['ready', 'load-error']);
    if (r.type === 'ready') return null;
    return r.type === 'load-error' ? r.message : exitWords(b, r);
  }
  function killBackend(b, signal = 'SIGTERM') {
    if (!b || !b.alive) return;
    b.stopping = true;
    try { b.child.kill(signal); } catch {}
  }
  // Ask a process to tear down and wait for it; SIGKILL after BACKEND_STOP_MS.
  function stopBackend(b) {
    if (!b || !b.alive) return Promise.resolve();
    b.stopping = true;
    return new Promise((res) => {
      const t = setTimeout(() => { try { b.child.kill('SIGKILL'); } catch {} }, BACKEND_STOP_MS);
      b.child.once('exit', () => { clearTimeout(t); res(); });
      try { b.child.send({ type: 'stop' }); } catch { try { b.child.kill('SIGTERM'); } catch {} }
    });
  }

  // An entry holds one live process. When a start and a reload (or two reloads) race here, the process whose load began
  // last is kept, as it read the newest code, and the other is stopped. → the entry, or null when b is the one stopped.
  function adoptBackend(m, b) {
    let e = backendProcs.get(m.qualifiedId);
    if (!e) { e = { m, b: null, backoff: 0, upSince: 0, restartTimer: null, gone: false }; backendProcs.set(m.qualifiedId, e); }
    const held = e.b?.alive && e.b !== b ? e.b : null;
    if (held) {
      const [kept, dropped] = held.order > b.order ? [held, b] : [b, held];
      console.error(`  ! ${m.qualifiedId}: two processes after a race · kept pid ${kept.child.pid}, its load began last · stopped pid ${dropped.child.pid}`);
      stopBackend(dropped);
      if (kept === held) return null;
    }
    e.m = m;
    e.b = b;
    e.upSince = Date.now();
    b.onExit = (r) => onBackendExit(e, b, r);
    return e;
  }

  function onBackendExit(e, b, r) {
    if (b.stopping || e.b !== b || e.gone) return;   // stopped on purpose, or replaced
    e.b = null;
    const qid = e.m.qualifiedId;
    const why = b.loop ? `left ${BACKEND_LOOP_PINGS} pings in a row unanswered (a loop?) and was killed` : exitWords(b, r);
    e.backoff = (Date.now() - e.upSince > BACKEND_STEADY_MS || !e.backoff) ? BACKEND_RESTART_FIRST_MS : Math.min(e.backoff * 2, BACKEND_RESTART_MAX_MS);
    shell.setError(qid, b.loop ? `This module's backend ${why}.` : shell.enrichError(why, e.m.dir), 'crash');
    console.error(`  ! ${qid}: backend process ended (${b.loop ? 'no answer, killed' : r.signal || `exit ${r.code}`}) · restarting in ${e.backoff / 1000} s · the rest keeps running`);
    clearTimeout(e.restartTimer);
    e.restartTimer = setTimeout(() => {
      e.restartTimer = null;
      if (e.gone || e.b) return;
      startBackendProcess(e.m, 'restarted').catch((err) => console.error(`  ! restart ${qid}: ${err.message}`));
    }, e.backoff);
  }

  async function startBackendProcess(m, verb = 'mounted') {
    const qid = m.qualifiedId;
    const fail = (raw, b) => {
      killBackend(b, 'SIGKILL');
      const message = shell.enrichError(raw, m.dir);
      console.error(`  ! ${qid}: backend failed to load — ${message}`);
      shell.setError(qid, message, 'load');
      return false;
    };
    const stopped = stoppedSince(qid);
    const r = await loadBackendProcess(m);
    if (stopped()) { killBackend(r.b, 'SIGKILL'); return false; }
    if (r.error) return fail(r.error);
    const err = await mountBackendProcess(r.b);
    if (stopped()) { stopBackend(r.b); return false; }
    if (err) return fail(err, r.b);
    if (!adoptBackend(m, r.b)) return false;
    shell.clearError(qid);
    console.log(`  + ${verb} ${qid} backend · pid ${r.b.child.pid}`);
    return true;
  }

  async function reloadBackendProcess(m) {
    const qid = m.qualifiedId;
    const stopped = stoppedSince(qid);
    const r = await loadBackendProcess(m);
    if (stopped()) { killBackend(r.b, 'SIGKILL'); return; }
    if (r.error) {
      const message = shell.enrichError(r.error, m.dir);
      if (shell.setError(qid, message, 'load')) console.error(`  ! ${qid}: reload failed, keeping current version — ${message}`);
      return;
    }
    const e = backendProcs.get(qid);
    if (e) { clearTimeout(e.restartTimer); e.restartTimer = null; await stopBackend(e.b); e.b = null; }
    const err = await mountBackendProcess(r.b);
    if (stopped()) { stopBackend(r.b); return; }
    if (err) {
      killBackend(r.b, 'SIGKILL');
      const message = shell.enrichError(err, m.dir);
      console.error(`  ! ${qid}: reload failed — ${message}`);
      shell.setError(qid, message, 'load');
      return;
    }
    const ne = adoptBackend(m, r.b);
    if (!ne) return;
    ne.backoff = 0;
    shell.clearError(qid);
    console.log(`  ↻ reloaded ${qid} backend · pid ${r.b.child.pid}`);
  }

  async function stopBackendProcess(qid) {
    advance(qid);
    const e = backendProcs.get(qid);
    if (!e) return;
    e.gone = true;
    clearTimeout(e.restartTimer);
    backendProcs.delete(qid);
    await stopBackend(e.b);
  }

  // The watchdog for loops: a process blocked in a loop cannot answer a ping.
  every(() => {
    for (const e of backendProcs.values()) {
      const b = e.b;
      if (!b || !b.alive || b.stopping) continue;
      if (b.unanswered >= BACKEND_LOOP_PINGS) { b.loop = true; try { b.child.kill('SIGKILL'); } catch {} continue; }
      b.unanswered++;
      try { b.child.send({ type: 'ping' }); } catch {}
    }
  }, BACKEND_PING_MS);

  // The module's lane, forwarded to its process. `decided` is what the shell decided about the request (the user the
  // gate resolved, the caller); it rides on a header only the shell sets, on a socket only the shell can open, or a pipe
  // where the two proved themselves to each other.
  async function proxyToBackend(req, res, e, decided) {
    const qid = e.m.qualifiedId;
    const b = e.b;
    if (!b || !b.alive) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'backend restarting', module: qid }));
      return;
    }
    const headers = { ...req.headers };
    delete headers[CALLER_HEADER];
    headers[SHELL_HEADER] = Buffer.from(JSON.stringify(decided)).toString('base64');
    // The gate's `authorize` may have read the body already (bodyOf memoizes it): send what it parsed.
    let body = null;
    if (req.__bodyPromise) {
      try { body = Buffer.from(JSON.stringify(await req.__bodyPromise)); } catch { body = Buffer.from('{}'); }
      headers['content-length'] = String(body.length);
      delete headers['transfer-encoding'];
    }
    // A body the module stopped reading (a 413) is drained here, as the in-process router did, so the connection stays
    // usable for the browser's next request.
    const drain = () => { if (!req.complete) { req.unpipe(preq); req.resume(); } };
    const preq = http.request({ socketPath: b.socketPath, agent: b.agent, method: req.method, path: req.url, headers }, (pres) => {
      res.writeHead(pres.statusCode, pres.statusMessage, pres.headers);
      pres.pipe(res);
      pres.on('end', drain);
    });
    preq.on('error', () => {
      drain();
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'backend unreachable', module: qid }));
      } else if (!res.writableFinished) res.destroy();
    });
    res.on('close', () => { if (!res.writableFinished) preq.destroy(); });
    if (body) preq.end(body);
    else req.pipe(preq);
  }

  return {
    /** Whether module m's backend runs as its own process: every backend but the configured auth module's. */
    runsApart: (m) => !isGateModule(m),
    start: startBackendProcess,
    reload: reloadBackendProcess,
    stop: stopBackendProcess,
    /** The modules that have a process, by qualified id. */
    ids: () => backendProcs.keys(),
    has: (qid) => backendProcs.has(qid),
    /** Forwards the module's lane to its process, with what the shell decided: { user, caller }. */
    proxy: (req, res, qid, decided) => proxyToBackend(req, res, backendProcs.get(qid), decided),
    /**
     * Stops every process at shutdown: SIGTERM, which their host turns into the module's teardown and an exit; on Windows,
     * where a signal ends a process before it tears anything down, the word that does the same. (Should the shell die
     * without this, each process sees its IPC channel close and tears down the same way.) → how many were running.
     */
    stopAll() {
      const running = [...backendProcs.values()].filter((e) => e.b?.alive).length;
      for (const qid of generations.keys()) advance(qid);
      for (const e of backendProcs.values()) { e.gone = true; clearTimeout(e.restartTimer); if (onWindows) void stopBackend(e.b); else killBackend(e.b, 'SIGTERM'); }
      if (SOCK_DIR) try { fs.rmSync(SOCK_DIR, { recursive: true, force: true }); } catch {}
      return running;
    },
  };
}
