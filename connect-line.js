/* atelier connect · the quiet line a connected machine holds to its host, as the person it is signed in as.
 *
 * Where the host has a machines' door, the line is sealed (holdLine `sealedAt`, docs/CLI.md, The sealed line): the bell
 * there on this computer's own sign-in, each joining's ssh, and the frames below riding inside it. Else the older road:
 *
 * The line (docs/CLI.md, A machine connected to her own computer): GET <MACHINES_PATH>/key once for a sign-in, the
 * kernel's public key, kept; then POST <MACHINES_PATH>/line { machine, name }, JSON lines down while it is open:
 * { computer: 'apart' | 'joined' }, whether the host has joined it to her computer now (only while that computer is
 * awake for another reason); { down }, a frame of the computer passed on unread (machine.ts MachineDown); { alive };
 * { closed } last, with why. Each answer goes up as POST <MACHINES_PATH>/up, and what the machine says of itself
 * (MachineReport) as POST <MACHINES_PATH>/report whenever it changes. A line that drops is opened again by itself, each
 * wait twice the one before up to a ceiling; a session the host no longer takes ends it (`signedOut`). Another line of
 * the same sign-in opened in its place (LINE_REPLACED) is said, and the line opened again after a wait twice the last,
 * at most replacedTries times before the run ends: two runs never knock each other off for ever, and a sign-in taken
 * from her does not end her run at its first bell.
 *
 * What the computer sends is obeyed only as machine.js and connect-folders.js allow: an ask is checked by where its
 * folder is (askedFolder), nothing of it opened, listed or counted before her answer, and goes to her page alone; an
 * allowance only after checkWord; a look and a copy only through `reach`. Where her whole computer is given (the hello
 * says `run-whole` on the sealed joining a frame came by, read from this computer's own sealed record, connect-run.js), a
 * look and a copy reach any folder but the program's own places (connect-folders.js wholeWalls), and a folder ask is
 * refused in the contract's sentence, nothing of it asked or shown. What leaves is checked at the moment it leaves:
 * an answer made in one step against the folders allowed in that step, one made across a wait (a copy's list) against
 * them again once the wait is over. Her answers, the agent's reads and every refusal are lines of the machine's own log,
 * and a notice where she can see it.
 *
 * At a terminal (connect-terminal.js) she gives before the line opens: a folder given there is allowed always, as her
 * press on "Always allow this folder" allows it. An ask is asked where she is, by an asker (the terminal's, or the system's own dialog in the background,
 * connect-dialog.js), one at a time in the order they came; her answer goes up as her press, the op the portal's buttons
 * send (opDone), so the kernel signs it and her computer hands it down as her word, checked here as any other. That her
 * press did not count is said to her once, whether its op fails or her word is refused here, before or after the op
 * ended; a refused word is said so only when it is the very press she made here, so no word of the computer's speaks for
 * a press she did not make.
 *
 * Her computer reads what this machine gives (the hello's `can` and `on`) once a joining, so a change of it while a
 * joining stands ends that joining once nothing is in hand on it and rings the bell again at once (sayAgain). Whether this
 * machine's sshd listens on a private network the two share (connect-tunnel.js) is said and changed the same way.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { askHost, hostAnswered, MACHINES_PATH } from './session.js';
import { lineTyped } from './value-in.js';
import { FOLDER_ASK_ID, RUN_ASK_ID, checkWord, argsOf, folderDigest, folderPath, folderRefused, MACHINE_SYSTEMS, WORD_SAYS, WHOLE_SAYS, RUN_REFUSED_SAYS } from './machine.js';
import { commandsDoor, runGiving, ownPlaces, RUN_SYSTEMS, COMMAND_SAYS } from './connect-run.js';
import { credentialsDir } from './session.js';
import { machinesPathOf, doorPathOf, checkVouch, isDoorRefusal, kernelKeyFingerprint, JOINING_ID, SEALED_ONLY, NOT_SEALED } from './machine-line.js';
import { linePlace, sealedJoining, SSH_SAYS } from './connect-ssh.js';
import { DOWN_CAN, sessionRoad } from './connect-sshd.js';
import { workspaceAt, keepDoor, keptLetGo, keepGuest, guestEntered, WORKSPACE_CAN, WORKSPACE_SAYS } from './connect-workspace.js';
import { VERBS_CAN } from './connect-verbs.js';
import { TUNNEL_CAN } from './connect-tunnel.js';
import { guestLines } from './connect-guest.js';
import { keptKey, KEY_SAYS } from './connect-key.js';
import { controls, keyAgent } from './connect-agent.js';
import { relayHere } from './connect-pipe.js';
import { SIGNIN_SAYS } from './connect-signin.js';
import { askedFolder, givenFolder, reach, wholeWalls, look, copyList, pieceOf, privacyRefused, FOLDER_SAYS } from './connect-folders.js';
import { changeEntry, changeAs, OTHER_PERSON, openDoor, claim, machineAt, allowedNow, allowIn, allowedOut, logLine, lately, readState, runAt, runForgotten, tunnelAt, verbsAt, statePath, appPlace } from './connect-state.js';
import { opDone } from './ops.js';
import { saysAt, SAYS_CAN } from './connect-says.js';
import { promptsAt } from './connect-prompts.js';
import { PROMPTS_CAN } from './machine-prompts.js';
import { LET_GO_CAN } from './machine-session.js';
import { outsideLine, wholeLine } from './terminal-select.js';
import {
  PIECE, MACHINE_PRESS_MS, MACHINE_ONCE_MS, MACHINE_ASKS_PER_HOUR, MACHINE_ASKS_WINDOW_MS, MACHINE_ASK_WAIT_MS, MACHINE_CLOCK_MARGIN_MS, MACHINE_PAGE_ENTRIES,
  MACHINE_FOLDER_ENTRIES, MACHINE_COPY_FILES, MACHINE_RETRY_FIRST_MS, MACHINE_RETRY_MAX_MS, MACHINE_HELD_RETRY_MS, MACHINE_REPLACED_TRIES, MACHINE_NOTICE_EVERY_MS, MACHINE_LATELY, MACHINE_WATCH_MS, MACHINE_YIELD_LOOK_MS, MACHINE_WAKE_JOIN_MS, MACHINE_WOKE_LOOK_MS, MACHINE_WOKE_MS,
  SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_HOST_CHARS, SAID_PATH_CHARS, MACHINE_GUEST_FRAME_BYTES, REMOTE_WORD_CHARS, LANES_FRAMES, LANES_VARIABLE,
} from './limits.js';

/* The settings a line holds to, each named in limits.js. */
export const LINE_SETTINGS = Object.freeze({
  onceMs: MACHINE_ONCE_MS, asksPerHour: MACHINE_ASKS_PER_HOUR, asksWindowMs: MACHINE_ASKS_WINDOW_MS, askWaitMs: MACHINE_ASK_WAIT_MS,
  clockMarginMs: MACHINE_CLOCK_MARGIN_MS, pageEntries: MACHINE_PAGE_ENTRIES, folderEntries: MACHINE_FOLDER_ENTRIES, copyFiles: MACHINE_COPY_FILES,
  retryFirstMs: MACHINE_RETRY_FIRST_MS, retryMaxMs: MACHINE_RETRY_MAX_MS, heldRetryMs: MACHINE_HELD_RETRY_MS, replacedTries: MACHINE_REPLACED_TRIES, noticeEveryMs: MACHINE_NOTICE_EVERY_MS, lately: MACHINE_LATELY,
  watchMs: MACHINE_WATCH_MS, yieldLookMs: MACHINE_YIELD_LOOK_MS, pressMs: MACHINE_PRESS_MS, piece: PIECE, wakeJoinMs: MACHINE_WAKE_JOIN_MS, wokeLookMs: MACHINE_WOKE_LOOK_MS, wokeMs: MACHINE_WOKE_MS,
});

/* The host's word, in its { closed }, when another line of the same sign-in opened in place of this one. */
export const LINE_REPLACED = 'another line of this sign-in opened';

