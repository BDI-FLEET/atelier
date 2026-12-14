// Questions asked of a person at a terminal (terminal-select.js): a choice moved with the arrow keys, ticks with Space, a
// typed line, drawn so a line printed beside them leaves them whole, Ctrl-C giving the terminal back, colour only where
// it is wanted, and the same questions as typed numbers where keys cannot be read one by one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { terminalUi } from '../terminal-select.js'
import { fakeTerminal, KEYS } from './terminal-screen.js'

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
  const chosen = ui.one({ title: 'Let your agent ask your Claude chats on this computer?', choices: ['No', 'Yes'] })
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
  const t = fakeTerminal(), ui = uiOf(t)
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

test('a narrow terminal gets every row of a question within its width, so drawing it again never leaves a broken row', async () => {
  const t = fakeTerminal({ columns: 30 }), ui = uiOf(t)
  const chosen = ui.one({ title: 'Bayard asks to read the folder Documents/invoices/2026/december', lines: ['to copy your invoices into the project Halden'], choices: ANSWERS })
  await t.shows('Always allow')
  ui.print('a line')
  for (const row of t.text().split('\n')) assert.ok([...row].length < 30, row)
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
