// A terminal for the tests of questions asked at one: its input and screen streams, keys pressed into it, and what its
// screen shows now, read from every byte written as a terminal draws them (a line's end, a return, the cursor moved up,
// the screen cleared below it; colours and the cursor shown or hidden draw nothing).
import { PassThrough } from 'node:stream'
import { within } from './connect-host.js'

export const KEYS = Object.freeze({ up: '\x1b[A', down: '\x1b[B', space: ' ', enter: '\r', ctrlC: '\x03', back: '\x7f' })

const TOKEN = /\x1b\[[0-9;?]*[A-Za-z]|[\s\S]/gu

/* What a screen shows after `written`: its rows, the spaces at their ends dropped. */
export function screenOf(written) {
  const rows = ['']
  let r = 0, c = 0
  for (const t of written.match(TOKEN) ?? []) {
    if (t === '\n') { r++; c = 0; rows[r] ??= '' }
    else if (t === '\r') c = 0
    else if (t.startsWith('\x1b[')) {
      const [, n, op] = /^\x1b\[([0-9;?]*)([A-Za-z])$/.exec(t)
      const by = Number.parseInt(n || '1', 10)
      if (op === 'A') r = Math.max(0, r - by)
      else if (op === 'J') { rows[r] = rows[r].slice(0, c); rows.length = r + 1 }
      else if (op === 'K') rows[r] = rows[r].slice(0, c)
    } else {
      const chars = [...rows[r].padEnd(c)]
      chars[c] = t
      rows[r] = chars.join('')
      c++
    }
  }
  return rows.map((row) => row.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '')
}

/* A terminal: keys read one by one unless `keys` is false, `columns` wide, colours only where `colours`. */
export function fakeTerminal({ keys = true, columns = 80, colours = false, tty = true } = {}) {
  const input = Object.assign(new PassThrough(), { isTTY: tty }), screen = Object.assign(new PassThrough(), { isTTY: tty, columns })
  const t = { input, screen, raw: false, rawChanges: 0, written: '' }
  if (keys) input.setRawMode = (on) => { t.raw = on; t.rawChanges++; return input }
  if (colours) screen.hasColors = () => true
  screen.on('data', (d) => { t.written += d })
  t.text = () => screenOf(t.written)
  /* Resolves once the screen shows `words` (or `count` times), failing within WAIT_MS. */
  t.shows = (words, count = 1) => within(new Promise((ok) => {
    const look = () => (t.text().split(words).length > count ? ok() : setTimeout(look, 5))
    look()
  }), `the screen showing ${JSON.stringify(words)}`)
  t.press = (...keysPressed) => input.write(keysPressed.join(''))
  /* Each step once the screen shows its words: [words, keys…]. */
  t.answer = async (steps) => { for (const [words, ...pressed] of steps) { await t.shows(words); t.press(...pressed) } }
  return t
}
