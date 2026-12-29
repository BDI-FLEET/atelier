/* atelier connect · guest lines: the lines this machine rings to the computers of rooms she is a member of, each to one
 * such computer and beside her own line (connect-line.js), so a shell of hers reaches that room's workspace
 * (connect-workspace.js, `atelier ssh <room>`).
 *
 * A guest line is one way: it carries streams this machine opens and nothing else. Of what comes down it, it takes the
 * first frame, { n, joined: { workspace, graceMs? } }, of which it reads the bounds and the workspace's door in `workspace`
 * and the grace, and the frames of the streams it opened itself. Anything else, a frame that asks to run, read, answer or
 * say anything, a second first frame or a stream that computer opens, is answered with one refusal and one line in the log;
 * past `refusedMost` of them, or at a frame longer than one may be, the line is ended. No frame is handed on to any other
 * part of the program: this file imports none that runs, reads or asks, and what it is handed (guestLines) opens the line's
 * own ssh, keeps that computer's keys and logs.
 *
 * What a line is comes from the bell this machine rang (machine-line.js MACHINES_ROUTES guest), never from a word of the
 * far side: POST <door>/guest { machine, computer }, `computer` the label she named, answered as her own bell is:
 * { computer: 'apart' }, { computer: 'joined', joining, vouch }, { alive }, { closed } last. The vouch is checked as her
 * own computer's is, but only one of the kind VOUCH_MEMBER is taken, and never one for her own computer; its host key is
 * the one the line's ssh takes.
 *
 * A computer awake is joined soon after its bell; one not joined by `wakeAfterMs` is asked awake once (POST <door>/wake
 * { computer }), and the line waits as long as the door says it may take. A wake the door counts as one too many (429) says
 * nothing of whether that computer is awake and only slow: the line waits out its own time for it, then says so. The door says
 * to try again where it has no room for a bell now: it is rung again until the line's time is over.
 *
 * Which computer a label leads to is the server's to say, and it changes as rooms are made and renamed. A line asked for by
 * a program that enters (`ready` with `enters`) goes to the computer that label led to before, or is refused once, before any
 * ssh of it starts, where it leads to another; the next one that enters is let in.
 *
 * A line is opened by the first program that asks for its computer and shared by those after it; it ends once no stream
 * was open for its grace, when its bell or its ssh ends, or with the run, and is never opened again by itself.
 */
import { checkVouch, isDoorRefusal, machinesPathOf, JOINING_ID, MACHINES_DOOR_SAYS, MACHINES_ROUTES, VOUCH_MEMBER, VOUCH_MEMBER_SAYS } from './machine-line.js';
import { STREAM_ID, STREAM_TO, workspaceDoorOf } from './machine-session.js';
import { streamsOf, workspaceBoundsOf } from './connect-streams.js';
import { outsideLine } from './terminal-select.js';
import {
  MACHINE_GUEST_AGAIN_MS, MACHINE_GUEST_GRACE_MS, MACHINE_GUEST_JOIN_MS, MACHINE_GUEST_LABEL_CHARS, MACHINE_GUEST_LINES, MACHINE_GUEST_REFUSED, MACHINE_GUEST_WAKE_AFTER_MS,
  MACHINE_WAKE_JOIN_MS, MACHINE_WAKE_MAX_MS, SAID_HOST_CHARS, SAID_NAME_CHARS,
} from './limits.js';

/* The settings a guest line holds to, each named in limits.js. */
export const GUEST_SETTINGS = Object.freeze({ graceMs: MACHINE_GUEST_GRACE_MS, joinMs: MACHINE_GUEST_JOIN_MS, wakeAfterMs: MACHINE_GUEST_WAKE_AFTER_MS, wakeJoinMs: MACHINE_WAKE_JOIN_MS,
  againMs: MACHINE_GUEST_AGAIN_MS, lines: MACHINE_GUEST_LINES, refusedMost: MACHINE_GUEST_REFUSED });

/* A computer's label as `atelier computers` prints it. */
const isLabel = (name) => typeof name === 'string' && name.length <= MACHINE_GUEST_LABEL_CHARS && /^[a-z0-9][a-z0-9-]*$/.test(name);
/* A computer's id as a vouch names it. */
export const GUEST_COMPUTER = /^computer:([a-z0-9][a-z0-9-]*)$/;

