/* atelier connect · a task of her agent done by a new Claude Code session on this machine, as her: offered only on a
 * sealed joining whose computer handed a task's bounds (the contract's TaskBounds, handed only where her computer's
 * settings offer tasks), and only while she switched tasks on by typing this computer's name at a terminal here
 * (connect-state.js tasks), served by the line (connect-line.js). What Claude Code is asked and prints is
 * connect-task-claude.js alone.
 *
 * A task. Refused at once with the contract's sentences: tasks off, a task that fails taskRefused, another act still held
 * (one at a time with her chats, her commands and the door, from the task's ask to its end), a folder the one gate of every
 * read does not reach (connect-folders.js reach: one she gave now, or one inside it). Else taken: the text fixed as the
 * program's frame around the task (the contract's TASK_FRAME), held with its folder, reported for her Profile page's
 * card, and asked at a terminal where this machine's own word counts. Her press from her page is obeyed only once
 * checkTask passed and its id was kept as seen; with no Start within the wait nothing starts.
 *
 * Her standing word (`standing()`, the contract's TASK_LEVELS, in force only where this machine's own word counts):
 * above Ask me each time, a task resting on a message of hers in her own 1:1 and the kernel's ticket for that one task on
 * it (`standingWord(ask)` null) starts at once as
 * after her Start, by `level`, no card shown; any other is asked of her as before.
 *
 * After her Start, or her standing word: tasks still on and the folder still reached, else nothing starts (`gone`). Then
 * one session of Claude Code, started by `spawn` in the folder where it really is, with the environment the program was
 * started with (hers), the text on its standard input alone, its arguments exactly the adapter's: it does what her
 * settings let it and is saved in her history. It is started through her login shell, so her PATH and her tools are
 * hers (connect-task-claude.js startOf); where her shell is not one known, directly, said in the log. It is ended by its pid, SIGINT then SIGTERM after a grace: at `runMs`
 * (`timedOut`), at her Stop from her page or tasks switched off (`stopped`), or as the line's run ends. Its answer leaves
 * with its secrets hidden, cut to `answerChars` and said cut; nothing it printed but that is kept, and nothing of the task
 * nor the answer is written in the log.
 *
 * What came of a task is kept beside its memory on this machine (`kept`, connect-state.js task-ends.json), sealed, never
 * the task's words, until a wait for it was answered on the joining it was asked on: a run that ends, or is moved to a
 * new copy, with a session running ends it by its pid and keeps it `stopped` (one not started yet, `gone`), so the next
 * run answers the wait its computer asks again.
 */
import { spawn as nodeSpawn } from 'node:child_process';
import os from 'node:os';
import { TASK_ASK_ID, TASK_FRAME, TASK_SAYS, checkTask, taskRefused, hideSecrets, cutToLine } from './machine.js';
import { claudeFinder, claudeFailure, readable } from './connect-chats.js';
import { plainQuestion, UNANSWERED } from './connect-door.js';
import { taskArgs, taskWalled, resultOf, startOf } from './connect-task-claude.js';
import { tasksAt, tasksOffered, tasksSwitchedOn, tasksSwitchedOff, tasksWordAt, tasksWordSet, changeAs, readState, OTHER_PERSON } from './connect-state.js';
import { outsideLine } from './terminal-select.js';
import {
  TASK_CHARS, TASK_ANSWER_CHARS, TASK_PRESS_WAIT_MS, TASK_RUN_MS, TASK_WARRANT_MS, TASK_MAX_TURNS, CHATS_STOP_GRACE_MS, CHATS_OUTPUT_BYTES, CHATS_VERSION_MS,
  CLAUDE_VERSION_FLOOR, MACHINE_CLOCK_MARGIN_MS, SAID_NAME_CHARS,
} from './limits.js';

