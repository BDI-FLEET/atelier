/* atelier connect · this Mac's own sshd for the session road (machine-session.js; the core's contract/machine-session.ts):
 * macOS's own /usr/sbin/sshd, started by this program as her, with settings, a host key and an authorized file of its own
 * in a folder of the program's under atelier's state folder, every folder above it as sshd's StrictModes asks (checked
 * before it starts: notStrict), listening on 127.0.0.1 alone on a port picked here, and only while a sealed joining stands
 * whose computer carried its key and she gives her whole computer on it (connect-run.js canWhole): it is ended at her
 * Pause, at Turn off, with the joining and with the line. Its one authorized key is that joining's computer's, `restrict`
 * and forced to this program's own wrapper (connect-session-start.js), which reads that start's record beside it:
 *
 *   session/host, host.pub          its host key, made once by the system's ssh-keygen and kept, one for every host
 *   session/<host>/sshd.conf        its settings (sshdConfig), written at each start
 *   session/<host>/authorized       the computer's key alone, written at each start, removed at its end
 *   session/<host>/run.json         what the wrapper holds to: atelier's state folder, the host, the person, the token of
 *                                   the run that started it, her home folder, the system, the run's bounds; removed at its end
 *   session/<host>/sshd.pid         its pid, written as it starts, removed once it ended; one left by a program killed hard
 *                                   names a leftover, ended at the next start for that host (endLeftover)
 *
 * <host> is the host's name as its staying connected goes by it (connect-stay.js stayName), so two lines held at once,
 * to two hosts, never write each other's files.
 *
 * No terminal, no forwarding of any kind, no agent, no subsystem, so no sftp. The session's bytes ride the sealed line as
 * stream frames (connect-streams.js), each stream one connection of this program to the loopback port; or, where that
 * computer's first frame named `down` among its lanes and the joining's ssh shares its connection (connect-ssh.js `lane`),
 * each such connection is joined to a lane of its own, an ssh session this program opens once that computer asked for it
 * under an id, their bytes as they are.
 *
 * One such connection carries as many commands as may run here at once on that joining (its bounds' `atOnce`), each a
 * session of its own with a wrapper of its own that checks it: sshd is started to take that many, and the hello says so
 * (`sessions`), so that computer opens another only where each it has is full.
 *
 * That computer's ssh keeps a connection between two commands of its agent, so one that is open is no work in hand: a
 * command runs where the wrapper sshd started for it does (`busy`). Where the run needs the road quiet it asks that
 * computer, which alone knows what it is about to send, to let go of those it only keeps (`letGo`).
 */
