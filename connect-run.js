/* atelier connect · a command the agent of her own 1:1 asks to run on this Mac, served by the sealed line
 * (connect-line.js) only while she switched commands on by typing this computer's name at a terminal here
 * (connect-terminal.js; connect-state.js keeps it sealed, so an edit of its file never turns it on), and only at the
 * level `unwalled`, where a command runs as her (connect-runner.js): that level is in force wherever this machine's own
 * word counts on the joining now and her computer said it knows it (RunBounds `unwalled`), and held as the start
 * anywhere else. At any other level nothing runs: the hello says `run` alone, the report says her level, every ask and
 * every press that would run one is refused in the sentence her agent is told (RUN_SAYS.notGiven), and only what
 * closes (Turn off, a lower level, a kind taken back, Don't run, a stop) is obeyed.
 *
 * An ask (MachineRun) is classed first (runClass, with the folders she gave now): refused, with the contract's sentence;
 * else run at once where the contract's runGiven lets it at her level, unasked but one of UNWALLED_ASKS, every command
 * where her whole computer is given, in the working folder she gave resolved through the one gate of every read, or any
 * folder of this computer where her whole computer is given; each is logged and reported as one her level let run. One
 * act at a time, but where her whole computer is given and her computer said how many run at once (RunBounds `atOnce`):
 * there, where nothing is asked of her, up to the lower of that and RUN_AT_ONCE run beside each other, those of the
 * session road (connect-session.js, onSession) counted with them, and one more is refused as busy. A command asked of her
 * is held alone, nothing beside it while it waits or runs, and asked at the terminal where one is attached and on her
 * Profile page (the report's runAsk), over after its wait. Her press (MachineRunWord) is obeyed only once checkRun passed;
 * Don't run, a lower level, a kind taken back and Turn off are obeyed as they come, since they only close. Her answer at the terminal goes up as this
 * machine's own word (RunHere). A kind is kept sealed, and only one her report can say within its bounds (keptKinds):
 * the press or answer that would keep another is refused before anything runs. Each command is one line of the log
 * (runLine): when, its folder, its words, who let it run, its exit, how it ended and how long it ran; never what it
 * printed. The run itself is connect-runner.js.
 *
 * A command of the session road goes on once the connection it was asked on is gone, where that joining's computer said how
 * long (RunBounds `heldMs`, the hello's `run-held`): it is held here, by its ask's id and by the computer and the key the
 * joining that asked it was vouched for with, at most the lower of that and RUN_HELD_MS past the last this machine knew the
 * line up, by the clock and by the time that passed, whichever ends first. The next joining takes it in one step, as its
 * first frame is answered (adopted): only of that same computer and key, only an id that frame lists as still wanted, only
 * where her whole computer is given then; every other one is ended there. What a command came to is kept as long, in this
 * memory alone, until her computer asked for it (onHeld) and said it is over. Whatever closes a command here ends each one
 * held and drops what is kept: commands off, a lower level, her whole computer taken back, a stop or an end her computer
 * says of that id, the run's own end: of one ended so only that it was stopped is kept, nothing it printed. And a program killed hard leaves none, each ended by its place (connect-session.js).
 * Nothing is held of a command asked by the run frame, of an ask that waits for her, nor while a program's prompt is in hand.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  RUN_ASK_ID, RUN_SAYS, RUN_ASKS_SAID, PAGE_RUN_LEVELS, RUN_LEVELS, RUN_LEVEL_START, RUN_LEVEL_SAID, RUN_KINDS_MOST, RUN_KIND_CHARS, WORD_SAYS, runClass, runGiven,
  runDigest, runKindDigest, runRefusedSaid, checkRun, argsOf, folderPath, isRunKind, RUN_AS_HER,
} from './machine.js';
import { runCommand, RUNNER_SAYS, RUNNER_SETTINGS, NEVER_STARTED } from './connect-runner.js';
import { appCommandFolder } from './connect-command.js';
import { reach, onDisk, diskPath, FOLDER_SAYS } from './connect-folders.js';
import { runAt, runOf, runChanged, runSwitchedOn, runSwitchedOff, promptsSwitched, promptsPressed, runLine, logLine, changeAs, readState, OTHER_PERSON } from './connect-state.js';
import { outsideLine } from './terminal-select.js';
import { RUN_ASK_WAIT_MS, RUN_AT_ONCE, RUN_HELD_KEPT, RUN_HELD_MS, RUN_OVER_KEPT, RUN_KILL_WAIT_MS, RUN_COMMAND_CHARS, RUN_EVERYTHING_MS, MACHINE_CLOCK_MARGIN_MS, SAID_WHY_CHARS, SAID_NAME_CHARS, SAID_PATH_CHARS } from './limits.js';

/* A command's working folder where her whole computer is given: any folder of this computer, read where it really is →
 * { cwd }, or { refused } where there is none. */
