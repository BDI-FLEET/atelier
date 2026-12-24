/* atelier connect · words from a program on this computer to her agent, up the sealed line: `atelier ask "<question>"`
 * asks a question and prints the answer, `atelier tell "<words>"` hands a result and waits for nothing but whether it was
 * told. What goes up is words from her computer, never her instruction: her computer tells them to the agent as a line of
 * its own, on no message of hers, and only to its session while it runs and is quiet; else the caller is told at once that
 * her agent is not at hand, and nothing waits anywhere.
 *
 * Any program run as her may call it. It works only while a run of atelier connect (the Atelier app's, the background's,
 * or one in a terminal) holds the sealed line for the person this computer is signed in as, and her commands are given
 * here at Run as me (connect-run.js, the level `unwalled` in force on the joining now): the run checks that again for
 * every call, and refuses in one sentence where it does not hold. A program hands its words to the run through a folder of
 * its own, `says/` (connect-handed.js).
 *
 * Up the line (contract/machine-says.ts): { says: { ref, kind, words } }, no `n`, only where her computer said its bounds
 * for them in its first frame (MachineJoined `says`), which this computer then answers with `says` in its hello; one at a
 * time. Down: { heard: { ref, said | told | away } }, answered { ok: true }. The answer is printed on stdout and nothing
 * else, words alone, every character a screen hides made a space; a refusal on stderr, exit 1. Each call is one line of
 * this computer's log: asked or told, how many characters, never the words.
 *
 * The copy of the core's contract/machine-says.ts this program reads is the first part below (test/connect-says.test.js
 * and the core's contract/machine-says.test.ts hold it to the contract's values).
 */
import { UNSEEN, hideSecrets } from './machine.js';
import { handedIn } from './connect-handed.js';
import { readState, runOf, answers, logLine, lineHost } from './connect-state.js';
import { linePerson } from './connect-signin.js';
import { askRun } from './connect-workspace.js';
import { failer, inSandbox } from './ops.js';
import { NO_LOGIN_IN_SANDBOX } from './session.js';
import { readArgs, HOST } from './args.js';
import { outsideLine } from './terminal-select.js';
import { MACHINE_SAYS_CHARS, MACHINE_SAYS_ANSWER_CHARS, MACHINE_SAYS_WAIT_MS, MACHINE_SAYS_MARGIN_MS, MACHINE_SAYS_LOOK_MS, MACHINE_SAYS_TAKE_MS, MACHINE_SAYS_KEPT_MS, SAID_HOST_CHARS } from './limits.js';

/* The word of the hello that this computer sends words up, said only to a computer that said its bounds for them. */
export const SAYS_CAN = 'says';
/* A question told to the agent, by the id its computer gives it: idShape('ms'). */
export const MACHINE_SAID_ID = /^ms-[0-9a-f]{8}(?:[0-9a-f]{24})?$/;
/* A program's call here, by the reference this computer gives it: 32 hex. */
export const SAYS_REF = /^[0-9a-f]{32}$/;
/* A question waiting for the agent's answer, or a result handed to it. */
export const SAYS_KINDS = Object.freeze(['ask', 'tell']);
/* Why nothing more comes of a program's words, the one sentence its caller reads. */
export const SAYS_AWAY = Object.freeze({
  notAtHand: (agent) => `${agent} is not at hand now: nothing was told, ask again later`,
  busy: 'another question from this computer waits for its answer now: ask again once it is answered',
  tooMany: (most) => `${most} questions from this computer in the last hour already: ask again later`,
  tooLong: (most) => `the words are empty or longer than ${most} characters: nothing was told`,
  noAnswer: (agent) => `${agent} did not answer in time`,
  gone: 'the line to her computer went before an answer came',
});

const HIDDEN = new RegExp(UNSEEN.source.replace('\\u0000-\\u001f', '\\u0000-\\u0009\\u000b-\\u001f'), 'gu');
/* Words as they travel the line, either way: line breaks as `\n`, every other character a screen hides or reorders a
 * space, each line's end and the words trimmed, then every shape of a secret hidden; null where nothing is left or they
 * are longer than `most` characters before the hiding, never cut. */
