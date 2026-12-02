#!/usr/bin/env node
/* atelier computers — the computers you hold a grant on, and the apps on
 * each: the list to pick from for remote, clone and the computer: part of a
 * files path.
 *
 *   atelier computers [--host <url>]
 *
 *   alex-sam     your chat with Sam · 2 modules
 *                reading-list   Reading List · you look after it
 *                tally          Tally
 *   alex         your own · 1 module
 *                notes          Notes · you look after it
 *   example-co   shared with your team
 *
 * The host answers GET /api/computers with { computers: [{ id, label, kind,
 * line, modules }] }: the label is the word used in remotes, the line the
 * host's sentence for what the computer is to you, modules the apps on it you
 * may see (no count when none). A list of { label, name, maintain } is shown
 * app by app under its computer: the label clone takes, the name people see,
 * and whether you look after it; a number is shown as a count.
 *
 * Exit 0 done · 1 the host cannot be reached or refused · 2 written wrongly ·
 * 3 not signed in on that host.
 */
import { askHost, hostAnswer, COMPUTERS_PATH } from './session.js';
import { failer, hostOf, sessionAt } from './ops.js';
import { readArgs, HOST } from './args.js';

/* Beside an app the person maintains. */
const LOOKS_AFTER = 'you look after it';

const fail = failer('computers');
const { opts } = readArgs(process.argv.slice(2), { usage: 'atelier computers [--host <url>]', options: [HOST] }, fail);

const host = hostOf(opts.host, fail);
const listed = hostAnswer(await askHost(host, 'GET', COMPUTERS_PATH, { session: sessionAt(host, fail).session }), host, fail);

const list = (Array.isArray(listed.computers) ? listed.computers : []).filter((c) => c && c.label);
if (!list.length) { console.log('\n  no computers yet\n'); process.exit(0); }
/* The apps a computer's answer names, each with a label: none when it gives a count. */
const appsOf = (c) => (Array.isArray(c.modules) ? c.modules.filter((m) => m && typeof m.label === 'string' && m.label) : []);
const width = Math.max(...list.map((c) => String(c.label).length)) + 3;
const appWidth = Math.max(0, ...list.flatMap((c) => appsOf(c).map((m) => m.label.length))) + 3;
const under = ' '.repeat(width + 2);
console.log('');
for (const c of list) {
  const n = Array.isArray(c.modules) ? c.modules.length : Number(c.modules) || 0;
  const count = n ? ` · ${n} module${n === 1 ? '' : 's'}` : '';
  console.log(`  ${String(c.label).padEnd(width)}${c.line || c.kind || ''}${count}`);
  for (const m of appsOf(c)) console.log(`${under}${m.label.padEnd(appWidth)}${[m.name || m.label, ...(m.maintain === true ? [LOOKS_AFTER] : [])].join(' · ')}`);
}
console.log('');