export function wholeFolder(folder, ctx) {
  const form = folderPath(folder), at = form === null ? null : onDisk(diskPath(form, ctx.home), ctx.system).real;
  let is = false;
  try { is = !!at && fs.statSync(at).isDirectory(); } catch {}
  return is ? { cwd: at } : { refused: FOLDER_SAYS.notThere(form ?? String(folder)) };
}

/* What atelier connect run off says. */
export const RUN_OFF_SAYS = Object.freeze({
  off: 'Commands on this computer are off: a command running was ended and a request waiting dropped. You switch them on again at a terminal with atelier connect.',
  notOn: 'Commands on this computer were not on.',
});

/* The settings the commands hold to, each named in limits.js; the bounds the lower of these and her computer's. */
export const RUN_SETTINGS = Object.freeze({
  ...RUNNER_SETTINGS, askWaitMs: RUN_ASK_WAIT_MS, commandChars: RUN_COMMAND_CHARS, whyChars: SAID_WHY_CHARS, everythingMs: RUN_EVERYTHING_MS,
  atOnce: RUN_AT_ONCE, heldMs: RUN_HELD_MS, heldKept: RUN_HELD_KEPT, killWaitMs: RUN_KILL_WAIT_MS, clockMarginMs: MACHINE_CLOCK_MARGIN_MS,
});
/* The bounds her computer hands in its first frame (the contract's RunBounds). */
const BOUNDS = Object.freeze(['askWaitMs', 'runMs', 'outputChars', 'commandChars', 'whyChars', 'everythingMs', 'atOnce', 'heldMs']);
/* The systems whose shell and lists this program knows. */
export const RUN_SYSTEMS = Object.freeze(['darwin']);

/* What the machine says of commands beside the contract's sentences, one sentence each. */
export const COMMAND_SAYS = Object.freeze({
  notAnAsk: 'that is not a request to run a command of this computer',
  noWhy: 'a request to run a command says why in one line',
  failed: 'the command could not be started on this computer',
  asked: (agent, command) => `${agent} asks to run: ${command}. Your answer waits on your Profile page, under Connected computers.`,
  ran: (agent, command, by) => `${agent} ran ${command} on this computer, ${by === 'level' ? 'by your level' : by === 'here' ? 'by your answer here' : 'by your press on your Profile page'}.`,
  declined: (command) => `You did not run ${command}.`,
  unanswered: (command) => `No answer came, so ${command} did not run.`,
  off: 'Commands on this computer are off: nothing runs, and a request waiting was dropped. You switch them on again at a terminal here, with atelier connect.',
  lowered: (level) => `Your Profile page lowered how much runs without asking on this computer: ${RUN_LEVEL_SAID[level]}.`,
  resultUnsent: (command) => `What ${command} printed was not sent: the connection it was asked on ended. How it ended is in this computer's log, under atelier connect status.`,
  notKept: 'this computer could not keep that it obeyed this press, so the command did not run: press again once it can',
  kindNotKept: `this computer keeps at most ${RUN_KINDS_MOST} kinds allowed always, each at most ${RUN_KIND_CHARS} characters, so this one was not kept and nothing ran: remove one, or run it once`,
  kindTakenBack: (kind) => `Your Profile page took back ${kind}: a command of that kind is asked again.`,
});

/* What the log says of the commands held here past their connection. */
export const HELD_SAYS = Object.freeze({
  held: (n, ms) => `held: the line ended, ${n} of the agent's commands go on here or wait to be asked for, for at most ${ms} ms`,
  over: (n) => `held: her computer did not come back in time, ${n} of the agent's commands ended here and what they printed dropped`,
  adopted: (n, ended) => `held: her computer is back and still wants ${n} of the agent's commands, ${ended} it does not want ended or dropped`,
});
/* The answer to an ask after a command this machine holds nothing of. */
const NOT_HELD = Object.freeze({ notHeld: true });
/* What is said and kept of a command closed here: that it was stopped, and whether it may still run, nothing it printed; null where it came to its own end. */
const stoppedAlone = ({ ran }) => (ran?.ended === 'stopped' ? { ran: { ...ran, output: ran.output.startsWith(RUNNER_SAYS.mayStillRun) ? `${RUNNER_SAYS.mayStillRun}\n` : '', hidden: 0, cut: false } } : null);
const sameEnd = (a, b) => !!a && !!b && a.computer === b.computer && a.key === b.key;

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();
const lower = (own, theirs) => Math.min(own, Number.isInteger(theirs) && theirs > 0 ? theirs : own);
const rank = (level) => RUN_LEVELS.indexOf(level);

/* The kinds she allowed always, of her commands as kept (`r`), that this machine honours and reports: each one her report
 * can say, at most RUN_KINDS_MOST. */
export const keptKinds = (r) => r.kinds.filter(isRunKind).slice(0, RUN_KINDS_MOST);
/* Whether `kind` may be kept beside the kinds in force (`kinds`): one her report can say, kept already or with room for it. */
const keepable = (kinds, kind) => isRunKind(kind) && (kinds.includes(kind) || kinds.length < RUN_KINDS_MOST);
/* Her level set to `level` with no end: at the start every kind she allowed always is forgotten, so none comes back by
 * itself; above it they stay (at Run without asking kept, not in use, and in use again at the kinds she chose). */