export const GUEST_SAYS = Object.freeze({
  oneWay: 'this line carries only the shells this machine opens: nothing is run, read, asked or answered here',
  waking: (name) => `waking ${name}'s computer: this goes on once it is up`,
  entering: (name) => `you are entering ${name}'s computer, which the room's other members share`,
  moved: (name) => `${name} now leads to another room's computer than before, so nothing was opened: type the command again to enter it; atelier computers shows your rooms`,
  noRoom: (name) => `no room of yours called ${outsideLine(name, SAID_NAME_CHARS)} has a computer you may enter: only a member of both the room and the company its computer belongs to may. atelier computers says which take atelier ssh, and a command to run goes after --`,
  notMember: (name) => `you are not a member of the room ${name}, so its computer opens no shell for you`,
  notAtCompany: (name) => `the computer of ${name} belongs to a company you are not a member of, so it opens no shell for you`,
  otherCompany: (name) => `the room ${name} is not of the company its computer belongs to, so that computer opens no shell for its members`,
  own: (name) => `${name} is your own computer: type atelier ssh with no name`,
  anothers: (name) => `${name} is the computer of a person's own chat, which opens shells for that person alone`,
  notYet: (name) => `the computer of ${name} does not take shells yet`,
  older: 'a shell in a room\'s computer needs a newer Atelier on the server',
  notConnected: 'this computer is not connected now: open the Atelier app and press Connect, then try again',
  notAnswered: 'your atelier does not answer now: try again in a moment',
  busy: 'your atelier takes no more lines at this moment: try again in a moment',
  tooManyLines: (most) => `${most} rooms' computers are reached already: close the shells into one and try again`,
  tooMany: (name, most) => `${most} shells into the computer of ${name} are open already: close one and try again`,
  wokenOften: (name) => `computers were woken from this one as often as they may be in an hour: try again later, or write in the room, which wakes the computer of ${name} too`,
  notWoken: (name) => `the computer of ${name} could not be started now: try again in a moment`,
  noAnswer: (name) => `the computer of ${name} was not up in time, so nothing was opened: try again in a moment`,
  notProved: (name, why) => `the computer of ${name} did not prove itself to this one, so nothing was opened: ${why}`,
  ended: (name) => `the line to the computer of ${name} ended: try again`,
  closed: (name, said) => `the computer of ${name} was not reached: ${said}`,
});

/* What the machine says of a vouch a guest line does not take, by the check that failed (machine-line.js checkVouch). */
export const GUEST_VOUCH_SAYS = Object.freeze({
  notAVouch: 'what came with it is not the system\'s vouch for a room\'s computer to a member',
  unsigned: 'its vouch does not check with the system\'s key this computer kept',
  otherWords: 'its vouch\'s stamp is for other words than the ones it came with',
  otherPerson: 'its vouch is aimed at someone other than the person this computer is signed in as',
  expired: 'its vouch has expired',
  notComputer: 'its vouch is not a computer\'s own word',
  notHostKey: 'its vouch names no key of a computer',
});

/* What she reads of a refusal that speaks of her own computer, or of a person named, by the sentence it came in; the door's
 * sentences that already say it to her are passed on as they are. */
const SAID = new Map([[MACHINES_DOOR_SAYS.noRoom, GUEST_SAYS.noRoom], [VOUCH_MEMBER_SAYS.notInRoom, GUEST_SAYS.notMember], [VOUCH_MEMBER_SAYS.notAtCompany, GUEST_SAYS.notAtCompany],
  [VOUCH_MEMBER_SAYS.company, GUEST_SAYS.otherCompany], [VOUCH_MEMBER_SAYS.own, GUEST_SAYS.anothers], [MACHINES_DOOR_SAYS.notTaken, GUEST_SAYS.notYet],
  [MACHINES_DOOR_SAYS.wokenOften, GUEST_SAYS.wokenOften], [MACHINES_DOOR_SAYS.notWoken, GUEST_SAYS.notWoken], [MACHINES_DOOR_SAYS.noLine, GUEST_SAYS.ended],
  ...[MACHINES_DOOR_SAYS.tooManyGuests, MACHINES_DOOR_SAYS.roomWokenOften].map((said) => [said, () => said])]);
