#!/usr/bin/env node
/* atelier connect — this machine, connected to the computer of your own 1:1, on a sign-in of its own where the host has
 * a machines' door, else on atelier login's.
 *
 *   atelier connect [--host <url>]                  hold the quiet line here until Ctrl-C or atelier connect off
 *   atelier connect again [--host <url>]            the same, after asking the host for its key: one other than the key
 *                                                   kept is taken only once a person at a terminal here typed the host's
 *                                                   name, and then every folder allowed here is allowed no more; with no
 *                                                   terminal it takes nothing
 *   atelier connect status [--host <url>]           connected or not, what is allowed, whether it stays connected, the
 *                                                   last things done
 *   atelier connect off [--host <url>]              end the line a running atelier connect holds; what this computer
 *                                                   gives is left as you set it
 *   atelier connect forget <folder> [--host <url>]  a folder allowed is allowed no more
 *   atelier connect chats off [--host <url>]        your Claude chats here closed to your agent at once
 *   atelier connect run off [--host <url>]          commands here switched off at once: a command running ended, a
 *                                                   request dropped; they are switched on only at a terminal as
 *                                                   atelier connect starts, by typing this computer's name
 *   atelier connect tasks off [--host <url>]        tasks for a new Claude Code session here switched off at once: a
 *                                                   session running ended by its pid, a task waiting dropped; they are
 *                                                   switched on only at a terminal with atelier connect, by typing
 *                                                   this computer's name
 *   atelier connect stay on|off|status [--host <url>]  this computer connected without a window, each time you log in
 *   atelier connect background [--host <url>]       the run the system starts for that, its lines in its own log
 *   atelier connect key [again] [--host <url>]      this computer's own key for the host and the system's key it took, by their
 *                                                   fingerprints; again: a new one,
 *                                                   made only once a person at a terminal here typed the host's name, after
 *                                                   which her computer asks her to approve this computer again
 *   atelier connect logout [--host <url>]           this computer's own sign-in signed out and its line closed, questions
 *                                                   to your Claude Code sessions closed with it; atelier login's is untouched
 *
 * Which road (docs/CLI.md, Which road): where this computer holds its own sign-in for the host (connect-signin.js), or
 * held one there since its last atelier connect logout, the machines' door, sealed by SSH, and never anything else; where
 * it holds none and never did, the host's door is asked once with no
 * sign-in (connect-line.js roadAt): a door answers, and its own sign-in is asked at a terminal (approved on the Activate
 * page, the code, this computer's key and the system's key shown by their fingerprints first); something else answers, as an older host does, and the
 * line is held at the portal on atelier login's sign-in, as before; nothing answers, and it is asked again.
 *
 * Connecting allows nothing by itself. At a terminal it first says what this computer gives your agent and lets you
 * change it: a ready setup the first time, then the summary, one line of it at a time (connect-terminal.js). It is the
 * one command for that whatever holds the line: the background, or atelier connect in another window, whose line obeys
 * what is changed here at once; again compares the system's key first and, where it is the one kept, goes on the same.
 * Your agent may also ask to read one folder: at a terminal you answer there, in the background in the system's own
 * dialog (connect-dialog.js), and on your Profile page, under Connected computers, whichever comes first; with neither,
 * only there, and nothing typed is read. Only a folder you allowed is read, only to read; nothing on this machine is
 * changed. The line, its checks and what is kept are connect-line.js, connect-folders.js, connect-chats.js,
 * connect-door.js, connect-state.js and connect-stay.js; this computer's own key is connect-key.js.
 */
