/* atelier · questions asked of a person at a terminal, drawn as an installer draws them: a choice moved with the arrow
 * keys and taken with Enter, ticks changed with Space, a line typed. One accent, a dim tone for help, a mark for what was
 * chosen; no colour where NO_COLOR is set, on a dumb terminal or on one without colours. Every row fits the terminal's
 * width, its wide characters counted two cells, and a question never takes more rows than the terminal has: words from
 * outside are cut first, then only the choices around the one pointed at are drawn. So a question drawn again never
 * leaves a broken row or a copy of itself, and a line printed while one is open goes above it and the question is drawn
 * whole again under it. Where keys cannot be read one by one (no raw mode, a dumb terminal) the same questions are asked
 * as a number or a line typed and Enter. Ctrl-C answers nothing, tells the caller (`interrupted`) and gives the terminal
 * back as it was, raw mode off and the cursor shown; so does a run that ends with a question open.
 *
 * Words that began outside this program reach a terminal or a log only as outsideLine makes them: one line, bounded. In
 * a question they are drawn apart from its own rows, each of their rows led by a mark no choice is drawn with.
 *
 * Only the drawing and the keys: what a choice does is the caller's. Kept free of packages (node builtins, machine.js and
 * limits.js); nothing runs on import.
 */
import { shown } from './machine.js';
import { TERMINAL_SETTLE_MS, TERMINAL, TERMINAL_QUOTED_ROWS } from './limits.js';

const CSI = '\x1b[';
const HIDE = `${CSI}?25l`, SHOW = `${CSI}?25h`;
const KEY = /\x1b\[[0-9;]*[A-Za-z~]|\x1bO[A-Za-z]|[\s\S]/gu;
const UP = new Set([`${CSI}A`, '\x1bOA']), DOWN = new Set([`${CSI}B`, '\x1bOB']);
const ENTER = new Set(['\r', '\n']), BACKSPACE = new Set(['\x7f', '\b']);
const CTRL_C = '\x03', SPACE = ' ', ESC = '\x1b';

export const MARKS = Object.freeze({ ask: '?', pointer: '❯', ticked: '◉', unticked: '◯', chosen: '✔', typed: '›', quoted: '│', cut: '…' });

const JOINING = /^[\p{Mn}\p{Me}]$/u;
const WIDE = /^[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1f64f}\u{1f900}-\u{1f9ff}\u{20000}-\u{3fffd}]$|^\p{Emoji_Presentation}$/u;

/* The cells a character takes in a terminal's row: none for a mark joined to the one before it, two for a wide one. */
export const cellsOf = (ch) => (JOINING.test(ch) ? 0 : WIDE.test(ch) ? 2 : 1);
/* The cells `text` takes in a row. */
export const widthOf = (text) => { let n = 0; for (const ch of String(text)) n += cellsOf(ch); return n; };

const cut = (text, most) => { const chars = [...text]; return chars.length > most ? `${chars.slice(0, Math.max(0, most - 1)).join('')}${MARKS.cut}` : text; };

/**
 * Words that began outside this program (an agent's, a computer's or a host's, a name read from a file) as the one line a
 * terminal or a log shows of them: every character a screen hides or reorders, control and escape characters among them,
 * a space (machine.js shown), every run of spaces one space, then cut to `most` characters, the bound of limits.js for
 * their kind, an ellipsis saying so.
 */
export const outsideLine = (words, most) => cut(shown(words).replace(/\s+/g, ' ').trim(), most);

/* A path from outside as it is, when outsideLine leaves it whole within `most`; else null, and it is not shown at all. */
export const wholeLine = (path, most) => { const p = String(path ?? ''); return p && outsideLine(p, most) === p ? p : null; };

/* Words from outside of several lines, each as it is, when outsideLine leaves every line whole and one holds words; else
 * null, and they are not shown at all. → their lines. */
export const linesWhole = (words) => {
  const lines = String(words ?? '').split('\n');
  return lines.some((l) => l.trim()) && lines.every((l) => outsideLine(l, Infinity) === l) ? lines : null;
};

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