const saidOf = (name, why) => SAID.get(why)?.(name) ?? GUEST_SAYS.closed(name, outsideLine(why, SAID_HOST_CHARS));
/* The door's refusals of a bell that pass by themselves. */
const AGAIN = new Set([MACHINES_DOOR_SAYS.tooSoon, MACHINES_DOOR_SAYS.busy, MACHINES_DOOR_SAYS.full]);

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* Why an ask of the door answered with anything but 200 opens nothing, and whether it passes by itself: a door without the
 * route (404) is an older one. */
async function doorRefused(res, name) {
  let body = null;
  try { body = await res.json(); } catch {}
  if (res.status === 404) return { why: GUEST_SAYS.older };
  if (res.status === 401) return { why: GUEST_SAYS.notConnected };
  if (!isDoorRefusal(body)) return { why: GUEST_SAYS.notAnswered };
  return AGAIN.has(body.refused) ? { why: GUEST_SAYS.busy, again: true } : { why: saidOf(name, body.refused) };
}

/* The JSON objects a bell's answer holds, one a line. */
async function* bellFrames(res) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
      let f = null;
      try { f = JSON.parse(buf.slice(0, nl)); } catch {}
      buf = buf.slice(nl + 1);
      if (isObject(f)) yield f;
    }
  }
}

/**
 * The guest lines of one run: `o` = { host, session, person, machine, key(), door(), own(), now(), marginMs, open({ joining, hostKey }),
 * keep(computer, { name, key, door }), moved(name, computer), log(did, why), settings? }: `key` the kernel's key the run holds, or null before it has one, `door`
 * the machines' door's path, `own` the id of her own computer or null, `open` the line's ssh started against `hostKey`: →
 * { why } or the joining (connect-ssh.js sealedJoining) with `over()`, told once its first frame came, `keep` that computer's
 * keys kept (connect-workspace.js keepGuest), `moved` that label kept as that computer's, → whether it was another's
 * (guestEntered). → { ready(name, { waking?, enters? }), up(name, socket, { first, refused }), busy(), end() }.
 */
