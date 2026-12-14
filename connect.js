#!/usr/bin/env node
/* atelier connect — this machine, connected to the computer of your own 1:1, as you, signed in.
 *
 *   atelier connect [--host <url>]                  hold the quiet line here until Ctrl-C or atelier connect off
 *   atelier connect again [--host <url>]            the same, after asking the host for its key: one other than the key
 *                                                   kept is taken only once a person at a terminal here typed the host's
 *                                                   name, and then every folder allowed here is allowed no more; with no
 *                                                   terminal it takes nothing
 *   atelier connect status [--host <url>]           connected or not, what is allowed, whether it stays connected, the
 *                                                   last things done
 *   atelier connect off [--host <url>]              end the line a running atelier connect holds
 *   atelier connect forget <folder> [--host <url>]  a folder allowed is allowed no more
 *   atelier connect chats off [--host <url>]        your Claude chats here closed to your agent at once
 *   atelier connect stay on|off|status [--host <url>]  this computer connected without a window, each time you log in
 *   atelier connect background [--host <url>]       the run the system starts for that, its lines in its own log
 *
 * Connecting allows nothing by itself. At a terminal it first says what this computer gives your agent and lets you
 * change it: folders to read, your Claude chats for this run, questions of your agent to your Claude Code sessions
 * running here (where your computer offers it, each sent only once you press Send), and whether it stays connected
 * (connect-terminal.js).
 * Your agent may also ask to read one folder: at a terminal you answer there, in the background in the system's own
 * dialog (connect-dialog.js), and on your Profile page, under Connected devices, whichever comes first; with neither,
 * only there, and nothing typed is read. Only a folder you allowed is read, only to read; nothing on this machine is
 * changed. The line, its checks and what is kept are connect-line.js, connect-folders.js, connect-chats.js,
 * connect-door.js, connect-state.js and connect-stay.js.
 */
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { failer, hostOf, sessionAt, machineName, inSandbox, opDone } from './ops.js';
import { NO_LOGIN_IN_SANDBOX, localTime, credentialsDir, readCredentials, sessionFor, notSignedIn } from './session.js';
import { readArgs, helpOf, HOST } from './args.js';
import { holdLine, givingAt, keyConfirmedAt, LINE_SAYS } from './connect-line.js';
import { setupAt, terminalAsker } from './connect-terminal.js';
import { stayOn, stayOff, stayState, stayStart, stableNode, backgroundSay, backgroundLog, backgroundEnd, backgroundFault, STAY_SYSTEMS, STAY_SAYS } from './connect-stay.js';
import { dialogAsker } from './connect-dialog.js';
import { terminalUi, outsideLine } from './terminal-select.js';
import { claudeRoot, CHATS_SYSTEMS } from './connect-chats.js';
import { onDisk, ownForm } from './connect-folders.js';
import { atTerminal } from './value-in.js';
import { readState, changeEntry, changeAs, isOwn, allowedNow, allowedOut, chatsAt, chatsClosed, lately, logLine, liveAt, openDoor, claim, machineAt } from './connect-state.js';
import { folderPath, notAFolder } from './machine.js';
import { MACHINE_STATUS_LINES, MACHINE_OFF_WAIT_MS, MACHINE_WATCH_MS, SAID_LINE_CHARS, SAID_NAME_CHARS, SAID_PATH_CHARS } from './limits.js';

/* The program the system starts to keep this computer connected: this package's own launcher. */
const LAUNCHER = fileURLToPath(new URL('./cli.js', import.meta.url));

