// A look, a copy and a folder ask on a Mac whose whole computer is given (connect-line.js, connect-folders.js): any folder
// reached, nothing asked of her, the program's own places still closed and every bound still held; on any other Mac
// every folder rule as before. Whether the whole is given is read from this computer's own sealed record alone, on a
// sealed joining whose computer said it knows the word. The door, ssh and the kernel's key are stand-ins
// (machine-door.js), and every folder is a fixture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { FOLDER_SAYS } from '../connect-folders.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { WHOLE_SAYS, WORD_SAYS } from '../machine.js'
import { runSwitchedOn, changeAs, changeEntry } from '../connect-state.js'
import { runGiving } from '../connect-run.js'
import { world, PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { within, orderOf, untilSeen } from './connect-host.js'
import { afterTest } from './at-end.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { fakeSpawn } from './fake-spawn.js'
import { SCRIPT_TOOLS } from './on-windows.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const FA = (n) => `fa-${String(n).padStart(2, '0').repeat(16)}`
/* Her computer on the joining knows Run as me and her whole computer given, and takes this machine's own word. */
const KNOWS_WHOLE = { run: { unwalled: true, whole: true } }

/* Her level set at a terminal here: `whole` as the Atelier app's Connect sets it, or Run as me alone. */
const levelAt = (level) => (url) => {
  changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))
  assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => 'an-earlier-run', did: () => {} }).setLevel(level))
}
const whole = levelAt('whole'), asMe = levelAt('unwalled')

/* The world's home with more beside it: a folder never given, a hidden one, the program's own places, a folder holding
 * both another's and the program's own, and a folder of more names than a look reads. */
function wider() {
  const w = world()
  const put = (rel, text = 'x') => { const p = path.join(w.home, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text) }
  put('Downloads/report.pdf', 'report')
  put('.notes/todo.txt', 'todo')
  put('.atelier/session', 'its own')
  put('.config/atelier/credentials', 'its sign-in')
  put('.config/other/settings.txt', 'other')
  put('Downloads/.hidden.txt', 'hidden')
  for (let i = 0; i < 6; i++) put(`Many/f${i}.txt`, String(i))
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'credentials'), 'the config folder sign-in')
  return w
}

/* One run of the sealed line with commands held: `before(url)` sets her level on the kept file before it starts. */
async function sealed(w, { before = () => {}, asker, settings = {} } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [{ folder: 'Documents/invoices', kind: 'always', at: new Date(AT).toISOString() }] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  before(door.url)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const fake = fakeSpawn(), said = [], ac = new AbortController(), clock = { at: AT + 30_000 }
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: (t) => said.push(t), signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, ...settings },
    ...(asker ? { asker } : {}), run: { spawn: fake.spawn, killGroup: fake.killGroup, env: { PATH: '/usr/bin:/bin', HOME: w.home }, shell: () => '/bin/zsh' } })
  await door.open()
  const j = door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() }))
  const end = await j.dialled()
  end.hostKey(hostKey)
  let n = 1
  const ask = (frame) => { end.send({ n: ++n, ...frame }); return end.next() }
  return { door, end, said, ask, stop: async () => { ac.abort(); await within(done, 'the line ended'); await door.close(); fs.rmSync(w.top, { recursive: true, force: true }) } }
}
const joined = (s, more = KNOWS_WHOLE, folderEntries = 1000) => { s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries, here: true, ...more } }); return s.end.next() }
const names = (up) => (up.entries ?? []).map((e) => e.name)
/* A whole copy of `folder`: its list, then each file's first piece, then its end. → { files: { path: text }, refused? }. */
async function copied(s, folder) {
  const list = await s.ask({ copy: folder, list: true })
  if (list.refused) return { refused: list.refused }
  const files = {}
  for (const f of list.files) {
    const piece = await s.ask({ copy: folder, get: f.path, at: 0 })
    files[f.path] = piece.refused ? { refused: piece.refused } : Buffer.from(piece.data, 'base64').toString()
  }
  await s.ask({ copy: folder, end: true })
  return { files }
}

