// Questions asked of a person at a terminal (terminal-select.js): a choice moved with the arrow keys, ticks with Space, a
// typed line, drawn so a line printed beside them leaves them whole, Ctrl-C giving the terminal back, colour only where
// it is wanted, and the same questions as typed numbers where keys cannot be read one by one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { terminalUi } from '../terminal-select.js'
import { TERMINAL_SAYS } from '../connect-terminal.js'
import { fakeTerminal, rowCells, KEYS } from './terminal-screen.js'

const uiOf = (t, o = {}) => terminalUi(t.input, t.screen, { env: {}, settleMs: 0, ...o })
const ANSWERS = ["Don't allow", 'Allow once', 'Always allow this folder']
/* Whether the cursor was shown again after it was last hidden. */
const cursorShown = (t) => t.written.lastIndexOf('\x1b[?25h') > t.written.lastIndexOf('\x1b[?25l')

test('a choice starts on the first, moves with the arrow keys, is taken with Enter, and leaves one line saying what was chosen', async () => {
  const t = fakeTerminal(), ui = uiOf(t)
  const chosen = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', lines: ['3 files, 9 B'], choices: ANSWERS }, undefined)
  await t.shows('❯ Don\'t allow')
  assert.equal(t.raw, true, 'keys are read one by one while it is asked')
  t.press(KEYS.down, KEYS.down, KEYS.down, KEYS.up)
  await t.shows('❯ Allow once')
  t.press(KEYS.enter)
  assert.equal(await chosen, 1)
  assert.equal(t.text(), '✔ Bayard asks to read the folder Documents/invoices · Allow once')
  assert.equal(t.raw, false, 'the terminal is given back')
  assert.ok(cursorShown(t), 'the cursor is shown again')
})

test('ticks start as given and change with Space, and a typed line takes a backspace', async () => {
  const t = fakeTerminal(), ui = uiOf(t)
  const ticks = ui.many({ title: 'Folders your agent may read', choices: [{ label: 'Documents/invoices', ticked: true }, { label: 'Desktop', ticked: false }, { label: 'Downloads', ticked: false }] })
  await t.shows('◉ Documents/invoices')
  t.press(KEYS.down, KEYS.space, KEYS.down, KEYS.space, KEYS.space)
  await t.shows('◉ Desktop')
  t.press(KEYS.enter)
  assert.deepEqual(await ticks, [true, true, false])
  const typed = ui.line({ title: 'The folder\'s path' })
  await t.shows('The folder\'s path')
  t.press('Docs', KEYS.back, 'uments', KEYS.enter)
  assert.equal(await typed, 'Documents')
})

test('Ctrl-C at a question answers nothing, tells the run it was stopped, and gives the terminal back with raw mode off and the cursor shown', async () => {
  const t = fakeTerminal()
  let stopped = 0
  const ui = uiOf(t, { interrupted: () => { stopped++ } })
  const chosen = ui.one({ title: TERMINAL_SAYS.runs, choices: [TERMINAL_SAYS.runsNo, TERMINAL_SAYS.runsAsMe] })
  await t.shows('❯ No')
  t.press(KEYS.down, KEYS.ctrlC)
  assert.equal(await chosen, null)
  assert.equal(stopped, 1)
  assert.equal(t.raw, false)
  assert.ok(cursorShown(t))
  assert.equal(await ui.one({ title: 'again', choices: ['No', 'Yes'] }, AbortSignal.abort()), null, 'a question asked once the run stopped answers nothing')
})

test('a question withdrawn by its signal answers nothing and leaves no trace of itself on the screen', async () => {
  const t = fakeTerminal(), ui = uiOf(t), ac = new AbortController()
  const chosen = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', choices: ANSWERS }, ac.signal)
  await t.shows('Always allow this folder')
  ac.abort()
  assert.equal(await chosen, null)
  assert.equal(t.text(), '')
  t.press(KEYS.enter)
  assert.equal(t.raw, false, 'a key pressed after it reaches no question')
})

test('a line printed while a question is open goes above it, and the question is drawn whole again under it', async () => {
  const t = fakeTerminal({ columns: 120 }), ui = uiOf(t)
  const chosen = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', lines: ['3 files, 9 B'], choices: ANSWERS })
  await t.shows('Always allow this folder')
  ui.print('  10:02 · Bayard looked into Documents/reports.')
  ui.print('  10:03 · Bayard copied from Documents/reports. Nothing on this machine was changed.')
  const screen = t.text().split('\n')
  assert.deepEqual(screen.slice(0, 2), ['  10:02 · Bayard looked into Documents/reports.', '  10:03 · Bayard copied from Documents/reports. Nothing on this machine was changed.'])
  assert.deepEqual(screen.slice(2, 7), ['? Bayard asks to read the folder Documents/invoices', '  3 files, 9 B', '❯ Don\'t allow', '  Allow once', '  Always allow this folder'])
  assert.equal(screen.filter((row) => row.includes('Allow once')).length, 1, 'drawn once, never twice')
  t.press(KEYS.enter)
  assert.equal(await chosen, 0)
})

/* Each of `words` drawn exactly once among `rows`, as a row of its own: a choice, with or without the pointer. */
const onceEach = (rows, words) => { for (const w of words) assert.equal(rows.filter((r) => r.replace(/^❯ /, '').trim() === w).length, 1, `${w} drawn once: ${rows.join(' | ')}`) }

