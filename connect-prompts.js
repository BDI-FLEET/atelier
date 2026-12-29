/* atelier connect · a prompt from a program on this computer to her agent, as her: `atelier prompt "<words>"`, up the
 * sealed line, its final text printed. Her agent is woken for it and may act on it as on a message of hers for this
 * computer; what still waits for her own word in the chat is in docs/CLI.md. That is what sets it apart from atelier ask
 * (connect-says.js), whose words are information.
 *
 * Any program run as her may call it, so it works only while she gives her agent this whole computer in the Atelier app and
 * did not switch it off there: her own word on it is `prompts` in the sealed record of her commands (connect-state.js),
 * which only the app's word on its pipe changes (connect-app.js), and it counts only where the app keeps the key that seals
 * it in the Keychain. The verb asks the run
 * whether it is on before it hands anything; the run reads it again for every prompt, and once more as it goes up.
 *
 * A program hands its words to the run that holds the line of that host through a folder of that host's own
 * (connect-handed.js), so no run of another host takes them. One prompt at a time. Where no joining stands her computer is
 * asked awake first, as for atelier ssh. A prompt goes up only on a joining whose computer said its bounds for them and
 * was answered `prompts` in the hello (machine-prompts.js has the frames, the bounds and the sentences); what comes of it is
 * waited for as long as those bounds say, and handed back. Words travel as those of atelier ask do (saidWords).
 *
 * Each prompt is two lines of this computer's log and of its report, as it starts and as it ends, one refused at once a
 * single one: its first line with secrets hidden, how it ended and how many characters it or its answer held.
 */
import { PROMPT_AWAY, promptBoundsOf, promptFrame, promptedOf, promptsReport } from './machine-prompts.js';
import { cutToLine } from './machine.js';
import { handedIn } from './connect-handed.js';
import { saidWords, NOT_WAITED } from './connect-says.js';
import { answers, promptLine, promptsLately, lineHost } from './connect-state.js';
import { stayName } from './connect-stay.js';
import { linePerson } from './connect-signin.js';
import { askRun } from './connect-state.js';
import { heldRun, WORKSPACE_SAYS } from './connect-workspace.js';
import { failer, inSandbox } from './ops.js';
import { NO_LOGIN_IN_SANDBOX } from './session.js';
import { readArgs, HOST } from './args.js';
import { pipedValue } from './value-in.js';
import { outsideLine } from './terminal-select.js';
import { MACHINE_PROMPT_CHARS, MACHINE_PROMPT_ANSWER_CHARS, MACHINE_PROMPT_QUEUE_MS, MACHINE_PROMPT_WAIT_MS, MACHINE_SAYS_MARGIN_MS, MACHINE_SAYS_LOOK_MS, MACHINE_SAYS_TAKE_MS, MACHINE_SAYS_KEPT_MS,
  MACHINE_WAKE_MAX_MS, MACHINE_WAKE_JOIN_MS, MACHINE_LATELY, SAID_HOST_CHARS } from './limits.js';

/* What this program says of a prompt where her computer has no sentence for it. */
export const PROMPTS_HERE = Object.freeze({
  off: 'prompts are off on this computer: turn them on in the Atelier app',
  turnedOff: 'prompts were turned off on this computer before the answer came: the prompt may have been acted on',
  notTaken: 'your computer does not take prompts yet: it is older than this program, and nothing was asked',
  notYet: 'your computer was not told yet that prompts are on here, and nothing was asked: try again in a moment',
  notAwake: 'your computer did not wake up in time, and nothing was asked: try again in a moment',
  noAnswer: 'the atelier connect that holds this computer\'s line handed no answer back: the prompt may have been acted on',
  cut: (most) => `the answer was longer than ${most} characters: what is printed is its beginning`,
  folder: (at) => `${at} is not a folder of this user's alone: nothing was asked`,
  /* `on` whether they are now, `word` her own word on them, null where she said none or it is not known. */
  status: (on, word) => (on ? `Prompts: on, ${word ? 'as you chose' : 'by default, since this computer is given to your agent whole'}. Any program run as you here can prompt your agent as you, with atelier prompt. You turn them off in the Atelier app.`
    : word === 'off' ? 'Prompts: off, as you chose. You turn them on in the Atelier app.'
      : 'Prompts: off now. They are on by default while the Atelier app is connected and this computer is given to your agent whole, unless you turned them off there.'),
  usage: 'usage: atelier prompt "<words>" [--host <url>]   (or the words on its input)',
});
/* Why the app's word that turns prompts on was not taken, for the app to show. */
export const PROMPTS_SWITCH_SAYS = Object.freeze({
  keyInFile: 'Prompts were not turned on: on this Mac Atelier keeps its key in a file, which any program can read. They need the Atelier app that keeps it in your Keychain.',
  paused: 'Prompts were not turned on: your agent is not given this Mac now. Press Resume first.',
});