test('where her whole computer is given a look and a copy reach a folder never given, a hidden name and a place never allowed, and the program\'s own places stay closed', { skip: SCRIPT_TOOLS }, async () => {
  const w = wider(), s = await sealed(w, { before: whole })
  try {
    assert.deepEqual((await joined(s)).hello.can, ['run', 'run-unwalled', 'run-whole'])
    assert.deepEqual(names(await s.ask({ look: 'Downloads' })).sort(), ['.hidden.txt', 'report.pdf'], 'a folder never given, a hidden name listed')
    assert.deepEqual(names(await s.ask({ look: '.notes' })), ['todo.txt'], 'a hidden folder')
    assert.deepEqual(names(await s.ask({ look: 'Library/Mail' })), ['m.eml'], 'apps\' data')
    assert.ok(names(await s.ask({ look: '~' })).includes('Documents'), 'the home folder itself')
    assert.deepEqual(names(await s.ask({ look: w.outside })), ['x.txt'], 'a folder outside the home folder, by its whole path')
    assert.deepEqual(names(await s.ask({ look: 'Documents/invoices' })).sort(), ['.git', '.secret', 'a.pdf', 'b.pdf', 'sub'], 'a link and a password store left out, a hidden name listed')
    const config = await s.ask({ look: '.config' })
    assert.deepEqual(names(config), ['other'], 'the program\'s own folder never listed')
    assert.deepEqual((await copied(s, '.config')).files, { 'other/settings.txt': 'other' }, 'a copy leaves the program\'s own places out')
    assert.deepEqual((await copied(s, 'Downloads')).files, { '.hidden.txt': 'hidden', 'report.pdf': 'report' })
    assert.deepEqual((await copied(s, '.notes/todo.txt')).files, { 'todo.txt': 'todo' }, 'one hidden file')
  } finally { await s.stop() }
})

test('where her whole computer is given a look and a copy refuse the program\'s own places in the contract\'s sentence, inside them, in other letters and by the config folder\'s whole path', { skip: SCRIPT_TOOLS }, async () => {
  const w = wider(), s = await sealed(w, { before: whole })
  try {
    await joined(s)
    for (const own of ['.atelier', '.atelier/session', '.config/atelier', '.CONFIG/Atelier/credentials', path.join(w.config, 'atelier'), path.join(w.config, 'atelier', 'credentials')]) {
      assert.equal((await s.ask({ look: own })).refused, WHOLE_SAYS.own(own), `a look of ${own}`)
      assert.equal((await s.ask({ copy: own, list: true })).refused, WHOLE_SAYS.own(own), `a copy of ${own}`)
    }
  } finally { await s.stop() }
})

test('where her whole computer is given a look still never follows a link and still holds its bounds on names read and files copied', { skip: SCRIPT_TOOLS }, async () => {
  const w = wider(), s = await sealed(w, { before: whole, settings: { copyFiles: 4 } })
  try {
    await joined(s, KNOWS_WHOLE, 3)
    assert.deepEqual(await s.ask({ look: 'Documents/invoices/link-out' }), { n: 2, refused: FOLDER_SAYS.link('Documents/invoices/link-out') })
    assert.deepEqual(await s.ask({ look: 'Documents/mail' }), { n: 3, refused: FOLDER_SAYS.link('Documents/mail') })
    assert.deepEqual(await s.ask({ look: 'Documents/up/Documents' }), { n: 4, refused: FOLDER_SAYS.link('Documents/up/Documents') }, 'a link that loops')
    const many = await s.ask({ look: 'Many' })
    assert.deepEqual([many.entries.length, many.more], [3, true], 'no more names read than the bound')
    assert.deepEqual(await s.ask({ copy: 'Many', list: true }), { n: 6, refused: FOLDER_SAYS.tooMany('Many', 4) })
    const other = path.join(w.top, 'OUTSIDE')
    assert.deepEqual(await s.ask({ look: other }), { n: 7, refused: FOLDER_SAYS.otherSpelling(other, w.outside) }, 'another spelling of a folder outside the home folder, said as the disk writes it')
  } finally { await s.stop() }
})

