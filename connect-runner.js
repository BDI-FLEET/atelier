/* atelier connect · one command run on this Mac, and the check that the wall around it starts (connect-run.js asks both).
 *
 * A command runs in the shell of RUN_SHELL with its line as the shell's last word, from a throwaway folder made for it
 * alone by its exact name and removed by that name once it ended, with a bare environment (commandEnv: the system's
 * PATH, a HOME and a TMPDIR inside that folder, nothing of the program's own environment), its standard input closed, in
 * a process group of its own, ended by that group at its time and at a stop; once its shell ended, whatever it started
 * that still holds its streams has its grace, then the streams are closed and its result said, so no run stays busy. It runs under sandbox-exec alone, with the
 * profile machine-wall.js makes for the folders given now, read only, the throwaway folder its one place to write, the network denied (an ask carries no word that would open it), and every file of those folders
 * with another name on the disk denied by its own path (linkedFiles), looked for again just before it starts. What it
 * printed, its two streams in the order they came, is read up to a bound and past it as far as a secret reaches, its
 * secrets hidden whole, then cut, so no cut leaves a piece of a secret (machine.js hideSecretsBefore).
 *
 * The program that starts it (`spawn`) and the end of its group (`killGroup`) are handed in, so a test proves what would
 * run without running it.
 */
