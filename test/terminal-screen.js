// A terminal for the tests of questions asked at one: its input and screen streams, keys pressed into it, and what its
// screen shows now, read from every byte written as a terminal draws them: a line's end, a return, the cursor moved up
// (never above the top of the screen: rows scrolled off it are gone for good), the screen cleared below it, a row full at
// `columns` going on in the next, a wide character two cells and a joining mark none; colours and the cursor shown or
// hidden draw nothing.
import { PassThrough } from 'node:stream'
import { within } from './connect-host.js'

export const KEYS = Object.freeze({ up: '\x1b[A', down: '\x1b[B', space: ' ', enter: '\r', ctrlC: '\x03', back: '\x7f' })

const TOKEN = /\x1b\[[0-9;?]*[A-Za-z]|[\s\S]/gu
const JOINING = /^[\p{Mn}\p{Me}]$/u
const WIDE = /^[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]$|^\p{Emoji_Presentation}$/u

/* The cells a character takes on a terminal's row. */
export const cellsOf = (ch) => (JOINING.test(ch) ? 0 : WIDE.test(ch) ? 2 : 1)
/* The cells a row of text takes. */
export const rowCells = (row) => [...row].reduce((n, ch) => n + cellsOf(ch), 0)

/* What a screen `columns` wide and `rows` high shows after `written`: every row it drew, those scrolled off its top
 * first, the spaces at their ends dropped; `top`, the first row still on the screen; and `soft`, whether each row goes on
 * from the one above it because that one was full. */
export function drawnOf(written, { columns = Infinity, rows = Infinity } = {}) {
  const lines = [[]], soft = [false]
  let r = 0, c = 0, top = 0
  const down = (full) => { r++; lines[r] ??= []; soft[r] = full; top = Math.max(top, r - rows + 1) }
  for (const t of written.match(TOKEN) ?? []) {
    if (t === '\n') { down(false); c = 0 }
    else if (t === '\r') c = 0
    else if (t.startsWith('\x1b[')) {
      const [, n, op] = /^\x1b\[([0-9;?]*)([A-Za-z])$/.exec(t)
      const by = Number.parseInt(n || '1', 10)
      if (op === 'A') r = Math.max(top, r - by)
      else if (op === 'J') { lines[r] = lines[r].slice(0, c); lines.length = r + 1; soft.length = r + 1 }
      else if (op === 'K') lines[r] = lines[r].slice(0, c)
    } else {
      const w = cellsOf(t)
      if (w === 0) continue
      if (c + w > columns) { down(true); c = 0 }
      const row = lines[r]
      while (row.length < c) row.push(' ')
      row[c] = t
      if (w === 2) row[c + 1] = ''
      c += w
    }
  }
  return { rows: lines.map((row) => row.join('')), soft, top }
}

const trimmed = (row) => row.replace(/\s+$/, '')
/* What a screen shows after `written`, every row it drew, a row full at the screen's width joined to the one it goes on in. */
export const screenOf = (written, size) => {
  const d = drawnOf(written, size)
  return d.rows.map((row, i) => (d.soft[i + 1] ? row : `${trimmed(row)}\n`)).join('').replace(/\n+$/, '')
}

const flowingOf = (text) => String(text).replace(/\s+/g, ' ')

/* A terminal: keys read one by one unless `keys` is false, `columns` wide and `rows` high, colours only where `colours`. */
export function fakeTerminal({ keys = true, columns = 80, rows = 24, colours = false, tty = true } = {}) {
  const input = Object.assign(new PassThrough(), { isTTY: tty }), screen = Object.assign(new PassThrough(), { isTTY: tty, columns, rows })
  const t = { input, screen, raw: false, rawChanges: 0, written: '' }
  if (keys) input.setRawMode = (on) => { t.raw = on; t.rawChanges++; return input }
  if (colours) screen.hasColors = () => true
  screen.on('data', (d) => { t.written += d })
  t.text = () => screenOf(t.written, { columns, rows })
  /* Every row drawn as the screen holds it, a row full at its width and the next apart; and those on the screen now. */
  t.rows = () => drawnOf(t.written, { columns, rows }).rows.map(trimmed)
  t.visible = () => { const d = drawnOf(t.written, { columns, rows }); return d.rows.slice(d.top).map(trimmed) }
  /* What the screen shows read as words flowing on: every run of spaces and line ends one space, so a sentence the drawing
   * broke into rows at its spaces, each row led by its indent, reads whole. */
  t.flowing = () => flowingOf(t.text())
  /* Resolves once the screen shows `words` (or `count` times), whole however the drawing broke them into rows, failing
   * within WAIT_MS. */
  t.shows = (words, count = 1) => within(new Promise((ok) => {
    const look = () => (t.flowing().split(flowingOf(words)).length > count ? ok() : setTimeout(look, 5))
    look()
  }), `the screen showing ${JSON.stringify(words)}`)
  t.press = (...keysPressed) => input.write(keysPressed.join(''))
  /* Each step once the screen shows its words: [words, keys…]. */
  t.answer = async (steps) => { for (const [words, ...pressed] of steps) { await t.shows(words); t.press(...pressed) } }
  return t
}