import { fileURLToPath } from 'node:url';
import { failer, hostOf, sessionAt, machineName, inSandbox, opDone } from './ops.js';
import { lineSigninAt, askLineSignin, forgetLineSignin, lineSignOut, SIGNIN_SAYS } from './connect-signin.js';
import { MACHINES_DOOR_PATH, doorPathOf, kernelKeyFingerprint } from './machine-line.js';
import { openBrowser } from './login-screen.js';
import { NO_LOGIN_IN_SANDBOX, localTime, credentialsDir, readCredentials, sessionFor, notSignedIn } from './session.js';
import { readArgs, helpOf, HOST } from './args.js';
import { holdLine, givingAt, chatsOnFile, keyConfirmedAt, keyAgainIs, computerTypedAt, roadAt, hostName, keptCompared, LINE_SAYS } from './connect-line.js';
import { keptKey, keyAgain, keyAgainAt, machineKey, KEY_SAYS } from './connect-key.js';
import { setupAt, terminalAsker } from './connect-terminal.js';
import { stayOn, stayOff, stayState, stayStart, stayRestart, movedTo, moveStarts, stableNode, backgroundSay, backgroundLog, backgroundEnd, backgroundFault, STAY_SYSTEMS, STAY_SAYS } from './connect-stay.js';
import { dialogAsker, folderPicker } from './connect-dialog.js';
import { terminalUi, outsideLine } from './terminal-select.js';
import { claudeRoot, CHATS_SYSTEMS } from './connect-chats.js';
import { ownForm, givenFolder } from './connect-folders.js';
import { homeOf, wallSpawnOf } from './connect-home.js';
import { atTerminal } from './value-in.js';
import { readState, changeEntry, changeAs, isOwn, allowedNow, allowedOut, chatsAt, chatsClosed, sessionsClosed, lately, logLine, liveAt, machineAt, runAt, runSwitchedOff, tasksAt, tasksSwitchedOff } from './connect-state.js';
import { tasksGiving } from './connect-task.js';
import { runGiving, ownPlaces, RUN_SYSTEMS, RUN_OFF_SAYS } from './connect-run.js';
import { wallStarts, networkWallStarts } from './connect-runner.js';
import { backgroundRun, windowRun, movedToThisCopy } from './connect-window.js';
import { appWire, APP_SAYS, APP_LATELY_MOST } from './connect-app.js';
import { folderPath, notAFolder } from './machine.js';
import { MACHINE_STATUS_LINES, MACHINE_OFF_WAIT_MS, MACHINE_WATCH_MS, MACHINE_RETRY_FIRST_MS, MACHINE_RETRY_MAX_MS, SAID_LINE_CHARS, SAID_NAME_CHARS, SAID_PATH_CHARS } from './limits.js';

/* The program the system starts to keep this computer connected: this package's own launcher. */
const LAUNCHER = fileURLToPath(new URL('./cli.js', import.meta.url));

const SUBS = ['again', 'status', 'off', 'forget', 'chats', 'run', 'tasks', 'stay', 'background', 'app', 'key', 'logout'];
const STAY_WORDS = ['on', 'off', 'status'];
const KEY_WORDS = ['again'];
const SPEC = {
  usage: 'atelier connect [again] [--host <url>]\n       atelier connect status | off | logout [--host <url>]\n       atelier connect forget <folder> [--host <url>]\n       atelier connect chats off [--host <url>]\n       atelier connect run off [--host <url>]\n       atelier connect tasks off [--host <url>]\n       atelier connect stay on | off | status [--host <url>]\n       atelier connect key [again] [--host <url>]',
  words: [['<folder>', 'as it is shown, from your home folder: Documents/invoices'], ['off', 'chats: your Claude chats here closed to your agent; your switch on your Profile page opens them, or your answer with atelier connect at a terminal'],
    ['run off', 'commands here switched off at once; you switch them on only at a terminal with atelier connect, by typing this computer\'s name'],
    ['tasks off', 'tasks for a new Claude Code session here switched off at once, a session running ended; you switch them on only at a terminal with atelier connect, by typing this computer\'s name'],
    ['on | off | status', 'stay: this computer connected without a window each time you log in, no longer, or whether it is'],
    ['again', 'key: a new key for this computer, made once you typed the host\'s name at a terminal; your computer then asks you to approve this computer again'],
    ['logout', 'this computer\'s own sign-in signed out and its line closed; atelier login\'s sign-in is untouched']],
  options: [HOST],
};
const fail = failer('connect');
const argv = process.argv.slice(2);
const sub = SUBS.includes(argv[0]) ? argv.shift() : null;
const { opts, words } = readArgs(argv, { ...SPEC, sub, most: ['forget', 'chats', 'run', 'stay', 'key'].includes(sub) ? 1 : 0 }, fail);
if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
const host = hostOf(opts.host, fail);
if (sub === 'again' && !atTerminal(process.stdin, process.stdout)) fail(LINE_SAYS.keyAtTerminal, 1);
if (sub === 'key' && words[0] === 'again' && !atTerminal(process.stdin, process.stdout)) fail(KEY_SAYS.againAtTerminal, 1);
const homeHere = homeOf(process.env, process.platform);
if (homeHere.why) fail(homeHere.why, 1);
const { home } = homeHere;
/* This machine as every folder of it is read: its system and its home folder (connect-home.js). */
const here = { system: process.platform, home };
const pause = (ms = MACHINE_WATCH_MS) => new Promise((done) => setTimeout(done, ms));
/* The person this computer acts for at the host: its own sign-in's, else atelier login's. */
const personHere = () => (lineSigninAt(host) ?? sessionFor(readCredentials(), host))?.person?.id;

