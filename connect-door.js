/* atelier connect · the door to her Claude Code sessions running now on this machine: offered only on a sealed joining
 * whose computer handed its bounds (the contract's DoorBounds, handed only where her computer's settings say the door is
 * on), open only while she opened it at a terminal here (connect-terminal.js), served by the line (connect-line.js).
 * What Claude Code prints and takes is connect-door-claude.js alone.
 *
 * The list. Claude Code's own list of its live sessions, asked with no model turn from an empty folder of the program's
 * own. A session is listed only when she marked it (the contract's doorMarked: she typed /rename door-<a name> in it),
 * or, where her computer reads them (`reads()`, the contract's doorReads), marked or not, said so, one with no name among
 * them, which nothing addresses and nothing is ever sent to; its folder is, or is inside, a folder allowed now, read where it really is on the disk as her chats are
 * (connect-chats.js), never in a hidden folder or apps' data, never a run of the program's own, and its name is borne by
 * no other live row, of any kind. Each is bound to its session id, pid and start (the contract's sessionBinding) and
 * named by that binding (runningKey), so a session started again under the same name is another session.
 *
 * A question. Refused at once with the contract's sentences: the door off, a key not listed now, a question that fails
 * questionRefused, another act still held (one at a time with her chats and her commands). Else taken: the text fixed as
 * the program's frame around the question (the contract's DOOR_FRAME), held with the session's binding, reported for her
 * Profile page's card, and asked at a terminal or the system's dialog where this machine's own word counts. Her press
 * from her page is obeyed only once checkDoor passed and its id was kept as seen; with no Send within the wait nothing is
 * sent and nothing is typed anywhere.
 *
 * Her standing word (`word()`, the contract's DOOR_LEVELS and DOOR_REACHES, in force only where this machine's own word
 * counts and her computer reads it): above Ask me each time, a question resting on a message of hers in her own 1:1 and
 * the kernel's ticket for that one question on it (`standingWord(ask)` null) is sent at once as after her Send, by `level`, no card shown, and any other is asked of her as
 * before; a session she did not mark is sent to only where her reach is `any`, else refused, and one with no name never.
 *
 * After her Send, or her standing word, it lists again: a session no longer the one she pressed, or no longer in her
 * reach, gets nothing (`gone`); one not idle gets nothing yet: where her computer reads it the question is held, said to
 * her and up to a wait once (DoorWaiting), and the list read again every `idleEveryMs` until it is idle, then sent, the
 * same checks made again at that moment, or past `idleWaitMs` given up (`busy`); elsewhere it is `busy` at once. A held
 * question lets go of the one act while it waits, so commands, looks and her chats go on; it takes the act again only to
 * look and send, and waits on where something else holds it. One question is held a session: another for the same
 * session is refused while one waits there. Else one run of Claude Code carries the text, its events read as they come: exactly one send, to that
 * name, with that text; a second send, another recipient or other words end it by its pid as `failed`, and the door here
 * is closed until she opens it at a terminal again (the send has happened by then: the reading sees it, it cannot stop
 * it). The reply is the body of the first message from another session whose vouched pid is the pressed session's;
 * nothing the run says itself is ever taken. With no reply within its time the run is ended by its pid (`unanswered`).
 * Her tick holds an answer here: let go to the agent only by her answer at a terminal or the dialog where this machine's
 * own word counts, else kept (`sent`).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn as nodeSpawn } from 'node:child_process';
import { DOOR_SAYS, DOOR_ASK_ID, DOOR_FRAME, RUNNING_KEY, checkDoor, doorDigest, doorMarked, doorNamed, questionRefused, runningKey, sessionBinding, shown } from './machine.js';
import { insideOf, placeOnDisk, homeForm } from './connect-folders.js';
import { claudeFinder, runClaude, leftOut, givenPlaces, claudeFailure, leaving, titleOf, NO_SERVERS } from './connect-chats.js';
import { AGENTS_ARGS, senderArgs, senderLine, senderPrompt, liveSessions, eventsOf } from './connect-door-claude.js';
import {
  DOOR_PAGE_ENTRIES, DOOR_QUESTION_CHARS, DOOR_ANSWER_CHARS, DOOR_NAME_CHARS, DOOR_PRESS_WAIT_MS, DOOR_RUN_MS, DOOR_LIST_MS, DOOR_IDLE_WAIT_MS, DOOR_IDLE_EVERY_MS, DOOR_WARRANT_MS,
  DOOR_HELPER_MAX_TURNS, DOOR_MARK_BYTES, CHATS_STOP_GRACE_MS, CHATS_OUTPUT_BYTES, CHATS_VERSION_MS, CLAUDE_VERSION_FLOOR, MACHINE_CLOCK_MARGIN_MS,
} from './limits.js';

/* The settings the door holds to, each named in limits.js; its bounds the lower of these and her computer's. */
export const SESSIONS_SETTINGS = Object.freeze({
  pageEntries: DOOR_PAGE_ENTRIES, questionChars: DOOR_QUESTION_CHARS, answerChars: DOOR_ANSWER_CHARS, nameChars: DOOR_NAME_CHARS,
  pressWaitMs: DOOR_PRESS_WAIT_MS, runMs: DOOR_RUN_MS, listMs: DOOR_LIST_MS, helperTurns: DOOR_HELPER_MAX_TURNS,
  markBytes: DOOR_MARK_BYTES, stopGraceMs: CHATS_STOP_GRACE_MS, outputBytes: CHATS_OUTPUT_BYTES, versionMs: CHATS_VERSION_MS,
  floor: CLAUDE_VERSION_FLOOR, clockMarginMs: MACHINE_CLOCK_MARGIN_MS, idleWaitMs: DOOR_IDLE_WAIT_MS, idleEveryMs: DOOR_IDLE_EVERY_MS, warrantMs: DOOR_WARRANT_MS,
});
/* The bounds her computer hands (the contract's DoorBounds), the last two only a computer that reads the door's later words hands. */
const BOUNDS = Object.freeze(['pageEntries', 'questionChars', 'answerChars', 'nameChars', 'pressWaitMs', 'runMs', 'idleWaitMs', 'warrantMs']);

