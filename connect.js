#!/usr/bin/env node
/* atelier connect — this machine, connected to the computer of your own 1:1, as you, signed in.
 *
 *   atelier connect [--host <url>]                  hold the quiet line here until Ctrl-C or atelier connect off
 *   atelier connect again [--host <url>]            the same, after asking the host for its key: one other than the key
 *                                                   kept is taken only once a person at a terminal here typed the host's
 *                                                   name, and then every folder allowed here is allowed no more; with no
 *                                                   terminal it takes nothing
 *   atelier connect status [--host <url>]           connected or not, what is allowed, the last things done
 *   atelier connect off [--host <url>]              end the line a running atelier connect holds
 *   atelier connect forget <folder> [--host <url>]  a folder allowed is allowed no more
 *   atelier connect chats off [--host <url>]        your Claude chats here closed to your agent at once
 *
 * Connecting allows nothing by itself. At a terminal it first says what this computer gives your agent and lets you
 * change it: folders to read, and your Claude chats for this run (connect-terminal.js). Your agent may also ask to read
 * one folder: at a terminal you answer there or on your Profile page, under Connected devices, whichever comes first;
 * with no terminal only there, and nothing typed is read. Only a folder you allowed is read, only to read; nothing on
 * this machine is changed. Your Claude chats here are listed and a copy of one asked only while you switched them on, and
 * never past this run. The line, its checks and what is kept are connect-line.js, connect-folders.js, connect-chats.js
 * and connect-state.js.
 */
import fs from 'node:fs';
import os from 'node:os';
import { failer, hostOf, sessionAt, machineName, inSandbox } from './ops.js';
import { NO_LOGIN_IN_SANDBOX, localTime } from './session.js';
import { readArgs, helpOf, HOST } from './args.js';
import { holdLine, keyConfirmedAt, LINE_SAYS } from './connect-line.js';
import { setupAt, requestsAt } from './connect-terminal.js';
import { terminalUi } from './terminal-select.js';
import { claudeRoot } from './connect-chats.js';
import { atTerminal } from './value-in.js';
import { readState, changeEntry, allowedNow, allowedOut, chatsAt, chatsClosed, lately, logLine, alive } from './connect-state.js';
import { folderPath, notAFolder } from './machine.js';
import { MACHINE_STATUS_LINES, MACHINE_OFF_WAIT_MS, MACHINE_WATCH_MS } from './limits.js';

const SUBS = ['again', 'status', 'off', 'forget', 'chats'];
const SPEC = {
  usage: 'atelier connect [again] [--host <url>]\n       atelier connect status | off [--host <url>]\n       atelier connect forget <folder> [--host <url>]\n       atelier connect chats off [--host <url>]',
  words: [['<folder>', 'as it is shown, from your home folder: Documents/invoices'], ['off', 'chats: your Claude chats here closed to your agent; your switch on your Profile page opens them, or your answer as atelier connect starts at a terminal']],
  options: [HOST],
};
const fail = failer('connect');
const argv = process.argv.slice(2);
const sub = SUBS.includes(argv[0]) ? argv.shift() : null;
const { opts, words } = readArgs(argv, { ...SPEC, sub, most: sub === 'forget' || sub === 'chats' ? 1 : 0 }, fail);
if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
const host = hostOf(opts.host, fail);
if (sub === 'again' && !atTerminal(process.stdin, process.stdout)) fail(LINE_SAYS.keyAtTerminal, 1);

const ac = new AbortController();
/* The person at this terminal, asked there only when its input and its output are both a terminal: else nothing is read. */
const ui = atTerminal(process.stdin, process.stdout) ? terminalUi(process.stdin, process.stdout, { interrupted: () => ac.abort() }) : null;

/* What the machine says where it runs: the time, then the words. */
const say = (text) => (ui ? ui.print : console.log)(`  ${localTime(new Date().toISOString())} · ${text}`);

/* The run holding the line here for this host, or null. */
const runningHere = () => { const r = readState()[host]?.running; return r && alive(r.pid) ? r : null; };

