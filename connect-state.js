/* atelier connect · what a connected machine keeps, beside its sign-in (session.js credentialsDir), readable by its
 * user alone:
 *
 *   machine.json   per host: { machine, key, keyFor, door, computer, person, allowed: [{ folder, kind, at, ask?, until? }],
 *                  seen: { <order id>: <ms> }, run?: { on, level, kinds, until, lasts, at, always?, whole?, prompts?, promptsAt?, seal },
 *                  verbs?: { on, at, seal? }, tunnel?: { on, at, seal? }, running?: { token, door, pid, since, connected, agent, off?, background?, sealed?, work?, workDoor?, rooms?, verbs?, tunnel? }, waiting?: { token, door,
 *                  pid, since }, a background waiting to take the line, guests?: { <computer id>: { key } },
 *                  guestLabels?: { <label>: <computer id> }, own?, offAt?, when an off last ended it, seal,
 *                  broken?, set where a seal did not check }
 *   seal.key       the key the entries and her commands' switch are sealed with, made the first time one is sealed
 *   connect.log    one JSON line for each thing done: { at, host, did, folder, why?, chars? }, a line whose folder is null left
 *                  out of what is reported; a command's line (runLine) { at, host, did, folder, command, by?, exit?,
 *                  ended?, ms?, why? }, never what it printed; a prompt's (promptLine) { at, host, did, prompt, words?, chars,
 *                  why? }, its first line alone; past MACHINE_LOG_BYTES it is moved to connect.log.1 and a
 *                  new one starts; only the lines of a did the contract knows (MACHINE_DIDS) are reported
 *
 * `machine` is made once at random and kept; `key` is the kernel's public key the host gave this sign-in (`keyFor`);
 * `allowed` are the folders she allowed: always until removed, once until `until` or until its computer says the ask
 * is over, never past the run that obeyed it. `run` is her switch for
 * commands, her level and the kinds she allowed always: on only as she switched it on by typing this computer's name at
 * a terminal here, sealed then with seal.key, so an edit of this file never turns it on, raises its level or adds a kind
 * (a record that does not check reads as off); its off is kept plain, and closes it whoever writes it. Allow everything
 * for an hour lasts until `until` and only while the run that held the line when she set it (`lasts`, its token) still
 * holds it; allow everything kept always (`always`, with no `until` and no `lasts`) lasts across runs until she changes
 * her level, turns commands off, or another person or another key of the system's takes this computer. `always` is
 * sealed by its name and only where held, so the seal of a record written before it still checks. `prompts`
 * is her own word on whether a program here may prompt her agent as her (connect-prompts.js), 'on' or 'off' since
 * `promptsAt`, kept whatever becomes of her commands; without one they may while she gives `whole`. It counts only in an
 * entry the app's run keeps (below), under that entry's seal, since any program of hers could seal one with seal.key.
 * The fields that decide whom this computer trusts and what it obeys (SEALED: the kernel's key and whose sign-in it is
 * for, the door's path, her computer, the orders seen, her commands),
 * with the host, the person and the machine's id, are sealed together, with whether it is broken, with seal.key at
 * every write, every entry once a seal was made, and checked at every read: an entry whose seal does not check, or that has none once seal.key is there,
 * reads as holding none of them and as `broken`, so the line takes no key by itself (connect-line.js kernelKey ends
 * as for a changed key until she takes it at a terminal), pins no computer and runs nothing. An entry kept before
 * any seal was made (no seal.key, no seal) is taken as it is and sealed at its next write. An entry written by a version
 * that kept fields this one does not (EARLIER_SEALED) still checks: those fields are read for its seal alone, and dropped
 * at its next write. The folders allowed, the line's runs and the mark that this computer took the door (`sealed`) lie
 * outside the seal: an edit of them only closes, or, for `sealed`, sends this computer to the door alone. What the seal protects
 * against: a rewrite of this file by something that does not also make the seal, a hand edit, another program's
 * careless write, a file put back from elsewhere. What it does not: any program running as this user, which can read
 * seal.key as atelier does and seal what it likes, a command run as her among them: runClass refuses a command that
 * names atelier's own places, a help, not a wall.
 * `verbs`, that the atelier command here goes through this computer's line as her (connect-verbs.js), is on only as she
 * switched it on, by the Atelier app's word or at a terminal here, and sealed by itself, outside the entry's seal, which an
 * older version of this program then still checks; one that does not check reads as off, and its off is kept plain.
 * `tunnel`, that ssh both ways may go through a private network this computer shares with hers (connect-tunnel.js), is a switch
 * kept the same way, set by her act at a terminal here.
 * Where the Atelier app keeps this computer's secrets for a host (connect-kept.js), that host's entry lies apart, in a file
 * of the same shape in a folder of its own (appPlace), sealed with a key the app keeps in the Keychain (appHolds). That
 * seal does not stop a file of an earlier time put back whole, which still checks:
 *
 *   app/<host>/machine.json   the host's entry, in place of the one in machine.json
 *   app/<host>/key.pub        this computer's key for the line, its public half
 *   app/<host>/agent          a link to the socket of the run's agent, while an ssh of the line may sign in (connect-agent.js)
 *
 * Any other process reads that entry (`byApp`) without its sealed fields and never writes it: it asks the run
 * (askRun). An older version of this program knows nothing of the file, so it never breaks its seal.
 * machine.json is written whole through a temp file renamed into place, under a lock every writer takes, so a folder
 * forgotten in one terminal is never lost to a write in another.
 *
 * Which run holds the line, or waits for it, is read from the run itself, never from a pid nor a clock: each run opens a
 * door (openDoor), a local socket in a folder of its own only its user may enter, only it
 * listens on, which answers a token made at random and is gone with the run; `running` and `waiting` keep the token and
 * the door, and a run kept there still runs only while its door answers its token (answers). On Windows the door is a
 * named pipe, which any account may open: there the token is said to nobody, and the run and whoever asks each prove to the
 * other that they know it (connect-endpoint.js), this file being closed to other accounts as her profile is. The line is claimed in one
 * step (claim). `work`, kept by a run that holds the sealed line, is the path of its door for streams up to her workspace
 * (connect-workspace.js), in its door's own folder or a pipe beside it; `workDoor`, { user, known }, the workspace's door her computer told:
 * the account its SSH server takes a session as and the known-hosts file holding its key; `rooms`, that this run opens lines
 * to rooms' computers too (connect-guest.js); `verbs`, that it takes her verbs for her own computer now (connect-verbs.js); `tunnel`, where in that private network its sshd listens now, for
 * atelier connect status alone. Those computers lie in `guests`, each under its id, its line's key as last
 * vouched for, apart from `computer`, her own, and `guestLabels` holds the computer each label last led to: both outside the
 * seal, since each line's vouch proves its computer again and what is kept only ever refuses. `own`, the label her remotes name her
 * own computer by, is as the door last said it on this line, outside the seal too: it only picks the road of a verb
 * (connect-verbs.js herLine), and a verb on this line reaches no computer but her own.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { admitting, endpointAt, isPipe, reached } from './connect-endpoint.js';
import { credentialsDir, resolveHost } from './session.js';
import { PROMPT_DIDS } from './machine-prompts.js';
import { newMachineId, MACHINE_DIDS, RUN_DIDS, RUN_LEVELS, RUN_LEVEL_START, cutToLine } from './machine.js';
import { outsideLine } from './terminal-select.js';
import { ownForm } from './connect-folders.js';
import { stayName } from './connect-stay.js';
import { SAID_PATH_CHARS, SAID_HOST_CHARS, MACHINE_LOG_BYTES, MACHINE_LOCK_STALE_MS, MACHINE_LOCK_TRY_MS, MACHINE_TOKEN_BYTES, MACHINE_DOOR_MS, RUN_SEAL_KEY_BYTES } from './limits.js';

const STATE = 'machine.json', APP = 'app';
const filePath = () => path.join(credentialsDir(), STATE);
/* Where the entry of `host` that the app's run keeps lies, with what goes with it. */
export function appPlace(host) {
  const dir = path.join(credentialsDir(), APP, stayName(host));
  return { dir, state: path.join(dir, STATE), pub: path.join(dir, 'key.pub'), agent: path.join(dir, 'agent') };
}
/* The host whose entry the app's run keeps and this process is that run, with the key it is sealed with; null in any other process. */
let app = null;
export const appHolds = (host, key) => { app = host === null ? null : { host, key }; };
/* The file the entry of `host` lies in, machine.json where no host is named. */
export const statePath = (host) => (host !== undefined && byApp(host) ? appPlace(host).state : filePath());
export const logPath = () => path.join(credentialsDir(), 'connect.log');
export const sealKeyPath = () => path.join(credentialsDir(), 'seal.key');
const lockPath = () => `${filePath()}.lock`;

