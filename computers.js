#!/usr/bin/env node
/* atelier computers — the computers you hold a grant on, and the apps on
 * each: the list to pick from for remote, clone and the computer: part of a
 * files path.
 *
 *   atelier computers [--own] [--json] [--host <url>]
 *
 *   alex-sam     your chat with Sam · 2 modules
 *                reading-list   Reading List · you look after it
 *                tally          Tally
 *   alex         your own · 1 module · atelier ssh
 *                notes          Notes · you look after it
 *   example-co   shared with your team · atelier ssh example-co
 *
 * The host answers GET /api/computers with { computers: [{ id, label, kind,
 * line, modules }] }: the label is the word used in remotes, the line the
 * host's sentence for what the computer is to you, modules the apps on it you
 * may see (no count when none). A list of { label, name, maintain } is shown
 * app by app under its computer: the label clone takes, the name people see,
 * and whether you look after it; a number is shown as a count.
 *
 * A computer that takes a shell says how it is opened: your own, `atelier ssh`;
 * a room's, `atelier ssh <label>`, where you are in the room (its `members`) and
 * at the company it belongs to (its `company`, one of GET /api/companies): the
 * two the door asks of whoever enters it.
 *
 * For a program: --own prints the name of the person's own computer, the one of their own 1:1 (own-computer.js), and
 * nothing else; --json one document, `modules` how many apps a computer runs and `apps` those the host names,
 * `own` true on that one computer alone; the two together, that computer's document:
 *
 *   { "host": "https://…", "computers": [{ "name": "alex", "id": "k1", "own": true, "kind": "own", "line": "your own",
 *     "ssh": true, "modules": 1, "apps": [{ "label": "notes", "name": "Notes", "maintain": true }] }] }
 *
 * Exit 0 done · 1 the host cannot be reached or refused, or --own with no computer of your own · 2 written wrongly ·
 * 3 not signed in on that host.
 */
import { askHost, COMPANIES_PATH } from './session.js';
import { failer, hostOf } from './ops.js';
import { readArgs, HOST } from './args.js';
import { listingAt, noOwnAt } from './own-computer.js';

/* Beside an app the person maintains. */
const LOOKS_AFTER = 'you look after it';

const fail = failer('computers');
const { opts } = readArgs(process.argv.slice(2), {
  usage: 'atelier computers [--own] [--json] [--host <url>]',
  options: [{ flag: '--own', help: 'your own computer alone: its name and nothing else' }, { flag: '--json', help: 'for a program: one JSON document, `own` true on your own computer' }, HOST],
}, fail);

const host = hostOf(opts.host, fail);
const { session, person, computers, own } = await listingAt(host, fail);
if (opts.own && !own) fail(noOwnAt(host), 1);
if (opts.own && !opts.json) { console.log(own.label); process.exit(0); }
const list = opts.own ? [own] : computers;
if (!list.length && !opts.json) { console.log('\n  no computers yet\n'); process.exit(0); }
/* The apps a computer's answer names, each with a label: none when it gives a count. */
const appsOf = (c) => (Array.isArray(c.modules) ? c.modules.filter((m) => m && typeof m.label === 'string' && m.label) : []);
/* Whether `c` is the computer of a room she is in, of a company the host names; the companies she is at, asked where one is. */
const inRoom = (c) => c.kind === 'room' && !!c.company && Array.isArray(c.members) && c.members.some((m) => m?.id === person?.id);
const at = list.some(inRoom) ? (await askHost(host, 'GET', COMPANIES_PATH, { session })).body?.companies : [];
const companies = new Set(Array.isArray(at) ? at.map((x) => x?.id) : []);
const takesSsh = (c) => c === own || (inRoom(c) && companies.has(c.company));
const sshOf = (c) => (!takesSsh(c) ? '' : c === own ? ' · atelier ssh' : ` · atelier ssh ${c.label}`);
/* How many apps a computer runs, named or only counted. */
const countOf = (c) => (Array.isArray(c.modules) ? c.modules.length : Number(c.modules) || 0);
if (opts.json) {
  const shown = list.map((c) => ({ name: c.label, id: c.id, own: c === own, kind: c.kind, line: c.line, ssh: takesSsh(c), modules: countOf(c),
    apps: appsOf(c).map((m) => ({ label: m.label, name: m.name || m.label, maintain: m.maintain === true })) }));
  console.log(JSON.stringify({ host, computers: shown }, null, 2));
  process.exit(0);
}
const width = Math.max(...list.map((c) => String(c.label).length)) + 3;
const appWidth = Math.max(0, ...list.flatMap((c) => appsOf(c).map((m) => m.label.length))) + 3;
const under = ' '.repeat(width + 2);
console.log('');
for (const c of list) {
  const n = countOf(c);
  const count = n ? ` · ${n} module${n === 1 ? '' : 's'}` : '';
  console.log(`  ${String(c.label).padEnd(width)}${c.line || c.kind || ''}${count}${sshOf(c)}`);
  for (const m of appsOf(c)) console.log(`${under}${m.label.padEnd(appWidth)}${[m.name || m.label, ...(m.maintain === true ? [LOOKS_AFTER] : [])].join(' · ')}`);
}
console.log('');
