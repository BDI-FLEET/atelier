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
 *   atelier connect run off [--host <url>]          commands here switched off at once: a command running ended, a
 *                                                   request dropped; they are switched on only at a terminal as
 *                                                   atelier connect starts, by typing this computer's name
 *   atelier connect verbs on|off [--host <url>]     the atelier command here goes through this computer's line to your own
 *                                                   computer, as you, or no longer; on only at a terminal
 *   atelier connect tunnel on|off [--host <url>]    ssh between this computer and your own may go through a private network the two
 *                                                   share (connect-tunnel.js), or no longer; on only at a terminal
 *   atelier connect stay on|off|status [--host <url>]  this computer connected without a window, each time you log in
 *   atelier connect background [--host <url>]       the run the system starts for that, its lines in its own log
 *   atelier connect key [again] [--host <url>]      this computer's own key for the host and the system's key it took, by their
 *                                                   fingerprints; again: a new one,
 *                                                   made only once a person at a terminal here typed the host's name, after
 *                                                   which her computer asks her to approve this computer again
 *   atelier connect logout [--host <url>]           this computer's own sign-in signed out and its line closed; atelier
 *                                                   login's is untouched
 *
 * Where the Atelier app keeps this computer's secrets for the host (connect-kept.js), status, key, off, forget, run off,
 * tunnel and logout ask the run the app started (askRun), and every other one says that the app does it.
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
 * changed. The line, its checks and what is kept are connect-line.js, connect-folders.js, connect-state.js and
 * connect-stay.js; this computer's own key is connect-key.js.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { failer, hostOf, sessionAt, machineName, inSandbox } from './ops.js';
import { lineSigninAt, askLineSignin, lineSignOut, linePerson, SIGNIN_FILE, SIGNIN_SAYS } from './connect-signin.js';
import { MACHINES_DOOR_PATH, doorPathOf, kernelKeyFingerprint } from './machine-line.js';
import { lineAskSigned } from './machine-asks.js';
import { openBrowser } from './login-screen.js';
import { NO_LOGIN_IN_SANDBOX, localTime, credentialsDir, readCredentials, sessionFor, notSignedIn } from './session.js';
import { readArgs, helpOf, HOST } from './args.js';
import { holdLine, givingAt, keyConfirmedAt, keyAgainIs, computerTypedAt, roadAt, hostName, keptCompared, LINE_SAYS } from './connect-line.js';
import { keptKey, keyAgain, keyAgainAt, machineKey, KEY_SAYS } from './connect-key.js';
import { setupAt, terminalAsker } from './connect-terminal.js';
import { stayOn, stayOff, stayState, stayStart, stayRestart, movedTo, moveStarts, stableNode, backgroundSay, backgroundLog, backgroundEnd, backgroundFault, STAY_SYSTEMS, STAY_SAYS } from './connect-stay.js';
import { dialogAsker, folderPicker } from './connect-dialog.js';
import { terminalUi, outsideLine } from './terminal-select.js';
import { ownForm } from './connect-folders.js';
import { homeOf } from './connect-home.js';
import { atTerminal } from './value-in.js';
import { askRun, readState, changeEntry, changeAs, isOwn, allowedNow, allowedOut, lately, logLine, liveAt, runAt, runSwitchedOff, byApp, appPlace, pairedHosts, unpaired, tunnelAt, tunnelSwitched, verbsAt, verbsSwitched } from './connect-state.js';
import { runGiving, RUN_SYSTEMS, RUN_OFF_SAYS } from './connect-run.js';
import { backgroundRun, windowRun, movedToThisCopy } from './connect-window.js';
import { appWire, connectPressed, connectWord, ownRun, signinPressed, APP_SAYS, APP_LATELY_MOST } from './connect-app.js';
import { programUpdates, olderThan } from './connect-program.js';
import { storeOn, STORE_SAYS } from './connect-store.js';
import { keptIn, signinKept, KEPT_SAYS } from './connect-kept.js';
import { WORKSPACE_SAYS } from './connect-workspace.js';
import { PROMPTS_HERE, PROMPTS_SWITCH_SAYS } from './connect-prompts.js';
import { VERBS_SAYS } from './connect-verbs.js';
import { TUNNEL_SAYS } from './connect-tunnel.js';
import { fingerprintOf } from './machine-key.js';
import { programVersion } from './login-screen.js';
import { folderPath, notAFolder } from './machine.js';
import { APP_SETTLE_MS, APP_SHELL_VARIABLE, APP_STORE_NAMED_MS, APP_STORE_SINCE, APP_WELCOME_VARIABLE, MACHINE_STATUS_LINES, MACHINE_OFF_WAIT_MS, MACHINE_WATCH_MS, MACHINE_RETRY_FIRST_MS, MACHINE_RETRY_MAX_MS, SAID_LINE_CHARS, SAID_NAME_CHARS, SAID_PATH_CHARS } from './limits.js';