/* The fields of an entry sealed together (connect-state.js header), each by its place, held or not. */
export const SEALED = Object.freeze(['key', 'keyFor', 'door', 'computer', 'seen', 'run']);
/* The fields an earlier version sealed by their name, only where the entry held one, which this version keeps nothing
 * in: read for the seal of an entry written then, and dropped once read. */
const EARLIER_SEALED = Object.freeze(['sessions', 'sessionsOffer', 'sessionsWord', 'tasks', 'tasksWord', 'tasksOffer']);
const isEntry = (e) => !!e && typeof e === 'object' && !Array.isArray(e);
const entrySeal = (key, host, e) => crypto.createHmac('sha256', key)
  .update(JSON.stringify([host, e.person ?? null, e.machine ?? null, e.broken ?? null, ...SEALED.map((f) => e[f] ?? null),
    ...EARLIER_SEALED.filter((f) => (e[f] ?? null) !== null).map((f) => [f, e[f]])])).digest('hex');
const sealChecks = (key, host, e) => typeof e.seal === 'string' && e.seal.length === 64
  && crypto.timingSafeEqual(Buffer.from(entrySeal(key, host, e)), Buffer.from(e.seal));

/* The entry at `host` as it may be read: as kept where its seal checks, or where no seal was ever made and it has
 * none; else without any sealed field, and broken. The fields of an earlier version are dropped either way. */