test('where her whole computer is given a folder ask is refused at once in the contract\'s sentence, and no question, dialog or card is shown', { skip: SCRIPT_TOOLS }, async () => {
  const w = wider()
  let questions = 0
  const s = await sealed(w, { before: whole, asker: { folder: async () => { questions++; return 'always' } } })
  try {
    await joined(s)
    assert.deepEqual(await s.ask({ ask: { id: FA(1), folder: 'Downloads', why: 'to find your report' } }), { n: 2, refused: WHOLE_SAYS.ask(NAME) })
    assert.deepEqual(await s.ask({ ask: { id: FA(2), folder: '.ssh', why: 'to read your keys' } }), { n: 3, refused: WHOLE_SAYS.ask(NAME) })
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(questions, 0, 'nothing asked where she is')
    assert.ok(!s.said.some((t) => /asks to read/.test(t)), 'no notice of a request')
    assert.ok(s.door.reports.length > 0 && s.door.reports.every((r) => r.asks.length === 0), 'no card on her page')
  } finally { await s.stop() }
})

test('a Mac whose whole computer is not given keeps every folder rule: a look outside the folders given is refused, and a folder ask is still asked of her', { skip: SCRIPT_TOOLS }, async () => {
  const w = wider()
  let asked = null
  const s = await sealed(w, { before: asMe, asker: { folder: async (a) => { asked = a; return null } } })
  try {
    assert.deepEqual((await joined(s)).hello.can, ['run', 'run-unwalled'])
    assert.deepEqual(await s.ask({ look: 'Downloads' }), { n: 2, refused: FOLDER_SAYS.notAllowed('Downloads') })
    assert.equal((await s.ask({ look: '.notes' })).refused, FOLDER_SAYS.notAllowed('.notes'))
    assert.deepEqual(names(await s.ask({ look: 'Documents/invoices' })).sort(), ['a.pdf', 'b.pdf', 'sub'], 'no hidden name listed in a folder given')
    assert.deepEqual(await s.ask({ ask: { id: FA(1), folder: 'Downloads', why: 'to find your report' } }), { n: 5, ok: true })
    await untilSeen(() => asked, 'the question asked')
    assert.equal(asked.folder, 'Downloads')
  } finally { await s.stop() }
})

test('the walls of a look are lifted only by this Mac\'s own sealed record of her whole computer, never by a frame, a hand edit of its file or a computer that does not know the word', { skip: SCRIPT_TOOLS }, async () => {
  const cases = [
    ['Run as me, and a frame that says whole', asMe, KNOWS_WHOLE],
    ['her whole computer given, and a computer that does not know the word', whole, { run: { unwalled: true } }],
    ['her whole computer given, and a computer that does not take this Mac\'s word', whole, { here: false, run: { unwalled: true, whole: true } }],
    ['a hand edit of the kept file to whole', (url) => { asMe(url); changeEntry(url, (e) => { e.run.whole = true }) }, KNOWS_WHOLE],
  ]
  for (const [what, before, more] of cases) {
    const w = wider(), s = await sealed(w, { before })
    try {
      assert.ok(!(await joined(s, more)).hello.can?.includes('run-whole'), `${what}: no run-whole said`)
      assert.equal((await s.ask({ look: 'Downloads' })).refused, FOLDER_SAYS.notAllowed('Downloads'), `${what}: a look outside the folders given refused`)
      assert.equal((await s.ask({ ask: { id: FA(1), folder: 'Downloads', why: 'to find your report' } })).ok, true, `${what}: a folder ask taken as before`)
    } finally { await s.stop() }
  }
  const w = wider(), s = await sealed(w, { before: asMe })
  try {
    await joined(s)
    for (const args of [{ level: 'whole' }, { level: 'unwalled', whole: true }]) {
      const press = orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, ...args }, person: PERSON, privateKey: OURS, at: new Date(AT + 30_000).toISOString() })
      assert.equal((await s.ask({ runWord: press })).refused, WORD_SAYS.notARun, `her page's press ${JSON.stringify(args)} refused`)
    }
    assert.equal((await s.ask({ look: 'Downloads' })).refused, FOLDER_SAYS.notAllowed('Downloads'), 'her page\'s press lifted nothing')
  } finally { await s.stop() }
})
