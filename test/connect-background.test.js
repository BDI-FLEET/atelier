// atelier connect without a window: a request asked in the system's own dialog goes up as her press, one dialog at a
// time and the next after it, each closed when her page answers first; the run the system starts writes only to its own
// log, waits for a run in a window to end, and ends for good; who holds the line is read from the run itself; and with no
// terminal a run while the background holds the line starts nothing. No dialog is shown and no system tool is run: the
// dialog's child is a stand-in, and staying connected is never switched here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { folderDigest, MACHINE_SYSTEMS } from '../machine.js'
import { LINE_SAYS, holdLine } from '../connect-line.js'
import { dialogAsker } from '../connect-dialog.js'
import { backgroundLog } from '../connect-stay.js'
import { changeEntry, openDoor, answers } from '../connect-state.js'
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
/* A run's door as the test makes one: a local socket that answers `token` and ends, the record kept for it in the file. */
async function doorOf(token) {
  const door = path.join(os.tmpdir(), `atelier-test-${token}.sock`)
  const server = net.createServer((c) => { c.on('error', () => {}); c.end(token) })
  await new Promise((ok) => server.listen(door, ok))
  return { token, door, close: () => new Promise((ok) => server.close(() => ok())) }
}

test('atelier connect with no terminal while the background holds the line says so and starts nothing', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  const door = await doorOf('ba5e'.repeat(6))
  heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', background: true, token: door.token, door: door.door })
  try {
    const r = await atelier(['connect', '--host', host.url], envOf(w))
    assert.equal(r.code, 0, r.err)
    assert.ok(r.out.includes(LINE_SAYS.backgroundRuns))
    assert.equal(host.opened(), 0)
  } finally { await door.close(); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect signed in as another person than the background\'s line gives nothing to it, says so in one calm sentence and how to mend it, and starts nothing', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  const door = await doorOf('beef'.repeat(6))
  changeEntry(host.url, (e) => { e.machine = MACHINE; e.person = 'person:0000000000000000'; e.running = { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', background: true, token: door.token, door: door.door } })
  try {
    const r = await atelier(['connect', '--host', host.url], envOf(w))
    assert.equal(r.code, 0, r.err)
    assert.match(r.out, /another person/)
    assert.match(r.out, /atelier connect off/, 'how she mends it')
    assert.equal(r.out.includes(LINE_SAYS.backgroundRuns), false)
    assert.equal(host.opened(), 0)
    assert.equal(keptAt(w, host.url).person, 'person:0000000000000000', 'nothing of the entry changed')
  } finally { await door.close(); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the run the system starts writes only to its own log, says a missing sign-in there, waits for a run in a window to end, then holds the line until it is ended', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  const log = backgroundLog(path.join(w.config, 'atelier'), host.url), logged = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '')
  const door = await doorOf('c0de'.repeat(6))
  try {
    const out = await atelier(['connect', 'background', '--host', host.url], envOf(w), `${FOLDER}\n`)
    assert.deepEqual([out.code, out.out, out.err], [0, '', ''], 'nothing on its own output, which the system does not bound')
    assert.match(logged(), /not signed in at /)
    signedIn(w, host.url)
    heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', token: door.token, door: door.door })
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
  } finally { await door.close(); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a background waiting for a run in a window is ended with it by off, so off leaves nothing to take the line', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  const log = backgroundLog(path.join(w.config, 'atelier'), host.url), logged = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '')
  signedIn(w, host.url)
  const door = await doorOf('dead'.repeat(6))
  heldBy(w, host.url, { pid: process.pid, since: new Date().toISOString(), connected: true, agent: 'Bayard', token: door.token, door: door.door })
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
  } finally { await door.close(); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

const statusOf = async (w, url) => (await atelier(['connect', 'status', '--host', url], envOf(w))).out

test('who holds the line is read from the run itself: a live pid with no answering run holds nothing, and a run that answers holds it whatever time it says it started', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), url = 'http://127.0.0.1:1'
  process.env.XDG_CONFIG_HOME = w.config
  const door = await doorOf('5e7a'.repeat(6))
  try {
    heldBy(w, url, { pid: process.pid, since: new Date().toISOString(), connected: true, joined: true, agent: 'Bayard' })
    assert.match(await statusOf(w, url), /Not connected/, 'a pid now another program\'s, as after a hard kill, holds nothing')
    heldBy(w, url, { pid: 1, since: '1970-01-01T00:00:00.000Z', connected: true, joined: true, agent: 'Bayard', token: door.token, door: door.door })
    assert.match(await statusOf(w, url), /Connected to Bayard/, 'a run that answers holds the line, though its time reads as before this computer started')
    heldBy(w, url, { pid: process.pid, since: new Date().toISOString(), connected: true, joined: true, agent: 'Bayard', token: 'f00d'.repeat(6), door: door.door })
    assert.match(await statusOf(w, url), /Not connected/, 'a door that answers another run\'s token')
  } finally { await door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a run\'s door is a socket in a folder of its own only its user may enter, its token in no name, also where the temporary folder is one anyone may write, and the folder goes with the run', { skip: process.platform === 'win32' }, async () => {
  const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'sh-')), was = process.env.TMPDIR
  fs.chmodSync(shared, 0o777)
  process.env.TMPDIR = shared
  try {
    const door = await openDoor(), folder = path.dirname(door.door), st = fs.lstatSync(folder)
    try {
      assert.ok(st.isDirectory() && !st.isSymbolicLink(), folder)
      assert.deepEqual([st.mode & 0o777, st.uid], [0o700, process.getuid()], `a folder of its own, for its user alone: ${folder}`)
      assert.equal(door.door.includes(door.token), false, 'the token is in no name')
      assert.equal(await answers(door), true, 'and the door answers its token')
    } finally { door.close() }
    assert.equal(fs.existsSync(folder), false, 'gone with the run')
  } finally {
    if (was === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = was
    fs.rmSync(shared, { recursive: true, force: true })
  }
})

test('two starts at once cannot both take the line: one holds it and the other ends at once saying it runs already here', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = await machineHost({ key: OURS_PEM })
  changeEntry(host.url, (e) => { e.machine = MACHINE })
  const ac = new AbortController(), ended = []
  const start = () => holdLine({ host: host.url, session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 } }).then((r) => { ended.push(r); return r })
  const both = [start(), start()]
  try {
    await new Promise((r) => setTimeout(r, 500))
    assert.equal(ended.length, 1, 'one start ended')
    assert.equal(ended[0].held, true, `it ended because the other holds the line: ${JSON.stringify(ended[0])}`)
    assert.equal(host.opened(), 1, 'one line opened')
  } finally { ac.abort(); await Promise.all(both); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a run that lost the line ends without touching what the run holding it now has: its record, her chats it opened and its folders allowed once stay', async () => {
  const w = world()
  const l = await line(w, { key: OURS_PEM })
  const at = new Date().toISOString()
  const winner = { token: 'f00d'.repeat(6), door: path.join(w.top, 'no-door.sock'), pid: 1, since: at, connected: true, agent: 'Bayard' }
  const once = { folder: FOLDER, kind: 'once', at, ask: idOf('9'), until: Date.now() + 3_600_000 }
  try {
    changeEntry(l.host.url, (e) => { e.running = winner; e.chats = { on: true, at }; e.allowed = [once] })
    await l.stop()
    const kept = keptAt(w, l.host.url)
    assert.deepEqual(kept.running, winner, 'the record of the run holding the line')
    assert.deepEqual(kept.chats, { on: true, at }, 'her chats it opened')
    assert.deepEqual(kept.allowed, [once], 'its folder allowed once')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an error nothing caught in the background is written to its log before it ends', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  fs.mkdirSync(path.join(w.config, 'atelier', 'machine.json'))
  const log = backgroundLog(path.join(w.config, 'atelier'), host.url)
  try {
    const done = await atelier(['connect', 'background', '--host', host.url], envOf(w))
    assert.notEqual(done.code, 0)
    const logged = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : ''
    assert.match(logged, /error/, `its log says it ended on an error: ${logged}`)
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a second Ctrl-C while the run ends never skips its end: the line is left as no run holding it', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world(), host = await machineHost({ key: OURS_PEM })
  process.env.XDG_CONFIG_HOME = w.config
  signedIn(w, host.url)
  const run = spawn(process.execPath, [CLI, 'connect', '--host', host.url], { env: envOf(w), stdio: ['ignore', 'pipe', 'pipe'] })
  const exit = new Promise((r) => run.on('exit', (code, signal) => r({ code, signal })))
  let out = ''
  run.stdout.on('data', (d) => { out += d })
  const lock = path.join(w.config, 'atelier', 'machine.json.lock')
  try {
    await host.open()
    await within(new Promise((ok) => { const look = () => (out.includes(LINE_SAYS.waiting) ? ok() : setTimeout(look, 5)); look() }), 'the line said open')
    fs.mkdirSync(lock)
    run.kill('SIGINT')
    await new Promise((r) => setTimeout(r, 300))
    run.kill('SIGINT')
    await new Promise((r) => setTimeout(r, 200))
    fs.rmSync(lock, { recursive: true, force: true })
    assert.deepEqual(await within(exit, 'the run\'s end'), { code: 0, signal: null })
    assert.equal(keptAt(w, host.url).running, undefined, 'its end ran: no run is kept as holding the line')
  } finally { if (run.exitCode === null && run.signalCode === null) run.kill(); fs.rmSync(lock, { recursive: true, force: true }); await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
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