/* What the door says beside the contract's DOOR_SAYS, for what only this machine meets, one sentence each. */
export const SESSIONS_SAYS = Object.freeze({
  notAQuestion: 'that is not a question of this computer',
  noList: 'Claude Code on that computer did not list her running sessions: ask again later',
  notKept: 'this computer could not keep that press as seen, so it did nothing with it',
});

/* What a wait for a question answers when it was taken on a joining that is gone: nothing goes up for it. */
export const UNANSWERED = Symbol('a wait of a line that is gone');

/* The start of the folder a run of the door is made in, and of the folder each run is in, its name the rest made at
 * random: a session listed in a folder of one of these names is a run of the program's own. The receiving session sees
 * the carrying run under its folder's name. */
const RUN_PREFIX = 'atelier-sessions-', LIST_AS = 'atelier-list-', SEND_AS = 'atelier-send-';
const OWN = [RUN_PREFIX, LIST_AS, SEND_AS];
const MCP_FILE = 'mcp.json';

/* A question as she is shown it and as it is sent, the one text for both: each line one plain line, spaces made one. */
export const plainQuestion = (question) => question.split('\n').map((l) => shown(l).replace(/\s+/g, ' ')).join('\n').trim();

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const folded = (name) => name.toLowerCase();
/* Whether a project is a run of the program's own, by the name of a folder in it. */
const ownRun = (project) => project.split('/').some((n) => OWN.some((p) => n.startsWith(p)));