/* What the machine says, in the terminal where it runs and in its answers. */
export const LINE_SAYS = Object.freeze({
  waiting: 'The line is open. Your computer joins it once it is awake: it sleeps, or it is starting.',
  replaced: 'another atelier connect signed in as you opened its line in place of this one: this one ends',
  replacedAgain: 'Another atelier connect signed in as you opened its line in place of this one: this one opens its line again after a wait. If that was not you, type atelier connect logout here, which signs that one out too.',
  runsAlready: (host) => `atelier connect runs already here for ${host}`,
  connectedElsewhere: 'This computer is connected already, by atelier connect in another window: what you change here applies there at once.',
  keyOtherWindow: 'The system\'s key changed, and atelier connect in another window holds this computer\'s line: close that window, then type atelier connect again here.',
  keyNotCompared: 'The host does not answer now, so its key was not compared and nothing was taken: type atelier connect again once it answers.',
  connected: (agent, allowed) => `Connected to ${agent}. ${allowed.length ? `Allowed: ${allowed.map((a) => a.folder).join(', ')}.` : 'Nothing is allowed yet.'}`,
  asked: (agent, folder) => `${agent} asks to read the folder ${folder}. Your answer waits on your Profile page, under Connected computers.`,
  allowedOnce: (agent, folder) => `${agent} may read ${folder} once, until it has answered you.`,
  allowedAlways: (agent, folder) => `${agent} may read ${folder} until you remove it.`,
  declined: (folder) => `You did not allow ${folder}.`,
  answeredThere: (agent, folder) => `${agent}'s request to read ${folder} was answered on your Profile page.`,
  askEnded: (agent, folder) => `${agent}'s request to read ${folder} ended with no answer: nothing was allowed.`,
  notTaken: (said) => `Your answer was not taken${said ? `: ${said}` : ''}. You can answer on your Profile page.`,
  notObeyed: (folder, why) => `Your answer for ${folder} was not obeyed on this computer: ${why}. You can answer on your Profile page.`,
  backgroundWaits: 'atelier connect runs in a window here: this one takes the line once that one ends.',
  backgroundRuns: 'This computer stays connected without a window, and that line goes on: there is nothing more to start here.',
  handedOver: 'This window\'s connection ended, and the connection without a window takes over now: you can close this window.',
  staysConnected: 'This computer is connected and stays connected. You can close this window.',
  staysOpening: 'This computer stays connected: its line opens by itself once the host answers. You can close this window.',
  notHandedOver: 'The connection without a window has not started yet, so this window keeps this computer connected for now. Leave it open: it hands over by itself once that connection starts.',
  notStarted: 'Your computer did not start the connection without a window, so this window keeps this computer connected while it is open. To set that connection up again, type atelier connect stay on.',
  notStartedEnd: 'This window\'s connection ended, and your computer did not start the connection without a window, so this computer is not connected now. To start it again, type atelier connect stay on.',
  moving: 'atelier was updated on this computer: this connection starts again with the new version.',
  movingHere: 'atelier was updated on this computer: the connection without a window starts again with the new version.',
  moveByHand: 'The connection without a window still runs the version before this update. To move it to the new one, type atelier connect off, then atelier connect.',
  moveStayOn: 'The connection without a window still runs the version before this update. To move it to the new one, type atelier connect stay on.',
  moveRefused: 'atelier was updated on this computer, but the new version did not start here, so this connection goes on with the version before. To move to the new one, type atelier connect off, then atelier connect.',
  stayNotEnded: 'the background atelier connect did not end, so staying connected was left as it is',
  otherPerson: 'This computer stays connected without a window as another person, the one signed in here before you, so nothing you give here would be yours and nothing was asked. To use it as you, end that line with atelier connect off, then type atelier connect again.',
  removed: (folder) => `${folder} is no longer allowed.`,
  looked: (agent, folder) => `${agent} looked into ${folder}.`,
  copied: (agent, folder) => `${agent} copied from ${folder}. Nothing on this machine was changed.`,
  tooManyAsks: (agent, most) => `${agent} asked for more than ${most} folders within an hour: this machine refuses its asks for now.`,
  asksPast: (most) => `more than ${most} asks within an hour: this machine refuses more for now`,
  notJoined: 'this machine is not joined to its computer yet',
  askAgain: 'that request is waiting already',
  notAnAsk: 'that is not a request of this computer',
  unknown: 'this machine does not know that frame',
  aFile: (folder) => `${folder} is a file: a look takes a folder`,
  unreadable: FOLDER_SAYS.unreadable,
  keyChanged: 'The system\'s key changed since this computer was connected, so nothing was read here and no answer of yours was obeyed. Whether to take the new key is yours to decide, at a terminal on this computer, with atelier connect again, which asks you to confirm.',
  keyAtTerminal: 'The system\'s new key is taken only by a person at a terminal on this computer, so nothing was taken and nothing changed: to take it yourself, open a terminal on this computer and type atelier connect again there.',
  keyQuestion: (name) => [
    `The system's key at ${name} is not the one this computer kept when it was first connected.`,
    'Taking the new key means every folder allowed on this computer is allowed no more, once or always.',
    'Take it only if you know why the key changed, for example you were told the system was moved.',
    `To take it, type ${name} and press Enter: `,
  ].map((line) => `  ${line}`).join('\n'),
  keyNotConfirmed: 'Not confirmed: the new key was not taken and nothing changed on this computer.',
  keyOtherWord: (name) => `That is not ${name}: the new key was not taken and nothing changed on this computer.`,
  keySame: (name) => `The system's key at ${name} is the one this computer kept: there is nothing to take, and the folders allowed here stay allowed.`,
  keyTaken: 'This computer is connected again with the system\'s new key. Nothing is allowed yet.',
  kernelKey: (fingerprint) => `The system's key: ${fingerprint}. Your approve page shows it under the same name: if the two differ, type atelier connect logout here at once.`,
  noKey: (host) => `the host at ${host} gave no key to check her answers with`,
  noRoute: (host) => `the host at ${host} does not take a connected machine: it runs an older version`,
  hostAway: (name) => `${name} does not answer now. This computer keeps trying by itself.`,
  heldByOther: 'this computer\'s line is held as another person',
  noDoorNow: (name) => `The machines' door at ${name} does not answer now, so this computer is not connected: the line is opened again by itself.`,
  notJoinedWhy: (why) => `Your computer was not joined to this one and nothing was read here: ${why}.`,
  otherComputer: (name) => `Your computer at ${name} is not the one this computer was first joined to, so it was not joined and nothing was read here: to join it, type atelier connect in a terminal on this computer, which asks you.`,
  computerQuestion: (name) => [
    `Your computer at ${name} is not the one this computer was first joined to.`,
    'Joining it means every folder allowed on this computer is allowed no more, once or always.',
    'Join it only if you know why, for example you were told your computer was moved.',
    `To join it, type ${name} and press Enter: `,
  ].map((line) => `  ${line}`).join('\n'),
  computerNotConfirmed: 'Not confirmed: your other computer was not joined, and nothing changed on this computer.',
  computerOtherWord: (name) => `That is not ${name}: your other computer was not joined, and nothing changed on this computer.`,
  computerTaken: 'This computer is joined to your other computer now. Nothing is allowed yet.',
  computerKeyChanged: 'Your computer\'s key changed and the system vouched for the new one, as when your computer is rebuilt: this computer took it.',
  noHere: 'your computer does not take an answer given on this computer yet',
  noAnswerWhy: 'an ask says why in one line',
  signedOut: (host) => `your sign-in at ${host} ended: atelier login --host ${host}, then atelier connect`,
  sleeps: 'sleep: the app says that this computer is about to sleep',
  woke: (ms) => `woke: slept about ${ms} ms, so its joining was ended and the line is opened again`,
  wokeSoon: (ms) => `woke: slept about ${ms} ms, the line is left as it is`,
  disconnected: 'Disconnected: nothing of this machine can be read now.',
  system: 'atelier connect runs on macOS and Windows: no other system has its list of the places no press allows',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();
/* Everything kept for whoever this computer served, in `entry`, closed where another person, another system's key or
 * another computer of hers takes it: her computer, the rooms' computers, her commands, the atelier command and the private network. */
const servedForgotten = (entry) => { delete entry.computer; delete entry.guests; delete entry.guestLabels; runForgotten(entry); delete entry.verbs; delete entry.tunnel; delete entry.own; };
/* The lower of the machine's own bound and its computer's, when the computer's is a whole number above 0. */
const lower = (own, theirs) => Math.min(own, Number.isInteger(theirs) && theirs > 0 ? theirs : own);

/* A host as a person reads it and types it: its name, and its port when it has one; as it was given when it is no URL. */
export const hostName = (host) => { try { return outsideLine(new URL(host).host, SAID_HOST_CHARS) || outsideLine(host, SAID_HOST_CHARS); } catch { return outsideLine(host, SAID_HOST_CHARS); } };
/* A folder or a path from outside in a line the machine says: one line, cut past SAID_PATH_CHARS. */
const named = (path) => outsideLine(path, SAID_PATH_CHARS);

/* Her act at a terminal, as its sentences `says` ({ question(name), notConfirmed, otherWord(name) }) say it: what is about
 * to happen said on `screen`, then the host's name typed on `input`, in any letters. → { taken: true }, or { why } when
 * nothing is taken. */
const typedHost = (says, ask) => async (host, signal) => {
  const name = hostName(host);
  const typed = await ask(says.question(name), signal);
  if (!typed) return { why: says.notConfirmed };
  return typed.toLowerCase() === name.toLowerCase() ? { taken: true } : { why: says.otherWord(name) };
};
export const hostTypedAt = (says) => (input, screen) => typedHost(says, (question, signal) => lineTyped(question, input, screen, signal));

/* Her act at a terminal that joins another computer of hers than the one this computer joined first, asked through the
 * run's own terminal (terminal-select.js terminalUi `line`), as an asker's `computer`. */
export const computerTypedAt = (ui) => typedHost({ question: LINE_SAYS.computerQuestion, notConfirmed: LINE_SAYS.computerNotConfirmed, otherWord: LINE_SAYS.computerOtherWord },
  (question, signal) => ui.line({ title: question.split('\n').map((line) => line.trim()).join(' ') }, signal));

/* Her act at a terminal that takes a system's key other than the one kept (hostTypedAt). */
export const keyConfirmedAt = hostTypedAt({ question: LINE_SAYS.keyQuestion, notConfirmed: LINE_SAYS.keyNotConfirmed, otherWord: LINE_SAYS.keyOtherWord });

/* The system's key she compared under the sign-in code (connect-signin.js askLineSignin), kept as the one this computer
 * holds at `host` once she approved, with no sign-in it is for yet, so the line's first ask of the key (kernelKey)
 * finds the key it serves equal to it or ends as for a changed key. Where another key was kept, every folder allowed,
 * her computer and her commands go with it, as when a new key is taken. */
export function keptCompared(host, pem) {
  changeEntry(host, (e) => {
    let same = false;
    try { same = !!e.key && crypto.createPublicKey(e.key).equals(crypto.createPublicKey(pem)); } catch {}
    if (e.key && !same) { e.allowed = []; servedForgotten(e); }
    e.key = pem;
    delete e.keyFor;
    delete e.broken;
    e.sealed = true;
  });
}

/**
 * Which road `host` takes a connected machine on, asked once of its machines' door at `door` (machine-line.js
 * MACHINES_DOOR_PATH) with no sign-in, so no sign-in of hers goes where no door may be: 'door' where a door answers with
 * its own mark (isDoorRefusal); 'portal' where anything else answers at that path, an older core's own pages, a portal's
 * own refusal, or 404: the older road; null where nothing answered or
 * the answer was the host's own failure (5xx), which says nothing of a door: asked again later, never guessed.
 */
export async function roadAt(host, door) {
  let res;
  try {
    res = await fetch(`${host}${machinesPathOf(door, 'bell')}`, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: '{}' });
  } catch { return null; }
  let said = null;
  try { said = await res.json(); } catch {}
  if (res.status >= 500) return null;
  return isDoorRefusal(said) ? 'door' : 'portal';
}

/* Whether the kernel's key `k` is the one the host's entry `kept` holds: any first key where none is kept and the entry
 * is not broken, else only the one kept. */
const isKeptKey = (kept, k) => {
  let same = !kept.key && kept.broken !== true;
  try { same ||= crypto.createPublicKey(kept.key).equals(k); } catch {}
  return same;
};

/**
 * What atelier connect again finds at `host` on `session` before it changes anything: 'same' where the host's key is the
 * one this computer keeps (or the first, where none is kept), 'other' where it is another or the entry is broken, null
 * where the host could not be asked. Reads the file and asks the host; writes nothing.
 */
export async function keyAgainIs(host, session) {
  const r = await askHost(host, 'GET', `${MACHINES_PATH}/key`, { session });
  if (r.status !== 200 || typeof r.body?.key !== 'string') return null;
  let k;
  try { k = crypto.createPublicKey(r.body.key); } catch { return null; }
  return isKeptKey(readState()[host] ?? {}, k) ? 'same' : 'other';
}

/* Her answers where she is, as the presses they are: Don't allow closes the request, the two others allow it so. */
const PRESS_OF = Object.freeze({ no: 'decline', once: 'once', always: 'always' });
/* Whether a word's op is the press `op` she made here: the same verb, machine, request, kind and folder. */
const samePress = (op, args) => ['verb', 'machine', 'ask', 'kind', 'folderDigest'].every((k) => op[k] === args[k]);

/**
 * What a setup at a terminal gives with, on the file every run reads (connect-state.js), so a running line obeys it at
 * once: her agent's name as the line last said it, or null; the folders allowed now for `person`, a folder checked as she
 * typed it or as offered (not opened), a folder given always (only on her own entry, changeAs: → whether it was given) or
 * taken back, each a line of the log as her press makes it, and her commands as the caller changes them (`run`), or null.
 */
export function givingAt({ host, person, ctx, now = Date.now, run = null }) {
  const did = (what, folder) => logLine(host, what, folder, new Date(now()).toISOString());
  return {
    agent: () => { const e = readState()[host]; return e?.person === person ? e.running?.agent ?? null : null; },
    folders: () => allowedNow(host, person, now(), ctx),
    check: (path) => givenFolder(path, ctx),
    offered: (path) => givenFolder(path, ctx, { open: false }),
    give: (folder) => {
      if (changeAs(host, person, { gives: true }, (e) => allowIn(e, { folder, kind: 'always', at: new Date(now()).toISOString() }, ctx)) === OTHER_PERSON) return false;
      did('allowed', folder);
      return true;
    },
    take: (folder) => { for (const x of changeAs(host, person, { gives: false }, (e) => allowedOut(e, (a) => a.folder === folder, ctx))) did('removed', x.folder); },
    run,
  };
}

/**
 * Hold the line until it is ended: `o` = { host, session, expires, person, name, system, home, say(text), signal?,
 * settings?, now?, clock?, confirmKey?, run? }. `clock` is what tells that this machine slept (wokeLook). `run` = { env, shell?, spawn?, killGroup?, settings? }: the environment and
 * login shell a command run as her starts with (`shell()` her login shell, the system's record of it otherwise); without it no command is served.
 * `confirmKey(host, signal)`, given by atelier connect again, asks the host for its key whatever is kept and is her act
 * on a key other than the one kept (keyConfirmedAt): { taken: true } takes it, { why } ends the run with nothing changed. `home` is the real home folder, `person` the id the host signed this machine in as,
 * `expires` its session's. `give(g, signal)`, given at a terminal (connect-terminal.js setupAt), is her setup, run once
 * the key is settled and before the line opens; `handsOver()`, asked once that setup is done, says the line goes to the
 * background instead (connect-window.js): the run then ends { code: 0, handedOver: true } with no line opened.
 * `yieldsWhen()`, where given, says the line goes to another run (a background waiting, a new copy of the program): looked
 * at while nothing is in hand, it ends the run { code: 0, yielded: true }. `asker` = { folder({ agent, folder, why }, signal) →
 * 'once' | 'always' | 'no' | null, run?(the ask as connect-run.js askOf gives it, signal) → 'once' | 'kind' | 'no' | null }
 * asks her each ask where she is, in place of the notice: an answer goes up as her press, null leaves her page the
 * place. `background` marks the run as one the system started, `program` the copy of the program it runs (its cli.js), kept with it. `door` is this run's door
 * (connect-state.js openDoor), opened here when not given. `looks(look)`, where given, is handed the line's own look at
 * the kept file once it watches it, and null once it ended: a change made in this process (the app's Pause) calls it at
 * once rather than wait for the file's next poll. `inHand(busy)`, where given, is handed what says whether a command, a session, a
 * prompt, a stream or a copy is under way now, and null once the line ended. `sleeps(words)`, where given, is handed, on a sealed
 * line, { willSleep(), didWake() }, what macOS says of this machine's sleep told to the line, and null once the line ended. `joinedSealed(joined)`, where given, is handed the first frame of each
 * sealed joining once it was answered, never a later frame of that joining and never a frame of any other road (connect-program.js reads her computer's word of
 * the app's program in it). `standing(joined)`, where given, is told true once that first frame was answered and false once
 * the joining ended, however it did. `kept`, where the app keeps this computer's secrets (connect-kept.js), is the run's own hold of
 * them: each joining's ssh then signs in through the run's agent and the pipe is dialled here, and `asked(ask)` answers
 * another process of this program at the run's door (connect-state.js askRun). `interfaces()`, a test's, are this computer's
 * network interfaces in place of the system's own (connect-tunnel.js tunnelAddress). The line is claimed first, in one step (claim): when another
 * run holds it, nothing else is done; as it ends, what it opened is closed only while no other run holds the line, so a
 * run that lost it never touches the state of the one that took it. Answers { code, why?, held?, lineEnded? } once the
 * line ends for good: 0 ended here (off, or `signal`), 1 the host cannot hold one or another run holds it here (`held`),
 * 3 signed out (`lineEnded` where it was this computer's own sign-in).
 *
 * `sealedAt`, the machines' door's path where the portal names none with the kernel's key (doorPathOf), holds the sealed line there (docs/CLI.md, The sealed line) on this computer's own
 * sign-in (`session`, connect-signin.js), `env` the environment its ssh is found in: the bell at the door, each joining's
 * vouch checked (machine-line.js checkVouch) before its ssh starts (connect-ssh.js), the frames below fed from that ssh
 * and answered up it, her answers where she is sent up it as her own word (MachineHere) where her computer said it takes
 * it, the report to the door. With no `sealedAt`, the older road at the portal, on login's sign-in, as before. `asker.computer`
 * (computerTypedAt), at a terminal alone, is her act on another computer of hers than the one this computer joined first.
 */
export async function holdLine(o) {
  const S = { ...LINE_SETTINGS, ...o.settings }, now = o.now ?? Date.now, clock = o.clock ?? Date.now, { host, session, person, system, home } = o;
  const sealedAt = o.sealedAt ?? null;
  /* The door's path as the system named it with its kernel's key, kept with that key. */
  let doorPath = sealedAt;
  if (!MACHINE_SYSTEMS.includes(system)) return { code: 1, why: LINE_SAYS.system };
  const machine = machineAt(host), ctx = { system, home };
  const runDoor = o.door ?? await openDoor(), ownDoor = !o.door;
  const runs = o.run && sealedAt && RUN_SYSTEMS.includes(system) ? commandsDoor({ host, person, machine, ctx, token: runDoor.token,
    here: () => here && !!joining,
    env: o.run.env ?? process.env, shell: o.run.shell, allowed: () => allowed().map((a) => a.folder), own: ownPlaces(credentialsDir()), spawn: o.run.spawn, killGroup: o.run.killGroup,
    settings: o.run.settings, now, clock, joinedTo: () => joinedTo, prompting: () => prompts?.busy() === true, agent: () => agent ?? '?', key: () => key, notice: (text) => notice(null, text), report: () => report(),
    queue: (id) => { if (o.asker) { queued.push(id); void askNext(); } else { const v = runs.askOf(id); if (v) notice(null, COMMAND_SAYS.asked(v.agent, v.command)); } },
    unqueue: (id) => unasked(id), sendHere: (run, via) => { if (here && joining && joining === via) joining.send({ here: { run } }); }, joining: () => joining,
    changed: () => { road?.watch(); prompts?.watch(); sayAgain(); } }) : null;
  /* A program's words up the line to her agent (connect-says.js), only while her agent is given this computer on a sealed joining. */
  const says = runs ? saysAt({ settings: o.settings?.says, agent: () => agent ?? '?', given: () => here && !!joining && runs.canUnwalled(),
    send: (f) => { if (!here || !joining) return false; joining.send(f); return true; }, did: (what, chars, why) => logLine(host, what, null, iso(now()), why, chars) }) : null;
  /* A program's prompt up the line to her agent as her (connect-prompts.js), only where the app keeps this computer's key. */
  const prompts = runs && o.kept ? promptsAt({ host, settings: o.settings?.prompts, now, agent: () => agent ?? '?', kept: () => runAt(host, person), given: () => here && !!joining && runs.canPrompt(),
    send: (f) => { if (!here || !joining) return false; joining.send(f); return true; }, wake: () => work.awake(), report: () => report() }) : null;
  const road = runs ? sessionRoad({ host, person, token: () => runDoor.token, system, home, env: o.env ?? process.env, runs, report: () => { void report(); sayAgain(); },
    tunnel: { on: () => tunnelAt(host, person), interfaces: o.interfaces, watchMs: S.watchMs, changed: () => { tunnelKept(); work?.watch(); sayAgain(); } } }) : null;
  /* The agent of this computer's key, where the app keeps it: it stands while an ssh of the line signs in, never longer. */
  const agentHere = o.kept ? keyAgent({ own: () => o.kept.own(), folder: runDoor.folder, link: appPlace(host).agent }) : null;
  /* The lines to rooms' computers (connect-guest.js), each opened only as a program here asks for it, on bells of their own:
   * nothing of them is ever this line's joining, and no frame of theirs reaches onFrame. */
  const guests = sealedAt ? guestLines({ host, session, person, machine, settings: { wakeJoinMs: S.wakeJoinMs, ...o.settings?.guest }, now, marginMs: S.clockMarginMs, key: () => key, door: () => doorPath,
    own: () => readState()[host]?.computer?.id ?? null, log: (what, why) => did(what, null, why), open: guestSsh,
    keep: (computer, g) => { if (keepGuest(host, computer, g)) did('guest-key', null, g.name); },
    moved: (name, computer) => { const other = guestEntered(host, name, computer); if (other) did('guest-other', null, name); return other; } }) : null;
  /* Streams a program here opens up to her workspace, or a room's (connect-workspace.js), and her verbs, through a door of this run's own, on a sealed line alone. */
  const work = sealedAt ? workspaceAt({ token: runDoor.token, folder: runDoor.folder, guests, verbs: () => verbsAt(host, person), log: (why) => did('refused', null, why), closed: () => { void report(); sayAgain(); }, unkept: () => keptLetGo({ host, env: o.env ?? process.env, system }), wake: wakeAsked, wakeJoinMs: S.wakeJoinMs, placed: runs?.onSession, tunnel: () => road?.tunnelUp() ?? null,
    ...(agentHere ? { signsIn: () => agentHere.hold(), asked: o.asked } : {}) }) : null;
  const workDoor = work && (await work.start()) ? work.path : null;
  const claimed = await claim(host, 'running', { token: runDoor.token, door: runDoor.door, pid: process.pid, since: iso(now()), connected: false, agent: null,
    ...(o.background ? { background: true } : {}), ...(sealedAt ? { sealed: true } : {}), ...(workDoor ? { work: workDoor, rooms: true, verbs: work.verbs() } : {}), ...(o.program ? { program: o.program } : {}) }, (e) => {
    if (e.person !== person) { e.person = person; e.allowed = []; e.seen = {}; servedForgotten(e); delete e.run; }
    e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
  });
  if (!claimed) { work?.end(); await agentHere?.end(); if (ownDoor) runDoor.close(); return { code: 1, why: LINE_SAYS.runsAlready(host), held: true }; }
  says?.start();
  prompts?.start();
  const stop = new AbortController();
  o.signal?.addEventListener('abort', () => stop.abort(), { once: true });
  let ended = null, watched = null, wait = S.retryFirstMs, replaced = 0;
  const end = (result) => { ended ??= result; stop.abort(); };
  /* However this run ends, its commands end at once, a line there or not, whatever it still waits for. */
  stop.signal.addEventListener('abort', () => runs?.close(), { once: true });
  const signedOut = () => end(sealedAt ? { code: 3, why: SIGNIN_SAYS.ended(hostName(host)), lineEnded: true } : { code: 3, why: LINE_SAYS.signedOut(host) });

  let key = null, agent = null, sizes = { pageEntries: S.pageEntries, folderEntries: S.folderEntries }, saidConnected = false;
  const asks = new Map(), askTimes = [], copies = new Map(), noticed = new Map(), timers = new Set();
  /* Her presses made here, by the ask's id: { op, folder, said }, `said` once one sentence told her it did not count. */
  const pressedHere = new Map();
  let toldPast = 0;

  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const did = (what, folder, why) => logLine(host, what, folder, iso(now()), why);
  const notice = (keyOf, text) => {
    if (keyOf) { const last = noticed.get(keyOf); if (last !== undefined && now() - last < S.noticeEveryMs) return; noticed.set(keyOf, now()); }
    o.say(text);
  };
  const allowed = () => allowedNow(host, person, now(), ctx);
  const running = (change) => changeEntry(host, (e) => { if (e.running?.token === runDoor.token) Object.assign(e.running, change); });
  /* The label her remotes name her own computer by, kept as the door says it now; none where it says none. */
  const ownKept = (said) => {
    const own = wholeLine(said, REMOTE_WORD_CHARS) ?? undefined;
    if (readState()[host]?.own !== own) changeEntry(host, (e) => { if (e.running?.token === runDoor.token) e.own = own; });
  };
  /* Whether this run takes her verbs, in its record as it is now. */
  const verbsKept = () => { const now = work?.verbs() === true; if (workDoor && readState()[host]?.running?.verbs !== now) running({ verbs: now }); };
  /* Where this run's sshd listens on a private network, in its record as it is now. */
  const tunnelKept = () => { const at = road.listens(); if ((readState()[host]?.running?.tunnel ?? null) !== at) running({ tunnel: at }); };
  /* Her acts on the entry as this line obeys them (connect-state.js changeAs). */
  const gives = (change) => changeAs(host, person, { gives: true }, change), closes = (change) => changeAs(host, person, { gives: false }, change);

  /* The kernel's key for this sign-in: the one kept, else the host's. The first key is kept as the host gives it; one
   * other than the key kept, or any where the kept entry is broken (connect-state.js), ends the run before anything is read, and is taken only once she confirmed it at a terminal
   * (`confirmKey`), which leaves no folder allowed. → the key, 'dropped' when the host cannot be asked now, or the end
   * it met. */
  async function kernelKey() {
    const kept = readState()[host] ?? {}, keyFor = `${person} ${o.expires}`, again = !!o.confirmKey;
    let pem = !again && kept.key && kept.keyFor === keyFor ? kept.key : null;
    if (!pem) {
      const r = await askHost(host, 'GET', `${MACHINES_PATH}/key`, { session });
      if (r.status === 401) return signedOut();
      if (r.status === 404) return end({ code: 1, why: LINE_SAYS.noRoute(host) });
      if (r.status === 0 || r.status >= 500) return 'dropped';
      if (r.status !== 200 || typeof r.body.key !== 'string') return end({ code: 1, why: LINE_SAYS.noKey(host) });
      pem = r.body.key;
      doorPath = doorPathOf(r.body, sealedAt);
    } else doorPath = doorPathOf({ door: kept.door }, sealedAt);
    let k;
    try { k = crypto.createPublicKey(pem); } catch { return end({ code: 1, why: LINE_SAYS.noKey(host) }); }
    const same = isKeptKey(kept, k);
    if (!same) {
      if (!again) return end({ code: 1, why: LINE_SAYS.keyChanged });
      const act = await o.confirmKey(host, stop.signal);
      if (act?.taken !== true) return end({ code: 1, why: act?.why ?? LINE_SAYS.keyNotConfirmed });
    }
    changeEntry(host, (e) => { e.key = pem; e.keyFor = keyFor; if (sealedAt) e.door = doorPath; if (!same) { e.allowed = []; delete e.broken; servedForgotten(e); } });
    if (!same) o.say(LINE_SAYS.keyTaken);
    else if (again && kept.key) o.say(LINE_SAYS.keySame(hostName(host)));
    const fingerprint = !same || !kept.key ? kernelKeyFingerprint(pem) : null;
    if (fingerprint) o.say(LINE_SAYS.kernelKey(fingerprint));
    return k;
  }

  let lastReport = null;
  async function report(force = false) {
    const r = {
      machine, name: o.name, system,
      allowed: allowed().map(({ folder, kind, at }) => ({ folder, kind, at })),
      asks: [...asks.values()].map(({ id, folder, agent: by, why, at }) => ({ id, folder, agent: by, why, at })),
      lately: lately(host, S.lately),
      ...(runs ? runs.reportOf() : {}),
      ...(prompts ? prompts.reportOf() : {}),
    };
    const said = JSON.stringify(r);
    if (!force && said === lastReport) return;
    lastReport = said;
    const a = await askHost(host, 'POST', sealedAt ? machinesPathOf(doorPath, 'report') : `${MACHINES_PATH}/report`, { session, body: r });
    if (a.status === 401) signedOut();
  }

  /* Her computer asked awake over the bell this run holds, a program here waiting for it: → { withinMs }, how long the door
   * goes on for, or { why }, the door's own sentence where it would not, else that her computer is not joined, as where the
   * door is older than the wake or not reached. */
  async function wakeAsked() {
    const a = await askHost(host, 'POST', machinesPathOf(doorPath, 'wake'), { session });
    if (a.status === 200 && Number.isSafeInteger(a.body.withinMs) && a.body.withinMs >= 0) return { withinMs: a.body.withinMs };
    return { why: (a.status === 429 || a.status === 503) && isDoorRefusal(a.body) ? outsideLine(a.body.refused, SAID_HOST_CHARS) : WORKSPACE_SAYS.notJoined };
  }

  /* The joining whose ssh runs now on the sealed line, and whether her computer said it takes her own word on it. */
  let joining = null, here = false, joinings = 0;
  /* The computer and the key that joining was vouched for with, and when the clock last found a joining up. */
  let joinedTo = null, upAt = 0;
  /* An answer up the joining it was asked on, or the older road's: → whether it went. */
  const up = async (n, body, via) => {
    if (sealedAt) { if (!via || via !== joining) return false; via.send({ n, ...body }); return true; }
    const a = await askHost(host, 'POST', `${MACHINES_PATH}/up`, { session, body: { n, ...body } });
    if (a.status === 401) signedOut();
    return a.status === 200;
  };

  /* The walls of a read where her whole computer is given: the program's own folders, as for a command. */
  const walls = wholeWalls(ctx, ownPlaces(credentialsDir()));
  /* Whether her whole computer is given on the joining a frame came by: the sealed joining now, whose hello says
   * `run-whole` (connect-run.js canWhole); never on the older road. */
  const wholeBy = (via) => !!via && via === joining && runs?.canWhole() === true;
  /* What the hello says this machine gives on the joining `via`, from what gives it alone: the commands offered, what she
   * switched on (commands, and the atelier command where that computer takes it), whether a program here may prompt her
   * agent as her, whether commands run at once here, and whether this machine's sshd listens on a private network the two share. */
  const givesOn = (via) => ({ can: runs ? [...runs.can(), ...(via && runs.canUnwalled() ? ['run-unwalled'] : []), ...(via && runs.canWhole() ? ['run-whole'] : [])] : [],
    on: [...(runs?.on() ? ['run'] : []), ...(via && work?.takes(VERBS_CAN) && work.verbs() ? [VERBS_CAN] : [])], prompts: !!via && prompts?.offered() === true, many: !!via && runs?.canMany() === true, tunnel: !!via && !!road?.listens() });

  /* An ask taken off the terminal: out of the queue, and its question withdrawn where it is asked now. → whether it was. */
  function unasked(id) {
    const queuedAt = queued.indexOf(id);
    if (queuedAt >= 0) queued.splice(queuedAt, 1);
    if (asking?.id !== id || asking.pressing) return false;
    asking.stop.abort();
    return true;
  }

  /* An ask no longer waiting: 'pressed', her press reached it, or 'over', it ended with none. */
  function dropAsk(id, why) {
    const ask = asks.get(id);
    if (!ask) return ask;
    asks.delete(id);
    if (unasked(id)) o.say((why === 'pressed' ? LINE_SAYS.answeredThere : LINE_SAYS.askEnded)(ask.agent, named(ask.folder)));
    return ask;
  }

  /* The asks asked where she is, one at a time in the order they came: a folder's or a run's by its id. */
  const queued = [];
  let asking = null;
  async function askNext() {
    if (asking || !o.asker || stop.signal.aborted) return;
    const id = queued.shift();
    if (id === undefined) return;
    if (RUN_ASK_ID.test(id)) { await askRun(id); return; }
    const ask = asks.get(id);
    if (!ask) { void askNext(); return; }
    if (wholeBy(joining)) { asks.delete(id); void report(); void askNext(); return; }
    asking = { id, stop: new AbortController(), pressing: false };
    const { agent: by, folder, why } = ask;
    let answer = null;
    try { answer = await o.asker.folder({ agent: by, folder, why }, asking.stop.signal); } catch {}
    const kind = PRESS_OF[answer];
    if (kind && asks.has(id) && !stop.signal.aborted) {
      asking.pressing = true;
      const sent = await pressed(id, kind), mark = pressedHere.get(id);
      if (!sent.ok && !mark?.said) { if (mark) mark.said = true; o.say(LINE_SAYS.notTaken(sent.said)); }
    } else if (asks.has(id) && !stop.signal.aborted) notice(null, LINE_SAYS.asked(by, named(folder)));
    asking = null;
    void askNext();
  }

  /* A run ask asked at the terminal, as the folder asks are, one at a time with them: her answer there done here and said
   * up the line where this machine's own word counts (connect-run.js answeredHere); else the ask is shown and left to her
   * Profile page. */
  async function askRun(id) {
    const view = runs?.askOf(id);
    if (!view) { void askNext(); return; }
    asking = { id, stop: new AbortController(), pressing: false };
    let answer = null;
    try { answer = o.asker.run ? await o.asker.run(view, asking.stop.signal) : null; } catch {}
    if (answer && runs.askOf(id) && !stop.signal.aborted) {
      asking.pressing = true;
      const r = await runs.answeredHere(id, answer);
      if (!r.ok) o.say(LINE_SAYS.notTaken(r.said));
    } else if (runs.askOf(id) && !stop.signal.aborted) notice(null, COMMAND_SAYS.asked(view.agent, view.command));
    asking = null;
    void askNext();
  }

  /* Her answer to an ask typed at the terminal, as her press of that kind: the op her Profile page's button sends; on the
   * sealed line, her own word (hereSaid). */
  async function pressed(id, kind) {
    if (sealedAt) return hereSaid(id, kind);
    const ask = asks.get(id);
    if (!ask) return { said: WORD_SAYS.noAsk };
    const folderDigestOf = folderDigest(ask.folder);
    const op = kind === 'decline' ? { verb: 'machine-forget', machine, folderDigest: folderDigestOf, ask: id }
      : { verb: 'machine-allow', machine, ask: id, kind, folderDigest: folderDigestOf };
    pressedHere.set(id, { op, folder: ask.folder, said: false });
    const r = await opDone(host, session, op, { machine: o.name, signal: stop.signal, waitMs: S.pressMs });
    return r.code === 0 ? { ok: true } : { said: r.said };
  }

  /* Her answer where she is on the sealed line: done here first, as an allowance obeyed or a request declined, then said
   * up the line as her own word (MachineHere), never a press; where her computer did not say it takes it, not taken. */
  function hereSaid(id, kind) {
    const ask = asks.get(id);
    if (!ask) return { said: WORD_SAYS.noAsk };
    if (!here || !joining) return { said: LINE_SAYS.noHere };
    const at = now(), digest = folderDigest(ask.folder);
    if (kind === 'decline') {
      dropAsk(id, 'pressed');
      did('declined', ask.folder);
      notice(null, LINE_SAYS.declined(named(ask.folder)));
    } else {
      const refused = folderRefused(ask.folder, system, home);
      if (refused) return { said: refused };
      if (gives((e) => allowIn(e, { folder: ask.folder, kind, at: iso(at), ...(kind === 'once' ? { ask: id, until: at + S.onceMs } : {}) }, ctx)) === OTHER_PERSON) return { said: WORD_SAYS.otherPerson };
      dropAsk(id, 'pressed');
      did('allowed', ask.folder);
      notice(null, (kind === 'once' ? LINE_SAYS.allowedOnce : LINE_SAYS.allowedAlways)(agent ?? ask.agent, named(ask.folder)));
      if (kind === 'once') later(S.onceMs, () => void report());
    }
    joining.send({ here: { answer: { ask: id, kind: kind === 'decline' ? 'declined' : kind, folderDigest: digest } } });
    void report();
    return { ok: true };
  }

  const giving = givingAt({ host, person, ctx, now,
    run: runs ? runGiving({ host, person, name: o.name, token: () => runDoor.token, now, did: (what) => did(what, null) }) : null });

  function onAsk(a, via) {
    if (agent === null) return { refused: LINE_SAYS.notJoined };
    if (wholeBy(via)) { did('refused', isObject(a) ? folderPath(a.folder) : null, WHOLE_SAYS.ask(o.name)); return { refused: WHOLE_SAYS.ask(o.name) }; }
    if (!isObject(a) || typeof a.id !== 'string' || !FOLDER_ASK_ID.test(a.id)) return { refused: LINE_SAYS.notAnAsk };
    if (asks.has(a.id)) return { refused: LINE_SAYS.askAgain };
    while (askTimes.length && now() - askTimes[0] >= S.asksWindowMs) askTimes.shift();
    if (askTimes.length >= S.asksPerHour) {
      if (now() - toldPast >= S.asksWindowMs) { toldPast = now(); o.say(LINE_SAYS.tooManyAsks(agent, S.asksPerHour)); }
      did('refused', folderPath(a.folder), LINE_SAYS.asksPast(S.asksPerHour));
      return { refused: LINE_SAYS.asksPast(S.asksPerHour) };
    }
    askTimes.push(now());
    const why = outsideLine(a.why, SAID_WHY_CHARS);
    if (!why) return { refused: LINE_SAYS.noAnswerWhy };
    const f = askedFolder(a.folder, ctx);
    if (f.refused) { did('refused', f.own ?? folderPath(a.folder), f.refused); return { refused: f.refused }; }
    const ask = { id: a.id, folder: f.folder, agent, why, at: iso(now()) };
    asks.set(a.id, ask);
    did('asked', f.folder);
    if (o.asker) { queued.push(a.id); void askNext(); } else notice(null, LINE_SAYS.asked(agent, named(f.folder)));
    later(S.askWaitMs, () => { if (dropAsk(a.id, 'over')) void report(); });
    return { ok: true };
  }

  function onWord(order) {
    const args = isObject(order) ? argsOf(order) : null;
    if (args?.verb === 'machine-forget') {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      const declined = typeof args.ask === 'string' ? dropAsk(args.ask, 'pressed') : undefined;
      if (typeof args.ask === 'string') pressedHere.delete(args.ask);
      if (declined) { did('declined', declined.folder); notice(null, LINE_SAYS.declined(named(declined.folder))); }
      const gone = closes((e) => allowedOut(e, (x) => folderDigest(x.folder) === args.folderDigest, ctx));
      for (const x of gone) { did('removed', x.folder); notice(null, LINE_SAYS.removed(named(x.folder))); }
      return { ok: true };
    }
    const checked = checkWord(order, {
      key, person, machine, asks, now: now(), marginMs: S.clockMarginMs, system, home,
      seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now(),
    });
    if (checked.why) {
      const id = isObject(args) && typeof args.ask === 'string' ? args.ask : null, mark = id === null ? undefined : pressedHere.get(id);
      did('refused', asks.get(id)?.folder ?? mark?.folder ?? null, checked.why);
      if (mark && !mark.said && samePress(mark.op, args)) { mark.said = true; notice(null, LINE_SAYS.notObeyed(named(mark.folder), checked.why)); }
      return { refused: checked.why };
    }
    const { args: a, ask, until } = checked, at = now();
    const allowedHere = gives((e) => {
      e.seen = Object.fromEntries(Object.entries(e.seen ?? {}).filter(([, ms]) => ms > at));
      e.seen[order.id] = until;
      allowIn(e, { folder: ask.folder, kind: a.kind, at: iso(at), ...(a.kind === 'once' ? { ask: ask.id, until: at + S.onceMs } : {}) }, ctx);
    });
    if (allowedHere === OTHER_PERSON) { did('refused', ask.folder, WORD_SAYS.otherPerson); return { refused: WORD_SAYS.otherPerson }; }
    pressedHere.delete(ask.id);
    dropAsk(ask.id, 'pressed');
    did('allowed', ask.folder);
    notice(null, (a.kind === 'once' ? LINE_SAYS.allowedOnce : LINE_SAYS.allowedAlways)(agent ?? ask.agent, named(ask.folder)));
    if (a.kind === 'once') later(S.onceMs, () => void report());
    return { ok: true };
  }

  function onOver(id) {
    if (typeof id !== 'string') return { refused: LINE_SAYS.notAnAsk };
    if (RUN_ASK_ID.test(id)) { runs?.onOver(id); return { ok: true }; }
    dropAsk(id, 'over');
    closes((e) => allowedOut(e, (x) => x.kind === 'once' && x.ask === id, ctx));
    return { ok: true };
  }

  /* A read through the one gate, any folder where her whole computer is given on `via`; an allowed folder found gone is
   * said to her too, as one this machine could not read. */
  const reached = (wanted, via) => {
    const r = reach(wanted, allowed().map((a) => a.folder), ctx, wholeBy(via) ? walls : null);
    if (r.gone) notice(`gone ${r.gone}`, LINE_SAYS.unreadable(named(r.gone)));
    return r;
  };

  function onLook(f, via) {
    const r = reached(f.look, via);
    const form = folderPath(f.look);
    if (r.refused) { did('refused', form, r.refused); return { refused: r.refused }; }
    if (!r.stat.isDirectory()) return { refused: LINE_SAYS.aFile(form) };
    const listed = look(r.real, { after: f.after, ...sizes, whole: r.whole });
    did('looked', form);
    notice(`looked ${form}`, LINE_SAYS.looked(agent, named(form)));
    return listed;
  }

  async function onCopy(f, via) {
    const form = folderPath(f.copy);
    const r = reached(f.copy, via);
    if (r.refused) { copies.delete(form); did('refused', form, r.refused); return { refused: r.refused }; }
    if (f.list === true) {
      let c = copies.get(form);
      if (!c || !f.after) {
        const listed = await copyList(r, form, S.copyFiles);
        if (listed.refused) { did('refused', form, listed.refused); return { refused: listed.refused }; }
        const still = reached(f.copy, via);
        if (still.refused) { did('refused', form, still.refused); return { refused: still.refused }; }
        c = { ...listed, paths: new Set(listed.files.map((x) => x.path)) };
        copies.set(form, c);
      }
      const from = Number.isInteger(f.after) && f.after > 0 ? f.after : 0;
      return { files: c.files.slice(from, from + sizes.pageEntries), more: from + sizes.pageEntries < c.files.length, ...(c.file ? { file: true } : {}) };
    }
    if (typeof f.get === 'string') {
      if (!copies.get(form)?.paths.has(f.get)) return { refused: `${f.get} is not a file of this copy` };
      return pieceOf(r, f.get, f.at, S.piece);
    }
    if (f.end === true) {
      copies.delete(form);
      did('copied', form);
      notice(`copied ${form}`, LINE_SAYS.copied(agent, named(form)));
      return { ok: true };
    }
    return { refused: LINE_SAYS.unknown };
  }

  /* A frame of a run, taken on a sealed joining alone (onFrame, the contract's SEALED_ONLY): refused as not offered on a
   * system with no commands, or by a run that holds none. */
  async function onRunFrame(f) {
    if (agent === null) return { refused: LINE_SAYS.notJoined };
    if (!runs) return 'runStop' in f ? { ok: true } : 'runHeld' in f ? { notHeld: true } : { refused: RUN_REFUSED_SAYS.system(), ...('run' in f ? { why: 'system' } : {}) };
    if ('run' in f) return runs.onRun(f.run);
    if ('runWord' in f) return runs.onWord(f.runWord);
    if ('runHeld' in f) return runs.onHeld(f.runHeld);
    return runs.onStop(f.runStop);
  }

  async function onFrame(f, via, first = false) {
    if (!isObject(f) || !Number.isInteger(f.n)) return;
    let answer;
    try {
      if (isObject(f.joined)) {
        agent = outsideLine(f.joined.agent, SAID_NAME_CHARS) || '?';
        sizes = { pageEntries: lower(S.pageEntries, f.joined.pageEntries), folderEntries: lower(S.folderEntries, f.joined.folderEntries) };
        runs?.bounds(f.joined.run);
        running({ agent });
        if (!saidConnected) { saidConnected = true; o.say(LINE_SAYS.connected(agent, allowed().map((a) => ({ ...a, folder: named(a.folder) })))); }
        const byLanes = !!via?.lane && Array.isArray(f.joined.lanes) && f.joined.lanes.includes(DOWN_CAN), byLetGo = f.joined.letGo === true;
        const ssh = via ? await road?.joined(via, f.joined.ssh, { byLanes, byLetGo, through: f.joined.tunnel }) : null;
        prompts?.joined(f.joined, !!via);
        work?.joined(f.joined, via);
        verbsKept();
        const gave = givesOn(via);
        if (via) told = { via, gave: JSON.stringify(gave) };
        const can = [...gave.can, ...(ssh ? ['run-ssh'] : [])];
        if (says?.joined(f.joined, !!via)) can.splice(can.includes('run-ssh') ? can.length - 1 : can.length, 0, SAYS_CAN);
        if (work?.takes(WORKSPACE_CAN)) {
          can.push(WORKSPACE_CAN);
          const door = work.door();
          if (door) try { running({ workDoor: keepDoor(host, door) }); } catch { did('refused', null, WORKSPACE_SAYS.noSession); }
        }
        if (gave.prompts) can.push(PROMPTS_CAN);
        if (gave.many) can.push('run-many');
        if (work?.takes(VERBS_CAN)) can.push(VERBS_CAN);
        if (ssh && byLanes) can.push(DOWN_CAN);
        if (ssh && byLetGo) can.push(LET_GO_CAN);
        if (ssh && runs.canHold()) can.push('run-held');
        if (ssh && gave.tunnel) can.push(TUNNEL_CAN);
        const on = gave.on, taken = work?.taken();
        answer = { hello: { name: o.name, system, ...(can.length ? { can, on } : {}), ...(ssh ? { ssh } : {}), ...(taken ? { workspace: taken } : {}) } };
      } else if ('given' in f) {
        answer = { gives: { allowed: allowed().map(({ folder, kind }) => ({ folder, kind })) } };
      } else if (SEALED_ONLY.some((k) => k in f)) {
        if (!sealedAt || !via) { answer = { refused: NOT_SEALED(o.name) }; did('refused', null, answer.refused); }
        else if ('here' in f) answer = { refused: LINE_SAYS.unknown };
        else answer = await onRunFrame(f);
      }
      else if ('ask' in f) answer = onAsk(f.ask, via);
      else if ('word' in f) answer = onWord(f.word);
      else if ('over' in f) answer = onOver(f.over);
      else if ('look' in f) answer = onLook(f, via);
      else if ('copy' in f) answer = await onCopy(f, via);
      else if ('heard' in f) answer = says && via ? says.onHeard(f.heard) : { refused: LINE_SAYS.unknown };
      else if ('letGone' in f) answer = road && via ? road.onLetGone(f, via) : { refused: LINE_SAYS.unknown };
      else answer = (via && prompts?.heard(f)) ?? { refused: LINE_SAYS.unknown };
    } catch (e) {
      const which = folderPath(f.look ?? f.copy ?? f.ask?.folder ?? '') ?? 'that folder';
      const closed = privacyRefused(e, system);
      if (closed) notice(`closed ${which}`, FOLDER_SAYS.privacy(named(which)));
      answer = { refused: closed ? FOLDER_SAYS.privacy(which) : LINE_SAYS.unreadable(which) };
    }
    const went = await up(f.n, answer, via);
    if (went && first && via && answer?.hello) { upAt = clock(); runs?.adopted(f.joined.run?.held); }
    if (went && answer?.hello) prompts?.said(answer.hello.can?.includes(PROMPTS_CAN) === true);
    if (went && isObject(f.joined) && answer?.hello) work?.said(via, answer.hello);
    if (first && isObject(f.joined) && sealedAt && via) {
      if (joining === via) o.standing?.(true);
      o.joinedSealed?.(f.joined);
    }
    if (!('copy' in f) || f.end === true) await report();
  }

  /* Whether the host has joined the line to her computer now: said once while it waits for the first joining. */
  let saidWaiting = false;
  function onStanding(standing) {
    running({ joined: standing === 'joined' });
    if (standing === 'apart' && !saidConnected && !saidWaiting) { saidWaiting = true; o.say(LINE_SAYS.waiting); }
  }

  /* What the joining that ended asked of commands, held or closed (connect-run.js apart); closed at once where this run ends. */
  const runsApart = () => { if (stop.signal.aborted) runs?.close(); else runs?.apart(upAt); };
  /* The joining of the sealed line ended: its ssh stopped and its files removed. */
  function endJoining() {
    const j = joining;
    joining = null;
    here = false;
    if (j) { j.end(); running({ joined: false }); o.standing?.(false); runsApart(); void road?.apart(j); work?.apart(j); }
    says?.apart();
    prompts?.apart();
  }

  /* What stands for the key's file and the sign-in's in the ssh of the joining `id`, where the app keeps them: → { own, over()
   * once ssh signed in, gone() once it ended }, or null where they could not be opened. */
  async function ownRoad(id) {
    let signedIn = null, pipe = null;
    const said = (text) => notice('pipe', text);
    try {
      signedIn = await agentHere.hold();
      pipe = await relayHere({ folder: runDoor.folder, secrets: linePlace(host), host, door: doorPath, joining: id, session, error: said });
    } catch { signedIn?.(); return null; }
    return { own: { identity: appPlace(host).pub, agent: agentHere.at, relay: pipe.words }, over: signedIn, gone: () => { signedIn(); pipe.end(); } };
  }

  /* This computer's key: → { key, … }, or { why } or null where there is none to sign in with. */
  const keyHere = () => (o.kept ? o.kept.own() : keptKey({ host, system }));
  /* The ssh of the joining `id` started against `hostKey` alone (connect-ssh.js sealedJoining), `way` what stands for the
   * key's file and the sign-in's (ownRoad), let go once it ended. */
  function sshOf(id, hostKey, way, { frameBytes, control } = {}) {
    const j = sealedJoining({ host, door: doorPath, joining: id, machine, hostKey, env: o.env ?? process.env, system, own: way?.own, frameBytes, control });
    if (j.why) way?.gone(); else void j.ended.then(() => way?.gone());
    return j;
  }
  /* The socket the lanes of the run's joining number `n` go over, in its door folder, or null where they stay on the frames: Windows' ssh
   * shares no connection, a folder gone or a path too long for a socket, which would end that ssh, or the frames asked for (LANES_VARIABLE). */
  function laneSocket(n) {
    if (system === 'win32' || !runDoor.folder || (o.env ?? process.env)[LANES_VARIABLE] === LANES_FRAMES) return null;
    const at = path.join(runDoor.folder, `line-${n}`);
    return controls(at) && fs.existsSync(runDoor.folder) ? at : null;
  }
  /* The same for a guest line (connect-guest.js `open`). */
  async function guestSsh({ joining: id, hostKey }) {
    const own = keyHere();
    if (!own?.key) return { why: own?.why ?? KEY_SAYS.none(hostName(host)) };
    const way = agentHere ? await ownRoad(id) : null;
    if (agentHere && !way) return { why: SSH_SAYS.noRelay };
    const j = sshOf(id, hostKey, way, { frameBytes: MACHINE_GUEST_FRAME_BYTES });
    return j.why ? j : { ...j, over: () => way?.over() };
  }

  /* Computers of hers this run said it would not join without her act, so each is said once; her act on each, asked once. */
  const toldOther = new Set(), actOn = new Map();
  /* A joining the bell said: its vouch checked, her computer pinned or its new key taken, then its ssh started against
   * the key vouched for alone, its frames read from it. One of another computer, or whose vouch does not count, ends every command held. */
  async function onJoined({ joining: id, vouch }) {
    endJoining();
    const mine = ++joinings;
    if (typeof id !== 'string' || !JOINING_ID.test(id)) return;
    const pin = readState()[host]?.computer ?? null;
    const v = checkVouch(vouch, { key, person, pinned: pin?.id ?? null, now: now(), marginMs: S.clockMarginMs });
    if (v.why || v.other) runs?.close();
    if (v.why) { did('refused', null, v.why); notice(`vouch ${v.why}`, LINE_SAYS.notJoinedWhy(v.why)); return; }
    if (v.other) {
      if (toldOther.has(v.computer)) return;
      if (!o.asker?.computer) { toldOther.add(v.computer); o.say(LINE_SAYS.otherComputer(hostName(host))); return; }
      if (!actOn.has(v.computer)) actOn.set(v.computer, o.asker.computer(host, stop.signal).then((act) => {
        if (act?.taken !== true) { toldOther.add(v.computer); if (!stop.signal.aborted) o.say(act?.why ?? LINE_SAYS.computerNotConfirmed); return false; }
        changeEntry(host, (e) => { e.allowed = []; servedForgotten(e); e.computer = { id: v.computer, key: v.key }; });
        did('computer-other', null);
        o.say(LINE_SAYS.computerTaken);
        return true;
      }, () => false));
      if (!(await actOn.get(v.computer)) || mine !== joinings || stop.signal.aborted) return;
    } else if (!pin) changeEntry(host, (e) => { e.computer = { id: v.computer, key: v.key }; });
    else if (pin.key !== v.key) {
      changeEntry(host, (e) => { e.computer = { id: v.computer, key: v.key }; });
      did('computer-key', null);
      o.say(LINE_SAYS.computerKeyChanged);
    }
    const own = keyHere();
    if (!own?.key) { notice('own key', LINE_SAYS.notJoinedWhy(own?.why ?? KEY_SAYS.none(hostName(host)))); return; }
    const way = agentHere ? await ownRoad(id) : null;
    if (agentHere && !way) { notice('ssh', SSH_SAYS.noRelay); return; }
    if (mine !== joinings || stop.signal.aborted) { way?.gone(); return; }
    const j = sshOf(id, v.key, way, { control: laneSocket(mine) });
    if (j.why) { notice('ssh', j.why); return; }
    joining = j;
    joinedTo = { computer: v.computer, key: v.key };
    running({ joined: true });
    void (async () => {
      let first = true;
      for await (const f of j.frames) {
        if (joining !== j) break;
        const isFirst = first;
        first = false;
        if (isFirst) way?.over();
        if ('stream' in f) { if (work?.has(f.stream)) work.heard(f, j); else road?.heard(f, j); continue; }
        if (isObject(f.joined)) here = f.joined.here === true;
        void onFrame(f, j, isFirst);
      }
    })();
    j.ended.then(({ code, said }) => {
      if (joining !== j) return;
      joining = null;
      here = false;
      running({ joined: false });
      o.standing?.(false);
      runsApart();
      says?.apart();
      prompts?.apart();
      void road?.apart(j);
      work?.apart(j);
      if (code !== 0 && !stop.signal.aborted) notice('ssh ended', SSH_SAYS.ended(said));
    });
  }

  /* The joining whose hello said what this machine gives, and what it said (givesOn); the bell of the line open now, and
   * whether it was ended to be rung again at once. */
  let told = null, bell = null, ringAgain = false, lookingAgain = false;
  /* The wait before the next bell ended at once, where one is under way; when the next look for a wake is due and how late the last one came,
   * when the app last said that this machine is about to sleep, and the last wake after which the line was opened again. */
  let ringNow = null, lookDue = 0, lastLate = 0, sleepAt = null, wokeAt = -Infinity;
  /* Nothing in hand on the joining now: no command asked or running, no program's words or prompt, no copy, and no
   * connection up either way, one only kept into her workspace or for her agent's commands among those until it is let go. */
  const quietButUp = () => !runs?.busy() && !says?.busy() && !prompts?.busy() && copies.size === 0;
  const joiningQuiet = () => quietButUp() && !work?.busy() && !road?.open();
  /* What is only kept let go (connect-workspace.js, connect-sshd.js letGo), her agent's connections only while nothing
   * else is in hand: → whether a command of her agent's may still be on one of those. */
  async function letGo() {
    const [held] = await Promise.all([quietButUp() && road?.letGo(), work?.letGo()]);
    return held === true;
  }
  /* What this machine gives said again to her computer, which reads it from a joining's hello alone: looked at once the
   * frame in hand is answered, and where it differs from what the joining's hello said, that joining ended as `apart`
   * ends one and the bell rung again at once, so the next joining's hello says it. While something is in hand on the
   * joining it waits, what is only kept there let go, looked at again as a stream up ends and every watchMs: what closes has been done already (commandsDoor, the session road),
   * so her computer only learns it once the joining is quiet. A change that alters nothing rings nothing. */
  function sayAgain() { later(0, () => saidAgain()); }
  function saidAgain() {
    if (!told || told.via !== joining || stop.signal.aborted || told.gave === JSON.stringify(givesOn(joining))) return;
    if (!joiningQuiet()) {
      void letGo();
      if (!lookingAgain) { lookingAgain = true; later(S.watchMs, () => { lookingAgain = false; saidAgain(); }); }
      return;
    }
    joinAgain();
  }
  /* The joining now ended as `apart` ends one and the bell rung again at once. */
  function joinAgain() {
    told = null;
    ringAgain = true;
    endJoining();
    bell?.abort();
  }
  /* This machine woke after `ms` of sleep, at least wokeMs: her computer gave the joining up meanwhile, whatever this end
   * still holds of it, so it is ended here and the bell, silent since, rung again at once. */
  function woke(ms) {
    runs?.heldLook();
    wokeAt = clock();
    lookDue = wokeAt + S.wokeLookMs;
    lastLate = 0;
    sleepAt = null;
    logLine(host, 'session', null, iso(wokeAt), LINE_SAYS.woke(ms));
    if (ringNow) { wait = S.retryFirstMs; ringNow(); } else joinAgain();
  }
  /* A look every wokeLookMs: one that comes late was held up by a sleep that long. */
  function wokeLook() {
    lookDue = clock() + S.wokeLookMs;
    later(S.wokeLookMs, () => {
      lastLate = Math.max(clock() - lookDue, 0);
      if (lastLate >= S.wokeMs) woke(lastLate);
      else { runs?.heldLook(); if (joining && lastLate < S.wokeLookMs) upAt = clock(); }
      wokeLook();
    });
  }
  /* The app's word that this machine woke, how long it slept being the longer of what the looks and the app's word of the
   * sleep tell. After a sleep shorter than wokeMs the line may still stand, a command on it, and its own signs of life
   * judge it. A wake a look saw already is passed over. */
  function wokeSaid() {
    const at = clock(), ms = Math.max(at - lookDue, lastLate, sleepAt === null ? 0 : at - sleepAt);
    sleepAt = null;
    if (at - wokeAt < S.wokeLookMs) return;
    if (ms >= S.wokeMs) woke(ms); else logLine(host, 'session', null, iso(at), LINE_SAYS.wokeSoon(ms));
  }

  /* One line, open until it drops: → 'dropped', or the end it met. Her setup at a terminal comes first, once. */
  let gaveAt = false, setupDone = !o.give;
  async function oneLine() {
    if (!key) {
      const k = await kernelKey();
      if (!(k instanceof crypto.KeyObject)) return 'dropped';
      key = k;
    }
    if (o.give && !gaveAt) {
      gaveAt = true;
      await o.give(giving, stop.signal);
      setupDone = true;
      if (stop.signal.aborted) return 'dropped';
      if (o.handsOver?.()) return end({ code: 0, handedOver: true });
    }
    let res;
    bell = new AbortController();
    try {
      res = await fetch(`${host}${sealedAt ? machinesPathOf(doorPath, 'bell') : `${MACHINES_PATH}/line`}`, { method: 'POST', signal: AbortSignal.any([stop.signal, bell.signal]),
        headers: { authorization: `Session ${session}`, accept: 'application/x-ndjson', 'content-type': 'application/json' }, body: JSON.stringify({ machine, name: o.name }) });
    } catch { return 'dropped'; }
    if (res.status === 401) return signedOut();
    if (res.status === 404 && sealedAt) { try { await res.body?.cancel(); } catch {} notice('no door', LINE_SAYS.noDoorNow(hostName(host))); return 'dropped'; }
    if (res.status === 404) return end({ code: 1, why: LINE_SAYS.noRoute(host) });
    if (res.status === 400 || res.status === 403) {
      let said = {};
      try { said = await res.json(); } catch {}
      return end({ code: 1, why: outsideLine(said.refused ?? said.error ?? hostAnswered(host, res.status), SAID_HOST_CHARS) });
    }
    if (res.status !== 200) { try { await res.body?.cancel(); } catch {} return 'dropped'; }
    running({ connected: true });
    wait = S.retryFirstMs;
    await report(true);
    const dec = new TextDecoder();
    let buf = '';
    try {
      for await (const chunk of res.body) {
        buf += dec.decode(chunk, { stream: true });
        for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
          let f = null;
          try { f = JSON.parse(buf.slice(0, nl)); } catch {}
          buf = buf.slice(nl + 1);
          if (sealedAt && f?.computer === 'joined') void onJoined(f);
          else if (sealedAt && f?.computer === 'apart') { ownKept(f.own); endJoining(); onStanding('apart'); }
          else if (!sealedAt && isObject(f?.down)) void onFrame(f.down);
          else if (!sealedAt && (f?.computer === 'joined' || f?.computer === 'apart')) onStanding(f.computer);
          else if (typeof f?.closed === 'string' && f.closed === LINE_REPLACED) {
            if (++replaced > S.replacedTries) end({ code: 1, why: LINE_SAYS.replaced });
            else { notice(null, LINE_SAYS.replacedAgain); wait = Math.min(S.retryFirstMs * 2 ** replaced, S.retryMaxMs); }
          }
        }
      }
    } catch {}
    endJoining();
    running({ connected: false, joined: false });
    return 'dropped';
  }

  /* Another terminal's word, read from the file: an off for this run ends it; a folder forgotten is reported. */
  watched = () => {
    const e = readState()[host];
    if (e?.running?.off === runDoor.token) end({ code: 0 });
    else { void report(); runs?.watch(); road?.watch(); prompts?.watch(); work?.watch(); verbsKept(); sayAgain(); }
  };
  fs.watchFile(statePath(host), { interval: S.watchMs }, watched);
  o.looks?.(watched);
  o.inHand?.(async () => {
    if (!quietButUp() || guests?.busy()) return true;
    return await letGo() || !quietButUp() || !!work?.busy() || !!guests?.busy();
  });

  /* Whether nothing is in hand: her setup over, no ask waiting for her or asked where she is, no command, session, prompt, guest line or copy running; streams up apart. */
  const quiet = () => setupDone && asks.size === 0 && queued.length === 0 && !asking && quietButUp() && !guests?.busy();
  /* `yieldsWhen()`, looked at every yieldLookMs while the line is quiet, ends the run { code: 0, yielded: true } once it
   * says yes, what is only kept is let go, and the line is still quiet with no connection up. */
  if (o.yieldsWhen) {
    const look = async () => {
      if (stop.signal.aborted) return;
      let yes = false;
      try {
        if (quiet() && (await o.yieldsWhen()) === true) {
          await letGo();
          yes = quiet() && joiningQuiet();
        }
      } catch {}
      if (yes) end({ code: 0, yielded: true });
      else later(S.yieldLookMs, look);
    };
    later(S.yieldLookMs, look);
  }

  if (sealedAt) {
    wokeLook();
    o.sleeps?.({ willSleep: () => { sleepAt = clock(); logLine(host, 'session', null, iso(sleepAt), LINE_SAYS.sleeps); }, didWake: wokeSaid });
  }
  while (!stop.signal.aborted) {
    await oneLine();
    if (stop.signal.aborted) break;
    if (ringAgain) { ringAgain = false; continue; }
    await new Promise((done) => {
      ringNow = () => { clearTimeout(t); done(); };
      const t = setTimeout(done, runs?.holding() ? Math.min(wait, S.heldRetryMs) : wait);
      stop.signal.addEventListener('abort', () => ringNow?.(), { once: true });
    });
    ringNow = null;
    wait = Math.min(wait * 2, S.retryMaxMs);
  }
  const last = joining;
  endJoining();
  await guests?.end();
  await last?.ended;
  await road?.end();
  await agentHere?.end();
  return finish(ended ?? { code: 0 });

  function finish(result) {
    if (watched) { fs.unwatchFile(statePath(host), watched); o.looks?.(null); o.inHand?.(null); o.sleeps?.(null); }
    for (const t of timers) clearTimeout(t);
    endJoining();
    queued.splice(0);
    asking?.stop.abort();
    runs?.end();
    says?.end();
    prompts?.end();
    work?.end();
    changeEntry(host, (e) => {
      if (e.running && e.running.token !== runDoor.token) return;
      e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
      delete e.running;
    });
    if (ownDoor) runDoor.close();
    return result;
  }
}
