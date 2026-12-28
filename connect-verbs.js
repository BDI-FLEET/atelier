/* atelier connect · her verbs through this computer's line: a verb of the atelier command here, asked as her of her own
 * computer with no other sign-in, on one stream `verbs` of the sealed joining (machine-session.js STREAM_TO; the core's
 * contract/machine-session.ts VerbStreams, VerbAsk, VerbUp, VerbDown). ops.js runOp takes this road where herLine answers
 * one, the same for every verb; anything else goes to the host as before.
 *
 * It is there only while all of these hold: this computer is paired with the verb's host; the run that holds its line is up
 * and says it takes her verbs (`verbs` in its record), which is so while she switched it on here (connect-state.js verbsAt)
 * and her computer, once joined, said its bounds for them; the verb is one of DEVICE_VERBS; and it is for her own computer,
 * never another nor a workspace of it. Who else is signed in here, or how many computers she has, plays no part, but where
 * atelier login is signed in at that host as another person the verb is that person's, and goes to the host.
 *
 * A remote names a computer by its label, and nothing on the line says which label her own computer has: it is kept here as
 * the host last said it (own-computer.js listingAt), by the host and the person it is of:
 *
 *   own-names   { "<host>": { person, name } }   beside login's credentials, mode 0600
 *
 * The verb connects to the run's door (connect-workspace.js), writes { token, to: 'verbs', wakes: true } and waits for
 * { ok: true, lineBytes }, her computer woken first where it sleeps ({ waking: true }); only then it writes its ask, so one
 * stopped while it waits asked nothing. { refused } before that: nothing was asked, `none` beside it where this road is not
 * there at all. From then on each side writes JSON lines: up, the ask, then bodies each under a number of its own; down,
 * what a verb says, a body's answer under its number, and its end. The connection closed here ends the verb, as Ctrl-C does.
 *
 * Kept free of packages (node builtins and the files beside it).
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { credentialsDir, readCredentials, sessionFor } from './session.js';
import { readState, answers, workOf } from './connect-state.js';
import { DEVICE_VERBS } from './machine-verbs.js';
import { OWN } from './args.js';
import { outsideLine } from './terminal-select.js';
import { SAID_HOST_CHARS } from './limits.js';

/* The word of the hello, and of a stream's open, that the atelier command here asks her verbs of her computer. */
export const VERBS_CAN = 'verbs';

export const VERBS_SAYS = Object.freeze({
  waking: 'waking your computer: this goes on once it is up',
  ownOnly: 'the atelier command goes through this computer\'s line to your own computer alone',
  off: 'the atelier command is not switched on for this computer\'s line',
  notTaken: 'your computer does not take the atelier command over this computer\'s line: it may be older than this program',
  unanswered: 'your computer closed the stream with no answer: it may have as many verbs of yours open as it takes, or its line ended: try again',
  ended: 'the stream to your computer ended before the verb was asked: try again',
  tooLong: (most) => `what goes into the verb is longer than the ${most} bytes your computer takes at once`,
  openApp: 'open the Atelier app and type this again: it then goes through the app, with no sign-in of its own',
  runConnect: 'start atelier connect and type this again: it then goes through that, with no sign-in of its own',
  on: 'The atelier command goes through this computer\'s line to your own computer now, as you, with no other sign-in. Any program run as you here can use it so, a command your agent runs here among them. atelier connect verbs off ends it.',
  turnedOff: 'The atelier command no longer goes through this computer\'s line.',
  wasOff: 'The atelier command did not go through this computer\'s line.',
  atTerminal: 'this is switched on only by a person at a terminal on this computer, so nothing changed: type atelier connect verbs on there',
  notPaired: (name) => `this computer is not connected to ${name} yet: type atelier connect first`,
  byApp: 'the Atelier app switches this: Use Atelier from the Terminal, in its window',
  status: (on, byApp) => `The atelier command: ${on ? 'goes through this computer\'s line to your own computer, as you.' : 'does not go through this computer\'s line.'} ${byApp ? 'You switch it in the Atelier app: Use Atelier from the Terminal.' : `atelier connect verbs ${on ? 'off ends it' : 'on switches it on'}.`}`,
});