export function saidWords(text, most) {
  if (typeof text !== 'string') return null;
  const words = text.replace(/\r\n?/g, '\n').replace(HIDDEN, ' ').split('\n').map((l) => l.trimEnd()).join('\n').trim();
  return words && words.length <= most ? hideSecrets(words).text : null;
}

/* What this program says of a program's words where her computer has no sentence for it. */
export const SAYS_HERE = Object.freeze({
  notHeld: 'no atelier connect holds this computer\'s sealed line for you now: open the Atelier app and press Connect, then ask again',
  notGiven: 'your agent is not given this computer now: words reach it only while you give it this computer at Run as me (Connect in the Atelier app), and the line is joined',
  notTaken: 'the atelier connect that holds this computer\'s line did not take the words: nothing was told',
  noAnswer: 'no answer came in time',
  folder: (at) => `${at} is not a folder of this user's alone: nothing was handed`,
  usage: (kind) => `usage: atelier ${kind} "<${kind === 'ask' ? 'question' : 'words'}>" [--host <url>]`,
});
/* What her computer is told of an answer no program here waits for. */
export const NOT_WAITED = 'no call of this computer waits for that';
/* The log's words for a program's words: asked, told, refused before it went up. */
export const SAYS_DIDS = Object.freeze({ ask: 'agent-asked', tell: 'agent-told', refused: 'agent-refused' });

/* The folder a program's words are handed through. */
const HANDED = handedIn('says');
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/* The lower of this program's own bound and her computer's, where hers is a whole number above 0. */
const lower = (own, theirs) => Math.min(own, Number.isInteger(theirs) && theirs > 0 ? theirs : own);

/* Her computer's bounds as its first frame said them (SaysBounds), or null where it said none it can be held to. */
export const saysBoundsOf = (b) => isObject(b) && ['wordsChars', 'answerChars', 'answerWaitMs'].every((k) => Number.isInteger(b[k]) && b[k] > 0)
  ? { wordsChars: b.wordsChars, answerChars: b.answerChars, answerWaitMs: b.answerWaitMs } : null;

export const SAYS_SETTINGS = Object.freeze({ wordsChars: MACHINE_SAYS_CHARS, answerChars: MACHINE_SAYS_ANSWER_CHARS, waitMs: MACHINE_SAYS_WAIT_MS,
  marginMs: MACHINE_SAYS_MARGIN_MS, lookMs: MACHINE_SAYS_LOOK_MS, takeMs: MACHINE_SAYS_TAKE_MS, keptMs: MACHINE_SAYS_KEPT_MS });

/**
 * The run's part, while it holds the line: `o` = { settings?, agent() her agent's name as the line said it, given()
 * whether her agent is given this computer now on a sealed joining (its own word counts there and her level in force is
 * `unwalled`), send(frame) → whether it went up the joining now, did(did, chars, why?) a line of the log }. → { joined(first
 * frame's `joined`, sealed) whether the hello says SAYS_CAN, onHeard(heard) its answer, busy(), apart(), start(), end() }.
 */
export function saysAt(o) {
  const S = { ...SAYS_SETTINGS, ...o.settings };
  /* Her computer's bounds on the joining now, and whether this joining's hello said SAYS_CAN: words go up only where both hold and her agent is given this computer now. */
  let bounds = null, inHello = false, inHand = null, timer = null;
  const given = () => !!bounds && o.given() === true;
  const settle = (body) => { const h = inHand; inHand = null; if (h) { clearTimeout(h.timer); HANDED.result(h.ref, body); } };

  function handle(ref, body) {
    const kind = body?.kind;
    if (!SAYS_KINDS.includes(kind)) return;
    const refused = (why) => { o.did(SAYS_DIDS.refused, typeof body.words === 'string' ? body.words.length : 0, why); HANDED.result(ref, { away: why }); };
    if (!inHello || !given()) return refused(SAYS_HERE.notGiven);
    if (inHand) return refused(SAYS_AWAY.busy);
    const most = lower(S.wordsChars, bounds.wordsChars), words = saidWords(body.words, most);
    if (words === null) return refused(SAYS_AWAY.tooLong(most));
    if (!o.send({ says: { ref, kind, words } })) return refused(SAYS_AWAY.gone);
    inHand = { ref, timer: setTimeout(() => settle({ away: SAYS_AWAY.noAnswer(o.agent()) }), lower(S.waitMs, bounds.answerWaitMs) + S.marginMs) };
    inHand.timer.unref?.();
    o.did(SAYS_DIDS[kind], words.length);
  }

  return {
    joined(first, sealed) { bounds = sealed ? saysBoundsOf(first?.says) : null; inHello = given(); return inHello; },
    onHeard(h) {
      if (!isObject(h) || !inHand || h.ref !== inHand.ref) return { refused: NOT_WAITED };
      if (typeof h.said === 'string') {
        const words = saidWords(h.said, lower(S.answerChars, bounds?.answerChars));
        settle(words === null ? { away: SAYS_HERE.noAnswer } : { said: words });
      } else if (h.told === true) settle({ told: true });
      else settle({ away: outsideLine(h.away, SAID_HOST_CHARS) || SAYS_HERE.notTaken });
      return { ok: true };
    },
    busy: () => !!inHand,
    apart() { bounds = null; inHello = false; settle({ away: SAYS_AWAY.gone }); },
    start() { HANDED.make(); timer ??= setInterval(() => HANDED.look(handle, S.keptMs), S.lookMs); timer.unref?.(); },
    end() { clearInterval(timer); timer = null; settle({ away: SAYS_AWAY.gone }); },
  };
}