const levelSet = (level) => ({ level, until: null, lasts: null, ...(level === RUN_LEVEL_START ? { kinds: [] } : {}) });
/* The kind of digest `digest` taken back from her commands at `host` for `person` at `at`, sealed again, her level as it
 * was: it only closes, and adds nothing. → the kind taken back, or null where none kept has that digest. */
export const kindTakenBack = (host, person, digest, at) => changeAs(host, person, { gives: false }, (e) => {
  const r = runOf(e, person), gone = r.kinds.find((k) => runKindDigest(k) === digest);
  return gone !== undefined && runChanged(e, person, { kinds: r.kinds.filter((k) => k !== gone) }, at) ? gone : null;
});

/**
 * The commands of one run of the line: `o` = { host, person, machine, ctx: { system, home }, token (this run's), here()
 * (her computer takes this machine's own word on the joining now), allowed() (the folders given now, each in its one
 * form), own
 * (atelier's own folders, whole paths), spawn?, killGroup?, settings?, now, agent(), env and shell() (her environment and
 * recorded shell, for a command run as her), notice(text), report(), queue(id) and unqueue(id) (the terminal's asks),
 * sendHere(run) (her answer here up the line as the machine's own word, on the joining it was asked on alone), joining()
 * (the joining now, so a result made after it ended is said here and kept in the log alone), changed() (told the moment
 * her commands closed here, so what holds to them, the session road and the hello, looks again at once), joinedTo() (the
 * computer and the key the joining now was vouched for with, { computer, key }), prompting() (a program's prompt is in hand),
 * clock (what tells that this machine slept) }. → { can, on, reportOf, busy, holding, bounds, onRun, onSession, onHeld,
 * adopted, onWord, onStop, onOver, askOf, answeredHere, apart, heldLook, close, watch, end }.
 */