function checked(key, host, e) {
  const fine = key ? sealChecks(key, host, e) : e.seal === undefined;
  for (const f of EARLIER_SEALED) delete e[f];
  delete e.chats;
  if (fine) return;
  for (const f of SEALED) delete e[f];
  delete e.seal;
  e.broken = true;
}

const entriesIn = (file) => { try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); return isEntry(s) ? s : {}; } catch { return {}; } };

/* The entries of machine.json. */
export function readFileState() {
  const s = entriesIn(filePath()), key = sealKey();
  for (const [host, e] of Object.entries(s)) if (isEntry(e)) checked(key, host, e);
  return s;
}
/* The entries the app's run keeps, each `byApp`: checked where this process is that run, else without what is sealed. */
function readAppState() {
  let names = [];
  try { names = fs.readdirSync(path.join(credentialsDir(), APP)); } catch {}
  const s = Object.fromEntries(names.flatMap((name) => Object.entries(entriesIn(path.join(credentialsDir(), APP, name, STATE))).filter(([host]) => stayName(host) === name)));
  for (const [host, e] of Object.entries(s)) {
    if (!isEntry(e)) { delete s[host]; continue; }
    if (app?.host === host) checked(app.key, host, e); else for (const f of [...SEALED, 'seal']) delete e[f];
    e.byApp = true;
  }
  return s;
}
/* Whether the entry of `host` is the app's run's to keep. */
export const byApp = (host) => app?.host === host || Object.hasOwn(readAppState(), host);
export const readState = () => ({ ...readFileState(), ...readAppState() });

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/* The lock: a folder made beside the file, which only one process can make; one older than MACHINE_LOCK_STALE_MS was
 * left by a process that ended, and is taken over. */
