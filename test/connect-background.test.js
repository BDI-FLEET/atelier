// atelier connect without a window: a request asked in the system's own dialog goes up as her press, one dialog at a
// time and the next after it, each closed when her page answers first; the run the system starts writes only to its own
// log, waits for a run in a window to end, and ends for good; a run kept from before a restart blocks nothing; and with no
// terminal a run while the background holds the line starts nothing. No dialog is shown and no system tool is run: the
// dialog's child is a stand-in, and staying connected is never switched here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { folderDigest, MACHINE_SYSTEMS } from '../machine.js'
import { LINE_SAYS } from '../connect-line.js'
import { dialogAsker } from '../connect-dialog.js'
import { backgroundLog } from '../connect-stay.js'
import { holding, bootedAt, changeEntry } from '../connect-state.js'
import { machineHost, orderOf, SESSION, within } from './connect-host.js'
import { CLI, PERSON, MACHINE, FOLDER, OURS, OURS_PEM, world, line, asked, keptAt } from './connect-world.js'

const idOf = (c) => `fa-${c.repeat(32)}`

/* A dialog's child as spawn makes it: `answer(out)` prints and ends it, `kill()` ends it as killed. */
function child() {
  const c = Object.assign(new EventEmitter(), { stdout: new PassThrough(), killed: [] })
  c.answer = (out) => { c.stdout.end(out); setImmediate(() => c.emit('close', 0, null)) }
  c.kill = (signal = 'SIGTERM') => { c.killed.push(signal); setImmediate(() => c.emit('close', null, signal)); return true }
  return c
}
/* A spawn that keeps each dialog it would have shown, its child answered by `then` unless it leaves it open. */
function dialogs(then = () => {}) {
  const shown = []
  const spawned = (cmd, args) => { const c = child(); shown.push({ cmd, args, child: c }); setImmediate(() => then(c)); return c }
  shown.until = (n) => within(new Promise((ok) => { const look = () => (shown.length >= n ? ok(shown[n - 1]) : setTimeout(look, 5)); look() }), `dialog ${n}`)
  return { spawned, shown }
}
const inBackground = (w, d) => line(w, { key: OURS_PEM, held: { asker: dialogAsker({ system: 'darwin', env: {}, spawn: d.spawned }), background: true } })
const pressedHere = (l) => { l.host.onOp = async ({ op }) => { const up = await l.host.send({ word: orderOf({ args: op, person: PERSON, privateKey: OURS }) }); return up.ok ? { code: 0 } : { code: 1, line: up.refused } } }

