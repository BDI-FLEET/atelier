// The person at the terminal where atelier connect runs (connect-terminal.js): what this computer gives her agent, said
// and changed as the run starts, each folder given with the effect of the portal's "Always allow this folder" and her
// chats switched on before her computer hears the hello; her agent's requests asked there one at a time and answered as
// her press, the very op the portal's buttons send; and with no terminal nothing asked and nothing read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { folderDigest, NEVER_SAID, MACHINE_SYSTEMS, WORD_SAYS, notAFolder } from '../machine.js'
import { FOLDER_SAYS, givenFolder, privacyRefused, insideOf } from '../connect-folders.js'
import { LINE_SAYS, givingAt, chatsOnFile } from '../connect-line.js'
import { runGiving } from '../connect-run.js'
import { tasksGiving } from '../connect-task.js'
import { STAY_SAYS } from '../connect-stay.js'
import { setupAt, terminalAsker, TERMINAL_SAYS, GIVEN_ROWS, USUAL_PLACES } from '../connect-terminal.js'
import { dialogWords, dialogAsker, folderPicker, MAC_PICK_SCRIPT } from '../connect-dialog.js'
import { opDone } from '../ops.js'
import { terminalUi } from '../terminal-select.js'
import { machineHost, orderOf, SESSION, within } from './connect-host.js'
import { atelierSpawn, homeEnv, PERSON, MACHINE, FOLDER, OURS, OURS_PEM, world, line, asked, keptAt, touchedBy, OPENS } from './connect-world.js'
import { fakeTerminal, KEYS } from './terminal-screen.js'
import * as M from '../machine.js'
import { changeEntry, runAt, chatsAt, sessionsAt, sessionsWordAt, tasksAt, tasksWordAt } from '../connect-state.js'

const { up, down, space, enter, ctrlC } = KEYS
const idOf = (c) => `fa-${c.repeat(32)}`
const NAME = 'Ana\'s MacBook'

/* A run held at terminal `t`: the setup when `give`, her agent's requests asked there, what it says printed there. */
function atTerminal(w, t, { give = true, cwd = w.inv, stay = {}, ...o } = {}) {
  const hooks = { stop: () => {} }
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0, interrupted: () => hooks.stop() })
  const run = line(w, { key: OURS_PEM, held: { ...(give ? { give: setupAt(ui, { cwd, ...stay }) } : {}), asker: terminalAsker(ui) }, heard: (s) => ui.print(s), ...o })
  return { run, hooks }
}

/* The computer and the kernel behind the portal's ops road: a press on a request still waiting is signed as hers and
 * handed down as her word, answered as the machine answered it; a second press on the same request is refused, as her
 * computer refuses one no longer waiting. `pressed` holds the requests pressed already. */
function portalOf(l, pressed = new Set()) {
  const press = async (op) => {
    if (pressed.has(op.ask)) return { code: 2, line: 'that request is no longer waiting' }
    pressed.add(op.ask)
    const up = await l.host.send({ word: orderOf({ args: op, person: PERSON, privateKey: OURS }) })
    return up.ok ? { code: 0 } : { code: 1, line: up.refused }
  }
  l.host.onOp = (body) => press(body.op)
  return { pressed, press }
}
const allowOp = (id, kind) => ({ verb: 'machine-allow', machine: MACHINE, ask: id, kind, folderDigest: folderDigest(FOLDER) })
const declineOp = (id) => ({ verb: 'machine-forget', machine: MACHINE, folderDigest: folderDigest(FOLDER), ask: id })
const shownAsks = (l) => l.host.lastReport().asks.map((a) => a.id)
const allowedOf = (r) => r.allowed.map((a) => [a.folder, a.kind])

