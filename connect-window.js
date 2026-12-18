/* atelier connect · which run holds this machine's line: the run in a window, or the run the system starts to keep this
 * computer connected (connect-stay.js), one at a time, each read from the run itself (connect-state.js liveAt).
 *
 * The background run waits while another run holds the line, said once and kept as `waiting` with its door, then holds
 * the line itself. A run in a window holds the line only where this computer does not stay connected (windowRun), or
 * until a background comes to take it.
 *
 * Once the program was updated in place, a background run still running the copy before lets its line go at a quiet
 * moment and asks the system to start it again on the new copy (connect-stay.js movedTo, moveStarts, stayRestart): only
 * where the new copy starts, and once for that copy; where the system does not take it, this run holds the line again.
 */
import { LINE_SAYS } from './connect-line.js';
import { readState, changeEntry, liveAt, openDoor, claim } from './connect-state.js';
import { MACHINE_HANDOVER_MS, MACHINE_WATCH_MS } from './limits.js';
import { STAY_SAYS } from './connect-stay.js';

const iso = (ms) => new Date(ms).toISOString();

/**
 * The run the system starts: `o` = { host, hold(door) → holdLine's answer, say, signal, pause(), now?, moved?() }. It waits
 * while another run holds the line, then holds it with `hold`, again when it lost the line to a start beside it, until it
 * ends for good, `signal` aborts or an off ended it. A line that ended `yielded` (a new copy of the program to start in its
 * place) ends the run where `moved()` says the system took the start of the new copy, else it holds the line again.
 * → holdLine's answer.
 */
export async function backgroundRun(o) {
  const now = o.now ?? Date.now;
  let door = await openDoor();
  const since = iso(now()), offSince = () => readState()[o.host]?.offAt >= since;
  const unwait = () => changeEntry(o.host, (e) => { if (e.waiting?.token === door.token) delete e.waiting; });
  let result = { code: 0 }, told = false;
  for (; !o.signal.aborted && !offSince(); await o.pause()) {
    if (await liveAt(o.host, 'running')) {
      if (readState()[o.host]?.waiting?.token !== door.token) await claim(o.host, 'waiting', { token: door.token, door: door.door, pid: process.pid, since });
      if (!told) { told = true; o.say(LINE_SAYS.backgroundWaits); }
      continue;
    }
    unwait();
    result = await o.hold(door);
    if (result.yielded) {
      unwait();
      door.close();
      if (await o.moved?.()) return result;
      door = await openDoor();
      continue;
    }
    if (!result.held) break;
  }
  unwait();
  door.close();
  return result;
}

/**
 * A window of this copy of the program that finds the line held by a background run of another copy (`held.program`
 * not `o.program`, as after an update; a copy older than the mark keeps none): `o` = { host, held, program, stay: {
 * state() → connect-stay.js stayState's answer, restart() → whether the system took it }, say, settings? }. Once per copy
 * (kept as `moved` on the entry), and only where the system starts this copy for the background (the state says it is
 * set up as this copy would set it up), the system is asked to end that run and start the background again, which runs
 * this copy; the run before ends as at any end the system asks of it. → the run holding the line once the new background
 * holds it, else the one holding it then, with the command that moves it said in one line.
 */
export async function movedToThisCopy(o) {
  const S = { handOverMs: MACHINE_HANDOVER_MS, watchMs: MACHINE_WATCH_MS, ...o.settings };
  const pause = () => new Promise((done) => setTimeout(done, S.watchMs));
  const state = await o.stay.state();
  if (state.why || !state.on) return o.held;
  if ([STAY_SAYS.gone, STAY_SAYS.other].includes(state.said)) { o.say(LINE_SAYS.moveStayOn); return o.held; }
  if (readState()[o.host]?.moved === o.program) { o.say(LINE_SAYS.moveByHand); return o.held; }
  changeEntry(o.host, (e) => { e.moved = o.program; });
  o.say(LINE_SAYS.movingHere);
  if (await o.stay.restart()) {
    for (const until = Date.now() + S.handOverMs; Date.now() < until; await pause()) {
      const r = await liveAt(o.host, 'running');
      if (r?.background && r.program === o.program) return r;
    }
  }
  o.say(LINE_SAYS.moveByHand);
  return liveAt(o.host, 'running');
}