test('a narrow terminal, in words of another script and in wide characters, gets a question drawn whole and drawn again in place, never a second copy', async () => {
  for (const [columns, title, line] of [[30, 'Bayard asks to read the folder Documents/invoices/2026/december', 'to copy your invoices into the project Halden'],
    [28, 'Bayard pide leer la carpeta Documentos/facturación/año', 'para copiar las facturas del año pasado al proyecto Halden'],
    [40, '小林 asks to read the folder Documents/請求書/二〇二六年', '請把這些發票複製到專案裡面去'.repeat(4)]]) {
    const t = fakeTerminal({ columns }), ui = uiOf(t)
    const chosen = ui.one({ title, lines: [line], choices: ANSWERS })
    await t.shows('Always allow')
    t.press(KEYS.down, KEYS.down, KEYS.up)
    await t.shows('❯ Allow once')
    ui.print('a line')
    const rows = t.rows()
    assert.equal(rows.filter((r) => r.startsWith('? ')).length, 1, `one title at ${columns} columns: ${rows.join(' | ')}`)
    onceEach(rows, ANSWERS)
    for (const row of rows) assert.ok(rowCells(row) <= columns, row)
    t.press(KEYS.enter)
    assert.equal(await chosen, 1)
  }
})

test('a question taller than the terminal is drawn within its rows, the choice moved shown, and drawn again in place, never a second copy', async () => {
  const t = fakeTerminal({ rows: 12 }), ui = uiOf(t)
  const choices = Array.from({ length: 40 }, (_, i) => ({ label: `Documents/folder ${i + 1}`, ticked: false }))
  const ticks = ui.many({ title: 'Folders your agent may read', choices }, undefined)
  await t.shows('Documents/folder 1')
  t.press(...Array(30).fill(KEYS.down), KEYS.space)
  await t.shows('◉ Documents/folder 31')
  const seen = t.visible()
  assert.ok(seen.length <= 12, seen.join(' | '))
  assert.equal(seen.filter((r) => r.startsWith('? Folders your agent may read')).length, 1, 'its title on the screen')
  assert.ok(seen.includes('❯ ◉ Documents/folder 31'), seen.join(' | '))
  assert.ok(seen.some((r) => r.includes('Enter when done')), 'its keys said')
  assert.equal(t.rows().filter((r) => r.startsWith('? Folders')).length, 1, 'never drawn twice')
  t.press(KEYS.enter)
  assert.equal((await ticks).filter(Boolean).length, 1)
})

test('a key typed before a question was shown for its settle time answers nothing, and a key after it answers, on the clock the terminal is given', async () => {
  const t = fakeTerminal(), clock = { at: 1000 }
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 300, now: () => clock.at })
  const chosen = ui.one({ title: 'Keep it as it is?', choices: ['Keep it as it is', 'Change what this computer gives'] })
  await t.shows('❯ Keep it as it is')
  await new Promise((r) => setTimeout(r, 350))
  clock.at += 299
  t.press(KEYS.down, KEYS.enter)
  await new Promise((r) => setTimeout(r, 30))
  assert.ok(t.text().includes('❯ Keep it as it is'), 'nothing taken within the settle time, however long the wall clock ran')
  clock.at += 1
  t.press(KEYS.enter)
  assert.equal(await chosen, 0)
})

test('colour is drawn only where the terminal has it and NO_COLOR is not set, and the words are the same either way', async () => {
  const shown = async (o, env) => {
    const t = fakeTerminal(o), ui = terminalUi(t.input, t.screen, { env, settleMs: 0 })
    const chosen = ui.one({ title: 'Keep it as it is?', choices: ['Keep it as it is', 'Change what this computer gives'] })
    await t.shows('Change what')
    t.press(KEYS.enter)
    await chosen
    return t
  }
  const colour = /\x1b\[[0-9;]*m/
  assert.match((await shown({ colours: true }, {})).written, colour)
  assert.doesNotMatch((await shown({ colours: true }, { NO_COLOR: '1' })).written, colour)
  assert.doesNotMatch((await shown({ colours: false }, {})).written, colour)
  assert.equal((await shown({ colours: true }, {})).text(), (await shown({ colours: false }, {})).text())
})

test('where keys cannot be read one by one the same question is asked as a number typed, Enter alone the first choice and any other answer asked again', async () => {
  for (const o of [{ keys: false }, { keys: true, env: { TERM: 'dumb' } }]) {
    const t = fakeTerminal({ keys: o.keys }), ui = terminalUi(t.input, t.screen, { env: o.env ?? {}, settleMs: 0 })
    const chosen = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', choices: ANSWERS })
    await t.shows('3. Always allow this folder')
    assert.equal(t.raw, false, 'nothing is read key by key')
    t.press('yes\n')
    await t.shows('Type its number', 2)
    t.press('4\n')
    await t.shows('Type its number', 3)
    t.press('2\n')
    assert.equal(await chosen, 1)
    const first = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', choices: ANSWERS })
    await t.shows('Type its number', 4)
    t.press('\n')
    assert.equal(await first, 0, 'Enter alone is the first choice, which never allows')
    const ended = ui.one({ title: 'Bayard asks to read the folder Documents/invoices', choices: ANSWERS })
    t.input.end()
    assert.equal(await ended, null, 'the end of input answers nothing')
  }
})
