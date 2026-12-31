/* atelier connect · streams up to her workspace (machine-session.js STREAM_TO; the core's contract/machine-session.ts): a
 * program on this computer, `atelier ssh-proxy` among them, reaches the workspace of her own 1:1 through the run of atelier
 * connect that holds the sealed line, each connection one stream of the joining (connect-streams.js), opened by this
 * machine, its bytes carried both ways. The hello says `workspace` only on a sealed joining whose computer said its bounds
 * for them within this program's own (limits.js), which this machine then holds both ways; it asks neither commands nor her
 * whole computer given.
 *
 * Where that computer's first frame also names the workspace among its `lanes` (machine-session.js LANE_TO) and the joining's
 * ssh shares its connection (connect-ssh.js `lane`), each is a lane in place of a stream: one ssh of the run's own over that
 * connection, its bytes as they are, counted with the streams, started for its program and ended with it or the joining.
 * To the program at the door the two are one.
 *
 * The run's door for them: a unix socket, work.sock, in the run's own door folder (connect-state.js openDoor), which only
 * this user may enter, its path kept as `work` beside the run's token in machine.json; on Windows a named pipe, where the
 * program and the run first prove to each other that they know that token (connect-endpoint.js). A program connects and writes one
 * line, { token, to }: the token of the run that holds the line as machine.json keeps it, which only this user can read,
 * compared in constant time, and the place its stream goes, then its bytes. The door answers one line before any byte:
 * { ok: true } as the first bytes from her computer come, or { refused }, one sentence, and hangs up: no token or another
 * one, no joining standing, a computer that did not say it takes streams up, as many open as it takes, or her computer's
 * own refusal, passed on. A program whose line says { wakes: true } is not hung up on while no joining stands: the run asks
 * the machines' door to wake her computer (`wake`, one ask for all who wait), answers { waking: true } once the door took
 * it, and opens the stream as the joining comes, or says why not once the door refused or its time passed. One that says
 * { opens: false } beside it asks for the joining alone: { ok: true } once one stands, and no stream. A stream that ends before either is a stream that reached nothing, and its program says so. A program is let in on what any program run as this user can read:
 * the boundary is this user, as for a command run as her.
 *
 * The same door takes her verbs from the atelier command here (`to: 'verbs'`, connect-verbs.js), each one stream to her own
 * computer's supervisor over her own line and never a room's: only while she switched that on here (`verbs`), on a joining
 * whose computer said its bounds for them and whose hello said so in `on`, within bounds of their own. It is answered
 * { ok: true, lineBytes } as its stream opens, and her computer's refusal to open it then comes as one JSON line of the
 * stream; { refused, none: true } says that this road is not there. Once she switches it off, or the program is gone, its
 * stream is closed at once. A verb is a lane too where that computer's first frame names `verbs` among its `lanes`.
 *
 * The run the app started answers at that door too what another process of this program may not read or write for itself,
 * { token, ask } (connect-state.js askRun): what it gives now, and her acts at a terminal here. A command of the session road asks its place
 * among those run at once there, { token, place }, by its ask's id, and holds it as long as its connection stands
 * (runPlace): the run ends its side to stop that command, the program closes it once the command ended, having written on it
 * what the command came to where the command may outlive its connection. That is taken on the very connection that holds the
 * place, so for that command alone.
 *
 * Where her computer tells the workspace's door beside its bounds (machine-session.js workspaceDoorOf: an SSH server of the
 * workspace's own, its host key and its account), the run keeps it for the verbs below: the key in a known-hosts file of
 * its own under atelier's state folder (workspace/<host>/), the account and that file's path in machine.json as
 * `workDoor`. `atelier ssh [command…]` runs the system's ssh with a config of its own written for that run alone, removed
 * after it: the stream up as its ProxyCommand (this program's own ssh-proxy by its path and the node that runs it, or,
 * run through the Atelier app's atelier command, that command's ssh-proxy, whatever program the app runs now), the
 * account told, that known-hosts file and no other (strict, nothing learned or written back), this computer's own line
 * key alone (no agent, no other way to sign in), no forwarding of any kind, no keepalive, whatever her own config says of others (the line has its
 * own, and her computer ends a session quiet past its time), a terminal where one is at hand; its words and
 * its exit code are ssh's. That ssh keeps its connection MACHINE_WORKSPACE_KEPT_S past its last session, at a socket in a
 * folder of atelier's own (keptAt), for the next one there, scp's and sftp's among them, except on Windows and into a room's
 * computer, which has few places for all its members; it ends sooner with the joining, and at once where the run lets those
 * with no session go (keptLetGo): only ssh knows the sessions on one, all of them one stream or lane here. An ssh that keeps one gives its ProxyCommand no stderr, so ssh-proxy then says its words another way
 * (proxySays). A computer asleep is waited for before ssh starts, which needs the door that computer tells.
 * The wait is said once, on stderr whatever it is, so a command's output stays its own. Where the Atelier app keeps that key
 * (connect-kept.js) the config names its public half and the run's agent, which the door opens before it opens the stream
 * and lets go once ssh signed in (connect-agent.js), and its ssh-proxy says so (BY_AGENT); lines printed before the app kept
 * the key are refused at the door in one sentence. On Windows, where that agent has no place that stays the same, there is no
 * session while the app keeps the key (notByApp). `atelier ssh-config` prints the same as a block for ~/.ssh/config, and writes nothing.
 *
 * Each of the three verbs takes the label of a room's computer (`atelier ssh <room>`): the stream then goes to that room's
 * workspace, over a guest line the run rings for it (connect-guest.js), and never over her own. A program asks the door for
 * it with { computer: <that label> } in its line; the run answers { waking: true } once the machines' door is waking that
 * computer, and one that says { opens: false } is answered { ok: true, computer, user } once the line stands, which is then
 * held for its grace, so ssh starts only then, knowing the account. The run says it knows these asks (`rooms` in its
 * record), and one that does not is asked for none, since it would open the stream to her own workspace. That computer's
 * door is kept apart from her own's (guest/<host>/<computer>/known_hosts), written again from each line's first frame, and
 * `guests` in the entry holds each such computer by its id, never where her own is pinned, and `guestLabels` the computer
 * each label led to as `atelier ssh` or `atelier ssh-config` last asked by it: a label that leads to another one opens
 * nothing once and is said (guestEntered). A stream of ssh-proxy alone neither asks nor changes that: its ssh was given one
 * computer's host key and refuses any other. `atelier ssh` says on stderr whose computer it enters, before its ssh starts.
 *
 * A program whose line says { tunnel: true } (`atelier ssh-proxy --tunnel`) goes through the private network this computer
 * shares with hers (connect-tunnel.js): it is let in, woken for and counted as any other, then answered { ok: true, up },
 * where it dials itself, and none of its bytes come here; it writes one line more as her workspace first answered it, from
 * which the run's agent has its time, and its connection here stands as long as the one there, ended with the joining, with
 * the network, or as she switches that off.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LANE_TO, STREAM_TO, SESSION_USER, hostPortOf, workspaceDoorOf } from './machine-session.js';
import { credentialsDir } from './session.js';
import { stayName } from './connect-stay.js';
import { keyPlace } from './connect-key.js';
import { AGENT_SAYS, controls, reaches } from './connect-agent.js';
import { toolOn } from './connect-home.js';
import { sshWords } from './connect-ssh.js';
import { admitting, endpointAt, isPipe, reached } from './connect-endpoint.js';
import { appCommandOf } from './connect-command.js';
import { laneOpening, streamsOf, verbBoundsOf, workspaceBoundsOf } from './connect-streams.js';
import { VERBS_CAN, VERBS_SAYS } from './connect-verbs.js';
import { TUNNEL_CAN, TUNNEL_SAYS, tunnelled } from './connect-tunnel.js';
import { GUEST_COMPUTER, GUEST_SAYS } from './connect-guest.js';
import { readState, changeEntry, answers, lineHost, appPlace, workOf, WORK_SOCKET } from './connect-state.js';
import { linePerson } from './connect-signin.js';
import { failer, inSandbox } from './ops.js';
import { NO_LOGIN_IN_SANDBOX } from './session.js';
import { readArgs, HOST, OWN } from './args.js';
import { outsideLine } from './terminal-select.js';
import { MACHINE_WAKE_MAX_MS, MACHINE_WAKE_JOIN_MS, MACHINE_WORKSPACE_CONNECT_S, MACHINE_WORKSPACE_KEPT_S, MACHINE_WORKSPACE_LET_GO_MS, WORKSPACE_KEPT_CHARS, MACHINE_WORKSPACE_STREAMS, MACHINE_WORKSPACE_ASK_BYTES, MACHINE_WORKSPACE_ASK_MS, MACHINE_WORKSPACE_SIGNIN_MS, RUN_HELD_ANSWER_BYTES, SAID_HOST_CHARS, SSH_SAID_VARIABLE } from './limits.js';

/* The word of the hello that this machine opens streams up to her workspace. */
export const WORKSPACE_CAN = 'workspace';
/* The name ssh knows the workspace's door by, in its config and its known-hosts file alike, and the name ssh-config prints for it. */
export const WORKSPACE_ALIAS = 'atelier-workspace', WORKSPACE_HOST = 'my.atelier';
/* The same through the private network the two share. */
export const TUNNEL_HOST = 'my.atelier-vpn';
/* What the block `atelier ssh-config` prints says first, as comments: where it goes, and whose the far end is. */
export const SSH_CONFIG_NOTE = Object.freeze([
  '# A shell in the workspace of your own computer (atelier ssh-config). Put this block FIRST in ~/.ssh/config, above any',
  '# "Host *", so nothing there adds forwarding to it.',
  '# The far end runs as the workspace\'s own user, the same user as your agent: what you type and see there can be read',
  '# and changed by programs in that workspace. Never forward an SSH agent, or anything else, into it.',
]);
/* The same for a room's computer. */
export const ROOM_CONFIG_NOTE = Object.freeze([
  '# A shell in the workspace of a room\'s computer (atelier ssh-config <room>). Put this block FIRST in ~/.ssh/config, above',
  '# any "Host *", so nothing there adds forwarding to it.',
  '# The far end runs as that room\'s agent\'s user, and other members\' agents work there: what you type and see there can be',
  '# read and changed by them. Never forward an SSH agent, or anything else, into it.',
]);
/* The room's computer a verb's word names: undefined, her own, where it is `own` or none is given. */
const roomNamed = (word) => (word === OWN ? undefined : word);
/* The name ssh-config prints for the computer labelled `computer`, her own where none is. */
const hostOfBlock = (computer) => (computer === undefined ? WORKSPACE_HOST : `${computer}.atelier`);
const SSH = Object.freeze({ win32: 'ssh.exe', other: 'ssh' });
/* This program's own ssh-proxy, by its path. */
export const SSH_PROXY = fileURLToPath(new URL('./ssh-proxy.js', import.meta.url));
/* What an ssh-proxy says whose ssh signs in through the run's agent. */
const BY_AGENT = Object.freeze({ flag: '--agent', help: 'the Atelier app keeps this computer\'s key, and ssh signs in through it' });
/* What an ssh-proxy says that goes through the private network, and what ssh-config is asked for one. */
const BY_TUNNEL = Object.freeze({ flag: '--tunnel', help: 'through the private network this computer shares with yours, in place of its line' });

