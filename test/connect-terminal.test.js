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
import { LINE_SAYS, givingAt } from '../connect-line.js'
import { STAY_SAYS } from '../connect-stay.js'
import { setupAt, terminalAsker, TERMINAL_SAYS, GIVEN_ROWS, USUAL_PLACES } from '../connect-terminal.js'
import { dialogWords, dialogAsker } from '../connect-dialog.js'
import { opDone } from '../ops.js'
import { terminalUi } from '../terminal-select.js'
import { machineHost, orderOf, SESSION, within } from './connect-host.js'
import { atelierSpawn, homeEnv, PERSON, MACHINE, FOLDER, OURS, OURS_PEM, world, line, asked, keptAt, touchedBy, OPENS } from './connect-world.js'
import { fakeTerminal, KEYS } from './terminal-screen.js'
import * as M from '../machine.js'
import { changeEntry } from '../connect-state.js'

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
    const chats = { on: () => false, open: () => opDone(host.url, SESSION, { verb: 'machine-chats', machine: MACHINE, on: true }, { machine: NAME }) }
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host: host.url, person: PERSON, ctx: w.ctx }), chats })
    await t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, down, enter]])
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
    [TERMINAL_SAYS.another, space, down, down, space, enter],
    [TERMINAL_SAYS.typed, 'Documents/invoices/sub', enter],
    ['✔ Documents/invoices/sub', enter],
    [TERMINAL_SAYS.chats, enter],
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
    for (const words of [TERMINAL_SAYS.heading, TERMINAL_SAYS.gives, '✔ Documents · always allowed', '✔ Documents/invoices/sub · always allowed']) assert.ok(screen.includes(words), words)
    assert.ok(screen.indexOf(TERMINAL_SAYS.gives) < screen.indexOf('Connected to Bayard'), 'what is given is said before the line is connected')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* Which of `words` the screen shows first, failing within WAIT_MS. */
const firstShown = (t, words) => within(new Promise((ok) => {
  const look = () => { const seen = t.flowing(), hit = words.find((w) => seen.includes(w.replace(/\s+/g, ' '))); if (hit) ok(hit); else setTimeout(look, 5) }
  look()
}), `the screen showing one of ${JSON.stringify(words)}`)

/* Her chats question answered with Enter where it is still asked, until the setup's closing summary shows. */
const toTheSummary = async (t) => { if ((await firstShown(t, [TERMINAL_SAYS.chats, TERMINAL_SAYS.gives])) === TERMINAL_SAYS.chats) { t.press(enter); await t.shows(TERMINAL_SAYS.gives) } }

