/* atelier connect · what a connected machine keeps, beside its sign-in (session.js credentialsDir), readable by its
 * user alone:
 *
 *   machine.json   per host: { machine, key, keyFor, person, allowed: [{ folder, kind, at, ask?, until? }],
 *                  seen: { <order id>: <ms> }, chats?: { on, at }, running?: { pid, since, connected, agent, off?, background? },
 *                  waiting?: { pid, since }, a background waiting to take the line, offAt?, when an off last ended it }
 *   connect.log    one JSON line for each thing done: { at, host, did, folder, why? }, a line whose folder is null left
 *                  out of what is reported, and a list of her chats (DID_WITHOUT_FOLDER) kept with none; past
 *                  MACHINE_LOG_BYTES it is moved to connect.log.1 and a new one starts
 *
 * `machine` is made once at random and kept; `key` is the kernel's public key the host gave this sign-in (`keyFor`);
 * `allowed` are the folders she allowed: always until removed, once until `until` or until its computer says the ask
 * is over, never past the run that obeyed it. `chats` is her switch for her Claude chats: on only once she switched it
 * on and the line checked it, or she opened them at the terminal as the run started, for the person signed in, never
 * past the run that obeyed it; `at` when it last changed.
 * machine.json is written whole through a temp file renamed into place, under a lock every writer takes, so a folder
 * forgotten or her chats closed in one terminal is never lost to a write in another.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { credentialsDir } from './session.js';
import { newMachineId, DID_WITHOUT_FOLDER } from './machine.js';
import { MACHINE_LOG_BYTES, MACHINE_LOCK_STALE_MS, MACHINE_LOCK_TRY_MS } from './limits.js';

export const statePath = () => path.join(credentialsDir(), 'machine.json');
export const logPath = () => path.join(credentialsDir(), 'connect.log');
const lockPath = () => `${statePath()}.lock`;

export function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(statePath(), 'utf8'));
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  } catch { return {}; }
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

/* The folders allowed now at a host for `person`: each always one, and each once one whose time has not run out. */
export function allowedNow(host, person, now) {
  const e = readState()[host];
  if (!e || e.person !== person || !Array.isArray(e.allowed)) return [];
  return e.allowed.filter((a) => a && typeof a.folder === 'string' && (a.kind === 'always' || (a.kind === 'once' && a.until > now)));
}

/* `allowance` ({ folder, kind, at, ask?, until? }) allowed in `entry`, in place of any earlier allowance of its folder. */
export function allowIn(entry, allowance) {
  entry.allowed = (entry.allowed ?? []).filter((x) => x.folder !== allowance.folder);
  entry.allowed.push(allowance);
}

/* The allowances of `entry` that `out` holds true of, taken out of it: answers them. */
export function allowedOut(entry, out) {
  const gone = (entry.allowed ?? []).filter(out);
  entry.allowed = (entry.allowed ?? []).filter((x) => !gone.includes(x));
  return gone;
}

/* Her Claude chats at a host for `person`: { on, at }, closed for anyone else and when nothing is kept. */
export function chatsAt(host, person) {
  const e = readState()[host];
  return e && e.person === person && e.chats?.on === true ? { on: true, at: e.chats.at ?? null } : { on: false, at: e?.chats?.at ?? null };
}

/* Her Claude chats closed in `entry` at `at`, said whether they were open. */
export function chatsClosed(entry, at) {
  const was = entry.chats?.on === true;
  if (was || !entry.chats) entry.chats = { on: false, at: was ? at : null };
  return was;
}

/* Her Claude chats opened in `entry` at `at`. */
export const chatsOpened = (entry, at) => { entry.chats = { on: true, at }; };

/* One line of the log: what was done, on which folder (null: what was refused named none; none for DID_WITHOUT_FOLDER), and why when it was refused. */
export function logLine(host, did, folder, at, why) {
  const file = logPath();
  fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
  try { if (fs.statSync(file).size > MACHINE_LOG_BYTES) fs.renameSync(file, `${file}.1`); } catch {}
  fs.appendFileSync(file, JSON.stringify({ at, host, did, folder, ...(why ? { why } : {}) }) + '\n', { mode: 0o600 });
}

/* What was done lately at a host, newest first, at most `most` lines. */
export function lately(host, most) {
  const lines = [];
  for (const file of [`${logPath()}.1`, logPath()]) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const l of text.split('\n')) {
      try {
        const x = JSON.parse(l);
        if (x && x.host === host && x.did === DID_WITHOUT_FOLDER) lines.push({ at: x.at, did: x.did });
        else if (x && x.host === host && typeof x.folder === 'string') lines.push({ at: x.at, did: x.did, folder: x.folder });
      } catch {}
    }
  }
  return lines.slice(-most).reverse();
}

/* Whether a process still runs by that pid: signal 0 sends nothing, it only asks. */
export function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

/* When this computer last started, in ms. */
export const bootedAt = (now = Date.now(), uptimeSeconds = os.uptime()) => now - uptimeSeconds * 1000;

/* Whether the run kept as `running` still holds the line: its process alive, and started since this computer last
 * started, since a pid kept from before a restart may now be another program's. */
export const holding = (running, bootAt = bootedAt()) => !!running && alive(running.pid) && !(Date.parse(running.since) < bootAt);