/* The program the system starts to keep this computer connected: this package's own launcher. */
const LAUNCHER = fileURLToPath(new URL('./cli.js', import.meta.url));

const SUBS = ['again', 'status', 'off', 'forget', 'run', 'verbs', 'tunnel', 'stay', 'background', 'app', 'key', 'logout'];
const STAY_WORDS = ['on', 'off', 'status'];
const SWITCH_WORDS = ['on', 'off'];
const KEY_WORDS = ['again'];
const APP_WORDS = ['logout'];
const SPEC = {
  usage: 'atelier connect [again] [--host <url>]\n       atelier connect status | off | logout [--host <url>]\n       atelier connect forget <folder> [--host <url>]\n       atelier connect run off [--host <url>]\n       atelier connect verbs on | off [--host <url>]\n       atelier connect tunnel on | off [--host <url>]\n       atelier connect stay on | off | status [--host <url>]\n       atelier connect key [again] [--host <url>]',
  words: [['<folder>', 'as it is shown, from your home folder: Documents/invoices'],
    ['run off', 'commands here switched off at once; you switch them on only at a terminal with atelier connect, by typing this computer\'s name'],
    ['verbs on | off', 'the atelier command here goes through this computer\'s line to your own computer, as you and with no other sign-in, or no longer; on only at a terminal'],
    ['tunnel on | off', 'ssh between this computer and your own computer may go through a private network the two share, once you connected that network, or no longer; on only at a terminal'],
    ['on | off | status', 'stay: this computer connected without a window each time you log in, no longer, or whether it is'],
    ['again', 'key: a new key for this computer, made once you typed the host\'s name at a terminal; your computer then asks you to approve this computer again'],
    ['logout', 'this computer\'s own sign-in signed out and its line closed; atelier login\'s sign-in is untouched']],
  options: [HOST],
};
const fail = failer('connect');
const argv = process.argv.slice(2);
const sub = SUBS.includes(argv[0]) ? argv.shift() : null;
const { opts, words } = readArgs(argv, { ...SPEC, sub, most: ['forget', 'run', 'verbs', 'tunnel', 'stay', 'key', 'app'].includes(sub) ? 1 : 0 }, fail);
if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
if (sub === 'app' && words.length && !APP_WORDS.includes(words[0])) fail(`app takes logout or nothing\n\n${helpOf(SPEC)}`);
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
const personHere = () => linePerson(host) ?? sessionFor(readCredentials(), host)?.person?.id;
/* Whether the Atelier app keeps what this computer gives at the host, so this process asks the app's run. */
const appKeeps = sub !== 'app' && byApp(host);
const keeps = () => APP_SAYS.keeps(hostName(host), appPlace(host).dir);
/* One ask of the app's run: its answer, or this process's end with why there is none. */
async function askedApp(ask) {
  const said = await askRun(host, ask);
  if (!said) fail(APP_SAYS.toApp(hostName(host)), 1);
  if (said.refused) fail(outsideLine(said.refused, SAID_LINE_CHARS), 1);
  return said;
}

