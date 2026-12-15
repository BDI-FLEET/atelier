/* atelier connect · which run holds this machine's line: the run in a window, or the run the system starts to keep this
 * computer connected (connect-stay.js), one at a time, each read from the run itself (connect-state.js liveAt).
 *
 * The background run waits while another run holds the line, said once and kept as `waiting` with its door, then holds
 * the line itself. A run in a window holds the line only where this computer does not stay connected (windowRun).
 */
import { LINE_SAYS } from './connect-line.js';
import { readState, changeEntry, liveAt, openDoor, claim } from './connect-state.js';
import { MACHINE_HANDOVER_MS, MACHINE_WATCH_MS } from './limits.js';

const iso = (ms) => new Date(ms).toISOString();

/**
 * The run the system starts: `o` = { host, hold(door) → holdLine's answer, say, signal, pause(), now? }. It waits while
 * another run holds the line, then holds it with `hold`, again when it lost the line to a start beside it, until it ends
 * for good, `signal` aborts or an off ended it. → holdLine's answer.
 */
export async function backgroundRun(o) {
  const now = o.now ?? Date.now;
  const door = await openDoor(), since = iso(now()), offSince = () => readState()[o.host]?.offAt >= since;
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
    if (!result.held) break;
  }
  unwait();
  door.close();
  return result;
}

/**
 * A run in a window: `o` = { host, held (the run holding the line as it started, a background one, or null), stay
 * ({ on, well, start() } where this computer can stay connected, else null: `on` and `well` read as they are now, the
 * setup changing them), heldSetup() → true once she gave through the background's line, null when she stopped,
 * hold({ setup, handsOver }) → holdLine's answer for this window's own line, with the setup at a terminal when `setup`,
 * say, signal, settings? }.
 *
 * Where this computer stays connected a window never holds the line once its setup is done: as it starts with nothing
 * holding the line it starts the background and gives through it; a setup that switched staying connected on hands
 * the line over before this window opens one; either way the window ends once the background holds the line, saying
 * whether it is connected yet. Only where the background does not come within handOverMs does the window hold the line
 * itself, saying so; ended then by Ctrl-C or closed, it starts the background on its way out. → { code, why? } as the
 * line ended, or { code: 0, said } with the sentence its end is said with.
 */
export async function windowRun(o) {
  const S = { handOverMs: MACHINE_HANDOVER_MS, watchMs: MACHINE_WATCH_MS, ...o.settings };
  const stays = () => !!o.stay?.on && !!o.stay.well;
  const pause = () => new Promise((done) => setTimeout(done, S.watchMs));
  const stopped = () => !!o.signal?.aborted;
  /* The background, started when `start`, looked for until it holds the line: 'connected', 'holds' while its line is
   * not open yet, or null when it did not come within handOverMs. */
  async function background(start) {
    if (start) await o.stay.start();
    let found = null;
    for (const until = Date.now() + S.handOverMs; Date.now() < until && !stopped(); await pause()) {
      const r = await liveAt(o.host, 'running');
      if (r?.background) { found = 'holds'; if (r.connected) return 'connected'; }
    }
    return found;
  }
  const endWith = (found) => ({ code: 0, said: found === 'connected' ? LINE_SAYS.staysConnected : LINE_SAYS.staysOpening });

  let held = o.held, given = false, tried = false;
  if (!held && stays()) {
    tried = true;
    if (await background(true)) held = await liveAt(o.host, 'running');
    else if (stopped()) return { code: 0 };
    else o.say(LINE_SAYS.notHandedOver);
  }
  if (held?.background) {
    const gave = await o.heldSetup();
    if (!gave) return { code: 0 };
    if (await liveAt(o.host, 'running')) return endWith(await background(false));
    given = true;
  }
  for (;;) {
    const from = iso(Date.now());
    const result = await o.hold({ setup: !given, handsOver: tried ? undefined : stays });
    given = true;
    if (result.handedOver) {
      tried = true;
      const found = await background(true);
      if (found) return endWith(found);
      if (stopped()) return { code: 0 };
      o.say(LINE_SAYS.notHandedOver);
      continue;
    }
    if (result.why) return result;
    const off = readState()[o.host]?.offAt >= from;
    if (!off && stays()) await o.stay.start();
    return { code: 0, said: !off && (stays() || await liveAt(o.host, 'waiting')) ? LINE_SAYS.handedOver : LINE_SAYS.disconnected };
  }
}