if (sub === 'key') {
  if (words.length && !KEY_WORDS.includes(words[0])) fail(`key takes again or nothing\n\n${helpOf(SPEC)}`);
  if (words[0] === 'again') {
    const r = await keyAgain({ host, env: process.env, system: process.platform, confirm: keyAgainAt(process.stdin, process.stdout) });
    if (r.why) fail(r.why, 1);
    console.log(`\n  ${r.said}\n`);
    process.exit(0);
  }
  const kept = keptKey({ host, system: process.platform }), kernel = kernelKeyFingerprint(readState()[host]?.key);
  console.log(`\n  ${kept === null ? KEY_SAYS.none(hostName(host)) : kept.why ?? KEY_SAYS.kept(hostName(host), kept.fingerprint)}${kernel ? `\n  ${LINE_SAYS.kernelKey(kernel)}` : ''}\n`);
  process.exit(0);
}

const ac = new AbortController();
/* The person at this terminal, asked there only when its input and its output are both a terminal and the run is not the
 * system's: else nothing is read. */
const ui = sub !== 'background' && sub !== 'app' && atTerminal(process.stdin, process.stdout) ? terminalUi(process.stdin, process.stdout, { interrupted: () => ac.abort() }) : null;

/* What the machine says where it runs, each time one bounded line (outsideLine): the time, then the words; in the
 * background, a line of its own log. */
/* The wire to the Atelier app, where it started this run (connect-app.js). */
const wire = sub === 'app' ? appWire(process.stdin, process.stdout) : null;
const sayOut = sub === 'background' ? backgroundSay({ file: backgroundLog(credentialsDir(), host) })
  : wire ? (text) => wire.emit({ state: 'line', text })
  : (text) => (ui ? ui.dated : console.log)(`  ${localTime(new Date().toISOString())} · ${text}`);
const say = (text) => sayOut(outsideLine(text, SAID_LINE_CHARS));
/* A name or a path kept from outside, as atelier connect status shows it. */
const nameOf = (words) => outsideLine(words, SAID_NAME_CHARS), pathOf = (words) => outsideLine(words, SAID_PATH_CHARS);

/* The run holding the line here for this host, or null; and the background run waiting to take it, or null: each read
 * from the run itself (connect-state.js liveAt). */
const runningHere = () => liveAt(host, 'running');
const waitingHere = () => liveAt(host, 'waiting');

/* What staying connected is set up with for this host (connect-stay.js stayPlan). */
const stayOf = () => ({ system: process.platform, host, home, uid: process.getuid?.(), node: stableNode(process.execPath, process.env.PATH), cli: LAUNCHER, env: process.env, stateDir: credentialsDir() });

/* The running atelier connect asked to end through the file it watches, and a background waiting to take its line with
 * it: whether both ended within MACHINE_OFF_WAIT_MS. */
async function ended(r) {
  changeEntry(host, (e) => { if (e.running?.token === r.token) e.running.off = r.token; e.offAt = new Date().toISOString(); });
  for (const until = Date.now() + MACHINE_OFF_WAIT_MS; Date.now() < until; await pause()) if (!(await runningHere()) && !(await waitingHere())) return true;
  return false;
}