if (sub === 'key') {
  if (words.length && !KEY_WORDS.includes(words[0])) fail(`key takes again or nothing\n\n${helpOf(SPEC)}`);
  if (appKeeps) {
    if (words[0] === 'again') fail(keeps(), 1);
    let own = null;
    try { own = fingerprintOf(fs.readFileSync(appPlace(host).pub, 'utf8')); } catch {}
    const kernel = (await askRun(host, { ask: 'given' }))?.kernelKey;
    console.log(`\n  ${own ? KEY_SAYS.kept(hostName(host), own) : KEY_SAYS.none(hostName(host))}${typeof kernel === 'string' ? `\n  ${LINE_SAYS.kernelKey(outsideLine(kernel, SAID_LINE_CHARS))}` : ''}\n`);
    process.exit(0);
  }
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
  if (appKeeps) await askRun(host, { ask: 'off' });
  else changeEntry(host, (e) => { if (e.running?.token === r.token) e.running.off = r.token; e.offAt = new Date().toISOString(); });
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

/* A folder allowed is allowed no more, and her commands are switched off, each a line of the log: → whether it was. */
function forgotten(folder) {
  const gone = changeAs(host, personHere(), { gives: false }, (e) => allowedOut(e, (a) => a.folder === folder, here).length > 0);
  if (gone) logLine(host, 'removed', folder, new Date().toISOString());
  return gone;
}
function runOff(person) {
  const at = new Date().toISOString(), was = changeAs(host, person, { gives: false }, (e) => runSwitchedOff(e, person, at));
  if (was) logLine(host, 'run-off', null, at);
  return was;
}

if (sub === 'forget') {
  if (words.length !== 1) fail(`forget takes the folder\n\n${helpOf(SPEC)}`);
  const typed = folderPath(words[0]);
  if (typed === null) fail(notAFolder(words[0]));
  const folder = ownForm(typed, here);
  const gone = appKeeps ? (await askedApp({ ask: 'forget', folder })).was : forgotten(folder);
  console.log(`\n  ${gone ? LINE_SAYS.removed(folder) : `${typed} was not allowed.`}\n`);
  process.exit(0);
}

if (sub === 'run') {
  if (words[0] !== 'off') fail(`run takes off: commands are switched on only at a terminal with atelier connect, by typing this computer's name\n\n${helpOf(SPEC)}`);
  const was = appKeeps ? (await askedApp({ ask: 'run off' })).was : runOff(personHere());
  console.log(`\n  ${was ? RUN_OFF_SAYS.off : RUN_OFF_SAYS.notOn}\n`);
  process.exit(0);
}

/* A switch of hers at this computer's line, the atelier command's or the private network's, on or off for `person`, a line of the log: → whether it is as asked. */
const switchTo = (name, isOn, switched) => (person, on) => {
  const at = new Date().toISOString(), was = isOn(host, person), done = switched(host, person, on, at);
  if (done && was !== on) logLine(host, `${name}-${on ? 'on' : 'off'}`, null, at);
  return done;
};
const verbsTo = switchTo('verbs', verbsAt, verbsSwitched), tunnelTo = switchTo('tunnel', tunnelAt, tunnelSwitched);

if (sub === 'verbs') {
  if (!SWITCH_WORDS.includes(words[0])) fail(`verbs takes on or off\n\n${helpOf(SPEC)}`);
  if (appKeeps) fail(VERBS_SAYS.byApp, 1);
  const on = words[0] === 'on', person = on ? linePerson(host) : readState()[host]?.person, was = verbsAt(host, person);
  if (on && !atTerminal(process.stdin, process.stdout)) fail(VERBS_SAYS.atTerminal, 1);
  if (on && (!person || !pairedHosts().includes(host))) fail(VERBS_SAYS.notPaired(hostName(host)), 1);
  if (!verbsTo(person, on)) fail(LINE_SAYS.otherPerson, 1);
  console.log(`\n  ${on ? VERBS_SAYS.on : was ? VERBS_SAYS.turnedOff : VERBS_SAYS.wasOff}\n`);
  process.exit(0);
}

if (sub === 'tunnel') {
  if (!SWITCH_WORDS.includes(words[0])) fail(`tunnel takes on or off\n\n${helpOf(SPEC)}`);
  const on = words[0] === 'on';
  if (on && !atTerminal(process.stdin, process.stdout)) fail(TUNNEL_SAYS.atTerminal, 1);
  let was;
  if (appKeeps) ({ was } = await askedApp({ ask: 'tunnel', on }));
  else {
    const person = on ? linePerson(host) : readState()[host]?.person;
    was = tunnelAt(host, person);
    if (on && (!person || !pairedHosts().includes(host))) fail(VERBS_SAYS.notPaired(hostName(host)), 1);
    if (!tunnelTo(person, on)) fail(LINE_SAYS.otherPerson, 1);
  }
  console.log(`\n  ${on ? TUNNEL_SAYS.on : was ? TUNNEL_SAYS.turnedOff : TUNNEL_SAYS.wasOff}\n`);
  process.exit(0);
}

if (sub === 'stay') {
  if (!STAY_WORDS.includes(words[0])) fail(`stay takes on, off or status\n\n${helpOf(SPEC)}`);
  if (words[0] === 'on' && appKeeps) fail(keeps(), 1);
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
  const run = appKeeps ? await askRun(host, { ask: 'given' }) ?? {} : runAt(host, e.person);
  if (RUN_SYSTEMS.includes(process.platform)) lines.push(run.on ? 'Commands: on. atelier connect run off switches them off.' : 'Commands: off. You give them by Connect in the Atelier app, or at a terminal with atelier connect.');
  if (appKeeps) lines.push(PROMPTS_HERE.status(run.prompts === true, run.promptsWord));
  if (pairedHosts().includes(host)) lines.push(VERBS_SAYS.status(appKeeps ? run.verbs === true : verbsAt(host, e.person), appKeeps), TUNNEL_SAYS.status(appKeeps ? run.tunnel === true : tunnelAt(host, e.person), r?.tunnel));
  const stays = await stayState(stayOf());
  lines.push(stays.said ?? stays.why);
  const done = lately(host, MACHINE_STATUS_LINES);
  if (done.length) lines.push('Lately:', ...done.map((d) => `  ${localTime(d.at)} · ${pathOf(d.did)}${d.folder === undefined ? '' : ` · ${pathOf(d.folder)}`}`));
  console.log(`\n  ${lines.join('\n  ')}\n`);
  process.exit(0);
}

if (sub === 'logout') {
  if (appKeeps) {
    const r = await runningHere(), { said } = await askedApp({ ask: 'logout' });
    if (r && !(await ended(r))) fail('the running atelier connect did not end: quit the Atelier app', 1);
    console.log(`\n  ${outsideLine(said, SAID_LINE_CHARS)}\n`);
    process.exit(0);
  }
  const r = lineSigninAt(host) ? await runningHere() : null;
  if (r && !(await ended(r))) fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
  const out = await lineSignOut({ host });
  unpaired(host);
  console.log(`\n  ${out.said}\n`);
  process.exit(0);
}

if (sub === 'off') {
  const r = await runningHere();
  if (!r) { console.log('\n  atelier connect is not running here.\n'); process.exit(0); }
  if (await ended(r)) { console.log(`\n  ${LINE_SAYS.disconnected}\n`); process.exit(0); }
  fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
}

if (appKeeps) {
  if (sub === 'background') { say(keeps()); process.exit(0); }
  fail(keeps(), 1);
}

/* Set once the background let its line go to a new copy and asked the system to start it: the system's end of this run
 * is then its answer, and this run ends at once, nothing left in hand. */
let moving = false;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { if (moving) process.exit(0); ac.abort(); });
const line = { host, name: machineName().replace(/\.local$/, ''), system: process.platform, home, say, signal: ac.signal,
  run: { env: process.env }, program: LAUNCHER };

