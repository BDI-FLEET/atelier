/* atelier · questions asked of a person at a terminal, drawn as an installer draws them: a choice moved with the arrow
 * keys and taken with Enter, ticks changed with Space, a line typed. One accent, a dim tone for help, a mark for what was
 * chosen; no colour where NO_COLOR is set, on a dumb terminal or on one without colours. Every row fits the terminal's
 * width, so a question drawn again never leaves a broken row, and a line printed while one is open goes above it and the
 * question is drawn whole again under it. Where keys cannot be read one by one (no raw mode, a dumb terminal) the same
 * questions are asked as a number or a line typed and Enter. Ctrl-C answers nothing, tells the caller (`interrupted`) and
 * gives the terminal back as it was, raw mode off and the cursor shown; so does a run that ends with a question open.
 *
 * Only the drawing and the keys: what a choice does is the caller's. Kept free of packages (node builtins and limits.js);
 * nothing runs on import.
 */
import { TERMINAL_SETTLE_MS, TERMINAL_COLUMNS } from './limits.js';

const CSI = '\x1b[';
const HIDE = `${CSI}?25l`, SHOW = `${CSI}?25h`;
const KEY = /\x1b\[[0-9;]*[A-Za-z~]|\x1bO[A-Za-z]|[\s\S]/gu;
const UP = new Set([`${CSI}A`, '\x1bOA']), DOWN = new Set([`${CSI}B`, '\x1bOB']);
const ENTER = new Set(['\r', '\n']), BACKSPACE = new Set(['\x7f', '\b']);
const CTRL_C = '\x03', SPACE = ' ', ESC = '\x1b';

export const MARKS = Object.freeze({ ask: '?', pointer: '❯', ticked: '◉', unticked: '◯', chosen: '✔', typed: '›' });

/* The drawing's own words: how a question is answered, with keys and typed. */
export const SELECT_SAYS = Object.freeze({
  oneKeys: '↑↓ to choose · Enter to answer',
  manyKeys: '↑↓ to move · Space to tick or untick · Enter when done',
  lineKeys: 'Enter alone when you are done',
  onePrompt: (first) => `Type its number and press Enter (Enter alone: ${first}): `,
  manyPrompt: 'Type a number to tick or untick it, or press Enter alone when you are done: ',
  linePrompt: 'Type it and press Enter, or press Enter alone when you are done: ',
  notANumber: 'That is not one of the numbers shown.',
});

/* Whether keys can be read one by one: a terminal on the input and on the screen, raw mode, and no dumb terminal. */
export const keysAt = (input, screen, env) => !!input.isTTY && !!screen.isTTY && typeof input.setRawMode === 'function' && env.TERM !== 'dumb';

/* The tones, each the words alone where no colour is wanted. */
export function tonesOf(screen, env) {
  const colour = !env.NO_COLOR && env.TERM !== 'dumb' && !!screen.hasColors?.();
  const tone = (on, off) => (text) => (colour ? `${CSI}${on}m${text}${CSI}${off}m` : text);
  return { accent: tone('36', '39'), dim: tone('2', '22'), bold: tone('1', '22'), chosen: tone('32', '39'), plain: (text) => text };
}

/* `text` in rows of at most `width` characters, broken at spaces where it can be, a word longer than a row cut. */
function rowsOf(text, width) {
  const rows = [];
  let row = [];
  for (const word of String(text).split(' ')) {
    const chars = [...word];
    if (row.length && row.length + 1 + chars.length > width) { rows.push(row.join('')); row = []; }
    else if (row.length) row.push(' ');
    row.push(...chars);
    while (row.length > width) { rows.push(row.slice(0, width).join('')); row = row.slice(width); }
  }
  rows.push(row.join(''));
  return rows;
}

const plainKey = (k) => !k.startsWith(ESC) && k >= ' ' && !BACKSPACE.has(k);

/**
 * The questions of one run at a terminal, `input` and `screen` its two sides: `one` a choice of `choices` (→ its index),
 * `many` ticks of `choices` ({ label, ticked }) (→ each one's tick), `line` a line typed (→ it, trimmed; '' for Enter
 * alone); each null when nothing was answered: Ctrl-C, the input ended, its `signal` aborted, or the run ended (`end`).
 * A question's `said(answer)` is the line left in its place once answered, its title and what was chosen unless given.
 * `print` a line, `done` a line marked chosen, `note` a line of what happened. One question is open at a time.
 */
export function terminalUi(input, screen, { env = process.env, settleMs = TERMINAL_SETTLE_MS, interrupted = () => {} } = {}) {
  const keys = keysAt(input, screen, env), tone = tonesOf(screen, env);
  let open = null, ended = false;
  const width = () => Math.max(1, (screen.columns || TERMINAL_COLUMNS) - 1);
  const rows = (parts) => parts.flatMap(({ lead = '', text, tone: t = tone.plain }) => {
    const pad = ' '.repeat([...lead].length);
    return rowsOf(text, Math.max(1, width() - pad.length)).map((row, i) => t(`${i ? pad : lead}${row}`));
  });
  const wipe = (n) => (n ? `\r${n > 1 ? `${CSI}${n - 1}A` : ''}${CSI}J` : '');
  const paint = () => { const r = rows(open.parts()); screen.write(`${wipe(open.drawn)}${r.join('\n')}`); open.drawn = r.length; };
  const giveBack = () => { if (keys) { input.setRawMode(false); screen.write(SHOW); } };

  function print(text) {
    if (!open) screen.write(`${text}\n`);
    else if (!keys) screen.write(`\n${text}\n${open.prompt}`);
    else { screen.write(`${wipe(open.drawn)}${text}\n`); open.drawn = 0; paint(); }
  }
  const chosen = (text) => `${tone.chosen(MARKS.chosen)} ${text}`;

  /* One question open until `q.key` answers it: its rows from `q.parts`, each key handed to `q.key`, which answers
   * { value } once it is answered; then its rows wiped and `q.said(value)` left in their place. */
  function asked(q, signal) {
    if (ended || signal?.aborted) return Promise.resolve(null);
    return new Promise((resolve) => {
      const shownAt = Date.now();
      const close = (value, said) => {
        input.removeListener('data', onData);
        input.removeListener('end', onEnd);
        signal?.removeEventListener('abort', onAbort);
        process.removeListener('exit', giveBack);
        if (keys) screen.write(wipe(open.drawn));
        else if (value === null) screen.write('\n');
        open = null;
        giveBack();
        input.pause();
        if (said) screen.write(`${said}\n`);
        resolve(value);
      };
      const onData = (chunk) => {
        for (const k of String(chunk).match(KEY) ?? []) {
          if (k === CTRL_C) { close(null); interrupted(); return; }
          if (Date.now() - shownAt < settleMs) continue;
          const got = q.key(k);
          if (got) { close(got.value, q.said?.(got.value)); return; }
        }
        if (keys) paint();
      };
      const onEnd = () => { ended = true; close(null); };
      const onAbort = () => close(null);
      open = { parts: q.parts, prompt: q.prompt, drawn: 0, close };
      input.on('data', onData);
      input.on('end', onEnd);
      signal?.addEventListener('abort', onAbort, { once: true });
      if (keys) {
        process.on('exit', giveBack);
        input.setRawMode(true);
        screen.write(q.cursor ? SHOW : HIDE);
        paint();
      } else screen.write(q.prompt);
      input.resume();
    });
  }

  /* A line typed where keys are not read one by one: the terminal shows it as it is typed, Enter ends it. */
  const typedLine = (prompt, signal) => {
    let typed = '';
    return asked({ prompt, key: (k) => (ENTER.has(k) ? { value: typed.trim() } : ((typed += k), null)) }, signal);
  };
  const help = (own, more) => ({ lead: '  ', text: [own, more].filter(Boolean).join(' · '), tone: tone.dim });
  const head = (title, lines) => [{ lead: `${MARKS.ask} `, text: title, tone: tone.bold }, ...lines.map((text) => ({ lead: '  ', text }))];
  const listed = (title, lines, items, more) => screen.write(`${[`${MARKS.ask} ${title}`, ...lines.map((l) => `  ${l}`), ...items, ...(more ? [`  ${more}`] : [])].join('\n')}\n`);
  const numberOf = (typed, most) => { const n = Number(typed); return Number.isInteger(n) && n >= 1 && n <= most ? n - 1 : null; };

  async function one({ title, lines = [], choices, help: more, said: saidOf }, signal) {
    const said = (i) => chosen(saidOf ? saidOf(i) : `${title} · ${choices[i]}`);
    if (!keys) {
      if (ended || signal?.aborted) return null;
      listed(title, lines, choices.map((c, i) => `  ${i + 1}. ${c}`), more);
      for (;;) {
        const typed = await typedLine(SELECT_SAYS.onePrompt(choices[0]), signal);
        if (typed === null) return null;
        const at = typed === '' ? 0 : numberOf(typed, choices.length);
        if (at !== null) { screen.write(`${said(at)}\n`); return at; }
        screen.write(`${SELECT_SAYS.notANumber}\n`);
      }
    }
    let at = 0;
    return asked({
      parts: () => [...head(title, lines),
        ...choices.map((text, i) => (i === at ? { lead: `${MARKS.pointer} `, text, tone: tone.accent } : { lead: '  ', text })), help(SELECT_SAYS.oneKeys, more)],
      key: (k) => {
        if (UP.has(k)) at = Math.max(0, at - 1);
        else if (DOWN.has(k)) at = Math.min(choices.length - 1, at + 1);
        else if (ENTER.has(k)) return { value: at };
        return null;
      },
      said,
    }, signal);
  }

  async function many({ title, lines = [], choices, help: more, said: saidOf }, signal) {
    const ticks = choices.map((c) => c.ticked === true);
    const said = (t) => chosen(saidOf ? saidOf(t) : [title, choices.filter((_, i) => t[i]).map((c) => c.label).join(', ')].filter(Boolean).join(' · '));
    if (!keys) {
      for (;;) {
        if (ended || signal?.aborted) return null;
        listed(title, lines, choices.map((c, i) => `  ${i + 1}. [${ticks[i] ? 'x' : ' '}] ${c.label}`), more);
        const typed = await typedLine(SELECT_SAYS.manyPrompt, signal);
        if (typed === null) return null;
        if (typed === '') { screen.write(`${said(ticks)}\n`); return ticks; }
        const at = numberOf(typed, choices.length);
        if (at === null) screen.write(`${SELECT_SAYS.notANumber}\n`);
        else ticks[at] = !ticks[at];
      }
    }
    let at = 0;
    return asked({
      parts: () => [...head(title, lines), ...choices.map((c, i) => ({ lead: `${i === at ? MARKS.pointer : ' '} ${ticks[i] ? MARKS.ticked : MARKS.unticked} `,
        text: c.label, tone: i === at ? tone.accent : tone.plain })), help(SELECT_SAYS.manyKeys, more)],
      key: (k) => {
        if (UP.has(k)) at = Math.max(0, at - 1);
        else if (DOWN.has(k)) at = Math.min(choices.length - 1, at + 1);
        else if (k === SPACE) ticks[at] = !ticks[at];
        else if (ENTER.has(k)) return { value: [...ticks] };
        return null;
      },
      said,
    }, signal);
  }

  async function line({ title, help: more }, signal) {
    if (!keys) {
      if (ended || signal?.aborted) return null;
      listed(title, [], [], more);
      return typedLine(SELECT_SAYS.linePrompt, signal);
    }
    const typed = [];
    return asked({
      cursor: true,
      parts: () => [...head(title, []), help(SELECT_SAYS.lineKeys, more), { lead: `${MARKS.typed} `, text: typed.join('') }],
      key: (k) => {
        if (ENTER.has(k)) return { value: typed.join('').trim() };
        if (BACKSPACE.has(k)) typed.pop();
        else if (plainKey(k)) typed.push(k);
        return null;
      },
    }, signal);
  }

  return {
    keys, one, many, line, print,
    done: (text) => print(chosen(text)),
    note: (text) => print(`  ${text}`),
    heading: (text) => print(tone.bold(text)),
    /* The run ended: a question open is withdrawn and none is asked again. */
    end: () => { ended = true; open?.close(null); },
  };
}
