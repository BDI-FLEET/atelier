/* atelier · a value read from your input rather than the command line, for a secret: piped in (`… | atelier config set
 * KEY`), or typed at a terminal with nothing shown. The value is never written anywhere by this file. And the app's
 * label, typed to go on with a verb that replaces its live data. And a line typed by a person at a terminal, which no
 * pipe and no file can answer.
 *
 * Kept free of packages (node builtins only); nothing here runs on import.
 */
import readline from 'node:readline/promises';

/* The keys a terminal sends in raw mode that end, stop or take back what is typed. */
const ENTER = new Set(['\r', '\n']);
const CTRL_C = '\x03';
const CTRL_D = '\x04';
const BACKSPACE = new Set(['\x7f', '\b']);

/* What the terminal shows before a value is typed. */
export const typedPrompt = (key) => `${key} (typed, not shown): `;

/* A value typed at a terminal (`input` a TTY), with nothing shown on `screen` but the prompt and the line's end: Enter
 * ends it, a backspace takes the last character back, Ctrl-C (and Ctrl-D before anything is typed) answers null. The
 * terminal is given back as it was. */
export function typedValue(key, input, screen) {
  return new Promise((resolve) => {
    let typed = '';
    screen.write(typedPrompt(key));
    input.setEncoding('utf8');
    input.setRawMode(true);
    input.resume();
    const end = (value) => {
      input.removeListener('data', onKeys);
      input.setRawMode(false);
      input.pause();
      screen.write('\n');
      resolve(value);
    };
    const onKeys = (keys) => {
      for (const k of String(keys)) {
        if (ENTER.has(k)) return end(typed);
        if (k === CTRL_C || (k === CTRL_D && !typed)) return end(null);
        if (BACKSPACE.has(k)) typed = typed.slice(0, -1);
        else if (k >= ' ' || k === '\t') typed += k;
      }
    };
    input.on('data', onKeys);
  });
}

/* Everything a piped input holds, as one value: one trailing newline (`\n` or `\r\n`) dropped, any other kept. */
export function pipedValue(input) {
  return new Promise((resolve, reject) => {
    let all = '';
    input.setEncoding('utf8');
    input.on('data', (d) => { all += d; });
    input.on('error', reject);
    input.on('end', () => resolve(all.replace(/\r?\n$/, '')));
  });
}

/* The value for `key` from `input`: typed at a terminal, else piped. null when the person stopped. */
export const valueOf = (key, input = process.stdin, screen = process.stderr) =>
  (input.isTTY ? typedValue(key, input, screen) : pipedValue(input));

/* The app's label for a verb that replaces its live data (data push, data restore): `given` (--confirm) as it is, else
 * typed at a terminal after the one question; null when there is no terminal to ask at. */
export async function labelTyped(given, input = process.stdin, screen = process.stderr) {
  if (given !== null && given !== undefined) return given;
  if (!input.isTTY) return null;
  const rl = readline.createInterface({ input, output: screen });
  try { return (await rl.question('Type the app\'s name to continue: ')).trim(); } finally { rl.close(); }
}

/* Whether a person can be asked here: a terminal on `input` and on `screen` alike. */
export const atTerminal = (input, screen) => !!input.isTTY && !!screen.isTTY;

/* A line typed at a terminal after `question` is written on `screen`, trimmed. null, with nothing asked, when `input`
 * or `screen` is not a terminal; null when the input ends, Ctrl-C is pressed or `signal` aborts before Enter. */
export function lineTyped(question, input, screen, signal) {
  if (!atTerminal(input, screen) || signal?.aborted) return Promise.resolve(null);
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input, terminal: false });
    let done = false;
    const end = (typed) => {
      if (done) return;
      done = true;
      signal?.removeEventListener('abort', stopped);
      rl.close();
      if (typed === null) screen.write('\n');
      resolve(typed);
    };
    const stopped = () => end(null);
    rl.once('line', (line) => end(line.trim()));
    rl.once('close', stopped);
    rl.once('SIGINT', stopped);
    signal?.addEventListener('abort', stopped, { once: true });
    screen.write(question);
  });
}