import { execFile, spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { credentialsDir } from './session.js';
import { toolOn } from './connect-home.js';
import { stayName } from './connect-stay.js';
import { keygenRan, KEYGEN, KEY_SAYS } from './connect-key.js';
import { lineKeyOf, LINE_KEY_TYPE, MACHINE_SSH } from './machine-line.js';
import { RUN_SAYS } from './machine.js';
import { runAt, logLine } from './connect-state.js';
import { laneOpening, streamsOf, STREAMS_SAYS } from './connect-streams.js';
import { laneWord, letGoFrame, letGoneOf, STREAM_ID } from './machine-session.js';
import {
  MACHINE_KEYGEN_MS, MACHINE_SSHD_START_MS, MACHINE_SSHD_PORT_TRIES, MACHINE_SSHD_STOP_MS, MACHINE_SSHD_LOOK_MS, MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_STREAMS,
  MACHINE_SESSION_LET_GO_MS, MACHINE_SESSION_STILL_MS, MACHINE_PS_BYTES,
} from './limits.js';

/* macOS's own sshd. */
export const SSHD = '/usr/sbin/sshd';
/* The wrapper sshd forces on the computer's key. */
export const WRAPPER = fileURLToPath(new URL('./connect-session-start.js', import.meta.url));
/* This machine's end of the session road (SessionEnd), its key beside it once made. */
export const OWN_END = Object.freeze({ chunkBytes: MACHINE_STREAM_CHUNK_BYTES, windowBytes: MACHINE_STREAM_WINDOW_BYTES, streams: MACHINE_STREAMS });

/* The word of the hello, and of a lane, that this machine meets each connection of the session road with a lane. */
export const DOWN_CAN = 'down';

export const SSHD_SAYS = Object.freeze({
  noSshd: "this computer has no sshd in /usr/sbin, where macOS keeps it, so the session road was not opened",
  notAKey: "the computer's key for the session road is not a line key, so the session road was not opened",
  noHost: "the line's host is no http(s) address, so the session road was not opened",
  unsafe: (place) => `${place} holds a character sshd's settings cannot hold, so the session road was not opened`,
  notStrict: (place) => `${place} may be written by another user, so sshd would refuse its keys and the session road was not opened`,
  notStarted: 'sshd did not start listening on this computer, so the session road was not opened',
  stopped: 'the session road ended: sshd stopped by itself',
  noLane: 'a command\'s connection ended before it opened: no session on the line for it',
  laneStarted: (id) => `lane ${id}: its ssh started`,
  laneAnswered: (id, ms) => `lane ${id}: opening answered after ${ms} ms`,
  laneConnected: (id, ms) => `lane ${id}: connected to sshd after ${ms} ms`,
  letGoAsked: (ref, open) => `let-go ${ref}: asked, ${open} open`,
  letGoAnswered: (ref, ms, held) => `let-go ${ref}: answered after ${ms} ms, held ${held}`,
  letGoUnanswered: (ref, ms) => `let-go ${ref}: no answer within ${ms} ms`,
  letGoClosed: (ref, closed) => `let-go ${ref}: ${closed} closed`,
  letGoHere: (closed) => `let-go: ${closed} idle closed here, her computer lets go of none by itself`,
});

/* A character sshd's settings, an authorized key's forced command or her shell reading it would take for more than itself. */
const UNSAFE = /["'\\%\r\n\0]/;
/* Who but the user a mode lets in, and who may write. */
const OTHERS = 0o077, WRITERS = 0o022;

/* Where the session road keeps its files: its folder and the host key in it, one for every host; with `host`, that host's
 * own folder in it and the files each start for that host writes there. */
export function sessionPlace(host) {
  const dir = path.join(credentialsDir(), 'session'), hostKey = path.join(dir, 'host');
  if (host === undefined) return { dir, hostKey };
  const name = stayName(host);
  if (!name) throw new Error(SSHD_SAYS.noHost);
  const hostFolder = path.join(dir, name);
  return { dir, hostKey, hostFolder, conf: path.join(hostFolder, 'sshd.conf'), authorized: path.join(hostFolder, 'authorized'), run: path.join(hostFolder, 'run.json'),
    pid: path.join(hostFolder, 'sshd.pid') };
}

/* The arguments sshd is started with on `conf`. */
const sshdArgs = (conf) => ['-D', '-e', '-f', conf];

/* Whether `command`, a process's command line as ps says it, is `sshd` started on `conf` by this program: its arguments
 * whole as it starts; once listening it names itself `sshd: ` and its arguments in their own room, which cuts their end
 * short, so then the arguments up to the folder of `conf` whole. */
export function isOurSshd(command, { sshd, conf }) {
  const line = String(command).trim();
  return line === [sshd, ...sshdArgs(conf)].join(' ') || line.startsWith(`sshd: ${[sshd, ...sshdArgs(path.dirname(conf))].join(' ')}${path.sep}`);
}

/* The command line of the process `pid` as ps says it, or '' where there is none. */
function commandOf(pid) {
  const ps = spawnSync('/bin/ps', ['-ww', '-o', 'command=', '-p', String(pid)], { encoding: 'utf8', env: {}, timeout: MACHINE_SSHD_STOP_MS });
  return ps.status === 0 ? ps.stdout : '';
}

/* Whether a wrapper started for `host` runs now, as ps lists this user's processes: from sshd starting it until the command
 * it ran ended. Where ps does not say, one is taken to run. */
function wrapperRuns(host) {
  const words = [path.basename(WRAPPER), path.join('session', stayName(host), 'run.json')];
  return new Promise((done) => {
    execFile('/bin/ps', ['-xww', '-o', 'command='], { env: {}, encoding: 'latin1', timeout: MACHINE_SSHD_STOP_MS, maxBuffer: MACHINE_PS_BYTES },
      (e, listed) => done(!!e || listed.split('\n').some((line) => words.every((w) => line.includes(w)))));
  });
}

/* sshd's pid kept in `file`, its owner's alone. */
function keepPid(file, pid) { fs.writeFileSync(file, `${pid}\n`, { mode: 0o600 }); fs.chmodSync(file, 0o600); }
/* `file` removed where it still names `pid`. */
function forgetPid(file, pid) { try { if (fs.readFileSync(file, 'utf8').trim() === String(pid)) fs.rmSync(file, { force: true }); } catch {} }

/* A leftover of an earlier start for this host, never ended because the program was killed hard: ended where its pid file
 * names a live process that is `sshd` on this host's settings file, by its pid, SIGKILL only where it is still that past
 * MACHINE_SSHD_STOP_MS; any other process is left alone. The pid file is removed either way. */
async function endLeftover(at, sshd) {
  let pid = NaN;
  try { pid = Number(fs.readFileSync(at.pid, 'utf8').trim()); } catch { return; }
  const ours = () => Number.isSafeInteger(pid) && pid > 1 && isOurSshd(commandOf(pid), { sshd, conf: at.conf });
  if (ours()) {
    try { process.kill(pid, 'SIGTERM'); } catch {}
    for (const until = Date.now() + MACHINE_SSHD_STOP_MS; Date.now() < until && ours();) await new Promise((done) => setTimeout(done, MACHINE_SSHD_LOOK_MS));
    if (ours()) try { process.kill(pid, 'SIGKILL'); } catch {}
  }
  fs.rmSync(at.pid, { force: true });
}

/* The folder made, or taken where it is one of this user's and no link, closed to every other user. */
function ownFolder(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const st = fs.lstatSync(dir);
  if (!st.isDirectory() || st.isSymbolicLink() || st.uid !== process.getuid()) throw new Error(SSHD_SAYS.notStrict(dir));
  fs.chmodSync(dir, 0o700);
}

/* The first folder from `dir` up to the root that sshd's StrictModes refuses for a keys file in it: one owned by another
 * user than her and root, or one another user may write; null where there is none. */
export function notStrict(dir) {
  for (let at = dir; ; at = path.dirname(at)) {
    const st = fs.statSync(at);
    if (![0, process.getuid()].includes(st.uid) || (st.mode & WRITERS)) return at;
    if (path.dirname(at) === at) return null;
  }
}

/* sshd's settings, a setting a line, the only ones it runs with: 127.0.0.1 alone on `port`, its own host key, her user
 * alone by the one key in `authorized`, nothing but `command`, forced here as on that key, `sessions` at once on one
 * connection, at most MACHINE_STREAMS connections not yet signed in, its log on its error output, which nobody keeps. */
export function sshdConfig({ hostKey, authorized, port, user, command, sessions }) {
  return ([
    ['ListenAddress', `127.0.0.1:${port}`],
    ['HostKey', `"${hostKey}"`],
    ['AuthorizedKeysFile', `"${authorized}"`],
    ['HostKeyAlgorithms', LINE_KEY_TYPE],
    ['PubkeyAcceptedAlgorithms', LINE_KEY_TYPE],
    ['AllowUsers', user],
    ['PermitRootLogin', 'no'],
    ['AuthenticationMethods', 'publickey'],
    ['PubkeyAuthentication', 'yes'],
    ['PasswordAuthentication', 'no'],
    ['KbdInteractiveAuthentication', 'no'],
    ['HostbasedAuthentication', 'no'],
    ['PermitEmptyPasswords', 'no'],
    ['UsePAM', 'no'],
    ['AuthorizedKeysCommand', 'none'],
    ['AuthorizedPrincipalsFile', 'none'],
    ['PermitTTY', 'no'],
    ['DisableForwarding', 'yes'],
    ['AllowTcpForwarding', 'no'],
    ['AllowAgentForwarding', 'no'],
    ['AllowStreamLocalForwarding', 'no'],
    ['X11Forwarding', 'no'],
    ['PermitTunnel', 'no'],
    ['PermitOpen', 'none'],
    ['PermitListen', 'none'],
    ['PermitUserRC', 'no'],
    ['PermitUserEnvironment', 'no'],
    ['MaxSessions', String(sessions)],
    ['MaxStartups', String(MACHINE_STREAMS)],
    ['PerSourceMaxStartups', String(MACHINE_STREAMS)],
    ['ForceCommand', command],
    ['LoginGraceTime', String(MACHINE_SSH.connectS)],
    ['StrictModes', 'yes'],
    ['UseDNS', 'no'],
    ['PrintMotd', 'no'],
    ['PrintLastLog', 'no'],
    ['PidFile', 'none'],
    ['LogLevel', 'INFO'],
  ]).map(([k, v]) => `${k} ${v}\n`).join('');
}

/* The one authorized key: `restrict`, its one command `command`, the key in its one form. */
export const authorizedLine = ({ key, command }) => `restrict,command="${command}" ${key}\n`;

/* Its host key as kept: the private half a plain file of this user's alone, the public line in its one form; or null. */
function keptHostKey(at) {
  let st;
  try { st = fs.lstatSync(at.hostKey); } catch { return null; }
  if (!st.isFile() || st.uid !== process.getuid() || (st.mode & OTHERS)) return null;
  try { return lineKeyOf(fs.readFileSync(`${at.hostKey}.pub`, 'utf8')); } catch { return null; }
}

/* Its host key, made the first time by the system's ssh-keygen (`env`, `system` where it is found) and kept: → { key } or { why }. */
export async function sessionHostKey({ env = process.env, system = process.platform, ms = MACHINE_KEYGEN_MS } = {}) {
  const at = sessionPlace();
  ownFolder(at.dir);
  const kept = keptHostKey(at);
  if (kept) return { key: kept };
  const keygen = toolOn(env, system, KEYGEN);
  if (!keygen) return { why: KEY_SAYS.noKeygen(system) };
  for (const f of [at.hostKey, `${at.hostKey}.pub`]) fs.rmSync(f, { force: true });
  if (!(await keygenRan(keygen, at.hostKey, env, ms))) return { why: KEY_SAYS.notMade };
  fs.chmodSync(at.hostKey, 0o600);
  const key = keptHostKey(at);
  return key ? { key } : { why: KEY_SAYS.notAKey };
}

/* A loopback port the system gives free for a moment. */
const freePort = () => new Promise((done, fail) => {
  const s = net.createServer();
  s.once('error', fail);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); });
});