export const PROMPTS_SETTINGS = Object.freeze({ wordsChars: MACHINE_PROMPT_CHARS, answerChars: MACHINE_PROMPT_ANSWER_CHARS, queueMs: MACHINE_PROMPT_QUEUE_MS, answerWaitMs: MACHINE_PROMPT_WAIT_MS,
  marginMs: MACHINE_SAYS_MARGIN_MS, lookMs: MACHINE_SAYS_LOOK_MS, takeMs: MACHINE_SAYS_TAKE_MS, keptMs: MACHINE_SAYS_KEPT_MS, wakeJoinMs: MACHINE_WAKE_JOIN_MS });

/* The folder prompts for the line at `host` are handed through. */
export const promptsHanded = (host) => handedIn('prompts', stayName(host));
/* What the log keeps of a prompt's words: its first line, every shape of a secret hidden in the whole before it is cut. */
const firstLine = (words) => cutToLine((saidWords(words, Number.MAX_SAFE_INTEGER) ?? '').split('\n')[0]);
/* The first `most` characters of `text`, no half of one left at its end. */
const beginning = (text, most) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text);
/* What became of a prompt her computer said `away` of: not answered, where her agent may have acted on it, else refused. */
const awayDid = (away) => ([PROMPT_AWAY.gone, PROMPT_AWAY.herFirst].includes(away) || away.endsWith(PROMPT_AWAY.noAnswer('')) ? 'unanswered' : 'refused');
const count = (words) => (typeof words === 'string' ? words.length : 0);

/**
 * The run's part, while it holds the line at `host`: `o` = { host, settings?, now?, agent() her agent's name as the line said
 * it, kept() her commands as kept now (connect-state.js runAt), given() whether prompts are on beside her whole computer in
 * force on the joining now, send(frame) → whether it went up the joining now, wake() her computer asked awake where no
 * joining stands, → null once one does or why none does, report() }. → { joined(the first frame's `joined`, sealed),
 * offered() whether the hello says PROMPTS_CAN, said(whether it did) once that hello went up, heard(frame) the answer to a
 * `prompted`, undefined for another frame, reportOf(), busy(), watch(), apart(), start(), end() }.
 */
export function promptsAt(o) {
  const S = { ...PROMPTS_SETTINGS, ...o.settings }, handed = promptsHanded(o.host), now = o.now ?? Date.now;
  /* Her computer's bounds on the joining now; whether that joining's hello went up, and whether it said PROMPTS_CAN. */
  let bounds = null, open = false, inHello = false, inHand = null, looking = null;
  const log = (did, words, chars, why) => { promptLine(o.host, { did, words: firstLine(words), chars, why }, new Date(now()).toISOString()); void o.report(); };
  const timed = (ms, act) => { clearTimeout(inHand.timer); inHand.timer = setTimeout(act, ms); inHand.timer.unref?.(); };

  /* The prompt in hand over: `body` handed to its program, its end logged. */
  function over(did, body, chars) {
    const h = inHand;
    inHand = null;
    clearTimeout(h.timer);
    handed.result(h.ref, body);
    log(did, h.words, chars ?? h.words.length, body.away);
  }
  const refused = (why) => over('refused', { away: why });
  const unanswered = (why) => over('unanswered', { away: why });

  /* The prompt in hand sent up the joining that stands, or why it is not. */
  function sent() {
    if (!o.kept().prompts) return refused(PROMPTS_HERE.off);
    if (!bounds) return refused(PROMPTS_HERE.notTaken);
    if (!inHello || !o.given()) return refused(PROMPTS_HERE.notYet);
    const most = Math.min(S.wordsChars, bounds.wordsChars);
    if (inHand.words.length > most) return refused(PROMPT_AWAY.tooLong(most));
    if (!o.send(promptFrame(inHand.ref, inHand.words))) return refused(WORKSPACE_SAYS.notJoined);
    inHand.up = true;
    timed(Math.min(S.queueMs, bounds.queueMs) + Math.min(S.answerWaitMs, bounds.answerWaitMs) + S.marginMs, () => unanswered(PROMPT_AWAY.noAnswer(o.agent())));
  }

  async function handle(ref, body) {
    const said = body?.words, no = (why) => { log('refused', said, count(said), why); handed.result(ref, { away: why }); };
    if (!o.kept().prompts) return no(PROMPTS_HERE.off);
    if (inHand) return no(PROMPT_AWAY.another);
    const words = saidWords(said, S.wordsChars);
    if (words === null) return no(PROMPT_AWAY.tooLong(S.wordsChars));
    const mine = inHand = { ref, words, up: false, timer: null };
    log('asked', words, words.length);
    if (open) return sent();
    const why = await o.wake();
    if (inHand !== mine || mine.up) return;
    if (why !== null) return refused(why === WORKSPACE_SAYS.notAwake ? PROMPTS_HERE.notAwake : why);
    // joined, its hello about to go up, which sends the prompt (said)
    timed(S.wakeJoinMs, () => refused(PROMPTS_HERE.notAwake));
  }

  return {
    joined(first, sealed) { bounds = sealed ? promptBoundsOf(first) : null; open = false; inHello = false; },
    offered: () => !!bounds && o.given() === true,
    said(can) { open = true; inHello = can; if (inHand && !inHand.up) sent(); },
    heard(f) {
      const p = promptedOf(f);
      if (p === undefined) return undefined;
      if (!p || !inHand?.up || p.ref !== inHand.ref) return { refused: NOT_WAITED };
      if (p.away !== undefined) { const why = outsideLine(p.away, SAID_HOST_CHARS) || PROMPT_AWAY.noAnswer(o.agent()); over(awayDid(why), { away: why }); return { ok: true }; }
      const most = Math.min(S.answerChars, bounds?.answerChars ?? S.answerChars), text = saidWords(p.said, Number.MAX_SAFE_INTEGER) ?? '';
      const cut = p.cut || text.length > most;
      over('answered', { said: beginning(text, most), ...(cut ? { cut: most } : {}) }, Math.min(text.length, most));
      return { ok: true };
    },
    reportOf() { const { prompts: on, promptsAt: at } = o.kept(); return promptsReport({ on, at, lately: promptsLately(o.host, MACHINE_LATELY) }); },
    busy: () => !!inHand,
    /* Her switch read again: turned off, the prompt in hand is given up here. */
    watch() { if (inHand && !o.kept().prompts) (inHand.up ? unanswered(PROMPTS_HERE.turnedOff) : refused(PROMPTS_HERE.off)); },
    apart() { bounds = null; open = false; inHello = false; if (inHand?.up) unanswered(PROMPT_AWAY.gone); },
    start() { handed.make(); looking ??= setInterval(() => handed.look((ref, body) => void handle(ref, body), S.keptMs), S.lookMs); looking.unref?.(); },
    end() { clearInterval(looking); looking = null; if (inHand) (inHand.up ? unanswered(PROMPT_AWAY.gone) : refused(WORKSPACE_SAYS.notJoined)); },
  };
}