/* `text` in rows of at most `width` cells, broken at spaces where it can be, a word longer than a row cut. */
function rowsOf(text, width) {
  const rows = [];
  let row = '', used = 0;
  for (const word of String(text).split(' ')) {
    if (used && used + 1 + widthOf(word) > width) { rows.push(row); row = ''; used = 0; }
    else if (used) { row += ' '; used += 1; }
    for (const ch of word) {
      const cells = cellsOf(ch);
      if (used && used + cells > width) { rows.push(row); row = ''; used = 0; }
      row += ch;
      used += cells;
    }
  }
  rows.push(row);
  return rows;
}

/* `rows` kept to `most`, the last kept ending in the ellipsis within `room` cells when some were left out. */
function clipped(rows, most, room) {
  if (rows.length <= most) return rows;
  if (most < 1) return [];
  let last = rows[most - 1];
  while (last && widthOf(last) + 1 > room) last = [...last].slice(0, -1).join('');
  return [...rows.slice(0, most - 1), `${last}${MARKS.cut}`];
}

const plainKey = (k) => !k.startsWith(ESC) && k >= ' ' && !BACKSPACE.has(k);
/* A choice's words: the choice itself, or its `text` where it is { text, hang?, note? }. */
const labelOf = (c) => (typeof c === 'string' ? c : c.text);

/**
 * The questions of one run at a terminal, `input` and `screen` its two sides: `one` a choice of `choices` (→ its index),
 * `many` ticks of `choices` ({ label, ticked, opens? }) (→ each one's tick; Enter on a choice that `opens` ticks it as it
 * answers), `line` a line typed (→ it, trimmed; '' for Enter alone); each null when nothing was answered: Ctrl-C, the input ended, its `signal` aborted, or the run ended (`end`).
 * A question's `lines` are the program's own words under its title, its `quoted` words from outside (outsideLine already),
 * drawn apart and on at most TERMINAL_QUOTED_ROWS rows, or all of them when `wholeQuoted`, and its `after` the program's
 * own words under those; `outside` says its title holds words from outside too, whose rows past the first are led by the
 * same mark; `whole` asks nothing (null) when its title and its choices cannot all be drawn on the screen, and with
 * `wholeQuoted` nothing when any row of the question cannot. A question's `said(answer)` is the line left in its place once answered, its title and what was chosen
 * unless given, marked chosen, or marked only as typed when the answer is `pending` (it counts only once its caller says so); `air`
 * leaves a blank line between its words and its choices. `print` a line, `done` a line marked chosen, `note` a line of
 * what happened, `dated` one of a run of lines said as they happen, a blank line before the first. One question is open at a
 * time. A key typed within `settleMs` of a question shown, on the clock `now`, answers nothing. A choice of `one` is its
 * words, or { text, hang, note }: its first `hang` cells stand before its rows, which all start that far in, and `note`, one line of warning,
 * is drawn dim under it at the same place.
 */