export function guestLines(o) {
  const S = { ...GUEST_SETTINGS, ...o.settings }, lines = new Map();
  let over = false;

  /* The line to the computer labelled `name`: `ready` resolves with { refused }, or itself once that computer's first
   * frame was taken. */
  function lineTo(name) {
    const stop = new AbortController(), opened = new Set(), toTell = new Set();
    let vouched = null, joining = null, streams = null, ended = null, refusals = 0, graceMs = S.graceMs, woken = false, entering = false, late = GUEST_SAYS.noAnswer(name), timer = null, wakeTimer = null, settle;
    const line = { ready: new Promise((done) => { settle = done; }), computer: null, user: null, ring, tellWaking, enters: () => { entering = true; }, up, rest, close };
    /* The longest the line waits for that computer's first frame, from now: past it, `late` is said. */
    const within = (ms) => { clearTimeout(timer); timer = setTimeout(() => close(late), ms); };
    within(S.joinMs);

    function close(refused = GUEST_SAYS.ended(name)) {
      ended ??= (async () => {
        clearTimeout(timer);
        clearTimeout(wakeTimer);
        lines.delete(name);
        settle({ refused });
        stop.abort();
        streams?.end();
        if (line.computer) o.log('guest-closed', name);
        await joining?.end();
      })();
      return ended;
    }
    /* The line let go once no stream was open for its grace, counted again from now. */
    function rest() {
      if (ended || !streams || streams.size() > 0) return;
      clearTimeout(timer);
      timer = setTimeout(() => close(), graceMs);
    }
    /* What the far side sent that no guest line takes: one line of the log, and the line ended past the most of them. */
    function refuse(f) {
      const what = outsideLine(Object.keys(f).find((k) => k !== 'n') ?? '', SAID_NAME_CHARS);
      o.log('refused', `the computer of ${name} sent ${what || 'nothing known'} on a line that takes only the shells opened here`);
      if (++refusals > S.refusedMost) void close();
    }

    function heard(f) {
      if ('stream' in f) {
        const mine = opened.has(f.stream);
        if (!mine || 'open' in f) {
          if (!mine && typeof f.stream === 'string' && STREAM_ID.test(f.stream)) joining.send({ stream: f.stream, close: true });
          refuse(f);
        } else if (streams.has(f.stream)) streams.heard(f);
        return;
      }
      if (!streams && isObject(f.joined) && Number.isInteger(f.n)) { joined(f); return; }
      if (Number.isInteger(f.n)) joining.send({ n: f.n, refused: GUEST_SAYS.oneWay });
      refuse(f);
    }

    /* The first frame: the bounds and the door of the workspace streams go to, the grace, and nothing else of it read. */
    function joined(f) {
      const bounds = workspaceBoundsOf(f.joined.workspace), door = workspaceDoorOf(f.joined.workspace), theirs = f.joined.graceMs;
      if (!bounds || !door) { joining.send({ n: f.n, refused: GUEST_SAYS.notYet(name) }); void close(GUEST_SAYS.notYet(name)); return; }
      try { o.keep(vouched.computer, { name, key: vouched.key, door }); } catch { void close(); return; }
      if (Number.isSafeInteger(theirs) && theirs > 0) graceMs = Math.min(graceMs, theirs);
      streams = streamsOf({ send: (s) => joining.send(s), connect: () => null, own: bounds, peer: bounds, may: () => GUEST_SAYS.oneWay, log: (why) => o.log('refused', `${name}: ${why}`), closed: rest });
      line.computer = vouched.computer;
      line.user = door.user;
      line.streams = bounds.streams;
      joining.send({ n: f.n, hello: { can: [STREAM_TO[0]], on: [], ...(bounds.taken ? { workspace: bounds.taken } : {}) } });
      o.log('guest-opened', name);
      rest();
      settle(line);
    }

    /* A stream opened up for `socket`, which that computer answers: → {} or { refused }. Once its program ended, the stream
     * waits its grace for that computer to acknowledge what was sent, then is closed: a computer that never does holds no line. */
    function up(socket, { first, refused }) {
      if (ended || socket.destroyed) return { refused: GUEST_SAYS.ended(name) };
      const id = streams.up(socket, { to: STREAM_TO[0], first, refused });
      if (!id) return { refused: GUEST_SAYS.tooMany(name, line.streams) };
      opened.add(id);
      clearTimeout(timer);
      const left = () => { setTimeout(() => { if (streams.has(id)) streams.drop(id); }, graceMs).unref?.(); };
      socket.once('end', left);
      socket.once('close', left);
      return {};
    }

    /* The joining the bell said: its vouch checked, then its ssh started against the vouched key alone. */
    async function join({ joining: id, vouch }) {
      if (vouched || typeof id !== 'string' || !JOINING_ID.test(id)) return;
      const v = checkVouch(vouch, { key: o.key(), person: o.person, pinned: null, now: o.now(), marginMs: o.marginMs, kind: VOUCH_MEMBER, says: GUEST_VOUCH_SAYS });
      const why = v.why ?? (GUEST_COMPUTER.test(v.computer) ? null : GUEST_VOUCH_SAYS.notComputer);
      if (why) { void close(GUEST_SAYS.notProved(name, why)); return; }
      if (v.computer === o.own()) { void close(GUEST_SAYS.own(name)); return; }
      const elsewhere = entering ? movedTo(name, v.computer) : null;
      if (elsewhere) { void close(elsewhere); return; }
      vouched = v;
      late = GUEST_SAYS.noAnswer(name);
      clearTimeout(wakeTimer);
      const j = await o.open({ joining: id, hostKey: v.key }).catch(() => ({ why: GUEST_SAYS.ended(name) }));
      if (j.why) { void close(j.why); return; }
      if (ended) { await j.end(); return; }
      joining = j;
      void j.ended.then(() => close());
      let first = true;
      try {
        for await (const f of j.frames) {
          if (first) { first = false; j.over(); }
          if (ended) break;
          heard(f);
        }
      } catch {}
      await close();
    }

    const ask = (route, body) => fetch(`${o.host}${machinesPathOf(o.door(), route)}`, { method: MACHINES_ROUTES[route].method, signal: stop.signal,
      headers: { authorization: `Session ${o.session}`, accept: 'application/x-ndjson, application/json', 'content-type': 'application/json' }, body: JSON.stringify(body) });

    /* Told, now or once it is so, that the door is waking that computer. */
    function tellWaking(told) { if (woken) told(); else toTell.add(told); }
    /* That computer asked awake over the bell held: the line waits as long as the door says it may take, for
     * the rest of its own time where the door wakes it no more this hour, or ends with why not. */
    async function wake() {
      let refused = GUEST_SAYS.notAnswered;
      try {
        const res = await ask('wake', { computer: name });
        if (res.status === 200) {
          const { withinMs } = await res.json();
          if (Number.isSafeInteger(withinMs) && withinMs >= 0) {
            if (ended || vouched) return;
            woken = true;
            within(Math.min(withinMs, MACHINE_WAKE_MAX_MS) + S.wakeJoinMs);
            for (const told of toTell) told();
            return;
          }
        } else refused = (await doorRefused(res, name)).why;
        if (res.status === 429) { if (!vouched) late = refused; return; }
      } catch {}
      if (!vouched) await close(refused);
    }

    /* One bell, held until it ends: → { why, again? }. */
    async function rung() {
      const res = await ask('guest', { machine: o.machine, computer: name });
      if (res.status !== 200) return doorRefused(res, name);
      wakeTimer = setTimeout(() => void wake(), S.wakeAfterMs);
      for await (const f of bellFrames(res)) {
        if (f.computer === 'joined') void join(f);
        else if (f.computer === 'apart' && vouched) break;
        else if (typeof f.closed === 'string') return { why: saidOf(name, f.closed) };
      }
      return {};
    }
    async function ring() {
      if (!o.key()) { await close(GUEST_SAYS.notConnected); return; }
      let last = {};
      do {
        if (last.again) await new Promise((done) => { setTimeout(done, S.againMs); });
        if (ended) return;
        last = await rung().catch(() => ({ why: GUEST_SAYS.notAnswered }));
      } while (last.again);
      await close(last.why);
    }
    return line;
  }

  /* Why a program that enters by `name` is not let into `computer` this once, or null. */
  function movedTo(name, computer) {
    try { return o.moved(name, computer) ? GUEST_SAYS.moved(name) : null; } catch { return GUEST_SAYS.ended(name); }
  }

  /* The line to `name`'s computer, opened where none stands; `waking` told while that computer is woken; `enters` whether
   * the program that asks goes in by that name. */
  async function standing(name, { waking, enters } = {}) {
    if (over) return { refused: GUEST_SAYS.notConnected };
    if (!isLabel(name)) return { refused: GUEST_SAYS.noRoom(name) };
    if (!lines.has(name)) {
      if (lines.size >= S.lines) return { refused: GUEST_SAYS.tooManyLines(S.lines) };
      const line = lineTo(name);
      lines.set(name, line);
      void line.ring();
    }
    const line = lines.get(name);
    if (waking && !line.computer) line.tellWaking(waking);
    if (enters) line.enters();
    return line.ready;
  }

  return {
    /* The line to `name`'s computer held for its grace: → { computer, user }, its id and the account its workspace takes a
     * session as, or { refused }; a program that `enters` is refused once where that name led to another computer before,
     * also on a line another program opened. */
    async ready(name, how) {
      const line = await standing(name, how);
      if (line.refused) return line;
      const elsewhere = how?.enters ? movedTo(name, line.computer) : null;
      if (elsewhere) return { refused: elsewhere };
      line.rest();
      return { computer: line.computer, user: line.user };
    },
    /* A stream of `socket`'s to the workspace of `name`'s computer: → {} once it is opened up, or { refused }. */
    async up(name, socket, how) {
      const line = await standing(name);
      return line.refused ? line : line.up(socket, how);
    },
    /* Whether a line is held or being opened. */
    busy: () => lines.size > 0,
    /* Every line closed, and none opened from now on. */
    async end() { over = true; await Promise.all([...lines.values()].map((line) => line.close(GUEST_SAYS.notConnected))); },
  };
}
