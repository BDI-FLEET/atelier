// Words from a program on this computer to her agent, up the sealed line (connect-says.js, connect-line.js): atelier ask
// and atelier tell work only while a run holds the sealed line for the person this computer is signed in as, with her
// agent given this computer at Run as me; the words go up only to a computer that said its bounds, and the hello says
// `says` only then; the answer alone is printed; each call is one line of the log, never the words. The door, ssh and the
// kernel's key are stand-ins (machine-door.js); the verbs run as a person's program runs them, as atelier itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { changeAs, changeEntry, logPath, openDoor, runSwitchedOn } from '../connect-state.js'
import { runGiving } from '../connect-run.js'
import { SAYS_HERE, SAYS_AWAY, SAYS_CAN, MACHINE_SAID_ID, SAYS_REF, SAYS_KINDS, saidWords } from '../connect-says.js'
import { MACHINE_CANS } from '../machine.js'
import { writeCredentials } from '../session.js'
import { homeEnv, world, atelierRun, PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'
import { afterTest } from './at-end.js'
import { SCRIPT_TOOLS } from './on-windows.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook', OTHER = 'person:0b0b0b0b'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const BOUNDS = { wordsChars: 2000, answerChars: 8000, answerWaitMs: 60_000 }
const QUESTION = 'SENTINEL-question-of-a-program-3c9a: is the invoice run done?'
const KNOWS_UNWALLED = { run: { unwalled: true } }
const logLines = () => fs.existsSync(logPath()) ? fs.readFileSync(logPath(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []

/* Her level set to Run as me, with no wall, as her typing this computer's name for it at a terminal does it. */
const asMe = (url) => {
  changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))
  assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => 'an-earlier-run', did: () => {} }).setLevel('unwalled'))
}
/* Her commands switched on and left at the start, where nothing runs. */
const onOnly = (url) => changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))

/* One run of the sealed line, `before(url)` done on the kept file before it starts: the door, the machine's own key and
 * sign-in, the fake ssh, holdLine with her environment for commands. */
async function sealed(w, { before = () => {} } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  before(door.url)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const ac = new AbortController(), clock = { at: AT + 30_000 }
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, says: { lookMs: 20 } },
    run: { env: { PATH: '/usr/bin:/bin', HOME: w.home }, shell: () => '/bin/zsh' } })
  await door.open()
  const j = door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() }))
  const end = await j.dialled()
  end.hostKey(hostKey)
  return { end, url: door.url, stop: async () => { ac.abort(); await within(done, 'the line ended'); await door.close() } }
}
const joined = (s, more = {}) => { s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); return s.end.next() }
/* The verb as a program on this computer runs it. */
const verb = (w, url, kind, words) => atelierRun([kind, words, '--host', url], { PATH: process.env.PATH, ...homeEnv(w) })