export const WORKSPACE_SAYS = Object.freeze({
  notAnAsk: 'a stream up starts with one line { token, to } and nothing else came',
  notYours: 'that is not the token of the atelier connect that holds this computer\'s line: nothing was opened',
  nowhere: 'a stream up goes to your workspace alone',
  notJoined: 'your computer is not joined to this one now: open the Atelier app and press Connect, then try again',
  waking: VERBS_SAYS.waking,
  notAwake: 'your computer did not wake up in time, so nothing was opened: try again in a moment',
  notTaken: 'your computer does not take streams to its workspace: it may be older than this program',
  tooMany: (most) => `${most} streams to your computer are open already: close one and try again`,
  notHeld: 'no atelier connect holds this computer\'s sealed line for you now: open the Atelier app and press Connect, then try again',
  noDoor: 'the atelier connect that holds this computer\'s line opens no streams to your workspace: update the Atelier app',
  noAnswer: 'the stream to your computer ended before it answered',
  olderLines: 'the lines this ssh reads (~/.ssh/config) name this computer\'s key another way than it is kept now: type atelier ssh-config and put what it prints in their place',
  noGuests: 'the atelier connect that holds this computer\'s line opens no shells into a room\'s computer: update the Atelier app',
  myTaken: `${WORKSPACE_HOST} is the name of your own computer, so no block is printed for a room called my: atelier ssh my opens a shell in it`,
  usage: 'usage: atelier ssh-proxy [<room>] [--agent] [--tunnel] [--host <url>]',
  noSession: 'your computer told no door for a session into its workspace: it may be older than this program, or not joined yet',
  noSsh: (system) => (system === 'win32' ? 'this computer has no ssh, the system\'s own tool, so no session was opened: switch on OpenSSH Client in Settings, under System, Optional features'
    : 'this computer has no ssh in /usr/bin, where macOS keeps the system\'s own tool, so no session was opened'),
  notByApp: 'on Windows no session is opened from a terminal yet while the Atelier app keeps this computer\'s key',
  unsafe: (place) => `${place} holds a character ssh cannot be given, so no session was opened`,
  tooLong: (place) => `${place} is longer than a path ssh can reach this computer's key by, so no session was opened`,
  sshUsage: 'usage: atelier ssh [<room>] [--host <url>] [-- command…]',
  configUsage: 'usage: atelier ssh-config [<room>] [--tunnel] [--host <url>]',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/* What is said of a stream to the computer labelled `computer`, her own where none is, that ended before it was answered. */
const unanswered = (computer) => (computer === undefined ? WORKSPACE_SAYS.noAnswer : GUEST_SAYS.ended(computer));
/* Whether `said` is `token`, their bytes compared in constant time. */
const sameToken = (said, token) => {
  if (typeof said !== 'string') return false;
  const a = Buffer.from(said, 'utf8'), b = Buffer.from(token, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/* The bounds her computer said in its first frame for each place a stream goes (STREAM_TO), or null. */
const BOUNDS_OF = Object.freeze({ [WORKSPACE_CAN]: (first) => workspaceBoundsOf(first?.workspace), [VERBS_CAN]: (first) => verbBoundsOf(first?.verbs) });
/* What a command came to as the program that ran it wrote it on its place: { ran } or { refused }, or null where it wrote nothing whole. */
function answerIn(bytes) {
  let said = null;
  try { said = JSON.parse(bytes.toString('utf8')); } catch {}
  return isObject(said) && ((isObject(said.ran) && typeof said.ran.output === 'string') || typeof said.refused === 'string') ? said : null;
}
/* How many of a place's streams and lanes are open. */
const openAt = (place) => place.streams.size() + place.lanes.size;
/* The refusals that say there is no road for her verbs here, so the verb goes to the host. */
const NO_VERBS = Object.freeze([VERBS_SAYS.off, VERBS_SAYS.notTaken]);

/**
 * The run's part, while it holds the line: `token` the run's own, `folder` its door's folder (null: a pipe in its place; none: no door), `log(why)`,
 * `closed()` told after each stream ended, `wake()` the machines' door asked to wake her computer, { withinMs } or { why }
 * (none: no wake), `wakeJoinMs` what the wait has past the door's own, `signsIn()` the run's agent held open for an ssh to
 * sign in, → its release, where the app keeps the key, `guests` the run's guest lines (connect-guest.js guestLines; none: no
 * room's computer), `verbs()` whether she switched the atelier command on here, `asked(ask)` the answer to an ask of another process (connect-state.js askRun), `placed(id, stop)` a command's place
 * (connect-run.js onSession; none: no place), `tunnel()` where an ssh of hers dials through a private network now, { host, port }
 * or null, `unkept()` the connections kept into her workspace told to keep no more, → how many (keptLetGo).
 * → { path, start(), joined(first frame's `joined`, joining), takes(to) whether that computer said its bounds for a place of
 * STREAM_TO, taken() the hello's `workspace` beside its word, verbs() whether this door takes her verbs as far as it knows,
 * watch() her switch read again, awake() her computer asked awake where no joining stands, → null once one does or why none
 * does, said(joining, hello) once that hello went up, has(id), heard(frame, joining), busy(), letGo() every connection only being
 * kept closed, → once none is up or only what is in use, apart(joining?), end() }.
 */
export function workspaceAt({ token, folder, log = () => {}, closed = () => {}, wake = null, wakeJoinMs = MACHINE_WAKE_JOIN_MS, signsIn = async () => () => {}, guests = null, verbs = () => false, asked = null, placed = null, tunnel = () => null, unkept = async () => 0 }) {
  const at = folder === undefined ? null : endpointAt(folder, WORK_SOCKET), socket = at !== null && !isPipe(at);
  let joining = null, server = null, door = null, older = false, saidTunnel = false;
  /* What ends each ssh of hers that goes through the private network. */
  const dialled = new Set();
  /* The places of the joining now, each { bounds, streams, lane, lanes, open }, `lane` what starts one there (none: streams alone),
   * `lanes` those open, `open` once the hello that says it went up; `older`:
   * the last computer joined takes none of her verbs; the verbs left here, of which that computer may still say something. */
  const places = new Map(), left = new Set(), holding = (id) => [...places.values()].find((p) => p.streams.has(id));
  /* The wake asked now, for every program that waits for it: whether the door took it, when it is over (its why, or null
   * once a joining stands), how many wait. */
  let waking = null;
  /* Told after each stream or lane ended: who waits for the last one, then the run. */
  const waits = new Set(), over = () => { for (const look of [...waits]) look(); closed(); };
  const busy = () => !!waking || [...places.values()].some((p) => openAt(p) > 0);

  function wakeOver(why) {
    const w = waking;
    if (!w) return;
    waking = null;
    clearTimeout(w.timer);
    w.over(why);
  }
  function wakeAsked() {
    if (waking) return waking;
    const w = { waiting: 0, timer: null };
    w.done = new Promise((r) => { w.over = r; });
    waking = w;
    w.taken = wake().catch(() => ({ why: WORKSPACE_SAYS.notJoined })).then((a) => {
      if (a.why === undefined && waking === w) w.timer = setTimeout(() => { if (waking === w) wakeOver(WORKSPACE_SAYS.notAwake); }, Math.min(a.withinMs, MACHINE_WAKE_MAX_MS) + wakeJoinMs);
      if (a.why !== undefined && waking === w) wakeOver(a.why);
      return a.why === undefined;
    });
    return w;
  }

  /* Why a program's first line opens nothing, or null; one for a room's computer is then taken or refused by its guest line. */
  function refusalOf(ask) {
    if (!isObject(ask) || !sameToken(ask.token, token)) return WORKSPACE_SAYS.notYours;
    if (!STREAM_TO.includes(ask.to)) return WORKSPACE_SAYS.nowhere;
    if (ask.to === VERBS_CAN && ask.computer !== undefined) return VERBS_SAYS.ownOnly;
    if (ask.to === VERBS_CAN && !verbs()) return VERBS_SAYS.off;
    if (ask.computer !== undefined && ask.tunnel === true) return TUNNEL_SAYS.ownOnly;
    if (ask.computer !== undefined) return guests ? null : WORKSPACE_SAYS.noGuests;
    if (!joining) return WORKSPACE_SAYS.notJoined;
    const place = places.get(ask.to);
    if (!place?.open) return ask.to === VERBS_CAN ? VERBS_SAYS.notTaken : WORKSPACE_SAYS.notTaken;
    return openAt(place) >= place.bounds.streams ? WORKSPACE_SAYS.tooMany(place.bounds.streams) : null;
  }

  /* One program at the door: its first line read, then its stream opened up, or one sentence and the door hangs up. */
  function served(c) {
    c.on('error', () => {});
    const say = (line) => c.write(`${JSON.stringify(line)}\n`);
    const refuse = (why) => { say({ refused: why, ...(NO_VERBS.includes(why) ? { none: true } : {}) }); c.end(); log(why); };
    const timer = setTimeout(() => { c.off('data', first); refuse(WORKSPACE_SAYS.notAnAsk); }, MACHINE_WORKSPACE_ASK_MS);
    timer.unref?.();
    let head = Buffer.alloc(0);
    async function first(chunk) {
      head = Buffer.concat([head, chunk]);
      const nl = head.indexOf(10);
      if (nl < 0) { if (head.length > MACHINE_WORKSPACE_ASK_BYTES) { clearTimeout(timer); c.off('data', first); refuse(WORKSPACE_SAYS.notAnAsk); } return; }
      clearTimeout(timer);
      c.off('data', first);
      c.pause();
      let ask = null;
      try { ask = JSON.parse(head.subarray(0, nl).toString('utf8')); } catch {}
      if (asked && isObject(ask) && sameToken(ask.token, token) && typeof ask.ask === 'string') {
        const said = await asked(ask).catch((e) => ({ refused: e.message }));
        c.end(`${JSON.stringify(said)}\n`);
        return;
      }
      if (placed && isObject(ask) && sameToken(ask.token, token) && typeof ask.place === 'string') { held(ask.place); return; }
      const rest = head.subarray(nl + 1);
      if (rest.length) c.unshift(rest);
      const why = refusalOf(ask);
      if (why === WORKSPACE_SAYS.notJoined && ask.wakes === true && wake) void awaited(ask);
      else if (why) refuse(why);
      else await reached(ask);
    }
    const reached = (ask) => (ask.to === VERBS_CAN ? verb(ask.to) : opened(ask));
    /* A command's place, held until its program's connection is gone, what the command came to handed on before. */
    function held(id) {
      const p = placed(id, () => c.end());
      if (p.refused) { c.end(`${JSON.stringify({ refused: p.refused })}\n`); return; }
      const said = [];
      let bytes = 0;
      c.on('data', (d) => { bytes += d.length; if (bytes <= RUN_HELD_ANSWER_BYTES) said.push(d); });
      c.once('close', p.over);
      c.once('end', () => { p.answered(bytes <= RUN_HELD_ANSWER_BYTES ? answerIn(Buffer.concat(said)) : null); c.end(); });
      c.unref();
      c.write(`${JSON.stringify({ ok: true })}\n`);
      c.resume();
    }
    /* No joining stands: her computer asked awake, then this program let in as the joining allows it. */
    async function awaited(ask) {
      const w = wakeAsked();
      if (w.waiting >= MACHINE_WORKSPACE_STREAMS) { refuse(WORKSPACE_SAYS.tooMany(MACHINE_WORKSPACE_STREAMS)); return; }
      w.waiting += 1;
      if (await w.taken) c.write(`${JSON.stringify({ waking: true })}\n`);
      const why = (await w.done) ?? refusalOf(ask);
      if (c.destroyed) return;
      if (why) refuse(why); else await reached(ask);
    }
    /* One verb of hers: its stream opened, and closed as soon as its program's connection is, whatever still waits on it. */
    function verb(to) {
      const { bounds } = places.get(to);
      const gone = up(places.get(to), c, to, { first: () => {}, refused: (said) => say({ refused: outsideLine(said, SAID_HOST_CHARS) || VERBS_SAYS.ended }) });
      c.once('end', gone);
      c.once('close', gone);
      say({ ok: true, lineBytes: bounds.lineBytes });
      c.resume();
    }
    /* The run's agent is held from before the stream opens, and at most MACHINE_WORKSPACE_SIGNIN_MS past the first word of the
     * workspace's SSH server, however long that server took to start; it goes sooner once it signed (connect-agent.js). */
    async function opened(ask) {
      const { computer } = ask;
      if (computer !== undefined) {
        const line = await guests.ready(computer, { enters: ask.opens === false, waking: () => { if (ask.wakes === true) c.write(`${JSON.stringify({ waking: true })}\n`); } });
        if (line.refused) { refuse(line.refused); return; }
        if (ask.opens === false) { c.end(`${JSON.stringify({ ok: true, computer: line.computer, user: line.user })}\n`); return; }
      }
      if (ask.opens === false) { c.end(`${JSON.stringify({ ok: true })}\n`); return; }
      let signedIn = null, over = null;
      try { signedIn = await signsIn(); } catch { refuse(AGENT_SAYS.notOpened); return; }
      c.once('close', () => { clearTimeout(over); signedIn(); });
      const late = c.destroyed ? WORKSPACE_SAYS.noAnswer : refusalOf(ask);
      if (late) { signedIn(); refuse(late); return; }
      if (ask.tunnel === true) { if (!dials(ask, signedIn)) { signedIn(); refuse(TUNNEL_SAYS.notOpen); } return; }
      let answered = false;
      const answer = (line) => { if (!answered) { answered = true; over = setTimeout(signedIn, MACHINE_WORKSPACE_SIGNIN_MS); over.unref?.(); c.write(`${JSON.stringify(line)}\n`); } };
      const how = { first: () => answer({ ok: true }), refused: (said) => answer({ refused: outsideLine(said, SAID_HOST_CHARS) || unanswered(computer) }) };
      const no = computer !== undefined ? (await guests.up(computer, c, how)).refused : up(places.get(ask.to), c, ask.to, how) ? null : WORKSPACE_SAYS.tooMany(places.get(ask.to).bounds.streams);
      if (no) { signedIn(); refuse(no); return; }
      c.resume();
    }
    /* An ssh of hers that dials through the private network, counted among its place's while it stands: → whether it was told where. */
    function dials(ask, signedIn) {
      const up = saidTunnel ? tunnel() : null, one = { kill: () => c.destroy() }, { lanes } = places.get(ask.to);
      if (!up) return false;
      lanes.add(one);
      dialled.add(one);
      c.once('data', () => { setTimeout(signedIn, MACHINE_WORKSPACE_SIGNIN_MS).unref?.(); });
      c.once('close', () => { lanes.delete(one); dialled.delete(one); over(); });
      c.once('end', () => c.end());
      say({ ok: true, up: `${up.host}:${up.port}` });
      c.resume();
      return true;
    }
    c.on('data', first);
  }

  /* A stream up to `to` for the program at `c`, a lane where its place has them; `how` as connect-streams.js `up` takes it. → what ends it at once, or null where it was not opened. */
  function up(place, c, to, how) {
    if (openAt(place) >= place.bounds.streams) return null;
    if (place.lane) return laneOf(place, c, how);
    const { streams } = place, id = streams.up(c, { to, ...how });
    return id && (() => { if (streams.has(id)) { left.add(id); streams.drop(id); } });
  }
  /* One lane for the program at `c`: her computer's one line read, then the bytes of both joined as they are until either ends. → what ends it at once. */
  function laneOf(place, c, { first, refused }) {
    const lane = place.lane();
    place.lanes.add(lane);
    void laneOpening(lane).then((said) => {
      if (said?.ok !== true) { if (typeof said?.refused === 'string') refused(said.refused); lane.kill(); return; }
      lane.stdout.once('data', (b) => { first(); c.write(b); lane.stdout.pipe(c); });
      lane.stdout.resume();
    });
    lane.stdin.on('error', () => {});
    lane.on('error', () => {});
    c.pipe(lane.stdin);
    // a program gone takes nothing more: what still comes is let go, so her computer's end of the lane closes
    c.once('close', () => { lane.stdin.end(); lane.stdout.resume(); });
    lane.once('close', () => { place.lanes.delete(lane); c.end(); over(); });
    return () => { lane.kill(); };
  }

  function apart(j) {
    if (j !== undefined && j !== joining) return;
    for (const { streams, lanes } of places.values()) { streams.end(); for (const lane of lanes) lane.kill(); }
    places.clear();
    left.clear();
    joining = null;
    door = null;
    saidTunnel = false;
  }
  return {
    path: at,
    /* The door opened, only this user's: → whether it listens. */
    start: () => new Promise((done) => {
      if (!at || server) { done(!!server); return; }
      const s = net.createServer({ allowHalfOpen: true }, admitting(at, token, served));
      s.once('error', () => done(false));
      s.listen(at, () => { if (socket) try { fs.chmodSync(at, 0o600); } catch {} s.unref(); server = s; done(true); });
    }),
    joined(first, via) {
      apart();
      joining = via ?? null;
      if (!via) return;
      for (const to of STREAM_TO) {
        const bounds = BOUNDS_OF[to](first);
        const lane = via.lane && LANE_TO.includes(to) && Array.isArray(first?.lanes) && first.lanes.includes(to) ? () => via.lane(to) : null;
        if (bounds) places.set(to, { bounds, open: false, lane, lanes: new Set(), streams: streamsOf({ send: (f) => { if (joining === via) via.send(f); }, connect: () => null, own: bounds, peer: bounds, may: () => null, log, closed: over }) });
      }
      older = !places.has(VERBS_CAN);
      if (places.has(WORKSPACE_CAN)) door = workspaceDoorOf(first?.workspace);
    },
    takes: (to) => places.has(to),
    verbs: () => !older && verbs(),
    watch() {
      const place = verbs() ? null : places.get(VERBS_CAN);
      if (place) { place.streams.closeAll(); for (const lane of place.lanes) lane.kill(); }
      if (dialled.size && !tunnel()) for (const one of dialled) one.kill();
    },
    awake: () => (joining ? Promise.resolve(null) : wakeAsked().done),
    said(via, { can = [], on = [] }) {
      if (!via || via !== joining) return;
      for (const [to, place] of places) place.open = to === VERBS_CAN ? on.includes(to) : can.includes(to);
      saidTunnel = can.includes(TUNNEL_CAN);
      wakeOver(null);
    },
    /* What the hello says of the window it takes for streams up to her workspace, where the joining's computer says it takes a wider one. */
    taken: () => places.get(WORKSPACE_CAN)?.bounds.taken,
    /* The workspace's door the joining's computer told beside its bounds, or null. */
    door: () => (joining ? door : null),
    has: (id) => left.has(id) || holding(id) !== undefined,
    heard(f, via) { if (via === joining) holding(f?.stream)?.streams.heard(f); },
    busy,
    async letGo() {
      if (!busy() || !(await unkept()) || !busy()) return;
      await new Promise((done) => {
        const look = () => { if (!busy()) gone(); }, gone = () => { clearTimeout(timer); waits.delete(look); done(); };
        const timer = setTimeout(gone, MACHINE_WORKSPACE_LET_GO_MS);
        waits.add(look);
      });
    },
    apart,
    end() { apart(); wakeOver(WORKSPACE_SAYS.notJoined); server?.close(); server = null; if (socket) fs.rmSync(at, { force: true }); },
  };
}

/* One line said to whoever runs this, never on its output. */
const sayAside = (line, says = (text) => process.stderr.write(text)) => { says(`atelier: ${line}\n`); };
/* That the computer labelled `computer`, her own where none is, is being woken. */
const sayWaking = (computer, says) => sayAside(computer === undefined ? WORKSPACE_SAYS.waking : GUEST_SAYS.waking(computer), says);
/* What ssh-proxy says: on its stderr, or where the ssh that runs it gave it none (/dev/null), in the file atelier ssh reads
 * back, else on her terminal where there is one. */
function proxySays(text) {
  let shut = false;
  try { shut = fs.fstatSync(process.stderr.fd).rdev === fs.statSync('/dev/null').rdev; } catch {}
  if (!shut) { process.stderr.write(text); return; }
  try { fs.appendFileSync(process.env[SSH_SAID_VARIABLE] ?? '/dev/tty', text); } catch {}
}

/* The run that holds the sealed line at `host` for `person`, one that opens lines to rooms' computers where `computer` names
 * one: → { e, work } the host's entry and the run's door for streams up (null: none), or { err }. */
export async function heldRun({ host, person, computer }) {
  const e = readState()[host];
  if (!person || !e || e.person !== person || e.running?.sealed !== true || !(await answers(e.running))) return { err: WORKSPACE_SAYS.notHeld };
  const work = workOf(e.running);
  return computer !== undefined && (!work || e.running.rooms !== true) ? { err: WORKSPACE_SAYS.noGuests } : { e, work };
}

/**
 * The place of the command `id` of the session road among those run at once here, asked of the run that holds the line at
 * `host`, at its door: → { over(answer?) }, which gives it back once the command ended, `answer` first written to that run
 * where one is given, → once it is written or that run is gone, `stop()` told where that run ends the command or is gone;
 * { refused }; or null where no run answers.
 */
export async function runPlace(host, id, stop) {
  const running = readState()[host]?.running, work = workOf(running);
  const c = work ? await reached(work, running.token, { allowHalfOpen: true }) : null;
  if (!c) return null;
  return new Promise((done) => {
    let got = '', holds = false;
    const ended = () => { if (holds) { holds = false; stop(); } };
    const over = (answer) => new Promise((written) => {
      holds = false;
      if (answer === undefined || c.destroyed) { c.destroy(); written(); return; }
      c.once('close', written);
      c.end(`${JSON.stringify(answer)}\n`, written);
    });
    c.setEncoding('utf8');
    c.on('data', (d) => {
      if (holds) return;
      got += d;
      let said = null;
      try { said = JSON.parse(got); } catch { return; }
      if (said?.ok === true) { holds = true; done({ over }); } else { c.destroy(); done(isObject(said) ? said : null); }
    });
    c.on('error', () => {});
    c.on('end', ended);
    c.on('close', () => { ended(); done(null); });
    c.write(`${JSON.stringify({ token: running.token, place: id })}\n`);
  });
}

/**
 * One stream up from this program: `input` piped to the door of the run that holds the sealed line at `host` for
 * `person`, what comes back written to `output`, once the door said ok, to the workspace of the computer labelled `computer`,
 * her own where none is; `tunnel` through the private network the two share, its bytes then joined here to a connection of
 * this program's own; `agent` whether its ssh signs in through the run's
 * agent, refused where the key is not kept that way; a computer asleep woken first, `waking()` told while it is waited for.
 * With no `input` the joining alone is waited for and no stream opened. → { code, err?, said? }: 0 once the stream ended, 1 with
 * the sentence why nothing was opened, `said` the door's answer.
 */
export async function sshProxy({ host, person, input = null, output = null, agent = false, tunnel = false, waking = sayWaking, computer }) {
  if (tunnel && computer !== undefined) return { code: 1, err: TUNNEL_SAYS.ownOnly };
  const { e, work, err } = await heldRun({ host, person, computer });
  if (err) return { code: 1, err };
  if (!work) return { code: 1, err: WORKSPACE_SAYS.noDoor };
  if (agent !== (e.byApp === true)) return { code: 1, err: WORKSPACE_SAYS.olderLines };
  const c = await reached(work, e.running.token);
  if (!c) return { code: 1, err: WORKSPACE_SAYS.noDoor };
  return new Promise((done) => {
    let head = Buffer.alloc(0), answered = false, settled = false;
    const settle = (r) => { if (settled) return; settled = true; input?.unpipe?.(c); input?.pause?.(); done(r); };
    c.on('error', () => settle({ code: 1, err: WORKSPACE_SAYS.noDoor }));
    c.on('data', (chunk) => {
      if (answered) { if (!output.write(chunk)) { c.pause(); output.once('drain', () => c.resume()); } return; }
      head = Buffer.concat([head, chunk]);
      let nl = head.indexOf(10);
      if (nl >= 0 && isWaking(head.subarray(0, nl))) { waking(computer); head = head.subarray(nl + 1); nl = head.indexOf(10); }
      if (nl < 0) { if (head.length > MACHINE_WORKSPACE_ASK_BYTES) { c.destroy(); settle({ code: 1, err: unanswered(computer) }); } return; }
      let said = null;
      try { said = JSON.parse(head.subarray(0, nl).toString('utf8')); } catch {}
      if (said?.ok !== true) { c.destroy(); settle({ code: 1, err: typeof said?.refused === 'string' ? outsideLine(said.refused, SAID_HOST_CHARS) : unanswered(computer) }); return; }
      answered = true;
      if (!input) { c.destroy(); settle({ code: 0, said }); return; }
      if (tunnel) {
        const up = hostPortOf(said.up);
        if (!up) { c.destroy(); settle({ code: 1, err: TUNNEL_SAYS.older }); return; }
        const t = tunnelled({ up, input, output, heard: () => c.write('\n') });
        c.on('close', t.end);
        void t.over.then(({ err }) => { settle(err ? { code: 1, err } : { code: 0 }); c.destroy(); });
        return;
      }
      const rest = head.subarray(nl + 1);
      if (rest.length) output.write(rest);
    });
    c.on('close', () => settle(answered ? { code: 0 } : { code: 1, err: unanswered(computer) }));
    c.write(`${JSON.stringify({ token: e.running.token, to: STREAM_TO[0], computer, wakes: true, ...(tunnel ? { tunnel: true } : {}), ...(input ? {} : { opens: false }) })}\n`);
    if (!tunnel) input?.pipe(c);
  });
}

/* Whether a line of the door's says her computer is being woken. */
const isWaking = (line) => { try { return JSON.parse(line.toString('utf8'))?.waking === true; } catch { return false; } };

/* The verb `atelier ssh-proxy`: what `ssh -o ProxyCommand="atelier ssh-proxy"` runs, its input and output the stream's. */
export async function sshProxyVerb() {
  const fail = failer('ssh-proxy');
  const { opts, words: [word] } = readArgs(process.argv.slice(2), { usage: WORKSPACE_SAYS.usage.slice('usage: '.length), options: [HOST, BY_AGENT, BY_TUNNEL], most: 1 }, fail);
  const computer = roomNamed(word);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const host = await lineHost(opts.host, fail, WORKSPACE_SAYS.notHeld);
  const r = await sshProxy({ host, person: linePerson(host), input: process.stdin, output: process.stdout, agent: opts.agent === true, tunnel: opts.tunnel === true, computer, waking: (named) => sayWaking(named, proxySays) });
  if (r.err) proxySays(`atelier ssh-proxy: ${r.err}\n`);
  const exit = () => process.exit(r.code);
  if (process.stdout.writableLength) process.stdout.once('drain', exit); else exit();
}

/* Where the workspace's door of `host` is kept: its folder and the known-hosts file in it. */
export function workspacePlace(host) {
  const dir = path.join(credentialsDir(), 'workspace', stayName(host));
  return { dir, known: path.join(dir, 'known_hosts') };
}

/* The same for a room's computer at that host, by its id (GUEST_COMPUTER). */
export function guestPlace(host, computer) {
  const dir = path.join(credentialsDir(), 'guest', stayName(host), GUEST_COMPUTER.exec(computer)[1]);
  return { dir, known: path.join(dir, 'known_hosts') };
}
const UNSAFE = /["'\r\n\0]/;
/* The folder of the sockets connections into her workspace are kept at. */
const keptFolder = () => path.join(credentialsDir(), 'kept');
/* Half the name of a socket there. */
const keptHalf = (said) => crypto.createHash('sha256').update(said).digest('hex').slice(0, WORKSPACE_KEPT_CHARS / 2);
/* The socket the connection into the workspace at `host` whose door is `d` is kept at, `words` what else sets it apart, in
 * keptFolder, named by the host and then by the rest, short, its path being bounded; null where ssh keeps none: Windows, a path too long, or no such folder, which would
 * end that ssh. */
function keptAt(host, d, words, system) {
  const said = JSON.stringify([d.user, d.known, fs.readFileSync(d.known, 'utf8'), ...words]);
  const at = path.join(keptFolder(), `${keptHalf(host)}${keptHalf(said)}`);
  return system !== 'win32' && controls(at) && !UNSAFE.test(at) && fs.existsSync(keptFolder()) ? at : null;
}
/* Each connection kept into her own workspace at `host` told to take no more sessions (`ssh -O stop`): ssh closes one that
 * carries none at once, and one in use with its last session. → how many were told. */
export async function keptLetGo({ host, env, system }) {
  let names = [];
  try { names = fs.readdirSync(keptFolder()); } catch {}
  const sockets = names.filter((n) => n.length === WORKSPACE_KEPT_CHARS && n.startsWith(keptHalf(host))), ssh = sockets.length ? toolOn(env, system, SSH) : null;
  if (!ssh) return 0;
  const told = await Promise.all(sockets.map((n) => new Promise((done) => {
    const child = spawn(ssh, ['-F', '/dev/null', '-S', path.join(keptFolder(), n).replaceAll('%', '%%'), '-O', 'stop', WORKSPACE_ALIAS], { env: {}, stdio: 'ignore', timeout: MACHINE_WORKSPACE_LET_GO_MS });
    child.once('error', () => done(false));
    child.once('exit', (code) => done(code === 0));
  })));
  return told.filter(Boolean).length;
}
/* `dir` made this user's alone. */
function ownFolder(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
}
/* `key` written as the one line of the known-hosts file at a place, whole, this user's alone. */
function keyKept({ dir, known }, key) {
  ownFolder(dir);
  fs.writeFileSync(`${known}.next`, `${WORKSPACE_ALIAS} ${key}\n`, { mode: 0o600 });
  fs.renameSync(`${known}.next`, known);
}

/* The door her computer told (workspaceDoorOf) kept for `host`: its key the one line of the known-hosts file, written whole,
 * this user's alone. → { user, known } for machine.json's `workDoor`. */
export function keepDoor(host, door) {
  const at = workspacePlace(host);
  keyKept(at, door.key);
  ownFolder(keptFolder());
  return { user: door.user, known: at.known };
}

/* A room's computer as its guest line proved it, kept for `host`: its workspace's key in a known-hosts file of its own, and
 * under its id in the entry's `guests`, never where her own computer is pinned, the line's key. → whether it was kept with
 * another key. */
export function keepGuest(host, computer, { key, door }) {
  keyKept(guestPlace(host, computer), door.key);
  return changeEntry(host, (e) => {
    const had = e.guests?.[computer];
    e.guests = { ...e.guests, [computer]: { key } };
    return !!had && had.key !== key;
  });
}
/* The label `name` kept for `host` as the one of `computer`, a room's computer about to be entered by it. → whether it was
 * kept as another's. */
export function guestEntered(host, name, computer) {
  return changeEntry(host, (e) => {
    const labels = new Map(Object.entries(e.guestLabels ?? {})), had = labels.get(name);
    e.guestLabels = Object.fromEntries(labels.set(name, computer));
    return had !== undefined && had !== computer;
  });
}

/**
 * The config of a session into the workspace: `name` the Host it answers to, `user` the account the computer told,
 * `known` its known-hosts file, `identity` this computer's own line key, or its public half with `agent`, the socket of the
 * agent that signs with it, `proxy` the words of the stream up, `kept` the socket its connection is kept at (none: not
 * kept), `system` whose ssh reads it. → its text.
 */
export function workspaceSshConfig({ name, user, known, identity, agent, proxy, kept = null, system = process.platform }) {
  const { word, place, nowhere } = sshWords(system);
  return [
    `Host ${name}`,
    `  HostName ${WORKSPACE_ALIAS}`,
    `  User ${user}`,
    `  ProxyCommand ${proxy.map(word).join(' ')}`,
    `  HostKeyAlias ${WORKSPACE_ALIAS}`,
    `  UserKnownHostsFile ${place(known)}`,
    `  GlobalKnownHostsFile ${nowhere}`,
    '  StrictHostKeyChecking yes',
    '  HostKeyAlgorithms ssh-ed25519',
    '  CheckHostIP no',
    '  UpdateHostKeys no',
    '  VerifyHostKeyDNS no',
    `  IdentityFile ${place(identity)}`,
    '  IdentitiesOnly yes',
    `  IdentityAgent ${agent ? place(agent) : 'none'}`,
    '  AddKeysToAgent no',
    '  PubkeyAuthentication yes',
    '  PreferredAuthentications publickey',
    '  PasswordAuthentication no',
    '  KbdInteractiveAuthentication no',
    '  HostbasedAuthentication no',
    '  GSSAPIAuthentication no',
    '  BatchMode yes',
    '  ForwardAgent no',
    '  ForwardX11 no',
    '  ClearAllForwardings yes',
    '  Tunnel no',
    '  PermitLocalCommand no',
    '  RequestTTY auto',
    `  ControlMaster ${kept ? 'auto' : 'no'}`,
    `  ControlPath ${kept ? place(kept) : 'none'}`,
    ...(kept ? [`  ControlPersist ${MACHINE_WORKSPACE_KEPT_S}`] : []),
    `  ConnectTimeout ${MACHINE_WORKSPACE_CONNECT_S}`,
    '  ServerAliveInterval 0',
    '',
  ].join('\n');
}

/**
 * What a session into the workspace of `host` is made of, for `person`, from the run that holds the sealed line, into that
 * of the computer labelled `computer`, whose line then stands, her own where none is: → { config (its text for the Host
 * `name`) } or { err }, the sentence why none. `tunnel` through the private network the two share, `node` the node the stream up runs on.
 */
export async function workspaceSession({ host, person, name, computer, tunnel = false, node = process.execPath, env = process.env, uid = process.getuid?.(), system = process.platform }) {
  const { e, work, err } = await heldRun({ host, person, computer });
  if (err) return { err };
  if (e.byApp && system === 'win32') return { err: WORKSPACE_SAYS.notByApp };
  const d = computer === undefined ? ownDoor(host, e, work) : await guestDoor({ host, person, computer, agent: e.byApp === true });
  if (d.err) return { err: d.err };
  const command = appCommandOf({ env, uid }), app = e.byApp ? appPlace(host) : null, identity = app?.pub ?? keyPlace(host).file;
  const proxy = [...(command ? [command, 'ssh-proxy'] : [node, SSH_PROXY]), ...(app ? [BY_AGENT.flag] : []), ...(tunnel ? [BY_TUNNEL.flag] : []), ...(computer === undefined ? [] : [computer]), '--host', host];
  for (const place of [identity, app?.agent ?? '', d.known, ...proxy]) if (UNSAFE.test(place)) return { err: WORKSPACE_SAYS.unsafe(place) };
  if (app && !reaches(app.agent)) return { err: WORKSPACE_SAYS.tooLong(app.agent) };
  return { config: workspaceSshConfig({ name, user: d.user, known: d.known, identity, agent: app?.agent, proxy, system, kept: computer === undefined ? keptAt(host, d, [identity, ...proxy], system) : null }) };
}

/* Her own workspace's door as the run's record keeps it, read again, never taken as the record says it: an account of one
 * word, this host's own known-hosts file, the run's own door. → { user, known } or { err }. */
function ownDoor(host, { running: { workDoor: d } }, work) {
  return !work || !d || typeof d.user !== 'string' || !SESSION_USER.test(d.user) || d.known !== workspacePlace(host).known || !fs.existsSync(d.known) ? { err: WORKSPACE_SAYS.noSession } : d;
}
/* The door of the workspace of the computer labelled `computer`, its line held first, that computer woken where it sleeps.
 * → { user, known } or { err }. */
async function guestDoor({ host, person, computer, agent }) {
  const { err, said } = await sshProxy({ host, person, agent, computer });
  if (err) return { err };
  if (typeof said.user !== 'string' || !SESSION_USER.test(said.user) || typeof said.computer !== 'string' || !GUEST_COMPUTER.test(said.computer)) return { err: GUEST_SAYS.ended(computer) };
  return { user: said.user, known: guestPlace(host, said.computer).known };
}

/* What ssh runs with: this user's own environment, without an agent's socket, a program that asks for a passphrase, or a display. */
const sshEnv = (env) => Object.fromEntries(Object.entries(env).filter(([k]) => !['SSH_AUTH_SOCK', 'SSH_ASKPASS', 'SSH_ASKPASS_REQUIRE', 'DISPLAY'].includes(k)));

/**
 * One session into the workspace, of the computer labelled `computer` or her own: the system's ssh run with the config of
 * its door written for it alone, the words `command` after the Host, its input, output and terminal this program's. → its
 * exit code, or { code: 1, err }.
 */
export async function sshIntoWorkspace({ host, person, command, computer, env = process.env, system = process.platform }) {
  const e = readState()[host];
  // no joining stands: her computer woken before ssh is told anything of it, the door it tells read once it is joined
  if (computer === undefined && person && e?.person === person && e.running?.sealed === true && e.running.joined !== true) {
    const up = await sshProxy({ host, person, agent: e.byApp === true });
    if (up.err) return { code: 1, err: up.err };
  }
  const s = await workspaceSession({ host, person, name: WORKSPACE_ALIAS, computer, system });
  if (s.err) return { code: 1, err: s.err };
  const ssh = toolOn(env, system, SSH);
  if (!ssh) return { code: 1, err: WORKSPACE_SAYS.noSsh(system) };
  if (computer !== undefined) sayAside(GUEST_SAYS.entering(computer));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-ssh-')), config = path.join(dir, 'config'), said = path.join(dir, 'said');
  try {
    fs.writeFileSync(config, s.config, { mode: 0o600 });
    const ended = await new Promise((done) => {
      // every word after `--` the far side's, never an option of ssh's, which reads options after the Host too
      const child = spawn(ssh, ['-F', config, WORKSPACE_ALIAS, ...(command.length ? ['--', ...command] : [])], { env: { ...sshEnv(env), [SSH_SAID_VARIABLE]: said }, stdio: 'inherit' });
      child.once('error', () => done({ code: 1, err: WORKSPACE_SAYS.noSsh(system) }));
      child.once('exit', (code, signal) => done({ code: code ?? 128 + (os.constants.signals[signal] ?? 0) }));
    });
    if (fs.existsSync(said)) process.stderr.write(fs.readFileSync(said, 'utf8'));
    return ended;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/* The verb `atelier ssh [<room>] [--host <url>] [-- command…]`. */
export async function sshVerb() {
  const fail = failer('ssh');
  const { opts, words: [word], rest } = readArgs(process.argv.slice(2), { usage: WORKSPACE_SAYS.sshUsage.slice('usage: '.length), options: [HOST], most: 1, rest: true }, fail);
  const computer = roomNamed(word);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const host = await lineHost(opts.host, fail, WORKSPACE_SAYS.notHeld);
  const r = await sshIntoWorkspace({ host, person: linePerson(host), command: rest, computer });
  if (r.err) process.stderr.write(`atelier ssh: ${r.err}\n`);
  process.exit(r.code);
}

/* The verb `atelier ssh-config [<room>] [--tunnel] [--host <url>]`: the block for ~/.ssh/config, printed; nothing written. */
export async function sshConfigVerb() {
  const fail = failer('ssh-config');
  const { opts, words: [word] } = readArgs(process.argv.slice(2), { usage: WORKSPACE_SAYS.configUsage.slice('usage: '.length), options: [HOST, BY_TUNNEL], most: 1 }, fail);
  const computer = roomNamed(word);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const tunnel = opts.tunnel === true;
  if (tunnel && computer !== undefined) fail(TUNNEL_SAYS.ownOnly, 1);
  if (computer !== undefined && hostOfBlock(computer) === WORKSPACE_HOST) fail(WORKSPACE_SAYS.myTaken, 1);
  const host = await lineHost(opts.host, fail, WORKSPACE_SAYS.notHeld);
  const s = await workspaceSession({ host, person: linePerson(host), name: tunnel ? TUNNEL_HOST : hostOfBlock(computer), computer, tunnel });
  if (s.err) fail(s.err, 1);
  process.stdout.write(`${(computer === undefined ? SSH_CONFIG_NOTE : ROOM_CONFIG_NOTE).join('\n')}\n${s.config}`);
}
