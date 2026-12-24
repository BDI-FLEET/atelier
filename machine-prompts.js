/* atelier · a program's prompt to her agent as her, in the contract's own words.
 *
 * The CLI cannot import the core, so this file carries its copy of what the core's contract/machine-prompts.ts says of a
 * prompt: the word of the hello, a prompt's reference, her computer's bounds, the two frames, how a prompt ended and why
 * nothing more comes of one. Every word and shape the two sides share stands here and nowhere else in this program
 * (test/machine-prompts.test.js holds it to the contract's values).
 *
 * Up the sealed line, unasked and with no `n`: { prompt: { ref, words } }. Down: { n, prompted: { ref, said, cut? } |
 * { ref, away } }, answered { n, ok: true }.
 *
 * Kept free of packages and of every other file of this program.
 */

/* The word of the hello that a program here may prompt her agent as her, said only to a computer that said its bounds. */
export const PROMPTS_CAN = 'prompts';
/* A prompt, by the reference this computer gives it: 32 hex. */
export const PROMPT_REF = /^[0-9a-f]{32}$/;
/* What became of a prompt, as the log and the machine's report say it: handed to her agent, answered, ended with no
 * answer, refused. */
export const PROMPT_DIDS = Object.freeze(['asked', 'answered', 'unanswered', 'refused']);
/* Why nothing more comes of a prompt, the one sentence its caller reads. */
export const PROMPT_AWAY = Object.freeze({
  busy: (agent) => `${agent} is busy now: nothing was asked, try again later`,
  another: 'another prompt from this computer waits for its answer now: try again once it is answered',
  running: (agent) => `${agent} runs a command on this computer now: a prompt from it is not taken meanwhile`,
  tooMany: (most) => `${most} prompts from this computer in the last hour already: try again later`,
  tooLong: (most) => `the prompt is empty or longer than ${most} characters: nothing was asked`,
  notStarted: (agent) => `${agent} could not be started now: nothing was asked`,
  noAnswer: (agent) => `${agent} took the prompt and gave no answer in time: what it did stays done`,
  herFirst: 'she wrote to her agent herself: the prompt was stopped, what it did stays done',
  gone: 'the line to her computer went before the answer came: the prompt may have been acted on',
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* Her computer's bounds as its first frame said them (MachineJoined `prompts`, PromptBounds): the most characters of a
 * prompt and of its answer, how long it waits for her agent to be quiet, how long for the answer; null where it said none
 * it can be held to. */
const BOUNDS = Object.freeze(['wordsChars', 'answerChars', 'queueMs', 'answerWaitMs']);
export function promptBoundsOf(joined) {
  const b = joined?.prompts;
  return isObject(b) && BOUNDS.every((k) => Number.isInteger(b[k]) && b[k] > 0) ? Object.fromEntries(BOUNDS.map((k) => [k, b[k]])) : null;
}

/* The frame a prompt goes up in (MachinePrompt). */
export const promptFrame = (ref, words) => ({ prompt: { ref, words } });
/* What the frame `f` says came of a prompt (MachinePrompted): { ref, said, cut } or { ref, away }; null where it is not
 * whole, undefined where `f` is another frame. */
export function promptedOf(f) {
  if (!('prompted' in f)) return undefined;
  const p = f.prompted;
  if (!isObject(p) || typeof p.ref !== 'string' || !PROMPT_REF.test(p.ref)) return null;
  return typeof p.said === 'string' ? { ref: p.ref, said: p.said, cut: p.cut === true } : typeof p.away === 'string' ? { ref: p.ref, away: p.away } : null;
}

/* What the machine's report says of prompts (MachineReport `prompts`): whether they are on, since when, and the last ones,
 * newest first, each { at, did, words }. */
export const promptsReport = ({ on, at, lately }) => ({ prompts: { on, at, lately } });
