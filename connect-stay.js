/* atelier connect · "this computer stays connected": atelier connect started by the system when the user logs in,
 * quietly, for that user alone and never with an administrator's rights, one for each host.
 *
 *   macOS    a LaunchAgent of the user, ~/Library/LaunchAgents/atelier.connect.<host>.plist, loaded into her own GUI
 *            session with launchctl bootstrap gui/<uid> (bootout to unload, print to read, kickstart to start it now)
 *   Windows  a task of the user at her logon, Atelier connect <host>, registered from a task file of its own with
 *            schtasks /Create /XML, run with her own rights while she is logged on (/Query to read, /Run to start it
 *            now, /End and /Delete)
 *
 * Each runs `<node> <cli.js> connect background --host <host>`, every path whole, so neither leans on the PATH of a
 * session the system starts; on macOS, where atelier was started through a launcher that names itself in
 * LAUNCHER_VARIABLE and that launcherOf takes, `<launcher> connect background --host <host>` instead, so an update that
 * puts the program elsewhere and the launcher over the one before keeps it. On macOS the PATH she had, her own state
 * folder (XDG_CONFIG_HOME) and her Claude Code folder (CLAUDE_CONFIG_DIR) when they name whole paths, and the machine's
 * name when she set one, go with it; nothing else of her environment does. On Windows the task starts node and cli.js.
 *
 * A run started so keeps running the copy it started from after an update puts the launcher over another: movedTo reads
 * that the launcher now starts another copy, moveStarts that the system would start that copy in its place and that it
 * starts, and stayRestart asks the system to end the run and start the job again (connect-window.js backgroundRun).
 *
 * A program that cannot start, gone or moved, is said by stayState (STAY_SAYS.gone), which atelier connect status and
 * the setup at a terminal read.
 *
 * Which ends start it again. The line opens itself again after every drop (connect-line.js), so every end it meets is one
 * only the person mends: off or Disconnect, signed out, the system's key changed, another line of her sign-in, a host
 * that takes no machine. The background run ends with 0 after each of them (backgroundEnd), its why in its log, and
 * neither system starts it again: macOS keeps it alive only after a crash of the program itself (KeepAlive Crashed, no
 * oftener than STAY_THROTTLE_S), a crash being an end by a signal such as SIGSEGV, never an error of the program that ends
 * it with a code; Windows not at all. An exit, whatever its code, is never a reason, so a program gone after an
 * uninstall is not started over and over. The next log in starts it once more, and so does stayStart once she mended
 * what ended it.
 *
 * Its lines go to a log of its own in Atelier's state folder, background-<host>.log, readable by the user alone, moved
 * aside past STAY_LOG_BYTES, never to the system's own output files, which no one bounds.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STAY_LOG_BYTES, STAY_THROTTLE_S, STAY_SYSTEM_MS, STAY_UNLOAD_MS, STAY_LOOK_MS, LAUNCHER_VARIABLE } from './limits.js';

/* The systems that can keep a machine connected. */
export const STAY_SYSTEMS = Object.freeze(['darwin', 'win32']);

/* What staying connected says. */
export const STAY_SAYS = Object.freeze({
  on: (host) => `This computer stays connected to ${host}: atelier connect starts by itself, without a window, each time you log in. atelier connect stay off ends that.`,
  nextLogIn: 'This computer is set to stay connected, from the next time you log in.',
  off: 'This computer no longer stays connected: atelier connect runs only while you run it.',
  wasOff: 'This computer was not set to stay connected.',
  notOn: 'This computer does not stay connected: atelier connect runs only while you run it. atelier connect stay on keeps it connected.',
  gone: 'This computer is set to stay connected, but the program it starts is gone, as when node or atelier was moved or updated: type atelier connect stay on again.',
  other: 'This computer is set to stay connected with another copy of atelier than this one: atelier connect stay on makes it this one.',
  temporary: 'atelier runs here from a temporary copy, which would be gone at the next log in: install atelier on this computer first, then type atelier connect stay on again.',
  notWhole: 'atelier could not name where node and atelier are on this computer as whole paths, so nothing was set up.',
  notAHost: 'staying connected needs the host\'s whole address, like https://portal.example.com',
  system: 'staying connected is set up on macOS and Windows only',
  noUser: 'Windows did not say who is logged in here (USERDOMAIN and USERNAME), so nothing was set up.',
  failed: (code) => `the system did not take it (code ${code}), so nothing was left set up.`,
  failedKept: (code) => `the system did not take it (code ${code}), so what was set up before is set up again.`,
  failedBack: (code) => `the system did not take it (code ${code}); what was set up before is back in place, and starts from the next time you log in.`,
  stillLoaded: 'macOS did not finish ending what was set up before, so it was left as it is: type atelier connect stay on again in a moment.',
  fault: (why) => `atelier connect stopped on an error it did not expect: ${why}. It starts again at the next log in, or with atelier connect stay on.`,
});