/* The sessions of a list in a folder allowed now (`within`), each bound and keyed with where it really is, its project
 * and whether she marked it: the marked ones alone, or with `all` every one whose name a list may carry or that has none;
 * `sessions` those alone under their name among every live row, `shared` how many were left out for a name borne twice. */
function reachable(live, within, ctx, all) {
  const places = givenPlaces(within, ctx);
  const home = placeOnDisk(ctx.home, ctx.system) ?? ctx.home;
  const count = new Map();
  for (const n of live.names) count.set(folded(n), (count.get(folded(n)) ?? 0) + 1);
  const sessions = [];
  let shared = 0;
  for (const s of live.sessions) {
    const marked = doorMarked(s.name);
    if (!marked && !(all && (s.name === null || doorNamed(s.name)))) continue;
    const place = placeOnDisk(s.cwd, ctx.system);
    if (place === null || !places.some((p) => insideOf(p, place))) continue;
    const project = homeForm(place, home);
    if (project === null || ownRun(project) || leftOut(project, ctx)) continue;
    const binding = sessionBinding(s.sessionId, s.pid, s.startedAt);
    if (binding === null) continue;
    if (s.name !== null && (count.get(folded(s.name)) ?? 0) > 1) { shared++; continue; }
    sessions.push({ ...s, marked, place, project, binding, key: runningKey(binding) });
  }
  return { sessions, shared };
}

/**
 * The door for one run of the line: `o` = { env, spawn?, ctx: { system, home }, within() the folders allowed now, on()
 * whether she opened it, agent() the agent's name, offered() the bounds her computer handed or null, here() whether this
 * machine's own word counts, press(card, until, signal) her press where she is ('send', 'no' or null), release(card,
 * until, signal) her answer to an answer held ('go', 'keep' or null), gate { take(), free() } the one act at a time with
 * her chats and her commands, line() the joining now, told(what, q) said to her and her log, report() her report asked
 * again, shut() the door here closed after a run that did not do as told, log(why) a line of its log naming no folder, word { key(), person, machine, seen(id),
 * keep(id, until) }, reads() whether her computer reads the door's later words, standing() her standing word in force
 * now { level, reach }, standingWord({ id, to, words, warrant, ticket }) null where the message a question rests on and
 * the kernel's ticket for it check and the ticket was kept as seen (machine.js checkStandingWord), or why not, settings?, now? }. `spawn` starts every run of `claude`, its version asked too, node's own unless
 * given. `sizes()` its bounds or null; `running()` RunningListed or { refused }; `ask(a)` { ok: true } or { refused };
 * `word(order)` { ok: true } or { refused }; `reportOf()` the report's door question and the question waiting for its
 * session to be idle; `wait(id, line)` DoorOver, DoorWaiting once, { refused } or UNANSWERED; `taken(id)` once a wait's
 * answer went up; `off()` a press and a run stopped; `end()`
 * everything stopped and removed.
 */