export function commandsDoor(o) {
  let S = { ...RUN_SETTINGS, ...o.settings };
  const { host, person, machine, ctx } = o, now = o.now ?? Date.now, clock = o.clock ?? now;
  const home = folderPath(ctx.home) ?? undefined, own = o.own.map((p) => folderPath(p)).filter(Boolean);
  /* The acts by their ask's id: { ask } one held for her answer, or { running, beside } a command running, `beside`
   * whether others may run with it; of the session road beside them `road`, `who` the computer that asked it, `closed`, told
   * to end for good, and `waits`, who waits for what it comes to. */
  const acts = new Map();
  /* The ask held for her answer now, or null; a second is never taken beside it (placeFor). */
  const askHeld = () => { for (const a of acts.values()) if (a.ask) return a.ask; return null; };
  /* The act `act` of that id over, its place free. */
  const left = (id, act) => { if (acts.get(id) === act) acts.delete(id); };
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const never = (t) => { clearTimeout(t); timers.delete(t); };
  /* What came of the commands of the session road, by their ask's id: { said, who, timer }, each for heldMs at most. */
  const kept = new Map();
  let over = false;
  const forget = (id) => { const k = kept.get(id); if (k) { never(k.timer); kept.delete(id); } };
  function keep(id, said, who) {
    forget(id);
    if (over || said === null) return;
    while (kept.size >= S.heldKept) forget(kept.keys().next().value);
    kept.set(id, { said, who, timer: later(S.heldMs, () => forget(id)) });
  }
  /* The asks her computer was told nothing is held of, or said are over, each with its timer: none is given a place any more, as one whose connection was gone before it started here. */
  const overs = new Map();
  function neverNow(id) {
    if (over || overs.has(id)) return;
    if (overs.size >= RUN_OVER_KEPT) { const [oldest, t] = overs.entries().next().value; never(t); overs.delete(oldest); }
    overs.set(id, later(S.heldMs, () => overs.delete(id)));
  }
  /* While no joining took what the last one left here: { until, timer }, until when by the clock it may stay, and the timer that ends it whatever the clock says. */
  let away = null;
  const awayOver = () => { if (away) never(away.timer); away = null; };
  const state = () => runAt(host, person);
  /* Whether her computer said on the joining now that it knows the level `unwalled` (RunBounds `unwalled`). */
  let saidUnwalled = false, saidWhole = false, saidMany = false, saidHeld = false;
  /* Whether the level `unwalled` may be in force on the joining now: her computer takes this machine's own word there and knows the level. */
  const unwalledOffered = () => saidUnwalled && o.here() === true;
  /* Whether a command runs here now, as her, and this machine's own word counts for a run: at the level `unwalled` in force. */
  const runsNow = () => levelNow() === 'unwalled';
  /* Whether her whole computer is given now: she set it in the Atelier app, `unwalled` is in force and her computer knows it. */
  const wholeNow = () => saidWhole && levelNow() === 'unwalled' && state().whole === true;
  /* Whether commands run here at once now: her whole computer given, so nothing is asked of her, and her computer said how many. */
  const manyNow = () => saidMany && wholeNow();
  /* Whether her whole computer is given as she keeps it here, whatever stands of a line: short of it no command of the session road goes on. */
  const wholeKept = () => { const r = state(); return r.on && r.level === 'unwalled' && r.whole === true; };
  /* Whether the act `id` may start now: nothing else is here, or commands run at once, each here let beside others, and fewer than the bound. */
  const placeFor = (id) => acts.size === 0 || (manyNow() && !acts.has(id) && acts.size < S.atOnce && [...acts.values()].every((a) => a.beside === true));
  /* The bounds a command runs within on the joining now, the lower of this machine's and her computer's; how many run at
   * once, and the wait for one that was killed, only where her computer said the first, and how long one outlives its connection
   * only where it said that. */
  const boundsNow = () => ({ runMs: S.runMs, outputChars: S.outputChars, outputBytes: S.outputBytes, secretBytes: S.secretBytes, stopGraceMs: S.stopGraceMs, commandChars: S.commandChars, whyChars: S.whyChars,
    ...(saidMany ? { atOnce: S.atOnce, killWaitMs: S.killWaitMs, ...(saidHeld ? { heldMs: S.heldMs } : {}) } : {}) });
  /* Whether a classed command runs here now (runGiven): `pressed` on her press for that very command. */
  const givenOf = (c, pressed) => runGiven(c, { pressed, level: levelNow(), whole: wholeNow() });
  /* Her level in force: `unwalled` where it is kept and offered on the joining now; else the start, at which nothing runs. */
  const levelNow = () => {
    const r = state();
    return r.on && r.level === 'unwalled' && unwalledOffered() ? 'unwalled' : RUN_LEVEL_START;
  };
  /* Her level as she set it here, for her report alone: `unwalled` where it is kept, sealed and on, whatever her
   * computer has said so far; else the start. What runs and what the hello says follow levelNow. */
  const levelKept = () => {
    const r = state();
    return r.on && r.level === 'unwalled' ? 'unwalled' : RUN_LEVEL_START;
  };
  /* The kinds she allowed always in force or kept now: none where her level in force is the start. */
  const kindsNow = () => (levelNow() === RUN_LEVEL_START ? [] : keptKinds(state()));
  const atOf = (folder) => ({ system: ctx.system, home, given: o.allowed(), folder, own, most: S.commandChars, ...(wholeNow() ? { whole: true } : {}) });
  const classOf = (command, folder) => runClass(command, atOf(folder));
  const record = (line) => runLine(host, line, iso(now()));
  const agent = () => outsideLine(o.agent(), SAID_NAME_CHARS) || '?';

  /* The working folder of a command, resolved through the one gate of every read (connect-folders.js reach), any folder
   * of this computer where her whole computer is given, or null for the throwaway folder's own empty one: → { cwd } or
   * { refused }. */
  function reached(folder) {
    if (folder === null) return { cwd: null };
    if (wholeNow()) return wholeFolder(folder, ctx);
    const r = reach(folder, o.allowed(), ctx);
    return r.refused ? { refused: r.refused } : { cwd: r.real };
  }

  /* A command run now as her, its act `mine`, where runGiven let it (`given`): → RunRan (stopped, nothing started, where a
   * stop or Turn off came first), or a refusal where it was not given or could not start; its line of the log either way. */
  async function go({ id, command, folder }, mine, by, given) {
    const askedOn = o.joining?.() ?? null;
    if (!state().on) { left(id, mine); record({ did: 'run-refused', folder, command, why: RUN_SAYS.off }); return { refused: RUN_SAYS.off }; }
    if (given !== true) { left(id, mine); record({ did: 'run-refused', folder, command, why: RUN_SAYS.notGiven }); return NOT_GIVEN; }
    const p = reached(folder);
    if (acts.get(id) !== mine || mine.running.stopped || !state().on) {
      left(id, mine);
      record({ did: 'run-stopped', folder, command, by, exit: null, ended: 'stopped', ms: 0 });
      void o.report();
      return { ran: { ...NEVER_STARTED, by } };
    }
    if (p.refused) { left(id, mine); record({ did: 'run-refused', folder, command, why: p.refused }); return { refused: p.refused }; }
    const run = runCommand({ command, cwd: p.cwd, env: o.env, shell: o.shell, first: appCommandFolder({ home: ctx.home }), spawn: o.spawn, killGroup: o.killGroup, settings: boundsNow(), now });
    mine.running.stop = run.stop;
    const r = await run.done.catch((e) => ({ failed: e.message }));
    left(id, mine);
    if (r.failed) { record({ did: 'run-refused', folder, command, why: COMMAND_SAYS.failed }); void o.report(); return { refused: COMMAND_SAYS.failed }; }
    record({ did: r.ended === 'stopped' ? 'run-stopped' : 'ran', folder, command, by, exit: r.exit, ended: r.ended, ms: r.ms });
    o.notice(COMMAND_SAYS.ran(agent(), command, by));
    if ((o.joining?.() ?? null) !== askedOn) o.notice(COMMAND_SAYS.resultUnsent(outsideLine(command, S.commandChars)));
    void o.report();
    return { ran: { ...r, by } };
  }

  /* The act of a command about to start, `beside` whether others may run with it, its folders' look awaited: a stop then
   * keeps it from starting. */
  const waiting = (id, beside = false) => { const running = { stopped: false, stop: () => { running.stopped = true; } }, act = { running, beside }; acts.set(id, act); return act; };

  /* The ask held dropped: `did` its line of the log where it has one. */
  function drop(did) {
    const ask = askHeld();
    if (!ask) return null;
    acts.delete(ask.id);
    clearTimeout(ask.timer);
    timers.delete(ask.timer);
    o.unqueue(ask.id);
    if (did) record({ did, folder: ask.folder, command: ask.command });
    void o.report();
    return ask;
  }

  /* Below the level `unwalled`, with commands on, anything that would run a command is refused; with them off, it is
   * refused as off. */
  const NOT_GIVEN = Object.freeze({ refused: RUN_SAYS.notGiven });

  async function onRun(r) {
    if (!runsNow() && state().on) return NOT_GIVEN;
    if (!isObject(r) || typeof r.id !== 'string' || !RUN_ASK_ID.test(r.id) || typeof r.command !== 'string' || !(r.folder === null || typeof r.folder === 'string'))
      return { refused: COMMAND_SAYS.notAnAsk };
    const folder = r.folder === null ? null : folderPath(r.folder) ?? r.folder;
    if (!state().on) { record({ did: 'run-refused', folder: null, command: r.command, why: RUN_SAYS.off }); return { refused: RUN_SAYS.off }; }
    if (!placeFor(r.id)) return { refused: RUN_SAYS.busy };
    const why = outsideLine(r.why, S.whyChars);
    if (!why) return { refused: COMMAND_SAYS.noWhy };
    const c = classOf(r.command, r.folder);
    if (c.refused) { record({ did: 'run-refused', folder: null, command: r.command, why: runRefusedSaid(c) }); return { refused: runRefusedSaid(c), why: c.refused }; }
    const mine = waiting(r.id, manyNow());
    const p = reached(folder);
    if (acts.get(r.id) !== mine || mine.running.stopped || !state().on) {
      left(r.id, mine);
      const said = state().on ? RUN_SAYS.stopped : RUN_SAYS.off;
      record({ did: 'run-refused', folder, command: r.command, why: said });
      return { refused: said };
    }
    if (p.refused) { left(r.id, mine); record({ did: 'run-refused', folder, command: r.command, why: p.refused }); return { refused: p.refused }; }
    if (givenOf(c, false)) return go({ id: r.id, command: r.command, folder }, mine, 'level', true);
    left(r.id, mine);
    const ask = { id: r.id, command: r.command, folder, why, agent: agent(), at: iso(now()), kind: c.kind ?? null, asks: c.asks ?? null };
    ask.timer = later(S.askWaitMs, () => { if (askHeld()?.id === ask.id) { drop('run-unanswered'); o.notice(COMMAND_SAYS.unanswered(ask.command)); } });
    acts.set(r.id, { ask });
    record({ did: 'run-asked', folder, command: r.command });
    o.queue(r.id);
    void o.report();
    return { asked: { id: r.id, kind: ask.kind, asks: ask.asks } };
  }

  /**
   * A command of the session road (connect-session.js), run by the program its sshd started, takes its place among those
   * that run here on a joining where commands run at once, `stop()` ending it: → { answered(said) } what it came to, null
   * where it said nothing, and { over() } its place given back, or { refused } as the run frame's ask is.
   */
  function onSession(id, stop) {
    if (!state().on) return { refused: RUN_SAYS.off };
    if (!manyNow()) return NOT_GIVEN;
    if (typeof id !== 'string' || !RUN_ASK_ID.test(id)) return { refused: COMMAND_SAYS.notAnAsk };
    if (overs.has(id)) return { refused: RUN_SAYS.stopped };
    if (!placeFor(id)) return { refused: RUN_SAYS.busy };
    const mine = { running: { stop }, beside: true, road: true, who: o.joinedTo?.() ?? null, closed: false, waits: new Set() };
    const tell = (said) => { for (const w of mine.waits) w(said); mine.waits.clear(); };
    acts.set(id, mine);
    return {
      answered(said) {
        if (said === null) return;
        const out = mine.closed ? stoppedAlone(said) : said;
        keep(id, out, mine.who);
        tell(out ?? NOT_HELD);
      },
      over() { left(id, mine); tell(NOT_HELD); },
    };
  }

  /* Her computer's ask after a command of the session road whose connection is gone: what it came to, once it ended. */
  function onHeld(id) {
    const k = kept.get(id), act = acts.get(id), who = o.joinedTo?.() ?? null;
    if (k && sameEnd(k.who, who)) return k.said;
    if (act?.road && sameEnd(act.who, who)) return new Promise((said) => act.waits.add(said));
    if (RUN_ASK_ID.test(id)) neverNow(id);
    return NOT_HELD;
  }

  /* The commands of the session road that run here or left something kept, by their ask's id. */
  const onRoad = () => new Map([...[...acts].filter(([, a]) => a.road && !a.closed), ...kept]);
  /* Each of them `which` names, every one unless it is said, ended for good and what is kept of it dropped: → how many. */
  function closeRoad(which = () => true) {
    const ended = [...onRoad()].filter(([id, x]) => which(id, x));
    for (const [id] of ended) {
      const act = acts.get(id);
      forget(id);
      if (act) { act.closed = true; act.running.stop(); }
    }
    return ended.length;
  }
  /* Every act closed, as it comes: each command running ended by its group, an ask waiting dropped, nothing held or kept. */
  function closeActs() {
    closeRoad();
    awayOver();
    for (const act of acts.values()) if (!act.road) act.running?.stop();
    drop(null);
  }
  /* What runs here held to what she gives now, as she keeps it. */
  function heldToGiven() {
    if (!state().on) closeActs();
    else if (!wholeKept()) { closeRoad(); awayOver(); }
  }
  const heldSaid = (text) => logLine(host, 'session', null, iso(now()), text);
  const awayEnded = () => { awayOver(); heldSaid(HELD_SAYS.over(closeRoad())); };
  function off() {
    const was = changeAs(host, person, { gives: false }, (e) => runSwitchedOff(e, person, iso(now())));
    closeActs();
    o.changed?.();
    if (was) { logLine(host, 'run-off', null, iso(now())); o.notice(COMMAND_SAYS.off); }
    void o.report();
  }

  async function onWord(order) {
    const args = argsOf(order);
    if (args?.verb === 'machine-run-off') {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      off();
      return { ok: true };
    }
    if (args?.verb === 'machine-run-level') {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      if (args.level === undefined && typeof args.kindDigest === 'string') {
        const gone = kindTakenBack(host, person, args.kindDigest, iso(now()));
        if (gone) o.notice(COMMAND_SAYS.kindTakenBack(outsideLine(gone, RUN_KIND_CHARS)));
        void o.report();
        return { ok: true };
      }
      if (args.kindDigest !== undefined || !PAGE_RUN_LEVELS.includes(args.level)) return { refused: WORD_SAYS.notARun };
      if (rank(args.level) > rank(levelNow())) return { refused: RUN_SAYS.raise };
      const forgets = args.level === RUN_LEVEL_START && state().kinds.length > 0;
      if ((rank(args.level) < rank(state().level) || forgets) && changeAs(host, person, { gives: false }, (e) => runChanged(e, person, levelSet(args.level), iso(now()))))
        o.notice(COMMAND_SAYS.lowered(args.level));
      heldToGiven();
      o.changed?.();
      void o.report();
      return { ok: true };
    }
    if (args?.verb === 'machine-run' && args.answer === 'declined') {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      if (askHeld()?.id === args.ask) { const ask = drop('run-declined'); o.notice(COMMAND_SAYS.declined(ask.command)); }
      return { ok: true };
    }
    if (!runsNow() && state().on) return NOT_GIVEN;
    if (!state().on) { closeActs(); return { refused: RUN_SAYS.off }; }
    const waits = askHeld(), asks = new Map(waits ? [[waits.id, waits]] : []);
    const checked = checkRun(order, { key: o.key(), person, machine, asks, now: now(), marginMs: S.clockMarginMs, here: runsNow(), classOf,
      seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now() });
    if (checked.why) { record({ did: 'run-refused', folder: waits?.folder ?? null, command: waits?.command, why: checked.why }); return { refused: checked.why }; }
    if (checked.args.answer === 'kind' && !keepable(kindsNow(), checked.class.kind)) {
      record({ did: 'run-refused', folder: waits.folder, command: waits.command, why: COMMAND_SAYS.kindNotKept });
      return { refused: COMMAND_SAYS.kindNotKept };
    }
    const at = now();
    let kept = false;
    try {
      changeAs(host, person, { gives: false }, (e) => {
        e.seen = Object.fromEntries(Object.entries(e.seen ?? {}).filter(([, ms]) => ms > at));
        e.seen[order.id] = checked.until;
      });
      kept = readState()[host]?.seen?.[order.id] === checked.until;
    } catch {}
    if (!kept) {
      try { record({ did: 'run-refused', folder: waits?.folder ?? null, command: waits?.command, why: COMMAND_SAYS.notKept }); } catch {}
      return { refused: COMMAND_SAYS.notKept };
    }
    const ask = drop(null), given = givenOf(checked.class, true);
    if (checked.args.answer === 'kind') keepKind(checked.class.kind);
    return go(ask, waiting(ask.id), 'press', given);
  }

  /* A kind she allowed always, kept sealed beside her level. Where her level in force is the start (Ask, or an hour of
   * Run without asking that ran out) it becomes Run the commands I allowed with that kind alone, so no kind forgotten
   * comes back with it; above it the kind is added to those kept. */
  const keepKind = (kind) => changeAs(host, person, { gives: true }, (e) => {
    const fresh = levelNow() === RUN_LEVEL_START;
    runChanged(e, person, fresh ? { ...levelSet('kind'), kinds: [kind] } : { kinds: [...new Set([...kindsNow(), kind])] }, iso(now()));
  });

  /* Her answer at the terminal here, only where this machine's own word counts: done here, then said up the line. */
  async function answeredHere(id, answer) {
    const ask = askHeld();
    if (!runsNow() && state().on) return { said: NOT_GIVEN.refused };
    if (!state().on) { closeActs(); return { said: COMMAND_SAYS.off }; }
    if (!ask || ask.id !== id) return { said: RUN_SAYS.notWaiting };
    const commandDigest = runDigest(ask.id, ask.folder, ask.command), askedOn = o.joining?.() ?? null;
    if (answer === 'no') {
      drop('run-declined');
      o.sendHere({ ask: id, answer: 'declined', commandDigest }, askedOn);
      return { ok: true };
    }
    const c = classOf(ask.command, ask.folder);
    if (c.refused) { drop(null); record({ did: 'run-refused', folder: ask.folder, command: ask.command, why: runRefusedSaid(c) }); return { said: runRefusedSaid(c) }; }
    if (answer === 'kind' && c.asks) return { said: RUN_SAYS.alwaysAsks };
    if (answer === 'kind' && !keepable(kindsNow(), c.kind)) return { said: COMMAND_SAYS.kindNotKept };
    drop(null);
    const given = givenOf(c, true);
    if (answer === 'kind') keepKind(c.kind);
    const ran = await go(ask, waiting(id), 'here', given);
    o.sendHere({ ask: id, answer, commandDigest, ...(ran.ran ? { result: ran.ran } : {}) }, askedOn);
    return ran.refused ? { said: ran.refused } : { ok: true };
  }

  return {
    off,
    can: () => ['run'],
    /* Whether the hello says `run-unwalled`: while her level in force is `unwalled`. */
    canUnwalled: () => levelNow() === 'unwalled',
    /* Whether the hello says `run-whole` beside it. */
    canWhole: () => wholeNow(),
    /* Whether the hello says `run-many`, beside `run-whole`. */
    canMany: () => manyNow(),
    /* Whether the hello says `run-held`, beside `run-ssh` and `run-many`. */
    canHold: () => manyNow() && saidHeld,
    /* Whether a program here may prompt her agent as her on the joining now: not switched off, beside her whole computer in force. */
    canPrompt: () => wholeNow() && state().prompts,
    boundsNow,
    on: () => state().on,
    /* Whether an ask is held or a command runs now, or what one came to waits here for a line. */
    busy: () => acts.size > 0 || (away !== null && kept.size > 0),
    /* Whether something is held here past its line. */
    holding: () => away !== null,
    bounds(theirs) {
      S = { ...S, ...Object.fromEntries(BOUNDS.map((k) => [k, lower({ ...RUN_SETTINGS, ...o.settings }[k], isObject(theirs) ? theirs[k] : undefined)])) };
      saidUnwalled = isObject(theirs) && theirs.unwalled === true;
      saidWhole = saidUnwalled && theirs.whole === true;
      saidMany = saidWhole && Number.isInteger(theirs.atOnce) && theirs.atOnce > 0;
      saidHeld = saidMany && Number.isInteger(theirs.heldMs) && theirs.heldMs > 0;
    },
    reportOf() {
      const r = state(), level = levelKept(), ask = askHeld();
      return {
        run: { on: r.on, level, until: null, at: r.at ?? null, ...(r.on && level === 'unwalled' ? { kinds: keptKinds(r) } : {}) },
        ...(ask ? { runAsk: { id: ask.id, command: ask.command, folder: ask.folder, why: ask.why, agent: ask.agent, at: ask.at, kind: ask.kind, asks: ask.asks } } : {}),
      };
    },
    onRun,
    onSession,
    onHeld,
    onWord,
    /* The act of that id closed, and no other. */
    onStop(id) {
      const act = acts.get(id);
      closeRoad((x) => x === id);
      if (act?.ask) drop(null);
      else if (!act?.road) act?.running.stop();
      return { ok: true };
    },
    onOver(id) { closeRoad((x) => x === id); neverNow(id); if (askHeld()?.id === id) { const ask = drop('run-unanswered'); o.notice(COMMAND_SAYS.unanswered(ask.command)); } },
    askOf(id) {
      const ask = askHeld();
      return ask?.id === id ? { agent: ask.agent, command: ask.command, folder: ask.folder, why: ask.why, kind: ask.kind, asks: ask.asks,
        asksSaid: ask.asks ? RUN_ASKS_SAID[ask.asks] : null, here: runsNow(), notes: [RUN_AS_HER] } : null;
    },
    answeredHere,
    /* The joining the acts were asked on ended, its line last known up at `upAt`: the commands of the session road go on,
     * held, where its computer said how long and no program's prompt is in hand; every other act is closed. A joining that
     * ended before it took what an earlier one left changes nothing of how long that stays. */
    apart(upAt = clock()) {
      if (!saidHeld || !wholeKept() || o.prompting?.() === true) { closeActs(); return; }
      for (const act of acts.values()) if (!act.road) act.running?.stop();
      drop(null);
      const at = clock(), until = Math.min(at, upAt) + S.heldMs, n = onRoad().size;
      if (!n || (away && away.until <= until)) return;
      awayOver();
      away = { until, timer: later(Math.max(until - at, 0), awayEnded) };
      if (until > at) heldSaid(HELD_SAYS.held(n, until - at)); else awayEnded();
    },
    /* The clock looked at: what is held past its time is ended, as after a sleep. */
    heldLook() { if (away && clock() >= away.until) awayEnded(); },
    /* The first frame of the joining now answered, `wants` the ids it lists as still wanted: of what earlier joinings left
     * here only those go on, as this joining's own; each other one is ended and dropped. */
    adopted(wants, who = o.joinedTo?.() ?? null) {
      const inTime = !away || clock() < away.until;
      const goesOn = (id, x) => inTime && saidHeld && manyNow() && Array.isArray(wants) && wants.includes(id) && sameEnd(x.who, who);
      const left = onRoad().size, ended = closeRoad((id, x) => !goesOn(id, x));
      awayOver();
      if (left) heldSaid(HELD_SAYS.adopted(left - ended, ended));
    },
    /* Every act closed at once: the run ends. */
    close: () => closeActs(),
    /* Her commands read again from the file another terminal may have written: what she gives no more there closes what rests on it here. */
    watch() { if (acts.size || kept.size) heldToGiven(); },
    end() {
      over = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      closeActs();
    },
  };
}