/* sshd started on `conf`, its pid kept in `pidFile` until it ended: the child once it says it listens on `port`, or null
 * where it ended or said nothing within `ms`. */
function listening(sshd, conf, port, ms, pidFile) {
  return new Promise((done) => {
    const child = spawn(sshd, sshdArgs(conf), { env: {}, stdio: ['ignore', 'ignore', 'pipe'] });
    if (child.pid) {
      child.once('exit', () => forgetPid(pidFile, child.pid));
      try { keepPid(pidFile, child.pid); } catch { child.kill('SIGKILL'); }
    }
    let said = '', settled = false;
    const settle = (v) => { if (settled) return; settled = true; clearTimeout(t); child.stderr.off('data', heard); child.stderr.resume(); done(v); };
    const heard = (d) => { said += d.toString('utf8'); if (said.includes(`Server listening on 127.0.0.1 port ${port}.`)) settle(child); };
    const t = setTimeout(() => { child.kill('SIGKILL'); settle(null); }, ms);
    child.stderr.on('data', heard);
    child.once('error', () => settle(null));
    child.once('exit', () => settle(null));
  });
}

/**
 * sshd started for one joining: `key` the computer's key, the one authorized; `run` what the wrapper holds to ({ host,
 * person, token, home, system, bounds }); `command` the words of its forced command (the wrapper and its record, run by
 * this node, unless named). → { port, pid, sessions, ended, stop() } once it listens, `sessions` how many it takes at once on
 * one connection, one for each command that may run at once, or { why } with nothing of it left.
 */
