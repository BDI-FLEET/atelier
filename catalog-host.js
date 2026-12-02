/* atelier · a host's catalog as the CLI reads it, shared by catalog and install: the read, the entry a word names, where
 * the person's own copy of an entry stands, and the follow of an install until it settles. What both verbs say is
 * written here once (CATALOG_SAYS).
 *
 *   GET  /api/catalog                    → { entries: [{ id, label, name, description, by, versions }], installs }
 *   POST /api/catalog/install { entry }  → 202 { entry }: the entry's id, onto the computer of the person's own 1:1
 *
 * A host that keeps no catalog answers the read 404. Nothing here runs on import.
 */
import { askHost, hostAnswer, localTime } from './session.js';
import { CATALOG_ASK_MS, CATALOG_INSTALL_MS } from './limits.js';

export const CATALOG_PATH = '/api/catalog';
export const INSTALL_PATH = '/api/catalog/install';

/* The status of a host's read that says it keeps no catalog. */
const NO_CATALOG = 404;

/* What catalog and install say to a person. */
export const CATALOG_SAYS = {
  noCatalog: 'this host has no catalog',
  inSandbox: 'inside a sandbox there is no session: the catalog is a machine\'s',
  empty: 'the catalog is empty',
  by: (who) => `by ${who}`,
  version: (n) => `version ${n}`,
  whatIsNew: (note) => `what is new: ${note}`,
  notInstalled: 'not installed',
  installing: 'installing',
  installed: (n) => `installed (version ${n})`,
  available: (n) => `version ${n} available`,
  failed: (why) => (why ? `failed: ${why}` : 'failed'),
  unknown: (word, labels) => `no app "${word}" in the catalog${labels.length ? ` · it could be: ${labels.join(', ')}` : ': it is empty'}`,
  several: (word, labels) => `"${word}" names more than one app of the catalog: ${labels.join(', ')} · name one by its label`,
  already: (label, n) => `${label} is installed already (version ${n})`,
  installingAlready: (label) => `${label} is installing already`,
  posting: (label, n) => `installing ${label} · version ${n} · onto the computer of your own 1:1 …`,
  live: (label, n) => `${label} is live · version ${n} · in your sidebar on the portal`,
  didNotFinish: (label, why) => `the install of ${label} failed${why ? `: ${why}` : ''}`,
  stillRuns: (label) => `the install of ${label} still runs · atelier catalog shows where it is`,
};

/* The host's catalog, { entries, installs }; a host that keeps none, or a refusal, is the verb's failure. */
export async function readCatalog(host, session, fail) {
  const r = await askHost(host, 'GET', CATALOG_PATH, { session });
  if (r.status === NO_CATALOG) fail(CATALOG_SAYS.noCatalog, 1);
  const a = hostAnswer(r, host, fail);
  return { entries: (Array.isArray(a.entries) ? a.entries : []).filter((e) => e && e.id && e.label),
    installs: (Array.isArray(a.installs) ? a.installs : []).filter(Boolean) };
}

/* An entry's newest version, its highest n; null when it lists none. */
export const newestOf = (entry) => (Array.isArray(entry.versions) ? entry.versions : []).reduce((top, v) => (v && v.n > (top?.n ?? 0) ? v : top), null);

/* Which install of an entry says where the person's copy stands, as the host's Catalog page reads it: one live, else one
 * running, else the last that failed; the latest of each. Null: none. */
const STANDING = { live: 2, asked: 1, failed: 0 };
export const standingOf = (entry, installs) => installs.filter((i) => i.entry === entry.id && i.state in STANDING)
  .sort((a, b) => STANDING[b.state] - STANDING[a.state] || String(b.at).localeCompare(String(a.at)))[0] ?? null;

/* Where the person's copy of an entry stands, in words. */
export function copyWords(entry, installs) {
  const i = standingOf(entry, installs), newest = newestOf(entry)?.n ?? 0;
  if (!i) return CATALOG_SAYS.notInstalled;
  if (i.state === 'asked') return CATALOG_SAYS.installing;
  if (i.state === 'failed') return CATALOG_SAYS.failed(i.why);
  return [CATALOG_SAYS.installed(i.version), ...(newest > i.version ? [CATALOG_SAYS.available(newest)] : [])].join(' · ');
}

/* The day of a version, on this machine's clock: the date of its local time. */
export const dayOf = (at) => localTime(at).split(' ')[0];

/* The entry `word` names: its label, else its name when exactly one entry has that name, case ignored → { entry }; else
 * { refused }: the sentence, with the labels it could be. */
export function entryNamed(entries, word) {
  const labelled = entries.find((e) => e.label === word);
  if (labelled) return { entry: labelled };
  const named = entries.filter((e) => String(e.name ?? '').toLowerCase() === word.toLowerCase());
  if (named.length === 1) return { entry: named[0] };
  if (named.length > 1) return { refused: CATALOG_SAYS.several(word, named.map((e) => e.label)) };
  return { refused: CATALOG_SAYS.unknown(word, entries.map((e) => e.label)) };
}

/* An install of `entry` followed: the catalog asked again every `everyMs` until the install standing for the entry is
 * another than the one that stood before (`held`, its `at`; null when none stood) and has settled, live or failed → that
 * install; null once `untilMs` passed with none. */
export async function followInstall({ host, session, entry, held, fail, everyMs = CATALOG_ASK_MS, untilMs = CATALOG_INSTALL_MS }) {
  const until = Date.now() + untilMs;
  for (;;) {
    const i = standingOf(entry, (await readCatalog(host, session, fail)).installs);
    if (i && i.state !== 'asked' && (i.at ?? null) !== held) return i;
    const left = until - Date.now();
    if (left <= 0) return null;
    await new Promise((done) => setTimeout(done, Math.min(everyMs, left)));
  }
}
