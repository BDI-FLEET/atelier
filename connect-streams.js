/* atelier connect · the session road's streams on this machine (machine-session.js; the core's contract/machine-session.ts
 * MachineStream): each stream her computer opens is one connection of this program to its own sshd's loopback port
 * (connect-sshd.js), its bytes carried both ways as stream frames on the sealed joining. A stream opens only while `may()`
 * says nothing against it, else its close carries that sentence. Bytes go out in frames of at most the lower of the two
 * ends' chunkBytes, and never more than her computer's windowBytes in flight unacknowledged: past it this side stops
 * reading its connection until acks come, so a slow side holds the other back. What comes in is held to this side's
 * own end: a frame past its chunkBytes, more than its windowBytes sent and not yet acknowledged, an ack of more than is
 * in flight, a frame of a stream not open, an open past its streams or of an id open already each close that stream
 * alone, said in the log; the joining and its other streams go on. Each byte passed on to the connection is acknowledged
 * once the system took it. A stream whose connection ended is closed once all it sent was acknowledged; one her computer
 * closed has its connection ended once what was written to it went. The same streams carry the ones this machine opens up
 * to her workspace (connect-workspace.js, `up`), each one connection of a program here to this run's door. A lane (machine-session.js
 * LANE_TO) rides none of this: laneOpening reads the one line it begins with, and its bytes go as they are.
 */
import crypto from 'node:crypto';
import { STREAM_ID } from './machine-session.js';
import { MACHINE_SSH_SAID_BYTES, MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_WORKSPACE_STREAMS, MACHINE_WORKSPACE_WINDOW_BYTES } from './limits.js';

export const STREAMS_SAYS = Object.freeze({
  notAStream: 'a stream frame dropped: it names no stream',
  notOpen: 'a stream ended: a frame of a stream not open',
  twice: 'a stream ended: it was opened twice',
  tooMany: 'a stream ended as it opened: as many open as this computer takes',
  tooLarge: 'a stream ended: a frame larger than this computer takes',
  overWindow: 'a stream ended: more sent to this computer than it acknowledged',
  overAck: 'a stream ended: an ack of more than was sent',
  notAFrame: 'a stream ended: a frame that is none of open, data, ack or close',
  noConnection: 'a stream ended as it opened: no session server to connect to now',
});

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const isCount = (v) => Number.isSafeInteger(v) && v > 0;

/* A computer's bounds for streams up to its workspace (WorkspaceStreams) as both ends hold them, where each is a whole number
 * above 0 within this program's own; else null. Where it says it takes a wider window (`windowMostBytes`), the lower of that
 * and this program's own is the window, and `taken` what the hello answers (WorkspaceTaken). */
export function workspaceBoundsOf(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || !['chunkBytes', 'windowBytes', 'streams'].every((k) => isCount(b[k]))) return null;
  if (b.chunkBytes > MACHINE_STREAM_CHUNK_BYTES || b.windowBytes > MACHINE_STREAM_WINDOW_BYTES || b.streams > MACHINE_WORKSPACE_STREAMS || b.windowBytes < b.chunkBytes) return null;
  const bounds = { chunkBytes: b.chunkBytes, windowBytes: b.windowBytes, streams: b.streams };
  if (!isCount(b.windowMostBytes) || b.windowMostBytes < b.windowBytes) return bounds;
  const windowBytes = Math.min(b.windowMostBytes, MACHINE_WORKSPACE_WINDOW_BYTES);
  return { ...bounds, windowBytes, taken: { windowBytes } };
}

/* A computer's bounds for her verbs (VerbStreams), read the same but at its `windowBytes` alone, since the hello answers no
 * wider window for them, with the longest line it takes; else null. */
export function verbBoundsOf(b) {
  const bounds = workspaceBoundsOf(b && { ...b, windowMostBytes: undefined });
  return bounds && isCount(b.lineBytes) ? { ...bounds, lineBytes: b.lineBytes } : null;
}

/* The one line her computer opens `lane` with, { ok: true } or { refused }, what came after it left on the lane's output,
 * which is held from then on; null where no whole line came. */
export function laneOpening(lane) {
  return new Promise((done) => {
    let head = Buffer.alloc(0);
    const over = (said) => { lane.off('close', gone); lane.stdout.off('data', heard); lane.stdout.pause(); done(said); };
    const gone = () => over(null);
    const heard = (chunk) => {
      head = Buffer.concat([head, chunk]);
      const nl = head.indexOf(0x0a);
      if (nl < 0) { if (head.length > MACHINE_SSH_SAID_BYTES) over(null); return; }
      let said = null;
      try { said = JSON.parse(head.subarray(0, nl).toString('utf8')); } catch {}
      over(said);
      if (head.length > nl + 1) lane.stdout.unshift(head.subarray(nl + 1));
    };
    lane.stdout.on('data', heard);
    lane.once('close', gone);
  });
}

/**
 * The streams of one joining: `send(frame)` up the joining, `connect()` a new connection to the loopback port or null
 * where none is to be had, `own` and `peer` the two ends' { chunkBytes, windowBytes, streams }, `may()` a sentence that
 * refuses an open or null, `log(line)`, `closed()` told after each stream ended. → { heard(frame), size(), ids(), has(id), up(socket,
 * o), drop(id), closeAll(), end() }.
 */