test("a question asked by a program goes up the sealed line as words of this computer, its answer alone is printed, a result handed waits for nothing but being told, and the log keeps no words", { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w, { before: asMe })
  try {
    const hello = (await joined(s, { ...KNOWS_UNWALLED, says: BOUNDS })).hello
    assert.ok(hello.can.includes(SAYS_CAN), 'the hello says it to a computer that said its bounds, at Run as me')
    const asking = verb(w, s.url, 'ask', QUESTION)
    const up = await s.end.next()
    assert.equal(up.n, undefined, 'sent unasked')
    assert.deepEqual([up.says.kind, up.says.words, SAYS_REF.test(up.says.ref)], ['ask', QUESTION, true])
    s.end.send({ n: 2, heard: { ref: up.says.ref, said: 'yes,\u0007 it ran at nine' } })
    assert.deepEqual(await s.end.next(), { n: 2, ok: true })
    const asked = await asking
    assert.deepEqual([asked.code, asked.out, asked.err], [0, 'yes,  it ran at nine\n', ''], 'the answer alone on stdout, what a screen hides made a space')
    const telling = verb(w, s.url, 'tell', 'the invoice run is done')
    const told = await s.end.next()
    assert.equal(told.says.kind, 'tell')
    s.end.send({ n: 3, heard: { ref: told.says.ref, told: true } })
    await s.end.next()
    assert.deepEqual(await telling.then((r) => [r.code, r.out, r.err]), [0, '', ''])
    const lines = logLines()
    assert.deepEqual(lines.filter((l) => l.did.startsWith('agent-')).map((l) => [l.did, l.chars]), [['agent-asked', QUESTION.length], ['agent-told', 'the invoice run is done'.length]])
    assert.ok(!fs.readFileSync(logPath(), 'utf8').includes('SENTINEL'), 'never the words')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her agent not at hand is said on stderr in one sentence at once, and a second question while one waits is refused here before anything goes up', { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w, { before: asMe })
  try {
    await joined(s, { ...KNOWS_UNWALLED, says: BOUNDS })
    const first = verb(w, s.url, 'ask', 'is it done?')
    const up = await s.end.next()
    const second = await verb(w, s.url, 'ask', 'and now?')
    assert.deepEqual([second.code, second.out, second.err.trim()], [1, '', `atelier ask: ${SAYS_AWAY.busy}`])
    s.end.send({ n: 2, heard: { ref: up.says.ref, away: SAYS_AWAY.notAtHand('Bayard') } })
    await s.end.next()
    const r = await first
    assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ask: ${SAYS_AWAY.notAtHand('Bayard')}`])
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('to an older computer that said no bounds, or below Run as me, the hello says nothing of it, nothing goes up, and the program is told its agent is not given this computer', { skip: SCRIPT_TOOLS }, async () => {
  for (const [before, more] of [[asMe, KNOWS_UNWALLED], [onOnly, { ...KNOWS_UNWALLED, says: BOUNDS }]]) {
    const w = world(), s = await sealed(w, { before })
    try {
      const hello = (await joined(s, more)).hello
      assert.ok(!(hello.can ?? []).includes(SAYS_CAN), JSON.stringify(hello))
      const r = await verb(w, s.url, 'ask', QUESTION)
      assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ask: ${SAYS_HERE.notGiven}`])
      s.end.send({ n: 2, given: {} })
      assert.deepEqual(Object.keys(await s.end.next()), ['n', 'gives'], 'the next frame up is the answer asked, so nothing went up before it')
    } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

