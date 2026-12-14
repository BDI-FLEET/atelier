/* atelier connect · the quiet line a connected machine holds to its host, as the person it is signed in as.
 *
 * The line (docs/CLI.md, A machine connected to her own computer): GET <MACHINES_PATH>/key once for a sign-in, the
 * kernel's public key, kept; then POST <MACHINES_PATH>/line { machine, name }, JSON lines down while it is open:
 * { computer: 'apart' | 'joined' }, whether the host has joined it to her computer now (only while that computer is
 * awake for another reason); { down }, a frame of the computer passed on unread (machine.ts MachineDown); { alive };
 * { closed } last, with why. Each answer goes up as POST <MACHINES_PATH>/up, and what the machine says of itself
 * (MachineReport) as POST <MACHINES_PATH>/report whenever it changes. A line that drops is opened again by itself, each
 * wait twice the one before up to a ceiling; a session the host no longer takes ends it (`signedOut`), and so does
 * another line of the same sign-in opened (LINE_REPLACED): two runs never knock each other off in turn.
 *
 * What the computer sends is obeyed only as machine.js and connect-folders.js allow: an ask is checked by where its
 * folder is (askedFolder), nothing of it opened, listed or counted before her answer, and goes to her page alone; an
 * allowance only after checkWord; a look and a copy only through `reach`. What leaves is checked at
 * the moment it leaves: an answer made in one step against the folders allowed in that step, one made across a wait (a
 * copy's list, a chat's answer) against them again once the wait is over. Her Claude chats
 * (connect-chats.js) only while her switch is on, and only in the folders allowed now, read fresh from the file at each frame: switched on only after
 * checkChats, closed as it comes, by `atelier connect chats off` and when the run ends. The door to her running Claude
 * Code sessions (connect-door.js) only where her computer handed its bounds and only while she opened it at a terminal
 * here: opened only there, never by a frame or an op, closed by her word `machine-door` with `on` false, by her at a
 * terminal and at every start and end of a run; a question to a session is asked of her where she is by the same asker
 * as a folder's request, one question at a time with her chats, and what came of it goes up only to a wait for it on
 * the line it was asked on, checked again as it leaves. Her answers, the agent's reads and every refusal are lines of
 * the machine's own log, and a notice where she can see it.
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
import { askHost, hostAnswered, MACHINES_PATH } from './session.js';
import { lineTyped } from './value-in.js';
import {
  FOLDER_ASK_ID, checkWord, checkChats, argsOf, folderDigest, folderPath, MACHINE_SYSTEMS, MACHINE_CANS, WORD_SAYS, CHATS_SAYS, DID_WITHOUT_FOLDER, DOOR_SAYS, DOOR_HERS,
} from './machine.js';
import { askedFolder, givenFolder, reach, look, copyList, pieceOf, privacyRefused, FOLDER_SAYS } from './connect-folders.js';
import { chatsDoor, CHATS_SYSTEMS, DOOR_SAYS as CHATS_HERE_SAYS } from './connect-chats.js';
import { sessionsDoor, SESSIONS_SETTINGS, UNANSWERED } from './connect-door.js';
import {
  changeEntry, changeAs, OTHER_PERSON, openDoor, claim, machineAt, allowedNow, allowIn, allowedOut, chatsAt, chatsOpened, chatsClosed, doorAt, doorOpened, doorClosed,
  doorOffered, logLine, lately, readState, statePath,
} from './connect-state.js';
import { opDone } from './ops.js';
import { outsideLine } from './terminal-select.js';
import {
  PIECE, MACHINE_PRESS_MS, MACHINE_ONCE_MS, MACHINE_ASKS_PER_HOUR, MACHINE_ASKS_WINDOW_MS, MACHINE_ASK_WAIT_MS, MACHINE_CLOCK_MARGIN_MS, MACHINE_PAGE_ENTRIES,
  MACHINE_FOLDER_ENTRIES, MACHINE_COPY_FILES, MACHINE_RETRY_FIRST_MS, MACHINE_RETRY_MAX_MS, MACHINE_NOTICE_EVERY_MS, MACHINE_LATELY, MACHINE_WATCH_MS,
  CHATS_PAGE_ENTRIES, CHATS_QUESTION_CHARS, CHATS_ANSWER_CHARS, CHATS_TITLE_CHARS, CHATS_RUN_MS, CHATS_CHAT_BYTES, SAID_NAME_CHARS, SAID_WHY_CHARS,
  SAID_HOST_CHARS, SAID_PATH_CHARS,
} from './limits.js';

/* The settings a line holds to, each named in limits.js. */
export const LINE_SETTINGS = Object.freeze({
  onceMs: MACHINE_ONCE_MS, asksPerHour: MACHINE_ASKS_PER_HOUR, asksWindowMs: MACHINE_ASKS_WINDOW_MS, askWaitMs: MACHINE_ASK_WAIT_MS,
  clockMarginMs: MACHINE_CLOCK_MARGIN_MS, pageEntries: MACHINE_PAGE_ENTRIES, folderEntries: MACHINE_FOLDER_ENTRIES, copyFiles: MACHINE_COPY_FILES,
  retryFirstMs: MACHINE_RETRY_FIRST_MS, retryMaxMs: MACHINE_RETRY_MAX_MS, noticeEveryMs: MACHINE_NOTICE_EVERY_MS, lately: MACHINE_LATELY,
  watchMs: MACHINE_WATCH_MS, pressMs: MACHINE_PRESS_MS, piece: PIECE, chats: Object.freeze({
    pageEntries: CHATS_PAGE_ENTRIES, questionChars: CHATS_QUESTION_CHARS, answerChars: CHATS_ANSWER_CHARS, titleChars: CHATS_TITLE_CHARS, runMs: CHATS_RUN_MS,
    chatBytes: CHATS_CHAT_BYTES,
  }),
  door: SESSIONS_SETTINGS,
});