const SUBS = ['again', 'status', 'off', 'forget', 'chats', 'stay', 'background'];
const STAY_WORDS = ['on', 'off', 'status'];
const SPEC = {
  usage: 'atelier connect [again] [--host <url>]\n       atelier connect status | off [--host <url>]\n       atelier connect forget <folder> [--host <url>]\n       atelier connect chats off [--host <url>]\n       atelier connect stay on | off | status [--host <url>]',
  words: [['<folder>', 'as it is shown, from your home folder: Documents/invoices'], ['off', 'chats: your Claude chats here closed to your agent; your switch on your Profile page opens them, or your answer as atelier connect starts at a terminal'],
    ['on | off | status', 'stay: this computer connected without a window each time you log in, no longer, or whether it is']],
  options: [HOST],
};
const fail = failer('connect');
const argv = process.argv.slice(2);
const sub = SUBS.includes(argv[0]) ? argv.shift() : null;
const { opts, words } = readArgs(argv, { ...SPEC, sub, most: ['forget', 'chats', 'stay'].includes(sub) ? 1 : 0 }, fail);
if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
const host = hostOf(opts.host, fail);
if (sub === 'again' && !atTerminal(process.stdin, process.stdout)) fail(LINE_SAYS.keyAtTerminal, 1);
const home = onDisk(os.userInfo().homedir, process.platform).real ?? os.userInfo().homedir;
/* This machine as every folder of it is read: its system and its real home folder. */
const here = { system: process.platform, home };
const pause = () => new Promise((done) => setTimeout(done, MACHINE_WATCH_MS));

const ac = new AbortController();
/* The person at this terminal, asked there only when its input and its output are both a terminal and the run is not the
 * system's: else nothing is read. */
const ui = sub !== 'background' && atTerminal(process.stdin, process.stdout) ? terminalUi(process.stdin, process.stdout, { interrupted: () => ac.abort() }) : null;

/* What the machine says where it runs, each time one bounded line (outsideLine): the time, then the words; in the
 * background, a line of its own log. */
const sayOut = sub === 'background' ? backgroundSay({ file: backgroundLog(credentialsDir(), host) })
  : (text) => (ui ? ui.print : console.log)(`  ${localTime(new Date().toISOString())} · ${text}`);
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
  const gone = changeAs(host, sessionFor(readCredentials(), host)?.person?.id, { gives: false }, (e) => allowedOut(e, (a) => a.folder === folder, here).length > 0);
  if (gone) logLine(host, 'removed', folder, new Date().toISOString());
  console.log(`\n  ${gone ? LINE_SAYS.removed(folder) : `${typed} was not allowed.`}\n`);
  process.exit(0);
}

if (sub === 'chats') {
  if (words[0] !== 'off') fail(`chats takes off: your switch on your Profile page opens them, or your answer as atelier connect starts at a terminal\n\n${helpOf(SPEC)}`);
  const at = new Date().toISOString();
  const was = changeAs(host, sessionFor(readCredentials(), host)?.person?.id, { gives: false }, (e) => chatsClosed(e, at));
  if (was) logLine(host, 'chats-off', null, at);
  console.log(`\n  ${was ? LINE_SAYS.chatsClosedHere : LINE_SAYS.chatsNotOpen}\n`);
  process.exit(0);
}

if (sub === 'stay') {
  if (!STAY_WORDS.includes(words[0])) fail(`stay takes on, off or status\n\n${helpOf(SPEC)}`);
  if (words[0] === 'on') sessionAt(host, fail);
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
    : 'Your Claude chats: closed. You open them on your Profile page, under Connected devices, or as atelier connect starts at a terminal.');
  const stays = await stayState(stayOf());
  lines.push(stays.said ?? stays.why);
  const done = lately(host, MACHINE_STATUS_LINES);
  if (done.length) lines.push('Lately:', ...done.map((d) => `  ${localTime(d.at)} · ${pathOf(d.did)}${d.folder === undefined ? '' : ` · ${pathOf(d.folder)}`}`));
  console.log(`\n  ${lines.join('\n  ')}\n`);
  process.exit(0);
}

if (sub === 'off') {
  const r = await runningHere();
  if (!r) { console.log('\n  atelier connect is not running here.\n'); process.exit(0); }
  if (await ended(r)) { console.log(`\n  ${LINE_SAYS.disconnected}\n`); process.exit(0); }
  fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
}

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => ac.abort());
const line = { host, name: machineName().replace(/\.local$/, ''), system: process.platform, home, say, signal: ac.signal, chats: { root: claudeRoot(process.env, home), env: process.env } };