import { spawn as nodeSpawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { RUN_SHELL, hideSecretsBefore } from './machine.js';
import { SANDBOX, wallProfile, notPlain, verifiedOn } from './machine-wall.js';
import { RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_OUTPUT_BYTES, RUN_OUTPUT_SECRET_BYTES, RUN_STOP_GRACE_MS, RUN_WALK_ENTRIES, RUN_CLOSED_FILES, WALL_START_MS, NETWORK_PORTS, NETWORK_CHECK_SECONDS } from './limits.js';

/* The settings a run holds to, each named in limits.js; a run's own bounds the lower of these and her computer's. */
export const RUNNER_SETTINGS = Object.freeze({
  runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, outputBytes: RUN_OUTPUT_BYTES, secretBytes: RUN_OUTPUT_SECRET_BYTES, stopGraceMs: RUN_STOP_GRACE_MS,
  walkEntries: RUN_WALK_ENTRIES, closedFiles: RUN_CLOSED_FILES, startMs: WALL_START_MS,
});

/* The places the system keeps its own programs, the only PATH a command is given. */
export const SYSTEM_PATH = '/usr/bin:/bin:/usr/sbin:/sbin';
/* The program the wall's start check runs: it only starts and ends. */
export const START_CHECK = '/usr/bin/true';
/* The program the check of the wall given the network runs to try a listener on this computer: the system's nc, which
 * says the wall's refusal of a connection in its own words. */
export const LOOPBACK_CHECK = '/usr/bin/nc';
const LOOPBACK_ADDRESS = '127.0.0.1';
const WALL_REFUSED = /Operation not permitted/;
/* Where macOS says which version it is. */
export const SYSTEM_VERSION_FILE = '/System/Library/CoreServices/SystemVersion.plist';
/* The start of a throwaway folder's name, the rest made at random. */
const THROWAWAY = 'atelier-command-';
const PARTS = Object.freeze({ home: 'home', tmp: 'tmp', here: 'here' });

/* The environment a command runs with, `temp` its throwaway folder: nothing else, so no variable of the program's own
 * environment, hers among them, reaches it. */
export const commandEnv = (temp) => ({ PATH: SYSTEM_PATH, HOME: path.join(temp, PARTS.home), TMPDIR: path.join(temp, PARTS.tmp) });

/* A throwaway folder for one command, made under the system's temporary folder by a name of its own, and its parts: its
 * home, its temporary folder and `here`, the empty folder a command with no working folder runs in. `remove()` removes
 * it by that exact name. */
export function throwaway(base = os.tmpdir()) {
  const at = fs.realpathSync(fs.mkdtempSync(path.join(base, THROWAWAY)));
  const parts = Object.fromEntries(Object.entries(PARTS).map(([k, name]) => [k, path.join(at, name)]));
  for (const p of Object.values(parts)) fs.mkdirSync(p, { mode: 0o700 });
  return { at, ...parts, remove: () => fs.rmSync(at, { recursive: true, force: true }) };
}

/* The end of a process group by its leader's pid, as the system's own kill does it: a group already gone is no error. */
export const killGroup = (pid, signal) => { try { process.kill(-pid, signal); } catch {} };

/**
 * The files of `folders` (whole paths on the disk, links already followed) that have another name on the disk, a hard
 * link, which a wall that matches paths would read by the name inside the folder: every entry below each folder looked
 * at in turn, a link never followed, at most `walkEntries` a folder, a plain file's link count read by lstat. → { closed,
 * left }: `closed` the whole path of each such file, `left` each folder left out of the command whole, with why: `large`,
 * past its entries; `many`, its files with another name past `closedFiles` in all; `name`, such a file whose path the
 * profile cannot carry (notPlain), so it cannot be denied by its name; `unreadable`, a folder of it that could not be
 * read, so it was not looked at whole.
 */
export function linkedFiles(folders, { walkEntries, closedFiles }) {
  const closed = [], left = [];
  for (const folder of folders) {
    const found = [];
    let seen = 0, why = null;
    for (const queue = [folder]; queue.length && !why;) {
      const at = queue.pop();
      let d;
      try { d = fs.opendirSync(at); } catch { why = 'unreadable'; break; }
      try {
        for (let e = d.readSync(); e; e = d.readSync()) {
          if (++seen > walkEntries) { why = 'large'; break; }
          const p = path.join(at, e.name);
          if (e.isDirectory()) queue.push(p);
          else if (e.isFile() && fs.lstatSync(p).nlink > 1) found.push(p);
        }
      } catch { why = 'unreadable'; } finally { d.closeSync(); }
    }
    if (!why && found.some((p) => notPlain(p))) why = 'name';
    if (!why && closed.length + found.length > closedFiles) why = 'many';
    if (why) left.push({ folder, why });
    else closed.push(...found);
  }
  return { closed, left };
}

/**
 * One command: `o` = { command, cwd (a whole path on the disk inside a folder of `read`, or null for the throwaway
 * folder's own empty one), read (the whole paths of the folders given to it), closed (its files with another name),
 * home, own (atelier's own folders, whole paths), spawn, killGroup, settings,
 * now }. → { stop(), done }, `done` → { exit, ended, output, hidden, cut, ms } once it ended and its throwaway folder is
 * removed, or { failed } when it could not start, nothing having run.
 */
export function runCommand(o) {
  const S = { ...RUNNER_SETTINGS, ...o.settings }, now = o.now ?? Date.now, spawn = o.spawn ?? nodeSpawn, endGroup = o.killGroup ?? killGroup;
  let stopped = false, stopNow = () => { stopped = true; };
  const done = (async () => {
    const t = throwaway();
    try {
      const cwd = o.cwd ?? t.here, shell = [...RUN_SHELL.darwin, o.command];
      let argv;
      try {
        argv = [SANDBOX, '-p', wallProfile({ read: o.read, write: [], cwd, temp: t.at, home: o.home, own: o.own, closed: o.closed }), ...shell];
      } catch (e) { return { failed: e.message }; }
      if (stopped) return { exit: null, ended: 'stopped', output: '', hidden: 0, cut: false, ms: 0 };
      return await new Promise((resolve) => {
        const started = now(), chunks = [];
        let bytes = 0, over = false, timedOut = false, code = null, grace = null, drained = null, settled = false, child;
        try { child = spawn(argv[0], argv.slice(1), { cwd, env: commandEnv(t.at), stdio: ['ignore', 'pipe', 'pipe'], detached: true, shell: false }); } catch (e) { resolve({ failed: e.message }); return; }
        const end = () => { endGroup(child.pid, 'SIGTERM'); grace ??= setTimeout(() => endGroup(child.pid, 'SIGKILL'), S.stopGraceMs); };
        const timer = setTimeout(() => { timedOut = true; end(); }, S.runMs);
        stopNow = () => { stopped = true; end(); };
        const most = S.outputBytes + S.secretBytes;
        const take = (d) => {
          if (bytes >= most) return;
          const kept = d.subarray(0, most - bytes);
          chunks.push(kept);
          bytes += kept.length;
          over ||= bytes > S.outputBytes;
        };
        const clear = () => { for (const each of [timer, grace, drained]) clearTimeout(each); };
        const settle = (signal) => {
          if (settled) return;
          settled = true;
          clear();
          const ended = stopped ? 'stopped' : timedOut ? 'timeout' : 'exit', all = Buffer.concat(chunks);
          const bound = over ? all.subarray(0, S.outputBytes).toString('utf8').length : Infinity;
          const { text, hidden } = hideSecretsBefore(all.toString('utf8'), bound);
          resolve({ exit: ended === 'exit' && signal === null && Number.isInteger(code) ? code : null, ended,
            output: text.length > S.outputChars ? text.slice(0, S.outputChars) : text, hidden, cut: over || text.length > S.outputChars, ms: now() - started });
        };
        child.stdout?.on('data', take);
        child.stderr?.on('data', take);
        child.on('exit', (c, signal) => {
          code = c;
          endGroup(child.pid, 'SIGKILL');
          drained = setTimeout(() => { child.stdout?.destroy(); child.stderr?.destroy(); settle(signal); }, S.stopGraceMs);
        });
        child.on('error', (e) => { if (settled) return; settled = true; clear(); resolve({ failed: e.message }); });
        child.on('close', (c, signal) => { code ??= c; settle(signal); });
      });
    } finally { try { t.remove(); } catch {} }
  })();
  return { stop: () => stopNow(), done };
}

/* The macOS version as its own file says it, `27.2.1`, or null where it cannot be read. */
export function systemVersion(file = SYSTEM_VERSION_FILE) {
  try { return /<key>ProductVersion<\/key>\s*<string>([^<]+)<\/string>/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? null; } catch { return null; }
}

/* Whether commands are offered on this machine: where the wall around a command holds (wallStarts), and nowhere else.
 * Without it the hello says `run` among what it cannot (machine.js MACHINE_CANNOTS), the setup offers no switch, and
 * every ask, press and answer that would run one is refused; only what closes is obeyed. */
export const commandsOffered = (wall) => wall?.holds === true;

/**
 * Whether the wall holds on this machine now, asked once as it connects: only on darwin; the system the one the wall
 * was verified on or a later one (machine-wall.js verifiedOn, `version()` its version); and the start check, one run of
 * /usr/bin/true under the wall as built for a command given one empty folder, in a throwaway folder of its own, with the bare
 * environment, ending by itself with 0 within `startMs`. `o` = { system, home, own, spawn, killGroup, version, settings }.
 * → { holds: true } or { holds: false, why }.
 */
export const wallStarts = (o) => startsUnder(o, false);

/**
 * Whether the wall that gives a command the network holds on this machine now: the start check of wallStarts under that
 * wall as built, then the proof that a walled program reaches nothing listening here. The program opens a listener of
 * its own on 127.0.0.1, on a free port (`o.listen`, handed in for the tests), and runs LOOPBACK_CHECK under the wall as
 * built with that one port added to NETWORK_PORTS, so only the wall's denial of this computer's own addresses can stop
 * it. It holds only where that try ended within `startMs` refused in the wall's own words and the listener accepted
 * nothing; the listener is closed whatever happened. → { holds: true } or { holds: false, why }.
 */
export async function networkWallStarts(o) {
  const started = await startsUnder(o, true);
  if (!started.holds) return started;
  const S = { ...RUNNER_SETTINGS, ...o.settings }, spawn = o.spawn ?? nodeSpawn, endGroup = o.killGroup ?? killGroup;
  const door = await (o.listen ?? listenHere)();
  if (door.why) return { holds: false, why: `the wall given the network could not be checked: no listener could be opened on this computer (${door.why})` };
  const t = throwaway();
  try {
    let profile;
    try { profile = wallProfile({ read: [t.here], write: [], cwd: t.here, temp: t.at, home: o.home, own: o.own, network: true, ports: [...NETWORK_PORTS, door.port] }); } catch (e) { return { holds: false, why: e.message }; }
    const seconds = String(NETWORK_CHECK_SECONDS);
    const tried = await new Promise((resolve) => {
      let said = '';
      const child = spawn(SANDBOX, ['-p', profile, LOOPBACK_CHECK, '-v', '-z', '-G', seconds, '-w', seconds, LOOPBACK_ADDRESS, String(door.port)],
        { cwd: t.here, env: commandEnv(t.at), stdio: ['ignore', 'ignore', 'pipe'], detached: true, shell: false });
      child.stderr?.on('data', (d) => { said += d; });
      const timer = setTimeout(() => { endGroup(child.pid, 'SIGKILL'); resolve({ late: true }); }, S.startMs);
      child.on('error', (e) => { clearTimeout(timer); resolve({ error: e.message }); });
      child.on('close', (code) => { clearTimeout(timer); resolve({ code, said }); });
    });
    const reached = 'a program under the wall given the network reached a program listening on this computer';
    if (door.accepted()) return { holds: false, why: reached };
    if (tried.late) return { holds: false, why: 'the check of the wall given the network did not end in time' };
    if (tried.error) return { holds: false, why: `the check of the wall given the network did not start: ${tried.error}` };
    if (tried.code === 0) return { holds: false, why: reached };
    if (!WALL_REFUSED.test(tried.said)) return { holds: false, why: 'the check of the wall given the network could not tell whether a program listening on this computer is reached' };
    return { holds: true };
  } finally { t.remove(); await door.close(); }
}

/* A listener of the check's own on 127.0.0.1, on a free port, that counts what it accepted and holds nothing it
 * accepts. → { port, accepted(), close() } or { why }. */
function listenHere() {
  return new Promise((resolve) => {
    let count = 0;
    const server = net.createServer((c) => { count += 1; c.destroy(); });
    server.once('error', (e) => resolve({ why: e.code ?? e.message }));
    server.listen(0, LOOPBACK_ADDRESS, () => resolve({ port: server.address().port, accepted: () => count > 0,
      close: () => new Promise((done) => server.close(() => done())) }));
  });
}

async function startsUnder(o, network) {
  const S = { ...RUNNER_SETTINGS, ...o.settings }, spawn = o.spawn ?? nodeSpawn, endGroup = o.killGroup ?? killGroup;
  if (o.system !== 'darwin') return { holds: false, why: 'the wall is built for macOS alone' };
  const version = (o.version ?? systemVersion)();
  if (!verifiedOn(version)) return { holds: false, why: `macOS ${version ?? 'of an unknown version'} is not one the wall was verified on` };
  const t = throwaway();
  try {
    let profile;
    try { profile = wallProfile({ read: [t.here], write: [], cwd: t.here, temp: t.at, home: o.home, own: o.own, network }); } catch (e) { return { holds: false, why: e.message }; }
    return await new Promise((resolve) => {
      const child = spawn(SANDBOX, ['-p', profile, START_CHECK], { cwd: t.here, env: commandEnv(t.at), stdio: ['ignore', 'ignore', 'ignore'], detached: true, shell: false });
      const timer = setTimeout(() => { endGroup(child.pid, 'SIGKILL'); resolve({ holds: false, why: 'the start check did not end in time' }); }, S.startMs);
      child.on('error', (e) => { clearTimeout(timer); resolve({ holds: false, why: e.message }); });
      child.on('close', (code, signal) => {
        clearTimeout(timer);
        resolve(code === 0 ? { holds: true } : { holds: false, why: `the start check ended ${signal ? `by ${signal}` : `with ${code}`}` });
      });
    });
  } finally { t.remove(); }
}
