/* atelier connect · a command the agent of her own 1:1 asks to run on this Mac, served by the sealed line
 * (connect-line.js) only while she switched commands on by typing this computer's name at a terminal here
 * (connect-terminal.js; connect-state.js keeps it sealed, so an edit of its file never turns it on), and only where the
 * wall around a command holds (connect-runner.js wallStarts, commandsOffered): without it the hello says `run` among what
 * it cannot (MACHINE_CANNOTS) and nothing among what it can, the report says the wall does not hold (`run.here` false,
 * so her page says commands do not run here), every ask and every
 * press that would run one is refused in the sentence her agent is told (MACHINE_CANNOT_SAYS), and only what closes
 * (Turn off, a lower level, a kind taken back, Don't run, a stop) is obeyed.
 *
 * An ask (MachineRun) is classed first (runClass, with the folders she gave now): refused, with the contract's sentence;
 * else run at once where the contract's runGiven lets it at her level in force, and this machine's own word counts
 * (`here`: the wall holds and her computer takes the machine's word): a read where her computer said it knows that
 * (`unasked`), a kind she allowed always, and at the highest level a plain kind and, where her computer said it knows it
 * (RunBounds `unaskedWrites`), a command that creates or changes files, runs a script or runs another program, given the
 * folder it runs in for writing; each is logged and reported as one her level let run. Else held, one at a time with her chats' questions, and asked at the terminal where one is
 * attached and on her Profile page (the report's runAsk), over after its wait. Her press (MachineRunWord) is obeyed only
 * once checkRun passed; Don't run, a lower level, a kind taken back and Turn off are obeyed as they come, since they only
 * close. Her answer at the terminal counts only where this machine's own word counts, and goes up as its own word
 * (RunHere). A kind is kept only there too, sealed, and only one her report can say within its bounds (keptKinds): the
 * press or answer that would keep another is refused before anything runs. The folders given are looked through once as they are given, while commands are on and the
 * wall holds, and kept true as they change (connect-look.js); each command waits for that look to be proved current.
 * Each command is one line of the log (runLine): when, its folder, its words, who let it run,
 * its exit, how it ended and how long it ran; never what it printed. The run itself is connect-runner.js. A command that
 * sends is given the network on her press alone, where the wall given the network held as this run connected
 * (connect-runner.js networkWallStarts, `wall.network`) and her computer knows it, reading then only the folder it may
 * write; to a computer that does not know it, a command that creates or changes files is said `deletes`, as before.
 *
 * At the level `unwalled`, set at a terminal here alone, every command runs as her, outside every wall (runGiven says
 * `unwalled`, which this file hands the runner unchanged), unasked but one of UNWALLED_ASKS, in the working folder she
 * gave resolved through the one gate, with no look at her folders, since no wall closes a file there. That level needs no
 * wall: it is in force wherever this machine's own word counts on the joining now and her computer said it knows it
 * (RunBounds `unwalled`), whether or not the wall holds, and held as the start anywhere else; where the wall does not
 * hold, only a command given `unwalled` ever runs.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  RUN_ASK_ID, RUN_SAYS, MACHINE_CANNOTS, MACHINE_CANNOT_SAYS, RUN_ASKS_SAID, PAGE_RUN_LEVELS, RUN_LEVELS, RUN_LEVEL_START, RUN_LEVEL_SAID, RUN_KINDS_MOST, RUN_KIND_CHARS, WORD_SAYS, runClass, runGiven,
  runDigest, runKindDigest, runRefusedSaid, checkRun, argsOf, folderPath, isRunKind, RUN_MAY_CHANGE, RUN_MAY_SEND, RUN_NO_NETWORK, RUN_AS_HER,
} from './machine.js';
import { wallRefused } from './machine-wall.js';
import { runCommand, commandsOffered, RUNNER_SETTINGS } from './connect-runner.js';
import { keptLooks, LOOK_SETTINGS } from './connect-look.js';
import { reach, onDisk, diskPath, FOLDER_SAYS } from './connect-folders.js';
import { runAt, runOf, runChanged, runSwitchedOn, runSwitchedOff, runLine, logLine, changeAs, readState, OTHER_PERSON } from './connect-state.js';
import { outsideLine } from './terminal-select.js';
import { RUN_ASK_WAIT_MS, RUN_COMMAND_CHARS, RUN_EVERYTHING_MS, MACHINE_CLOCK_MARGIN_MS, SAID_WHY_CHARS, SAID_NAME_CHARS, SAID_PATH_CHARS } from './limits.js';

/* What atelier connect run off says. */
export const RUN_OFF_SAYS = Object.freeze({
  off: 'Commands on this computer are off: a command running was ended and a request waiting dropped. You switch them on again at a terminal with atelier connect.',
  notOn: 'Commands on this computer were not on.',
});