/* The run the system starts: it waits while another run holds the line, said once, kept as `waiting` with its door,
 * then holds the line itself; an error nothing caught is written to its log before it ends (backgroundFault). */
async function background() {
  const entry = sessionFor(readCredentials(), host);
  if (!entry) { say(notSignedIn(host)); process.exit(0); }
  const door = await openDoor(), since = new Date().toISOString(), offSince = () => readState()[host]?.offAt >= since;
  const unwait = () => changeEntry(host, (e) => { if (e.waiting?.token === door.token) delete e.waiting; });
  let result = { code: 0 }, told = false;
  for (; !ac.signal.aborted && !offSince(); await pause()) {
    if (await runningHere()) {
      if (readState()[host]?.waiting?.token !== door.token) await claim(host, 'waiting', { token: door.token, door: door.door, pid: process.pid, since });
      if (!told) { told = true; say(LINE_SAYS.backgroundWaits); }
      continue;
    }
    unwait();
    result = await holdLine({ ...line, session: entry.session, expires: entry.expires, person: entry.person?.id, door,
      asker: dialogAsker({ system: process.platform, env: process.env }), background: true });
    if (!result.held) break;
  }
  unwait();
  door.close();
  const e = backgroundEnd(result);
  say(e.why ?? LINE_SAYS.disconnected);
  process.exit(e.exit);
}
if (sub === 'background') {
  const fault = backgroundFault(say);
  process.on('uncaughtException', fault);
  await background().catch(fault);
}

const entry = sessionAt(host, fail), person = entry.person?.id, held = await runningHere();
if (held && !(held.background && sub === null)) fail(LINE_SAYS.runsAlready(host), 1);

/* Staying connected as the setup asks it, where this computer can: whether it is on, whether what is set up would start
 * as it is, and how it is switched. */
async function stayHere() {
  if (!STAY_SYSTEMS.includes(process.platform)) return null;
  const now = await stayState(stayOf());
  if (now.why) return null;
  const well = (said) => ![STAY_SAYS.gone, STAY_SAYS.other].includes(said);
  const stay = { on: now.on, well: well(now.said), async set(want) {
    const r = await (want ? stayUp() : stayDown());
    if (!r.why) Object.assign(stay, { on: want, well: true });
    return r;
  } };
  return stay;
}

let given = false;
if (held) {
  if (!isOwn(readState()[host], person)) { console.log(`\n  ${LINE_SAYS.otherPerson}\n`); process.exit(0); }
  if (!ui) { console.log(`\n  ${LINE_SAYS.backgroundRuns}\n`); process.exit(0); }
  const opened = { verb: 'machine-chats', machine: machineAt(host), on: true };
  const chats = CHATS_SYSTEMS.includes(process.platform)
    ? { on: () => chatsAt(host, person).on, open: () => opDone(host, entry.session, opened, { machine: line.name, signal: ac.signal }), lasts: 'background' } : null;
  const giving = givingAt({ host, person, ctx: here, chats, door: CHATS_SYSTEMS.includes(process.platform) });
  const gave = await setupAt(ui, { cwd: process.cwd(), stay: await stayHere(), system: process.platform })(giving, ac.signal);
  if (!gave || await runningHere()) { if (gave) say(LINE_SAYS.backgroundHolds); process.exit(0); }
  given = true;
}

const heldFrom = new Date().toISOString();
const result = await holdLine({
  ...line, session: entry.session, expires: entry.expires, person,
  confirmKey: sub === 'again' ? keyConfirmedAt(process.stdin, process.stdout) : undefined,
  ...(ui ? { ...(given ? {} : { give: setupAt(ui, { cwd: process.cwd(), stay: await stayHere(), system: process.platform }) }), asker: terminalAsker(ui) } : {}),
});
if (result.why) fail(result.why, result.code);
say((await waitingHere()) && !(readState()[host]?.offAt >= heldFrom) ? LINE_SAYS.handedOver : LINE_SAYS.disconnected);
process.exit(0);