export function terminalUi(input, screen, { env = process.env, settleMs = TERMINAL_SETTLE_MS, now = Date.now, interrupted = () => {} } = {}) {
  const keys = keysAt(input, screen, env), tone = tonesOf(screen, env);
  let open = null, ended = false, afterDated = false;
  const width = () => Math.max(1, (screen.columns || TERMINAL.cols) - 1);
  const height = () => Math.max(1, (screen.rows || TERMINAL.rows) - 1);

  /* A part's rows: `lead` before its first, `more` before each other (spaces as wide as `lead` unless given), at most
   * `most`; each in the part's tone. */
  const rowsOfPart = ({ lead = '', more, text, most = Infinity, tone: t = tone.plain }) => {
    const next = more ?? ' '.repeat(widthOf(lead));
    const room = Math.max(1, width() - Math.max(widthOf(lead), widthOf(next)));
    return clipped(rowsOf(text, room), most, room).map((row, i) => t(`${i ? next : lead}${row}`));
  };
  const count = (drawn) => drawn.reduce((n, rows) => n + rows.length, 0);
  /* A choice's rows: one part, or several drawn one under the other. */
  const choiceRows = (part) => (Array.isArray(part) ? part.flatMap(rowsOfPart) : rowsOfPart(part));

  /* A question's rows within the screen: its title and its keys, then the words under the title in the rows the choices
   * leave, then as many choices around the one at `at` as still fit. */
  function fitted({ head, lines, choices, at, foot }) {
    const h = head.map(rowsOfPart), f = foot.map(rowsOfPart), c = choices.map(choiceRows);
    let room = height() - count(h) - count(f), left = Math.max(0, room - count(c));
    const l = lines.map((p) => { const rows = rowsOfPart({ ...p, most: Math.min(p.most ?? Infinity, left) }); left -= rows.length; return rows; });
    room -= count(l);
    let from = at, to = at + 1, used = c[at]?.length ?? 0;
    for (let grew = true; grew;) {
      grew = false;
      if (to < c.length && used + c[to].length <= room) { used += c[to].length; to++; grew = true; }
      if (from > 0 && used + c[from - 1].length <= room) { from--; used += c[from].length; grew = true; }
    }
    const rows = [...h, ...l, ...c.slice(from, to), ...f].flat();
    return rows.length > height() ? rows.slice(rows.length - height()) : rows;
  }

  const wipe = (n) => (n ? `\r${n > 1 ? `${CSI}${n - 1}A` : ''}${CSI}J` : '');
  const paint = () => { const r = fitted(open.draw()); screen.write(`${wipe(open.drawn)}${r.join('\n')}`); open.drawn = r.length; };
  const giveBack = () => { if (keys) { input.setRawMode(false); screen.write(SHOW); } };

  function print(text) {
    afterDated = false;
    if (!open) screen.write(`${text}\n`);
    else if (!keys) screen.write(`\n${text}\n${open.prompt}`);
    else { screen.write(`${wipe(open.drawn)}${text}\n`); open.drawn = 0; paint(); }
  }
  const chosen = (text) => `${tone.chosen(MARKS.chosen)} ${text}`, typed = (text) => tone.dim(`${MARKS.typed} ${text}`);

  /* One question open until `q.key` answers it: its rows from `q.draw`, each key handed to `q.key`, which answers
   * { value } once it is answered; then its rows wiped and `q.said(value)` left in their place. */
  function asked(q, signal) {
    if (ended || signal?.aborted) return Promise.resolve(null);
    return new Promise((resolve) => {
      const shownAt = now();
      const close = (value, said) => {
        input.removeListener('data', onData);
        input.removeListener('end', onEnd);
        signal?.removeEventListener('abort', onAbort);
        process.removeListener('exit', giveBack);
        if (keys) screen.write(wipe(open.drawn));
        else if (value === null) screen.write('\n');
        open = null;
        afterDated = false;
        giveBack();
        input.pause();
        if (said) screen.write(`${said}\n`);
        resolve(value);
      };
      const onData = (chunk) => {
        for (const k of String(chunk).match(KEY) ?? []) {
          if (k === CTRL_C) { close(null); interrupted(); return; }
          if (now() - shownAt < settleMs) continue;
          const got = q.key(k);
          if (got) { close(got.value, q.said?.(got.value)); return; }
        }
        if (keys) paint();
      };
      const onEnd = () => { ended = true; close(null); };
      const onAbort = () => close(null);
      open = { draw: q.draw, prompt: q.prompt, drawn: 0, close };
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
  const QUOTED = `  ${MARKS.quoted} `;
  const titled = (title, outside) => ({ lead: `${MARKS.ask} `, ...(outside ? { more: `${MARKS.quoted} ` } : {}), text: title, tone: tone.bold });
  const under = (lines, quoted, after = [], wholeQuoted = false) => [...lines.map((text) => ({ lead: '  ', text })),
    ...quoted.map((text) => ({ lead: QUOTED, more: QUOTED, text, tone: tone.dim, most: wholeQuoted ? Infinity : TERMINAL_QUOTED_ROWS })),
    ...after.map((text) => ({ lead: '  ', text }))];
  const listed = (title, lines, quoted, items, more, after = []) =>
    screen.write(`${[`${MARKS.ask} ${title}`, ...lines.map((l) => `  ${l}`), ...quoted.map((q) => `${QUOTED}${q}`), ...after.map((l) => `  ${l}`), ...items, ...(more ? [`  ${more}`] : [])].join('\n')}\n`);
  const numberOf = (typed, most) => { const n = Number(typed); return Number.isInteger(n) && n >= 1 && n <= most ? n - 1 : null; };

  async function one({ title, lines = [], quoted = [], after: below = [], outside = false, whole = false, wholeQuoted = false, pending = false, air = false, choices, help: more, said: saidOf }, signal) {
    const after = air && (lines.length || quoted.length || below.length) ? [...below, ''] : below;
    const said = (i) => (pending ? typed : chosen)(saidOf ? saidOf(i) : `${title} · ${labelOf(choices[i])}`);
    if (!keys) {
      if (ended || signal?.aborted) return null;
      listed(title, lines, quoted, choices.flatMap((c, i) => [`  ${i + 1}. ${labelOf(c)}`, ...(c.note ? [`     ${c.note}`] : [])]), more, after);
      for (;;) {
        const typed = await typedLine(SELECT_SAYS.onePrompt(labelOf(choices[0])), signal);
        if (typed === null) return null;
        const at = typed === '' ? 0 : numberOf(typed, choices.length);
        if (at !== null) { screen.write(`${said(at)}\n`); return at; }
        screen.write(`${SELECT_SAYS.notANumber}\n`);
      }
    }
    const rowOf = (c, i, at) => {
      const chars = [...labelOf(c)], hang = c.hang ?? 0, hanging = ' '.repeat(2 + hang);
      const head = chars.slice(0, hang).join(''), text = chars.slice(hang).join('');
      const row = i === at ? { lead: `${MARKS.pointer} ${head}`, more: hanging, text, tone: tone.accent } : { lead: `  ${head}`, more: hanging, text };
      return c.note ? [row, { lead: hanging, text: c.note, tone: tone.dim }] : row;
    };
    const fixed = [titled(title, outside), help(SELECT_SAYS.oneKeys, more), ...choices.map((c, i) => rowOf(c, i, 0)), ...(wholeQuoted ? under(lines, quoted, after, true) : [])];
    if (whole && count(fixed.map(choiceRows)) > height()) return null;
    let at = 0;
    return asked({
      draw: () => ({ head: [titled(title, outside)], lines: under(lines, quoted, after, wholeQuoted), choices: choices.map((c, i) => rowOf(c, i, at)), at, foot: [help(SELECT_SAYS.oneKeys, more)] }),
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
        listed(title, lines, [], choices.map((c, i) => `  ${i + 1}. [${ticks[i] ? 'x' : ' '}] ${c.label}`), more);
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
      draw: () => ({ head: [titled(title, false)], lines: under(lines, []), at, foot: [help(SELECT_SAYS.manyKeys, more)],
        choices: choices.map((c, i) => ({ lead: `${i === at ? MARKS.pointer : ' '} ${ticks[i] ? MARKS.ticked : MARKS.unticked} `, text: c.label, tone: i === at ? tone.accent : tone.plain })) }),
      key: (k) => {
        if (UP.has(k)) at = Math.max(0, at - 1);
        else if (DOWN.has(k)) at = Math.min(choices.length - 1, at + 1);
        else if (k === SPACE) ticks[at] = !ticks[at];
        else if (ENTER.has(k)) { if (choices[at].opens) ticks[at] = true; return { value: [...ticks] }; }
        return null;
      },
      said,
    }, signal);
  }

  async function line({ title, help: more }, signal) {
    if (!keys) {
      if (ended || signal?.aborted) return null;
      listed(title, [], [], [], more);
      return typedLine(SELECT_SAYS.linePrompt, signal);
    }
    const typed = [];
    return asked({
      cursor: true,
      draw: () => ({ head: [titled(title, false), help(SELECT_SAYS.lineKeys, more)], lines: [], choices: [{ lead: `${MARKS.typed} `, text: typed.join('') }], at: 0, foot: [] }),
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
    /* A line of what happened, with a blank line before the first of a run of them. */
    dated: (text) => { if (!afterDated) print(''); print(text); afterDated = true; },
    heading: (text) => print(tone.bold(text)),
    /* The run ended: a question open is withdrawn and none is asked again. */
    end: () => { ended = true; open?.close(null); },
  };
}