/* The settings the commands hold to, each named in limits.js; the bounds the lower of these and her computer's. */
export const RUN_SETTINGS = Object.freeze({
  ...RUNNER_SETTINGS, ...LOOK_SETTINGS, askWaitMs: RUN_ASK_WAIT_MS, commandChars: RUN_COMMAND_CHARS, whyChars: SAID_WHY_CHARS, everythingMs: RUN_EVERYTHING_MS,
  clockMarginMs: MACHINE_CLOCK_MARGIN_MS,
});
/* The bounds her computer hands in its first frame (the contract's RunBounds). */
const BOUNDS = Object.freeze(['askWaitMs', 'runMs', 'outputChars', 'commandChars', 'whyChars', 'everythingMs']);
/* The systems whose shell, lists and wall this program knows. */
export const RUN_SYSTEMS = Object.freeze(['darwin']);

/* Why a folder she gave is not given to a command, in words she reads. */
const LEFT_WHY = Object.freeze({
  large: 'it holds too many files to look through before each command',
  looking: 'this computer is still looking through it, so ask again in a moment',
  many: 'it holds too many files that have another name elsewhere on this computer',
  name: 'it holds a file that has another name elsewhere and a name the wall cannot carry',
  unreadable: 'this computer could not look through all of it',
  wall: 'the wall around a command cannot give it',
});