/* The words of the background run, after the program and its file. */
const BACKGROUND = (host) => ['connect', 'background', '--host', host];
/* What of her environment a LaunchAgent carries: each read only as a whole path where one is named. */
const CARRIED = [['PATH', 'any'], ['XDG_CONFIG_HOME', 'whole'], ['CLAUDE_CONFIG_DIR', 'whole'], ['ATELIER_MACHINE', 'any']];
const LAUNCHCTL = '/bin/launchctl';
const AGENTS = ['Library', 'LaunchAgents'];
const LABEL_START = 'atelier.connect.';
const TASK_START = 'Atelier connect ';
/* The folder a copy of a package run by npx lives in, which npm may empty at any time. */
const TEMPORARY = '_npx';

/* A host's address as a person reads it, or null when it is no http(s) address. */
function hostOf(host) {
  try { const u = new URL(host); return /^https?:$/.test(u.protocol) && u.host ? u.host : null; } catch { return null; }
}

/* The name a host's staying connected goes by: its host and port, every other character a dash. */
export const stayName = (host) => String(hostOf(host) ?? '').replace(/[^A-Za-z0-9.-]/g, '-');

const xml = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const unxml = (text) => text.replaceAll('&quot;', '"').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&');

/* One argument of a Windows command line as a program built with the C runtime reads it back: quoted when it holds a
 * space, a tab or a quote, a quote's backslashes doubled and the quote escaped. */
function winArg(arg) {
  if (arg && !/[\s"]/.test(arg)) return arg;
  let out = '"', slashes = 0;
  for (const ch of arg) {
    if (ch === '\\') { slashes++; continue; }
    out += ch === '"' ? `${'\\'.repeat(slashes * 2 + 1)}"` : `${'\\'.repeat(slashes)}${ch}`;
    slashes = 0;
  }
  return `${out}${'\\'.repeat(slashes * 2)}"`;
}

function plistOf({ label, program, env, home }) {
  const strings = (items, tabs) => items.map((s) => `${tabs}<string>${xml(s)}</string>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>Label</key>
\t<string>${xml(label)}</string>
\t<key>ProgramArguments</key>
\t<array>
${strings(program, '\t\t')}
\t</array>
${Object.keys(env).length ? `\t<key>EnvironmentVariables</key>
\t<dict>
${Object.entries(env).map(([k, v]) => `\t\t<key>${xml(k)}</key>\n\t\t<string>${xml(v)}</string>`).join('\n')}
\t</dict>
` : ''}\t<key>WorkingDirectory</key>
\t<string>${xml(home)}</string>
\t<key>RunAtLoad</key>
\t<true/>
\t<key>KeepAlive</key>
\t<dict>
\t\t<key>Crashed</key>
\t\t<true/>
\t</dict>
\t<key>ThrottleInterval</key>
\t<integer>${STAY_THROTTLE_S}</integer>
\t<key>LimitLoadToSessionType</key>
\t<string>Aqua</string>
</dict>
</plist>
`;
}

function taskOf({ host, user, program, home }) {
  const [command, ...args] = program;
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>atelier connect: this computer stays connected to ${xml(host)}</Description>
  </RegistrationInfo>
  <Triggers>
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>${xml(user)}</UserId>
    </LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>${xml(user)}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>false</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xml(command)}</Command>
      <Arguments>${xml(args.map(winArg).join(' '))}</Arguments>
      <WorkingDirectory>${xml(home)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
}

/* A task file as Task Scheduler writes its own: UTF-16, little end first, with its mark, lines ended by CR LF. */
const utf16 = (text) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text.replaceAll('\n', '\r\n'), 'utf16le')]);