/* Staying connected set up, and the background started now, as at the next log in: one road for every Yes. */
async function stayUp() {
  const r = await stayOn(stayOf());
  if (!r.why) await stayStart(stayOf());
  return r;
}
/* Staying connected ended: a background holding the line ended first, through the file it watches. */
async function stayDown() {
  const r = await runningHere();
  if (r?.background && !(await ended(r))) return { why: LINE_SAYS.stayNotEnded };
  return stayOff(stayOf());
}

if (sub === 'forget') {
  if (words.length !== 1) fail(`forget takes the folder\n\n${helpOf(SPEC)}`);
  const typed = folderPath(words[0]);
  if (typed === null) fail(notAFolder(words[0]));
  const folder = ownForm(typed, here);
  const gone = changeAs(host, personHere(), { gives: false }, (e) => allowedOut(e, (a) => a.folder === folder, here).length > 0);
  if (gone) logLine(host, 'removed', folder, new Date().toISOString());
  console.log(`\n  ${gone ? LINE_SAYS.removed(folder) : `${typed} was not allowed.`}\n`);
  process.exit(0);
}

if (sub === 'chats') {
  if (words[0] !== 'off') fail(`chats takes off: your switch on your Profile page opens them, or your answer with atelier connect at a terminal\n\n${helpOf(SPEC)}`);
  const at = new Date().toISOString();
  const was = changeAs(host, personHere(), { gives: false }, (e) => chatsClosed(e, at));
  if (was) logLine(host, 'chats-off', null, at);
  console.log(`\n  ${was ? LINE_SAYS.chatsClosedHere : LINE_SAYS.chatsNotOpen}\n`);
  process.exit(0);
}

if (sub === 'run') {
  if (words[0] !== 'off') fail(`run takes off: commands are switched on only at a terminal with atelier connect, by typing this computer's name\n\n${helpOf(SPEC)}`);
  const at = new Date().toISOString(), person = personHere();
  const was = changeAs(host, person, { gives: false }, (e) => runSwitchedOff(e, person, at));
  if (was) logLine(host, 'run-off', null, at);
  console.log(`\n  ${was ? RUN_OFF_SAYS.off : RUN_OFF_SAYS.notOn}\n`);
  process.exit(0);
}

if (sub === 'tasks') {
  if (words[0] !== 'off') fail(`tasks takes off: tasks are switched on only at a terminal with atelier connect, by typing this computer's name\n\n${helpOf(SPEC)}`);
  const at = new Date().toISOString(), person = personHere();
  const was = changeAs(host, person, { gives: false }, (e) => tasksSwitchedOff(e, person, at));
  if (was) logLine(host, 'tasks-off', null, at);
  console.log(`\n  ${was ? LINE_SAYS.tasksOff : 'Tasks for a new Claude Code session were not on here.'}\n`);
  process.exit(0);
}

if (sub === 'stay') {
  if (!STAY_WORDS.includes(words[0])) fail(`stay takes on, off or status\n\n${helpOf(SPEC)}`);
  if (words[0] === 'on' && !lineSigninAt(host)) sessionAt(host, fail);
  const r = await (words[0] === 'on' ? stayUp() : words[0] === 'off' ? stayDown() : stayState(stayOf()));
  if (r.why) fail(r.why, 1);
  console.log(`\n  ${r.said}\n`);
  process.exit(0);
}

if (sub === 'status') {
  const r = await runningHere(), e = readState()[host] ?? {};
  const allowed = allowedNow(host, e.person, Date.now(), here);
  const lines = [!r ? 'Not connected: atelier connect is not running here'
    : r.connected && r.joined ? `Connected to ${nameOf(r.agent ?? '') || 'your agent'} · since ${localTime(r.since)}`
      : r.connected ? 'The line is open: your computer joins it once it is awake' : 'Running, not connected now: the line is opened again by itself'];
  lines.push(allowed.length ? 'Allowed:' : 'Nothing is allowed.');
  for (const a of allowed) lines.push(`  ${pathOf(a.folder)} · ${a.kind === 'always' ? `always allowed, since ${localTime(a.at)}` : `allowed once, until ${localTime(a.until)}`}`);
  const chats = chatsAt(host, e.person);
  lines.push(chats.on ? `Your Claude chats: open, since ${localTime(chats.at)}. atelier connect chats off closes them.`
    : 'Your Claude chats: closed. You open them on your Profile page, under Connected computers, or with atelier connect at a terminal.');
  const run = runAt(host, e.person);
  if (RUN_SYSTEMS.includes(process.platform)) lines.push(run.on ? 'Commands: on. atelier connect run off switches them off.' : 'Commands: off. Where the wall around a command holds, you switch them on at a terminal with atelier connect.');
  if (tasksAt(host, e.person).on) lines.push('Tasks for a new Claude Code session: on. atelier connect tasks off switches them off.');
  const stays = await stayState(stayOf());
  lines.push(stays.said ?? stays.why);
  const done = lately(host, MACHINE_STATUS_LINES);
  if (done.length) lines.push('Lately:', ...done.map((d) => `  ${localTime(d.at)} · ${pathOf(d.did)}${d.folder === undefined ? '' : ` · ${pathOf(d.folder)}`}`));
  console.log(`\n  ${lines.join('\n  ')}\n`);
  process.exit(0);
}

