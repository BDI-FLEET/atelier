/* atelier connect · what a connected machine keeps, beside its sign-in (session.js credentialsDir), readable by its
 * user alone:
 *
 *   machine.json   per host: { machine, key, keyFor, door, computer, person, allowed: [{ folder, kind, at, ask?, until? }],
 *                  seen: { <order id>: <ms> }, chats?: { on, at }, run?: { on, level, kinds, until, lasts, at, always?, seal },
 *                  sessions?: { on, at }, sessionsOffer?: { agent, reads? }, sessionsWord?: { level, reach, lasts, at, seal },
 *                  tasks?: { on, at, seal? }, tasksWord?: { level, lasts, at, seal }, tasksOffer?: { agent, here? },
 *                  running?: { token, door, pid, since, connected, agent, off?, background? }, waiting?: { token, door,
 *                  pid, since }, a background waiting to take the line, offAt?, when an off last ended it, seal,
 *                  broken?, set where a seal did not check }
 *   seal.key       the key the entries and her commands' switch are sealed with, made the first time one is sealed
 *   task-ends.json per host: the ends of tasks not yet handed up to its computer, each { id, outcome, project, by?,
 *                  session?, answer?, hidden?, cut?, why?, person, at, seal }: what the contract's TaskOver says and
 *                  whose and when, never the task's words; sealed one by one with seal.key, so an edited or forged end
 *                  reads as none; at most TASK_ENDS_KEPT a host, none older than TASK_END_KEPT_MS, each removed once
 *                  handed up
 *   connect.log    one JSON line for each thing done: { at, host, did, folder, why? }, a line whose folder is null left
 *                  out of what is reported, and a list of her chats (DID_WITHOUT_FOLDER) kept with none; a command's
 *                  line (runLine) { at, host, did, folder, command, by?, exit?, ended?, ms?, why? }, never what it
 *                  printed; past MACHINE_LOG_BYTES it is moved to connect.log.1 and a new one starts
 *
 * `machine` is made once at random and kept; `key` is the kernel's public key the host gave this sign-in (`keyFor`);
 * `allowed` are the folders she allowed: always until removed, once until `until` or until its computer says the ask
 * is over, never past the run that obeyed it. `chats` is her switch for her Claude chats: on only once she switched it
 * on and the line checked it, or she opened them at the terminal as the run started, for the person signed in, and
 * open as given across runs and restarts until she closes them (her switch, atelier connect chats off), or another
 * person or another key of the system's takes this computer; `at` when it last changed. `run` is her switch for
 * commands, her level and the kinds she allowed always: on only as she switched it on by typing this computer's name at
 * a terminal here, sealed then with seal.key, so an edit of this file never turns it on, raises its level or adds a kind
 * (a record that does not check reads as off); its off is kept plain, and closes it whoever writes it. Allow everything
 * for an hour lasts until `until` and only while the run that held the line when she set it (`lasts`, its token) still
 * holds it; allow everything kept always (`always`, with no `until` and no `lasts`) lasts across runs until she changes
 * her level, turns commands off, or another person or another key of the system's takes this computer. `always` is
 * sealed by its name and only where held, so the seal of a record written before it still checks.
 * `sessions` is her switch for the door to her running Claude Code sessions, opened only by her at a terminal here, on
 * her own entry, and open as given across runs and restarts until she closes it (at a terminal here, on her page), a run
 * that did not do as told, her computer no longer offering it, another person, another key of the system's or another
 * computer of hers, atelier connect logout or a sign-in crossed out; `sessionsOffer` says
 * her computer offered that door at its last joining, the agent's name then, which the setup at a terminal asks by before
 * the line opens, and `reads` where that computer read the door's later words and took this machine's own word.
 * `sessionsWord` is her standing word for that door: her level (the contract's DOOR_LEVELS) and her reach (DOOR_REACHES),
 * set only by her at a terminal here, sealed then with seal.key as her commands are, so an edit of this file never sets
 * or raises it (a record that does not check reads as Ask me each time and the sessions she marked), lowered from her
 * page as it comes; `lasts` the run that held the line when she set it, whose end ends it, none for `always`. It lives
 * only inside an open door: closing the door, wherever, removes it.
 * `tasks` is her switch for tasks, each a new Claude Code session started here as her: on only as she switched it on by
 * typing this computer's name at a terminal here, sealed then with seal.key as her commands are, so an edit of this file
 * never turns it on (a record that does not check reads as off); its off is kept plain, and closes it whoever writes it;
 * it lasts across runs until she switches it off, as commands do. `tasksWord` is her standing word for tasks, her level
 * (the contract's TASK_LEVELS), set only by her at a terminal here, sealed as her standing word for the door is, lowered
 * from her page as it comes, `lasts` the run that held the line when she set it, none for `always`; it lives only while
 * tasks are on: switching them off, wherever, removes it. `tasksOffer` says her computer offered tasks at its last
 * joining, the agent's name then, which the setup at a terminal asks by, and `here` where that joining took this
 * machine's own word, so her standing word for them can count.
 * The fields that decide whom this computer trusts and what it obeys (SEALED: the kernel's key and whose sign-in it is
 * for, the door's path, her computer, the orders seen, her commands, the door to her running sessions and its offer),
 * with the host, the person and the machine's id, are sealed together, with whether it is broken, with seal.key at
 * every write, every entry once a seal was made, and checked at every read: an entry whose seal does not check, or that has none once seal.key is there,
 * reads as holding none of them and as `broken`, so the line takes no key by itself (connect-line.js kernelKey ends
 * as for a changed key until she takes it at a terminal), pins no computer and runs nothing. An entry kept before
 * any seal was made (no seal.key, no seal) is taken as it is and sealed at its next write. The folders allowed, her
 * chats, the line's runs and the mark that this computer took the door (`sealed`) lie outside the seal: an edit of
 * them only closes, or, for `sealed`, sends this computer to the door alone. What the seal protects
 * against: a rewrite of this file by something that does not also make the seal, a hand edit, another program's
 * careless write, a file put back from elsewhere. What it does not: any program running as this user, which can read
 * seal.key as atelier does and seal what it likes. What keeps a command away from both files is the wall, which
 * denies atelier's own folders (machine-wall.js).
 * machine.json is written whole through a temp file renamed into place, under a lock every writer takes, so a folder
 * forgotten or her chats closed in one terminal is never lost to a write in another.
 *
 * Which run holds the line, or waits for it, is read from the run itself, never from a pid nor a clock: each run opens a
 * door (openDoor), a local socket in a folder of its own only its user may enter (a named pipe on Windows) only it
 * listens on, which answers a token made at random and is gone with the run; `running` and `waiting` keep the token and
 * the door, and a run kept there still runs only while its door answers its token (answers). The line is claimed in one
 * step (claim).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { credentialsDir } from './session.js';
import { newMachineId, DID_WITHOUT_FOLDER, RUN_DIDS, RUN_LEVELS, RUN_LEVEL_START, DOOR_LEVELS, DOOR_LEVEL_START, DOOR_REACHES, DOOR_REACH_START, TASK_LEVELS, TASK_LEVEL_START, cutToLine } from './machine.js';
import { outsideLine } from './terminal-select.js';
import { ownForm } from './connect-folders.js';
import { SAID_PATH_CHARS, SAID_HOST_CHARS, MACHINE_LOG_BYTES, MACHINE_LOCK_STALE_MS, MACHINE_LOCK_TRY_MS, MACHINE_TOKEN_BYTES, MACHINE_DOOR_MS, RUN_SEAL_KEY_BYTES, TASK_ENDS_KEPT, TASK_END_KEPT_MS } from './limits.js';

export const statePath = () => path.join(credentialsDir(), 'machine.json');
export const logPath = () => path.join(credentialsDir(), 'connect.log');
export const sealKeyPath = () => path.join(credentialsDir(), 'seal.key');
export const taskEndsPath = () => path.join(credentialsDir(), 'task-ends.json');
const lockPath = () => `${statePath()}.lock`;

/* The fields of an entry sealed together (connect-state.js header). The first are sealed by their place, held or not;
 * the later ones by their name and only where the entry holds one, so the seal of an entry written by a version that
 * did not know a later field still checks, and a later field added or changed by hand does not. */