export async function startSshd({ key, run, command, env = process.env, system = process.platform, sshd = SSHD, user = os.userInfo().username,
  startMs = MACHINE_SSHD_START_MS, tries = MACHINE_SSHD_PORT_TRIES }) {
  if (!fs.existsSync(sshd)) return { why: SSHD_SAYS.noSshd };
  if (typeof key !== 'string' || lineKeyOf(key) !== key) return { why: SSHD_SAYS.notAKey };
  if (!stayName(run?.host)) return { why: SSHD_SAYS.noHost };
  const at = sessionPlace(run.host), sessions = run.bounds?.atOnce ?? 1;
  const words = command ?? [process.execPath, WRAPPER, at.run];
  for (const w of [...words, at.hostFolder]) if (UNSAFE.test(w)) return { why: SSHD_SAYS.unsafe(w) };
  if (UNSAFE.test(user) || /\s/.test(user)) return { why: SSHD_SAYS.unsafe(user) };
  const made = await sessionHostKey({ env, system });
  if (made.why) return made;
  ownFolder(at.hostFolder);
  const strict = notStrict(at.hostFolder);
  if (strict) return { why: SSHD_SAYS.notStrict(strict) };
  await endLeftover(at, sshd);
  const gone = () => { for (const f of [at.authorized, at.run]) fs.rmSync(f, { force: true }); };
  const write = (file, text) => { fs.writeFileSync(file, text, { mode: 0o600 }); fs.chmodSync(file, 0o600); };
  write(at.run, JSON.stringify({ config: path.dirname(credentialsDir()), ...run }));
  const forced = words.map((w) => `'${w}'`).join(' ');
  write(at.authorized, authorizedLine({ key, command: forced }));
  for (let i = 0; i < tries; i++) {
    const port = await freePort();
    write(at.conf, sshdConfig({ hostKey: at.hostKey, authorized: at.authorized, port, user, command: forced, sessions }));
    const child = await listening(sshd, at.conf, port, startMs, at.pid);
    if (!child) continue;
    const ended = new Promise((done) => { if (child.exitCode !== null || child.signalCode !== null) done(); else child.once('exit', () => done()); });
    const onExit = () => { try { child.kill('SIGKILL'); } catch {} };
    process.once('exit', onExit);
    let stopping = null;
    const stop = () => stopping ??= (async () => {
      process.off('exit', onExit);
      child.kill('SIGTERM');
      let t;
      await Promise.race([ended, new Promise((done) => { t = setTimeout(done, MACHINE_SSHD_STOP_MS); })]);
      clearTimeout(t);
      if (child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await ended; }
      gone();
    })();
    return { port, pid: child.pid, sessions, ended, stop };
  }
  gone();
  return { why: SSHD_SAYS.notStarted };
}