if (sub === 'logout') {
  const r = lineSigninAt(host) ? await runningHere() : null;
  if (r && !(await ended(r))) fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
  const out = await lineSignOut({ host });
  changeEntry(host, (e) => { delete e.sealed; sessionsClosed(e, new Date().toISOString()); });
  console.log(`\n  ${out.said}\n`);
  process.exit(0);
}

if (sub === 'off') {
  const r = await runningHere();
  if (!r) { console.log('\n  atelier connect is not running here.\n'); process.exit(0); }
  if (await ended(r)) { console.log(`\n  ${LINE_SAYS.disconnected}\n`); process.exit(0); }
  fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
}

/* Set once the background let its line go to a new copy and asked the system to start it: the system's end of this run
 * is then its answer, and this run ends at once, nothing left in hand. */
let moving = false;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { if (moving) process.exit(0); ac.abort(); });
/* The wall around a command on this machine, asked as it connects (connect-runner.js wallStarts), and where it holds the
 * wall given the network beside it (networkWallStarts, `network`), which a command that sends is given on her press alone. */
const wallHere = async () => {
  const at = { system: process.platform, home, own: ownPlaces(credentialsDir()), spawn: wallSpawnOf(process.env) };
  const wall = await wallStarts(at);
  return wall.holds ? { ...wall, network: await networkWallStarts(at) } : wall;
};
const line = { host, name: machineName().replace(/\.local$/, ''), system: process.platform, home, say, signal: ac.signal, chats: { root: claudeRoot(process.env, home), env: process.env },
  run: { starts: wallHere }, program: LAUNCHER };

/* Which road this run takes: the door's where this computer holds its own sign-in, never another; else as the host's
 * door answers (roadAt), asked again after each wait while nothing answers, said once. → 'door', 'portal', or null once
 * this run was ended. */
async function road() {
  if (lineSigninAt(host) || readState()[host]?.sealed === true) return 'door';
  for (let wait = MACHINE_RETRY_FIRST_MS, told = false; !ac.signal.aborted; wait = Math.min(wait * 2, MACHINE_RETRY_MAX_MS)) {
    const r = await roadAt(host, doorPathOf({ door: readState()[host]?.door }));
    if (r) return r;
    if (!told) { told = true; say(LINE_SAYS.hostAway(hostName(host))); }
    await pause(wait);
  }
  return null;
}
/* What holds the line as which sign-in on `way`: this computer's own at the door, sealed, or login's at the portal. */
const signedAs = (way, entry) => ({ session: entry.session, expires: entry.expires, person: entry.person?.id,
  ...(way === 'door' ? { sealedAt: MACHINES_DOOR_PATH, env: process.env } : {}) });
/* A line that ended on this computer's own sign-in refused: forgotten, so the next run at a terminal asks it again. */
const forgetEnded = (result) => { if (result?.lineEnded) forgetLineSignin(host); return result; };

/* The copies of this program the launcher came to start after an update, each looked at once: where the system would
 * start it in this run's place (connect-stay.js moveStarts) the line goes to it at a quiet moment, else that is said in
 * the log once. */