/* The whole words of sh between single quotes in `text`, as the installer writes a path ('\'' for a quote inside one). */
const quotedWords = (text) => [...text.matchAll(/'((?:[^']|'\\'')*)'/g)].map((m) => m[1].replaceAll("'\\''", "'"));
const statOrNull = (p, how = fs.statSync) => { try { return how(p); } catch { return null; } };
/* Whether no one but `uid` and the system's own administrator may change what `st` is: owned by one of them, and
 * writable by neither its group nor anyone else. */
const onlyTheirs = (st, uid) => !!st && (st.uid === uid || st.uid === 0) && (st.mode & 0o022) === 0;

/**
 * The launcher this program was started through, when one names itself in `env`'s LAUNCHER_VARIABLE and is taken: a
 * whole path to a plain file, never a link, owned by `uid`, which it may run, which no one but it may change, in folders
 * no one but it or the administrator may change up to the root, and whose text names this very copy's `cli` (the same
 * file) as one whole word of sh. Whoever could set the variable runs as her already; what this rules out is a launcher
 * of another copy whose variable passed on to this one, and one another user could change after it was taken. → its
 * path, its folder where it really is, so the path started is the one checked; or null.
 */
export function launcherOf({ env, cli, uid }) {
  const l = launcherAt({ env, uid }), own = statOrNull(cli);
  return l && own && filesIn(l.text).some((x) => sameFile(x, own)) ? l.at : null;
}

const sameFile = (a, b) => a.dev === b.dev && a.ino === b.ino;
/* The plain files a launcher's text names as whole words of sh, each { path, dev, ino }. */
const filesIn = (text) => quotedWords(text).flatMap((word) => {
  const x = path.isAbsolute(word) ? statOrNull(word) : null;
  return x?.isFile() ? [{ path: word, dev: x.dev, ino: x.ino }] : [];
});

/* The launcher `env`'s LAUNCHER_VARIABLE names, with the checks of launcherOf but the copy it names: → { at, text }, or null. */
function launcherAt({ env, uid }) {
  const named = env?.[LAUNCHER_VARIABLE];
  if (typeof named !== 'string' || !path.isAbsolute(named) || !Number.isInteger(uid)) return null;
  const folder = statOrNull(path.dirname(named), fs.realpathSync);
  if (!folder) return null;
  const at = path.join(folder, path.basename(named)), st = statOrNull(at, fs.lstatSync);
  if (!st?.isFile() || st.uid !== uid || !onlyTheirs(st, uid)) return null;
  try { fs.accessSync(at, fs.constants.X_OK); } catch { return null; }
  for (let dir = folder; ; dir = path.dirname(dir)) {
    if (!onlyTheirs(statOrNull(dir), uid)) return null;
    if (path.dirname(dir) === dir) break;
  }
  const text = statOrNull(at, (p) => fs.readFileSync(p, 'utf8'));
  return text === null ? null : { at, text };
}

/**
 * Whether the launcher this program was started through now starts another copy of it, as after an update in place: the
 * launcher still passes launcherOf's checks, names no file that is this copy's `cli`, and names a file of `cli`'s name
 * that is there and is not this copy's (this copy's own folder may be gone already). → { launcher, cli, text } of that
 * other copy, or null.
 */
export function movedTo({ env, cli, uid }) {
  const l = launcherAt({ env, uid });
  if (!l) return null;
  const own = statOrNull(cli), files = filesIn(l.text);
  if (own && files.some((x) => sameFile(x, own))) return null;
  const other = files.find((x) => path.basename(x.path) === path.basename(cli) && x.path !== cli);
  return other ? { launcher: l.at, cli: other.path, text: l.text } : null;
}