test('in the background a request is asked in the system\'s dialog and her press there goes up as her press of that kind', async () => {
  const w = world(), d = dialogs((c) => c.answer('always'))
  const l = await inBackground(w, d)
  pressedHere(l)
  try {
    await asked(l.host, FOLDER, idOf('a'))
    assert.deepEqual((await l.host.nextOp(0)).op, { verb: 'machine-allow', machine: MACHINE, ask: idOf('a'), kind: 'always', folderDigest: folderDigest(FOLDER) })
    await within(l.host.reportWhere((r) => r.allowed.some((a) => a.folder === FOLDER && a.kind === 'always')), 'the report of her press')
    assert.ok(d.shown[0].args.some((a) => a.startsWith(`Bayard asks to read the folder ${FOLDER}`)), 'the dialog names who asks and the folder')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a second request while a dialog shows is asked after it, and her press on the Profile page closes the dialog that shows', async () => {
  const w = world(), d = dialogs()
  fs.mkdirSync(path.join(w.home, 'Documents', 'reports'))
  const l = await inBackground(w, d)
  pressedHere(l)
  try {
    await asked(l.host, FOLDER, idOf('1'))
    await asked(l.host, 'Documents/reports', idOf('2'))
    const first = await d.shown.until(1)
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(d.shown.length, 1, 'one dialog at a time')
    await l.host.send({ word: orderOf({ args: { verb: 'machine-allow', machine: MACHINE, ask: idOf('1'), kind: 'once', folderDigest: folderDigest(FOLDER) }, person: PERSON, privateKey: OURS }) })
    assert.deepEqual(first.child.killed, ['SIGTERM'], 'the dialog of a request answered on her page is closed')
    assert.ok(l.said.includes(LINE_SAYS.answeredThere('Bayard', FOLDER)))
    const second = await d.shown.until(2)
    assert.ok(second.args.some((a) => a.startsWith('Bayard asks to read the folder Documents/reports')))
    second.child.answer('no')
    assert.deepEqual((await l.host.nextOp(0)).op, { verb: 'machine-forget', machine: MACHINE, folderDigest: folderDigest('Documents/reports'), ask: idOf('2') })
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a dialog closed with no answer presses nothing and says her Profile page still holds the request', async () => {
  const w = world(), d = dialogs((c) => c.answer(''))
  const l = await inBackground(w, d)
  try {
    await asked(l.host, FOLDER, idOf('3'))
    await d.shown.until(1)
    for (let i = 0; !l.said.includes(LINE_SAYS.asked('Bayard', FOLDER)) && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(l.said.includes(LINE_SAYS.asked('Bayard', FOLDER)))
    assert.deepEqual(l.host.ops, [])
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a run kept from before this computer last started does not hold the line, so it never blocks a start', () => {
  const since = (ms) => new Date(ms).toISOString()
  assert.equal(holding({ pid: process.pid, since: since(Date.now()) }), true)
  assert.equal(holding({ pid: process.pid, since: since(bootedAt() - 1000) }), false, 'its pid may be another program\'s since the restart')
  assert.equal(bootedAt(10_000_000, 60), 10_000_000 - 60_000)
  assert.equal(holding(null), false)
})

/* atelier as the system or a pipe runs it: no terminal, its input `input`. */
function atelier(args, env, input = '') {
  const run = spawn(process.execPath, [CLI, ...args], { env, stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = ''
  run.stdout.on('data', (d) => { out += d })
  run.stderr.on('data', (d) => { err += d })
  run.stdin.end(input)
  const ended = within(new Promise((r) => run.on('exit', (code) => r({ code, out, err }))), `atelier ${args.join(' ')}`)
  ended.catch(() => run.kill())
  return Object.assign(ended, { run })
}
function signedIn(w, url) {
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'credentials'), JSON.stringify({ [url]: { session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } } }), { mode: 0o600 })
}
const envOf = (w) => ({ ...process.env, XDG_CONFIG_HOME: w.config, ATELIER_HOST: '', CLAUDE_CONFIG_DIR: w.root, PATH: w.bin })
const heldBy = (w, url, running) => changeEntry(url, (e) => { e.machine = MACHINE; e.person = PERSON; e.running = running })

test('atelier connect with no terminal while the background holds the line says so and starts nothing', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', background: true })
  try {
    const r = await atelier(['connect', '--host', host.url], envOf(w))
    assert.equal(r.code, 0, r.err)
    assert.ok(r.out.includes(LINE_SAYS.backgroundRuns))
    assert.equal(host.opened(), 0)
    heldBy(w, host.url, { pid: process.pid, since: new Date(bootedAt() - 1000).toISOString(), connected: true, agent: 'Bayard' })
    assert.match((await atelier(['connect', 'status', '--host', host.url], envOf(w))).out, /Not connected/, 'a run kept from before a restart holds nothing')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect signed in as another person than the background\'s line gives nothing to it, says so in one calm sentence and how to mend it, and starts nothing', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  changeEntry(host.url, (e) => { e.machine = MACHINE; e.person = 'person:0000000000000000'; e.running = { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', background: true } })
  try {
    const r = await atelier(['connect', '--host', host.url], envOf(w))
    assert.equal(r.code, 0, r.err)
    assert.match(r.out, /another person/)
    assert.match(r.out, /atelier connect off/, 'how she mends it')
    assert.equal(r.out.includes(LINE_SAYS.backgroundRuns), false)
    assert.equal(host.opened(), 0)
    assert.equal(keptAt(w, host.url).person, 'person:0000000000000000', 'nothing of the entry changed')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the run the system starts writes only to its own log, says a missing sign-in there, waits for a run in a window to end, then holds the line until it is ended', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  const log = backgroundLog(path.join(w.config, 'atelier'), host.url), logged = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '')
  try {
    const out = await atelier(['connect', 'background', '--host', host.url], envOf(w), `${FOLDER}\n`)
    assert.deepEqual([out.code, out.out, out.err], [0, '', ''], 'nothing on its own output, which the system does not bound')
    assert.match(logged(), /not signed in at /)
    signedIn(w, host.url)
    heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard' })
    const bg = atelier(['connect', 'background', '--host', host.url], envOf(w))
    for (let i = 0; !logged().includes(LINE_SAYS.backgroundWaits) && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(logged().includes(LINE_SAYS.backgroundWaits))
    assert.equal(host.opened(), 0, 'the run in a window keeps the line')
    changeEntry(host.url, (e) => { delete e.running })
    await host.open()
    const off = await atelier(['connect', 'off', '--host', host.url], envOf(w))
    assert.equal(off.code, 0, off.err)
    const done = await bg
    assert.deepEqual([done.code, done.out], [0, ''])
    assert.ok(logged().trim().endsWith(LINE_SAYS.disconnected))
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a background waiting for a run in a window is ended with it by off, so off leaves nothing to take the line', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  const log = backgroundLog(path.join(w.config, 'atelier'), host.url), logged = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '')
  signedIn(w, host.url)
  heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard' })
  try {
    const bg = atelier(['connect', 'background', '--host', host.url], envOf(w))
    for (let i = 0; !logged().includes(LINE_SAYS.backgroundWaits) && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.equal(keptAt(w, host.url).waiting.pid, bg.run.pid, 'it says where it waits, so the run in the window knows the line goes on')
    changeEntry(host.url, (e) => { e.offAt = new Date().toISOString() })
    const done = await bg
    assert.equal(done.code, 0)
    assert.ok(logged().trim().endsWith(LINE_SAYS.disconnected))
    assert.equal(keptAt(w, host.url).waiting, undefined)
    assert.equal(host.opened(), 0, 'it never took the line')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect stay takes on, off or status, and stay on asks nothing of the system before she is signed in', async () => {
  const w = world(), url = 'https://portal.example.com'
  const wrong = await atelier(['connect', 'stay', 'maybe', '--host', url], envOf(w))
  assert.equal(wrong.code, 2)
  assert.match(wrong.err, /stay takes on, off or status/)
  const out = await atelier(['connect', 'stay', 'on', '--host', url], envOf(w))
  assert.equal(out.code, 3)
  assert.match(out.err, /not signed in at https:\/\/portal\.example\.com/)
  fs.rmSync(w.top, { recursive: true, force: true })
})