test('Enter on Another folder… opens the line to type one with no tick needed, and the folders ticked above it are given too', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = (async () => {
    await t.shows(TERMINAL_SAYS.another)
    t.press(space, down, down, enter)
    const next = await firstShown(t, [TERMINAL_SAYS.typed, TERMINAL_SAYS.chats])
    if (next === TERMINAL_SAYS.typed) { t.press('Documents/invoices/sub', enter); await t.shows('✔ Documents/invoices/sub'); t.press(enter) }
    await toTheSummary(t)
    return next
  })()
  const l = await run
  try {
    assert.equal(await answering, TERMINAL_SAYS.typed, 'Enter on it opens the line to type a folder')
    const r = await within(l.host.reportWhere((x) => x.allowed.length === 2), 'the report of both folders')
    assert.deepEqual(allowedOf(r), [['Documents', 'always'], ['Documents/invoices/sub', 'always']], 'the folder ticked above it is kept')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the keys under the folder list say what Enter does on Another folder…', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = (async () => { await t.shows(TERMINAL_SAYS.another); const seen = t.flowing(); t.press(enter); await toTheSummary(t); return seen })()
  const l = await run
  try {
    assert.match(await answering, /Enter when done · Enter on Another folder… [^·]*type/)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a first run with nothing ticked says none, asks no yes or no about her chats but says they can be given once a folder is, and its summary says no folder is given and her agent may still ask', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = (async () => { await t.shows(TERMINAL_SAYS.another); t.press(enter); await toTheSummary(t) })()
  const l = await run
  try {
    await answering
    const screen = t.text(), closing = screen.slice(screen.lastIndexOf(TERMINAL_SAYS.gives))
    assert.ok(screen.includes(`✔ ${TERMINAL_SAYS.folders} · none`), screen)
    assert.equal(screen.includes(TERMINAL_SAYS.chats), false, 'no question whose yes would give nothing')
    assert.match(screen, /Your Claude chats can be given once a folder is/)
    assert.match(closing, /No folder is given/)
    assert.match(closing, /may still ask/)
    assert.doesNotMatch(screen, /atelier connect (stay|off|forget|again|chats)|--/, 'no sub-verb or flag is named')
    assert.deepEqual(l.host.lastReport().allowed, [])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('with her chats open and no folder given, the setup says them open as they are and asks nothing about them', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  process.env.XDG_CONFIG_HOME = w.config
  try {
    const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const chats = { on: () => true, open: () => ({ code: 0 }) }
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host: 'http://127.0.0.1:1', person: PERSON, ctx: w.ctx }), chats })
    await t.answer([[TERMINAL_SAYS.keep, down, enter], [TERMINAL_SAYS.another, enter]])
    await toTheSummary(t)
    assert.equal(await gave, true)
    const screen = t.text()
    assert.equal(screen.includes(TERMINAL_SAYS.chats), false, 'no question for her chats')
    const asked = screen.slice(screen.indexOf(`${TERMINAL_SAYS.folders} · none`), screen.lastIndexOf(TERMINAL_SAYS.gives))
    assert.ok(asked.includes(TERMINAL_SAYS.chatsOpen()), asked)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a later run\'s summary says her chats, not given in the first run, are closed until she opens them', async () => {
  const w = world()
  const first = fakeTerminal(), one = atTerminal(w, first)
  const firstAnswers = first.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, enter]])
  const l = await one.run
  await firstAnswers
  await l.stop()
  const t = fakeTerminal(), two = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.keep, enter]])
  const again = await two.run
  try {
    await answering
    assert.match(t.flowing(), /Your Claude chats: closed until you open them\./)
  } finally { await again.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder typed that no press allows, that is not there, or that names no folder is refused with its reason, and nothing is given', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = (async () => {
    await t.answer([[TERMINAL_SAYS.another, down, down, space, enter]])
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
    assert.ok(t.text().includes(TERMINAL_SAYS.givesNothing))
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
    [TERMINAL_SAYS.another, down, down, space, enter],
    [TERMINAL_SAYS.typed, path.join(w.home, 'Documents', 'invoices'), enter],
    ['✔ Documents/invoices', enter],
    [TERMINAL_SAYS.chats, enter],
  ])
  const l = await run
  try {
    await answering
    assert.deepEqual(allowedOf(await l.host.reportWhere((x) => x.allowed.length === 1)), [[FOLDER, 'always']])
    assert.ok((await l.host.send({ look: FOLDER })).entries)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('Enter alone at once gives nothing and connects as before, with her Claude chats closed', async () => {
  const w = world(), t = fakeTerminal()
  const { run } = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.another, enter]])
  const l = await run
  try {
    await answering
    assert.deepEqual(l.joined.hello.on, [])
    const r = l.host.lastReport()
    assert.deepEqual([r.allowed, r.chats.on], [[], false])
    assert.deepEqual(l.said.slice(-1), ['Connected to Bayard. Nothing is allowed yet.'])
    assert.ok(t.text().includes(TERMINAL_SAYS.givesNothing))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her Claude chats opened as connect starts are said open in the hello and the report, which her computer and her page go by', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chatsWhat, down, enter]])
  const l = await run
  try {
    await answering
    assert.deepEqual(l.joined.hello.on, ['chats'])
    assert.equal((await l.host.reportWhere((r) => r.chats?.on === true)).chats.on, true)
    assert.ok(Array.isArray((await l.host.send({ chats: {} })).sessions), 'her chats are listed')
    const screen = t.text()
    for (const words of [`${TERMINAL_SAYS.chats} · Yes, until you close them`, '✔ Your Claude chats: open, since ']) assert.ok(screen.includes(words), words)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her chats given at the setup stay open as given across a new run until she closes them, the setup saying so, and a later run says since when and how to close them', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  const { run } = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chatsWhat, down, enter]])
  const l = await run
  try {
    await answering
    const screen = t.flowing()
    assert.match(screen, /Yes, until you close them/)
    assert.match(screen, /Your Claude chats: open, since [^.]+\. atelier connect chats off closes them\./)
    assert.doesNotMatch(screen, /stops being connected|until atelier connect ends|until this computer is disconnected/)
  } finally { await l.stop() }
  const later = fakeTerminal({ columns: 200 }), again = atTerminal(w, later)
  const keeping = later.answer([[TERMINAL_SAYS.keep, enter]])
  const l2 = await again.run
  try {
    await keeping
    assert.equal(l2.host.lastReport().chats.on, true, 'still open in the new run')
    assert.deepEqual(l2.joined.hello.on, ['chats'])
    assert.match(later.flowing(), /Your Claude chats: open, since [^.]+\. atelier connect chats off closes them\./)
  } finally { await l2.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('at a terminal eighty columns wide the question for her chats is read whole: her chat files stay on this computer, and only what the list shows and the answers reach her agent', async () => {
  const w = world(), t = fakeTerminal({ columns: 80 })
  const { run } = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chatsWhat, enter]])
  const l = await run
  try {
    await answering
    assert.ok(TERMINAL_SAYS.chatsWhat.length > 80, 'a sentence the drawing breaks into rows, read whole all the same')
    assert.match(TERMINAL_SAYS.chatsWhat, /chat files stay on this computer/)
    assert.match(TERMINAL_SAYS.chatsWhat, /titles/)
    assert.match(TERMINAL_SAYS.chatsWhat, /answers reach your agent/)
    assert.doesNotMatch(TERMINAL_SAYS.chatsWhat, /Your chats stay on this computer/, 'their titles and the answers do leave it')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her chats offered while the background holds the line are said to stay open until she closes them, in the same words as in a window', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 })
  process.env.XDG_CONFIG_HOME = w.config
  try {
    const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const opened = []
    const chats = { on: () => opened.length > 0, open: () => { opened.push(true); return { code: 0 } } }
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host: 'http://127.0.0.1:1', person: PERSON, ctx: w.ctx }), chats })
    await t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, down, enter]])
    assert.equal(await gave, true)
    const screen = t.text()
    assert.ok(screen.includes('Yes, until you close them'), screen)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a second run shows what is given in a few lines and one question, and Enter alone keeps it without asking anything more', async () => {
  const w = world()
  const first = fakeTerminal(), one = atTerminal(w, first)
  const firstAnswers = first.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, enter]])
  const l = await one.run
  await firstAnswers
  await l.stop()
  const t = fakeTerminal(), two = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.keep, enter]])
  const again = await two.run
  try {
    await answering
    const screen = t.text()
    assert.ok(screen.includes('Documents/invoices · always allowed'))
    assert.equal(screen.includes(TERMINAL_SAYS.folders), false, 'no list to tick')
    assert.equal(screen.includes(TERMINAL_SAYS.chats), false, 'no question for her chats')
    assert.deepEqual(allowedOf(again.host.lastReport()), [[FOLDER, 'always']])
  } finally { await again.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('unticking a folder given before takes it back as the portal\'s Remove does, with its lately line', async () => {
  const w = world()
  const first = fakeTerminal(), one = atTerminal(w, first)
  const firstAnswers = first.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, enter]])
  const l = await one.run
  await firstAnswers
  await l.stop()
  const t = fakeTerminal(), two = atTerminal(w, t)
  const answering = t.answer([[TERMINAL_SAYS.keep, down, enter], ['◉ Documents/invoices', space, enter]])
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
    await t.answer([[TERMINAL_SAYS.another, space, enter], [TERMINAL_SAYS.chats, ctrlC]])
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

