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
 * allowance only after checkWord; a look and a copy only through `reach`. What leaves is checked at
 * the moment it leaves: an answer made in one step against the folders allowed in that step, one made across a wait (a
 * copy's list, a chat's answer) against them again once the wait is over. Her Claude chats
 * (connect-chats.js) only while her switch is on, and only in the folders allowed now, read fresh from the file at each frame: switched on only after
 * checkChats, closed as it comes, by `atelier connect chats off` and when the run ends. The door to her running Claude
 * Code sessions (connect-door.js) only on a sealed joining, only where her
 * computer handed its bounds (as her computer's settings offer it) and only while she opened it at a terminal here: opened only there, never by a frame or an
 * op, open as she left it across runs and restarts, closed by her word `machine-door` with `on` false, by her at a
 * terminal, by a run that did not do as told, where her computer no longer offers it, at logout, at a sign-in crossed out
 * (Disconnect on her Profile page), and where another person, another key of the system's or another computer of hers
 * takes this one; her standing word (connect-state.js sessionsWord) ends with the door, and what she set to last until
 * atelier connect ends ends with the run that held the line then; her word lowers her level and her reach as it
 * comes. Her standing word counts only where this machine's own word counts and her computer said it reads the door's
 * later words (`doorReads`), and only for a question resting on a message of hers in her own 1:1 and the kernel's ticket
 * for that one question on it, checked against the chat and the computer the joining's vouch names, the ticket's id kept
 * as seen (machine.js checkStandingWord); a question to a session is asked of her where she is by
 * the same asker as a folder's request, one act at a time with her chats and her commands, and what came of it goes up
 * only to a wait for it on the joining it was asked on, checked again as it leaves. Tasks for a new Claude Code session
 * here (connect-task.js) only on a sealed joining, only where her computer handed a task's bounds, and only while she
 * switched them on by typing this computer's name at a terminal here: switched off by her word `machine-task` with `on`
 * false, at a terminal, and with this computer's entry where another person, another key of the system's or another
 * computer of hers takes it; her word lowers her level and stops a task as it comes; her standing word for them counts
 * only where this machine's own word counts, and only for a task resting on a message of hers in her own 1:1 and the
 * kernel's ticket for that one task on it (machine.js checkStandingWord). Her answers, the agent's reads and every refusal are lines of the machine's own log, and a notice
 * where she can see it.
 *
 * At a terminal (connect-terminal.js) she gives before the line opens: a folder given there is allowed always, as her
 * press on "Always allow this folder" allows it, and her chats opened there are said open in the hello her computer goes
 * by. An ask is asked where she is, by an asker (the terminal's, or the system's own dialog in the background,
 * connect-dialog.js), one at a time in the order they came; her answer goes up as her press, the op the portal's buttons
 * send (opDone), so the kernel signs it and her computer hands it down as her word, checked here as any other. That her
 * press did not count is said to her once, whether its op fails or her word is refused here, before or after the op
 * ended; a refused word is said so only when it is the very press she made here, so no word of the computer's speaks for
 * a press she did not make.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { askHost, hostAnswered, MACHINES_PATH, localTime } from './session.js';
import { lineTyped } from './value-in.js';
import {
  FOLDER_ASK_ID, RUN_ASK_ID, checkWord, checkChats, argsOf, folderDigest, folderPath, folderRefused, MACHINE_SYSTEMS, WORD_SAYS, CHATS_SAYS, DID_WITHOUT_FOLDER,
  RUN_REFUSED_SAYS, DOOR_SAYS, DOOR_HERS, PAGE_DOOR_LEVELS, PAGE_DOOR_REACHES, checkStandingWord, DOOR_WORD, TASK_WORD, TASK_SAYS, TASK_HERS, PAGE_TASK_LEVELS, TASK_DIDS,
} from './machine.js';
import { commandsDoor, runGiving, ownPlaces, RUN_SYSTEMS, COMMAND_SAYS } from './connect-run.js';
import { credentialsDir } from './session.js';
import { machinesPathOf, doorPathOf, checkVouch, isDoorRefusal, kernelKeyFingerprint, JOINING_ID, SEALED_ONLY, NOT_SEALED } from './machine-line.js';
import { sealedJoining, SSH_SAYS } from './connect-ssh.js';
import { keptKey, KEY_SAYS } from './connect-key.js';
import { SIGNIN_SAYS } from './connect-signin.js';
import { askedFolder, givenFolder, reach, look, copyList, pieceOf, privacyRefused, FOLDER_SAYS } from './connect-folders.js';
import { chatsDoor, CHATS_SYSTEMS, DOOR_SAYS as CHATS_HERE_SAYS } from './connect-chats.js';
import { sessionsDoor, SESSIONS_SETTINGS, UNANSWERED } from './connect-door.js';
import { tasksDoor, tasksGiving, TASKS_SETTINGS } from './connect-task.js';
import {
  changeEntry, changeAs, OTHER_PERSON, openDoor, claim, machineAt, allowedNow, allowIn, allowedOut, chatsAt, chatsOpened, chatsClosed, sessionsAt, sessionsOpened,
  sessionsClosed, sessionsOffered, sessionsWordAt, sessionsWordSet, sessionsWordLowered, sessionsWordLapsed, logLine, lately, readState, statePath,
  tasksAt, tasksSwitchedOn, tasksSwitchedOff, tasksForgotten, tasksWordAt, tasksWordSet, tasksWordLowered, taskEndKept, taskEndsAt, taskEndTaken,
} from './connect-state.js';
import { opDone } from './ops.js';
import { outsideLine } from './terminal-select.js';
import {
  PIECE, MACHINE_PRESS_MS, MACHINE_ONCE_MS, MACHINE_ASKS_PER_HOUR, MACHINE_ASKS_WINDOW_MS, MACHINE_ASK_WAIT_MS, MACHINE_CLOCK_MARGIN_MS, MACHINE_PAGE_ENTRIES,
  MACHINE_FOLDER_ENTRIES, MACHINE_COPY_FILES, MACHINE_RETRY_FIRST_MS, MACHINE_RETRY_MAX_MS, MACHINE_REPLACED_TRIES, MACHINE_NOTICE_EVERY_MS, MACHINE_LATELY, MACHINE_WATCH_MS, MACHINE_YIELD_LOOK_MS,
  CHATS_PAGE_ENTRIES, CHATS_QUESTION_CHARS, CHATS_ANSWER_CHARS, CHATS_TITLE_CHARS, CHATS_RUN_MS, CHATS_CHAT_BYTES, SAID_NAME_CHARS, SAID_WHY_CHARS,
  SAID_HOST_CHARS, SAID_PATH_CHARS,
} from './limits.js';

/* The settings a line holds to, each named in limits.js. */
export const LINE_SETTINGS = Object.freeze({
  onceMs: MACHINE_ONCE_MS, asksPerHour: MACHINE_ASKS_PER_HOUR, asksWindowMs: MACHINE_ASKS_WINDOW_MS, askWaitMs: MACHINE_ASK_WAIT_MS,
  clockMarginMs: MACHINE_CLOCK_MARGIN_MS, pageEntries: MACHINE_PAGE_ENTRIES, folderEntries: MACHINE_FOLDER_ENTRIES, copyFiles: MACHINE_COPY_FILES,
  retryFirstMs: MACHINE_RETRY_FIRST_MS, retryMaxMs: MACHINE_RETRY_MAX_MS, replacedTries: MACHINE_REPLACED_TRIES, noticeEveryMs: MACHINE_NOTICE_EVERY_MS, lately: MACHINE_LATELY,
  watchMs: MACHINE_WATCH_MS, yieldLookMs: MACHINE_YIELD_LOOK_MS, pressMs: MACHINE_PRESS_MS, piece: PIECE, chats: Object.freeze({
    pageEntries: CHATS_PAGE_ENTRIES, questionChars: CHATS_QUESTION_CHARS, answerChars: CHATS_ANSWER_CHARS, titleChars: CHATS_TITLE_CHARS, runMs: CHATS_RUN_MS,
    chatBytes: CHATS_CHAT_BYTES,
  }),
  door: SESSIONS_SETTINGS,
  task: TASKS_SETTINGS,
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
  chatsOn: (agent) => `${agent} may now see the list of your Claude chats in the folders you gave this computer and ask a copy of one a question, until you switch them off.`,
  chatsOff: 'Your Claude chats on this computer are closed again.',
  chatsClosedHere: 'Your Claude chats on this computer are closed: your agent can no longer see them or ask them.',
  chatsNotOpen: 'Your Claude chats on this computer were not open.',
  chatsListed: (agent) => `${agent} looked at the list of your Claude chats.`,
  chatAsked: (agent, project) => `${agent} asked your Claude chat in ${project} a question: a copy of it answered, and the chat itself is unchanged.`,
  doorOff: 'Questions to your Claude Code sessions on this computer are closed again.',
  doorListed: (agent) => `${agent} looked at the list of your Claude Code sessions running here.`,
  doorNotSent: DOOR_HERS.notSent,
  doorAsked: (agent, name, project) => `${agent} asks to send a question to your Claude Code session ${name} in ${project}: you answer it on your Profile page, under Connected computers.`,
  doorSending: (agent, name, project) => `${agent}'s question is being sent to your Claude Code session ${name} in ${project}, and stays in that session.`,
  doorSendingUnasked: (agent, name, project) => `${agent}'s question is being sent to your Claude Code session ${name} in ${project} without asking you, as you chose here, and stays in that session.`,
  doorWaiting: (agent, name, until) => `Your session ${name} is working: ${agent}'s question waits and is sent once it is idle, until ${until} at most.`,
  doorGoneUnasked: (agent, name) => `${agent}'s question was not sent: your session ${name} is no longer the one it was for, or did not take it.`,
  doorLowered: 'Your Profile page lowered how questions reach your Claude Code sessions on this computer.',
  doorBusy: (agent, name) => `${agent}'s question was not sent: your session ${name} was working when you pressed Send.`,
  doorGone: (agent, name) => `${agent}'s question was not sent: your session ${name} is no longer the one you pressed, or did not take it.`,
  doorHeld: (agent, name) => `Your session ${name} holds ${agent}'s question for your approval in its own window.`,
  doorAnswered: (agent, name) => `Your session ${name} replied to ${agent}'s question, and its reply went to ${agent}.`,
  doorKept: (agent, name) => `Your session ${name} replied to ${agent}'s question, and its reply was kept here for you.`,
  doorNoAnswer: (agent, name) => `No answer came from your session ${name} within the wait: ${agent}'s question stays in that session.`,
  taskAsked: (agent, folder) => `${agent} asks to start a new Claude Code session in ${folder} to do a task: you answer it on your Profile page, under Connected computers.`,
  taskStarting: (agent, folder) => `A new Claude Code session in ${folder} does ${agent}'s task now, as you: Stop on your Profile page, or atelier connect tasks off here, ends it.`,
  taskStartingUnasked: (agent, folder) => `A new Claude Code session in ${folder} does ${agent}'s task now, as you, without asking you, as you chose here: Stop on your Profile page, or atelier connect tasks off here, ends it.`,
  taskGone: (agent, folder) => `${agent}'s task was not started: tasks were switched off, ${folder} is no longer given, or Claude Code was not found here.`,
  taskAnswered: (agent, folder) => `The session in ${folder} ended, and its answer went to ${agent}. It is saved in your Claude Code history.`,
  taskUnanswered: (agent, folder) => `The session in ${folder} ended with no answer for ${agent}. It is saved in your Claude Code history.`,
  taskFailed: (agent, folder) => `Claude Code could not do ${agent}'s task in ${folder}.`,
  taskStopped: (agent, folder) => `${agent}'s task in ${folder} was stopped: what its session did before stays done.`,
  taskTimedOut: (agent, folder) => `${agent}'s task in ${folder} ran out of its time and was ended: what its session did before stays done.`,
  taskSaved: (session) => `That session is saved in your Claude Code history as ${session}.`,
  tasksOff: 'Tasks for a new Claude Code session on this computer are switched off.',
  tasksLowered: 'Your Profile page lowered how tasks start on this computer: each one asks you again.',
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
  keyTaken: 'This computer is connected again with the system\'s new key. Nothing is allowed yet, and questions to your Claude Code sessions are closed: you open them again with atelier connect, under Sessions.',
  kernelKey: (fingerprint) => `The system's key: ${fingerprint}. Your approve page shows it under the same name: if the two differ, type atelier connect logout here at once.`,
  noKey: (host) => `the host at ${host} gave no key to check her answers with`,
  noRoute: (host) => `the host at ${host} does not take a connected machine: it runs an older version`,
  hostAway: (name) => `The host at ${name} does not answer now: this computer asks it again by itself.`,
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
  computerTaken: 'This computer is joined to your other computer now. Nothing is allowed yet, and questions to your Claude Code sessions are closed: you open them again with atelier connect, under Sessions.',
  computerKeyChanged: 'Your computer\'s key changed and the system vouched for the new one, as when your computer is rebuilt: this computer took it.',
  noHere: 'your computer does not take an answer given on this computer yet',
  noAnswerWhy: 'an ask says why in one line',
  signedOut: (host) => `your sign-in at ${host} ended: atelier login --host ${host}, then atelier connect`,
  disconnected: 'Disconnected: nothing of this machine can be read now.',
  system: 'atelier connect runs on macOS and Windows: no other system has its list of the places no press allows',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();
/* The door to her running sessions closed in `entry` at `at`, her standing word with it, and her computer's offer of it
 * forgotten: wherever another person, another system's key or another computer of hers takes this one, and where her
 * computer no longer offers it. */
const sessionsForgotten = (entry, at) => { sessionsClosed(entry, at); delete entry.sessionsOffer; };
/* Everything kept for whoever this computer served, in `entry` at `at`, closed where another person, another system's
 * key or another computer of hers takes it: her computer, her commands, her chats, the door, and her tasks. */
const servedForgotten = (entry, at) => { delete entry.computer; delete entry.run; chatsClosed(entry, at); sessionsForgotten(entry, at); tasksForgotten(entry); };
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
 * her computer, her commands and her chats go with it, as when a new key is taken. */
export function keptCompared(host, pem, at) {
  changeEntry(host, (e) => {
    let same = false;
    try { same = !!e.key && crypto.createPublicKey(e.key).equals(crypto.createPublicKey(pem)); } catch {}
    if (e.key && !same) { e.allowed = []; servedForgotten(e, at); }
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

/* Her Claude chats as a setup at a terminal switches them on the file every run reads: opened only on her own entry,
 * closed whoever asks, each a line of the log. → { on(), since(), open() → { code, said? }, close() }. */
export function chatsOnFile({ host, person, now = Date.now }) {
  const at = () => iso(now());
  return {
    on: () => chatsAt(host, person).on,
    since: () => chatsAt(host, person).at,
    open() {
      const when = at();
      if (changeAs(host, person, { gives: true }, (e) => chatsOpened(e, when)) === OTHER_PERSON) return { code: 1, said: LINE_SAYS.heldByOther };
      logLine(host, 'chats-on', null, when);
      return { code: 0 };
    },
    close() {
      const when = at();
      if (changeAs(host, person, { gives: false }, (e) => chatsClosed(e, when))) logLine(host, 'chats-off', null, when);
    },
  };
}

/* Her answers where she is, as the presses they are: Don't allow closes the request, the two others allow it so. */
const PRESS_OF = Object.freeze({ no: 'decline', once: 'once', always: 'always' });
/* Whether a word's op is the press `op` she made here: the same verb, machine, request, kind and folder. */
const samePress = (op, args) => ['verb', 'machine', 'ask', 'kind', 'folderDigest'].every((k) => op[k] === args[k]);

/**
 * What a setup at a terminal gives with, on the file every run reads (connect-state.js), so a running line obeys it at
 * once: her agent's name as the line or her computer last said it, or null; the folders allowed now for `person`, a folder checked as she typed it or as offered (not opened), a folder given
 * always (only on her own entry, changeAs: → whether it was given) or taken back, each a line of the log as her press
 * makes it, `chats` as the caller opens them, or null, and the door to her running sessions where this machine serves it
 * (`door`) and her computer offered it at its last joining: { agent, on(), open(), close(), reads, level(), reach(),
 * standing(choice) }, opened, closed and her standing word set on the file alone, on her own entry, `reads` whether that
 * computer read the door's later words and took this machine's own word, `token()` the run that holds the line, whose end
 * ends what she sets until atelier connect ends; else null. `tasks`, where this machine serves them, her tasks as the
 * setup changes them (connect-task.js tasksGiving), else null.
 */
export function givingAt({ host, person, ctx, now = Date.now, chats = null, run = null, door = false, tasks = null, token = () => null }) {
  const did = (what, folder) => logLine(host, what, folder, new Date(now()).toISOString());
  const offer = door ? sessionsOffered(host, person) : null;
  return {
    agent: () => { const e = readState()[host]; return e?.person === person ? e.running?.agent ?? e.sessionsOffer?.agent ?? null : null; },
    folders: () => allowedNow(host, person, now(), ctx),
    check: (path) => givenFolder(path, ctx),
    offered: (path) => givenFolder(path, ctx, { open: false }),
    give: (folder) => {
      if (changeAs(host, person, { gives: true }, (e) => allowIn(e, { folder, kind: 'always', at: new Date(now()).toISOString() }, ctx)) === OTHER_PERSON) return false;
      did('allowed', folder);
      return true;
    },
    take: (folder) => { for (const x of changeAs(host, person, { gives: false }, (e) => allowedOut(e, (a) => a.folder === folder, ctx))) did('removed', x.folder); },
    chats,
    run,
    tasks,
    door: offer && {
      agent: outsideLine(offer.agent, SAID_NAME_CHARS) || '?',
      on: () => sessionsAt(host, person).on,
      open: () => {
        if (changeAs(host, person, { gives: true }, (e) => sessionsOpened(e, new Date(now()).toISOString())) === OTHER_PERSON) return false;
        did('door-on', null);
        return true;
      },
      close: () => { if (changeAs(host, person, { gives: false }, (e) => sessionsClosed(e, new Date(now()).toISOString()))) did('door-off', null); return true; },
      reads: offer.reads,
      level: () => sessionsWordAt(host, person).level,
      reach: () => sessionsWordAt(host, person).reach,
      standing: (choice) => {
        const kept = changeAs(host, person, { gives: true }, (e) => sessionsWordSet(e, choice, token(), new Date(now()).toISOString()));
        if (kept !== true) return false;
        did(`door-${choice.level}-${choice.reach}`, null);
        return true;
      },
    },
  };
}

/**
 * Hold the line until it is ended: `o` = { host, session, expires, person, name, system, home, say(text), signal?,
 * settings?, now?, confirmKey?, chats?, doorOffered? }. `chats` = { root, env, settings?, spawn? }, where her Claude chats
 * are kept, the environment a copy is asked in (connect-chats.js chatsDoor) and what starts `claude` for the door to her
 * running sessions (node's own unless given): without it, or on a system the door does not know, the machine says it
 * cannot do chats.
 * `chats.shell()`, where given, names her login shell a task's session is started through (connect-task.js), the
 * system's record of it otherwise.
 * `confirmKey(host, signal)`, given by atelier connect again, asks the host for its key whatever is kept and is her act
 * on a key other than the one kept (keyConfirmedAt): { taken: true } takes it, { why } ends the run with nothing changed. `home` is the real home folder, `person` the id the host signed this machine in as,
 * `expires` its session's. `give(g, signal)`, given at a terminal (connect-terminal.js setupAt), is her setup, run once
 * the key is settled and before the line opens; `handsOver()`, asked once that setup is done, says the line goes to the
 * background instead (connect-window.js): the run then ends { code: 0, handedOver: true } with no line opened.
 * `yieldsWhen()`, where given, says the line goes to another run (a background waiting, a new copy of the program): looked
 * at while nothing is in hand, it ends the run { code: 0, yielded: true }. `asker` = { folder({ agent, folder, why }, signal) →
 * 'once' | 'always' | 'no' | null, session?({ agent, name, project, question, waitMs }, signal) → 'send' | 'no' | null,
 * run?(the ask as connect-run.js askOf gives it, signal) → 'once' | 'kind' | 'no' | null }
 * asks her each ask where she is, in place of the notice: an answer goes up as her press, null leaves her page the
 * place; a question to a running session she is not asked is not sent. `background` marks the run as one the system started, `program` the copy of the program it runs (its cli.js), kept with it. `door` is this run's door
 * (connect-state.js openDoor), opened here when not given. The line is claimed first, in one step (claim): when another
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
  const S = { ...LINE_SETTINGS, ...o.settings }, now = o.now ?? Date.now, { host, session, person, system, home } = o;
  const sealedAt = o.sealedAt ?? null;
  /* The door's path as the system named it with its kernel's key, kept with that key. */
  let doorPath = sealedAt;
  if (!MACHINE_SYSTEMS.includes(system)) return { code: 1, why: LINE_SAYS.system };
  const machine = machineAt(host), ctx = { system, home };
  const door = o.chats && CHATS_SYSTEMS.includes(system)
    ? chatsDoor({ root: o.chats.root, env: o.chats.env, ctx, agent: () => agent ?? '?', within: () => allowed().map((a) => a.folder), settings: o.chats.settings, now }) : null;
  const runDoor = o.door ?? await openDoor(), ownDoor = !o.door;
  /* Whether the wall around a command holds here, asked once before the line opens (connect-runner.js wallStarts). */
  const wall = { holds: false };
  /* The one act at a time beyond folders: a question to her chats or to a running session, held here from its ask to what
   * came of it, or a command, held by connect-run.js from its ask to its end (`runs.busy()`). */
  let questionOn = false;
  const oneAct = { take: () => (questionOn || runs?.busy() ? false : (questionOn = true)), free: () => { questionOn = false; } };
  const runs = o.run && sealedAt && RUN_SYSTEMS.includes(system) ? commandsDoor({ host, person, machine, ctx, token: runDoor.token, wall,
    here: () => here && !!joining, unasked: () => here && readsUnasked && !!joining, ownWord: () => here && ownWordTaken && !!joining && !!sealedAt,
    env: o.chats?.env ?? process.env, shell: o.chats?.shell, allowed: () => allowed().map((a) => a.folder), own: ownPlaces(credentialsDir()), spawn: o.run.spawn, killGroup: o.run.killGroup,
    settings: o.run.settings, now, agent: () => agent ?? '?', busy: () => questionOn, key: () => key, notice: (text) => notice(null, text), report: () => report(),
    queue: (id) => { if (o.asker) { queued.push(id); void askNext(); } else { const v = runs.askOf(id); if (v) notice(null, COMMAND_SAYS.asked(v.agent, v.command)); } },
    unqueue: (id) => unasked(id), sendHere: (run, via) => { if (here && joining && joining === via) joining.send({ here: { run } }); }, joining: () => joining }) : null;
  const toSessions = door && sealedAt ? sessionsDoor({ env: o.chats.env, spawn: o.chats.spawn, ctx,
    within: () => allowed().map((a) => a.folder), on: () => sessionsOpen(), agent: () => agent ?? '?', offered: () => sessionsHanded,
    here: () => ownWord(), press: (...a) => askedHere('session', ...a), release: (...a) => askedHere('release', ...a),
    reads: () => doorReads && !!joining, standing: () => standingNow(),
    standingWord: (ask) => standingWordOf(DOOR_WORD, ask, lower(S.door.warrantMs, sessionsHanded?.warrantMs)),
    gate: oneAct, line: () => joining, told: (what, q) => doorTold(what, q), report: () => report(), shut: () => doorShut(), log: (why) => logLine(host, 'door-run', null, iso(now()), why),
    word: { key: () => key, person, machine, seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now(), keep: (id, until) => keptSeen(id, until) },
    settings: S.door, now }) : null;
  const toTasks = door && sealedAt ? tasksDoor({ env: o.chats.env, spawn: o.chats.spawn, shell: o.chats.shell, ctx,
    reach: (folder) => taskFolder(folder), on: () => tasksOn(), agent: () => agent ?? '?', offered: () => tasksHanded, here: () => ownWord(),
    press: (...a) => askedHere('task', ...a), standing: () => tasksLevelNow(),
    standingWord: (ask) => standingWordOf(TASK_WORD, ask, lower(S.task.warrantMs ?? TASKS_SETTINGS.warrantMs, tasksHanded?.warrantMs)),
    gate: oneAct, line: () => joining, told: (what, t) => tasksTold(what, t), report: () => report(), log: (why) => logLine(host, 'task-run', null, iso(now()), why),
    kept: { put: (x) => taskEndKept(host, person, x, now()), get: (id) => taskEndsAt(host, person, now()).find((x) => x.id === id), take: (id) => taskEndTaken(host, id) },
    word: { key: () => key, person, machine, seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now(), keep: (id, until) => keptSeen(id, until) },
    settings: S.task, now }) : null;
  const claimed = await claim(host, 'running', { token: runDoor.token, door: runDoor.door, pid: process.pid, since: iso(now()), connected: false, agent: null,
    ...(o.background ? { background: true } : {}), ...(sealedAt ? { sealed: true } : {}), ...(o.program ? { program: o.program } : {}) }, (e) => {
    if (e.person !== person) { e.person = person; e.allowed = []; e.seen = {}; servedForgotten(e, iso(now())); }
    e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
    sessionsWordLapsed(e, runDoor.token);
  });
  if (!claimed) { if (ownDoor) runDoor.close(); return { code: 1, why: LINE_SAYS.runsAlready(host), held: true }; }
  const stop = new AbortController();
  o.signal?.addEventListener('abort', () => stop.abort(), { once: true });
  let ended = null, watched = null, wait = S.retryFirstMs, replaced = 0;
  const end = (result) => { ended ??= result; stop.abort(); };
  const signedOut = () => end(sealedAt ? { code: 3, why: SIGNIN_SAYS.ended(hostName(host)), lineEnded: true } : { code: 3, why: LINE_SAYS.signedOut(host) });

  let key = null, agent = null, sizes = { pageEntries: S.pageEntries, folderEntries: S.folderEntries }, chatSizes = { ...S.chats }, saidConnected = false;
  /* The door's bounds her computer handed at its last joining, or null: not offered there; and a task's. */
  let sessionsHanded = null, tasksHanded = null;
  /* Whether the computer of the joining now reads the door's later words, and what that joining's vouch named: her own
   * chat and her computer. */
  let doorReads = false, vouched = null;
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
  const chatsOpen = () => chatsAt(host, person).on;
  const sessionsOpen = () => sessionsAt(host, person).on;
  const tasksOn = () => tasksAt(host, person).on;
  /* Her level for tasks in force now: ask where this machine's own word does not count; what lasts until atelier connect
   * ends only while this run holds the line; else as she set it. */
  const tasksLevelKept = () => { const w = tasksWordAt(host, person); return { level: w.level === 'connect' && w.lasts !== runDoor.token ? 'ask' : w.level, at: w.at }; };
  const tasksLevelNow = () => (ownWord() ? tasksLevelKept().level : 'ask');
  /* Whether this machine's own word counts for the door and tasks on the joining now: her computer takes it, and either
   * said it takes it beside the wall (`ownWord`) or, older, takes it only where the wall holds here. */
  const ownWord = () => here && !!joining && (ownWordTaken || !!runs?.can().includes('run-here'));
  /* Her standing word in force now: the start where this machine's own word does not count or her computer does not read
   * it; what lasts until atelier connect ends only while the run that set it holds the line; else as she set it. */
  function standingNow() {
    return ownWord() && doorReads ? standingKept() : { level: 'ask', reach: 'marked', at: null };
  }
  /* Her standing word as kept for this run: what lasts until atelier connect ends only while this run holds the line. */
  function standingKept() {
    const w = sessionsWordAt(host, person), mine = w.lasts === runDoor.token;
    return { level: w.level === 'connect' && !mine ? 'ask' : w.level, reach: w.reach === 'any' && w.level !== 'always' && !mine ? 'marked' : w.reach, at: w.at };
  }
  const running = (change) => changeEntry(host, (e) => { if (e.running?.token === runDoor.token) Object.assign(e.running, change); });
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
    changeEntry(host, (e) => { e.key = pem; e.keyFor = keyFor; if (sealedAt) e.door = doorPath; if (!same) { e.allowed = []; delete e.broken; servedForgotten(e, iso(now())); } });
    if (!same) o.say(LINE_SAYS.keyTaken);
    else if (again && kept.key) o.say(LINE_SAYS.keySame(hostName(host)));
    const fingerprint = !same || !kept.key ? kernelKeyFingerprint(pem) : null;
    if (fingerprint) o.say(LINE_SAYS.kernelKey(fingerprint));
    return k;
  }

  /* The door as her page reads it: open or closed and since when, where her computer reads them her level, reach and a
   * question waiting for its session to be idle, and the question that waits for her press. Between joinings (her
   * computer asleep) her level and reach are said as kept, where her computer read them at its last joining. */
  function doorReport() {
    const { doorAsk, waiting } = toSessions?.reportOf() ?? {};
    const reads = joining ? doorReads : sessionsOffered(host, person)?.reads === true, w = joining ? standingNow() : standingKept();
    const raised = w.level !== 'ask' || w.reach !== 'marked';
    return { door: { ...sessionsAt(host, person), ...(reads ? { level: w.level, reach: w.reach, since: raised ? w.at : null } : {}), ...(waiting ? { waiting } : {}) }, ...(doorAsk ? { doorAsk } : {}) };
  }

  /* Tasks as her page reads them: on or off and since when, her level and since when, the task running, and the task that
   * waits for her press. Between joinings her level is said as kept. */
  function tasksReport() {
    const { taskAsk, running } = toTasks?.reportOf() ?? {};
    const w = joining ? { level: tasksLevelNow(), at: tasksLevelKept().at } : tasksLevelKept();
    return { task: { ...tasksAt(host, person), level: w.level, since: w.level !== 'ask' ? w.at : null, ...(running ? { running } : {}) }, ...(taskAsk ? { taskAsk } : {}) };
  }

  let lastReport = null;
  async function report(force = false) {
    const r = {
      machine, name: o.name, system,
      allowed: allowed().map(({ folder, kind, at }) => ({ folder, kind, at })),
      asks: [...asks.values()].map(({ id, folder, agent: by, why, at }) => ({ id, folder, agent: by, why, at })),
      lately: lately(host, S.lately).filter((l) => tasksHanded || !TASK_DIDS.includes(l.did)),
      ...(door ? { chats: chatsAt(host, person) } : {}),
      ...(runs ? runs.reportOf() : {}),
      ...(sessionsHanded ? doorReport() : {}),
      ...(tasksHanded ? tasksReport() : {}),
    };
    const said = JSON.stringify(r);
    if (!force && said === lastReport) return;
    lastReport = said;
    const a = await askHost(host, 'POST', sealedAt ? machinesPathOf(doorPath, 'report') : `${MACHINES_PATH}/report`, { session, body: r });
    if (a.status === 401) signedOut();
  }

  /* The joining whose ssh runs now on the sealed line, whether her computer said it takes her own word on it, and her
   * chats as that word last said them. */
  let joining = null, here = false, readsUnasked = false, ownWordTaken = false, saidChats = null, joinings = 0;
  /* An answer up the joining it was asked on, or the older road's: → whether it went. */
  const up = async (n, body, via) => {
    if (sealedAt) { if (!via || via !== joining) return false; via.send({ n, ...body }); return true; }
    const a = await askHost(host, 'POST', `${MACHINES_PATH}/up`, { session, body: { n, ...body } });
    if (a.status === 401) signedOut();
    return a.status === 200;
  };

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

  /* The asks asked where she is, one at a time in the order they came: a folder's or a run's by its id, or her press on a
   * question to a running session ({ press, done }, answered by its `done`). */
  const queued = [];
  let asking = null;
  async function askNext() {
    if (asking || !o.asker || stop.signal.aborted) return;
    const id = queued.shift();
    if (id === undefined) return;
    if (isObject(id)) { await askPress(id); return; }
    if (RUN_ASK_ID.test(id)) { await askRun(id); return; }
    const ask = asks.get(id);
    if (!ask) { void askNext(); return; }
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

  /* What she may answer where she is, by the asker's way: a question to a running session ('send' or 'no'), and an answer
   * of one she held to read first ('go' or 'keep'). */
  const PICKS = { session: ['send', 'no'], release: ['go', 'keep'], task: ['start', 'no'] };
  /* Her answer to the door, asked where she is by the asker's `way` until its time `until`, or until `signal` ends it:
   * one of PICKS, or null when nothing was pressed, said by `done`. */
  async function askPress({ press: { way, ask, until, signal }, done }) {
    const ac = new AbortController();
    asking = { id: null, stop: ac, pressing: false };
    const left = until - now();
    let pick = null;
    if (left > 0 && !signal.aborted && typeof o.asker[way] === 'function') {
      const t = setTimeout(() => ac.abort(), left), stopIt = () => ac.abort();
      signal.addEventListener('abort', stopIt, { once: true });
      try { pick = await o.asker[way]({ ...ask, waitMs: left }, ac.signal); } catch {} finally { clearTimeout(t); signal.removeEventListener('abort', stopIt); }
    }
    done(PICKS[way].includes(pick) ? pick : null);
    asking = null;
    void askNext();
  }
  const askedHere = (way, ask, until, signal) => (o.asker ? new Promise((done) => { queued.push({ press: { way, ask, until, signal }, done }); void askNext(); }) : Promise.resolve(null));
  /* What her standing word rests on beside an ask of `kind` (machine.js checkStandingWord), its ticket's id kept as seen as
   * her press's is: null where both check and it was kept, else why not. */
  const standingWordOf = (kind, ask, withinMs) => {
    const c = checkStandingWord(kind, ask, { key, person, chat: vouched?.chat ?? null, computer: vouched?.computer ?? null, now: now(), marginMs: S.clockMarginMs, withinMs,
      seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now() });
    return c.why ?? (keptSeen(c.id, c.until) ? null : 'this computer could not keep its ticket as seen');
  };
  /* Her press's id kept as seen until `until`, on the file every run reads, and read back: whether it was kept. */
  const keptSeen = (id, until) => {
    const at = now();
    try {
      changeAs(host, person, { gives: false }, (e) => { e.seen = Object.fromEntries(Object.entries(e.seen ?? {}).filter(([, ms]) => ms > at)); e.seen[id] = until; });
      return readState()[host]?.seen?.[id] === until;
    } catch { return false; }
  };
  /* The door here closed after a run that did not do as told, until she opens it at a terminal again, her standing word with it. */
  const doorShut = () => { if (closes((e) => sessionsClosed(e, iso(now())))) did('door-off', null); };

  /* What came of a question to a running session, said to her and to her log, each in one line: [did, words]. */
  const DOOR_TOLD = {
    asked: [null, LINE_SAYS.doorAsked], sending: [null, LINE_SAYS.doorSending], waiting: [null, LINE_SAYS.doorWaiting],
    unsent: ['door-unsent', LINE_SAYS.doorNotSent], busy: ['door-busy', LINE_SAYS.doorBusy], gone: ['door-gone', LINE_SAYS.doorGone],
    held: ['door-held', LINE_SAYS.doorHeld], answered: ['door-answered', LINE_SAYS.doorAnswered], sent: ['door-sent', LINE_SAYS.doorKept],
    unanswered: ['door-unanswered', LINE_SAYS.doorNoAnswer], failed: ['door-failed', DOOR_HERS.failed],
  };
  /* The words of what came of `q` where who sent it or a wait for its session makes them other words. */
  const toldOf = (what, q) => (what === 'sending' && q.by === 'level' ? LINE_SAYS.doorSendingUnasked : what === 'gone' && q.by === 'level' ? LINE_SAYS.doorGoneUnasked
    : what === 'busy' && q.waiting ? DOOR_HERS.stayedBusy : DOOR_TOLD[what][1]);
  function doorTold(what, q) {
    const didIt = DOOR_TOLD[what][0], name = outsideLine(q.name, SAID_NAME_CHARS);
    if (didIt) did(didIt, q.project);
    if (what === 'sending' && q.by === 'level') did('door-run', null, 'sent without asking, by her standing word');
    notice(null, what === 'waiting' ? LINE_SAYS.doorWaiting(agent ?? '?', name, localTime(iso(q.waiting.until))) : toldOf(what, q)(agent ?? '?', name, named(q.project)));
  }

  /* What came of a task, said to her and to her log, each in one line: [did, words]; never the task nor the answer. */
  const TASKS_TOLD = {
    asked: [null, LINE_SAYS.taskAsked], starting: [null, LINE_SAYS.taskStarting], unsent: ['task-unsent', TASK_HERS.notStarted], gone: ['task-gone', LINE_SAYS.taskGone],
    answered: ['task-answered', LINE_SAYS.taskAnswered], unanswered: ['task-unanswered', LINE_SAYS.taskUnanswered], failed: ['task-failed', LINE_SAYS.taskFailed],
    stopped: ['task-stopped', LINE_SAYS.taskStopped], timedOut: ['task-timed-out', LINE_SAYS.taskTimedOut],
  };
  function tasksTold(what, t) {
    const [didIt, words] = TASKS_TOLD[what];
    if (what === 'starting') running({ task: { id: t.id, since: iso(now()) } });
    else if (t.over) running({ task: undefined, taskStop: undefined });
    if (didIt) did(didIt, t.folder);
    if (what === 'starting' && t.by === 'level') did('task-run', null, 'started without asking, by her standing word');
    notice(null, (what === 'starting' && t.by === 'level' ? LINE_SAYS.taskStartingUnasked : words)(agent ?? '?', named(t.folder)));
    if (t.over?.session) notice(null, LINE_SAYS.taskSaved(t.over.session));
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

  /* Her chats as she switched them on this computer, said up the sealed line as her own word whenever they changed. */
  function hereChats() {
    if (!sealedAt || !here || !joining || !door) return;
    const on = chatsOpen();
    if (on === saidChats) return;
    saidChats = on;
    joining.send({ here: { chats: on } });
  }

  const giving = givingAt({ host, person, ctx, now, door: !!toSessions, token: () => runDoor.token,
    tasks: toTasks ? tasksGiving({ host, person, name: o.name, token: () => runDoor.token, now, did: (what) => did(what, null) }) : null,
    chats: door ? chatsOnFile({ host, person, now }) : null,
    run: runs ? runGiving({ host, person, name: o.name, wall, token: () => runDoor.token, now, did: (what) => did(what, null) }) : null });

  function onAsk(a) {
    if (agent === null) return { refused: LINE_SAYS.notJoined };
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

  /* Her switch for her Claude chats: an off obeyed as it comes, for this machine; an on only once checkChats passed. */
  function onChatsWord(order, args) {
    if (args.on === false) {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      if (closes((e) => chatsClosed(e, iso(now())))) { did('chats-off', null); notice(null, LINE_SAYS.chatsOff); }
      return { ok: true };
    }
    if (!door) return { refused: CHATS_HERE_SAYS.system };
    const checked = checkChats(order, { key, person, machine, now: now(), marginMs: S.clockMarginMs, seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now() });
    if (checked.why) { did('refused', null, checked.why); return { refused: checked.why }; }
    const at = now();
    const opened = gives((e) => {
      e.seen = Object.fromEntries(Object.entries(e.seen ?? {}).filter(([, ms]) => ms > at));
      e.seen[order.id] = checked.until;
      chatsOpened(e, iso(at));
    });
    if (opened === OTHER_PERSON) { did('refused', null, WORD_SAYS.otherPerson); return { refused: WORD_SAYS.otherPerson }; }
    did('chats-on', null);
    notice(null, LINE_SAYS.chatsOn(agent ?? '?'));
    return { ok: true };
  }

  /* Her word for tasks, for this machine, obeyed as it comes since each only closes: `on` false switches them off, her
   * standing word with them, a task waiting dropped and one running ended by its pid; `level` ask lowers her level; `stop`
   * ends that task. An order of that verb saying anything else, or none of these, is refused whatever signs it: tasks are
   * switched on, and her level raised, on this machine alone. */
  function onTaskWord(args) {
    const keys = Object.keys(args).filter((k) => !['verb', 'machine'].includes(k));
    const closing = (k) => (k === 'on' ? args.on === false : k === 'level' ? PAGE_TASK_LEVELS.includes(args.level) : k === 'stop' ? typeof args.stop === 'string' : false);
    if (!keys.length || !keys.every(closing)) { did('refused', null, WORD_SAYS.taskOnlyCloses); return { refused: WORD_SAYS.taskOnlyCloses }; }
    if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
    if (typeof args.stop === 'string') toTasks?.stop(args.stop);
    if (args.on === false) {
      if (closes((e) => tasksSwitchedOff(e, person, iso(now())))) { did('tasks-off', null); notice(null, LINE_SAYS.tasksOff); }
      toTasks?.off();
    } else if (args.level !== undefined && closes((e) => tasksWordLowered(e, person))) {
      did('tasks-lowered', null);
      notice(null, LINE_SAYS.tasksLowered);
    }
    void report();
    return { ok: true };
  }

  /* Her word for the door to her running sessions, for this machine, obeyed as it comes since each only closes: `on`
   * false closes it, her standing word with it; `level` ask and `reach` marked lower her level and her reach. An order of
   * that verb saying anything else, or none of these, is refused whatever signs it: the door is opened, and both raised,
   * on this machine alone. */
  function onDoorWord(args) {
    const keys = Object.keys(args).filter((k) => !['verb', 'machine'].includes(k));
    const closing = (k) => (k === 'on' ? args.on === false : k === 'level' ? PAGE_DOOR_LEVELS.includes(args.level) : k === 'reach' ? PAGE_DOOR_REACHES.includes(args.reach) : false);
    if (!keys.length || !keys.every(closing)) { did('refused', null, WORD_SAYS.doorOnlyOff); return { refused: WORD_SAYS.doorOnlyOff }; }
    if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
    if (args.on === false) {
      if (closes((e) => sessionsClosed(e, iso(now())))) { did('door-off', null); notice(null, LINE_SAYS.doorOff); }
      toSessions?.off();
    } else if (closes((e) => sessionsWordLowered(e, person, { level: args.level, reach: args.reach }, runDoor.token, iso(now())))) {
      did('door-lowered', null);
      notice(null, LINE_SAYS.doorLowered);
    }
    void report();
    return { ok: true };
  }

  function onWord(order) {
    const args = isObject(order) ? argsOf(order) : null;
    if (args?.verb === 'machine-door') return onDoorWord(args);
    if (args?.verb === 'machine-task') return onTaskWord(args);
    if (args?.verb === 'machine-chats') return onChatsWord(order, args);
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

  /* The folder a task runs in, through the one gate: a folder she gave or one inside it, a folder and not a file. */
  function taskFolder(folder) {
    const r = reached(folder), form = folderPath(folder);
    if (r.refused) { did('refused', form, r.refused); return { refused: r.refused }; }
    if (!r.stat.isDirectory()) return { refused: LINE_SAYS.aFile(form) };
    return { form, real: r.real };
  }

  /* A read through the one gate; an allowed folder found gone is said to her too, as one this machine could not read. */
  const reached = (wanted) => {
    const r = reach(wanted, allowed().map((a) => a.folder), ctx);
    if (r.gone) notice(`gone ${r.gone}`, LINE_SAYS.unreadable(named(r.gone)));
    return r;
  };

  function onLook(f) {
    const r = reached(f.look);
    const form = folderPath(f.look);
    if (r.refused) { did('refused', form, r.refused); return { refused: r.refused }; }
    if (!r.stat.isDirectory()) return { refused: LINE_SAYS.aFile(form) };
    const listed = look(r.real, { after: f.after, ...sizes });
    did('looked', form);
    notice(`looked ${form}`, LINE_SAYS.looked(agent, named(form)));
    return listed;
  }

  async function onCopy(f) {
    const form = folderPath(f.copy);
    const r = reached(f.copy);
    if (r.refused) { copies.delete(form); did('refused', form, r.refused); return { refused: r.refused }; }
    if (f.list === true) {
      let c = copies.get(form);
      if (!c || !f.after) {
        const listed = await copyList(r, form, S.copyFiles);
        if (listed.refused) { did('refused', form, listed.refused); return { refused: listed.refused }; }
        const still = reached(f.copy);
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

  /* Why her chats are not served now, or null: a machine that cannot, not joined yet, or her switch off. */
  const chatsShut = () => (!door ? CHATS_HERE_SAYS.system : agent === null ? LINE_SAYS.notJoined : !chatsOpen() ? CHATS_SAYS.off : null);

  function onChats(c) {
    const shut = chatsShut();
    if (shut) { did('refused', null, shut); return { refused: shut }; }
    const listed = door.list({ after: isObject(c) ? c.after : 0, pageEntries: chatSizes.pageEntries, titleChars: chatSizes.titleChars });
    did(DID_WITHOUT_FOLDER);
    notice(DID_WITHOUT_FOLDER, LINE_SAYS.chatsListed(agent));
    return listed;
  }

  async function onChatAsk(a) {
    const shut = chatsShut() ?? (oneAct.take() ? null : CHATS_SAYS.busy);
    if (shut) { did('refused', null, shut); return { refused: shut }; }
    let r;
    try { r = isObject(a) ? await door.ask(a.session, a.question, chatSizes) : { refused: CHATS_SAYS.notListed }; } finally { oneAct.free(); }
    const closed = r.refused ?? (chatsOpen() ? null : CHATS_SAYS.off);
    if (closed) { did('refused', r.project ?? null, closed); return { refused: closed }; }
    did('chat-asked', r.project);
    notice(null, LINE_SAYS.chatAsked(agent, named(r.project)));
    return { answer: r.answer, hidden: r.hidden, project: r.project };
  }

  /* A frame of a run, taken on a sealed joining alone (onFrame, the contract's SEALED_ONLY): refused as not offered on a
   * system with no commands, or by a run that holds none. */
  async function onRunFrame(f) {
    if (agent === null) return { refused: LINE_SAYS.notJoined };
    if (!runs) return 'runStop' in f ? { ok: true } : { refused: RUN_REFUSED_SAYS.system(), ...('run' in f ? { why: 'system' } : {}) };
    if ('run' in f) return runs.onRun(f.run);
    if ('runWord' in f) return runs.onWord(f.runWord);
    return runs.onStop(f.runStop);
  }

  /* The door's frames, taken on a sealed joining alone (onFrame): her running sessions listed, a question taken; each
   * refusal a line of the log. */
  async function onRunning() {
    const r = toSessions ? await toSessions.running() : { refused: DOOR_SAYS.off };
    if (r.refused) { did('refused', null, r.refused); return { refused: r.refused }; }
    notice('door-listed', LINE_SAYS.doorListed(agent ?? '?'));
    return r;
  }
  async function onDoorAsk(a) {
    const r = toSessions ? await toSessions.ask(a) : { refused: DOOR_SAYS.off };
    if (r.refused) did('refused', null, r.refused);
    return r;
  }
  /* A wait for what came of a question, answered on the joining it came on alone, the outcome kept until its answer went up. */
  /* Her press on a question from her Profile page, the kernel's order handed down unchanged: refused where the door is
   * not built here, each refusal a line of the log. */
  function onDoorPress(order) {
    const r = toSessions ? toSessions.word(order) : { refused: DOOR_SAYS.off };
    if (r.refused) did('refused', null, r.refused);
    return r;
  }
  /* A task's frames, taken on a sealed joining alone: a task taken, her press from her Profile page, the wait for what
   * came of it, each refusal a line of the log. */
  async function onTaskAsk(a) {
    const r = toTasks ? await toTasks.ask(a) : { refused: TASK_SAYS.off };
    if (r.refused) did('refused', null, r.refused);
    return r;
  }
  function onTaskPress(order) {
    const r = toTasks ? toTasks.word(order) : { refused: TASK_SAYS.off };
    if (r.refused) did('refused', null, r.refused);
    return r;
  }
  async function onTaskWait(n, id, via) {
    const said = toTasks ? await toTasks.wait(id, via) : { refused: TASK_SAYS.notHeld };
    if (said === UNANSWERED) return;
    if (await up(n, said, via) && said.taskOver) toTasks.taken(id);
    await report();
  }
  async function onDoorWait(n, id, via) {
    const said = toSessions ? await toSessions.wait(id, via) : { refused: DOOR_SAYS.notHeld };
    if (said === UNANSWERED) return;
    if (await up(n, said, via) && (said.doorOver || said.doorWaiting)) toSessions.taken(id);
    await report();
  }

  async function onFrame(f, via) {
    if (!isObject(f) || !Number.isInteger(f.n)) return;
    let answer;
    try {
      if (isObject(f.joined)) {
        agent = outsideLine(f.joined.agent, SAID_NAME_CHARS) || '?';
        sizes = { pageEntries: lower(S.pageEntries, f.joined.pageEntries), folderEntries: lower(S.folderEntries, f.joined.folderEntries) };
        const theirs = isObject(f.joined.chats) ? f.joined.chats : {};
        chatSizes = Object.fromEntries(Object.entries(S.chats).map(([k, own]) => [k, lower(own, theirs[k])]));
        runs?.bounds(f.joined.run);
        sessionsHanded = toSessions && isObject(f.joined.door) ? f.joined.door : null;
        tasksHanded = toTasks && via && isObject(f.joined.task) ? f.joined.task : null;
        doorReads = !!sessionsHanded && !!via && f.joined.doorReads === true;
        changeEntry(host, (e) => {
          if (e.person !== person) return;
          if (sessionsHanded) e.sessionsOffer = { agent, ...(doorReads && ownWord() ? { reads: true } : {}) };
          else sessionsForgotten(e, iso(now()));
          if (tasksHanded) e.tasksOffer = { agent, ...(ownWord() ? { here: true } : {}) };
          else delete e.tasksOffer;
        });
        running({ agent });
        if (!saidConnected) { saidConnected = true; o.say(LINE_SAYS.connected(agent, allowed().map((a) => ({ ...a, folder: named(a.folder) })))); }
        const can = [...(door ? ['chats'] : []), ...(runs ? runs.can() : []), ...(sessionsHanded ? ['door'] : []), ...(tasksHanded ? ['task'] : []), ...(sessionsHanded || tasksHanded ? ['one-ask'] : []),
          ...(via && ownWordTaken ? ['own-word'] : []), ...(via && runs?.canUnwalled() ? ['run-unwalled'] : []), ...(via && runs?.canWhole() ? ['run-whole'] : [])];
        const on = [...(door && chatsOpen() ? ['chats'] : []), ...(runs?.on() ? ['run'] : []), ...(sessionsHanded && sessionsOpen() ? ['door'] : []), ...(tasksHanded && tasksOn() ? ['task'] : [])];
        const cannot = runs ? runs.cannot() : [];
        answer = { hello: { name: o.name, system, ...(can.length ? { can, on } : {}), ...(cannot.length ? { cannot } : {}) } };
      } else if ('given' in f) {
        answer = { gives: { allowed: allowed().map(({ folder, kind }) => ({ folder, kind })), ...(door ? { chats: chatsOpen() } : {}), ...(sessionsHanded ? { door: sessionsOpen() } : {}),
          ...(tasksHanded ? { task: tasksOn() } : {}) } };
      } else if (SEALED_ONLY.some((k) => k in f)) {
        if (!sealedAt || !via) { answer = { refused: NOT_SEALED(o.name) }; did('refused', null, answer.refused); }
        else if ('doorWait' in f) return await onDoorWait(f.n, f.doorWait, via);
        else if ('taskWait' in f) return await onTaskWait(f.n, f.taskWait, via);
        else if ('taskAsk' in f) answer = await onTaskAsk(f.taskAsk);
        else if ('taskWord' in f) answer = onTaskPress(f.taskWord);
        else if ('running' in f) answer = await onRunning();
        else if ('doorAsk' in f) answer = await onDoorAsk(f.doorAsk);
        else if ('doorWord' in f) answer = onDoorPress(f.doorWord);
        else if ('here' in f) answer = { refused: LINE_SAYS.unknown };
        else answer = await onRunFrame(f);
      }
      else if ('ask' in f) answer = onAsk(f.ask);
      else if ('word' in f) answer = onWord(f.word);
      else if ('over' in f) answer = onOver(f.over);
      else if ('look' in f) answer = onLook(f);
      else if ('copy' in f) answer = await onCopy(f);
      else if ('chats' in f) answer = onChats(f.chats);
      else if ('chatAsk' in f) answer = await onChatAsk(f.chatAsk);
      else answer = { refused: LINE_SAYS.unknown };
    } catch (e) {
      const which = folderPath(f.look ?? f.copy ?? f.ask?.folder ?? '') ?? 'that folder';
      const claude = ['chats', 'chatAsk', 'running', 'doorAsk', 'doorWait', 'taskAsk', 'taskWait'].some((k) => k in f);
      const closed = !claude && privacyRefused(e, system);
      if (closed) notice(`closed ${which}`, FOLDER_SAYS.privacy(named(which)));
      answer = { refused: claude ? CHATS_HERE_SAYS.failed : closed ? FOLDER_SAYS.privacy(which) : LINE_SAYS.unreadable(which) };
    }
    await up(f.n, answer, via);
    if (!('copy' in f) || f.end === true) await report();
  }

  /* Whether the host has joined the line to her computer now: said once while it waits for the first joining. */
  let saidWaiting = false;
  function onStanding(standing) {
    running({ joined: standing === 'joined' });
    if (standing === 'apart' && !saidConnected && !saidWaiting) { saidWaiting = true; o.say(LINE_SAYS.waiting); }
  }

  /* The joining of the sealed line ended: its ssh stopped and its files removed, and what it asked of commands closed. */
  function endJoining() {
    const j = joining;
    joining = null;
    here = readsUnasked = ownWordTaken = false;
    doorReads = false;
    vouched = null;
    if (j) { j.end(); running({ joined: false }); runs?.apart(); }
  }

  /* Computers of hers this run said it would not join without her act, so each is said once; her act on each, asked once. */
  const toldOther = new Set(), actOn = new Map();
  /* A joining the bell said: its vouch checked, her computer pinned or its new key taken, then its ssh started against
   * the key vouched for alone, its frames read from it. */
  async function onJoined({ joining: id, vouch }) {
    endJoining();
    const mine = ++joinings;
    if (typeof id !== 'string' || !JOINING_ID.test(id)) return;
    const pin = readState()[host]?.computer ?? null;
    const v = checkVouch(vouch, { key, person, pinned: pin?.id ?? null, now: now(), marginMs: S.clockMarginMs });
    if (v.why) { did('refused', null, v.why); notice(`vouch ${v.why}`, LINE_SAYS.notJoinedWhy(v.why)); return; }
    vouched = { chat: v.chat, computer: v.computer };
    if (v.other) {
      if (toldOther.has(v.computer)) return;
      if (!o.asker?.computer) { toldOther.add(v.computer); o.say(LINE_SAYS.otherComputer(hostName(host))); return; }
      if (!actOn.has(v.computer)) actOn.set(v.computer, o.asker.computer(host, stop.signal).then((act) => {
        if (act?.taken !== true) { toldOther.add(v.computer); if (!stop.signal.aborted) o.say(act?.why ?? LINE_SAYS.computerNotConfirmed); return false; }
        changeEntry(host, (e) => { e.allowed = []; servedForgotten(e, iso(now())); e.computer = { id: v.computer, key: v.key }; });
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
    const own = keptKey({ host, system });
    if (!own?.key) { notice('own key', LINE_SAYS.notJoinedWhy(own?.why ?? KEY_SAYS.none(hostName(host)))); return; }
    const j = sealedJoining({ host, door: doorPath, joining: id, machine, hostKey: v.key, env: o.env ?? process.env, system });
    if (j.why) { notice('ssh', j.why); return; }
    joining = j;
    running({ joined: true });
    void (async () => {
      for await (const f of j.frames) {
        if (joining !== j) break;
        if (isObject(f.joined)) { here = f.joined.here === true; readsUnasked = here && f.joined.unasked === true; ownWordTaken = here && f.joined.ownWord === true; saidChats = chatsOpen(); }
        void onFrame(f, j);
      }
    })();
    j.ended.then(({ code, said }) => {
      if (joining !== j) return;
      joining = null;
      here = readsUnasked = ownWordTaken = false;
      running({ joined: false });
      runs?.apart();
      if (code !== 0 && !stop.signal.aborted) notice('ssh ended', SSH_SAYS.ended(said));
    });
  }

  /* One line, open until it drops: → 'dropped', or the end it met. Her setup at a terminal comes first, once. */
  let gaveAt = false, wallAsked = false, setupDone = !o.give;
  async function oneLine() {
    if (!key) {
      const k = await kernelKey();
      if (!(k instanceof crypto.KeyObject)) return 'dropped';
      key = k;
    }
    if (runs && !wallAsked) { wallAsked = true; Object.assign(wall, await o.run.starts()); runs.watch(); }
    if (o.give && !gaveAt) {
      gaveAt = true;
      await o.give(giving, stop.signal);
      setupDone = true;
      if (stop.signal.aborted) return 'dropped';
      if (o.handsOver?.()) return end({ code: 0, handedOver: true });
    }
    let res;
    try {
      res = await fetch(`${host}${sealedAt ? machinesPathOf(doorPath, 'bell') : `${MACHINES_PATH}/line`}`, { method: 'POST', signal: stop.signal,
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
          else if (sealedAt && f?.computer === 'apart') { endJoining(); onStanding('apart'); }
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

  /* Another terminal's word, read from the file: an off for this run ends it; a folder forgotten is reported; a stop of
   * the task this run runs, named by its id, ends that task as her page's Stop does. */
  watched = () => {
    const e = readState()[host];
    if (e?.running?.off === runDoor.token) end({ code: 0 });
    else {
      const stopping = e?.running?.token === runDoor.token ? e.running.taskStop : undefined;
      if (typeof stopping === 'string') { running({ taskStop: undefined }); if (e.running.task?.id === stopping) toTasks?.stop(stopping); }
      if (!sessionsOpen()) toSessions?.off();
      if (!tasksOn()) toTasks?.off();
      void report(); hereChats(); runs?.watch();
    }
  };
  fs.watchFile(statePath(), { interval: S.watchMs }, watched);

  /* Whether nothing is in hand: her setup over, no ask waiting for her or asked where she is, no question, command or
   * copy running. */
  const quiet = () => setupDone && asks.size === 0 && queued.length === 0 && !asking && !questionOn && !runs?.busy() && copies.size === 0;
  /* `yieldsWhen()`, looked at every yieldLookMs while the line is quiet, ends the run { code: 0, yielded: true } once it
   * says yes and the line is still quiet. */
  if (o.yieldsWhen) {
    const look = async () => {
      if (stop.signal.aborted) return;
      let yes = false;
      try { yes = quiet() && (await o.yieldsWhen()) === true && quiet(); } catch {}
      if (yes) end({ code: 0, yielded: true });
      else later(S.yieldLookMs, look);
    };
    later(S.yieldLookMs, look);
  }

  while (!stop.signal.aborted) {
    await oneLine();
    if (stop.signal.aborted) break;
    await new Promise((done) => { const t = setTimeout(done, wait); stop.signal.addEventListener('abort', () => { clearTimeout(t); done(); }, { once: true }); });
    wait = Math.min(wait * 2, S.retryMaxMs);
  }
  const last = joining;
  endJoining();
  await last?.ended;
  return finish(ended ?? { code: 0 });

  function finish(result) {
    if (watched) fs.unwatchFile(statePath(), watched);
    for (const t of timers) clearTimeout(t);
    endJoining();
    for (const x of queued.splice(0)) if (isObject(x)) x.done(null);
    asking?.stop.abort();
    door?.end();
    runs?.end();
    toSessions?.end();
    toTasks?.end();
    changeEntry(host, (e) => {
      if (e.running && e.running.token !== runDoor.token) return;
      e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
      if (e.person === person && ended?.code === 3) sessionsClosed(e, iso(now()));
      else sessionsWordLapsed(e, null);
      delete e.running;
    });
    if (ownDoor) runDoor.close();
    return result;
  }
}
