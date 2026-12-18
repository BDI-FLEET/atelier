/* atelier connect · one command run on this Mac, and the check that the wall around it starts (connect-run.js asks both).
 *
 * At the level `unwalled` alone (the contract's runGiven says `unwalled`, handed here as `o.unwalled`; commandStart is the
 * one place that reads it) a command runs outside every wall, as her: through her own login shell (login-shell.js asHer)
 * with the environment the program holds, which that shell's startup adds to, in the working folder given or the
 * throwaway folder's empty one, bounded, ended and read as any command. Every other command runs as follows.
 *
 * A command runs in the shell of RUN_SHELL with its line as the shell's last word, from a throwaway folder made for it
 * alone by its exact name and removed by that name once it ended, with a bare environment (commandEnv: the system's
 * PATH, a HOME and a TMPDIR inside that folder, nothing of the program's own environment), its standard input closed, in
 * a process group of its own, ended by that group at its time and at a stop; once its shell ended, whatever it started
 * that still holds its streams has its grace, then the streams are closed and its result said, so no run stays busy. It runs under sandbox-exec alone, with the
 * profile machine-wall.js makes for the folders given now, read only but for the one handed for writing (connect-run.js
 * hands the given folder a command's working folder lies in, to a command the contract's runGiven gives write), the
 * throwaway folder its other place to write, nothing started from either, the network denied but to a command handed it
 * (connect-run.js hands it to a command that sends, on her press, where the wall given the network held, reading then
 * only the folder it may write), and every file of those folders
 * with another name on the disk denied by its own path, as the kept look proved current just before says (connect-look.js:
 * the profile is made and the process started in the same turn of the event loop as that proof, a window of a few
 * milliseconds that connect-look.js describes). What it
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
import { asHer, recordedShell } from './login-shell.js';
import { SANDBOX, wallProfile, verifiedOn, WALL_VERIFIED_ON, WALL_VERIFIED_ALSO } from './machine-wall.js';
import { RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_OUTPUT_BYTES, RUN_OUTPUT_SECRET_BYTES, RUN_STOP_GRACE_MS, WALL_START_MS, NETWORK_PORTS, NETWORK_CHECK_SECONDS } from './limits.js';

/* The settings a run holds to, each named in limits.js; a run's own bounds the lower of these and her computer's. */
export const RUNNER_SETTINGS = Object.freeze({
  runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, outputBytes: RUN_OUTPUT_BYTES, secretBytes: RUN_OUTPUT_SECRET_BYTES, stopGraceMs: RUN_STOP_GRACE_MS,
  startMs: WALL_START_MS,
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

/* How one command starts in its throwaway folder `t`, from `cwd`: where `o.unwalled` is true, through her login shell
 * with `o.env`, outside every wall; else under sandbox-exec alone, with the profile for its folders and the bare
 * environment. → { file, args, env }; throws where the wall refuses its folders or no environment is handed for a
 * command run as her. */
export function commandStart(o, t, cwd) {
  const shell = [...RUN_SHELL.darwin, o.command];
  if (o.unwalled === true) {
    if (!o.env || typeof o.env !== 'object') throw new Error('a command run as her is handed her environment');
    const her = asHer({ shell: (o.shell ?? recordedShell)(), file: shell[0], args: shell.slice(1) });
    return { file: her.file, args: [...her.args], env: { ...o.env } };
  }
  const profile = wallProfile({ read: o.read, write: o.write ?? [], network: o.network === true, cwd, temp: t.at, home: o.home, own: o.own, closed: o.closed });
  return { file: SANDBOX, args: ['-p', profile, ...shell], env: commandEnv(t.at) };
}

/**
 * One command: `o` = { command, cwd (a whole path on the disk inside a folder of `read`, or null for the throwaway
 * folder's own empty one), read (the whole paths of the folders given to it for reading), write (those given to it for
 * writing as well, none unless handed), network (whether it is given the network, false unless handed), closed (its
 * files with another name),
 * home, own (atelier's own folders, whole paths), unwalled (true at the level `unwalled` alone), env and shell() (her
 * environment and her recorded shell, read only where `unwalled`), spawn, killGroup, settings, now }. → { stop(), done }, `done` → { exit, ended, output, hidden, cut, ms } once it ended and its throwaway folder is
 * removed, or { failed } when it could not start, nothing having run.
 */
export function runCommand(o) {
  const S = { ...RUNNER_SETTINGS, ...o.settings }, now = o.now ?? Date.now, spawn = o.spawn ?? nodeSpawn, endGroup = o.killGroup ?? killGroup;
  let stopped = false, stopNow = () => { stopped = true; };
  const done = (async () => {
    const t = throwaway();
    try {
      const cwd = o.cwd ?? t.here;
      let start;
      try { start = commandStart(o, t, cwd); } catch (e) { return { failed: e.message }; }
      if (stopped) return { exit: null, ended: 'stopped', output: '', hidden: 0, cut: false, ms: 0 };
      return await new Promise((resolve) => {
        const started = now(), chunks = [];
        let bytes = 0, over = false, timedOut = false, code = null, grace = null, drained = null, settled = false, child;
        try { child = spawn(start.file, start.args, { cwd, env: start.env, stdio: ['ignore', 'pipe', 'pipe'], detached: true, shell: false }); } catch (e) { resolve({ failed: e.message }); return; }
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
  if (!verifiedOn(version, WALL_VERIFIED_ON, network ? [] : WALL_VERIFIED_ALSO)) return { holds: false, why: `macOS ${version ?? 'of an unknown version'} is not one the wall was verified on` };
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