/* Which road this run takes: the door's where this computer holds its own sign-in, never another; else as the host's
 * door answers (roadAt), asked again after each wait while nothing answers, said once. → 'door', 'portal', or null once
 * this run was ended. */
async function road(signins = SIGNIN_FILE) {
  if (signins.at(host) || readState()[host]?.sealed === true) return 'door';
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
/* A line that ended on this computer's own sign-in refused: forgotten, so the next run at a terminal asks it again, and what
 * she switched on for the atelier command and the private network with it. */
const forgetEnded = async (result, signins = SIGNIN_FILE) => { if (result?.lineEnded) { await signins.forget(host); changeEntry(host, (e) => { delete e.verbs; delete e.tunnel; }); } return result; };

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
  const result = await forgetEnded(await backgroundRun({ host, say, signal: ac.signal, pause, moved: movedToNewCopy, hold: (door) => holdLine({ ...line, ...signedAs(way, entry),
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

/* The app's store: { store }, {} where the app has none, or { why } where nothing may run. An app older than the store is
 * never asked. An app new enough to have one that does not answer, and, where the store was used for this host before, any
 * app that has none, ends the run with nothing changed: it never goes back to files by itself. */
async function appStore() {
  const shell = process.env[APP_SHELL_VARIABLE], older = !!shell && olderThan(shell, APP_STORE_SINCE);
  const s = older ? { none: true } : await storeOn(wire, shell ? { askMs: APP_STORE_NAMED_MS } : {});
  if (s.fault) return { why: KEPT_SAYS.notRead(s.fault) };
  if (s.silent && (shell || byApp(host))) return { why: KEPT_SAYS.notRead(STORE_SAYS.noAnswer) };
  if (!s.store && byApp(host)) return { why: KEPT_SAYS.otherApp(hostName(host), appPlace(host).dir) };
  return s.store ? { store: s.store } : {};
}
/* This run's hold of that store, as connect-kept.js keptIn gives it: { kept, pressed }, or { files: true, pressed } where the
 * app has one and this run goes on with files; {} or { why } as appStore says it. */
async function heldByApp(ended_) {
  const { store, why } = await appStore();
  if (!store) return why ? { why } : {};
  return keptIn({ store, host, system: process.platform, say: tellKept, asks: () => connectPressed({ wire, name: line.name, files: true }), before: async () => {
    const held = await liveAt(host, 'running');
    if (held) await takenOver(held, lineSigninAt(host)?.person?.id, ended_);
  } });
}
/* What became of files of this computer's secrets, said here and in the app's What your agent did. */
const tellKept = (text) => { say(text); wire.emit({ state: 'kept', said: text }); };
/* The line another atelier connect holds here taken from it on her word, or this run's end. */
async function takenOver(held, person, ended_) {
  if (!isOwn(readState()[host], person)) ended_(APP_SAYS.otherPerson);
  wire.emit({ state: 'held' });
  if (await Promise.race([wire.heard('takeOver'), wire.closed]) !== true) ended_(APP_SAYS.notTaken);
  if (held.background) await stayDown(); else if (!(await ended(held))) ended_(APP_SAYS.notEnded);
}
/* Her commands here as `person`'s, the token of the run that holds the line `token()`; null on a system where none run. */
const commandsOf = (person, token) => (RUN_SYSTEMS.includes(process.platform) ? runGiving({ host, person, name: line.name, token,
  did: (what) => logLine(host, what, null, new Date().toISOString()) }) : null);
/* This computer signed out at the host with the sign-in in `signins` (lineSignOut) and
 * paired with the host no longer: where that fails, which is said, it is signed out all the same. */
async function signedOutHere(signins) {
  const out = await lineSignOut({ host, kept: signins });
  try { unpaired(host); } catch (e) { say(e.message); }
  return out;
}
/* What became of a sign-out, for the app. */
const tellSignedOut = (signingOut) => signingOut.then(({ told }) => ({ told }), (e) => ({ why: e.message })).then((o) => wire.emit({ state: 'signedOut', ...o }));
/* `atelier connect app logout`, the program the app carries started once the run she disconnected is over: that run may be of
 * a program that knows no word of a sign-out. It asks her nothing and holds no line, and ends at once where it is told to. */
async function appLogout() {
  ac.signal.addEventListener('abort', () => process.exit(0), { once: true });
  const { store, why } = await appStore();
  await tellSignedOut(why ? Promise.reject(new Error(why)) : (async () => signedOutHere(store ? await signinKept(store, host, say) : SIGNIN_FILE))());
  process.exit(0);
}
/* The run the Atelier app starts (connect-app.js): this computer's own sign-in asked through the app where none is
 * kept, once she pressed on to it in an app that welcomes her, her word on Connect asked once, which gives her agent this whole computer as her (commands at Run as me, with
 * no wall, in any folder, none asked), then the line held as the background holds it, its dialogs the system's own. Pause switches
 * commands off and Resume on again, each her press in the app; the app's end, or its word, ends the line. While she gives the whole of it a
 * program here may prompt her agent as her (connect-prompts.js), unless its word `prompts` said no. Its word
 * `verbs` says whether the atelier command goes through this line (connect-verbs.js): kept as the run was last told it, off
 * for an app that says nothing of it, and left by a Pause as it is, since it gives her agent nothing. Where the app has
 * a store for this computer's secrets, the run keeps them there (connect-kept.js), else in files. */
async function app() {
  const ended_ = (why) => { wire.emit({ state: 'ended', ...(why ? { why } : {}) }); process.exit(0); };
  let run = null, terminal = false, verbsTold = () => {}, inHand = null, sleeps = null;
  wire.on('busy', async () => { const now = (await inHand?.()) === true; wire.emit({ state: 'busy', now }); });
  wire.on('verbs', (on) => { if (typeof on === 'boolean') { terminal = on; verbsTold(); } });
  for (const word of ['willSleep', 'didWake']) wire.on(word, (is) => { if (is === true) sleeps?.[word](); });
  wire.on('end', () => ac.abort());
  wire.closed.then(() => ac.abort());
  ac.signal.addEventListener('abort', () => setTimeout(() => ended_(), MACHINE_OFF_WAIT_MS).unref(), { once: true });
  const { kept, files, why, pressed } = await heldByApp(ended_), signins = kept ?? SIGNIN_FILE;
  if (why) ended_(why);
  let entry = signins.at(host);
  if (!entry && process.env[APP_WELCOME_VARIABLE] && !await signinPressed({ wire })) ended_();
  const way = await road(signins);
  if (!way) ended_();
  if (way !== 'door') ended_(APP_SAYS.noDoor(hostName(host)));
  if (!entry) {
    const own = kept ? await kept.make() : await machineKey({ host, env: process.env, system: process.platform });
    if (own.why) ended_(own.why);
    const r = await askLineSignin({ host, name: line.name, key: own.key, kept: signins, signal: ac.signal, open: (link) => openBrowser(link),
      say: () => {}, asked: (a) => wire.emit({ state: 'signin', ...a }) });
    if (r.why) ended_(r.why);
    keptCompared(host, r.kernelKey);
    entry = r.entry;
  }
  const person = entry.person?.id;
  wire.emit({ state: 'approved', person: nameOf(entry.person?.name ?? '') });
  const token = () => readState()[host]?.running?.token ?? null;
  run = commandsOf(person, token);
  const gives = () => !!run && run.whole() === true;
  const give = () => (run.on() || run.switchOn()) === true && run.setLevel('whole') === true;
  /* The door this run holds the line by, once it has one: the record its claim writes carries that door's token. */
  let ownToken = null, joined = false, settled = false;
  const ours = () => ownRun(readState()[host]?.running, ownToken);
  const holds = () => wire.emit({ state: 'holds', paused: !gives(), name: line.name, agent: nameOf(ours()?.agent ?? ''), joined: joined && settled, ...(kept ? { prompts: run.prompts() } : {}) });
  if (!run) ended_(APP_SAYS.otherPerson);
  const word = await connectWord({ wire, name: line.name, gives, give, pressed });
  if (word !== true) ended_(word === false ? APP_SAYS.declined : APP_SAYS.otherPerson);
  run.keepEarlierPrompts();
  const held = await runningHere();
  if (held) await takenOver(held, person, ended_);
  /* The line's own look at the kept file, while a line holds: Pause ends what holds to her commands at once, and Pause
   * and Resume each reach her computer at once in a new hello (connect-line.js sayAgain). */
  let look = null;
  verbsTold = () => { verbsTo(person, terminal); look?.(); };
  verbsTold();
  wire.on('pause', () => { run.off(); look?.(); holds(); });
  wire.on('resume', () => { give(); look?.(); holds(); });
  wire.on('prompts', (on) => {
    if (typeof on !== 'boolean') return;
    if (!run.switchPrompts(on)) wire.emit({ state: 'prompts', refused: kept ? PROMPTS_SWITCH_SAYS.paused : PROMPTS_SWITCH_SAYS.keyInFile });
    look?.();
    holds();
  });
  wire.on('lately', () => wire.emit({ state: 'did', lines: lately(host, APP_LATELY_MOST) }));
  const signOut = () => signedOutHere(signins);
  wire.on('logout', async () => { await tellSignedOut(signOut()); ac.abort(); });
  /* Her computer's word of the app's program on each sealed joining (connect-program.js): once a version is placed, the
   * line goes to it at a quiet moment (holdLine's quiet: no ask, command, session or stream open) while her computer is
   * joined and she has not paused, and the app starts it. */
  const updates = programUpdates({ home, host, own: programVersion(), shell: process.env[APP_SHELL_VARIABLE] ?? null, digests: !!kept || files === true, emit: (o) => wire.emit({ state: 'update', ...o }) });
  const swapNow = async () => updates.ready() !== null && gives() && ours()?.joined === true;
  /* Whom the files she pressed Connect on joined this computer to is said once, since another program may have written them. */
  let byFiles = pressed;
  /* The app is told that this run joined only once it is known to go on as the program it is, or past APP_SETTLE_MS: one that
   * goes to the program her computer names would else be shown connected, gone, and connected again. */
  const settle = () => { if (!settled) { settled = true; holds(); } };
  const joinedSealed = (joined) => {
    wire.emit({ state: 'joined' });
    if (!settled) setTimeout(settle, APP_SETTLE_MS).unref();
    if (byFiles) tellKept(KEPT_SAYS.joined(nameOf(entry.person?.name ?? '') || '?', nameOf(joined.agent ?? '') || '?'));
    byFiles = false;
    void updates.told(joined.program).then(() => { if (updates.ready() === null) settle(); });
  };
  /* What another process of this program asks this run at its door (askRun), since the store is this run's alone. */
  const asked = async ({ ask, folder, on: wants, method, path, bodySha256 }) => {
    const off = () => { changeEntry(host, (e) => { if (e.running?.token === ownToken) e.running.off = ownToken; e.offAt = new Date().toISOString(); }); };
    if (ask === 'given') { const { on, level, whole, prompts, promptsWord } = runAt(host, person); return { on, level, whole, prompts, promptsWord, verbs: verbsAt(host, person), tunnel: tunnelAt(host, person), kernelKey: kernelKeyFingerprint(readState()[host]?.key) }; }
    if (ask === 'off') { off(); return { ok: true }; }
    if (ask === 'forget' && typeof folder === 'string') return { was: forgotten(folder) };
    if (ask === 'run off') { const was = runOff(person); look?.(); holds(); return { was }; }
    if (ask === 'tunnel' && typeof wants === 'boolean') { const was = tunnelAt(host, person); if (!tunnelTo(person, wants)) return { refused: LINE_SAYS.otherPerson }; look?.(); return { was }; }
    if (ask === 'logout') return { said: (await signOut()).said };
    if (ask === 'sign' && [method, path, bodySha256].every((v) => typeof v === 'string')) {
      const held = signins.at(host)?.session, own = kept?.own();
      if (!verbsAt(host, person)) return { refused: VERBS_SAYS.off };
      return held && own ? { session: held, signed: lineAskSigned(held, { method, path, bodySha256 }, own.sign) } : { refused: SIGNIN_SAYS.none(hostName(host)) };
    }
    return { refused: WORKSPACE_SAYS.notAnAsk };
  };
  holds();
  const dialog = dialogAsker({ system: process.platform, env: process.env });
  /* Each line the run says, the line's own among them, tells the app again what this computer gives and her agent's name once it joined. */
  const sayHolds = (text) => { say(text); holds(); };
  const result = await forgetEnded(await backgroundRun({ host, say: sayHolds, signal: ac.signal, pause, moved: async () => updates.ready() !== null, hold: (door) => { ownToken = door.token; return holdLine({ ...line, say: sayHolds, ...signedAs('door', entry),
    door, asker: { ...dialog, run: dialog.command }, background: true, looks: (l) => { look = l; }, inHand: (busy) => { inHand = busy; }, sleeps: (words) => { sleeps = words; }, joinedSealed, standing: (now) => { joined = now; holds(); }, yieldsWhen: swapNow, ...(kept ? { kept, asked } : {}) }); } }), signins);
  if (result.yielded) { wire.emit({ state: 'swap', version: updates.ready() }); process.exit(0); }
  ended_(backgroundEnd(result).why);
}
if (sub === 'app') await (words[0] === 'logout' ? appLogout() : app()).catch((e) => { wire.emit({ state: 'ended', why: e.message }); process.exit(1); });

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
  keptCompared(host, r.kernelKey);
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

/* The setup at a terminal while another run holds the line: the background, or atelier connect in another window. */
async function heldSetup() {
  const run = way === 'door' && RUN_SYSTEMS.includes(process.platform) ? runGiving({ host, person, name: line.name,
    token: () => readState()[host]?.running?.token ?? null, did: (what) => logLine(host, what, null, new Date().toISOString()) }) : null;
  return setupAt(ui, { cwd: process.cwd(), stay, system: process.platform, name: line.name, pick: folderPicker({ system: process.platform, env: process.env }) })(givingAt({ host, person, ctx: here, run }), ac.signal);
}

const stay = ui ? await stayHere() : null;
if (held && !held.background) {
  console.log(`\n  ${LINE_SAYS.connectedElsewhere}`);
  await heldSetup();
  process.exit(0);
}
const result = await forgetEnded(await windowRun({ host, held, stay, heldSetup, say, signal: ac.signal, holdFirst: again, hold: ({ setup, handsOver, yieldsWhen }) => holdLine({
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
