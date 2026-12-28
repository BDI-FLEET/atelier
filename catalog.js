#!/usr/bin/env node
/* atelier catalog — the host's catalog: the apps it offers, each one installed as your own copy, with its own data, onto
 * the computer of your own 1:1 (atelier install <app>), and under them your offers that wait or were declined.
 *
 *   atelier catalog [--host <url>]
 *
 *   reading-list   Reading List · by Alex
 *                  A list of what to read, with a note on each.
 *                  version 3 · 2026-11-30 · what is new: sorts by the day added
 *                  installed (version 2) · version 3 available
 *
 *   your offers
 *   journal        waits for an operator · 9c04e1f · 2026-12-01
 *
 * The label, first, is the word install takes. Where your copy stands: not installed, installing, installed (version N)
 * and the newer version beside it or what happened to an update of it that did not finish, or an install that did not
 * finish, what happened in the host's Catalog page's words (catalog-host.js FAILURE_SAYS). An offer names its app by the label it carries, as the
 * app was when it was offered; an older host's carries none, and the app's id is shown.
 *
 *   atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]
 *
 *   reading-list is offered at 9c04e1f and waits for an operator · atelier catalog shows where it stands
 *
 * In a module folder: the app the remote (default atelier) names offered to the catalog, at the commit named, else the one
 * live as it is offered; with what it is for (owed at its first offer) and what is new. In the catalog at once, or
 * waiting for an operator. The host's answers and the reading: catalog-host.js.
 *
 * Exit 0 done · 1 the host cannot be reached, refused, or has no catalog · 2 written wrongly, outside a module folder, no
 * such remote · 3 not signed in on that host · 4 the host's 403, its sentence.
 */
import { DEFAULT_REMOTE, commitIn, notACommit } from './repo.js';
import { failer, hostOf, inSandbox, whereOf } from './ops.js';
import { accountAt } from './connect-account.js';
import { readArgs, HOST, REMOTE } from './args.js';
import { CATALOG_SAYS, readCatalog, newestOf, copyWords, dayOf, offersShown, offeredApp, offerWords, offerApp } from './catalog-host.js';

const SPECS = {
  list: { usage: 'atelier catalog [--host <url>]', options: [HOST] },
  add: {
    usage: 'atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]', most: 1,
    words: [['commit', 'what is offered (default: the commit live as it is offered)']],
    options: [{ ...REMOTE, help: `a git remote of this module (default: ${DEFAULT_REMOTE})` },
      { flag: '--description', value: 'text', help: 'what the app is for, a sentence or two people read in the catalog (owed at its first offer)' },
      { flag: '--note', value: 'text', help: 'what is new in it' }],
  },
};

const fail = failer('catalog');
const argv = process.argv.slice(2);
const sub = argv[0] === 'add' ? argv.shift() : 'list';
const { opts, words: [commit] } = readArgs(argv, SPECS[sub], fail);
if (inSandbox()) fail(CATALOG_SAYS.inSandbox, 1);

if (sub === 'add') {
  const { host, computer, module, dir } = whereOf(opts.remote ?? DEFAULT_REMOTE, fail, 'catalog add');
  const sha = commit === undefined ? undefined : commitIn(dir, commit);
  if (sha === null) fail(notACommit(commit));
  const said = Object.fromEntries(Object.entries({ description: opts.description, note: opts.note, commit: sha }).filter(([, v]) => v !== undefined));
  const a = await offerApp(host, (await accountAt(host, fail)).session, { computer, app: module, ...said }, fail);
  const at = a.offer?.commit ?? sha;
  console.log(a.entry && a.version ? CATALOG_SAYS.inCatalog(a.entry.label ?? module, a.version.n, at) : CATALOG_SAYS.offered(module, at));
  process.exit(0);
}

const host = hostOf(opts.host, fail);
const { session } = await accountAt(host, fail);
const { entries, installs, offers } = await readCatalog(host, session, fail);
const named = offersShown(offers).map((o) => ({ app: offeredApp(o), o }));

const width = Math.max(0, ...entries.map((e) => String(e.label).length), ...named.map(({ app }) => app.length)) + 3;
const under = ' '.repeat(width + 2);
console.log('');
if (!entries.length) console.log(`  ${CATALOG_SAYS.empty}\n`);
for (const e of entries) {
  const v = newestOf(e);
  console.log(`  ${String(e.label).padEnd(width)}${[e.name || e.label, ...(e.by ? [CATALOG_SAYS.by(e.by)] : [])].join(' · ')}`);
  for (const line of String(e.description ?? '').split('\n').filter((l) => l.trim())) console.log(`${under}${line}`);
  if (v) console.log(`${under}${[CATALOG_SAYS.version(v.n), ...(v.at ? [dayOf(v.at)] : []), ...(v.note ? [CATALOG_SAYS.whatIsNew(v.note)] : [])].join(' · ')}`);
  console.log(`${under}${copyWords(e, installs)}`);
  console.log('');
}
if (named.length) {
  console.log(`  ${CATALOG_SAYS.yourOffers}`);
  for (const { app, o } of named) console.log(`  ${app.padEnd(width)}${offerWords(o)}`);
  console.log('');
}