function lock() {
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  for (;;) {
    try { fs.mkdirSync(lockPath()); return; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    try { if (Date.now() - fs.statSync(lockPath()).mtimeMs > MACHINE_LOCK_STALE_MS) fs.rmSync(lockPath(), { recursive: true, force: true }); } catch {}
    pause(MACHINE_LOCK_TRY_MS);
  }
}
const unlock = () => fs.rmSync(lockPath(), { recursive: true, force: true });

/* `state` written whole into `file`, each entry sealed with `key`. */
function writeState(file, state, key) {
  for (const [at, e] of Object.entries(state)) if (isEntry(e)) { delete e.byApp; e.seal = entrySeal(key, at, e); }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

/* What a change to an entry the app's run keeps says in any other process. */
export const BY_APP = 'the Atelier app keeps what this computer gives at that host: open the app and press Connect, then try again';

/* `change(entry, state)` on the host's entry, under the lock, then the file written whole; answers what `change` answered.
 * Throws for an entry the app's run keeps where this process is not that run. */
export function changeEntry(host, change) {
  lock();
  try {
    const apart = byApp(host);
    if (apart && app?.host !== host) throw new Error(BY_APP);
    const state = apart ? { [host]: readAppState()[host] ?? { byApp: true } } : readFileState();
    const entry = state[host] && typeof state[host] === 'object' ? state[host] : (state[host] = {});
    const answer = change(entry, state);
    if (apart) fs.mkdirSync(appPlace(host).dir, { recursive: true, mode: 0o700 });
    writeState(statePath(host), state, apart ? app.key : sealKey({ make: true }));
    return answer;
  } finally { unlock(); }
}

/* Whether a run of the line at `host` kept its state in machine.json: its entry there holds this machine's id or the system's key, which no other act makes. */
export const ranInFile = (host) => { const e = readFileState()[host]; return isEntry(e) && (e.machine !== undefined || e.key !== undefined); };

/* seal.key removed where machine.json holds no entry it seals. */
export const sealKeyIdle = () => { if (Object.keys(entriesIn(filePath())).length === 0) fs.rmSync(sealKeyPath(), { force: true }); };

/* Whether another host's entry than `host`'s lies in machine.json, sealed with seal.key as it is. */
export const othersInFile = (host) => Object.keys(entriesIn(filePath())).some((h) => h !== host);

/* machine.json with the entries `rest` alone, or removed with seal.key where there is none. */
function fileLeftWith(rest) {
  if (Object.keys(rest).length) writeState(filePath(), rest, sealKey({ make: true }));
  else for (const file of [filePath(), sealKeyPath()]) fs.rmSync(file, { force: true });
}
/* The entry of `host` in machine.json removed. */
export function fileEntryForgotten(host) {
  lock();
  try {
    const { [host]: gone, ...rest } = readFileState();
    if (gone !== undefined) fileLeftWith(rest);
  } finally { unlock(); }
}

/* The entry of `host` moved out of machine.json into the app's run's own file, whatever was there, sealed with `key`, which
 * this process holds from then on, her commands' switch in it with it where its own seal checked, never her word on prompts; machine.json and seal.key are removed with their last entry. */
export function movedToApp(host, key) {
  lock();
  try {
    const { [host]: entry = {}, ...rest } = readFileState(), on = sealKey();
    if (on && entry.run?.seal && sealed(on, entry, entry.run)) entry.run = sealedRun(key, entry, entry.run);
    if (entry.run) { delete entry.run.prompts; delete entry.run.promptsAt; }
    appHolds(host, key);
    fs.mkdirSync(appPlace(host).dir, { recursive: true, mode: 0o700 });
    writeState(appPlace(host).state, { [host]: entry }, key);
    fileLeftWith(rest);
  } finally { unlock(); }
}

/* Whether the app's run's own file holds the entry of `host` sealed with `key`. */
export const appSealed = (host, key) => { const e = entriesIn(appPlace(host).state)[host]; return isEntry(e) && sealChecks(key, host, e); };

/* What the app's run kept for `host` in files removed: its entry, the public half of the key and the link to the agent. */
export function appForgotten(host) {
  if (app?.host === host) app = null;
  fs.rmSync(appPlace(host).dir, { recursive: true, force: true });
}

/* Whether `entry` is `person`'s: the person the line at its host was last signed in as, or no one yet. */
export const isOwn = (entry, person) => entry?.person === undefined || entry.person === person;

/* What an act that would give on another person's entry answers: nothing was changed. */
export const OTHER_PERSON = Symbol('another person');

/**
 * `change(entry)` as `person`'s act on the host's entry, under the lock, the one road of every act of a person on it:
 * one that `gives` (a folder allowed, her commands switched on) is done only on her own entry (isOwn), which it makes hers when it
 * was no one's, and on another person's entry changes nothing and answers OTHER_PERSON; one that only closes (a folder
 * taken back or forgotten, her commands switched off, an ask over) is done whoever's entry it is, since closing reads nothing.
 */
export function changeAs(host, person, { gives }, change) {
  return changeEntry(host, (e, state) => {
    if (!gives) return change(e, state);
    if (!isOwn(e, person)) return OTHER_PERSON;
    e.person ??= person;
    return change(e, state);
  });
}

/* This machine's id at a host, made the first time it is asked for. */
export const machineAt = (host) => changeEntry(host, (e) => (e.machine ??= newMachineId()));

/* How strong an allowance is beside another of its folder: an always one over a once one, a once one by its end. */
const strength = (a) => (a.kind === 'always' ? Infinity : Number.isFinite(a.until) ? a.until : 0);

/* Allowances under one name each, its folder's own now (connect-folders.js ownForm, `ctx` = { system, home }): one row a
 * folder, the stronger kept, of two as strong the later; a row with no folder dropped. */
export function foldAllowed(allowed, ctx) {
  const rows = new Map();
  for (const a of Array.isArray(allowed) ? allowed : []) {
    if (!a || typeof a.folder !== 'string') continue;
    const row = { ...a, folder: ownForm(a.folder, ctx) }, had = rows.get(row.folder);
    if (!had || strength(row) > strength(had) || (strength(row) === strength(had) && String(row.at) > String(had.at))) rows.set(row.folder, row);
  }
  return [...rows.values()];
}

/* The folders allowed now at a host for `person`, each under its own name (foldAllowed): each always one, and each once
 * one whose time has not run out. */
export function allowedNow(host, person, now, ctx) {
  const e = readState()[host];
  if (!e || e.person !== person) return [];
  return foldAllowed(e.allowed, ctx).filter((a) => a.kind === 'always' || (a.kind === 'once' && a.until > now));
}

/* `allowance` ({ folder, kind, at, ask?, until? }) allowed in `entry` under its folder's own name, in place of any earlier
 * allowance of that folder, by whatever name it was kept. */
export function allowIn(entry, allowance, ctx) {
  const row = { ...allowance, folder: ownForm(allowance.folder, ctx) };
  entry.allowed = foldAllowed(entry.allowed, ctx).filter((x) => x.folder !== row.folder);
  entry.allowed.push(row);
}

/* The allowances of `entry`, each under its own name (foldAllowed), that `out` holds true of, taken out of it: answers them. */
export function allowedOut(entry, out, ctx) {
  const all = foldAllowed(entry.allowed, ctx), gone = all.filter(out);
  entry.allowed = all.filter((x) => !gone.includes(x));
  return gone;
}

/* The key the entries and her commands' switch are sealed with, or null where none was made; `make` makes one where
 * there is none. */
export function sealKey({ make = false } = {}) {
  try { const k = fs.readFileSync(sealKeyPath()); if (k.length === RUN_SEAL_KEY_BYTES) return k; } catch {}
  if (!make) return null;
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  const k = crypto.randomBytes(RUN_SEAL_KEY_BYTES), tmp = `${sealKeyPath()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, k, { mode: 0o600 });
  fs.renameSync(tmp, sealKeyPath());
  return k;
}
/* The key the switch in `entry` is sealed with: seal.key, or for an entry the app's run keeps the one this run holds, null in any other process. */
const keyFor = (entry, how) => (entry.byApp ? app?.key ?? null : sealKey(how));
const sealOf = (key, entry, r) => crypto.createHmac('sha256', key)
  .update(JSON.stringify([entry.person, entry.machine ?? null, r.on, r.level, r.kinds, r.until, r.lasts, r.at, ...(r.always === true ? [['always', true]] : []),
    ...(r.whole === true ? [['whole', true]] : [])])).digest('hex');
const sealedRun = (key, entry, r) => ({ ...r, seal: sealOf(key, entry, r) });
/* Her own word on prompts in the record `r`, as every change of it keeps it: { prompts: 'on' | 'off', promptsAt }, {} where she never said one. */
const promptsWord = (r) => (['on', 'off'].includes(r?.prompts) ? { prompts: r.prompts, promptsAt: r.promptsAt } : {});
const sealed = (key, entry, r) => typeof r.seal === 'string' && r.seal.length === 64 && crypto.timingSafeEqual(Buffer.from(sealOf(key, entry, r)), Buffer.from(r.seal));
const isRecord = (r) => r.on === true && RUN_LEVELS.includes(r.level) && Array.isArray(r.kinds) && r.kinds.every((k) => typeof k === 'string')
  && (r.until === null || Number.isFinite(r.until)) && (r.lasts === null || typeof r.lasts === 'string') && typeof r.at === 'string'
  && (r.always === undefined || (r.always === true && r.level === 'everything' && r.until === null && r.lasts === null))
  && (r.whole === undefined || (r.whole === true && r.level === 'unwalled'));

/* Her commands at a host for `person` as kept in `entry`: { on, level, kinds, until, lasts, always, whole, prompts,
 * promptsAt, promptsWord, at } (`whole`, beside the level `unwalled` alone: the whole computer, nothing asked, as the Atelier app's
 * Connect sets it; `prompts` beside it unless her own word, `promptsWord`, is 'off', only in an entry the app's run keeps), read as off for anyone else, where nothing is kept, and wherever the record does not check against seal.key. */
export function runOf(entry, person) {
  const r = entry?.run, { prompts: word = null, promptsAt: wordAt } = entry?.byApp === true && entry.person === person ? promptsWord(r) : {};
  const off = { on: false, level: RUN_LEVEL_START, kinds: [], until: null, lasts: null, always: false, whole: false, prompts: false, promptsAt: null, promptsWord: word, at: typeof r?.at === 'string' ? r.at : null };
  if (!entry || entry.person !== person || !r || typeof r !== 'object' || !isRecord(r)) return off;
  const key = keyFor(entry);
  if (!key || !sealed(key, entry, r)) return off;
  const prompts = entry.byApp === true && r.whole === true && word !== 'off';
  return { on: true, level: r.level, kinds: [...r.kinds], until: r.until, lasts: r.lasts, always: r.always === true, whole: r.whole === true, prompts, promptsAt: prompts ? wordAt ?? r.at : null, promptsWord: word, at: r.at };
}
export const runAt = (host, person) => runOf(readState()[host], person);

/* Her commands switched on in `entry` at `at`, by her typing this computer's name at a terminal here alone: at Ask every
 * time, no kind kept, sealed with seal.key, made now where there is none. The seal holds this machine's id, so the id is
 * made first where the entry has none yet, the one machineAt then keeps, so a line started later reads the record as
 * sealed. Only on her own entry (changeAs gives). */
export function runSwitchedOn(entry, at) {
  entry.machine ??= newMachineId();
  entry.run = sealedRun(keyFor(entry, { make: true }), entry, { on: true, level: RUN_LEVEL_START, kinds: [], until: null, lasts: null, at, ...promptsWord(entry.run) });
}
/* Her commands, still on, given `change` ({ level?, until?, lasts?, kinds?, always? }) at `at`, sealed again; nothing
 * changed where they are off. A change that names a level keeps allow everything always only where it says `always`
 * itself; one that names none keeps it as it was. → whether they were changed. */
export function runChanged(entry, person, change, at) {
  const now = runOf(entry, person), key = keyFor(entry);
  if (!now.on || !key) return false;
  const { always: kept, whole: wide, ...rest } = change, always = 'level' in change ? kept === true : now.always, whole = 'level' in change ? wide === true : now.whole;
  entry.run = sealedRun(key, entry, { on: true, level: now.level, kinds: now.kinds, until: now.until, lasts: now.lasts, ...rest, at, ...(always ? { always: true } : {}), ...(whole ? { whole: true } : {}),
    ...promptsWord(entry.run) });
  return true;
}
/* Her own word that prompts are `on` or off kept in `entry` at `at`, the rest of her commands as they were, only in an entry
 * the app's run keeps: on only beside her whole computer. → whether they are as asked. */
export function promptsSwitched(entry, person, on, at) {
  const now = runOf(entry, person);
  if (!entry.byApp || (on && !now.whole)) return !on;
  const word = on ? 'on' : 'off';
  if (now.promptsWord !== word) entry.run = { ...(entry.run ?? { on: false, at: null }), prompts: word, promptsAt: at };
  return true;
}
/* Her commands in `entry` forgotten, but for her own word on prompts. */
export function runForgotten(entry) {
  const word = promptsWord(entry.run);
  delete entry.run;
  if (word.prompts) entry.run = { on: false, at: null, ...word };
}
/* Her commands switched off in `entry` at `at`, kept plain: → whether they were on for `person`. */
export function runSwitchedOff(entry, person, at) {
  const was = runOf(entry, person).on;
  if (was || entry.run?.on !== false) entry.run = { on: false, at: was ? at : null, ...promptsWord(entry.run) };
  return was;
}

/* A switch of hers kept by its name in an entry (`verbs`, `tunnel`), on for `person` only as she switched it on there, its
 * record sealed as her commands' switch is. */
const switchSeal = (name, key, entry, { at }) => crypto.createHmac('sha256', key).update(JSON.stringify([name, entry.person, entry.machine ?? null, at])).digest('hex');
function switchAt(name, host, person) {
  const entry = readState()[host], v = entry?.[name], key = v?.on === true && entry.person === person ? keyFor(entry) : null;
  return !!key && typeof v.seal === 'string' && v.seal.length === 64 && crypto.timingSafeEqual(Buffer.from(switchSeal(name, key, entry, v)), Buffer.from(v.seal));
}
/* The switch `name` on or off for `person` at `host` by her act, at `at`: → whether it is as asked. */
function switched(name, host, person, on, at) {
  if (readState()[host]?.[name]?.on === on && switchAt(name, host, person) === on) return true;
  return changeAs(host, person, { gives: on }, (e) => {
    e.machine ??= newMachineId();
    e[name] = { on, at };
    if (on) e[name].seal = switchSeal(name, keyFor(e, { make: true }), e, e[name]);
  }) !== OTHER_PERSON;
}
/* Whether the atelier command goes through this computer's line at `host` as `person`. */
export const verbsAt = (host, person) => switchAt('verbs', host, person);
export const verbsSwitched = (host, person, on, at) => switched('verbs', host, person, on, at);
/* Whether ssh between this computer and hers may go through the private network the two share. */
export const tunnelAt = (host, person) => switchAt('tunnel', host, person);
export const tunnelSwitched = (host, person, on, at) => switched('tunnel', host, person, on, at);
/* This computer paired with `host` no longer, and what she switched on there gone with it. */
export const unpaired = (host) => changeEntry(host, (e) => { delete e.sealed; delete e.verbs; delete e.tunnel; delete e.own; });

/* `line` appended to the log, moved aside first past MACHINE_LOG_BYTES. */
function logged(line) {
  const file = logPath();
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  try { if (fs.statSync(file).size > MACHINE_LOG_BYTES) fs.renameSync(file, `${file}.1`); } catch {}
  fs.appendFileSync(file, JSON.stringify(line) + '\n', { mode: 0o600 });
}
/* The lines of the log for `host` that `pick` makes something of, newest first, at most `most`. */
function lastLogged(host, most, pick) {
  const lines = [];
  for (const file of [`${logPath()}.1`, logPath()]) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const l of text.split('\n')) {
      try {
        const x = JSON.parse(l), picked = x?.host === host ? pick(x) : null;
        if (picked) lines.push(picked);
      } catch {}
    }
  }
  return lines.slice(-most).reverse();
}

/* One line of the log: what was done, on which folder (null: what was refused named none), and
 * why when it was refused; the folder and the why, which may hold what the agent named, each one bounded line
 * (terminal-select.js outsideLine); `chars`, how many characters a program's words held (connect-says.js), never the words. */
export function logLine(host, did, folder, at, why, chars) {
  const place = typeof folder === 'string' ? outsideLine(folder, SAID_PATH_CHARS) : folder;
  logged({ at, host, did, folder: place, ...(why ? { why: outsideLine(why, SAID_HOST_CHARS) } : {}), ...(Number.isSafeInteger(chars) ? { chars } : {}) });
}

/* One line of the log for a command: what was done (RUN_DIDS), its working folder in its one form or null for the
 * machine's own, the command's words (a refused one with every character a screen hides made a space and cut to a line,
 * none for an empty one), who let it run, its exit, how it ended and how long it ran, and why it was refused; never what
 * it printed. */
export function runLine(host, { did, folder, command, by, exit, ended, ms, why }, at) {
  const words = did === 'run-refused' ? cutToLine(command) : command;
  logged({ at, host, did, folder: folder ?? null, ...(words ? { command: words } : {}), ...(by ? { by } : {}),
    ...(exit !== undefined ? { exit } : {}), ...(ended ? { ended } : {}), ...(ms !== undefined ? { ms } : {}), ...(why ? { why: outsideLine(why, SAID_HOST_CHARS) } : {}) });
}

/* One line of the log for a prompt of a program here to her agent as her (connect-prompts.js): `did` what became of it
 * (PROMPT_DIDS), `words` its first line as the caller made it safe to keep, none for an empty one, `chars` how many
 * characters it held, or its answer where it was answered, and why it was refused or not answered. */
const PROMPTED = 'agent-prompted';
export const promptLine = (host, { did, words, chars, why }, at) =>
  logged({ at, host, did: PROMPTED, folder: null, prompt: did, ...(words ? { words } : {}), chars, ...(why ? { why: outsideLine(why, SAID_HOST_CHARS) } : {}) });
/* Whether the log tells of a press of hers on the switch of prompts at a host. */
export const promptsPressed = (host) => lastLogged(host, 1, (x) => ['prompts-on', 'prompts-off'].includes(x.did)).length > 0;
/* What became of prompts lately at a host, newest first, at most `most`, as the machine's report says each: { at, did, words }. */
export const promptsLately = (host, most) => lastLogged(host, most, (x) => (x.did === PROMPTED && PROMPT_DIDS.includes(x.prompt) && typeof x.words === 'string' ? { at: x.at, did: x.prompt, words: x.words } : null));

/* A command's line of the log as her page reads it: the command, its folder where it had one, its exit and who let it
 * run where it ran, who had let it where it was stopped. */
const ranOf = (x) => ({ at: x.at, did: x.did, ...(typeof x.folder === 'string' ? { folder: x.folder } : {}), ...(typeof x.command === 'string' ? { command: x.command } : {}),
  ...(x.did === 'ran' ? { exit: Number.isSafeInteger(x.exit) ? x.exit : null, by: x.by } : {}), ...(x.did === 'run-stopped' ? { by: x.by } : {}) });

/* What was done lately at a host, newest first, at most `most` lines: only lines of a did the contract knows, so a line an
 * earlier version wrote never makes her report one the door refuses. */
export const lately = (host, most) => lastLogged(host, most, (x) => (!MACHINE_DIDS.includes(x.did) ? null
  : RUN_DIDS.includes(x.did) ? ranOf(x) : typeof x.folder === 'string' ? { at: x.at, did: x.did, folder: x.folder } : null));

/* The folder a door is made in on a system of sockets: one of its own, made at random under `base`, which only this user
 * may enter, so no one else can reach the door, take its name or read it; null when none could be made so. */
function doorFolder(base) {
  let made;
  try { made = fs.mkdtempSync(path.join(base, DOOR_FOLDER)); } catch { return null; }
  const st = fs.lstatSync(made);
  if (st.isDirectory() && !st.isSymbolicLink() && st.uid === process.getuid() && (st.mode & 0o077) === 0) return made;
  fs.rmSync(made, { recursive: true, force: true });
  return null;
}
const DOOR_FOLDER = 'atelier-door-', DOOR_SOCKET = 'door.sock';

/* Where this run's door may listen, tried in turn: a named pipe on Windows; else a socket in a folder of its own
 * (doorFolder) under the user's temporary folder, or under /tmp when that one's path would be too long for a socket. */
const doorsAt = () => (process.platform === 'win32' ? [() => ({ door: endpointAt(null), folder: null })]
  : [os.tmpdir(), '/tmp'].map((base) => () => { const folder = doorFolder(base); return folder && { door: endpointAt(folder, DOOR_SOCKET), folder }; }));

const listened = (server, at) => new Promise((ok) => {
  const failed = () => ok(false);
  server.once('error', failed);
  server.listen(at, () => { server.removeListener('error', failed); ok(true); });
});

/**
 * This run's door: → { token, door, folder, close() }, the token made at random, the door answering it to whoever connects
 * and then hanging up (one who hangs up first is no error), `folder` its own folder only this user may enter (null for a
 * named pipe, which only proves that it knows the token, to one who proved the same); it never keeps the process alive, and `close` ends it and removes its folder. Throws when no door could be
 * opened.
 */
export async function openDoor() {
  const token = crypto.randomBytes(MACHINE_TOKEN_BYTES).toString('hex');
  for (const at of doorsAt()) {
    const place = at();
    if (!place) continue;
    const server = net.createServer(admitting(place.door, token, isPipe(place.door) ? (c) => c.end() : (c) => { c.on('error', () => {}); c.end(token); }));
    const gone = () => { if (place.folder) fs.rmSync(place.folder, { recursive: true, force: true }); };
    if (!(await listened(server, place.door))) { gone(); continue; }
    server.unref();
    return { token, door: place.door, folder: place.folder, close: () => { server.close(); gone(); } };
  }
  throw new Error('no local door could be opened for this run');
}

/* Whether the run kept as `record` ({ token, door }) still runs: its door answers its token, or proves that it knows it,
 * within MACHINE_DOOR_MS. */
export function answers(record) {
  if (typeof record?.token !== 'string' || typeof record?.door !== 'string') return Promise.resolve(false);
  if (isPipe(record.door)) return reached(record.door, record.token).then((c) => { c?.destroy(); return c !== null; });
  return new Promise((resolve) => {
    let got = '';
    const c = net.connect(record.door);
    const done = (v) => { clearTimeout(timer); c.destroy(); resolve(v); };
    const timer = setTimeout(() => done(false), MACHINE_DOOR_MS);
    c.setEncoding('utf8');
    c.on('data', (d) => { got += d; if (got.length >= record.token.length) done(got === record.token); });
    c.on('end', () => done(got === record.token));
    c.on('error', () => done(false));
  });
}

/* The socket of a run's door for streams up, in the run's door folder, its name no longer than the run's own door's. */
export const WORK_SOCKET = 'work.sock';
/* The run's door for streams up as its record keeps it, only where it is WORK_SOCKET in the folder of the run's own door, or a pipe as that door is; else null. */
const besideDoor = (work, door) => (isPipe(door) ? isPipe(work) : path.basename(work) === WORK_SOCKET && path.dirname(work) === path.dirname(door));
export const workOf = (running) => (typeof running?.work === 'string' && typeof running.door === 'string' && besideDoor(running.work, running.door) ? running.work : null);

/**
 * One ask of the run the app started that holds the line at `host`, at its door: `ask` = { ask, … } as connect.js answers
 * them. → its answer, or null where no such run holds it.
 */
export async function askRun(host, ask) {
  const running = readState()[host]?.running, work = workOf(running);
  const c = work && (await answers(running)) ? await reached(work, running.token) : null;
  if (!c) return null;
  return new Promise((done) => {
    let got = '';
    c.setEncoding('utf8');
    c.on('data', (d) => { got += d; });
    c.on('error', () => done(null));
    c.on('close', () => { let said = null; try { said = JSON.parse(got); } catch {} done(isEntry(said) ? said : null); });
    c.write(`${JSON.stringify({ ...ask, token: running.token })}\n`);
  });
}

/* The hosts this computer is paired with: its entry there is marked `sealed`, from her approval of this computer until
 * atelier connect logout or the app's Disconnect. A Pause, the app quit, a run that ended or a line that is down leave it. */
export const pairedHosts = (state = readState()) => Object.keys(state).filter((host) => state[host]?.sealed === true);

/* The hosts whose run holds this computer's sealed line now: kept as `running`, the door taken, and still running (answers). */
export async function heldHosts(state = readState()) {
  const held = await Promise.all(Object.entries(state).map(async ([host, e]) => (e?.running?.sealed === true && (await answers(e.running)) ? host : null)));
  return held.filter(Boolean);
}

/* The host a verb that works only through this computer's line acts on, by the one rule (session.js resolveHost): --host or
 * ATELIER_HOST, else the one host whose run holds the line now (heldHosts); none: `fail(none, 1)`, `none` the verb's own
 * sentence. */
export async function lineHost(flagHost, fail, none) {
  const held = flagHost || process.env.ATELIER_HOST ? [] : await heldHosts();
  return resolveHost(flagHost, fail, { paired: () => held, pairedAt: 'atelier connect holds this computer\'s line at', unpaired: () => fail(none, 1) });
}

/* The run kept at `field` ('running' or 'waiting') of the host's entry while it still runs (answers), else null. */
export async function liveAt(host, field) {
  const r = readState()[host]?.[field];
  return r && (await answers(r)) ? r : null;
}

/**
 * `field` of the host's entry claimed for `record` ({ token, door, … }) in one step: only when the run kept there does
 * not run (answers), checked again under the lock to be the run looked at, so two starts never both pass; `change(entry)`
 * is done in that same step. → true when claimed, false when a run holds it.
 */
export async function claim(host, field, record, change = () => {}) {
  for (;;) {
    const seen = readState()[host]?.[field] ?? null;
    if (seen && seen.token !== record.token && (await answers(seen))) return false;
    const won = changeEntry(host, (e) => {
      if ((e[field]?.token ?? null) !== (seen?.token ?? null)) return false;
      e[field] = record;
      change(e);
      return true;
    });
    if (won) return true;
  }
}