export function streamsOf({ send, connect, own, peer, may, log, closed = () => {} }) {
  const open = new Map(), chunk = Math.min(own.chunkBytes, peer.chunkBytes);

  /* A stream ended here: its connection ended, at once where `why` names a fault, else once what was written to it went;
   * its close said where `say`, why in the log where there is one. */
  function close(id, { why, refused, say = true } = {}) {
    const s = open.get(id);
    if (s) { open.delete(id); if (why) s.socket.destroy(); else s.socket.end(); }
    if (say) send({ stream: id, close: true, ...(refused ? { refused } : {}) });
    if (why) log(why);
    if (s) closed();
  }

  /* What waits to go out sent as far as the window lets it; the connection read again once nothing waits; its close said
   * once its connection ended and everything sent was acknowledged, so no ack ever comes for a stream closed. */
  function flush(id) {
    const s = open.get(id);
    if (!s) return;
    while (s.pending.length && s.inFlight < peer.windowBytes) {
      const head = s.pending[0], n = Math.min(chunk, peer.windowBytes - s.inFlight, head.length);
      send({ stream: id, data: head.subarray(0, n).toString('base64') });
      s.inFlight += n;
      if (n === head.length) s.pending.shift(); else s.pending[0] = head.subarray(n);
    }
    if (s.pending.length) s.socket.pause();
    else if (s.ending) { if (s.inFlight === 0) close(id); }
    else s.socket.resume();
  }

  /* A stream under `id` held for `socket`; `first()` told before the first bytes are written to it, `refused(why)` where
   * her computer's close carries a sentence. */
  function track(id, socket, { first = null, refused = null } = {}) {
    const s = { socket, pending: [], inFlight: 0, held: 0, ending: false, first, refused };
    open.set(id, s);
    socket.on('data', (b) => { s.pending.push(b); flush(id); });
    socket.on('end', () => { s.ending = true; flush(id); });
    socket.on('error', () => {});
    socket.on('close', () => { if (open.get(id) === s) { s.ending = true; flush(id); } });
  }

  function opened(id) {
    if (open.has(id)) { close(id, { why: STREAMS_SAYS.twice }); return; }
    if (open.size >= own.streams) { close(id, { why: STREAMS_SAYS.tooMany }); return; }
    const refused = may();
    if (refused) { close(id, { refused }); return; }
    const socket = connect();
    if (!socket) { close(id, { why: STREAMS_SAYS.noConnection }); return; }
    track(id, socket);
  }

  function data(id, s, text) {
    const bytes = typeof text === 'string' && BASE64.test(text) ? Buffer.from(text, 'base64') : null;
    if (!bytes || !bytes.length || bytes.length > own.chunkBytes) { close(id, { why: STREAMS_SAYS.tooLarge }); return; }
    s.held += bytes.length;
    if (s.held > own.windowBytes) { close(id, { why: STREAMS_SAYS.overWindow }); return; }
    if (s.first) { const first = s.first; s.first = null; first(); }
    s.socket.write(bytes, () => {
      if (open.get(id) !== s) return;
      s.held -= bytes.length;
      send({ stream: id, ack: bytes.length });
    });
  }

  return {
    heard(f) {
      const id = f?.stream;
      if (typeof id !== 'string' || !STREAM_ID.test(id)) { log(STREAMS_SAYS.notAStream); return; }
      if (f.open === true) { opened(id); return; }
      const s = open.get(id);
      if (f.close === true) { if (s) { if (typeof f.refused === 'string') s.refused?.(f.refused); close(id, { say: false }); } return; }
      if (!s) { close(id, { why: STREAMS_SAYS.notOpen }); return; }
      if ('data' in f) data(id, s, f.data);
      else if ('ack' in f) {
        if (!isCount(f.ack) || f.ack > s.inFlight) { close(id, { why: STREAMS_SAYS.overAck }); return; }
        s.inFlight -= f.ack;
        flush(id);
      } else close(id, { why: STREAMS_SAYS.notAFrame });
    },
    size: () => open.size,
    ids: () => [...open.keys()],
    has: (id) => open.has(id),
    /* A stream this machine opens up for `socket`, to `to`, under an id made here at random: its open said; `first` and
     * `refused` as `track` takes them. → its id, or null past the streams her computer takes. */
    up(socket, { to, first, refused }) {
      if (open.size >= peer.streams) return null;
      let id;
      do id = `st-${crypto.randomBytes(16).toString('hex')}`; while (open.has(id));
      track(id, socket, { first, refused });
      send({ stream: id, open: true, to });
      return id;
    },
    /* One stream closed here, its close said. */
    drop(id) { close(id); },
    /* Every stream closed, each close said: the session server they reached is ending. */
    closeAll() { for (const id of [...open.keys()]) close(id); },
    /* Every stream ended with nothing said: the joining they rode is gone. */
    end() { for (const id of [...open.keys()]) close(id, { say: false }); },
  };
}