/**
 * A run in a window: `o` = { host, held (the run holding the line as it started, a background one, or null), stay
 * ({ on, well, start() } where this computer can stay connected, else null: `on` and `well` read as they are now, the
 * setup changing them), heldSetup() → true once she gave through the background's line, null when she stopped,
 * hold({ setup, handsOver, yieldsWhen }) → holdLine's answer for this window's own line, with the setup at a terminal
 * when `setup`, say, signal, settings?, holdFirst? }: `holdFirst`, as atelier connect again asks her for a new key on
 * this window's own line, holds the line before any background is started, and hands it over once her setup is done.
 *
 * Where this computer stays connected a window never holds the line once its setup is done: as it starts with nothing
 * holding the line it starts the background and gives through it; a setup that switched staying connected on hands
 * the line over before this window opens one; either way the window ends once the background holds the line, saying
 * whether it is connected yet. Only where the background does not come within handOverMs does the window hold the line
 * itself, saying so, and whether the system refused to start it; once a background waits to take the line, the window
 * lets it go at a quiet moment and ends as above. Ended by Ctrl-C or closed while it holds the line, it starts the
 * background on its way out, and says the background takes the line only where one waits or the system started it.
 * → { code, why? } as the line ended, or { code: 0, said } with the sentence its end is said with.
 */
export async function windowRun(o) {
  const S = { handOverMs: MACHINE_HANDOVER_MS, watchMs: MACHINE_WATCH_MS, ...o.settings };
  const stays = () => !!o.stay?.on && !!o.stay.well;
  const pause = () => new Promise((done) => setTimeout(done, S.watchMs));
  const stopped = () => !!o.signal?.aborted;
  /* The background, started when `start`, looked for until it holds the line: 'connected', 'holds' while its line is
   * not open yet, or null when it did not come within handOverMs. */
  async function background(start) {
    if (start && (await o.stay.start())?.started === false) return 'refused';
    let found = null;
    for (const until = Date.now() + S.handOverMs; Date.now() < until && !stopped(); await pause()) {
      const r = await liveAt(o.host, 'running');
      if (r?.background) { found = 'holds'; if (r.connected) return 'connected'; }
    }
    return found;
  }
  const endWith = (found) => ({ code: 0, said: found === 'connected' ? LINE_SAYS.staysConnected : LINE_SAYS.staysOpening });
  const notCome = (found) => o.say(found === 'refused' ? LINE_SAYS.notStarted : LINE_SAYS.notHandedOver);
  /* A background waiting to take the line where this computer stays connected. */
  const waits = async () => stays() && !!(await liveAt(o.host, 'waiting'));

  let held = o.held, given = false, tried = false;
  if (!held && stays() && !o.holdFirst) {
    tried = true;
    const found = await background(true);
    if (found && found !== 'refused') held = await liveAt(o.host, 'running');
    else if (stopped()) return { code: 0 };
    else notCome(found);
  }
  if (held?.background) {
    const gave = await o.heldSetup();
    if (!gave) return { code: 0 };
    if (await liveAt(o.host, 'running')) return endWith(await background(false));
    given = true;
  }
  for (;;) {
    const from = iso(Date.now());
    const result = await o.hold({ setup: !given, handsOver: tried ? undefined : stays, yieldsWhen: waits });
    given = true;
    if (result.yielded) return endWith(await background(false));
    if (result.handedOver) {
      tried = true;
      const found = await background(true);
      if (found && found !== 'refused') return endWith(found);
      if (stopped()) return { code: 0 };
      notCome(found);
      continue;
    }
    if (result.why) return result;
    const off = readState()[o.host]?.offAt >= from;
    if (off) return { code: 0, said: LINE_SAYS.disconnected };
    if (await liveAt(o.host, 'waiting')) return { code: 0, said: LINE_SAYS.handedOver };
    if (!stays()) return { code: 0, said: LINE_SAYS.disconnected };
    return { code: 0, said: (await o.stay.start())?.started === false ? LINE_SAYS.notStartedEnd : LINE_SAYS.handedOver };
  }
}