export function sessionsDoor(o) {
  const S = { ...SESSIONS_SETTINGS, ...o.settings }, now = o.now ?? Date.now, spawn = o.spawn ?? nodeSpawn;
  const claudeHere = claudeFinder(o.env, S, o.spawn);
  const questions = new Map(), children = new Set(), runs = new Set(), timers = new Set();
  let waiting = null;
  const reads = () => o.reads?.() === true;
  const standing = () => (reads() ? o.standing?.() ?? { level: 'ask', reach: 'marked' } : { level: 'ask', reach: 'marked' });

  function sizes() {
    const theirs = o.offered();
    if (!isObject(theirs)) return null;
    return Object.fromEntries(BOUNDS.map((k) => [k, Number.isInteger(theirs[k]) && theirs[k] > 0 ? Math.min(S[k], theirs[k]) : S[k]]));
  }

  /* A folder of the program's own for one run, named `as` and random, with a file naming no server: → { run, here, mcp }. */
  function room(as) {
    const run = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), RUN_PREFIX)));
    runs.add(run);
    const here = path.join(run, `${as}${crypto.randomBytes(S.markBytes).toString('hex')}`), mcp = path.join(run, MCP_FILE);
    fs.mkdirSync(here, { mode: 0o700 });
    fs.writeFileSync(mcp, NO_SERVERS, { mode: 0o600 });
    return { run, here, mcp };
  }
  const leave = (run) => { fs.rmSync(run, { recursive: true, force: true }); runs.delete(run); };

  /* Her sessions running now: every live row read and those reachable, keyed; or { refused }. */
  async function listNow() {
    const c = await claudeHere();
    if (c.refused) return c;
    const r0 = room(LIST_AS);
    let r;
    try { r = await runClaude({ claude: c.file, args: [...AGENTS_ARGS], input: '', cwd: r0.here, env: o.env, runMs: S.listMs, stopGraceMs: S.stopGraceMs, outputBytes: S.outputBytes, children, spawn: o.spawn }); }
    finally { leave(r0.run); }
    if (r.refused) return r;
    if (r.timedOut || r.overflow) return { refused: SESSIONS_SAYS.noList };
    const live = r.code === 0 ? liveSessions(r.out) : null;
    if (!live) return { refused: claudeFailure(`${r.out}\n${r.err}`) ?? SESSIONS_SAYS.noList };
    return reachable(live, o.within(), o.ctx, reads());
  }
  /* The session `q` names in a list read now, still in her reach, or none. */
  const stillThere = (listed, q) => listed.sessions?.find((x) => x.binding === q.binding && x.name === q.name && (x.marked || standing().reach === 'any'));
  /* A wait of the question's own stop, or of `ms`. */
  const pausing = (q, ms) => new Promise((done) => {
    const t = setTimeout(done, ms);
    q.stop.signal.addEventListener('abort', () => { clearTimeout(t); done(); }, { once: true });
  });

  /* Every press shown and every run stopped: the door closed. */
  function off() {
    for (const q of questions.values()) q.stop.abort();
    for (const child of children) child.kill('SIGTERM');
  }

  const stillGiven = (place) => givenPlaces(o.within(), o.ctx).some((p) => insideOf(p, place));

  /* What came of a question, known: kept for a wait until one is answered, or until the waits have passed. */
  function over(q, outcome, more = {}) {
    if (q.over) return;
    if (waiting === q) waiting = null;
    clearTimeout(q.pressTimer);
    q.stop.abort();
    q.over = { id: q.id, outcome, project: q.project, ...(outcome !== 'unsent' && q.by ? { by: q.by } : {}), ...more };
    o.told(outcome, q);
    if (q.gated) { q.gated = false; o.gate.free(); }
    void o.report();
    for (const done of q.waiters.splice(0)) done();
    const t = setTimeout(() => { timers.delete(t); questions.delete(q.id); }, q.keepMs);
    timers.add(t);
    q.timer = t;
  }

  /* The run that carries the text of `q` to the session `s`: its events read as they come, until it closes, its bound,
   * or a wrong send, which ends it by its pid at once; a reply closes its input and its sends are still counted until it
   * closes, within a grace. → { outcome, reply?, why? }, `why` for the log, never the text. */
  async function carried(q, s, runMs) {
    const c = await claudeHere();
    if (c.refused) return { outcome: 'gone', why: 'Claude Code was not found' };
    const r0 = room(SEND_AS);
    let mark;
    do mark = crypto.randomBytes(S.markBytes).toString('hex'); while (q.text.includes(mark));
    try {
      return await new Promise((resolve) => {
        let child, done = false, rest = '', sends = 0, replied = null, grace = null, timer = null;
        const kill = () => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM'); };
        const finish = (r) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          clearTimeout(grace);
          try { child.stdin.end(); } catch {}
          kill();
          resolve(r);
        };
        const wrong = (why) => finish({ outcome: 'failed', why });
        const noSend = (why) => ({ outcome: 'gone', why });
        try { child = spawn(c.file, [...senderArgs(r0.mcp, S.helperTurns)], { cwd: r0.here, env: o.env, stdio: ['pipe', 'pipe', 'pipe'], shell: false }); } catch { resolve(noSend('the run did not start')); return; }
        children.add(child);
        timer = setTimeout(() => finish(replied ?? (sends === 1 ? { outcome: 'unanswered', why: 'no reply within its time' } : noSend('no send within its time'))), runMs);
        const read = (e) => {
          if (e.send) {
            sends++;
            if (sends > 1) wrong('a second send');
            else if (e.send.tool !== 'SendMessage') wrong('a tool other than SendMessage');
            else if (e.send.to !== s.name) wrong('a send to another recipient');
            else if (e.send.message !== q.text) wrong('a send of other words');
          } else if (e.notice && !replied) finish(sends === 1 ? { outcome: e.notice, why: `Claude Code's notice: ${e.notice}` } : noSend('a notice before any send'));
          else if (e.peer && !replied && sends === 1 && e.peer.pid === q.pid && typeof e.peer.body === 'string') {
            replied = { outcome: 'answered', reply: e.peer.body };
            try { child.stdin.end(); } catch {}
            grace = setTimeout(() => finish(replied), S.stopGraceMs);
          }
        };
        child.stdout.setEncoding('utf8').on('data', (d) => {
          rest += d;
          if (rest.length > S.outputBytes) { wrong('events past their bound size'); return; }
          const lines = rest.split('\n');
          rest = lines.pop();
          for (const line of lines) for (const e of eventsOf(line)) if (!done) read(e);
        });
        child.stderr.resume();
        child.on('error', () => finish(sends === 0 ? noSend('the run did not start') : { outcome: 'failed', why: 'the run failed after its send' }));
        child.on('close', (code) => {
          children.delete(child);
          finish(replied ?? (sends === 1 ? { outcome: 'unanswered', why: `the run ended with ${code} before a reply` } : noSend(`the run ended with ${code} before any send`)));
        });
        child.stdin.on('error', () => {});
        child.stdin.write(senderLine(senderPrompt({ name: s.name, text: q.text, mark })));
      });
    } finally { leave(r0.run); }
  }

  /* After her Send or her standing word: the list again, held while the session is busy where her computer reads it, then
   * the run, then what came of it. */
  async function sent(q, B) {
    try {
      let s = stillThere(await listNow(), q);
      if (s && s.state !== 'idle' && reads() && B.idleWaitMs > 0) {
        q.waiting = { until: now() + B.idleWaitMs, said: false };
        q.keepMs += B.idleWaitMs;
        q.gated = false;
        o.gate.free();
        o.told('waiting', q);
        void o.report();
        for (const done of q.waiters.splice(0)) done();
        for (;;) {
          await pausing(q, S.idleEveryMs);
          if (q.stop.signal.aborted || !o.on() || now() >= q.waiting.until) break;
          if (!o.gate.take()) continue;
          q.gated = true;
          s = stillThere(await listNow(), q);
          if (!s || s.state === 'idle') break;
          q.gated = false;
          o.gate.free();
        }
      }
      if (!s || q.stop.signal.aborted || !o.on()) return over(q, 'gone');
      if (s.state !== 'idle') return over(q, 'busy');
      if (q.by === 'level' && standing().level === 'ask') return over(q, 'unsent');
      o.told('sending', q);
      const r = await carried(q, s, B.runMs);
      if (r.why) o.log(`${r.outcome} · ${r.why}`);
      if (r.outcome === 'failed') { o.shut(); return over(q, 'failed'); }
      if (r.outcome !== 'answered') return over(q, r.outcome);
      const out = leaving(r.reply, B.answerChars);
      if (!q.hold) return over(q, 'answered', out);
      const pick = o.here() && o.release ? await o.release({ agent: o.agent(), name: q.name, project: q.project, answer: out.answer }, now() + B.pressWaitMs, q.stop.signal) : null;
      return pick === 'go' ? over(q, 'answered', out) : over(q, 'sent');
    } catch {
      return over(q, 'gone');
    }
  }

  /* Her Send or Don't send, from her page or her own word here: what comes of the question. */
  function pressed(q, answer, by, hold, B) {
    if (q.over || q.pressed) return;
    q.pressed = true;
    clearTimeout(q.pressTimer);
    q.stop.abort();
    q.stop = new AbortController();
    if (answer !== 'send' || !o.on()) return over(q, 'unsent');
    q.by = by;
    q.hold = hold;
    q.keepMs += hold ? B.pressWaitMs : 0;
    void o.report();
    void sent(q, B);
  }

  return {
    sizes,

    async running() {
      const B = sizes();
      if (!B || !o.on()) return { refused: DOOR_SAYS.off };
      const listed = await listNow();
      if (listed.refused) return listed;
      if (!o.on()) return { refused: DOOR_SAYS.off };
      const fit = listed.sessions.filter((s) => s.name === null || s.name.length <= B.nameChars).sort((a, b) => b.startedAt - a.startedAt);
      const all = reads();
      return {
        listed: fit.slice(0, B.pageEntries).map((s) => ({ key: s.key, name: s.name === null ? null : titleOf(s.name, B.nameChars), project: s.project, state: s.state, ...(all ? { marked: s.marked } : {}) })),
        of: fit.length, shared: listed.shared,
      };
    },

    async ask(a) {
      const B = sizes();
      if (!B || !o.on()) return { refused: DOOR_SAYS.off };
      if (!isObject(a) || typeof a.id !== 'string' || !DOOR_ASK_ID.test(a.id) || questions.has(a.id)) return { refused: SESSIONS_SAYS.notAQuestion };
      const wrong = questionRefused(a.question, B.questionChars);
      if (wrong) return { refused: wrong };
      if (typeof a.session !== 'string' || !RUNNING_KEY.test(a.session)) return { refused: DOOR_SAYS.notListed };
      if (!o.gate.take()) return { refused: DOOR_SAYS.busy };
      let taken = false;
      try {
        const listed = await listNow();
        if (listed.refused) return listed;
        if (!o.on()) return { refused: DOOR_SAYS.off };
        const s = listed.sessions.find((x) => x.key === a.session);
        if (!s) return { refused: DOOR_SAYS.notListed };
        if (s.name === null) return { refused: DOOR_SAYS.noName };
        if ([...questions.values()].some((x) => x.waiting && !x.over && x.binding === s.binding)) return { refused: DOOR_SAYS.waitsThere };
        const word = standing();
        if (!s.marked && word.reach !== 'any') return { refused: DOOR_SAYS.unmarkedOnly };
        const why = word.level === 'ask' ? null : a.warrant === undefined || a.ticket === undefined ? 'no message of hers and no ticket for it were handed'
          : o.standingWord({ id: a.id, to: a.session, words: a.question, warrant: a.warrant, ticket: a.ticket });
        if (why) o.log(`asked, not sent without asking · ${why}`);
        const unasked = word.level !== 'ask' && why === null;
        const text = DOOR_FRAME(o.agent(), plainQuestion(a.question), unasked ? 'level' : 'press');
        const q = { id: a.id, key: s.key, binding: s.binding, pid: s.pid, name: s.name, project: s.project, place: s.place, state: s.state, text, at: new Date(now()).toISOString(),
          until: now() + B.pressWaitMs, keepMs: B.pressWaitMs + B.runMs, over: null, pressed: false, waiters: [], stop: new AbortController(), timer: null, pressTimer: null, by: null, hold: false, waiting: null };
        q.gated = true;
        questions.set(q.id, q);
        taken = true;
        if (unasked) {
          pressed(q, 'send', 'level', false, B);
          return { ok: true, by: 'level' };
        }
        waiting = q;
        q.pressTimer = setTimeout(() => pressed(q, 'no', null, false, B), B.pressWaitMs);
        void o.report();
        if (o.here() && o.press) {
          void o.press({ agent: o.agent(), name: q.name, project: q.project, question: plainQuestion(a.question), text, state: q.state }, q.until, q.stop.signal)
            .then((pick) => { if (pick === 'send' || pick === 'no') pressed(q, pick, 'here', false, B); }, () => {});
        } else o.told('asked', q);
        return { ok: true };
      } finally { if (!taken) o.gate.free(); }
    },

    /* Her press from her Profile page, the kernel's order of a machine-door-press: obeyed only once checkDoor passed and
     * its id was kept as seen. */
    word(order) {
      const B = sizes();
      if (!B) return { refused: DOOR_SAYS.off };
      const asks = new Map(waiting && !waiting.pressed ? [[waiting.id, waiting]] : []);
      const checked = checkDoor(order, { key: o.word.key(), person: o.word.person, machine: o.word.machine, asks, now: now(), marginMs: S.clockMarginMs, on: o.on(), seen: o.word.seen });
      if (checked.why) return { refused: checked.why };
      if (!o.word.keep(order.id, checked.until)) return { refused: SESSIONS_SAYS.notKept };
      pressed(checked.ask, checked.args.answer, 'press', checked.args.answer === 'send' && checked.args.hold && o.here(), B);
      return { ok: true };
    },

    /* The question that waits for her, as her Profile page draws its card (the contract's MachineReport doorAsk), or nothing. */
    reportOf() {
      const q = waiting && !waiting.pressed && !waiting.over ? waiting : null;
      const held = [...questions.values()].find((x) => x.waiting && !x.over);
      return {
        ...(q ? { doorAsk: { id: q.id, key: q.key, binding: q.binding, name: q.name, project: q.project, state: q.state, text: q.text, agent: o.agent(), at: q.at, last: null, here: !!o.here() } } : {}),
        ...(held ? { waiting: { name: held.name, project: held.project, until: new Date(held.waiting.until).toISOString() } } : {}),
      };
    },

    /* What came of a question, to a wait on the joining it was asked on; an answer only while the door is on and the
     * session's folder still allowed, else dropped with the contract's refusal. */
    async wait(id, line) {
      const q = typeof id === 'string' ? questions.get(id) : undefined;
      if (!q) return { refused: DOOR_SAYS.notHeld };
      const sayWaiting = () => !q.over && q.waiting && !q.waiting.said;
      if (!q.over && !sayWaiting()) await new Promise((done) => q.waiters.push(done));
      if (line !== o.line() || questions.get(id) !== q) return UNANSWERED;
      if (sayWaiting()) return { doorWaiting: { id: q.id, project: q.project, by: q.by, until: new Date(q.waiting.until).toISOString() } };
      if (!q.over) return UNANSWERED;
      const refused = q.over.outcome !== 'answered' ? null : !o.on() ? DOOR_SAYS.off : !stillGiven(q.place) ? DOOR_SAYS.notListed : null;
      if (refused) { clearTimeout(q.timer); questions.delete(id); return { refused }; }
      return { doorOver: q.over };
    },

    taken(id) {
      const q = questions.get(id);
      if (q?.over) { clearTimeout(q.timer); questions.delete(id); } else if (q?.waiting) q.waiting.said = true;
    },

    off,

    end() {
      off();
      for (const t of timers) clearTimeout(t);
      for (const q of questions.values()) { clearTimeout(q.pressTimer); for (const done of q.waiters.splice(0)) done(); }
      questions.clear();
      for (const run of runs) fs.rmSync(run, { recursive: true, force: true });
    },
  };
}

export { DOOR_FRAME, doorDigest };
