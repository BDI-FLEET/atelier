#!/usr/bin/env node
/* atelier catalog — the host's catalog: the apps it offers, each one installed as your own copy, with its own data, onto
 * the computer of your own 1:1 (atelier install <app>).
 *
 *   atelier catalog [--host <url>]
 *
 *   reading-list   Reading List · by Alex
 *                  A list of what to read, with a note on each.
 *                  version 3 · 2026-11-30 · what is new: sorts by the day added
 *                  installed (version 2) · version 3 available
 *
 * The label, first, is the word install takes. Where your copy stands: not installed, installing, installed (version N)
 * and the newer version beside it, or failed with the host's why. The host's answer and the reading: catalog-host.js.
 *
 * Exit 0 done · 1 the host cannot be reached, refused, or has no catalog · 2 written wrongly · 3 not signed in on that
 * host · 4 the host's 403, its sentence.
 */
import { resolveHost } from './session.js';
import { failer, sessionAt, inSandbox } from './ops.js';
import { readArgs, HOST } from './args.js';
import { CATALOG_SAYS, readCatalog, newestOf, copyWords, dayOf } from './catalog-host.js';

const fail = failer('catalog');
const { opts } = readArgs(process.argv.slice(2), { usage: 'atelier catalog [--host <url>]', options: [HOST] }, fail);
if (inSandbox()) fail(CATALOG_SAYS.inSandbox, 1);

const host = resolveHost(opts.host);
const { entries, installs } = await readCatalog(host, sessionAt(host, fail).session, fail);
if (!entries.length) { console.log(`\n  ${CATALOG_SAYS.empty}\n`); process.exit(0); }

const width = Math.max(...entries.map((e) => String(e.label).length)) + 3;
const under = ' '.repeat(width + 2);
console.log('');
for (const e of entries) {
  const v = newestOf(e);
  console.log(`  ${String(e.label).padEnd(width)}${[e.name || e.label, ...(e.by ? [CATALOG_SAYS.by(e.by)] : [])].join(' · ')}`);
  for (const line of String(e.description ?? '').split('\n').filter((l) => l.trim())) console.log(`${under}${line}`);
  if (v) console.log(`${under}${[CATALOG_SAYS.version(v.n), ...(v.at ? [dayOf(v.at)] : []), ...(v.note ? [CATALOG_SAYS.whatIsNew(v.note)] : [])].join(' · ')}`);
  console.log(`${under}${copyWords(e, installs)}`);
  console.log('');
}