/* Whether `end` is a whole end of the session road, its key in its one form. */
const isEnd = (end) => !!end && typeof end === 'object' && typeof end.key === 'string' && lineKeyOf(end.key) === end.key
  && ['chunkBytes', 'windowBytes', 'streams'].every((k) => Number.isSafeInteger(end[k]) && end[k] > 0);

/**
 * The session road of one run of the line: `runs` its commands (connect-run.js commandsDoor: canWhole, boundsNow), `token()`
 * the run's own, `env` where ssh-keygen is found, `report()` asked after each stream ended, `log(why)` the machine's log
 * (its own by default). → { joined(joining, theirs, { byLanes, byLetGo }) → this machine's end (its sshd's host key, the account it takes the
 * session as, its bounds, the sessions its sshd takes on one connection) or null, heard(frame, joining), watch(), apart(joining?),
 * end(), port(), open(), busy(), letGo(), onLetGone(frame, joining) }. `byLanes` says that computer may ask its connections as lanes, held with the streams to one bound,
 * `byLetGo` that it lets go of those it only keeps when asked. `joined` opens the road on a joining whose computer carried a whole end of its own, her whole computer
 * given, once its sshd listens; nothing else opens it. `watch` and `apart` hold sshd to that: running while the joining
 * stands and her whole computer is given, ended otherwise, every stream closed with it; one that ended by itself is started
 * again, at most MACHINE_SSHD_PORT_TRIES times a joining. `open()` says whether a connection is open on it now, `busy()` whether
 * a command runs on one or one is being opened for it.
 */
