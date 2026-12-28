#!/usr/bin/env node
/* atelier install — an app of the host's catalog installed as your own copy, with its own data, onto the computer of your
 * own 1:1, then followed until it is live.
 *
 *   atelier install <app> [--host <url>]
 *
 *   installing reading-list · version 3 · onto the computer of your own 1:1 …
 *   reading-list is live · version 3 · in your sidebar on the portal
 *
 * <app> is the label atelier catalog shows, or the app's name when exactly one app has it, case ignored. The host is
 * asked to install the entry, then its catalog is read again until the install is live or failed, at most
 * CATALOG_INSTALL_MS (limits.js); after that the install still runs on the host, and atelier catalog shows where it is.
 * A copy live already is said, and nothing is asked; one installing already is followed. The routes: catalog-host.js.
 *
 * Exit 0 the copy is live · 1 the host cannot be reached, refused, has no catalog, has no such app, the install failed or
 * still runs · 2 written wrongly · 3 not signed in on that host · 4 the host's 403, its sentence.
 */
import { askHost, hostAnswer } from './session.js';
import { failer, hostOf, inSandbox } from './ops.js';
import { accountAt } from './connect-account.js';
import { readArgs, helpOf, HOST } from './args.js';
import { CATALOG_SAYS, INSTALL_PATH, readCatalog, entryNamed, standingOf, newestOf, followInstall, installFailedWords } from './catalog-host.js';

/* The status a host takes an install with: it runs on. */
const TAKEN = 202;

const fail = failer('install');
const SPEC = { usage: 'atelier install <app> [--host <url>]', words: [['<app>', 'its label as atelier catalog shows it, or its name']], options: [HOST], most: 1 };
const { opts, words: [word] } = readArgs(process.argv.slice(2), SPEC, fail);
if (!word) fail(`install takes <app>\n\n${helpOf(SPEC)}`);
if (inSandbox()) fail(CATALOG_SAYS.inSandbox, 1);

const host = hostOf(opts.host, fail);
const { session } = await accountAt(host, fail);
const { entries, installs } = await readCatalog(host, session, fail);
const { entry, refused } = entryNamed(entries, word);
if (refused) fail(refused, 1);
const newest = newestOf(entry)?.n ?? 0;
const before = standingOf(entry, installs);

if (before?.state === 'live') {
  console.log([CATALOG_SAYS.already(entry.label, before.version), ...(newest > before.version ? [CATALOG_SAYS.available(newest)] : [])].join(' · '));
  process.exit(0);
}
if (before?.state === 'asked') console.error(CATALOG_SAYS.installingAlready(entry.label));
else {
  hostAnswer(await askHost(host, 'POST', INSTALL_PATH, { session, body: { entry: entry.id } }), host, fail, { ok: TAKEN });
  console.error(CATALOG_SAYS.posting(entry.label, newest));
}

const held = before?.state === 'failed' ? before.at ?? null : null;
const ended = await followInstall({ host, session, entry, held, fail });
if (!ended) fail(CATALOG_SAYS.stillRuns(entry.label), 1);
if (ended.state === 'failed') fail(ended.failure || !ended.why ? installFailedWords(ended) : CATALOG_SAYS.didNotFinish(entry.label, ended.why), 1);
console.log(CATALOG_SAYS.live(entry.label, ended.version));