/**
 * Whether the system would start `moved`'s launcher (movedTo) in place of this run for `o` (stayPlan's), checked before
 * this run lets its line go: this computer stays connected through that very launcher, and the launcher starts, as the
 * installer checks a new copy, `help` ending with 0 within STAY_SYSTEM_MS. → whether it would.
 */
export async function moveStarts(o, moved, r = {}) {
  const run = r.run ?? systemRun;
  if (o.system !== 'darwin' || !moved) return false;
  const plan = stayPlan({ ...o, cli: moved.cli });
  if (plan.why || plan.program[0] !== moved.launcher) return false;
  const text = readOrNull(plan.file);
  if (text === null || programIn(text)[0] !== moved.launcher) return false;
  return (await run(moved.launcher, ['help'])).code === 0;
}

/* The system asked to end this run and start what it starts for `o` again, the new copy once the launcher names it: on
 * macOS launchctl kickstart -k, which ends the running one before it starts the next, so two never run at once. → whether
 * the system took it; when it did not, this run is still running and nothing ended it. */
export async function stayRestart(o, r = {}) {
  const run = r.run ?? systemRun, plan = stayPlan(o);
  if (plan.why || !plan.restart) return false;
  return (await run(...plan.restart)).code === 0;
}

/**
 * What staying connected is on `o.system`, or { why } when it cannot be set up: `o` = { system, host, home, node, cli,
 * env, stateDir, uid? }, `node` and `cli` whole paths, `uid` the user's on macOS. → { name, file, text, program, on, off,
 * state, start, out?, restart? } where `program` is what the system starts (on macOS the launcher launcherOf takes, else
 * node and cli.js), `on` and `off` lists of the system's calls and `state`, `start` and, on macOS, `out` (the unload of
 * what runs) and `restart` (what runs ended, then started again) one each, every call [cmd, args].
 */
export function stayPlan(o) {
  if (!STAY_SYSTEMS.includes(o.system)) return { why: STAY_SAYS.system };
  const shown = hostOf(o.host);
  if (!shown) return { why: STAY_SAYS.notAHost };
  const p = o.system === 'win32' ? path.win32 : path.posix;
  if (![o.node, o.cli, o.home].every((x) => typeof x === 'string' && p.isAbsolute(x))) return { why: STAY_SAYS.notWhole };
  const launcher = o.system === 'darwin' ? launcherOf(o) : null, files = launcher ? [launcher] : [o.node, o.cli];
  if (files.some((x) => x.split(/[\\/]/).includes(TEMPORARY))) return { why: STAY_SAYS.temporary };
  const name = stayName(o.host), program = [...files, ...BACKGROUND(o.host)], env = o.env ?? {};
  if (o.system === 'darwin') {
    const label = `${LABEL_START}${name}`, service = `gui/${o.uid}/${label}`;
    const file = path.join(o.home, ...AGENTS, `${label}.plist`);
    const carried = Object.fromEntries(CARRIED.filter(([k, kind]) => typeof env[k] === 'string' && env[k] && (kind === 'any' || path.isAbsolute(env[k]))).map(([k]) => [k, env[k]]));
    return {
      name: shown, file, text: plistOf({ label, program, env: carried, home: o.home }), program,
      out: [LAUNCHCTL, ['bootout', service]],
      on: [[LAUNCHCTL, ['enable', service]], [LAUNCHCTL, ['bootstrap', `gui/${o.uid}`, file]]],
      off: [[LAUNCHCTL, ['bootout', service]]],
      state: [LAUNCHCTL, ['print', service]],
      start: [LAUNCHCTL, ['kickstart', service]],
      restart: [LAUNCHCTL, ['kickstart', '-k', service]],
    };
  }
  if (!env.USERDOMAIN || !env.USERNAME) return { why: STAY_SAYS.noUser };
  if (!path.win32.isAbsolute(env.SystemRoot ?? '')) return { why: STAY_SAYS.notWhole };
  const task = `${TASK_START}${name}`, schtasks = path.win32.join(env.SystemRoot, 'System32', 'schtasks.exe');
  const file = path.join(o.stateDir, `stay-${name}.xml`);
  return {
    name: shown, file, text: taskOf({ host: shown, user: `${env.USERDOMAIN}\\${env.USERNAME}`, program, home: o.home }), program,
    on: [[schtasks, ['/Create', '/TN', task, '/XML', file, '/F']]],
    off: [[schtasks, ['/End', '/TN', task]], [schtasks, ['/Delete', '/TN', task, '/F']]],
    state: [schtasks, ['/Query', '/TN', task]],
    start: [schtasks, ['/Run', '/TN', task]],
  };
}