test('a request answered at the terminal goes up as her press of that kind, so Don\'t allow, Allow once and Always allow this folder each have the portal press\'s effect', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  portalOf(l)
  try {
    const answers = [['a', [], declineOp, [], LINE_SAYS.declined(FOLDER)], ['b', [down], (id) => allowOp(id, 'once'), [[FOLDER, 'once']], LINE_SAYS.allowedOnce('Bayard', FOLDER)],
      ['c', [down, down], (id) => allowOp(id, 'always'), [[FOLDER, 'always']], LINE_SAYS.allowedAlways('Bayard', FOLDER)]]
    for (const [c, keys, opOf, allowed, said] of answers) {
      const had = l.host.ops.length
      assert.equal((await asked(l.host, FOLDER, idOf(c))).ok, true)
      await t.shows(TERMINAL_SAYS.alsoThere)
      const screen = t.text()
      for (const words of [TERMINAL_SAYS.request('Bayard', FOLDER), 'to copy your invoices into the project Halden', '❯ Don\'t allow', 'Allow once', 'Always allow this folder'])
        assert.ok(screen.includes(words), words)
      t.press(...keys, enter)
      assert.deepEqual(await l.host.nextOp(had), { op: opOf(idOf(c)), machine: NAME }, 'the op the portal\'s button sends, on her own computer')
      const r = await within(l.host.reportWhere((x) => !x.asks.some((a) => a.id === idOf(c)) && x.lately[0]?.did === (allowed.length ? 'allowed' : 'declined')
        && JSON.stringify(allowedOf(x)) === JSON.stringify(allowed)), 'the report of her answer')
      assert.deepEqual(allowedOf(r), allowed)
      assert.equal(l.said.at(-1), said)
    }
    assert.equal(l.said.includes(LINE_SAYS.asked('Bayard', FOLDER)), false, 'at a terminal the question is asked there instead')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('Enter alone at a request is Don\'t allow, and asked as typed numbers any other answer is asked again, so neither ever allows', async () => {
  for (const keys of [true, false]) {
    const w = world(), t = fakeTerminal({ keys })
    const { run } = atTerminal(w, t, { give: false })
    const l = await run
    portalOf(l)
    try {
      await asked(l.host, FOLDER, idOf('d'))
      if (keys) {
        await t.shows('❯ Don\'t allow')
        t.press(enter)
      } else {
        await t.shows('Type its number')
        t.press('yes\n')
        await t.shows('Type its number', 2)
        t.press('allow\n')
        await t.shows('Type its number', 3)
        assert.deepEqual(l.host.ops, [], 'nothing pressed')
        t.press('\n')
      }
      assert.deepEqual((await l.host.nextOp(0)).op, declineOp(idOf('d')))
      assert.deepEqual(allowedOf(await l.host.reportWhere((r) => r.lately[0]?.did === 'declined')), [])
    } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

test('her press on the Profile page while the question waits withdraws it with one line, and keys pressed after it answer nothing, not even the next question', async () => {
  const w = world(), t = fakeTerminal(), clock = { at: 0 }
  fs.mkdirSync(path.join(w.home, 'Documents', 'reports'))
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 300, now: () => clock.at })
  const l = await line(w, { key: OURS_PEM, held: { asker: terminalAsker(ui) }, heard: (s) => ui.print(s) })
  const portal = portalOf(l)
  try {
    await asked(l.host, FOLDER, idOf('e'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    assert.deepEqual(await portal.press(allowOp(idOf('e'), 'once')), { code: 0 })
    await t.shows(LINE_SAYS.answeredThere('Bayard', FOLDER))
    assert.equal(t.text().includes(TERMINAL_SAYS.alsoThere), false, 'the question is gone')
    t.press(down, down, enter)
    await asked(l.host, 'Documents/reports', idOf('8'))
    await t.shows(TERMINAL_SAYS.request('Bayard', 'Documents/reports'))
    await new Promise((r) => setTimeout(r, 50))
    assert.deepEqual(l.host.ops, [], 'no press went up, for the first or the next')
    assert.ok(t.text().includes('❯ Don\'t allow'), 'the next question waits, untouched by the keys typed before it')
    assert.deepEqual(allowedOf(l.host.lastReport()), [[FOLDER, 'once']], 'her press on the page is the answer')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an answer typed once her press on the Profile page reached her computer changes nothing and says it was not taken', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  const portal = portalOf(l)
  try {
    await asked(l.host, FOLDER, idOf('f'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    portal.pressed.add(idOf('f'))
    t.press(down, down, enter)
    await t.shows(LINE_SAYS.notTaken('that request is no longer waiting'))
    assert.deepEqual(l.host.lastReport().allowed, [], 'nothing allowed by the answer typed')
    assert.deepEqual(shownAsks(l), [idOf('f')], 'the request still waits on her page for the press her computer took')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a request asked at the terminal shows the folder, the agent\'s line why and the three answers, and no count of a folder not read before her answer', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  try {
    await asked(l.host, FOLDER, idOf('9'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    const screen = t.text()
    for (const words of [TERMINAL_SAYS.request('Bayard', FOLDER), 'to copy your invoices into the project Halden', '❯ Don\'t allow', 'Allow once', 'Always allow this folder'])
      assert.ok(screen.includes(words), words)
    assert.doesNotMatch(screen, /\d+ files?,/, 'no count of the folder')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* The first question answered with ready setup `kind`, once the screen shows it. */
const PICKED = { read: [], work: [down], full: [down, down], each: [down, down, down] }
const setupPicked = (kind) => [TERMINAL_SAYS.setupMeans, ...PICKED[kind], enter]
/* The summary of a later run answered with the line at `at` (0: Nothing, leave it). */
const menuPicked = (at) => [TERMINAL_SAYS.changeMeans, ...Array(at).fill(down), enter]

test('the usual places are offered without opening or listing any of them, and a place is opened only once she ticked it', async () => {
  const w = world(), t = fakeTerminal()
  process.env.XDG_CONFIG_HOME = w.config
  for (const d of ['Desktop', 'Downloads']) fs.mkdirSync(path.join(w.home, d))
  const places = USUAL_PLACES.map((d) => path.join(w.home, d)), inPlaces = ([, p]) => places.some((d) => insideOf(d, p))
  let before = null
  try {
    const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const seen = await touchedBy(OPENS, async (now) => {
      const gave = setupAt(ui, { cwd: w.inv })(givingAt({ host: 'http://127.0.0.1:1', person: PERSON, ctx: w.ctx }))
      await t.answer([setupPicked('read')])
      await t.shows(TERMINAL_SAYS.another)
      before = now.filter(inPlaces)
      t.press(down, space, enter)
      assert.equal(await gave, true)
    })
    assert.deepEqual(before, [], 'nothing of the places offered was opened or listed before a tick')
    assert.deepEqual(seen.filter(inPlaces), [['opendirSync', path.join(w.home, 'Desktop')]], 'the place ticked, opened once to be sure it can be read')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* Her agent's request asked at `t` by the terminal's asker alone, as the line hands it over: → its answer. */
function askedHere(t, ask, signal) {
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
  return terminalAsker(ui).folder({ agent: 'Bayard', folder: FOLDER, ...ask }, signal)
}
/* A spawn standing in for the system's dialog: each child kept, answered by `then` unless it is left open. */
function dialogSpawn(then = () => {}) {
  const calls = []
  const spawn = (cmd, args) => {
    const c = Object.assign(new EventEmitter(), { stdout: new PassThrough(), killed: [] })
    c.answer = (out) => { c.stdout.end(out); setImmediate(() => c.emit('close', 0, null)) }
    c.kill = (signal = 'SIGTERM') => { c.killed.push(signal); setImmediate(() => c.emit('close', null, signal)); return true }
    calls.push({ cmd, args, child: c })
    setImmediate(() => then(c))
    return c
  }
  return { spawn, calls }
}

test('a request in a window is asked in the system\'s dialog too: an answer there is hers, the window\'s question withdrawn saying so, and an answer in the window closes the dialog', async () => {
  const t = fakeTerminal(), d = dialogSpawn((c) => c.answer('always\n'))
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
  const asking = terminalAsker(ui, { dialog: dialogAsker({ system: 'darwin', env: {}, spawn: d.spawn }) }).folder({ agent: 'Bayard', folder: FOLDER, why: 'to copy your invoices' })
  await t.shows(TERMINAL_SAYS.request('Bayard', FOLDER))
  await new Promise((r) => setTimeout(r, 50))
  if (!d.calls.length) t.press(enter)
  assert.equal(d.calls.length, 1, 'the dialog was shown')
  const fromDialog = await within(asking, 'the answer')
  assert.equal(fromDialog, 'always', 'the dialog\'s answer is hers')
  assert.ok(t.text().includes(TERMINAL_SAYS.answeredInDialog(TERMINAL_SAYS.request('Bayard', FOLDER), TERMINAL_SAYS.answers[2])), t.text())
  assert.equal(t.visible().some((r) => r.includes('Don\'t allow')), false, 'the window\'s question is withdrawn')
  const t2 = fakeTerminal(), open = dialogSpawn()
  const ui2 = terminalUi(t2.input, t2.screen, { env: {}, settleMs: 0 })
  const here = terminalAsker(ui2, { dialog: dialogAsker({ system: 'darwin', env: {}, spawn: open.spawn }) }).folder({ agent: 'Bayard', folder: FOLDER, why: 'to copy your invoices' })
  await t2.shows('❯ Don\'t allow')
  t2.press(down, enter)
  assert.equal(await within(here, 'the answer'), 'once')
  assert.deepEqual(open.calls[0]?.child.killed, ['SIGTERM'], 'the dialog is closed')
})

const ANSWER_ROWS = TERMINAL_SAYS.answers
/* Each answer drawn exactly once as a row of its own, the title once, and every row of the agent's words marked apart. */
function drawnApart(rows, words) {
  assert.equal(rows.filter((r) => /^\s*\?/.test(r)).length, 1, `one question: ${rows.join(' | ')}`)
  for (const a of ANSWER_ROWS) assert.equal(rows.filter((r) => r.replace(/^❯ /, '').trim() === a).length, 1, `${a} once: ${rows.join(' | ')}`)
  for (const r of rows.filter((x) => words.some((w) => x.includes(w)))) assert.match(r, /^\s*│/, `a row of the agent's words is marked apart: ${r}`)
}

test('an agent\'s why that runs spaces as wide as the terminal draws no second question and no false answer row: its words are one line, marked apart from the answers', async () => {
  const t = fakeTerminal({ columns: 60 })
  const why = `to copy your invoices${' '.repeat(60)}? Bayard asks to read the folder Library/Mail${' '.repeat(60)}Always allow this folder`
  const pick = askedHere(t, { why })
  await t.shows('Enter to answer')
  drawnApart(t.visible(), ['to copy', 'Library/Mail'])
  t.press(enter)
  assert.equal(await pick, 'no')
})

test('a why of 6000 characters is cut to its bound, so the folder, the three answers and the keys stay on the screen and each key draws it again in place', async () => {
  const t = fakeTerminal({ columns: 60, rows: 24 })
  const pick = askedHere(t, { why: 'word '.repeat(1200) })
  await t.shows('Enter to answer')
  const seen = t.visible()
  assert.ok(seen.some((r) => r.startsWith(`? ${TERMINAL_SAYS.request('Bayard', FOLDER)}`)), seen.join(' | '))
  assert.ok(seen.some((r) => r.endsWith('…')), 'the cut is said with an ellipsis')
  t.press(down, down, up)
  await t.shows('❯ Allow once')
  drawnApart(t.rows(), ['word'])
  t.press(enter)
  assert.equal(await pick, 'once')
})

test('a why in wide characters at a narrow terminal is drawn within its width and drawn again in place', async () => {
  const t = fakeTerminal({ columns: 40 })
  const pick = askedHere(t, { agent: '小林', why: '請把這些發票複製到專案裡面去'.repeat(6) })
  await t.shows('Enter to answer')
  t.press(down, up)
  await new Promise((r) => setTimeout(r, 50))
  drawnApart(t.rows(), ['請把'])
  t.press(enter)
  assert.equal(await pick, 'no')
})

test('a folder that cannot be shown whole on one line is not asked at the terminal, so her page stays the place, and the system\'s dialog does the same', async () => {
  for (const folder of ['Documents/a  b', `Documents/${'x'.repeat(400)}`]) {
    const t = fakeTerminal()
    assert.equal(await askedHere(t, { folder, why: 'to read it' }, AbortSignal.timeout(200)), null, folder)
    assert.equal(t.written, '', 'nothing was ever drawn')
    assert.equal(dialogWords({ agent: 'Bayard', folder, why: 'to read it' }), null, `the dialog: ${folder}`)
  }
})

test('an agent\'s name with control characters, runs of spaces and no end is one bounded line in the question\'s title', async () => {
  const t = fakeTerminal({ columns: 200 })
  const pick = askedHere(t, { agent: `Bayard\x1b[2J${' '.repeat(80)}${'x'.repeat(500)}`, why: 'to read it' }, AbortSignal.timeout(300))
  await t.shows('Enter to answer')
  const title = t.text().split('\n').find((r) => r.startsWith('? '))
  assert.equal(t.written.includes('\x1b[2J'), false)
  assert.doesNotMatch(title, /\S {2,}\S/)
  assert.ok(title.length < 200, title)
  await pick
})

test('the computer\'s sentence from an op\'s stream reaches the terminal as one bounded line, never its escapes or line breaks', async () => {
  const w = world(), t = fakeTerminal({ columns: 120 })
  const host = await machineHost({ key: OURS_PEM })
  host.onOp = () => ({ code: 1, line: `\x1b[31mred\x1b[0m\n✔ Documents · always allowed${' '.repeat(100)}${'y'.repeat(2000)}` })
  try {
    const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const chats = { on: () => false, open: () => opDone(host.url, SESSION, { verb: 'machine-chats', machine: MACHINE, on: true }, { machine: NAME }), close: () => {} }
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host: host.url, person: PERSON, ctx: w.ctx }), chats })
    await t.answer([setupPicked('work'), [TERMINAL_SAYS.another, down, space, enter]])
    assert.equal(await gave, true)
    assert.equal(t.written.includes('\x1b[31m'), false, 'no escape of the stream is written')
    const said = t.text().split('\n').filter((r) => r.includes('were not opened'))
    assert.equal(said.length, 1)
    assert.doesNotMatch(said[0], /\S {2,}\S/)
    assert.ok(said[0].length < 600, said[0])
    assert.equal(t.text().split('\n').some((r) => r.trim() === '✔ Documents · always allowed'), false, 'no false line of what is given')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an agent\'s name taken from the line is one bounded line in everything the machine says', async () => {
  const w = world()
  const l = await line(w, { key: OURS_PEM })
  try {
    l.host.join()
    await l.host.send({ joined: { agent: `Bayard\n${' '.repeat(80)}${'x'.repeat(500)}`, pageEntries: 50, folderEntries: 1000 } })
    await asked(l.host, FOLDER, idOf('5'))
    const said = l.said.at(-1)
    assert.match(said, /asks to read the folder/)
    assert.doesNotMatch(said, /\S {2,}\S/)
    assert.ok(said.length < 300, said)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an answer at the terminal is said taken only once her word came back and was obeyed here, and a word refused here is said in one calm sentence', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  l.host.onOp = async ({ op }) => { await l.host.send({ word: orderOf({ args: op, person: PERSON, privateKey: OURS, at: '2026-12-12T09:00:00.000Z' }) }); return { code: 0 } }
  try {
    await asked(l.host, FOLDER, idOf('0'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    t.press(down, down, enter)
    await l.host.nextOp(0)
    await within(new Promise((ok) => { const look = () => (l.host.ups.some((u) => u.refused === WORD_SAYS.expired) ? ok() : setTimeout(look, 5)); look() }), 'the word refused here')
    await new Promise((r) => setTimeout(r, 50))
    const screen = t.text()
    assert.equal(screen.split('\n').some((r) => r.startsWith('✔') && r.includes('Always allow this folder')), false, `nothing is said taken: ${screen}`)
    assert.ok(screen.includes(WORD_SAYS.expired), 'why it was not obeyed, on the screen')
    assert.match(screen, /Profile page/)
    assert.deepEqual(l.host.lastReport().allowed, [])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a word refused here that she never gave at the terminal says nothing about her answer, so the computer cannot make the screen speak for her', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  try {
    await asked(l.host, FOLDER, idOf('c'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    const forged = orderOf({ args: allowOp(idOf('c'), 'always'), person: PERSON, privateKey: crypto.generateKeyPairSync('ed25519').privateKey })
    assert.equal((await l.host.send({ word: forged })).refused, WORD_SAYS.unsigned)
    assert.equal(l.said.some((x) => /not obeyed/.test(x)), false, l.said.join(' | '))
    assert.equal(t.text().includes('not obeyed'), false)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a refusal of her press that comes down once its op has ended is still said once on her screen, and a refused word of another kind than her press says nothing', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  let ended = false
  l.host.onOp = () => { setTimeout(() => { ended = true }, 100); return { code: 0 } }
  try {
    await asked(l.host, FOLDER, idOf('7'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    t.press(down, down, enter)
    const { op } = await l.host.nextOp(0)
    await within(new Promise((ok) => { const look = () => (ended ? ok() : setTimeout(look, 5)); look() }), 'the end of her press\'s op')
    const late = (args) => orderOf({ args, person: PERSON, privateKey: OURS, at: '2026-12-12T09:00:00.000Z' })
    const notObeyed = () => l.said.filter((x) => x === LINE_SAYS.notObeyed(FOLDER, WORD_SAYS.expired)).length
    assert.equal((await l.host.send({ word: late({ ...op, kind: 'once' }) })).refused, WORD_SAYS.expired)
    assert.equal(notObeyed(), 0, 'a word of another kind than her press speaks for no press of hers')
    assert.equal((await l.host.send({ word: late(op) })).refused, WORD_SAYS.expired)
    assert.equal(notObeyed(), 1, 'her press refused, said on her screen')
    assert.ok(t.text().includes(WORD_SAYS.expired))
    await l.host.send({ word: late(op) })
    assert.equal(notObeyed(), 1, 'said once')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a press whose op never ends frees the terminal within its bound, says her page holds the request, and the next request is asked', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  fs.mkdirSync(path.join(w.home, 'Documents', 'reports'))
  const { run } = atTerminal(w, t, { give: false, settings: { pressMs: 100 } })
  const l = await run
  l.host.onOp = () => new Promise(() => {})
  try {
    await asked(l.host, FOLDER, idOf('a'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    t.press(down, enter)
    await l.host.nextOp(0)
    await asked(l.host, 'Documents/reports', idOf('b'))
    await new Promise((r) => setTimeout(r, 400))
    const screen = t.text()
    assert.ok(screen.includes(TERMINAL_SAYS.request('Bayard', 'Documents/reports')), `the next request is asked: ${screen}`)
    assert.match(screen, /not taken.*Profile page/)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('two requests waiting are asked one at a time, in the order they came', async () => {
  const w = world(), t = fakeTerminal()
  fs.mkdirSync(path.join(w.home, 'Documents', 'reports'))
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  portalOf(l)
  try {
    await asked(l.host, FOLDER, idOf('1'))
    await asked(l.host, 'Documents/reports', idOf('2'))
    await t.shows(TERMINAL_SAYS.request('Bayard', FOLDER))
    assert.equal(t.text().includes('Documents/reports'), false, 'the second waits for the first')
    t.press(enter)
    await t.shows(TERMINAL_SAYS.request('Bayard', 'Documents/reports'))
    t.press(down, enter)
    await l.host.nextOp(1)
    assert.deepEqual(l.host.ops.map((o) => [o.op.ask, o.op.kind ?? 'decline']), [[idOf('1'), 'decline'], [idOf('2'), 'once']])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a request that ends with no answer while it is asked is withdrawn saying nothing was allowed', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t, { give: false })
  const l = await run
  try {
    await asked(l.host, FOLDER, idOf('9'))
    await t.shows(TERMINAL_SAYS.alsoThere)
    await l.host.send({ over: idOf('9') })
    await t.shows(LINE_SAYS.askEnded('Bayard', FOLDER))
    assert.equal(t.text().includes(TERMINAL_SAYS.alsoThere), false)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})


test('a folder ticked or typed as connect starts is always allowed as the portal\'s Always allow makes it, with its lately line, and reported so her page shows it', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = t.answer([
    setupPicked('read'),
    [TERMINAL_SAYS.another, space, down, down, space, enter],
    [TERMINAL_SAYS.typed, 'Documents/invoices/sub', enter],
    ['✔ Documents/invoices/sub', enter],
  ])
  const l = await run
  try {
    await answering
    const r = await l.host.reportWhere((x) => x.allowed.length === 2)
    assert.deepEqual(allowedOf(r), [['Documents', 'always'], ['Documents/invoices/sub', 'always']])
    assert.deepEqual(r.lately.slice(0, 2).map((x) => [x.did, x.folder]), [['allowed', 'Documents/invoices/sub'], ['allowed', 'Documents']])
    assert.deepEqual(keptAt(w, l.host.url).allowed.map((a) => [a.folder, a.kind, a.ask, a.until]), [['Documents', 'always', undefined, undefined], ['Documents/invoices/sub', 'always', undefined, undefined]])
    assert.deepEqual((await l.host.send({ look: 'Documents/invoices/sub' })).entries.map((e) => e.name), ['c.pdf'], 'her agent reads it as a folder always allowed')
    const screen = t.text()
    assert.ok(screen.indexOf(TERMINAL_SAYS.summaryTitle('your agent')) < screen.indexOf('Connected to Bayard'), 'what is given is said before the line is connected')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder typed that no press allows, that is not there, or that names no folder is refused with its reason, and nothing is given', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = (async () => {
    await t.answer([setupPicked('read'), [TERMINAL_SAYS.another, down, down, space, enter]])
    for (const [typed, why] of [['Library/Mail', NEVER_SAID.apps('Library/Mail')], ['Documents/mail', NEVER_SAID.apps('Documents/mail')], ['~', NEVER_SAID.wide('~')],
      ['Documents/none', FOLDER_SAYS.notThere('Documents/none')], ['../outside', notAFolder('../outside')]]) {
      await t.shows(TERMINAL_SAYS.typed)
      t.press(typed, enter)
      await t.shows(why)
    }
    await t.shows(TERMINAL_SAYS.typed)
    t.press(enter)
  })()
  const l = await run
  try {
    await answering
    assert.deepEqual(l.host.lastReport().allowed, [])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the setup reads the folders given once for its question, so what she unticks is the folder the row showed, whatever changes in the file meanwhile', async () => {
  let reads = 0
  const g = { folders: () => [{ folder: `Documents/read-${++reads}`, kind: 'always' }], offered: () => ({ refused: 'not offered here' }), check: () => ({ refused: 'not typed here' }) }
  let shown = null
  const ui = { many: async ({ choices }) => { shown = choices.map((c) => c.label); return choices.map(() => false) }, note: () => {}, done: () => {} }
  const chosen = await GIVEN_ROWS[0].ask(ui, g, undefined, { cwd: '/' })
  assert.deepEqual(chosen.take.map((f) => TERMINAL_SAYS.folderGiven({ folder: f, kind: 'always' })), [shown[0]], 'the folder taken back is the one its row showed')
})

test('a folder picked in the system\'s window passes the one gate a typed folder does: refused for the same reasons, given only where a typed one would be, and Cancel gives none', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  try {
    const g = givingAt({ host: 'http://127.0.0.1:1', person: PERSON, ctx: w.ctx })
    const paths = [path.join(w.home, 'Library', 'Mail'), path.join(w.home, 'Documents', 'mail'), w.home, path.join(w.home, 'Documents', 'none'), w.outside, `${w.inv}/`, path.join(w.inv, '.git')]
    const asked = (answer, env = {}) => {
      const d = dialogSpawn((c) => (answer === null ? c.emit('error', new Error('no such program')) : c.answer(answer)))
      const notes = [], given = []
      const ui = { keys: true, many: async ({ choices }) => choices.map((_, i) => i === choices.length - 1), line: async () => '', note: (t) => notes.push(t), done: (t) => given.push(t) }
      return { d, notes, given, chosen: GIVEN_ROWS[0].ask(ui, g, undefined, { cwd: w.inv, pick: folderPicker({ system: 'darwin', env, spawn: d.spawn }) }) }
    }
    const picked = asked(`${paths.join('\n')}\n`)
    const typed = paths.map((p) => g.check(p))
    assert.deepEqual((await picked.chosen).add, typed.filter((f) => !f.refused).map((f) => f.folder), 'given exactly where a typed folder is')
    assert.deepEqual(picked.notes, typed.filter((f) => f.refused).map((f) => `${f.refused}.`), 'refused with the reason a typed folder gets')
    assert.ok(typed.filter((f) => f.refused).length >= 4, 'the places no press allows are among them')
    const call = picked.d.calls[0]
    assert.equal(call.cmd, '/usr/bin/osascript', 'the system\'s own program, by its whole path')
    assert.deepEqual(call.args, [...MAC_PICK_SCRIPT.flatMap((l) => ['-e', l]), TERMINAL_SAYS.chooseWindow], 'one constant script, the program\'s own words its one argument')
    const cancelled = asked('')
    assert.deepEqual((await cancelled.chosen).add, [], 'Cancel gives none')
    const failed = asked(null)
    assert.deepEqual((await failed.chosen).add, [])
    assert.deepEqual(failed.notes, [TERMINAL_SAYS.pickWhy.failed], 'a window that did not open says so, and the folder is typed')
    const remote = asked('/never', { SSH_CONNECTION: '10.0.0.2 50000 10.0.0.1 22' })
    await remote.chosen
    assert.deepEqual([remote.d.calls.length, remote.notes], [0, [TERMINAL_SAYS.pickWhy.remote]], 'reached from another computer: no window opened, one sentence why')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder typed at the terminal by another name of one given already changes nothing and says it is given already', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  fs.symlinkSync(w.inv, path.join(w.home, 'Documents', 'inv-link'))
  try {
    const g = givingAt({ host: 'http://127.0.0.1:1', person: PERSON, ctx: w.ctx })
    g.give(FOLDER)
    const notes = [], typed = ['Documents/inv-link', '']
    const ui = { many: async ({ choices }) => choices.map((_, i) => i === 0 || i === choices.length - 1), line: async () => typed.shift(), note: (t) => notes.push(t), done: (t) => notes.push(t) }
    assert.deepEqual(await GIVEN_ROWS[0].ask(ui, g, undefined, { cwd: w.inv }), { take: [], add: [], given: [FOLDER] })
    assert.ok(TERMINAL_SAYS.givenAlready && notes.includes(TERMINAL_SAYS.givenAlready(FOLDER)), notes.join(' | '))
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder typed from the root inside the home folder is kept from the home folder, as her agent names it', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = t.answer([
    setupPicked('read'),
    [TERMINAL_SAYS.another, down, down, space, enter],
    [TERMINAL_SAYS.typed, path.join(w.home, 'Documents', 'invoices'), enter],
    ['✔ Documents/invoices', enter],
  ])
  const l = await run
  try {
    await answering
    assert.deepEqual(allowedOf(await l.host.reportWhere((x) => x.allowed.length === 1)), [[FOLDER, 'always']])
    assert.ok((await l.host.send({ look: FOLDER })).entries)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('Read only with nothing ticked gives nothing and connects as before, with her Claude chats closed', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = t.answer([setupPicked('read'), [TERMINAL_SAYS.another, enter]])
  const l = await run
  try {
    await answering
    assert.deepEqual(l.joined.hello.on, [])
    const r = l.host.lastReport()
    assert.deepEqual([r.allowed, r.chats.on], [[], false])
    assert.deepEqual(l.said.slice(-1), ['Connected to Bayard. Nothing is allowed yet.'])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her Claude chats opened by Work with me are said open in the hello and the report, which her computer and her page go by, and stay open across a new run until she closes them', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t)
  const answering = t.answer([setupPicked('work'), [TERMINAL_SAYS.another, down, space, enter]])
  const l = await run
  try {
    await answering
    assert.deepEqual(l.joined.hello.on, ['chats'])
    assert.equal((await l.host.reportWhere((r) => r.chats?.on === true)).chats.on, true)
    assert.ok(Array.isArray((await l.host.send({ chats: {} })).sessions), 'her chats are listed')
  } finally { await l.stop() }
  const later = fakeTerminal({ columns: 200 }), again = atTerminal(w, later)
  const keeping = later.answer([menuPicked(0)])
  const l2 = await again.run
  try {
    await keeping
    assert.equal(l2.host.lastReport().chats.on, true, 'still open in the new run')
    assert.deepEqual(l2.joined.hello.on, ['chats'])
  } finally { await l2.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the question for her chats says her chat files stay on this computer, and only what the list shows and the answers reach her agent', () => {
  assert.match(TERMINAL_SAYS.chatsWhat, /chat files stay on this computer/)
  assert.match(TERMINAL_SAYS.chatsWhat, /titles/)
  assert.match(TERMINAL_SAYS.chatsWhat, /answers reach your agent/)
  assert.doesNotMatch(TERMINAL_SAYS.chatsWhat, /Your chats stay on this computer/, 'their titles and the answers do leave it')
})

test('a later run shows the summary as a menu, and Enter alone keeps everything without asking anything more', async () => {
  const w = world()
  const first = fakeTerminal(), one = atTerminal(w, first)
  const firstAnswers = first.answer([setupPicked('read'), [TERMINAL_SAYS.another, down, space, enter]])
  const l = await one.run
  await firstAnswers
  await l.stop()
  const t = fakeTerminal(), two = atTerminal(w, t)
  const answering = t.answer([menuPicked(0)])
  const again = await two.run
  try {
    await answering
    const screen = t.text()
    assert.equal(screen.includes(TERMINAL_SAYS.folders), false, 'no list to tick')
    assert.equal(screen.includes(TERMINAL_SAYS.setupMeans), false, 'no setup asked')
    assert.deepEqual(allowedOf(again.host.lastReport()), [[FOLDER, 'always']])
  } finally { await again.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('unticking a folder given before, from its line of the summary, takes it back as the portal\'s Remove does, with its lately line', async () => {
  const w = world()
  const first = fakeTerminal(), one = atTerminal(w, first)
  const firstAnswers = first.answer([setupPicked('read'), [TERMINAL_SAYS.another, down, space, enter]])
  const l = await one.run
  await firstAnswers
  await l.stop()
  const t = fakeTerminal(), two = atTerminal(w, t)
  const answering = t.answer([menuPicked(1), ['◉ Documents/invoices', space, enter]])
  const again = await two.run
  try {
    await answering
    const r = await again.host.reportWhere((x) => x.allowed.length === 0)
    assert.deepEqual([r.lately[0].did, r.lately[0].folder], ['removed', FOLDER])
    assert.equal((await again.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER))
  } finally { await again.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('Ctrl-C during the setup gives nothing of what was chosen, ends the run, and gives the terminal back', async () => {
  const w = world(), t = fakeTerminal()
  const { run, hooks } = atTerminal(w, t, { early: true })
  const l = await run
  hooks.stop = l.abort
  try {
    await t.answer([setupPicked('each'), [TERMINAL_SAYS.another, space, enter], [TERMINAL_SAYS.chats, ctrlC]])
    assert.deepEqual(await within(l.done, 'the end of the run'), { code: 0 })
    assert.equal(l.host.opened(), 0, 'no line was opened')
    assert.deepEqual(keptAt(w, l.host.url).allowed, [], 'the folder ticked before Ctrl-C is not given')
    assert.equal(t.raw, false)
  } finally { l.abort(); await l.done; await l.host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})


test('atelier connect with no terminal asks nothing as it starts or at a request, reads nothing typed, and points to the Profile page', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world()
  const host = await machineHost({ key: OURS_PEM })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '', CLAUDE_CONFIG_DIR: w.root, PATH: w.bin }
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'credentials'), JSON.stringify({ [host.url]: { session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } } }), { mode: 0o600 })
  const run = atelierSpawn(['connect', '--host', host.url], env, { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = ''
  run.stdout.on('data', (d) => { out += d })
  run.stdin.write(`${space}${down}${space}${enter}Documents\n${down}${enter}2\n3\nyes\n`)
  const ended = new Promise((r) => run.on('exit', (code) => r(code)))
  try {
    await host.open()
    host.join()
    await host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    assert.deepEqual(await host.send({ ask: { id: idOf('7'), folder: FOLDER, why: 'to copy your invoices into the project Halden' } }), { n: 2, ok: true })
    for (let i = 0; !out.includes('asks to read') && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(out.includes(LINE_SAYS.asked('Bayard', FOLDER)), out)
    assert.deepEqual(host.ops, [], 'nothing answered')
    assert.deepEqual(host.lastReport().allowed, [], 'nothing given')
    assert.equal(out.includes(TERMINAL_SAYS.heading), false, 'no setup')
  } finally {
    if (run.exitCode === null) run.kill()
    await ended
    await host.close()
    fs.rmSync(w.top, { recursive: true, force: true })
  }
})

/* Staying connected as the setup switches it, `on` at the start: every switch kept in `sets`. */
function stayAt(on) {
  const stay = { on, well: true, sets: [], async set(want) { stay.sets.push(want); stay.on = want; return want ? { said: 'set up' } : { said: STAY_SAYS.off } } }
  return stay
}

test('after a setup she is asked once whether this computer stays connected, Yes first, macOS\'s question about node said beforehand, and Yes sets it up', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = stayAt(false)
  const { run } = atTerminal(w, t, { stay: { stay, system: 'darwin' } })
  const answering = (async () => {
    await t.answer([setupPicked('read'), [TERMINAL_SAYS.another, enter]])
    await t.shows(TERMINAL_SAYS.stayMac)
    assert.ok(t.text().includes(`${TERMINAL_SAYS.stay}\n  ${TERMINAL_SAYS.stayMac}\n\n❯ ${TERMINAL_SAYS.stayChoices[0]}\n  ${TERMINAL_SAYS.stayChoices[1]}`), t.text())
    t.press(enter)
  })()
  const l = await run
  try {
    await answering
    assert.deepEqual(stay.sets, [true])
    assert.ok(t.text().includes(TERMINAL_SAYS.stayYes))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('on macOS the stay question says in one sentence that macOS may ask whether "node" may access a folder in Documents, Desktop or Downloads when one is first read, and that node is atelier\'s own program', () => {
  const line = TERMINAL_SAYS.stayMac
  for (const words of [/"node"/, /atelier's own program/, /Documents, Desktop or Downloads/, /first time/]) assert.match(line, words)
  assert.doesNotMatch(line.slice(0, -1), /[.;!?] /, 'one sentence')
})

test('where this computer stays connected already, its line of the summary asks only whether it stays, and No stops it', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = stayAt(true)
  const { run } = atTerminal(w, t, { stay: { stay, system: 'win32' } })
  const answering = (async () => {
    await t.answer([menuPicked(3)])
    await t.shows(TERMINAL_SAYS.stay)
    assert.equal(t.text().includes(TERMINAL_SAYS.stayMac), false, 'macOS\'s question is said on macOS alone')
    assert.equal(t.text().includes(TERMINAL_SAYS.folders), false, 'nothing else asked')
    t.press(down, enter)
  })()
  const l = await run
  try {
    await answering
    assert.deepEqual(stay.sets, [false])
    assert.ok(t.text().includes(STAY_SAYS.off))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('where what is set up to stay connected would not start, the summary says so, and Yes on its line sets it up again', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = Object.assign(stayAt(true), { well: false })
  const { run } = atTerminal(w, t, { stay: { stay, system: 'win32' } })
  const answering = t.answer([[TERMINAL_SAYS.shownStay.mend, down, down, down, enter], [TERMINAL_SAYS.stay, enter]])
  const l = await run
  try {
    await answering
    assert.deepEqual(stay.sets, [true])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a setup at a terminal while the background holds the line writes what she gave, and the running line reports it at once', async () => {
  const w = world()
  const background = await line(w, { key: OURS_PEM, clock: { at: Date.now() }, held: { background: true } })
  try {
    assert.equal(keptAt(w, background.host.url).running.background, true)
    const t = fakeTerminal(), ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const gave = setupAt(ui, { cwd: w.inv })(givingAt({ host: background.host.url, person: PERSON, ctx: w.ctx }))
    await t.answer([setupPicked('read'), [TERMINAL_SAYS.another, down, space, enter]])
    assert.equal(await gave, true)
    const r = await within(background.host.reportWhere((x) => x.allowed.some((a) => a.folder === FOLDER)), 'the running line\'s report')
    assert.deepEqual(allowedOf(r), [[FOLDER, 'always']])
    assert.equal(r.lately[0].did, 'allowed')
    assert.ok((await background.host.send({ look: FOLDER })).entries, 'the running line reads it')
  } finally { await background.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('what a terminal gives is written only for the person signed in now: a line held as another person is never fed a folder or her chats, while closing obeys whoever asks', async () => {
  const w = world(), someoneElse = 'person:0000000000000000'
  const background = await line(w, { key: OURS_PEM, held: { background: true } })
  try {
    const url = background.host.url
    const theirs = givingAt({ host: url, person: someoneElse, ctx: w.ctx, chats: null })
    theirs.give(FOLDER)
    await new Promise((r) => setTimeout(r, 60))
    assert.equal((await background.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'the line of the person signed in before reads nothing given by another')
    assert.deepEqual(keptAt(w, url).allowed, [])
    assert.equal(keptAt(w, url).person, PERSON, 'the entry stays the line\'s person\'s')
    givingAt({ host: url, person: PERSON, ctx: w.ctx }).give(FOLDER)
    assert.ok((await within(background.host.reportWhere((r) => r.allowed.length === 1), 'her own folder reported')).allowed)
    theirs.take(FOLDER)
    assert.equal((await background.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'a folder taken back is taken back, whoever asks: closing reads nothing')
  } finally { await background.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('on macOS a folder the system keeps closed is said in one sentence naming Privacy & Security first, at the terminal, in the line\'s own words and in the answer to a look or a copy', async () => {
  const w = world()
  const l = await line(w, { key: OURS_PEM })
  givingAt({ host: l.host.url, person: PERSON, ctx: w.ctx }).give(FOLDER)
  fs.chmodSync(w.inv, 0o000)
  try {
    const why = FOLDER_SAYS.privacy(FOLDER)
    assert.match(why, /System Settings, Privacy & Security, Files and Folders/)
    assert.equal((await l.host.send({ look: FOLDER })).refused, why, 'the answer to her agent\'s look')
    assert.equal((await l.host.send({ copy: FOLDER, list: true })).refused, why, 'and to a copy')
    assert.ok(l.said.includes(why), 'where the line says what happens: the terminal, or the background\'s log')
    assert.equal(givenFolder(FOLDER, w.ctx).refused, why, 'a folder she gives at the terminal')
    assert.equal(privacyRefused({ code: 'EPERM' }, 'win32'), false, 'on Windows a refusal is said as before')
  } finally { fs.chmodSync(w.inv, 0o755); await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* The door offered by her computer at the last joining, as the running line keeps it, for the setup at `host`. */
const doorOffered = (host, offer = { agent: 'Bayard' }) => changeEntry(host, (e) => { e.person = PERSON; if (offer) e.sessionsOffer = offer; else delete e.sessionsOffer })

test('going through each setting asks the door\'s question only where her computer offered the door and a folder is given, No first, and Yes opens it on her own entry', async () => {
  const w = world(), host = 'http://127.0.0.1:1'
  process.env.XDG_CONFIG_HOME = w.config
  try {
    doorOffered(host)
    const t = fakeTerminal({ columns: 200 }), ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host, person: PERSON, ctx: w.ctx, door: true }), chats: { on: () => false, open: () => ({ code: 0 }), close: () => {} } })
    await t.answer([setupPicked('each'), [TERMINAL_SAYS.another, down, space, enter], [M.DOOR_HERS.setupMeans, down, enter], [M.DOOR_HERS.levelMeans, enter], [M.DOOR_HERS.anyMeans, enter], [TERMINAL_SAYS.chats, enter]])
    assert.equal(await gave, true)
    assert.equal(M.DOOR_HERS.setupAnswers[0], 'No')
    assert.equal(keptAt(w, host).sessions.on, true, 'opened on her entry')
    assert.ok(t.flowing().includes(M.DOOR_HERS.level('Bayard')), 'how questions are sent asked as she opens it, also before her computer takes this one\'s word')
    const none = fakeTerminal({ columns: 200 }), ui2 = terminalUi(none.input, none.screen, { env: {}, settleMs: 0 })
    changeEntry(host, (e) => { e.allowed = []; e.sessions = { on: false, at: null } })
    const unasked = setupAt(ui2, { cwd: w.inv })(givingAt({ host, person: PERSON, ctx: w.ctx, door: true }))
    await none.answer([setupPicked('each'), [TERMINAL_SAYS.another, enter]])
    assert.equal(await unasked, true)
    assert.equal(none.flowing().includes(M.DOOR_HERS.setup('Bayard')), false, 'no question whose yes would give nothing')
    assert.notEqual(keptAt(w, host).sessions?.on, true)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* A person at the terminal as a script: each choice answered by the next of `picks` (an index, or a function of the
 * question), each line typed by the next of `typed`, the folders kept as they are; what is said kept in `said`. */
function scripted({ picks = [], typed = [] } = {}) {
  const said = []
  const ui = {
    said, keys: true,
    get typedTimes() { return said.typedTimes ?? 0 },
    one: async (q) => { const p = picks.shift(); return p === undefined ? null : typeof p === 'function' ? p(q) : p },
    many: async ({ choices }) => choices.map((c) => c.ticked === true),
    line: async () => { said.typedTimes = (said.typedTimes ?? 0) + 1; return typed.length ? typed.shift() : null },
    note: (t) => said.push(t), done: (t) => said.push(t), print: (t) => said.push(t), heading: (t) => said.push(t),
  }
  return ui
}
const LAST = (q) => q.choices.length - 1
const SETUP_AT = { read: 0, work: 1, full: 2 }

/* A computer at `host` where her commands, her chats and the door are given as `on` says, through the very writers the
 * setup uses, the wall holding as `wall` says and her computer offering the door as `offer` says: → what the setup gives
 * with, and how each is read back. */
function computerAt(w, { on = false, wall = true, offer = { agent: 'Bayard', reads: true }, tasks = { agent: 'Bayard', here: true } } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:1'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON; if (offer) e.sessionsOffer = offer; if (tasks) e.tasksOffer = tasks })
  const giving = () => givingAt({ host, person: PERSON, ctx: w.ctx, door: !!offer, token: () => 'this-run', chats: chatsOnFile({ host, person: PERSON }),
    run: runGiving({ host, person: PERSON, name: NAME, wall: { holds: wall }, token: () => 'this-run', did: () => {} }),
    tasks: tasksGiving({ host, person: PERSON, name: NAME, token: () => 'this-run', did: () => {} }) })
  const g = giving()
  g.give(FOLDER)
  if (on) {
    g.chats.open()
    runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'this-run', did: () => {} }).switchOn()
    assert.ok(runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'this-run', did: () => {} }).setLevel('always'))
    if (offer) { assert.ok(g.door.open()); assert.ok(g.door.standing({ level: 'always', reach: 'any' })) }
    if (tasks) { assert.ok(g.tasks.switchOn()); assert.ok(g.tasks.setLevel('always')) }
  }
  const now = () => ({ run: runAt(host, PERSON), chats: chatsAt(host, PERSON).on, door: sessionsAt(host, PERSON).on, word: sessionsWordAt(host, PERSON),
    tasks: tasksAt(host, PERSON).on, tasksWord: tasksWordAt(host, PERSON).level, folders: keptAt(w, host).allowed.map((a) => a.folder) })
  return { host, giving, now }
}

test('a ready setup never gives more than its settings chosen one by one: Read only leaves commands, saved chats, the door and tasks off, and Work with me lowers what was higher to the start and leaves tasks off', async () => {
  for (const on of [true, false]) {
    const w = world()
    try {
      const c = computerAt(w, { on })
      const read = scripted({ picks: [LAST, SETUP_AT.read] })
      assert.equal(await setupAt(read, { cwd: w.inv, system: 'darwin' })(c.giving()), true)
      const r = c.now()
      assert.deepEqual([r.run.on, r.chats, r.door, r.tasks, r.folders], [false, false, false, false, [FOLDER]], `Read only, from everything ${on ? 'on' : 'off'}`)
    } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
  }
  const w = world()
  try {
    const c = computerAt(w, { on: true })
    const work = scripted({ picks: [LAST, SETUP_AT.work] })
    assert.equal(await setupAt(work, { cwd: w.inv, system: 'darwin' })(c.giving()), true)
    const r = c.now()
    assert.deepEqual([r.run.on, r.run.level, r.run.always], [true, 'ask', false], 'commands lowered to the start, no longer always')
    assert.deepEqual([r.door, r.word.level, r.word.reach], [true, 'ask', 'marked'], 'questions ask her each time, to the sessions she marked')
    assert.equal(r.chats, true)
    assert.equal(r.tasks, false, 'tasks switched off')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world()
  try {
    const c = computerAt(w2)
    const work = scripted({ picks: [LAST, SETUP_AT.work], typed: [NAME] })
    assert.equal(await setupAt(work, { cwd: w2.inv, system: 'darwin' })(c.giving()), true)
    const r = c.now()
    assert.deepEqual([r.run.on, r.run.level, r.run.always], [true, 'ask', false], 'commands switched on at the start, once she typed the name')
    assert.deepEqual([r.door, r.word.level, r.word.reach], [true, 'ask', 'marked'])
    assert.equal(r.tasks, false, 'tasks never switched on')
  } finally { fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test('Full access is reached only with this computer\'s name typed: another word or Ctrl-C at the name changes nothing, and the name typed once gives commands run as her with no wall, any session without asking and tasks started without asking always', async () => {
  for (const typed of [['MacBook'], []]) {
    const w = world()
    try {
      const c = computerAt(w), before = c.now()
      const full = scripted({ picks: [LAST, SETUP_AT.full], typed })
      assert.equal(await setupAt(full, { cwd: w.inv, system: 'darwin', name: NAME })(c.giving()), null)
      assert.deepEqual(c.now(), before, typed.length ? 'another word' : 'Ctrl-C at the name')
    } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
  }
  const w = world()
  try {
    const c = computerAt(w)
    const full = scripted({ picks: [LAST, SETUP_AT.full], typed: [NAME.toUpperCase()] })
    assert.equal(await setupAt(full, { cwd: w.inv, system: 'darwin', name: NAME })(c.giving()), true)
    const r = c.now()
    assert.deepEqual([r.run.on, r.run.level, r.run.always, r.run.until], [true, 'unwalled', false, null])
    assert.deepEqual([r.door, r.word.level, r.word.reach, r.chats], [true, 'always', 'any', true])
    assert.deepEqual([r.tasks, r.tasksWord], [true, 'always'])
    assert.equal(full.typedTimes, 1, 'the name asked once for the whole setup')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('where a setting is not offered here a ready setup leaves it off, says why in one line, and gives the rest, and a word her computer does not take yet is kept and said to start once it has joined', async () => {
  const w = world()
  try {
    const c = computerAt(w, { wall: false, offer: { agent: 'Bayard', reads: false }, tasks: { agent: 'Bayard', here: false } })
    const full = scripted({ picks: [LAST, SETUP_AT.full], typed: [NAME] })
    assert.equal(await setupAt(full, { cwd: w.inv, system: 'darwin', name: NAME })({ ...c.giving(), chats: null }), true)
    const r = c.now()
    assert.deepEqual([r.run.on, r.run.level], [true, 'unwalled'], 'no wall here: commands run as her, which needs none')
    assert.deepEqual([r.door, r.word.level, r.word.reach, r.tasks, r.tasksWord], [true, 'always', 'any', true, 'always'], 'kept, for when her computer takes this one\'s word')
    for (const line of [TERMINAL_SAYS.leftChats]) assert.ok(full.said.includes(line), line)
    for (const row of ['Sessions', 'Tasks']) assert.ok(full.said.some((l) => l.includes(row) && l.endsWith(TERMINAL_SAYS.notYet)), `${row} says it starts once her computer has joined`)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world()
  try {
    const c = computerAt(w2, { offer: null })
    const work = scripted({ picks: [LAST, SETUP_AT.work], typed: [NAME] })
    assert.equal(await setupAt(work, { cwd: w2.inv, system: 'darwin' })(c.giving()), true)
    assert.equal(c.now().door, false)
    assert.ok(work.said.includes(TERMINAL_SAYS.leftDoor), 'not offered by her computer: said, nothing opened')
    assert.equal(c.now().run.on, true, 'the rest given')
  } finally { fs.rmSync(w2.top, { recursive: true, force: true }) }
})

const PRESSED = { agent: 'Bayard', name: 'halden', project: 'code/halden-site', question: 'What did we decide about the launch?\n\nAnd who signs the contract?' }

test('her press at the terminal shows the agent, the session and its project, the whole question marked apart from the program\'s words, then what sending means, with Don\'t send first', async () => {
  for (const [keys, answer] of [[[enter], 'no'], [[down, enter], 'send']]) {
    const t = fakeTerminal()
    const asker = terminalAsker(terminalUi(t.input, t.screen, { env: {}, settleMs: 0 }))
    assert.equal(typeof asker.session, 'function', 'the terminal asks her press on a question to a session')
    const pick = asker.session(PRESSED)
    await t.shows('Enter to answer')
    const flowing = t.flowing().replace(/│ /g, ''), rows = t.visible()
    const order = [M.DOOR_HERS.press('Bayard', 'halden', 'code/halden-site'), 'What did we decide about the launch?', 'And who signs the contract?', M.DOOR_HERS.mode].map((x) => flowing.indexOf(x))
    assert.ok(order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1])), `${order} ${flowing}`)
    for (const r of rows.filter((x) => x.includes('decide') || x.includes('signs'))) assert.match(r, /^\s*│/, `a row of the agent's words is marked apart: ${r}`)
    assert.ok(rows.includes('❯ Don\'t send'), rows.join(' | '))
    assert.ok(rows.some((r) => r.trim() === 'Send'))
    t.press(...keys)
    assert.equal(await pick, answer)
  }
})

test('a question that cannot be drawn whole within the terminal\'s height, or a line of it that is not one plain line, is not asked at the terminal', async () => {
  for (const question of [Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n'), 'what  did we decide?']) {
    const t = fakeTerminal({ rows: 24 })
    const asker = terminalAsker(terminalUi(t.input, t.screen, { env: {}, settleMs: 0 }))
    assert.equal(typeof asker.session, 'function', 'the terminal asks her press on a question to a session')
    assert.equal(await asker.session({ ...PRESSED, question }, AbortSignal.timeout(500)), null, question.slice(0, 20))
    assert.equal(t.written, '', 'nothing was drawn')
  }
})
