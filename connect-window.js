/* atelier connect · which run holds this machine's line: the run in a window, or the run the system starts to keep this
 * computer connected (connect-stay.js), one at a time, each read from the run itself (connect-state.js liveAt).
 *
 * The background run waits while another run holds the line, said once and kept as `waiting` with its door, then holds
 * the line itself. A run in a window, where the background holds the line, gives through it (the setup at a terminal)
 * and leaves it the line; else it holds the line itself.
 */
import { LINE_SAYS } from './connect-line.js';
import { readState, changeEntry, liveAt, openDoor, claim } from './connect-state.js';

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
 * A run in a window: `o` = { host, held (the run holding the line as it started, a background one, or null),
 * heldSetup() → true once she gave through the background's line, null when she stopped, hold({ setup }) → holdLine's
 * answer for this window's own line, with the setup at a terminal when `setup`, now? }. → { code, why? } as the line
 * ended, or { code: 0, said } with the sentence its end is said with.
 */
export async function windowRun(o) {
  const now = o.now ?? Date.now;
  let given = false;
  if (o.held?.background) {
    const gave = await o.heldSetup();
    if (!gave) return { code: 0 };
    if (await liveAt(o.host, 'running')) return { code: 0, said: LINE_SAYS.backgroundHolds };
    given = true;
  }
  const from = iso(now());
  const result = await o.hold({ setup: !given });
  if (result.why) return result;
  return { code: 0, said: (await liveAt(o.host, 'waiting')) && !(readState()[o.host]?.offAt >= from) ? LINE_SAYS.handedOver : LINE_SAYS.disconnected };
}