const SEALED_BY_PLACE = Object.freeze(['key', 'keyFor', 'door', 'computer', 'seen', 'run']);
const SEALED_BY_NAME = Object.freeze(['sessions', 'sessionsOffer', 'sessionsWord', 'tasks', 'tasksWord', 'tasksOffer']);
export const SEALED = Object.freeze([...SEALED_BY_PLACE, ...SEALED_BY_NAME]);
const isEntry = (e) => !!e && typeof e === 'object' && !Array.isArray(e);
const entrySeal = (key, host, e) => crypto.createHmac('sha256', key)
  .update(JSON.stringify([host, e.person ?? null, e.machine ?? null, e.broken ?? null, ...SEALED_BY_PLACE.map((f) => e[f] ?? null),
    ...SEALED_BY_NAME.filter((f) => (e[f] ?? null) !== null).map((f) => [f, e[f]])])).digest('hex');
const sealChecks = (key, host, e) => typeof e.seal === 'string' && e.seal.length === 64
  && crypto.timingSafeEqual(Buffer.from(entrySeal(key, host, e)), Buffer.from(e.seal));

/* The entry at `host` as it may be read: as kept where its seal checks, or where no seal was ever made and it has
 * none; else without any sealed field, and broken. */
function checked(key, host, e) {
  if (key ? sealChecks(key, host, e) : e.seal === undefined) return;
  for (const f of SEALED) delete e[f];
  delete e.seal;
  e.broken = true;
}

