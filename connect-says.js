/* atelier connect · words from a program on this computer to her agent, up the sealed line: `atelier ask` asks a question
 * and prints the answer, `atelier tell` hands a result and waits for nothing. What goes up is words from her computer,
 * never her instruction: her computer tells them to the agent as a line of its own, on no message of hers.
 *
 * The copy of the core's contract/machine-says.ts this program reads (test/connect-says.test.js and the core's
 * contract/machine-says.test.ts hold it to the contract's values).
 */
import { UNSEEN, hideSecrets } from './machine.js';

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
