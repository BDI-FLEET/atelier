/* atelier · a host's catalog as the CLI reads it, shared by catalog, catalog add and install: the read, the person's
 * offers and the apps they name, an offer, the entry a word names, where the person's own copy of an entry stands, and
 * the follow of an install until it settles. What the verbs say is written here once (CATALOG_SAYS).
 *
 *   GET  /api/catalog                    → { entries: [{ id, label, name, description, by, versions }], installs, offers?: [{ module, label?, appName?, … }] }
 *   POST /api/catalog/offer { computer, app, description?, note?, commit? }  → { offer } or { offer, entry, version }
 *   POST /api/catalog/install { entry }  → 202 { entry }: the entry's id, onto the computer of the person's own 1:1
 *
 * A host that keeps no catalog answers the read and the offer 404. Nothing here runs on import.
 */
import { askHost, hostAnswer, localTime, grantMissing } from './session.js';
import { CATALOG_ASK_MS, CATALOG_INSTALL_MS, SHORT_SHA_CHARS } from './limits.js';

export const CATALOG_PATH = '/api/catalog';
export const OFFER_PATH = '/api/catalog/offer';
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
  updateFailed: (to, what) => `the update to version ${to} did not finish${what ? `: ${what}` : ''}`,
  updateMayLand: (have) => `your copy runs version ${have} unless the update still lands`,
  unknown: (word, labels) => `no app "${word}" in the catalog${labels.length ? ` · it could be: ${labels.join(', ')}` : ': it is empty'}`,
  several: (word, labels) => `"${word}" names more than one app of the catalog: ${labels.join(', ')} · name one by its label`,
  already: (label, n) => `${label} is installed already (version ${n})`,
  installingAlready: (label) => `${label} is installing already`,
  posting: (label, n) => `installing ${label} · version ${n} · onto the computer of your own 1:1 …`,
  live: (label, n) => `${label} is live · version ${n} · in your sidebar on the portal`,
  didNotFinish: (label, why) => `the install of ${label} failed${why ? `: ${why}` : ''}`,
  stillRuns: (label) => `the install of ${label} still runs · atelier catalog shows where it is`,
  yourOffers: 'your offers',
  waits: (commit, day) => `waits for an operator · ${shortOf(commit)} · ${day}`,
  declined: (why) => (why ? `declined: ${why}` : 'declined'),
  inCatalog: (label, n, commit) => `${label} is in the catalog at version ${n} · ${shortOf(commit)}`,
  offered: (app, commit) => `${app} is offered at ${shortOf(commit)} and waits for an operator · atelier catalog shows where it stands`,
};

/* What happened when an install or an update failed, by the kind the host names (`failure`), in the words the host's
 * Catalog page says them; a kind not here is said as one that did not finish. `silent`: the computer may still finish it. */
export const FAILURE_SAYS = {
  build: 'the app could not be built on your computer',
  backup: "the app's data could not be backed up first",
  pause: 'the app could not be paused for the change',
  script: "the app's own setup step failed",
  start: 'the app did not start on your computer',
  cut: 'your computer restarted in the middle of it',
  silent: 'your computer did not answer in time',
  copy: 'the app could not be copied to your computer',
};
/* What happened, for a kind the CLI knows; null for any other, or none. */
const happened = (failure) => (typeof failure === 'string' && Object.hasOwn(FAILURE_SAYS, failure) ? FAILURE_SAYS[failure] : null);

/* A failed install as a person reads it: the page's sentence of its kind and what holds now; an older host's, which names
 * no kind, its why as before. */
export function installFailedWords(i) {
  const what = happened(i.failure);
  if (!what && !i.failure && i.why) return CATALOG_SAYS.failed(i.why);
  const holds = i.failure === 'silent' ? 'It may still appear on your computer; if it does not, you can try again.' : 'Nothing was installed; you can try again.';
  return `The install did not finish${what ? `: ${what}` : ''}. ${holds}`;
}

/* A failed update of a live copy at `have`, beside its version: what happened by its kind, an older host's why as before. */
function updateFailedWords(u, have) {
  const what = happened(u.failure) ?? (!u.failure && u.why ? u.why : null);
  return [CATALOG_SAYS.updateFailed(u.version, what), ...(u.failure === 'silent' ? [CATALOG_SAYS.updateMayLand(have)] : [])];
}

/* A commit as a person reads it: its first characters, as git shortens it. */
const shortOf = (commit) => String(commit ?? '').slice(0, SHORT_SHA_CHARS);

/* The states of an offer that the catalog shows under its apps: one accepted is an entry already. */
const OFFERS_SHOWN = ['waiting', 'declined'];

/* The host's catalog, { entries, installs, offers }; a host that keeps none, or a refusal, is the verb's failure. */
export async function readCatalog(host, session, fail) {
  const a = hostAnswer(await asked(host, 'GET', CATALOG_PATH, { session }, fail), host, fail);
  const list = (x) => (Array.isArray(x) ? x : []).filter((y) => y && typeof y === 'object');
  return { entries: list(a.entries).filter((e) => e.id && e.label), installs: list(a.installs), offers: list(a.offers) };
}

/* One call of the catalog's: a host that keeps no catalog answers it 404, and the verb fails saying so. */
async function asked(host, method, route, call, fail) {
  const r = await askHost(host, method, route, call);
  if (r.status === NO_CATALOG) fail(CATALOG_SAYS.noCatalog, 1);
  return r;
}

/* The offers the catalog shows: those that wait for an operator or were declined. */
export const offersShown = (offers) => offers.filter((o) => OFFERS_SHOWN.includes(o.state));

/* The word an offer names its app by: the label it carries, as the app was when it was offered; an older host's offer
 * carries none, and its app's id names it. */
export const offeredApp = (o) => (typeof o.label === 'string' && o.label ? o.label : String(o.module));

/* What an offer says beside its app. */
export const offerWords = (o) => (o.state === 'declined' ? CATALOG_SAYS.declined(o.why) : CATALOG_SAYS.waits(o.commit, dayOf(o.at)));

/* The app `app` on `computer` (a remote's two words) offered to the catalog: the host's answer, { offer, entry?, version? }. */
export async function offerApp(host, session, { computer, app, ...said }, fail) {
  return hostAnswer(await asked(host, 'POST', OFFER_PATH, { session, body: { computer, app, ...said } }, fail), host, fail, { missing: grantMissing(app) });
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
  if (i.state === 'failed') return installFailedWords(i);
  const failed = i.update?.state === 'failed' && i.update.version > i.version ? i.update : null;
  return [CATALOG_SAYS.installed(i.version), ...(failed ? updateFailedWords(failed, i.version) : []),
    ...(newest > Math.max(i.version, failed?.version ?? 0) ? [CATALOG_SAYS.available(newest)] : [])].join(' · ');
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