/* The settings a task holds to, each named in limits.js; its bounds the lower of these and her computer's. */
export const TASKS_SETTINGS = Object.freeze({
  taskChars: TASK_CHARS, answerChars: TASK_ANSWER_CHARS, pressWaitMs: TASK_PRESS_WAIT_MS, runMs: TASK_RUN_MS, warrantMs: TASK_WARRANT_MS, maxTurns: TASK_MAX_TURNS,
  stopGraceMs: CHATS_STOP_GRACE_MS, outputBytes: CHATS_OUTPUT_BYTES, versionMs: CHATS_VERSION_MS, floor: CLAUDE_VERSION_FLOOR, clockMarginMs: MACHINE_CLOCK_MARGIN_MS,
});
/* The bounds her computer hands (the contract's TaskBounds). */
const BOUNDS = Object.freeze(['taskChars', 'answerChars', 'pressWaitMs', 'runMs', 'warrantMs']);

/* What a task says beside the contract's TASK_SAYS, for what only this machine meets, one sentence each. */
export const TASKS_SAYS = Object.freeze({
  notATask: 'that is not a task of this computer',
  notKept: 'this computer could not keep that press as seen, so it did nothing with it',
  failed: 'Claude Code on that computer could not do that task: she can open it there to see why',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();

/**
 * Tasks for one run of the line: `o` = { env, spawn?, ctx, reach(folder) → { form, real } or { refused }, the one gate,
 * on() whether tasks are on, agent() the agent's name, offered() the bounds her computer handed or null, here() whether
 * this machine's own word counts, kept { put(end), get(id), take(id) } where what came of a task is kept past this run,
 * press(card, until, signal) her press where she is ('start', 'no' or null), gate {
 * take(), free() } the one act at a time with her chats, her commands and the door, line() the joining now, told(what, t)
 * said to her and her log, report() her report asked again, log(why) a line of its log naming no folder, word { key(),
 * person, machine, seen(id), keep(id, until) }, standing() her level in force now, standingWord({ id, to, words, warrant,
 * ticket }) null where the message a task rests on and the kernel's ticket for it check and the ticket was kept as seen
 * (machine.js checkStandingWord), or why not, shell?() her login shell as the system records it
 * (os.userInfo's unless given), settings?, now? }. `spawn` starts every run of `claude`,
 * its version asked too, node's own unless given. `sizes()` its bounds or null; `ask(a)` { ok: true }, { ok: true, by:
 * 'level' } or { refused }; `word(order)` { ok: true } or { refused }; `stop(id)` the task waiting or running ended;
 * `reportOf()` the report's task that waits and the task running; `wait(id, line)` TaskOver, { refused } or UNANSWERED;
 * `taken(id)` once a wait's answer went up; `off()` every task ended; `end()` everything ended, a session running sent
 * SIGTERM at once since the program ends with it.
 */
export function tasksDoor(o) {
  const S = { ...TASKS_SETTINGS, ...o.settings }, now = o.now ?? Date.now, spawn = o.spawn ?? nodeSpawn;
  const claudeHere = claudeFinder(o.env, S, o.spawn);
  const shellOf = o.shell ?? (() => { try { return os.userInfo().shell; } catch { return null; } });
  const tasks = new Map(), timers = new Set();
  let current = null;

  function sizes() {
    const theirs = o.offered();
    if (!isObject(theirs)) return null;
    return Object.fromEntries(BOUNDS.map((k) => [k, Number.isInteger(theirs[k]) && theirs[k] > 0 ? Math.min(S[k], theirs[k]) : S[k]]));
  }

  /* What came of a task, known: kept for a wait until one is answered, or until the waits have passed. */
  function over(t, outcome, more = {}) {
    if (t.over) return;
    if (current === t) current = null;
    clearTimeout(t.pressTimer);
    t.stop.abort();
    t.over = { id: t.id, outcome, project: t.folder, ...(outcome !== 'unsent' && t.by ? { by: t.by } : {}), ...more };
    try { o.kept?.put(t.over); } catch (e) { o.log(`its end not kept on this machine: ${e.message}`); }
    o.told(outcome, t);
    o.gate.free();
    void o.report();
    for (const done of t.waiters.splice(0)) done();
    const keep = setTimeout(() => { timers.delete(keep); tasks.delete(t.id); }, S.pressWaitMs + S.runMs);
    timers.add(keep);
    t.timer = keep;
  }

  /* The one session for `t`, started in its folder: → { outcome, session?, answer?, hidden?, cut?, why? } once it ends. */
  function session(t, real, B) {
    return new Promise((resolve) => {
      const args = taskArgs(S.maxTurns);
      if (!taskWalled(args, S.maxTurns) || args.includes(t.text)) { resolve({ outcome: 'gone' }); return; }
      let child, out = '', bytes = 0, ended = null, grace = null;
      const start = startOf({ shell: shellOf(), claude: t.claude, args });
      if (start.through === 'direct') o.log('started directly: her login shell is not one this program knows, so her own PATH may not be read');
      try { child = spawn(start.file, [...start.args], { cwd: real, env: o.env, stdio: ['pipe', 'pipe', 'pipe'], shell: false }); } catch { resolve({ outcome: 'gone' }); return; }
      t.child = child;
      t.started = now();
      void o.report();
      const end = (why) => {
        if (ended || child.exitCode !== null || child.signalCode !== null) return;
        ended = why;
        child.kill('SIGINT');
        grace = setTimeout(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM'); }, S.stopGraceMs);
      };
      t.end = end;
      const timer = setTimeout(() => end('timedOut'), B.runMs);
      t.stop.signal.addEventListener('abort', () => end('stopped'), { once: true });
      child.stdout.setEncoding('utf8').on('data', (d) => { bytes += d.length; if (bytes > S.outputBytes) end('failed'); else out += d; });
      child.stderr.resume();
      child.on('error', () => {});
      child.on('close', () => {
        clearTimeout(timer);
        clearTimeout(grace);
        t.child = null;
        const r = resultOf(out);
        if (ended) return resolve({ outcome: ended, ...(r.session ? { session: r.session } : {}) });
        if (r.answer !== undefined) {
          const { text, hidden } = hideSecrets(r.answer), whole = readable(text), cut = whole.length > B.answerChars;
          return resolve({ outcome: 'answered', ...(r.session ? { session: r.session } : {}), answer: cut ? `${whole.slice(0, B.answerChars - 1)}…` : whole, hidden, cut });
        }
        if (r.none) return resolve({ outcome: 'unanswered', ...(r.session ? { session: r.session } : {}) });
        resolve({ outcome: 'failed', ...(r.session ? { session: r.session } : {}), why: cutToLine(claudeFailure(hideSecrets(r.failed).text) ?? TASKS_SAYS.failed) });
      });
      child.stdin.on('error', () => {});
      child.stdin.end(t.text);
    });
  }

  /* After her Start or her standing word: tasks still on, the folder still reached, Claude Code found, then the session. */
  async function started(t, B) {
    try {
      const at = o.reach(t.folder);
      if (at.refused || at.form !== t.folder || t.stop.signal.aborted || !o.on()) return over(t, 'gone');
      const c = await claudeHere();
      if (c.refused || t.stop.signal.aborted || !o.on()) { if (c.refused) o.log(`gone · ${c.refused}`); return over(t, 'gone'); }
      t.claude = c.file;
      o.told('starting', t);
      const r = await session(t, at.real, B);
      return over(t, r.outcome, Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'outcome')));
    } catch {
      return over(t, 'gone');
    }
  }

  /* Her Start or Don't start, from her page or her own word here, or her standing word: what comes of the task. */
  function pressed(t, answer, by, B) {
    if (t.over || t.pressed) return;
    t.pressed = true;
    clearTimeout(t.pressTimer);
    t.stop.abort();
    t.stop = new AbortController();
    if (answer !== 'start' || !o.on()) return over(t, 'unsent');
    t.by = by;
    void o.report();
    void started(t, B);
  }

  /* Every task waiting dropped and every session running ended: tasks switched off, or the line's run ends. */
  function off() {
    for (const t of tasks.values()) if (!t.over) { if (t.pressed) t.stop.abort(); else over(t, 'unsent'); }
  }

  return {
    sizes,

    async ask(a) {
      const B = sizes();
      if (!B || !o.on()) return { refused: TASK_SAYS.off };
      if (!isObject(a) || typeof a.id !== 'string' || !TASK_ASK_ID.test(a.id) || tasks.has(a.id)) return { refused: TASKS_SAYS.notATask };
      const wrong = taskRefused(a.task, B.taskChars);
      if (wrong) return { refused: wrong };
      if (!o.gate.take()) return { refused: TASK_SAYS.busy };
      let taken = false;
      try {
        const at = o.reach(a.folder);
        if (at.refused) return { refused: at.refused };
        const level = o.standing();
        const why = level === 'ask' ? null : a.warrant === undefined || a.ticket === undefined ? 'no message of hers and no ticket for it were handed'
          : o.standingWord({ id: a.id, to: a.folder, words: a.task, warrant: a.warrant, ticket: a.ticket });
        if (why) o.log(`asked, not started without asking · ${why}`);
        const unasked = level !== 'ask' && why === null;
        const task = plainQuestion(a.task);
        const t = { id: a.id, folder: at.form, task, text: TASK_FRAME(o.agent(), task, unasked ? 'level' : 'press'), at: iso(now()), until: now() + B.pressWaitMs,
          over: null, pressed: false, by: null, waiters: [], stop: new AbortController(), timer: null, pressTimer: null, child: null, started: null };
        tasks.set(t.id, t);
        current = t;
        taken = true;
        if (unasked) { pressed(t, 'start', 'level', B); return { ok: true, by: 'level' }; }
        t.pressTimer = setTimeout(() => pressed(t, 'no', null, B), B.pressWaitMs);
        void o.report();
        if (o.here() && o.press) {
          void o.press({ agent: o.agent(), folder: t.folder, task, text: t.text, here: true }, t.until, t.stop.signal)
            .then((pick) => { if (pick === 'start' || pick === 'no') pressed(t, pick, 'here', B); }, () => {});
        } else o.told('asked', t);
        return { ok: true };
      } finally { if (!taken) o.gate.free(); }
    },

    /* Her press from her Profile page, the kernel's order of a machine-task-press: obeyed only once checkTask passed and
     * its id was kept as seen. */
    word(order) {
      const B = sizes();
      if (!B) return { refused: TASK_SAYS.off };
      const asks = new Map(current && !current.pressed && !current.over ? [[current.id, current]] : []);
      const checked = checkTask(order, { key: o.word.key(), person: o.word.person, machine: o.word.machine, asks, now: now(), marginMs: S.clockMarginMs, on: o.on(), seen: o.word.seen });
      if (checked.why) return { refused: checked.why };
      if (!o.word.keep(order.id, checked.until)) return { refused: TASKS_SAYS.notKept };
      pressed(checked.ask, checked.args.answer, 'press', B);
      return { ok: true };
    },

    /* Her Stop of the task `id`, from her page or here: one waiting is not started, one running is ended by its pid. */
    stop(id) {
      const t = typeof id === 'string' ? tasks.get(id) : undefined;
      if (!t || t.over) return false;
      if (t.pressed) t.stop.abort(); else over(t, 'unsent');
      return true;
    },

    /* The task that waits for her, as her Profile page draws its card (the contract's MachineReport taskAsk), and the task
     * running, as its quiet line. */
    reportOf() {
      const t = current && !current.over ? current : null;
      return {
        ...(t && !t.pressed ? { taskAsk: { id: t.id, folder: t.folder, text: t.text, agent: o.agent(), at: t.at, here: !!o.here() } } : {}),
        ...(t && t.pressed && t.started !== null ? { running: { id: t.id, project: t.folder, at: iso(t.started), by: t.by } } : {}),
      };
    },

    /* What came of a task, to a wait on the joining it was asked on. */
    async wait(id, line) {
      const t = typeof id === 'string' ? tasks.get(id) : undefined;
      if (!t) {
        const k = typeof id === 'string' ? o.kept?.get(id) : undefined;
        if (!k) return { refused: TASK_SAYS.notHeld };
        return line === o.line() ? { taskOver: k } : UNANSWERED;
      }
      if (!t.over) await new Promise((done) => t.waiters.push(done));
      if (line !== o.line() || tasks.get(id) !== t || !t.over) return UNANSWERED;
      return { taskOver: t.over };
    },

    taken(id) {
      const t = tasks.get(id);
      if (t?.over) { clearTimeout(t.timer); tasks.delete(id); }
      try { o.kept?.take(id); } catch (e) { o.log(`its end not removed on this machine: ${e.message}`); }
    },

    off,

    end() {
      for (const t of tasks.values()) if (!t.over && t.pressed) over(t, t.child ? 'stopped' : 'gone');
      off();
      for (const t of tasks.values()) t.child?.kill('SIGTERM');
      for (const t of timers) clearTimeout(t);
      for (const t of tasks.values()) { clearTimeout(t.pressTimer); for (const done of t.waiters.splice(0)) done(); }
    },
  };
}

/**
 * Her tasks as the setup at a terminal here changes them (connect-terminal.js, the tasks' row), for `person` at `host`,
 * only where her computer offered them at its last joining: `name` this computer's name, which she types to switch them
 * on; `agent` the agent's name then; `here()` whether that joining took this machine's own word, without which her level
 * stays at Ask me each time (`level()` the one in force, `kept()` the one she set, kept for when it counts); `token()`
 * the run that holds the line now, whose end ends what she sets until atelier connect ends. Switched on only through `switchOn`, which only that row calls once she typed the name; `did(what)` a
 * line of the log. `running()` the task the run holding the line runs now, as that run keeps it ({ id, since }), or null;
 * `stopRunning(id)` asks that run to end it, by its id alone, as her page's Stop does, tasks left on: → whether it was
 * still the one running. → null where her computer did not offer them.
 */
export function tasksGiving({ host, person, name, token, now = Date.now, did }) {
  const offer = tasksOffered(host, person);
  if (!offer) return null;
  const at = () => iso(now());
  return {
    name,
    agent: outsideLine(offer.agent, SAID_NAME_CHARS) || '?',
    here: () => offer.here,
    on: () => tasksAt(host, person).on,
    level() { const w = tasksWordAt(host, person); return !offer.here || (w.level === 'connect' && w.lasts !== token()) ? 'ask' : w.level; },
    kept() { const w = tasksWordAt(host, person); return w.level === 'connect' && w.lasts !== token() ? 'ask' : w.level; },
    switchOn() {
      if (changeAs(host, person, { gives: true }, (e) => tasksSwitchedOn(e, at())) === OTHER_PERSON) return false;
      did('tasks-on');
      return true;
    },
    setLevel(level) {
      if (changeAs(host, person, { gives: true }, (e) => tasksWordSet(e, person, level, token(), at())) !== true) return false;
      did(`tasks-${level}`);
      return true;
    },
    off() { if (changeAs(host, person, { gives: false }, (e) => tasksSwitchedOff(e, person, at()))) did('tasks-off'); },
    running() {
      const t = readState()[host]?.running?.task;
      return t && typeof t.id === 'string' && typeof t.since === 'string' ? { id: t.id, since: t.since } : null;
    },
    stopRunning(id) {
      if (!changeAs(host, person, { gives: false }, (e) => { if (e.running?.task?.id !== id) return false; e.running.taskStop = id; return true; })) return false;
      did('task-stop-asked');
      return true;
    },
  };
}