const namesPath = () => path.join(credentialsDir(), 'own-names');
const namesKept = () => { try { const k = JSON.parse(fs.readFileSync(namesPath(), 'utf8')); return k && typeof k === 'object' && !Array.isArray(k) ? k : {}; } catch { return {}; } };
/* What `host` last called the own computer of `person`, or null. */
export const ownNameAt = (host, person) => { const e = namesKept()[host]; return person && e?.person === person && typeof e.name === 'string' ? e.name : null; };
/* That name kept as the host says it now, none where it says the person has no computer of their own; one that cannot be written is only not known the next time. */
export function keepOwnName(host, person, name) {
  if (!person || ownNameAt(host, person) === name) return;
  const { [host]: _was, ...rest } = namesKept(), tmp = `${namesPath()}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(name === null ? rest : { ...rest, [host]: { person, name } }, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(tmp, namesPath());
  } catch {}
}

/**
 * Her line to her own computer for `verb` at `host`, on the computer and workspace the verb names: → { work, token, name },
 * the run's door, its token and that computer's name where it is known; { unnamed: true } where all that lacks is whether
 * the name the verb gives is her own computer's; { or }, how to have the line where its run is not up; {} where it is not there.
 */
export async function herLine(host, { computer, workspace }, verb) {
  if (!DEVICE_VERBS.includes(verb) || workspace) return {};
  const e = readState()[host], login = sessionFor(readCredentials(), host)?.person?.id;
  if (e?.sealed !== true || !e.person || (login !== undefined && login !== e.person)) return {};
  const name = ownNameAt(host, e.person), own = !computer || computer === OWN || computer === name;
  if (!own && name !== null) return {};
  if (e.running?.sealed !== true || !(await answers(e.running))) {
    if (!own) return {};
    if (e.byApp) return e.verbs?.on === false ? {} : { or: VERBS_SAYS.openApp };
    return e.verbs?.on === true ? { or: VERBS_SAYS.runConnect } : {};
  }
  const work = e.running.verbs === true ? workOf(e.running) : null;
  if (!work) return {};
  return own ? { work, token: e.running.token, name } : { unnamed: true };
}

/* The JSON lines of a stream of bytes, each as it came; a line that is no JSON is left out. */
export async function* jsonLines(body) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true });
    for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
      let f;
      try { f = JSON.parse(buf.slice(0, nl)); } catch { f = null; }
      buf = buf.slice(nl + 1);
      if (f) yield f;
    }
  }
}

/**
 * One verb asked on her line (herLine's answer): `ask` as the contract's VerbAsk, `waking()` told while her computer is
 * woken. → { frames, into, close }: what the verb says, as the host's stream says it; `into(body)` what goes into it, → her
 * computer's answer; `close()` its end here. Or { refused, none } where nothing was asked.
 */
export async function verbAsked({ work, token }, ask, waking) {
  const socket = net.connect(work), lines = jsonLines(socket), waits = new Map();
  socket.on('error', () => {});
  socket.write(`${JSON.stringify({ token, to: VERBS_CAN, wakes: true })}\n`);
  const said = async () => { try { return (await lines.next()).value; } catch { return undefined; } };
  let first = await said();
  if (first?.waking === true) { waking(); first = await said(); }
  if (first?.ok !== true) {
    socket.destroy();
    return { refused: outsideLine(first?.refused, SAID_HOST_CHARS) || VERBS_SAYS.ended, none: first?.none === true };
  }
  socket.write(`${JSON.stringify(ask)}\n`);
  let last = 0;
  return {
    frames: (async function* () {
      let heard = false;
      for await (const { n, ...f } of lines) {
        heard = true;
        if (n === undefined) yield f; else { waits.get(n)?.(f); waits.delete(n); }
      }
      if (!heard) yield { refused: VERBS_SAYS.unanswered };
    })(),
    into: (body) => new Promise((done, fail) => {
      const n = ++last, line = `${JSON.stringify({ n, ...body })}\n`;
      if (Buffer.byteLength(line) > first.lineBytes) { fail(new Error(VERBS_SAYS.tooLong(first.lineBytes))); return; }
      waits.set(n, done);
      socket.write(line);
    }),
    close: () => socket.destroy(),
  };
}
