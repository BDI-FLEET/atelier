/* atelier connect · ssh both ways through a private network this computer shares with her own computer, in place of the
 * line (machine-session.js tunnelRoadOf; the core's contract/machine-session.ts TunnelRoad). The network itself is not this
 * program's: she switches it on by whatever holds it here, and this program only finds this computer's address in it.
 *
 * It is there only while she switched it on for the host (connect-state.js tunnelAt), her computer named the network in the
 * joining's first frame, and an interface of a private network here (`utun…`) holds an address in the range it named
 * (tunnelAddress). Then her own ssh reaches her workspace by it: `atelier ssh-proxy --tunnel` asks the run at its door as
 * any other (her computer woken first, the key's agent held), is told where to dial, and joins its own input and output to a
 * plain connection there (tunnelled), whose bytes the run never carries; its connection to the run stands as long, so the
 * run counts it and ends it. And while she gives her whole computer, unpaused, this program's own sshd listens at that
 * address too, for her agent's commands (connect-sshd.js sessionRoad), the hello then saying `tunnel`. The line stays what
 * rings, wakes, vouches and says all else.
 */
import net from 'node:net';
import os from 'node:os';
import { MACHINE_TUNNEL_AGAIN_MS, MACHINE_TUNNEL_TRY_MS } from './limits.js';

/* The word of the hello that this machine's own sshd listens at its address in that network now. */
export const TUNNEL_CAN = 'tunnel';
/* What the name of a private network's interface begins with on macOS. */
const INTERFACE = 'utun';

export const TUNNEL_SAYS = Object.freeze({
  listens: (ms) => `tunnel: its sshd listens, started in ${ms} ms`,
  over: (why, open) => `tunnel: its sshd ended with ${open} open, ${why}: a command sent through it runs nowhere else`,
  down: (why) => `tunnel: nothing listens, ${why}: no command comes through it`,
  arrived: (id) => `tunnel ${id}: a connection arrived from the network's far end`,
  stranger: (id) => `tunnel ${id}: a connection arrived from elsewhere, which is let into nothing`,
  signedIn: (id, ms) => `tunnel ${id}: signed in after ${ms} ms`,
  connectionOver: (id, ms) => `tunnel ${id}: over after ${ms} ms`,
  apart: 'no joining stands',
  notGiven: 'this whole computer is not given now',
  off: 'it is switched off',
  noNetwork: 'your computer named no private network',
  noAddress: 'this computer has no address in that network',
  moved: 'this computer\'s address there changed',
  stopped: 'it stopped by itself',
  notStarted: 'sshd did not start at this computer\'s address there',
  notOpen: 'no way into your computer through your private network now: connect that network, see that atelier connect tunnel is on and that you have not paused, then try again',
  older: 'the atelier connect that holds this computer\'s line knows no way through your private network: update the Atelier app',
  ownOnly: 'your private network leads to your own computer alone, never to a room\'s',
  noAnswer: 'your computer did not answer through your private network: is that network connected?',
  on: 'ssh between this computer and your own computer may go through the private network the two share now. While you give your agent this whole computer, its commands come in at this computer\'s own address there, and at no other. atelier connect tunnel off ends it.',
  turnedOff: 'Nothing goes through your private network any more, and nothing listens there.',
  wasOff: 'Nothing went through your private network.',
  atTerminal: 'this is switched on only by a person at a terminal on this computer, so nothing changed: type atelier connect tunnel on there',
  status: (on, at) => `Your private network: ${!on ? 'not used. atelier connect tunnel on switches it on.' : at ? `used, your agent's commands may come in at ${at}. atelier connect tunnel off ends it.` : 'switched on, nothing listens there now. atelier connect tunnel off ends it.'}`,
});

/* This computer's own address in `range` ({ address, length }) on a private network's interface, or null: never one of any
 * other interface, whatever range her computer names. */
export function tunnelAddress({ address, length }, interfaces = os.networkInterfaces) {
  const range = new net.BlockList();
  range.addSubnet(address, length);
  let all = {};
  try { all = interfaces(); } catch {}
  return Object.entries(all).filter(([name]) => name.startsWith(INTERFACE)).flatMap(([, held]) => held).find((a) => a.family === 'IPv4' && range.check(a.address))?.address ?? null;
}

/**
 * `input` and `output` joined to a plain connection to `up` ({ host, port }) until either ends: → { over, end() }, `over`
 * { } once it ended, or { err } where nothing answered there. Her computer takes one only once it read this machine's hello, so one ended before
 * a first byte is dialled again until MACHINE_TUNNEL_TRY_MS passed, what `input` said meanwhile said again. `heard()` is told
 * at the first byte.
 */
export function tunnelled({ up, input, output, heard = () => {} }) {
  const until = Date.now() + MACHINE_TUNNEL_TRY_MS, said = [];
  let socket = null, answered = false, ended = false, done;
  const over = new Promise((r) => { done = r; });
  const keep = (d) => { said.push(d); socket.write(d); };
  const end = () => { ended = true; socket.destroy(); };
  function dial() {
    if (ended) { done({}); return; }
    const s = socket = net.connect({ host: up.host, port: up.port, noDelay: true });
    const late = setTimeout(() => s.destroy(), MACHINE_TUNNEL_TRY_MS);
    s.once('connect', () => clearTimeout(late));
    s.on('error', () => {});
    for (const d of said) s.write(d);
    s.once('data', (first) => {
      answered = true;
      heard();
      input.off('data', keep);
      input.off('end', end);
      output.write(first);
      s.pipe(output, { end: false });
      input.pipe(s);
    });
    s.once('close', () => {
      clearTimeout(late);
      if (answered || ended) done({}); else if (Date.now() < until) setTimeout(dial, MACHINE_TUNNEL_AGAIN_MS); else done({ err: TUNNEL_SAYS.noAnswer });
    });
  }
  dial();
  input.on('data', keep);
  input.once('end', end);
  return { over, end };
}