export function sessionRoad({ host, person, token, system, home, env, runs, report = () => {}, log, sshd: sshdPath }) {
  const say = log ?? ((why) => logLine(host, 'session', null, new Date().toISOString(), why));
  /* The lanes open, by the id asked, each { lane, socket }, its ssh and its connection to sshd once it has one. */
  const lanes = new Map();
  /* Whether that computer lets go when asked, when bytes last came down a connection, the ask to let go not answered yet and the letting go under way. */
  let letsGo = false, heardAt = 0, asked = null, letting = null;
  let joining = null, peer = null, streams = null, laned = false, server = null, ended = false, chain = Promise.resolve(), restarts = 0;
  const wanted = () => !ended && joining !== null && peer !== null && runs.canWhole();
  const refusal = () => (!runAt(host, person).on ? RUN_SAYS.off : wanted() && server ? null : RUN_SAYS.notGiven);

  /* How many connections of the road are open. */
  const size = () => (streams?.size() ?? 0) + lanes.size;
  /* That computer told that the lane it asked under `id` is not opened, `refused` the one sentence why where there is one. */
  const notOpened = (id, refused) => joining?.send({ stream: id, close: true, ...(refused ? { refused } : {}) });
  /* A lane ended, its ssh and its connection with it. */
  function laneEnded(id) {
    const l = lanes.get(id);
    if (!l) return;
    lanes.delete(id);
    l.lane.kill();
    if (l.socket) l.socket.destroy(); else { say(SSHD_SAYS.noLane); notOpened(id, refusal()); }
    void report();
  }
  const lanesEnded = () => { for (const id of [...lanes.keys()]) laneEnded(id); };
  /* One lane down, as that computer asked it under `id`: its ssh started, then its bytes and those of a connection to sshd
   * joined until either ends. */
  async function laneDown(id) {
    if (lanes.has(id) || streams.has(id)) { say(STREAMS_SAYS.twice); return; }
    if (size() >= OWN_END.streams) { say(STREAMS_SAYS.tooMany); notOpened(id); return; }
    const refused = refusal();
    if (refused) { notOpened(id, refused); return; }
    const startedAt = Date.now(), lane = joining.lane(laneWord(DOWN_CAN, id)), l = { lane, socket: null };
    lanes.set(id, l);
    say(SSHD_SAYS.laneStarted(id));
    lane.on('error', () => {});
    lane.stdin.on('error', () => {});
    lane.once('close', () => { if (lanes.get(id) === l) laneEnded(id); });
    const said = await laneOpening(lane);
    if (lanes.get(id) !== l) return;
    if (said?.ok !== true || !server) { lane.kill(); return; }
    const answeredAt = Date.now();
    say(SSHD_SAYS.laneAnswered(id, answeredAt - startedAt));
    const socket = l.socket = net.connect(server.port, '127.0.0.1');
    heardAt = answeredAt;
    socket.once('connect', () => say(SSHD_SAYS.laneConnected(id, Date.now() - answeredAt)));
    socket.on('error', () => {});
    lane.stdout.on('data', () => { heardAt = Date.now(); });
    lane.stdout.pipe(socket);
    socket.pipe(lane.stdin);
    socket.once('close', () => lane.stdin.end());
  }

  const open = () => [...lanes.keys(), ...(streams?.ids() ?? [])];
  /* The connections of `ids` still open closed, → how many. */
  function closed(ids) {
    const left = open().filter((id) => ids.includes(id));
    for (const id of left) if (lanes.has(id)) laneEnded(id); else streams.drop(id);
    return left.length;
  }
  /* Whether a command runs on a connection, from its wrapper's start on, or a lane is still opening for one. */
  const working = async () => size() > 0 && ([...lanes.values()].some((l) => !l.socket) || await wrapperRuns(host));
  /* The same, or something came down a connection just now: the command it asks may not have a wrapper yet. */
  const busy = async () => await working() || (size() > 0 && Date.now() - heardAt < MACHINE_SESSION_STILL_MS);
  /* That computer asked to let go: → how many connections it still holds a command on, or null where it did not say in time. */
  function heldThere() {
    const ref = crypto.randomBytes(16).toString('hex'), at = Date.now();
    return new Promise((done) => {
      const over = (held) => { clearTimeout(timer); asked = null; done({ ref, held }); };
      const timer = setTimeout(() => { say(SSHD_SAYS.letGoUnanswered(ref, MACHINE_SESSION_LET_GO_MS)); over(null); }, MACHINE_SESSION_LET_GO_MS);
      asked = { ref, over, answered: (held) => { say(SSHD_SAYS.letGoAnswered(ref, Date.now() - at, held)); over(held); } };
      say(SSHD_SAYS.letGoAsked(ref, size()));
      joining.send(letGoFrame(ref));
    });
  }
  async function letGoNow() {
    if (await (letsGo ? working() : busy())) return true;
    const ids = open();
    if (!ids.length) return false;
    if (!letsGo) { say(SSHD_SAYS.letGoHere(closed(ids))); return false; }
    const { ref, held } = await heldThere();
    if (held === null) return busy();
    /* A command whose kept connection failed goes on over one of its own, which that computer does not count. */
    if (held > 0 || await working()) return true;
    closed(ids);
    say(SSHD_SAYS.letGoClosed(ref, ids.length));
    return false;
  }

  /* sshd held to whether it is wanted now, one change at a time. */
  function hold() {
    chain = chain.then(async () => {
      if (wanted() && !server) {
        const s = await startSshd({ key: peer.key, run: { host, person, token: token(), home, system, bounds: runs.boundsNow() }, env, system, ...(sshdPath ? { sshd: sshdPath } : {}) });
        if (s.why) { say(s.why); return; }
        if (!wanted()) { await s.stop(); return; }
        server = s;
        void s.ended.then(() => {
          if (server !== s) return;
          server = null;
          streams?.closeAll();
          lanesEnded();
          say(SSHD_SAYS.stopped);
          if (restarts++ < MACHINE_SSHD_PORT_TRIES) void hold();
        });
      } else if (!wanted() && server) {
        const s = server;
        server = null;
        streams?.closeAll();
        lanesEnded();
        await s.stop();
      }
    }).catch((e) => say(e.message));
    return chain;
  }
  function apart(j) {
    if (j !== undefined && j !== joining) return chain;
    asked?.over(null);
    streams?.end();
    lanesEnded();
    streams = null;
    joining = null;
    peer = null;
    return hold();
  }
  return {
    port: () => server?.port ?? null,
    open: () => size() > 0,
    busy,
    /* The connections only kept closed, none a command is on: that computer asked, or, where it lets go of none by itself,
     * closed here once nothing came down them for a while. → whether a command may still be on one. */
    letGo: () => (letting ??= letGoNow().finally(() => { letting = null; })),
    /* That computer's answer to the ask to let go, itself answered. */
    onLetGone(f, j) {
      const said = letGoneOf(f);
      if (j === joining && asked && said?.ref === asked.ref) asked.answered(said.held);
      return { ok: true };
    },
    async joined(j, theirs, { byLanes = false, byLetGo = false } = {}) {
      const before = apart();
      if (ended || system !== 'darwin' || !isEnd(theirs) || !runs.canWhole()) { await before; return null; }
      /* The joining stands from here, with no computer's key yet: nothing starts for it until its checks passed, and an apart meanwhile ends it. */
      joining = j;
      await before;
      if (joining !== j) return null;
      const made = await sessionHostKey({ env, system });
      if (joining !== j) return null;
      if (made.why) { say(made.why); joining = null; return null; }
      peer = theirs;
      laned = byLanes;
      letsGo = byLetGo;
      restarts = 0;
      streams = streamsOf({ send: (f) => { if (joining === j) j.send(f); }, connect: () => (server ? net.connect(server.port, '127.0.0.1') : null),
        own: OWN_END, peer: theirs, may: refusal, log: say, closed: () => void report() });
      await hold();
      if (joining === j && server) return { key: made.key, user: os.userInfo().username, ...OWN_END, sessions: server.sessions };
      await apart(j);
      return null;
    },
    heard(f, j) {
      if (j !== joining || !streams) return;
      heardAt = Date.now();
      if (laned && f.open === true && f.lane === DOWN_CAN && STREAM_ID.test(f.stream)) void laneDown(f.stream); else streams.heard(f);
    },
    watch() { void hold(); },
    apart,
    async end() { ended = true; await apart(); },
  };
}