if (sub === 'forget') {
  if (words.length !== 1) fail(`forget takes the folder\n\n${helpOf(SPEC)}`);
  const folder = folderPath(words[0]);
  if (folder === null) fail(notAFolder(words[0]));
  const gone = changeEntry(host, (e) => allowedOut(e, (a) => a.folder === folder).length > 0);
  if (gone) logLine(host, 'removed', folder, new Date().toISOString());
  console.log(`\n  ${gone ? LINE_SAYS.removed(folder) : `${folder} was not allowed.`}\n`);
  process.exit(0);
}

if (sub === 'chats') {
  if (words[0] !== 'off') fail(`chats takes off: your switch on your Profile page opens them, or your answer as atelier connect starts at a terminal\n\n${helpOf(SPEC)}`);
  const at = new Date().toISOString();
  const was = changeEntry(host, (e) => chatsClosed(e, at));
  if (was) logLine(host, 'chats-off', null, at);
  console.log(`\n  ${was ? LINE_SAYS.chatsClosedHere : LINE_SAYS.chatsNotOpen}\n`);
  process.exit(0);
}

if (sub === 'status') {
  const r = runningHere(), e = readState()[host] ?? {};
  const allowed = allowedNow(host, e.person, Date.now());
  const lines = [!r ? 'Not connected: atelier connect is not running here'
    : r.connected && r.joined ? `Connected to ${r.agent ?? 'your agent'} · since ${localTime(r.since)}`
      : r.connected ? 'The line is open: your computer joins it once it is awake' : 'Running, not connected now: the line is opened again by itself'];
  lines.push(allowed.length ? 'Allowed:' : 'Nothing is allowed.');
  for (const a of allowed) lines.push(`  ${a.folder} · ${a.kind === 'always' ? `always allowed, since ${localTime(a.at)}` : `allowed once, until ${localTime(a.until)}`}`);
  const chats = chatsAt(host, e.person);
  lines.push(chats.on ? `Your Claude chats: open, since ${localTime(chats.at)}. atelier connect chats off closes them.`
    : 'Your Claude chats: closed. You open them on your Profile page, under Connected devices, or as atelier connect starts at a terminal.');
  const done = lately(host, MACHINE_STATUS_LINES);
  if (done.length) lines.push('Lately:', ...done.map((d) => `  ${localTime(d.at)} · ${d.did}${d.folder === undefined ? '' : ` · ${d.folder}`}`));
  console.log(`\n  ${lines.join('\n  ')}\n`);
  process.exit(0);
}

if (sub === 'off') {
  const r = runningHere();
  if (!r) { console.log('\n  atelier connect is not running here.\n'); process.exit(0); }
  changeEntry(host, (e) => { if (e.running?.pid === r.pid) e.running.off = r.pid; });
  for (const until = Date.now() + MACHINE_OFF_WAIT_MS; Date.now() < until;) {
    if (!runningHere()) { console.log(`\n  ${LINE_SAYS.disconnected}\n`); process.exit(0); }
    await new Promise((done) => setTimeout(done, MACHINE_WATCH_MS));
  }
  fail('the running atelier connect did not end: stop it with Ctrl-C in its terminal', 1);
}

const entry = sessionAt(host, fail);
if (runningHere()) fail(`atelier connect runs already here for ${host}`, 1);
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => ac.abort());
const home = fs.realpathSync(os.userInfo().homedir);
const result = await holdLine({
  host, session: entry.session, expires: entry.expires, person: entry.person?.id, name: machineName().replace(/\.local$/, ''),
  system: process.platform, home, say, signal: ac.signal, chats: { root: claudeRoot(process.env, home), env: process.env },
  confirmKey: sub === 'again' ? keyConfirmedAt(process.stdin, process.stdout) : undefined,
  ...(ui ? { give: setupAt(ui, { cwd: process.cwd() }), asks: requestsAt(ui) } : {}),
});
if (result.why) fail(result.why, result.code);
say(LINE_SAYS.disconnected);
process.exit(0);