/**
 * One prompt: `words` handed to the run that holds the line at `host` for `person`, and what came of it: → { code, out?,
 * err? }, 0 with the final text, `err` beside it only where it was cut, 1 with the sentence why there is none. One refused
 * before it reached the run is one line of the log.
 */
export async function promptCall({ host, person, words, settings = {}, now = Date.now }) {
  const S = { ...PROMPTS_SETTINGS, ...settings }, handed = promptsHanded(host);
  const refused = (why) => { promptLine(host, { did: 'refused', words: firstLine(words), chars: count(words), why }, new Date(now()).toISOString()); return { code: 1, err: why }; };
  if (saidWords(words, S.wordsChars) === null) return refused(PROMPT_AWAY.tooLong(S.wordsChars));
  const { e, err } = await heldRun({ host, person });
  if (err) return refused(err);
  if (!e.byApp || (await askRun(host, { ask: 'given' }))?.prompts !== true) return refused(PROMPTS_HERE.off);
  if (!handed.make()) return refused(PROMPTS_HERE.folder(handed.path()));
  const { untaken, said } = await handed.over({ words }, { takeMs: S.takeMs, lookMs: S.lookMs, now, stands: () => answers(e.running),
    waitMs: MACHINE_WAKE_MAX_MS + S.wakeJoinMs + S.queueMs + S.answerWaitMs + 2 * S.marginMs });
  if (untaken) return refused(WORKSPACE_SAYS.notHeld);
  if (typeof said?.said === 'string') return { code: 0, out: said.said, ...(said.cut ? { err: PROMPTS_HERE.cut(said.cut) } : {}) };
  return { code: 1, err: typeof said?.away === 'string' ? outsideLine(said.away, SAID_HOST_CHARS) : PROMPTS_HERE.noAnswer };
}

/* The verb `atelier prompt`: its words from its arguments, else from its input where that is no terminal; the final text
 * on stdout. */
export async function promptVerb() {
  const fail = failer('prompt');
  const { opts, words, rest } = readArgs(process.argv.slice(2), { usage: PROMPTS_HERE.usage.slice('usage: '.length), options: [HOST], most: Number.MAX_SAFE_INTEGER, rest: true }, fail);
  if (inSandbox()) fail(NO_LOGIN_IN_SANDBOX, 1);
  const given = [...words, ...rest];
  if (!given.length && process.stdin.isTTY) fail(PROMPTS_HERE.usage);
  const text = given.length ? given.join(' ') : await pipedValue(process.stdin);
  const host = await lineHost(opts.host, fail, WORKSPACE_SAYS.notHeld);
  const r = await promptCall({ host, person: linePerson(host), words: text });
  if (r.err) process.stderr.write(`atelier prompt: ${r.err}\n`);
  // the exit waits for the whole text to be read, however slow its reader
  process.stdout.write(r.out ? `${r.out}\n` : '', () => process.exit(r.code));
}