const copiesSeen = new Set();
async function newCopyStarts() {
  const moved = movedTo({ env: process.env, cli: LAUNCHER, uid: process.getuid?.() });
  if (!moved || copiesSeen.has(moved.text)) return false;
  copiesSeen.add(moved.text);
  if (await moveStarts(stayOf(), moved)) return true;
  say(LINE_SAYS.moveRefused);
  return false;
}
/* The system asked to end this run and start the new copy in its place: → whether it took it. */
async function movedToNewCopy() {
  say(LINE_SAYS.moving);
  moving = true;
  if (await stayRestart(stayOf())) return true;
  moving = false;
  say(LINE_SAYS.moveRefused);
  return false;
}

/* The run the system starts (connect-window.js backgroundRun); an error nothing caught is written to its log before it
 * ends (backgroundFault). It asks no sign-in: one it lacks is said in its log, and it ends. */
async function background() {
  const way = await road();
  if (!way) process.exit(0);
  const entry = way === 'door' ? lineSigninAt(host) : sessionFor(readCredentials(), host);
  if (!entry) { say(way === 'door' ? SIGNIN_SAYS.atTerminal(hostName(host)) : notSignedIn(host)); process.exit(0); }
  const dialog = dialogAsker({ system: process.platform, env: process.env });
  const result = forgetEnded(await backgroundRun({ host, say, signal: ac.signal, pause, moved: movedToNewCopy, hold: (door) => holdLine({ ...line, ...signedAs(way, entry),
    door, asker: { ...dialog, run: dialog.command }, background: true, yieldsWhen: newCopyStarts }) }));
  if (result.yielded) process.exit(0);
  const e = backgroundEnd(result);
  say(e.why ?? LINE_SAYS.disconnected);
  process.exit(e.exit);
}
if (sub === 'background') {
  const fault = backgroundFault(say);
  process.on('uncaughtException', fault);
  await background().catch(fault);
}

/* The run the Atelier app starts (connect-app.js): this computer's own sign-in asked through the app where none is
 * kept, her word on Connect asked once, which gives her agent this computer as her (her home folder, commands at Run as
 * me, with no wall), then the line held as the background holds it, its dialogs the system's own. Pause switches
 * commands off and Resume on again, each her press in the app; the app's end, or its word, ends the line. */
async function app() {
  const ended_ = (why) => { wire.emit({ state: 'ended', ...(why ? { why } : {}) }); process.exit(0); };
  wire.on('end', () => ac.abort());
  wire.closed.then(() => ac.abort());
  ac.signal.addEventListener('abort', () => setTimeout(() => ended_(), MACHINE_OFF_WAIT_MS).unref(), { once: true });
  const way = await road();
  if (!way) ended_();
  if (way !== 'door') ended_(APP_SAYS.noDoor(hostName(host)));
  let entry = lineSigninAt(host);
  if (!entry) {
    const own = await machineKey({ host, env: process.env, system: process.platform });
    if (own.why) ended_(own.why);
    const r = await askLineSignin({ host, name: line.name, key: own.key, signal: ac.signal, open: (link) => openBrowser(link),
      say: () => {}, asked: (a) => wire.emit({ state: 'signin', ...a }) });
    if (r.why) ended_(r.why);
    keptCompared(host, r.kernelKey, new Date().toISOString());
    entry = r.entry;
  }
  const person = entry.person?.id;
  wire.emit({ state: 'approved', person: nameOf(entry.person?.name ?? '') });
  const token = () => readState()[host]?.running?.token ?? null;
  const run = RUN_SYSTEMS.includes(process.platform) ? runGiving({ host, person, name: line.name, wall: await wallHere(), token,
    did: (what) => logLine(host, what, null, new Date().toISOString()) }) : null;
  const giving = givingAt({ host, person, ctx: here, run, token });
  const whole = givenFolder(home, here);
  const gives = () => !!run && run.on() && run.level() === 'unwalled' && !whole.refused && giving.folders().some((a) => a.folder === whole.folder && a.kind === 'always');
  const give = () => (whole.refused || giving.folders().some((a) => a.folder === whole.folder && a.kind === 'always') || giving.give(whole.folder))
    && (run.on() || run.switchOn()) && run.setLevel('unwalled');
  const holds = () => wire.emit({ state: 'holds', paused: !gives(), name: line.name });
  if (!gives()) {
    wire.emit({ state: 'asks', name: line.name });
    if (await Promise.race([wire.heard('connect'), wire.closed]) !== true) ended_(APP_SAYS.declined);
    if (!run || !give()) ended_(APP_SAYS.otherPerson);
  }
  const held = await runningHere();
  if (held) {
    if (!isOwn(readState()[host], person)) ended_(APP_SAYS.otherPerson);
    wire.emit({ state: 'held' });
    if (await Promise.race([wire.heard('takeOver'), wire.closed]) !== true) ended_(APP_SAYS.notTaken);
    if (held.background) await stayDown(); else if (!(await ended(held))) ended_(APP_SAYS.notEnded);
  }
  wire.on('pause', () => { run.off(); holds(); });
  wire.on('resume', () => { give(); holds(); });
  wire.on('lately', () => wire.emit({ state: 'did', lines: lately(host, APP_LATELY_MOST) }));
  holds();
  const dialog = dialogAsker({ system: process.platform, env: process.env });
  const result = forgetEnded(await backgroundRun({ host, say, signal: ac.signal, pause, moved: async () => false, hold: (door) => holdLine({ ...line, ...signedAs('door', entry),
    door, asker: { ...dialog, run: dialog.command }, background: true }) }));
  ended_(backgroundEnd(result).why);
}
if (sub === 'app') await app().catch((e) => { wire.emit({ state: 'ended', why: e.message }); process.exit(1); });