/**
 * Whether a run holds the sealed line at `host` for `person`, with her agent given this computer: null where it does, or
 * the sentence why not. The run checks it again for each call; this only spares a program the wait.
 */
export async function heldFor(host, person) {
  const e = readState()[host];
  if (!person || !e || e.person !== person || e.running?.sealed !== true || !(await answers(e.running))) return SAYS_HERE.notHeld;
  const run = e.byApp ? await askRun(host, { ask: 'given' }) ?? {} : runOf(e, person);
  return run.on && run.level === 'unwalled' ? null : SAYS_HERE.notGiven;
}

/**
 * One call: `kind`'s words handed to the run that holds the line at `host` for `person`, and what came of them: → { code,
 * out?, err? }, 0 with the answer (none for tell), 1 with the sentence why not. Each call refused before it reached the
 * run is one line of the log.
 */
export async function saysCall({ host, person, kind, words, settings = {}, now = Date.now }) {
  const S = { ...SAYS_SETTINGS, ...settings };
  const refused = (why) => { logLine(host, SAYS_DIDS.refused, null, new Date(now()).toISOString(), why, String(words ?? '').length); return { code: 1, err: why }; };
  if (saidWords(words, S.wordsChars) === null) return refused(SAYS_AWAY.tooLong(S.wordsChars));
  const not = await heldFor(host, person);
  if (not) return refused(not);
  if (!HANDED.make()) return refused(SAYS_HERE.folder(HANDED.path()));
  const { untaken, said: body } = await HANDED.over({ kind, words }, { takeMs: S.takeMs, waitMs: S.waitMs + 2 * S.marginMs, lookMs: S.lookMs, now });
  if (untaken) return refused(SAYS_HERE.notHeld);
  if (typeof body?.said === 'string') return { code: 0, out: saidWords(body.said, Number.MAX_SAFE_INTEGER) ?? '' };
  if (body?.told === true) return { code: 0 };
  return { code: 1, err: typeof body?.away === 'string' ? outsideLine(body.away, SAID_HOST_CHARS) : SAYS_HERE.noAnswer };
}

/* The verb `atelier <kind>`: its words from its arguments, the host as the others take it, the answer on stdout. */
export async function saysVerb(kind) {
  const fail = failer(kind);
  const { opts, words, rest } = readArgs(process.argv.slice(2), { usage: SAYS_HERE.usage(kind).slice('usage: '.length), options: [HOST], most: Number.MAX_SAFE_INTEGER, rest: true }, fail);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const text = [...words, ...rest].join(' ');
  if (!text.trim()) fail(SAYS_HERE.usage(kind));
  const host = await lineHost(opts.host, fail, SAYS_HERE.notHeld);
  const r = await saysCall({ host, person: linePerson(host), kind, words: text });
  if (r.out) process.stdout.write(`${r.out}\n`);
  if (r.err) process.stderr.write(`atelier ${kind}: ${r.err}\n`);
  process.exit(r.code);
}