export function readState() {
  let s;
  try { s = JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return {}; }
  if (!isEntry(s)) return {};
  const key = sealKey();
  for (const [host, e] of Object.entries(s)) if (isEntry(e)) checked(key, host, e);
  return s;
}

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

/* `change(entry, state)` on the host's entry, under the lock, then the file written whole; answers what `change` answered. */
export function changeEntry(host, change) {
  lock();
  try {
    const state = readState();
    const entry = state[host] && typeof state[host] === 'object' ? state[host] : (state[host] = {});
    const answer = change(entry, state);
    for (const [at, e] of Object.entries(state)) if (isEntry(e)) e.seal = entrySeal(sealKey({ make: true }), at, e);
    const file = statePath(), tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });
    fs.chmodSync(tmp, 0o600);
    fs.renameSync(tmp, file);
    return answer;
  } finally { unlock(); }
}

/* Whether `entry` is `person`'s: the person the line at its host was last signed in as, or no one yet. */
export const isOwn = (entry, person) => entry?.person === undefined || entry.person === person;

/* What an act that would give on another person's entry answers: nothing was changed. */
export const OTHER_PERSON = Symbol('another person');

/**
 * `change(entry)` as `person`'s act on the host's entry, under the lock, the one road of every act of a person on it:
 * one that `gives` (a folder allowed, her chats opened) is done only on her own entry (isOwn), which it makes hers when it
 * was no one's, and on another person's entry changes nothing and answers OTHER_PERSON; one that only closes (a folder
 * taken back or forgotten, her chats closed, an ask over) is done whoever's entry it is, since closing reads nothing.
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

/* Her switch `which` ('chats' or 'sessions') at a host for `person`: { on, at }, closed for anyone else and when nothing is kept. */
function switchAt(host, person, which) {
  const e = readState()[host], s = e?.[which];
  return e && e.person === person && s?.on === true ? { on: true, at: s.at ?? null } : { on: false, at: s?.at ?? null };
}
/* Her switch `which` closed in `entry` at `at`, said whether it was open. */
function switchClosed(entry, which, at) {
  const was = entry[which]?.on === true;
  if (was || !entry[which]) entry[which] = { on: false, at: was ? at : null };
  return was;
}

/* Her Claude chats at a host for `person`, closed in `entry`, opened in `entry`. */
export const chatsAt = (host, person) => switchAt(host, person, 'chats');
export const chatsClosed = (entry, at) => switchClosed(entry, 'chats', at);
export const chatsOpened = (entry, at) => { entry.chats = { on: true, at }; };

/* The key the entries and her commands' switch are sealed with, or null where none was made; `make` makes one where
 * there is none. */