/* The system's tool run with `args`, no shell, within STAY_SYSTEM_MS: → { code, out, err }; a tool that did not start or
 * did not end in time answers a code other than 0. */
export const systemRun = (cmd, args) => new Promise((resolve) => {
  execFile(cmd, args, { shell: false, windowsHide: true, timeout: STAY_SYSTEM_MS, encoding: 'utf8' }, (e, out, err) => {
    resolve({ code: e ? e.code ?? e.signal ?? 'unknown' : 0, out: String(out ?? ''), err: String(err ?? '') });
  });
});

const runAll = async (calls, run) => { const codes = []; for (const [cmd, args] of calls) codes.push((await run(cmd, args)).code); return codes; };

const pauseFor = (ms) => new Promise((done) => setTimeout(done, ms));
const readOrNull = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const writePlist = (file, text) => { fs.writeFileSync(file, text); fs.chmodSync(file, 0o644); };

/* On macOS, what runs for `plan` unloaded, and then looked at until the system says it is gone (`state` answers other
 * than 0), every STAY_LOOK_MS within STAY_UNLOAD_MS: → whether it is gone. */
async function unloaded(plan, run, pause) {
  await run(...plan.out);
  for (let waited = 0; waited <= STAY_UNLOAD_MS; waited += STAY_LOOK_MS) {
    if ((await run(...plan.state)).code !== 0) return true;
    await pause(STAY_LOOK_MS);
  }
  return false;
}

/* Staying connected set up for `o` (stayPlan), with `r.run` (systemRun unless given) and `r.pause(ms)`: → { said } or
 * { why }. On macOS a setup that is there already as this one and loaded is left as it is; else what runs is unloaded
 * and the new one loaded only once the system says the old is gone, and a load that fails sets up again what was there,
 * or leaves nothing when nothing was. */
export async function stayOn(o, r = {}) {
  const run = r.run ?? systemRun, pause = r.pause ?? pauseFor, plan = stayPlan(o);
  if (plan.why) return { why: plan.why };
  fs.mkdirSync(path.dirname(plan.file), { recursive: true, mode: 0o700 });
  if (o.system === 'darwin') {
    const before = readOrNull(plan.file);
    if (before === plan.text && (await run(...plan.state)).code === 0) return { said: STAY_SAYS.on(plan.name) };
    if (!(await unloaded(plan, run, pause))) return { why: STAY_SAYS.stillLoaded };
    writePlist(plan.file, plan.text);
    const [, loaded] = await runAll(plan.on, run);
    if (loaded === 0) return { said: STAY_SAYS.on(plan.name) };
    if (before === null) { fs.rmSync(plan.file, { force: true }); return { why: STAY_SAYS.failed(loaded) }; }
    writePlist(plan.file, before);
    const [, again] = await runAll(plan.on, run);
    return { why: (again === 0 ? STAY_SAYS.failedKept : STAY_SAYS.failedBack)(loaded) };
  }
  fs.writeFileSync(plan.file, utf16(plan.text), { mode: 0o600 });
  try {
    const [made] = await runAll(plan.on, run);
    return made === 0 ? { said: STAY_SAYS.on(plan.name) } : { why: STAY_SAYS.failed(made) };
  } finally { fs.rmSync(plan.file, { force: true }); }
}