/* The host's word, in its { closed }, when another line of the same sign-in opened in place of this one. */
export const LINE_REPLACED = 'another line of this sign-in opened';

/* What the machine says, in the terminal where it runs and in its answers. */
export const LINE_SAYS = Object.freeze({
  waiting: 'The line is open. Your computer joins it once it is awake: it sleeps, or it is starting.',
  replaced: 'another atelier connect signed in as you opened its line in place of this one: this one ends',
  runsAlready: (host) => `atelier connect runs already here for ${host}`,
  connected: (agent, allowed) => `Connected to ${agent}. ${allowed.length ? `Allowed: ${allowed.map((a) => a.folder).join(', ')}.` : 'Nothing is allowed yet.'}`,
  asked: (agent, folder) => `${agent} asks to read the folder ${folder}. Your answer waits on your Profile page, under Connected devices.`,
  allowedOnce: (agent, folder) => `${agent} may read ${folder} once, until it has answered you.`,
  allowedAlways: (agent, folder) => `${agent} may read ${folder} until you remove it.`,
  declined: (folder) => `You did not allow ${folder}.`,
  answeredThere: (agent, folder) => `${agent}'s request to read ${folder} was answered on your Profile page.`,
  askEnded: (agent, folder) => `${agent}'s request to read ${folder} ended with no answer: nothing was allowed.`,
  notTaken: (said) => `Your answer was not taken${said ? `: ${said}` : ''}. You can answer on your Profile page.`,
  notObeyed: (folder, why) => `Your answer for ${folder} was not obeyed on this computer: ${why}. You can answer on your Profile page.`,
  backgroundHolds: 'This computer stays connected without a window, and that line goes on: what you gave here reaches it at once.',
  backgroundWaits: 'atelier connect runs in a window here: this one takes the line once that one ends.',
  backgroundRuns: 'This computer stays connected without a window, and that line goes on: there is nothing more to start here.',
  handedOver: 'This window\'s line ended: this computer stays connected without a window, and that run takes the line now.',
  stayNotEnded: 'the background atelier connect did not end, so staying connected was left as it is',
  otherPerson: 'This computer stays connected without a window as another person, the one signed in here before you, so nothing you give here would be yours and nothing was asked. To use it as you, end that line with atelier connect off, then type atelier connect again.',
  removed: (folder) => `${folder} is no longer allowed.`,
  looked: (agent, folder) => `${agent} looked into ${folder}.`,
  copied: (agent, folder) => `${agent} copied from ${folder}. Nothing on this machine was changed.`,
  chatsOn: (agent) => `${agent} may now see the list of your Claude chats in the folders you gave this computer and ask a copy of one a question, until you switch them off or atelier connect ends.`,
  chatsOff: 'Your Claude chats on this computer are closed again.',
  chatsClosedHere: 'Your Claude chats on this computer are closed: your agent can no longer see them or ask them.',
  chatsNotOpen: 'Your Claude chats on this computer were not open.',
  chatsListed: (agent) => `${agent} looked at the list of your Claude chats.`,
  chatAsked: (agent, project) => `${agent} asked your Claude chat in ${project} a question: a copy of it answered, and the chat itself is unchanged.`,
  doorOff: 'Questions to your Claude Code sessions on this computer are closed again.',
  doorListed: (agent) => `${agent} looked at the list of your Claude Code sessions running here.`,
  doorNotSent: DOOR_HERS.notSent,
  doorGone: (agent, name) => `${agent}'s question was not sent: your session ${name} is no longer running alone under that name.`,
  doorSent: (agent, name, project) => `${agent}'s question was sent to your Claude Code session ${name} in ${project}, and stays in that session.`,
  doorAnswered: (agent, name) => `Your session ${name} replied to ${agent}'s question, and its reply went to ${agent}.`,
  doorNoAnswer: (agent, name) => `No answer came from your session ${name} within the wait: ${agent}'s question stays in that session.`,
  doorStrayed: (agent, name) => `${agent}'s question to your session ${name} may not have been delivered as asked, so no answer was passed on: look at that session.`,
  doorStrayedWhy: 'the question was not delivered as asked, or no reply could be read from the run that carried it',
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
  noKey: (host) => `the host at ${host} gave no key to check her answers with`,
  noRoute: (host) => `the host at ${host} does not take a connected machine: it runs an older version`,
  noAnswerWhy: 'an ask says why in one line',
  signedOut: (host) => `your sign-in at ${host} ended: atelier login --host ${host}, then atelier connect`,
  disconnected: 'Disconnected: nothing of this machine can be read now.',
  system: 'atelier connect runs on macOS and Windows: no other system has its list of the places no press allows',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();
/* The lower of the machine's own bound and its computer's, when the computer's is a whole number above 0. */
const lower = (own, theirs) => Math.min(own, Number.isInteger(theirs) && theirs > 0 ? theirs : own);

/* A host as a person reads it and types it: its name, and its port when it has one; as it was given when it is no URL. */
const hostName = (host) => { try { return outsideLine(new URL(host).host, SAID_HOST_CHARS) || outsideLine(host, SAID_HOST_CHARS); } catch { return outsideLine(host, SAID_HOST_CHARS); } };
/* A folder or a path from outside in a line the machine says: one line, cut past SAID_PATH_CHARS. */
const named = (path) => outsideLine(path, SAID_PATH_CHARS);

/* Her act at a terminal that takes a system's key other than the one kept: what is about to happen said on `screen`,
 * then the host's name typed on `input`, in any letters. → { taken: true }, or { why } when nothing is taken. */
export const keyConfirmedAt = (input, screen) => async (host, signal) => {
  const name = hostName(host);
  const typed = await lineTyped(LINE_SAYS.keyQuestion(name), input, screen, signal);
  if (!typed) return { why: LINE_SAYS.keyNotConfirmed };
  return typed.toLowerCase() === name.toLowerCase() ? { taken: true } : { why: LINE_SAYS.keyOtherWord(name) };
};

/* Her answers where she is, as the presses they are: Don't allow closes the request, the two others allow it so. */
const PRESS_OF = Object.freeze({ no: 'decline', once: 'once', always: 'always' });
/* Whether a word's op is the press `op` she made here: the same verb, machine, request, kind and folder. */
const samePress = (op, args) => ['verb', 'machine', 'ask', 'kind', 'folderDigest'].every((k) => op[k] === args[k]);

/**
 * What a setup at a terminal gives with, on the file every run reads (connect-state.js), so a running line obeys it at
 * once: the folders allowed now for `person`, a folder checked as she typed it or as offered (not opened), a folder given
 * always (only on her own entry, changeAs: → whether it was given) or taken back, each a line of the log as her press
 * makes it, `chats` as the caller opens them, or null, and the door to her running sessions where this machine can
 * serve it (`door`) and her computer offered it at its last joining: { agent, on(), open(), close() }, opened and closed
 * on the file alone, on her own entry; else null.
 */
export function givingAt({ host, person, ctx, now = Date.now, chats = null, door = false }) {
  const did = (what, folder) => logLine(host, what, folder, new Date(now()).toISOString());
  const offer = door ? doorOffered(host, person) : null;
  return {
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
    door: offer && {
      agent: outsideLine(offer.agent, SAID_NAME_CHARS) || '?',
      on: () => doorAt(host, person).on,
      open: () => {
        if (changeAs(host, person, { gives: true }, (e) => doorOpened(e, new Date(now()).toISOString())) === OTHER_PERSON) return false;
        did('door-on', null);
        return true;
      },
      close: () => { if (changeAs(host, person, { gives: false }, (e) => doorClosed(e, new Date(now()).toISOString()))) did('door-off', null); return true; },
    },
  };
}

/**
 * Hold the line until it is ended: `o` = { host, session, expires, person, name, system, home, say(text), signal?,
 * settings?, now?, confirmKey?, chats? }. `chats` = { root, env, settings? }, where her Claude chats are kept and the
 * environment a copy is asked in (connect-chats.js chatsDoor): without it, or on a system the door does not know, the
 * machine says it cannot do chats. `confirmKey(host, signal)`, given by atelier connect again, asks the host for its key
 * whatever is kept and is her act on a key other than the one kept (keyConfirmedAt): { taken: true } takes it, { why }
 * ends the run with nothing changed. `home` is the real home folder, `person` the id the host signed this machine in as,
 * `expires` its session's. `give(g, signal)`, given at a terminal (connect-terminal.js setupAt), is her setup, run once
 * the key is settled and before the line opens. `asker` = { folder({ agent, folder, why }, signal) →
 * 'once' | 'always' | 'no' | null, session?({ agent, name, project, question, waitMs }, signal) → 'send' | 'no' | null }
 * asks her each ask where she is, in place of the notice: an answer goes up as her press, null leaves her page the
 * place; a question to a running session she is not asked is not sent. `background` marks the run as one the system started. `door` is this run's door
 * (connect-state.js openDoor), opened here when not given. The line is claimed first, in one step (claim): when another
 * run holds it, nothing else is done; as it ends, what it opened is closed only while no other run holds the line, so a
 * run that lost it never touches the state of the one that took it. Answers { code, why?, held? } once the line ends for
 * good: 0 ended here (off, or `signal`), 1 the host cannot hold one or another run holds it here (`held`), 3 signed out.
 */
export async function holdLine(o) {
  const S = { ...LINE_SETTINGS, ...o.settings }, now = o.now ?? Date.now, { host, session, person, system, home } = o;
  if (!MACHINE_SYSTEMS.includes(system)) return { code: 1, why: LINE_SAYS.system };
  const machine = machineAt(host), ctx = { system, home };
  const door = o.chats && CHATS_SYSTEMS.includes(system)
    ? chatsDoor({ root: o.chats.root, env: o.chats.env, ctx, agent: () => agent ?? '?', within: () => allowed().map((a) => a.folder), settings: o.chats.settings, now }) : null;
  const runDoor = o.door ?? await openDoor(), ownDoor = !o.door;
  const claimed = await claim(host, 'running', { token: runDoor.token, door: runDoor.door, pid: process.pid, since: iso(now()), connected: false, agent: null,
    ...(o.background ? { background: true } : {}) }, (e) => {
    if (e.person !== person) { e.person = person; e.allowed = []; e.seen = {}; delete e.doorOffer; }
    e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
    chatsClosed(e, iso(now()));
    doorClosed(e, iso(now()));
  });
  if (!claimed) { if (ownDoor) runDoor.close(); return { code: 1, why: LINE_SAYS.runsAlready(host), held: true }; }
  const stop = new AbortController();
  o.signal?.addEventListener('abort', () => stop.abort(), { once: true });
  let ended = null, watched = null, wait = S.retryFirstMs;
  const end = (result) => { ended ??= result; stop.abort(); };

  let key = null, agent = null, sizes = { pageEntries: S.pageEntries, folderEntries: S.folderEntries }, chatSizes = { ...S.chats }, saidConnected = false;
  /* The door's bounds her computer handed at its last joining in this run, or null: not offered. The line now, by its number. */
  let doorHanded = null, lineNow = 0;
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
  const doorOpen = () => doorAt(host, person).on;
  const running = (change) => changeEntry(host, (e) => { if (e.running?.token === runDoor.token) Object.assign(e.running, change); });
  /* Her acts on the entry as this line obeys them (connect-state.js changeAs). */
  const gives = (change) => changeAs(host, person, { gives: true }, change), closes = (change) => changeAs(host, person, { gives: false }, change);

  /* The kernel's key for this sign-in: the one kept, else the host's. The first key is kept as the host gives it; one
   * other than the key kept ends the run before anything is read, and is taken only once she confirmed it at a terminal
   * (`confirmKey`), which leaves no folder allowed. → the key, 'dropped' when the host cannot be asked now, or the end
   * it met. */
  async function kernelKey() {
    const kept = readState()[host] ?? {}, keyFor = `${person} ${o.expires}`, again = !!o.confirmKey;
    let pem = !again && kept.key && kept.keyFor === keyFor ? kept.key : null;
    if (!pem) {
      const r = await askHost(host, 'GET', `${MACHINES_PATH}/key`, { session });
      if (r.status === 401) return end({ code: 3, why: LINE_SAYS.signedOut(host) });
      if (r.status === 404) return end({ code: 1, why: LINE_SAYS.noRoute(host) });
      if (r.status === 0 || r.status >= 500) return 'dropped';
      if (r.status !== 200 || typeof r.body.key !== 'string') return end({ code: 1, why: LINE_SAYS.noKey(host) });
      pem = r.body.key;
    }
    let k;
    try { k = crypto.createPublicKey(pem); } catch { return end({ code: 1, why: LINE_SAYS.noKey(host) }); }
    let same = !kept.key;
    try { same ||= crypto.createPublicKey(kept.key).equals(k); } catch {}
    if (!same) {
      if (!again) return end({ code: 1, why: LINE_SAYS.keyChanged });
      const act = await o.confirmKey(host, stop.signal);
      if (act?.taken !== true) return end({ code: 1, why: act?.why ?? LINE_SAYS.keyNotConfirmed });
    }
    changeEntry(host, (e) => { e.key = pem; e.keyFor = keyFor; if (!same) { e.allowed = []; chatsClosed(e, iso(now())); } });
    if (!same) o.say(LINE_SAYS.keyTaken);
    else if (again && kept.key) o.say(LINE_SAYS.keySame(hostName(host)));
    return k;
  }

  let lastReport = null;
  async function report(force = false) {
    const r = {
      machine, name: o.name, system,
      allowed: allowed().map(({ folder, kind, at }) => ({ folder, kind, at })),
      asks: [...asks.values()].map(({ id, folder, agent: by, why, at }) => ({ id, folder, agent: by, why, at })),
      lately: lately(host, S.lately),
      ...(door ? { chats: chatsAt(host, person) } : {}),
      ...(doorHanded ? { door: doorAt(host, person) } : {}),
    };
    const said = JSON.stringify(r);
    if (!force && said === lastReport) return;
    lastReport = said;
    const a = await askHost(host, 'POST', `${MACHINES_PATH}/report`, { session, body: r });
    if (a.status === 401) end({ code: 3, why: LINE_SAYS.signedOut(host) });
  }

  /* An answer up: → whether the host took it. */
  const up = async (n, body) => {
    const a = await askHost(host, 'POST', `${MACHINES_PATH}/up`, { session, body: { n, ...body } });
    if (a.status === 401) end({ code: 3, why: LINE_SAYS.signedOut(host) });
    return a.status === 200;
  };

  /* An ask no longer waiting: 'pressed', her press reached it, or 'over', it ended with none. */
  function dropAsk(id, why) {
    const ask = asks.get(id);
    if (!ask) return ask;
    asks.delete(id);
    const queuedAt = queued.findIndex((x) => x.id === id);
    if (queuedAt >= 0) queued.splice(queuedAt, 1);
    if (asking?.id === id && !asking.pressing) {
      asking.stop.abort();
      o.say((why === 'pressed' ? LINE_SAYS.answeredThere : LINE_SAYS.askEnded)(ask.agent, named(ask.folder)));
    }
    return ask;
  }

  /* The questions asked where she is, one at a time in the order they came: an ask of a folder by its id, or her press on
   * a question to a running session ({ press }, answered by its `done`). */
  const queued = [];
  let asking = null;
  async function askNext() {
    if (asking || !o.asker || stop.signal.aborted) return;
    const next = queued.shift();
    if (next === undefined) return;
    if (next.press) {
      asking = { stop: new AbortController(), pressing: false };
      next.done(await pressedOn(next.press, asking.stop));
      asking = null;
      void askNext();
      return;
    }
    const { id } = next;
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


  /* Her press on a question to a running session, asked where she is until its time `until`, or until `signal` ends it:
   * 'send', 'no', or null when nothing was pressed. */
  async function pressedOn({ ask, until, signal }, ac) {
    const left = until - now();
    if (left <= 0 || signal.aborted || typeof o.asker.session !== 'function') return null;
    const t = setTimeout(() => ac.abort(), left);
    const stopIt = () => ac.abort();
    signal.addEventListener('abort', stopIt, { once: true });
    try {
      const pick = await o.asker.session({ ...ask, waitMs: left }, ac.signal);
      return pick === 'send' || pick === 'no' ? pick : null;
    } catch { return null; } finally { clearTimeout(t); signal.removeEventListener('abort', stopIt); }
  }
  const pressHere = o.asker ? (ask, until, signal) => new Promise((done) => { queued.push({ press: { ask, until, signal }, done }); void askNext(); }) : null;

  /* One question to her chats or her sessions at a time on this machine. */
  let questionOn = false;
  const oneQuestion = { take: () => (questionOn ? false : (questionOn = true)), free: () => { questionOn = false; } };

  /* What came of a question to a running session, said to her and to her log, each in one line: [did, words]. */
  const DOOR_TOLD = {
    unsent: ['door-unsent', LINE_SAYS.doorNotSent], gone: ['door-unsent', LINE_SAYS.doorGone], sent: ['door-sent', LINE_SAYS.doorSent],
    answered: ['door-answered', LINE_SAYS.doorAnswered], unanswered: [null, LINE_SAYS.doorNoAnswer], undelivered: ['refused', LINE_SAYS.doorStrayed],
  };
  function doorTold(what, q) {
    const [didIt, words] = DOOR_TOLD[what];
    if (didIt) did(didIt, q.project, didIt === 'refused' ? LINE_SAYS.doorStrayedWhy : undefined);
    notice(null, words(agent ?? '?', outsideLine(q.name, SAID_NAME_CHARS), named(q.project)));
    void report();
  }

  /* Her answer to an ask typed at the terminal, as her press of that kind: the op her Profile page's button sends. */
  async function pressed(id, kind) {
    const ask = asks.get(id);
    if (!ask) return { said: WORD_SAYS.noAsk };
    const folderDigestOf = folderDigest(ask.folder);
    const op = kind === 'decline' ? { verb: 'machine-forget', machine, folderDigest: folderDigestOf, ask: id }
      : { verb: 'machine-allow', machine, ask: id, kind, folderDigest: folderDigestOf };
    pressedHere.set(id, { op, folder: ask.folder, said: false });
    const r = await opDone(host, session, op, { machine: o.name, signal: stop.signal, waitMs: S.pressMs });
    return r.code === 0 ? { ok: true } : { said: r.said };
  }

  const toSessions = door ? sessionsDoor({ env: o.chats.env, ctx, within: () => allowed().map((a) => a.folder), on: doorOpen, agent: () => agent ?? '?',
    offered: () => doorHanded, press: pressHere, gate: oneQuestion, line: () => lineNow, told: doorTold, settings: S.door, now }) : null;
  const giving = givingAt({ host, person, ctx, now, door: !!toSessions,
    chats: door ? { on: () => chatsOpen(), open: () => { if (gives((e) => chatsOpened(e, iso(now()))) !== OTHER_PERSON) did('chats-on', null); } } : null });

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
    if (o.asker) { queued.push({ id: a.id }); void askNext(); } else notice(null, LINE_SAYS.asked(agent, named(f.folder)));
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

  /* Her word for the door to her running sessions: only ever closing it, for this machine, obeyed as it comes; an order
   * of that verb saying anything else is refused whatever signs it, since the door is opened on this machine alone. */
  function onDoorWord(args) {
    if (args.on !== false || Object.keys(args).some((k) => !['verb', 'machine', 'on'].includes(k))) { did('refused', null, WORD_SAYS.doorOnlyOff); return { refused: WORD_SAYS.doorOnlyOff }; }
    if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
    if (closes((e) => doorClosed(e, iso(now())))) { did('door-off', null); notice(null, LINE_SAYS.doorOff); }
    toSessions?.off();
    return { ok: true };
  }

  function onWord(order) {
    const args = isObject(order) ? argsOf(order) : null;
    if (args?.verb === 'machine-door') return onDoorWord(args);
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
    dropAsk(id, 'over');
    closes((e) => allowedOut(e, (x) => x.kind === 'once' && x.ask === id, ctx));
    return { ok: true };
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
    const shut = chatsShut() ?? (oneQuestion.take() ? null : CHATS_SAYS.busy);
    if (shut) { did('refused', null, shut); return { refused: shut }; }
    let r;
    try { r = isObject(a) ? await door.ask(a.session, a.question, chatSizes) : { refused: CHATS_SAYS.notListed }; } finally { oneQuestion.free(); }
    const closed = r.refused ?? (chatsOpen() ? null : CHATS_SAYS.off);
    if (closed) { did('refused', r.project ?? null, closed); return { refused: closed }; }
    did('chat-asked', r.project);
    notice(null, LINE_SAYS.chatAsked(agent, named(r.project)));
    return { answer: r.answer, hidden: r.hidden, project: r.project };
  }

  /* The door's frames: her running sessions listed, a question taken; each refusal a line of the log. */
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
  /* A wait for what came of a question, answered on the line it came on only, the outcome kept until its answer went up. */
  async function onDoorWait(n, id) {
    const said = toSessions ? await toSessions.wait(id, lineNow) : { refused: DOOR_SAYS.notHeld };
    if (said === UNANSWERED) return;
    if (await up(n, said) && said.doorOver) toSessions.taken(id);
    await report();
  }

  async function onFrame(f) {
    if (!isObject(f) || !Number.isInteger(f.n)) return;
    let answer;
    try {
      if (isObject(f.joined)) {
        agent = outsideLine(f.joined.agent, SAID_NAME_CHARS) || '?';
        sizes = { pageEntries: lower(S.pageEntries, f.joined.pageEntries), folderEntries: lower(S.folderEntries, f.joined.folderEntries) };
        const theirs = isObject(f.joined.chats) ? f.joined.chats : {};
        chatSizes = Object.fromEntries(Object.entries(S.chats).map(([k, own]) => [k, lower(own, theirs[k])]));
        doorHanded = toSessions && isObject(f.joined.door) ? f.joined.door : null;
        changeEntry(host, (e) => {
          if (e.person !== person) return;
          if (doorHanded) e.doorOffer = { agent };
          else { delete e.doorOffer; doorClosed(e, iso(now())); }
        });
        running({ agent });
        if (!saidConnected) { saidConnected = true; o.say(LINE_SAYS.connected(agent, allowed().map((a) => ({ ...a, folder: named(a.folder) })))); }
        const can = MACHINE_CANS.filter((c) => (c === 'door' ? !!doorHanded : !!door));
        answer = { hello: { name: o.name, system, ...(door ? { can, on: can.filter((c) => (c === 'door' ? doorOpen() : chatsOpen())) } : {}) } };
      } else if ('given' in f) {
        answer = { gives: { allowed: allowed().map(({ folder, kind }) => ({ folder, kind })), ...(door ? { chats: chatsOpen() } : {}), ...(doorHanded ? { door: doorOpen() } : {}) } };
      }
      else if ('ask' in f) answer = onAsk(f.ask);
      else if ('word' in f) answer = onWord(f.word);
      else if ('over' in f) answer = onOver(f.over);
      else if ('look' in f) answer = onLook(f);
      else if ('copy' in f) answer = await onCopy(f);
      else if ('chats' in f) answer = onChats(f.chats);
      else if ('chatAsk' in f) answer = await onChatAsk(f.chatAsk);
      else if ('running' in f) answer = await onRunning();
      else if ('doorAsk' in f) answer = await onDoorAsk(f.doorAsk);
      else if ('doorWait' in f) return await onDoorWait(f.n, f.doorWait);
      else answer = { refused: LINE_SAYS.unknown };
    } catch (e) {
      const which = folderPath(f.look ?? f.copy ?? f.ask?.folder ?? '') ?? 'that folder';
      const claude = ['chats', 'chatAsk', 'running', 'doorAsk', 'doorWait'].some((k) => k in f);
      const closed = !claude && privacyRefused(e, system);
      if (closed) notice(`closed ${which}`, FOLDER_SAYS.privacy(named(which)));
      answer = { refused: claude ? CHATS_HERE_SAYS.failed : closed ? FOLDER_SAYS.privacy(which) : LINE_SAYS.unreadable(which) };
    }
    await up(f.n, answer);
    if (!('copy' in f) || f.end === true) await report();
  }

  /* Whether the host has joined the line to her computer now: said once while it waits for the first joining. */
  let saidWaiting = false;
  function onStanding(standing) {
    running({ joined: standing === 'joined' });
    if (standing === 'apart' && !saidConnected && !saidWaiting) { saidWaiting = true; o.say(LINE_SAYS.waiting); }
  }

  /* One line, open until it drops: → 'dropped', or the end it met. Her setup at a terminal comes first, once. */
  let gaveAt = false;
  async function oneLine() {
    if (!key) {
      const k = await kernelKey();
      if (!(k instanceof crypto.KeyObject)) return 'dropped';
      key = k;
    }
    if (o.give && !gaveAt) {
      gaveAt = true;
      await o.give(giving, stop.signal);
      if (stop.signal.aborted) return 'dropped';
    }
    let res;
    try {
      res = await fetch(`${host}${MACHINES_PATH}/line`, { method: 'POST', signal: stop.signal,
        headers: { authorization: `Session ${session}`, accept: 'application/x-ndjson', 'content-type': 'application/json' }, body: JSON.stringify({ machine, name: o.name }) });
    } catch { return 'dropped'; }
    if (res.status === 401) return end({ code: 3, why: LINE_SAYS.signedOut(host) });
    if (res.status === 404) return end({ code: 1, why: LINE_SAYS.noRoute(host) });
    if (res.status === 400 || res.status === 403) {
      let said = {};
      try { said = await res.json(); } catch {}
      return end({ code: 1, why: outsideLine(said.refused ?? said.error ?? hostAnswered(host, res.status), SAID_HOST_CHARS) });
    }
    if (res.status !== 200) { try { await res.body?.cancel(); } catch {} return 'dropped'; }
    running({ connected: true });
    lineNow++;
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
          if (isObject(f?.down)) void onFrame(f.down);
          else if (f?.computer === 'joined' || f?.computer === 'apart') onStanding(f.computer);
          else if (typeof f?.closed === 'string' && f.closed === LINE_REPLACED) end({ code: 1, why: LINE_SAYS.replaced });
        }
      }
    } catch {}
    running({ connected: false, joined: false });
    return 'dropped';
  }

  /* Another terminal's word, read from the file: an off for this run ends it; a folder forgotten is reported. */
  watched = () => {
    const e = readState()[host];
    if (e?.running?.off === runDoor.token) end({ code: 0 });
    else {
      if (!doorOpen()) toSessions?.off();
      void report();
    }
  };
  fs.watchFile(statePath(), { interval: S.watchMs }, watched);

  while (!stop.signal.aborted) {
    await oneLine();
    if (stop.signal.aborted) break;
    await new Promise((done) => { const t = setTimeout(done, wait); stop.signal.addEventListener('abort', () => { clearTimeout(t); done(); }, { once: true }); });
    wait = Math.min(wait * 2, S.retryMaxMs);
  }
  return finish(ended ?? { code: 0 });

  function finish(result) {
    if (watched) fs.unwatchFile(statePath(), watched);
    for (const t of timers) clearTimeout(t);
    for (const x of queued.splice(0)) x.done?.(null);
    asking?.stop.abort();
    door?.end();
    toSessions?.end();
    changeEntry(host, (e) => {
      if (e.running && e.running.token !== runDoor.token) return;
      e.allowed = (e.allowed ?? []).filter((a) => a.kind === 'always');
      if (e.person === person) { chatsClosed(e, iso(now())); doorClosed(e, iso(now())); }
      delete e.running;
    });
    if (ownDoor) runDoor.close();
    return result;
  }
}