test("the verb refuses in one sentence on stderr, nothing on stdout, where no run holds the line for the person signed in here or her agent is not given this computer", async () => {
  const w = world(), url = 'http://127.0.0.1:9', door = await openDoor()
  process.env.XDG_CONFIG_HOME = w.config
  keepLineSignin(url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const running = { token: door.token, door: door.door, pid: process.pid, since: new Date(AT).toISOString(), connected: true, joined: true, agent: 'Bayard', sealed: true }
  try {
    for (const [what, set, said] of [
      ['nothing kept', () => {}, SAYS_HERE.notHeld],
      ['a run that no longer answers', (e) => { e.person = PERSON; e.running = { ...running, token: 'f'.repeat(24) } }, SAYS_HERE.notHeld],
      ['another person\'s line', (e) => { e.person = OTHER; e.running = running }, SAYS_HERE.notHeld],
      ['the older road', (e) => { e.person = PERSON; e.running = { ...running, sealed: undefined } }, SAYS_HERE.notHeld],
      ['held, commands not given', (e) => { e.person = PERSON; e.running = running }, SAYS_HERE.notGiven]]) {
      changeEntry(url, (e) => { for (const k of Object.keys(e)) delete e[k]; e.machine = MACHINE; set(e) })
      const r = await verb(w, url, 'ask', QUESTION)
      assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ask: ${said}`], what)
    }
    assert.ok(!fs.existsSync(path.join(w.config, 'atelier', 'says')) || fs.readdirSync(path.join(w.config, 'atelier', 'says')).length === 0, 'nothing handed')
    assert.ok(logLines().every((l) => l.did === 'agent-refused' && l.chars === QUESTION.length) && !fs.readFileSync(logPath(), 'utf8').includes('SENTINEL'))
  } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("with no host chosen ask takes the one host whose atelier connect holds this computer's line, names them where several do and says none does, the sign-ins of atelier login playing no part", async () => {
  const w = world(), a = 'http://127.0.0.1:9', b = 'http://127.0.0.1:10', doorA = await openDoor(), doorB = await openDoor()
  process.env.XDG_CONFIG_HOME = w.config
  writeCredentials(Object.fromEntries(['https://one.example', 'https://two.example', 'https://three.example'].map((h) => [h, { session: 'a-session-of-atelier-login' }])))
  for (const url of [a, b]) keepLineSignin(url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const runOf = (door) => ({ token: door.token, door: door.door, pid: process.pid, since: new Date(AT).toISOString(), connected: true, joined: true, agent: 'Bayard', sealed: true })
  const keep = (url, door) => changeEntry(url, (e) => { for (const k of Object.keys(e)) delete e[k]; e.machine = MACHINE; e.person = PERSON; e.sealed = true; if (door) e.running = runOf(door) })
  const ask = (more = [], env = {}) => atelierRun(['ask', QUESTION, ...more], { PATH: process.env.PATH, ...homeEnv(w), ...env })
  try {
    keep(a); keep(b)
    let r = await ask()
    assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ask: ${SAYS_HERE.notHeld}`], 'paired, but none holds the line: the connect sentence, never the pairings nor the sign-ins')
    keep(a, doorA)
    r = await ask()
    assert.deepEqual([r.code, r.err.trim()], [1, `atelier ask: ${SAYS_HERE.notGiven}`], 'the one host whose run holds the line is taken')
    const portal = await atelierRun(['whoami'], { PATH: process.env.PATH, ...homeEnv(w) })
    assert.deepEqual([portal.code, portal.err.trim()], [2, `atelier whoami: this computer is paired with ${a} and ${b}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call`], 'a verb of the portal is not steered by which line is up')
    keep(b, doorB)
    r = await ask()
    assert.deepEqual([r.code, r.out, r.err.trim()], [2, '', `atelier ask: atelier connect holds this computer's line at ${a} and ${b}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call`], 'several: each named, and how to choose')
    for (const [what, more, env] of [['--host', ['--host', a], {}], ['ATELIER_HOST', [], { ATELIER_HOST: a }]]) {
      r = await ask(more, env)
      assert.deepEqual([r.code, r.err.trim()], [1, `atelier ask: ${SAYS_HERE.notGiven}`], `${what} wins`)
    }
  } finally { doorA.close(); doorB.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the folder words are handed through is used only while it is this user's alone: with others' rights on it the verb refuses and the run takes nothing", { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w, { before: asMe })
  try {
    await joined(s, { ...KNOWS_UNWALLED, says: BOUNDS })
    const folder = path.join(w.config, 'atelier', 'says'), planted = path.join(folder, `${'a'.repeat(32)}.ask`)
    fs.mkdirSync(folder, { recursive: true })
    fs.chmodSync(folder, 0o770)
    fs.writeFileSync(planted, JSON.stringify({ kind: 'ask', words: QUESTION }))
    const r = await verb(w, s.url, 'ask', QUESTION)
    assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ask: ${SAYS_HERE.folder(folder)}`])
    assert.ok(fs.existsSync(planted), 'the run took nothing from a folder others may write in, while the verb ran')
    fs.chmodSync(folder, 0o700)
    const up = await s.end.next()
    assert.deepEqual([up.says.ref, up.says.words], ['a'.repeat(32), QUESTION], 'taken once the folder is hers alone again')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("this program's copy holds the contract's word, ids, kinds and sentences", () => {
  assert.ok(MACHINE_CANS.includes(SAYS_CAN))
  assert.deepEqual([MACHINE_SAID_ID.source, SAYS_REF.source, [...SAYS_KINDS]], ['^ms-[0-9a-f]{8}(?:[0-9a-f]{24})?$', '^[0-9a-f]{32}$', ['ask', 'tell']])
  assert.equal(saidWords('x'.repeat(11), 10), null, 'refused whole, never cut')
})