/* Staying connected ended for `o`: the system's run of it ended and what was set up removed. → { said } or { why }. */
export async function stayOff(o, r = {}) {
  const run = r.run ?? systemRun, plan = stayPlan(o);
  if (plan.why) return { why: plan.why };
  const codes = await runAll(plan.off, run);
  let was = codes.at(-1) === 0;
  if (o.system === 'darwin' && fs.existsSync(plan.file)) { fs.rmSync(plan.file, { force: true }); was = true; }
  return { said: was ? STAY_SAYS.off : STAY_SAYS.wasOff };
}

/* The programs a LaunchAgent's file starts, as written in it. */
function programIn(text) {
  const list = /<key>ProgramArguments<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(text)?.[1] ?? '';
  return [...list.matchAll(/<string>([\s\S]*?)<\/string>/g)].map((m) => unxml(m[1]));
}

/* Whether this computer stays connected for `o`, read and nothing changed: → { on, said } or { why }. On macOS also
 * whether it is loaded now, whether the file starts programs that are still there, and whether it starts what this copy
 * would set up now (stayPlan's program). */
export async function stayState(o, r = {}) {
  const run = r.run ?? systemRun, plan = stayPlan(o);
  if (plan.why) return { why: plan.why };
  if (o.system === 'win32') {
    const { code } = await run(...plan.state);
    return code === 0 ? { on: true, said: STAY_SAYS.on(plan.name) } : { on: false, said: STAY_SAYS.notOn };
  }
  let text;
  try { text = fs.readFileSync(plan.file, 'utf8'); } catch { return { on: false, said: STAY_SAYS.notOn }; }
  const kept = programIn(text), files = kept.slice(0, Math.max(0, kept.length - BACKGROUND(o.host).length));
  if (!files.length || !files.every((p) => fs.existsSync(p))) return { on: true, said: STAY_SAYS.gone };
  if (kept.length !== plan.program.length || kept.some((word, i) => word !== plan.program[i])) return { on: true, said: STAY_SAYS.other };
  const { code } = await run(...plan.state);
  return { on: true, said: code === 0 ? STAY_SAYS.on(plan.name) : STAY_SAYS.nextLogIn };
}

/* What the background does with an error nothing caught: says it in its log with `say`, then ends with 1 (`exit`). */
export const backgroundFault = (say, exit = process.exit) => (e) => {
  try { say(STAY_SAYS.fault(e instanceof Error ? e.message : String(e))); } finally { exit(1); }
};

/* How the background run ends after the line met `result` (connect-line.js holdLine): always with 0, so the system does
 * not start it again, and why, for its log. */
export const backgroundEnd = (result) => ({ exit: 0, why: result?.why ?? null });

/* The background run's log for a host, in Atelier's state folder `stateDir`. */
export const backgroundLog = (stateDir, host) => path.join(stateDir, `background-${stayName(host)}.log`);

/* What the background run says, as lines of its log `file`: each with its time, the file readable by the user alone and
 * moved aside once past `bytes`. */
export function backgroundSay({ file, bytes = STAY_LOG_BYTES, now = Date.now }) {
  return (text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    try { if (fs.statSync(file).size > bytes) fs.renameSync(file, `${file}.1`); } catch {}
    fs.appendFileSync(file, `${new Date(now()).toISOString()} · ${text}\n`, { mode: 0o600 });
  };
}

/* The node a machine stays connected with: the first `node` on `PATH` that leads to the running one, a name that an
 * update of node in place keeps; else the running node itself. */
export function stableNode(running, PATH) {
  let real;
  try { real = fs.realpathSync(running); } catch { return running; }
  for (const dir of String(PATH ?? '').split(path.delimiter).filter((d) => path.isAbsolute(d))) {
    const named = path.join(dir, 'node');
    try { if (fs.realpathSync(named) === real) return named; } catch {}
  }
  return running;
}

/* The background started now for `o` by the system, once she mended what ended it (signed in again): nothing when this
 * computer is not set to stay connected. → { started }. */
export async function stayStart(o, r = {}) {
  const run = r.run ?? systemRun, plan = stayPlan(o);
  if (plan.why || (o.system === 'darwin' && !fs.existsSync(plan.file))) return { started: false };
  return { started: (await run(...plan.start)).code === 0 };
}