/**
 * Her commands as the setup at a terminal here changes them (connect-terminal.js, the commands' row), for `person` at
 * `host`: `name` this computer's name, which she types for the level `unwalled`, the one level at which a command runs,
 * said as kept (it is in force once her computer joined knowing it); `token` the run that holds the line now. Switched
 * on only through `switchOn`, which only that row calls once she typed the name; `setLevel` takes a level, or `whole` for
 * her whole computer as the Atelier app's Connect sets it, and the start forgets every kind she allowed always; `kinds()`
 * those kinds as her page is told them (keptKinds), none at the start, and `takeBack(kind)` one of them taken back, which
 * only closes; `switchPrompts(on)` her own word on whether a program here may prompt her agent as her (connect-prompts.js),
 * which only the Atelier app gives and only where the app keeps this computer's key; `did(what)` a line of the log.
 */
export function runGiving({ host, person, name, token, now = Date.now, everythingMs = RUN_EVERYTHING_MS, did }) {
  const at = () => iso(now());
  return {
    name,
    on: () => runAt(host, person).on,
    level() {
      const r = runAt(host, person);
      return r.on && r.level === 'unwalled' ? 'unwalled' : RUN_LEVEL_START;
    },
    until: () => runAt(host, person).until,
    /* Whether her whole computer is given, as the Atelier app's Connect sets it (setLevel('whole')). */
    whole: () => { const r = runAt(host, person); return r.on && r.level === 'unwalled' && r.whole === true; },
    prompts: () => runAt(host, person).prompts,
    /* → whether prompts are as asked. */
    switchPrompts(on) {
      const word = () => runAt(host, person).promptsWord, was = word();
      if (changeAs(host, person, { gives: true }, (e) => promptsSwitched(e, person, on, at())) !== true) return false;
      if (word() !== was) did(on ? 'prompts-on' : 'prompts-off');
      return true;
    },
    /* Prompts kept off where the log alone tells that she pressed their switch, as a version that kept no word of hers left it. */
    keepEarlierPrompts() {
      if (runAt(host, person).promptsWord === null && promptsPressed(host)) changeAs(host, person, { gives: true }, (e) => promptsSwitched(e, person, false, at()));
    },
    kinds() { return this.level() === RUN_LEVEL_START ? [] : keptKinds(runAt(host, person)); },
    takeBack: (kind) => kindTakenBack(host, person, runKindDigest(kind), at()) !== null,
    switchOn() {
      if (changeAs(host, person, { gives: true }, (e) => runSwitchedOn(e, at())) === OTHER_PERSON) return false;
      did('run-on');
      return true;
    },
    setLevel: (level) => changeAs(host, person, { gives: true }, (e) => runChanged(e, person,
      level === 'whole' ? { level: 'unwalled', until: null, lasts: null, whole: true }
        : level === 'always' ? { level: 'everything', until: null, lasts: null, always: true }
        : level === 'everything' ? { level, until: now() + everythingMs, lasts: token() } : levelSet(level), at())) === true,
    off() { if (changeAs(host, person, { gives: false }, (e) => runSwitchedOff(e, person, at()))) did('run-off'); },
  };
}

/* The folders of atelier's own a command never reaches, as whole paths on the disk: its sign-in and what it keeps. */
export const ownPlaces = (dir) => { try { return [fs.realpathSync(dir)]; } catch { return [path.resolve(dir)]; } };