/* This computer's own sign-in for the door: the one kept, else asked now with its own key, made the first time, its code
 * and both keys' fingerprints said and the Activate page opened in the browser, for her to approve there, the system's
 * key she compared kept as the one the line must be served (keptCompared); from then on this host is
 * taken at its door alone, until atelier connect logout. */
async function lineEntry() {
  const kept = lineSigninAt(host);
  if (kept) return kept;
  const own = await machineKey({ host, env: process.env, system: process.platform });
  if (own.why) fail(own.why, 1);
  const r = await askLineSignin({ host, name: line.name, key: own.key, signal: ac.signal, open: (link) => openBrowser(link),
    say: (text) => console.log(`\n  ${text.split('\n').join('\n  ')}\n`) });
  if (r.why) fail(r.why, 1);
  keptCompared(host, r.kernelKey, new Date().toISOString());
  console.log(`  ${SIGNIN_SAYS.approved(r.entry.person?.name)}\n`);
  return r.entry;
}

const way = await road();
if (!way) process.exit(0);
const entry = way === 'door' ? await lineEntry() : sessionAt(host, fail), person = entry.person?.id;
let held = await runningHere();
/* A background still holding the older road while this host has a door is ended here, and started again below, so it
 * takes the sealed line on this computer's own sign-in. */
if (way === 'door' && held?.background && !held.sealed && isOwn(readState()[host], person)) {
  if (!(await ended(held))) fail(LINE_SAYS.stayNotEnded, 1);
  held = null;
}

/* A background still running the copy before an update moved to this copy where the system can do it (connect-window.js
 * movedToThisCopy), once per copy. */
if (held?.background && held.program !== LAUNCHER && isOwn(readState()[host], person) && STAY_SYSTEMS.includes(process.platform)) {
  held = await movedToThisCopy({ host, held, program: LAUNCHER, say: (text) => console.log(`\n  ${text}`),
    stay: { state: () => stayState(stayOf()), restart: () => stayRestart(stayOf()) } });
}

/* atelier connect again: the system's key compared first, which changes nothing. Where it is the key kept, or where the
 * host does not answer while a run holds the line, it goes on as atelier connect does; where it is another, this window
 * takes the line to ask her, a background holding it ended first and started again should she not take the key. */
let again = sub === 'again', endedForKey = false;
if (again) {
  const k = await keyAgainIs(host, entry.session);
  if (k === 'same' || (k === null && held)) {
    console.log(`\n  ${k === 'same' ? LINE_SAYS.keySame(hostName(host)) : LINE_SAYS.keyNotCompared}\n`);
    again = false;
  } else if (held && !held.background) fail(LINE_SAYS.keyOtherWindow, 1);
  else if (held && isOwn(readState()[host], person)) {
    if (!(await ended(held))) fail(LINE_SAYS.stayNotEnded, 1);
    held = null;
    endedForKey = true;
  }
}