test('the last question offers to keep this computer connected, No first, macOS\'s question about node said beforehand, and Yes sets it up and says the window can be closed', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = stayAt(false)
  const { run } = atTerminal(w, t, { stay: { stay, system: 'darwin' } })
  const answering = (async () => {
    await t.answer([[TERMINAL_SAYS.another, enter]])
    await t.shows(TERMINAL_SAYS.stayMac)
    assert.ok(t.text().includes(`${TERMINAL_SAYS.stay}\n  ${TERMINAL_SAYS.stayMac}\n❯ No\n  Yes, keep it connected`), t.text())
    t.press(down, enter)
  })()
  const l = await run
  try {
    await answering
    assert.deepEqual(stay.sets, [true])
    const screen = t.text()
    for (const words of [TERMINAL_SAYS.stayYes, `✔ ${TERMINAL_SAYS.stays}`]) assert.ok(screen.includes(words), words)
    assert.doesNotMatch(screen, /atelier connect (stay|off|forget|again|chats)|--/, 'no sub-verb or flag is named')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('on macOS the stay question says in one sentence that macOS may ask whether "node" may access a folder in Documents, Desktop or Downloads when one is first read, and that node is atelier\'s own program', async () => {
  const w = world(), t = fakeTerminal({ columns: 80 }), stay = stayAt(false)
  const { run } = atTerminal(w, t, { stay: { stay, system: 'darwin' } })
  const answering = (async () => { await t.answer([[TERMINAL_SAYS.another, enter]]); await t.shows(TERMINAL_SAYS.stay); const seen = t.flowing(); t.press(enter); return seen })()
  const l = await run
  try {
    const seen = await answering, line = TERMINAL_SAYS.stayMac
    assert.ok(seen.includes(line), seen)
    for (const words of [/"node"/, /atelier's own program/, /Documents, Desktop or Downloads/, /first time/]) assert.match(line, words)
    assert.doesNotMatch(line.slice(0, -1), /[.;!?] /, 'one sentence')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('where this computer stays connected already the short summary says so, and changing what is given offers to stop it, keeping it first', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = stayAt(true)
  const { run } = atTerminal(w, t, { stay: { stay, system: 'win32' } })
  const answering = (async () => {
    await t.shows(TERMINAL_SAYS.keep)
    assert.ok(t.text().includes(`  ${TERMINAL_SAYS.stays}`))
    t.press(down, enter)
    await t.answer([[TERMINAL_SAYS.another, enter]])
    await t.shows(TERMINAL_SAYS.stay)
    assert.ok(t.text().includes('❯ Yes, keep it connected\n  No, only while atelier connect runs in a window'))
    assert.equal(t.text().includes(TERMINAL_SAYS.stayMac), false, 'macOS\'s question is said on macOS alone')
    t.press(down, enter)
  })()
  const l = await run
  try {
    await answering
    assert.deepEqual(stay.sets, [false])
    assert.ok(t.text().includes(STAY_SAYS.off))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('where what is set up to stay connected would not start, the summary says to set it up again, and keeping it on sets it up again', async () => {
  const w = world(), t = fakeTerminal({ columns: 200 }), stay = Object.assign(stayAt(true), { well: false })
  const { run } = atTerminal(w, t, { stay: { stay, system: 'win32' } })
  const answering = t.answer([[TERMINAL_SAYS.stayMend, down, enter], [TERMINAL_SAYS.another, enter], [TERMINAL_SAYS.stay, enter]])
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
    await t.answer([[TERMINAL_SAYS.another, down, space, enter]])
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

test('the setup asks the door\'s question after her chats, No first, only where her computer offered the door, and Yes opens it on her own entry', async () => {
  assert.ok(M.DOOR_HERS, 'the contract\'s words for the door')
  const w = world(), t = fakeTerminal({ columns: 200 }), host = 'http://127.0.0.1:1'
  process.env.XDG_CONFIG_HOME = w.config
  try {
    doorOffered(host)
    const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const chats = { on: () => false, open: () => ({ code: 0 }) }
    const gave = setupAt(ui, { cwd: w.inv })({ ...givingAt({ host, person: PERSON, ctx: w.ctx, door: true }), chats })
    await t.answer([[TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.chats, enter], [M.DOOR_HERS.setupMeans, down, enter]])
    await t.shows(TERMINAL_SAYS.gives)
    assert.equal(await gave, true)
    const screen = t.flowing()
    assert.ok(screen.indexOf(TERMINAL_SAYS.chats) < screen.indexOf(M.DOOR_HERS.setup('Bayard')), 'after her chats')
    assert.ok(screen.includes(`${M.DOOR_HERS.setup('Bayard')} · ${M.DOOR_HERS.setupAnswers[1]}`), screen)
    assert.equal(M.DOOR_HERS.setupAnswers[0], 'No')
    assert.equal(keptAt(w, host).sessions.on, true, 'opened on her entry')
    assert.ok(screen.slice(screen.lastIndexOf(TERMINAL_SAYS.gives)).includes(TERMINAL_SAYS.doorOpen('Bayard')), 'and said in the closing summary')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the door\'s row is one calm line with no folder given, and with no offer from her computer it is neither asked nor said', async () => {
  assert.ok(M.DOOR_HERS, 'the contract\'s words for the door')
  const w = world(), host = 'http://127.0.0.1:1'
  process.env.XDG_CONFIG_HOME = w.config
  try {
    doorOffered(host)
    const t = fakeTerminal({ columns: 200 }), ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0 })
    const gave = setupAt(ui, { cwd: w.inv })(givingAt({ host, person: PERSON, ctx: w.ctx, door: true }))
    await t.answer([[TERMINAL_SAYS.another, enter]])
    await t.shows(TERMINAL_SAYS.gives)
    assert.equal(await gave, true)
    assert.equal(t.flowing().includes(M.DOOR_HERS.setup('Bayard')), false, 'no question whose yes would give nothing')
    assert.ok(t.flowing().includes(TERMINAL_SAYS.doorOnceAFolder), t.flowing())
    assert.notEqual(keptAt(w, host).sessions?.on, true)
    doorOffered(host, null)
    const u = fakeTerminal({ columns: 200 }), ui2 = terminalUi(u.input, u.screen, { env: {}, settleMs: 0 })
    const again = setupAt(ui2, { cwd: w.inv })(givingAt({ host, person: PERSON, ctx: w.ctx, door: true }))
    await u.answer([[TERMINAL_SAYS.another, down, space, enter]])
    await u.shows(TERMINAL_SAYS.gives)
    assert.equal(await again, true)
    assert.equal(u.flowing().includes(M.DOOR_HERS.setup('Bayard')), false, 'not offered, not asked')
    assert.equal(u.flowing().includes('Claude Code sessions'), false, 'and not said')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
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
    const order = [M.DOOR_HERS.press('Bayard', 'halden', 'code/halden-site'), 'What did we decide about the launch?', 'And who signs the contract?', M.DOOR_HERS.pressMeans].map((x) => flowing.indexOf(x))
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