function sealKey({ make = false } = {}) {
  try { const k = fs.readFileSync(sealKeyPath()); if (k.length === RUN_SEAL_KEY_BYTES) return k; } catch {}
  if (!make) return null;
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  const k = crypto.randomBytes(RUN_SEAL_KEY_BYTES), tmp = `${sealKeyPath()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, k, { mode: 0o600 });
  fs.renameSync(tmp, sealKeyPath());
  return k;
}
const sealOf = (key, entry, r) => crypto.createHmac('sha256', key)
  .update(JSON.stringify([entry.person, entry.machine ?? null, r.on, r.level, r.kinds, r.until, r.lasts, r.at, ...(r.always === true ? [['always', true]] : []),
    ...(r.whole === true ? [['whole', true]] : [])])).digest('hex');
const sealed = (key, entry, r) => typeof r.seal === 'string' && r.seal.length === 64 && crypto.timingSafeEqual(Buffer.from(sealOf(key, entry, r)), Buffer.from(r.seal));
const isRecord = (r) => r.on === true && RUN_LEVELS.includes(r.level) && Array.isArray(r.kinds) && r.kinds.every((k) => typeof k === 'string')
  && (r.until === null || Number.isFinite(r.until)) && (r.lasts === null || typeof r.lasts === 'string') && typeof r.at === 'string'
  && (r.always === undefined || (r.always === true && r.level === 'everything' && r.until === null && r.lasts === null))
  && (r.whole === undefined || (r.whole === true && r.level === 'unwalled'));

/* Her commands at a host for `person` as kept in `entry`: { on, level, kinds, until, lasts, always, whole, at } (`whole`,
 * beside the level `unwalled` alone: the whole computer, nothing asked, as the Atelier app's Connect sets it), read as off for
 * anyone else, where nothing is kept, and wherever the record does not check against seal.key. */
export function runOf(entry, person) {
  const r = entry?.run, off = { on: false, level: RUN_LEVEL_START, kinds: [], until: null, lasts: null, always: false, whole: false, at: typeof r?.at === 'string' ? r.at : null };
  if (!entry || entry.person !== person || !r || typeof r !== 'object' || !isRecord(r)) return off;
  const key = sealKey();
  return key && sealed(key, entry, r) ? { on: true, level: r.level, kinds: [...r.kinds], until: r.until, lasts: r.lasts, always: r.always === true, whole: r.whole === true, at: r.at } : off;
}
export const runAt = (host, person) => runOf(readState()[host], person);

/* Her commands switched on in `entry` at `at`, by her typing this computer's name at a terminal here alone: at Ask every
 * time, no kind kept, sealed with seal.key, made now where there is none. Only on her own entry (changeAs gives). */
export function runSwitchedOn(entry, at) {
  const r = { on: true, level: RUN_LEVEL_START, kinds: [], until: null, lasts: null, at };
  entry.run = { ...r, seal: sealOf(sealKey({ make: true }), entry, r) };
}
/* Her commands, still on, given `change` ({ level?, until?, lasts?, kinds?, always? }) at `at`, sealed again; nothing
 * changed where they are off. A change that names a level keeps allow everything always only where it says `always`
 * itself; one that names none keeps it as it was. → whether they were changed. */
export function runChanged(entry, person, change, at) {
  const now = runOf(entry, person), key = sealKey();
  if (!now.on || !key) return false;
  const { always: kept, whole: wide, ...rest } = change, always = 'level' in change ? kept === true : now.always, whole = 'level' in change ? wide === true : now.whole;
  const r = { on: true, level: now.level, kinds: now.kinds, until: now.until, lasts: now.lasts, ...rest, at, ...(always ? { always: true } : {}), ...(whole ? { whole: true } : {}) };
  entry.run = { ...r, seal: sealOf(key, entry, r) };
  return true;
}
/* Her commands switched off in `entry` at `at`, kept plain: → whether they were on for `person`. */
export function runSwitchedOff(entry, person, at) {
  const was = runOf(entry, person).on;
  if (was || entry.run?.on !== false) entry.run = { on: false, at: was ? at : null };
  return was;
}

/* The door to her running Claude Code sessions at a host for `person`, closed in `entry` with her standing word gone, opened in `entry`. */
export const sessionsAt = (host, person) => switchAt(host, person, 'sessions');
export const sessionsClosed = (entry, at) => { delete entry.sessionsWord; return switchClosed(entry, 'sessions', at); };
export const sessionsOpened = (entry, at) => { entry.sessions = { on: true, at }; };
/* What her computer said of the door to her running sessions at its last joining with `person`: { agent, reads } where
 * it offered it, `reads` whether it read the door's later words and took this machine's own word, else null. */
export function sessionsOffered(host, person) {
  const e = readState()[host], offer = e?.sessionsOffer;
  return e?.person === person && offer && typeof offer.agent === 'string' ? { agent: offer.agent, reads: offer.reads === true } : null;
}

/* Her standing word as it starts and as it reads wherever it was not set or does not check. */
const WORD_START = Object.freeze({ level: DOOR_LEVEL_START, reach: DOOR_REACH_START, lasts: null, at: null });
const wordSealOf = (key, entry, w) => crypto.createHmac('sha256', key)
  .update(JSON.stringify(['sessions-word', entry.person, entry.machine ?? null, w.level, w.reach, w.lasts, w.at])).digest('hex');
const isWord = (w) => !!w && typeof w === 'object' && DOOR_LEVELS.includes(w.level) && DOOR_REACHES.includes(w.reach)
  && (w.lasts === null || typeof w.lasts === 'string') && typeof w.at === 'string' && typeof w.seal === 'string' && w.seal.length === 64;

/* Her standing word in `entry` for `person`: { level, reach, lasts, at } as she set it, while the door is open and the
 * record checks against seal.key; else the start, for anyone else, where nothing is kept and wherever it does not check. */
export function sessionsWordOf(entry, person) {
  const w = entry?.sessionsWord;
  if (!entry || entry.person !== person || entry.sessions?.on !== true || !isWord(w)) return { ...WORD_START };
  const key = sealKey();
  return key && crypto.timingSafeEqual(Buffer.from(wordSealOf(key, entry, w)), Buffer.from(w.seal)) ? { level: w.level, reach: w.reach, lasts: w.lasts, at: w.at } : { ...WORD_START };
}
export const sessionsWordAt = (host, person) => sessionsWordOf(readState()[host], person);
/* Her standing word set in `entry` at `at`, by her at a terminal here alone, only while the door is open there: kept
 * sealed with seal.key, made now where there is none, `lasts` the run holding the line, none for `always`; the start
 * itself keeps no record. Only on her own entry (changeAs gives). → whether it is kept. */
export function sessionsWordSet(entry, { level, reach }, lasts, at) {
  if (entry.sessions?.on !== true || !DOOR_LEVELS.includes(level) || !DOOR_REACHES.includes(reach)) return false;
  if (level === DOOR_LEVEL_START && reach === DOOR_REACH_START) { delete entry.sessionsWord; return true; }
  const w = { level, reach, lasts: level === 'always' ? null : lasts, at };
  entry.sessionsWord = { ...w, seal: wordSealOf(sealKey({ make: true }), entry, w) };
  return true;
}
/* Her standing word lowered in `entry` for `person` at `at` by `change` ({ level?, reach? }), each only to its start;
 * sealed again, or removed where both are at their start; what stays of an `always` then lasts only while `lasts`, the
 * run holding the line now, holds it. → whether anything was lowered. */
export function sessionsWordLowered(entry, person, change, lasts, at) {
  const now = sessionsWordOf(entry, person);
  const level = change.level === DOOR_LEVEL_START ? DOOR_LEVEL_START : now.level, reach = change.reach === DOOR_REACH_START ? DOOR_REACH_START : now.reach;
  if (level === now.level && reach === now.reach) return false;
  return sessionsWordSet(entry, { level, reach }, now.lasts ?? lasts, at);
}
/* Her standing word in `entry` ended where it lasts only while the run that held the line when she set it holds it and
 * that run is not `token`'s, the door left as it is: → whether it ended. */
export function sessionsWordLapsed(entry, token) {
  const w = entry.sessionsWord;
  if (!w || typeof w !== 'object' || w.lasts === null || w.lasts === token) return false;
  delete entry.sessionsWord;
  return true;
}

/* Her tasks at a host for `person` as kept in `entry`: { on, at }, read as off for anyone else, where nothing is kept, and
 * wherever the record does not check against seal.key. */
const tasksSealOf = (key, entry, t) => crypto.createHmac('sha256', key).update(JSON.stringify(['tasks', entry.person, entry.machine ?? null, t.on, t.at])).digest('hex');
export function tasksOf(entry, person) {
  const t = entry?.tasks, off = { on: false, at: typeof t?.at === 'string' ? t.at : null };
  if (!entry || entry.person !== person || !t || t.on !== true || typeof t.at !== 'string' || typeof t.seal !== 'string' || t.seal.length !== 64) return off;
  const key = sealKey();
  return key && crypto.timingSafeEqual(Buffer.from(tasksSealOf(key, entry, t)), Buffer.from(t.seal)) ? { on: true, at: t.at } : off;
}
export const tasksAt = (host, person) => tasksOf(readState()[host], person);
/* Her tasks switched on in `entry` at `at`, by her typing this computer's name at a terminal here alone: sealed with
 * seal.key, made now where there is none, at Ask me each time. Only on her own entry (changeAs gives). */
export function tasksSwitchedOn(entry, at) {
  const t = { on: true, at };
  entry.tasks = { ...t, seal: tasksSealOf(sealKey({ make: true }), entry, t) };
  delete entry.tasksWord;
}
/* Her tasks switched off in `entry` at `at`, kept plain, her standing word for them with it: → whether they were on for `person`. */
export function tasksSwitchedOff(entry, person, at) {
  const was = tasksOf(entry, person).on;
  if (was || entry.tasks?.on !== false) entry.tasks = { on: false, at: was ? at : null };
  delete entry.tasksWord;
  return was;
}
/* Her tasks and her standing word for them forgotten in `entry`: wherever another person, another system's key or another computer of hers takes this one. */
export const tasksForgotten = (entry) => { delete entry.tasks; delete entry.tasksWord; delete entry.tasksOffer; };
/* What her computer said of tasks at its last joining with `person`: { agent, here } where it offered them, else null. */
export function tasksOffered(host, person) {
  const e = readState()[host], offer = e?.tasksOffer;
  return e?.person === person && offer && typeof offer.agent === 'string' ? { agent: offer.agent, here: offer.here === true } : null;
}

/* Her standing word for tasks as it starts and as it reads wherever it was not set or does not check. */
const TASKS_WORD_START = Object.freeze({ level: TASK_LEVEL_START, lasts: null, at: null });
const tasksWordSealOf = (key, entry, w) => crypto.createHmac('sha256', key)
  .update(JSON.stringify(['tasks-word', entry.person, entry.machine ?? null, w.level, w.lasts, w.at])).digest('hex');
const isTasksWord = (w) => !!w && typeof w === 'object' && TASK_LEVELS.includes(w.level) && (w.lasts === null || typeof w.lasts === 'string') && typeof w.at === 'string'
  && typeof w.seal === 'string' && w.seal.length === 64;
/* Her standing word for tasks in `entry` for `person`: { level, lasts, at } as she set it, while tasks are on and the
 * record checks against seal.key; else the start. */
export function tasksWordOf(entry, person) {
  const w = entry?.tasksWord;
  if (!tasksOf(entry, person).on || !isTasksWord(w)) return { ...TASKS_WORD_START };
  const key = sealKey();
  return key && crypto.timingSafeEqual(Buffer.from(tasksWordSealOf(key, entry, w)), Buffer.from(w.seal)) ? { level: w.level, lasts: w.lasts, at: w.at } : { ...TASKS_WORD_START };
}
export const tasksWordAt = (host, person) => tasksWordOf(readState()[host], person);
/* Her standing word for tasks set in `entry` for `person` at `at`, by her at a terminal here alone, only while tasks are
 * on: sealed with seal.key, `lasts` the run holding the line, none for `always`; the start keeps no record. Only on her
 * own entry (changeAs gives). → whether it is kept. */
export function tasksWordSet(entry, person, level, lasts, at) {
  if (!tasksOf(entry, person).on || !TASK_LEVELS.includes(level)) return false;
  if (level === TASK_LEVEL_START) { delete entry.tasksWord; return true; }
  const w = { level, lasts: level === 'always' ? null : lasts, at };
  entry.tasksWord = { ...w, seal: tasksWordSealOf(sealKey({ make: true }), entry, w) };
  return true;
}
/* Her standing word for tasks lowered in `entry` for `person` to its start: → whether it was above it. */
export function tasksWordLowered(entry, person) {
  if (tasksWordOf(entry, person).level === TASK_LEVEL_START) return false;
  delete entry.tasksWord;
  return true;
}

/* The fields of a task's end kept (the contract's TaskOver), in the order they are sealed. */
const TASK_END_FIELDS = Object.freeze(['id', 'outcome', 'project', 'by', 'session', 'answer', 'hidden', 'cut', 'why']);
const taskEndSealOf = (key, host, x) => crypto.createHmac('sha256', key)
  .update(JSON.stringify(['task-end', host, x.person ?? null, ...TASK_END_FIELDS.map((f) => x[f] ?? null), x.at ?? null])).digest('hex');
const taskEndChecks = (key, host, x) => isEntry(x) && typeof x.seal === 'string' && x.seal.length === 64 && typeof x.at === 'string'
  && crypto.timingSafeEqual(Buffer.from(taskEndSealOf(key, host, x)), Buffer.from(x.seal));
function taskEndsRead() {
  try { const all = JSON.parse(fs.readFileSync(taskEndsPath(), 'utf8')); return isEntry(all) ? all : {}; } catch { return {}; }
}
/* The ends kept at `host` that check against seal.key and are within TASK_END_KEPT_MS of `now`, oldest first. */
function taskEndsChecked(all, host, key, now) {
  const kept = Array.isArray(all[host]) ? all[host] : [];
  return key ? kept.filter((x) => taskEndChecks(key, host, x) && now - Date.parse(x.at) <= TASK_END_KEPT_MS) : [];
}
function taskEndsWritten(all) {
  const file = taskEndsPath(), tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}
const endOf = (x) => Object.fromEntries(TASK_END_FIELDS.filter((f) => x[f] !== undefined).map((f) => [f, x[f]]));
/* The ends of tasks kept at `host` for `person` (the contract's TaskOver each), oldest first: only those that check. */
export function taskEndsAt(host, person, now) {
  return taskEndsChecked(taskEndsRead(), host, sealKey(), now).filter((x) => x.person === person).map(endOf);
}
/* The end of a task (TaskOver) kept at `host` for `person` at `now`, sealed, in place of one of its id, the oldest
 * dropped past TASK_ENDS_KEPT and every one past TASK_END_KEPT_MS. */
export function taskEndKept(host, person, end, now) {
  lock();
  try {
    const all = taskEndsRead(), key = sealKey({ make: true });
    const x = { ...endOf(end), person, at: new Date(now).toISOString() };
    x.seal = taskEndSealOf(key, host, x);
    all[host] = [...taskEndsChecked(all, host, key, now).filter((k) => k.id !== x.id), x].slice(-TASK_ENDS_KEPT);
    taskEndsWritten(all);
  } finally { unlock(); }
}
/* The end of the task `id` kept at `host` removed, once handed up. */
export function taskEndTaken(host, id) {
  lock();
  try {
    const all = taskEndsRead();
    if (!Array.isArray(all[host]) || !all[host].some((x) => x?.id === id)) return;
    all[host] = all[host].filter((x) => x?.id !== id);
    if (!all[host].length) delete all[host];
    taskEndsWritten(all);
  } finally { unlock(); }
}

/* One line of the log: what was done, on which folder (null: what was refused named none; none for DID_WITHOUT_FOLDER), and
 * why when it was refused; the folder and the why, which may hold what the agent named, each one bounded line
 * (terminal-select.js outsideLine). */
export function logLine(host, did, folder, at, why) {
  const file = logPath();
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  try { if (fs.statSync(file).size > MACHINE_LOG_BYTES) fs.renameSync(file, `${file}.1`); } catch {}
  const place = typeof folder === 'string' ? outsideLine(folder, SAID_PATH_CHARS) : folder;
  fs.appendFileSync(file, JSON.stringify({ at, host, did, folder: place, ...(why ? { why: outsideLine(why, SAID_HOST_CHARS) } : {}) }) + '\n', { mode: 0o600 });
}

/* One line of the log for a command: what was done (RUN_DIDS), its working folder in its one form or null for the
 * machine's own, the command's words (a refused one with every character a screen hides made a space and cut to a line,
 * none for an empty one), who let it run, its exit, how it ended and how long it ran, and why it was refused; never what
 * it printed. */
export function runLine(host, { did, folder, command, by, exit, ended, ms, why }, at) {
  const file = logPath();
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  try { if (fs.statSync(file).size > MACHINE_LOG_BYTES) fs.renameSync(file, `${file}.1`); } catch {}
  const words = did === 'run-refused' ? cutToLine(command) : command;
  fs.appendFileSync(file, JSON.stringify({ at, host, did, folder: folder ?? null, ...(words ? { command: words } : {}), ...(by ? { by } : {}),
    ...(exit !== undefined ? { exit } : {}), ...(ended ? { ended } : {}), ...(ms !== undefined ? { ms } : {}), ...(why ? { why: outsideLine(why, SAID_HOST_CHARS) } : {}) }) + '\n', { mode: 0o600 });
}

/* A command's line of the log as her page reads it: the command, its folder where it had one, its exit and who let it
 * run where it ran, who had let it where it was stopped. */
const ranOf = (x) => ({ at: x.at, did: x.did, ...(typeof x.folder === 'string' ? { folder: x.folder } : {}), ...(typeof x.command === 'string' ? { command: x.command } : {}),
  ...(x.did === 'ran' ? { exit: Number.isSafeInteger(x.exit) ? x.exit : null, by: x.by } : {}), ...(x.did === 'run-stopped' ? { by: x.by } : {}) });

/* What was done lately at a host, newest first, at most `most` lines. */
export function lately(host, most) {
  const lines = [];
  for (const file of [`${logPath()}.1`, logPath()]) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const l of text.split('\n')) {
      try {
        const x = JSON.parse(l);
        if (x && x.host === host && RUN_DIDS.includes(x.did)) lines.push(ranOf(x));
        else if (x && x.host === host && x.did === DID_WITHOUT_FOLDER) lines.push({ at: x.at, did: x.did });
        else if (x && x.host === host && typeof x.folder === 'string') lines.push({ at: x.at, did: x.did, folder: x.folder });
      } catch {}
    }
  }
  return lines.slice(-most).reverse();
}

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
const doorsAt = (token) => (process.platform === 'win32' ? [() => ({ door: `\\\\.\\pipe\\atelier-${token}` })]
  : [os.tmpdir(), '/tmp'].map((base) => () => { const folder = doorFolder(base); return folder && { door: path.join(folder, DOOR_SOCKET), folder }; }));

const listened = (server, at) => new Promise((ok) => {
  const failed = () => ok(false);
  server.once('error', failed);
  server.listen(at, () => { server.removeListener('error', failed); ok(true); });
});

/**
 * This run's door: → { token, door, close() }, the token made at random, the door answering it to whoever connects and
 * then hanging up (one who hangs up first is no error); it never keeps the process alive, and `close` ends it and
 * removes its folder. Throws when no door could be opened.
 */
export async function openDoor() {
  const token = crypto.randomBytes(MACHINE_TOKEN_BYTES).toString('hex');
  const server = net.createServer((c) => { c.on('error', () => {}); c.end(token); });
  for (const at of doorsAt(token)) {
    const place = at();
    if (!place) continue;
    const gone = () => { if (place.folder) fs.rmSync(place.folder, { recursive: true, force: true }); };
    if (!(await listened(server, place.door))) { gone(); continue; }
    server.unref();
    return { token, door: place.door, close: () => { server.close(); gone(); } };
  }
  throw new Error('no local door could be opened for this run');
}

/* Whether the run kept as `record` ({ token, door }) still runs: its door answers its token within MACHINE_DOOR_MS. */
export function answers(record) {
  if (typeof record?.token !== 'string' || typeof record?.door !== 'string') return Promise.resolve(false);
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