/* Staying connected as the setup asks it and the window's run reads it, where this computer can: whether it is on,
 * whether what is set up would start as it is, how it is switched, and its background started now. */
async function stayHere() {
  if (!STAY_SYSTEMS.includes(process.platform)) return null;
  const now = await stayState(stayOf());
  if (now.why) return null;
  const well = (said) => ![STAY_SAYS.gone, STAY_SAYS.other].includes(said);
  const stay = { on: now.on, well: well(now.said), async set(want) {
    const r = await (want ? stayUp() : stayDown());
    if (!r.why) Object.assign(stay, { on: want, well: true });
    return r;
  }, start: () => stayStart(stayOf()) };
  return stay;
}

if (held && !held.background && (!ui || !isOwn(readState()[host], person))) fail(LINE_SAYS.runsAlready(host), 1);
if (held) {
  if (!isOwn(readState()[host], person)) { console.log(`\n  ${LINE_SAYS.otherPerson}\n`); process.exit(0); }
  if (!ui) { console.log(`\n  ${LINE_SAYS.backgroundRuns}\n`); process.exit(0); }
}

/* Her chats as this terminal switches them while another run holds the line: on the sealed line, kept here as her own
 * word, which that line, watching the file, says up to her computer; on the older road opened by her press, which that
 * line obeys; closed on the file either way, as atelier connect chats off closes them. */
function chatsHere() {
  const onFile = chatsOnFile({ host, person });
  return way === 'door' ? onFile
    : { ...onFile, open: () => opDone(host, entry.session, { verb: 'machine-chats', machine: machineAt(host), on: true }, { machine: line.name, signal: ac.signal }) };
}

/* The setup at a terminal while another run holds the line: the background, or atelier connect in another window. */
async function heldSetup() {
  const chats = CHATS_SYSTEMS.includes(process.platform) ? chatsHere() : null;
  const run = way === 'door' && RUN_SYSTEMS.includes(process.platform) ? runGiving({ host, person, name: line.name, wall: await wallHere(),
    token: () => readState()[host]?.running?.token ?? null, did: (what) => logLine(host, what, null, new Date().toISOString()) }) : null;
  const token = () => readState()[host]?.running?.token ?? null;
  const tasks = way === 'door' && CHATS_SYSTEMS.includes(process.platform)
    ? tasksGiving({ host, person, name: line.name, token, did: (what) => logLine(host, what, null, new Date().toISOString()) }) : null;
  return setupAt(ui, { cwd: process.cwd(), stay, system: process.platform, name: line.name, pick: folderPicker({ system: process.platform, env: process.env }) })(givingAt({ host, person, ctx: here, chats, run, door: way === 'door' && CHATS_SYSTEMS.includes(process.platform),
    tasks, token }), ac.signal);
}

const stay = ui ? await stayHere() : null;
if (held && !held.background) {
  console.log(`\n  ${LINE_SAYS.connectedElsewhere}`);
  await heldSetup();
  process.exit(0);
}
const result = forgetEnded(await windowRun({ host, held, stay, heldSetup, say, signal: ac.signal, holdFirst: again, hold: ({ setup, handsOver, yieldsWhen }) => holdLine({
  ...line, ...signedAs(way, entry), handsOver, yieldsWhen,
  confirmKey: again ? keyConfirmedAt(process.stdin, process.stdout) : undefined,
  ...(ui ? { ...(setup ? { give: setupAt(ui, { cwd: process.cwd(), stay, system: process.platform, name: line.name, pick: folderPicker({ system: process.platform, env: process.env }) }) } : {}),
    asker: { ...terminalAsker(ui, { dialog: dialogAsker({ system: process.platform, env: process.env }), sealed: way === 'door' }), computer: computerTypedAt(ui) } } : {}),
}) }));
if (result.why && endedForKey && stay?.on) await stay.start();
if (result.held && ui) {
  console.log(`\n  ${LINE_SAYS.connectedElsewhere}`);
  await heldSetup();
  process.exit(0);
}
if (result.why) fail(result.why, result.code);
if (result.said) say(result.said);
process.exit(0);