/* What the machine says of commands beside the contract's sentences, one sentence each. */
export const COMMAND_SAYS = Object.freeze({
  notAnAsk: 'that is not a request to run a command of this computer',
  noWhy: 'a request to run a command says why in one line',
  leftOut: (folder, why) => `${folder} is not given to commands on this computer: ${LEFT_WHY[why]}`,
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
  closed: (n) => `${n} ${n === 1 ? 'file has' : 'files have'} another name elsewhere on this computer, so this command cannot open ${n === 1 ? 'it' : 'them'}.`,
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const iso = (ms) => new Date(ms).toISOString();
const lower = (own, theirs) => Math.min(own, Number.isInteger(theirs) && theirs > 0 ? theirs : own);
const rank = (level) => RUN_LEVELS.indexOf(level);

/* The folder a command may write: only one the contract's runGiven gives write (on her press for that very command, or
 * at the highest level a command that creates or changes files, runs a script or runs another program), in a working
 * folder of hers, is handed the given folder that working folder lies in, the innermost where they nest, and nothing else;
 * any other, or one in the machine's own empty folder, is handed none. The wall still denies there every hidden name,
 * every file of a kind never copied and every file with another name, and starts nothing from there. */
export function writableFor(write, cwd, given) {
  if (write !== true || cwd === null) return [];
  const inner = given.filter((f) => cwd === f || cwd.startsWith(f + path.sep)).reduce((a, f) => (a === null || f.length > a.length ? f : a), null);
  return inner === null ? [] : [inner];
}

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
 * The commands of one run of the line: `o` = { host, person, machine, ctx: { system, home }, token (this run's), wall:
 * { holds }, here() (her computer takes this machine's own word on the joining now), unasked() (her computer said on the
 * joining now that it knows a read runs unasked and Run without asking may be kept always), allowed() (the folders given now,
 * each in its one form), own (atelier's own folders, whole paths), spawn?, killGroup?, settings?, now, agent(), busy()
 * (a question to her chats running), ownWord() (her computer said on the joining now that it takes this machine's own
 * word: `here` and `ownWord`), env and shell() (her environment and recorded shell, for a command run as her),
 * notice(text), report(), queue(id) and unqueue(id) (the terminal's asks), sendHere(run)
 * (her answer here up the line as the machine's own word, on the joining it was asked on alone), joining() (the joining now, so a result made after it ended
 * is said here and kept in the log alone) }. → { can, on, hello, reportOf, busy, bounds, onRun, onWord,
 * onStop, onOver, askOf, answeredHere, watch, end }.
 */
export function commandsDoor(o) {
  let S = { ...RUN_SETTINGS, ...o.settings };
  const { host, person, machine, ctx } = o, now = o.now ?? Date.now;
  const home = folderPath(ctx.home) ?? undefined, own = o.own.map((p) => folderPath(p)).filter(Boolean);
  /* The one act: an ask held for her answer, or a command running. */
  let act = null;
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const state = () => runAt(host, person);
  const here = () => commandsOffered(o.wall) && o.here() === true;
  /* Whether her computer said on the joining now that it knows the level `unwalled` (RunBounds `unwalled`). */
  let saidUnwalled = false, saidWhole = false;
  /* Whether the level `unwalled` may be in force on the joining now: this machine's own word counts and her computer knows it. */
  const unwalledOffered = () => saidUnwalled && o.ownWord?.() === true;
  /* Whether this machine's own word counts for a run now: where the wall holds, or at the level `unwalled` in force. */
  const counts = () => here() || levelNow() === 'unwalled';
  /* Whether her whole computer is given now: she set it in the Atelier app, `unwalled` is in force and her computer knows it. */
  const wholeNow = () => saidWhole && levelNow() === 'unwalled' && state().whole === true;
  /* Whether a command that only reads runs unasked now: where this machine's own word counts and her computer knows it. */
  const reads = () => here() && o.unasked?.() === true;
  /* Whether her computer on the joining now knows the highest level runs a command that changes files and a command that
   * sends is given the network on her press (RunBounds `unaskedWrites`, handed in the first frame of each joining). */
  let saidWrites = false;
  const writes = () => reads() && saidWrites;
  /* Whether the wall given the network held as this run connected. */
  const netHolds = () => o.wall?.network?.holds === true;
  /* What a classed command is given here now (runGiven): `pressed` on her press for that very command. */
  const givenOf = (c, folder, pressed) => runGiven(c, atOf(folder), { pressed, level: levelNow(), kinds: kindsNow(), reads: reads(), writes: writes(), network: netHolds(), whole: wholeNow() });
  /* Her level in force: ask where this machine's own word does not count; Run without asking kept always only where her
   * computer knows it, for an hour only until its time and only while the run that set it holds the line; else as kept. */
  const levelNow = () => {
    const r = state();
    if (!r.on) return 'ask';
    if (r.level === 'unwalled') return unwalledOffered() ? 'unwalled' : 'ask';
    if (!here()) return 'ask';
    if (r.level === 'everything') return (r.always ? reads() : r.until > now() && r.lasts === o.token) ? 'everything' : 'ask';
    return r.level;
  };
  /* The kinds she allowed always in force or kept now: none where her level in force is the start. */
  const kindsNow = () => (levelNow() === RUN_LEVEL_START ? [] : keptKinds(state()));
  const atOf = (folder) => ({ system: ctx.system, home, given: o.allowed(), folder, own, most: S.commandChars, ...(levelNow() === 'unwalled' ? { unwalled: true } : {}), ...(wholeNow() ? { whole: true } : {}) });
  const classOf = (command, folder) => runClass(command, atOf(folder));
  const record = (line) => runLine(host, line, iso(now()));
  const agent = () => outsideLine(o.agent(), SAID_NAME_CHARS) || '?';

  /* The folders given now where they really are, each a whole path on the disk, and those the wall cannot give. */
  function givenNow() {
    const left = [], read = [];
    for (const form of o.allowed()) {
      const real = onDisk(diskPath(form, ctx.home), ctx.system).real;
      if (!real) continue;
      if (wallRefused(real, { home: ctx.home, own: o.own })) left.push({ folder: form, real, why: 'wall' });
      else read.push({ folder: form, real });
    }
    return { read, left };
  }

  /* The looks kept while commands are on where the wall holds, for the folders given now; none otherwise. */
  let looks = null;
  function keepLooks() {
    if (!walled() || !state().on) { looks?.end(); looks = null; return; }
    looks ??= keptLooks({ settings: S, now });
    looks.keep(givenNow().read.map((r) => r.real));
  }

  /* The folders given now, each left out of a command where the wall cannot give it or its files with another name are
   * not known now (connect-look.js ready); the working folder resolved through the one gate of every read
   * (connect-folders.js reach). → { cwd, read, closed, left } or { refused }, in the turn the look was proved current. */
  async function prepared(folder) {
    keepLooks();
    const asked = givenNow();
    const linked = looks ? await looks.ready(asked.read.map((r) => r.real), S.lookWaitMs) : { closed: [], left: asked.read.map((r) => ({ folder: r.real, why: 'looking' })) };
    const forms = o.allowed(), still = new Set(givenNow().read.map((r) => r.real)), left = asked.left;
    const read = asked.read.filter((r) => still.has(r.real));
    linked.closed = linked.closed.filter((f) => read.some((r) => f.startsWith(r.real + path.sep)));
    for (const l of linked.left.filter((x) => still.has(x.folder))) { const r = read.find((x) => x.real === l.folder); left.push({ folder: r.folder, real: r.real, why: l.why }); }
    const given = read.filter((r) => !left.some((l) => l.real === r.real));
    let cwd = null;
    if (folder !== null) {
      const r = reach(folder, forms, ctx);
      if (r.refused) return { refused: r.refused };
      const out = left.find((l) => r.real === l.real || r.real.startsWith(l.real + path.sep));
      if (out) return { refused: COMMAND_SAYS.leftOut(outsideLine(out.folder, SAID_PATH_CHARS), out.why) };
      if (!given.some((g) => r.real === g.real || r.real.startsWith(g.real + path.sep))) return { refused: COMMAND_SAYS.leftOut(outsideLine(folder, SAID_PATH_CHARS), 'looking') };
      cwd = r.real;
    }
    return { cwd, read: given.map((r) => r.real), closed: linked.closed, left: left.map(({ folder: f, why }) => ({ folder: f, why })) };
  }

  /* The working folder of a command run as her, resolved through the one gate of every read (connect-folders.js reach),
   * or null for the throwaway folder's own empty one: → { cwd } or { refused }. No look is awaited: no wall closes a file. */
  function reached(folder) {
    if (folder === null) return { cwd: null };
    if (wholeNow()) {
      const form = folderPath(folder), at = form === null ? null : onDisk(diskPath(form, ctx.home), ctx.system).real;
      let is = false;
      try { is = !!at && fs.statSync(at).isDirectory(); } catch {}
      return is ? { cwd: at } : { refused: FOLDER_SAYS.notThere(form ?? String(folder)) };
    }
    const r = reach(folder, o.allowed(), ctx);
    return r.refused ? { refused: r.refused } : { cwd: r.real };
  }

  /* A command run now, its folders' look proved current just before it starts and its process started in that same turn,
   * under the wall where it holds, given what runGiven gave it (`given`): → RunRan (stopped, nothing started, where a stop
   * or Turn off came during that wait), or a refusal where it could not start; its line of the log either way. A command
   * given the network reads only the folder it may write. */
  async function go({ id, command, folder }, by, given) {
    const askedOn = o.joining?.() ?? null, mine = act, unwalled = given?.unwalled === true;
    if (!state().on) { act = null; record({ did: 'run-refused', folder, command, why: RUN_SAYS.off }); return { refused: RUN_SAYS.off }; }
    if (!unwalled && !walled()) { act = null; record({ did: 'run-refused', folder, command, why: NO_WALL.refused }); return NO_WALL; }
    const p = unwalled ? reached(folder) : await prepared(folder);
    if (act !== mine || mine.running.stopped || !state().on) {
      if (act === mine) act = null;
      record({ did: 'run-stopped', folder, command, by, exit: null, ended: 'stopped', ms: 0 });
      void o.report();
      return { ran: { exit: null, ended: 'stopped', output: '', hidden: 0, cut: false, ms: 0, by } };
    }
    if (p.refused) { act = null; record({ did: 'run-refused', folder, command, why: p.refused }); return { refused: p.refused }; }
    const run = unwalled
      ? runCommand({ command, cwd: p.cwd, unwalled: true, env: o.env, shell: o.shell, spawn: o.spawn, killGroup: o.killGroup, settings: S, now })
      : walledRun(command, p, given);
    act = { running: { id, stop: run.stop } };
    const r = await run.done.catch((e) => ({ failed: e.message }));
    if (act?.running?.id === id) act = null;
    if (r.failed) { record({ did: 'run-refused', folder, command, why: COMMAND_SAYS.failed }); void o.report(); return { refused: COMMAND_SAYS.failed }; }
    record({ did: r.ended === 'stopped' ? 'run-stopped' : 'ran', folder, command, by, exit: r.exit, ended: r.ended, ms: r.ms });
    o.notice(COMMAND_SAYS.ran(agent(), command, by));
    if ((o.joining?.() ?? null) !== askedOn) o.notice(COMMAND_SAYS.resultUnsent(outsideLine(command, S.commandChars)));
    void o.report();
    return { ran: { ...r, by } };
  }

  /* A command run under the wall, given what runGiven gave it: the folder it may write alone where given write, and with
   * the network only that one, else every folder given for reading, each file with another name closed. */
  function walledRun(command, p, given) {
    const write = writableFor(given?.write, p.cwd, p.read), network = given?.network === true;
    const read = network ? [] : p.read.filter((f) => !write.includes(f));
    return runCommand({ command, cwd: p.cwd, read, write, network, closed: p.closed.filter((f) => [...read, ...write].some((g) => f.startsWith(g + path.sep))), home: ctx.home, own: o.own,
      spawn: o.spawn, killGroup: o.killGroup, settings: S, now });
  }

  /* The act of a command about to start, its folders' look awaited: a stop then keeps it from starting. */
  const waiting = (id) => { const running = { id, stopped: false, stop: () => { running.stopped = true; } }; return { running }; };

  /* The ask held dropped: `did` its line of the log where it has one. */
  function drop(did) {
    const ask = act?.ask;
    if (!ask) return null;
    act = null;
    clearTimeout(ask.timer);
    timers.delete(ask.timer);
    o.unqueue(ask.id);
    if (did) record({ did, folder: ask.folder, command: ask.command });
    void o.report();
    return ask;
  }

  /* Where the wall does not hold nothing of a command is offered, and anything that would run one is refused, but at the
   * level `unwalled` in force, where no wall is needed. */
  const walled = () => commandsOffered(o.wall);
  const runsNow = () => walled() || levelNow() === 'unwalled';
  const NO_WALL = Object.freeze({ refused: MACHINE_CANNOT_SAYS.run });

  async function onRun(r) {
    if (!runsNow()) return NO_WALL;
    if (!isObject(r) || typeof r.id !== 'string' || !RUN_ASK_ID.test(r.id) || typeof r.command !== 'string' || !(r.folder === null || typeof r.folder === 'string'))
      return { refused: COMMAND_SAYS.notAnAsk };
    const folder = r.folder === null ? null : folderPath(r.folder) ?? r.folder;
    if (!state().on) { record({ did: 'run-refused', folder: null, command: r.command, why: RUN_SAYS.off }); return { refused: RUN_SAYS.off }; }
    if (act || o.busy()) return { refused: RUN_SAYS.busy };
    const why = outsideLine(r.why, S.whyChars);
    if (!why) return { refused: COMMAND_SAYS.noWhy };
    const c = classOf(r.command, r.folder);
    if (c.refused) { record({ did: 'run-refused', folder: null, command: r.command, why: runRefusedSaid(c) }); return { refused: runRefusedSaid(c), why: c.refused }; }
    const mine = act = waiting(r.id);
    const p = levelNow() === 'unwalled' ? { ...reached(folder), closed: [], left: [] } : await prepared(folder);
    if (act !== mine || mine.running.stopped || !state().on) {
      if (act === mine) act = null;
      const said = state().on ? RUN_SAYS.stopped : RUN_SAYS.off;
      record({ did: 'run-refused', folder, command: r.command, why: said });
      return { refused: said };
    }
    if (p.refused) { act = null; record({ did: 'run-refused', folder, command: r.command, why: p.refused }); return { refused: p.refused }; }
    const unasked = counts() ? givenOf(c, r.folder, false) : null;
    if (unasked) return go({ id: r.id, command: r.command, folder }, 'level', unasked);
    act = null;
    const asks = c.asks === 'writes' && !writes() ? 'deletes' : c.asks ?? null;
    const ask = { id: r.id, command: r.command, folder, why, agent: agent(), at: iso(now()), kind: c.kind ?? null, asks, closed: p.closed.length, left: p.left };
    ask.timer = later(S.askWaitMs, () => { if (act?.ask?.id === ask.id) { drop('run-unanswered'); o.notice(COMMAND_SAYS.unanswered(ask.command)); } });
    act = { ask };
    record({ did: 'run-asked', folder, command: r.command });
    o.queue(r.id);
    void o.report();
    return { asked: { id: r.id, kind: ask.kind, asks: ask.asks } };
  }

  /* Her commands off, as it comes: the command running ended by its group, an ask waiting dropped. */
  function closeAct() {
    if (act?.running) act.running.stop();
    else if (act?.ask) drop(null);
  }
  function off() {
    const was = changeAs(host, person, { gives: false }, (e) => runSwitchedOff(e, person, iso(now())));
    closeAct();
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
      void o.report();
      return { ok: true };
    }
    if (args?.verb === 'machine-run' && args.answer === 'declined') {
      if (args.machine !== machine) return { refused: WORD_SAYS.otherMachine };
      if (act?.ask?.id === args.ask) { const ask = drop('run-declined'); o.notice(COMMAND_SAYS.declined(ask.command)); }
      return { ok: true };
    }
    if (!runsNow()) return NO_WALL;
    if (!state().on) { closeAct(); return { refused: RUN_SAYS.off }; }
    const asks = new Map(act?.ask ? [[act.ask.id, act.ask]] : []);
    const checked = checkRun(order, { key: o.key(), person, machine, asks, now: now(), marginMs: S.clockMarginMs, here: counts(), classOf,
      seen: (id) => (readState()[host]?.seen?.[id] ?? 0) > now() });
    if (checked.why) { record({ did: 'run-refused', folder: act?.ask?.folder ?? null, command: act?.ask?.command, why: checked.why }); return { refused: checked.why }; }
    if (checked.args.answer === 'kind' && !keepable(kindsNow(), checked.class.kind)) {
      record({ did: 'run-refused', folder: act.ask.folder, command: act.ask.command, why: COMMAND_SAYS.kindNotKept });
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
      try { record({ did: 'run-refused', folder: act?.ask?.folder ?? null, command: act?.ask?.command, why: COMMAND_SAYS.notKept }); } catch {}
      return { refused: COMMAND_SAYS.notKept };
    }
    const ask = drop(null), given = givenOf(checked.class, ask.folder, true);
    if (checked.args.answer === 'kind') keepKind(checked.class.kind);
    act = waiting(ask.id);
    return go(ask, 'press', given);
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
    const ask = act?.ask;
    if (!runsNow()) return { said: NO_WALL.refused };
    if (!state().on) { closeAct(); return { said: COMMAND_SAYS.off }; }
    if (!ask || ask.id !== id) return { said: RUN_SAYS.notWaiting };
    if (!counts()) return { said: RUN_SAYS.notHere };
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
    const given = givenOf(c, ask.folder, true);
    if (answer === 'kind') keepKind(c.kind);
    act = waiting(id);
    const ran = await go(ask, 'here', given);
    o.sendHere({ ask: id, answer, commandDigest, ...(ran.ran ? { result: ran.ran } : {}) }, askedOn);
    return ran.refused ? { said: ran.refused } : { ok: true };
  }

  return {
    off,
    can: () => (walled() ? ['run', 'run-here'] : []),
    /* Whether the hello says `run-unwalled`, after `own-word` as the contract orders them: while her level in force is `unwalled`. */
    canUnwalled: () => levelNow() === 'unwalled',
    /* Whether the hello says `run-whole` beside it. */
    canWhole: () => wholeNow(),
    cannot: () => (walled() ? [] : [...MACHINE_CANNOTS]),
    on: () => (walled() || unwalledOffered()) && state().on,
    busy: () => act !== null,
    bounds(theirs) {
      S = { ...S, ...Object.fromEntries(BOUNDS.map((k) => [k, lower({ ...RUN_SETTINGS, ...o.settings }[k], isObject(theirs) ? theirs[k] : undefined)])) };
      saidWrites = isObject(theirs) && theirs.unaskedWrites === true;
      saidUnwalled = isObject(theirs) && theirs.unwalled === true;
      saidWhole = saidUnwalled && theirs.whole === true;
    },
    reportOf() {
      if (!runsNow()) { const r = state(); return { run: { on: r.on, here: false, level: 'ask', until: null, at: r.at ?? null, reads: false } }; }
      const r = state(), level = levelNow(), ask = act?.ask;
      return {
        run: { on: r.on, here: here(), level, until: level === 'everything' && !r.always ? iso(r.until) : null, at: r.at, reads: reads(), ...(writes() ? { net: netHolds() } : {}),
          ...(r.on && here() ? { kinds: kindsNow() } : {}) },
        ...(ask ? { runAsk: { id: ask.id, command: ask.command, folder: ask.folder, why: ask.why, agent: ask.agent, at: ask.at, kind: ask.kind, asks: ask.asks } } : {}),
      };
    },
    onRun,
    onWord,
    onStop(id) {
      if (act?.running?.id === id) act.running.stop();
      else if (act?.ask?.id === id) drop(null);
      return { ok: true };
    },
    onOver(id) { if (act?.ask?.id === id) { const ask = drop('run-unanswered'); o.notice(COMMAND_SAYS.unanswered(ask.command)); } },
    askOf(id) {
      const ask = act?.ask;
      const asHer = levelNow() === 'unwalled';
      return ask?.id === id ? { agent: ask.agent, command: ask.command, folder: ask.folder, why: ask.why, kind: counts() ? ask.kind : null, asks: ask.asks,
        asksSaid: ask.asks ? RUN_ASKS_SAID[ask.asks] : null, here: counts(),
        notes: asHer ? [RUN_AS_HER] : [...(ask.folder !== null ? [RUN_MAY_CHANGE] : []), ...(ask.asks === 'sends' && writes() ? [netHolds() ? RUN_MAY_SEND : RUN_NO_NETWORK] : []),
          ...(ask.closed ? [COMMAND_SAYS.closed(ask.closed)] : []), ...ask.left.map((l) => COMMAND_SAYS.leftOut(l.folder, l.why))] } : null;
    },
    answeredHere,
    /* The joining the act was asked on ended: the command running ended by its group, an ask held dropped. */
    apart: () => closeAct(),
    /* Her commands read again from the file another terminal may have written: off there closes the act here. */
    watch() { if (act && !state().on) closeAct(); keepLooks(); },
    end() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      closeAct();
      looks?.end();
      looks = null;
    },
  };
}

/**
 * Her commands as the setup at a terminal here changes them (connect-terminal.js, the commands' row), for `person` at
 * `host`: `name` this computer's name, which she types to switch them on and again for the level `unwalled`; `wall`
 * whether the wall holds here, without which her level stays at the start but for `unwalled`, which needs none and is
 * said as kept (it is in force once her computer joined knowing it); `token` the run that holds the line now, whose end ends Run without asking for an
 * hour. Switched on only through `switchOn`, which only that row calls once she typed the name; `setLevel` takes a level,
 * or `always` for Run without asking kept always, never bound to a run, and the start forgets every kind she allowed always;
 * `kinds()` those kinds as her page is told them (keptKinds), none at the start, and `takeBack(kind)` one of them taken
 * back, which only closes; `did(what)` a line of the log.
 */
export function runGiving({ host, person, name, wall, token, now = Date.now, everythingMs = RUN_EVERYTHING_MS, did }) {
  const at = () => iso(now());
  return {
    name,
    here: () => commandsOffered(wall),
    on: () => runAt(host, person).on,
    level() {
      const r = runAt(host, person);
      if (r.on && r.level === 'unwalled') return 'unwalled';
      if (!r.on || !commandsOffered(wall)) return 'ask';
      return r.level === 'everything' && !r.always && !(r.until > now() && r.lasts === token()) ? 'ask' : r.level;
    },
    until: () => runAt(host, person).until,
    /* Whether her whole computer is given, as the Atelier app's Connect sets it (setLevel('whole')). */
    whole: () => { const r = runAt(host, person); return r.on && r.level === 'unwalled' && r.whole === true; },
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
