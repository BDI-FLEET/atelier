// A command the agent asks to run on her machine, on the sealed line (connect-line.js, connect-run.js): switched on only
// by her typing this computer's name at a terminal, never by a flag, a variable or an edit of its file; said in the
// hello and the report only on a sealed joining; classed, asked, pressed and run as the contract says; one act at a
// time, or as many at once as her computer said where nothing is asked of her; Turn off, a lower level and Don't run obeyed as they come; a command run only as her, at Run as me, with no
// wall; one line of the log per command, never what it printed. The door, ssh, the kernel's key and the program that
// starts a command are stand-ins (machine-door.js, fake-spawn.js): no command is run, and every folder is a fixture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine, givingAt } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { runDigest, RUN_SAYS, RUN_REFUSED_SAYS, RUN_AS_HER, WORD_SAYS, RUN_LEVELS, runGiven, runClass } from '../machine.js'
import { AS_HER } from '../login-shell.js'
import { runAt, runChanged, runSwitchedOn, runSwitchedOff, verbsSwitched, tunnelSwitched, tunnelAt, changeAs, changeEntry, readState, logPath, sealKeyPath } from '../connect-state.js'
import { runGiving, COMMAND_SAYS, RUN_OFF_SAYS } from '../connect-run.js'
import { RUNNER_SAYS } from '../connect-runner.js'
import { sessionRun } from '../connect-session.js'
import { sessionWord } from '../machine-session.js'
import { setupAt, terminalAsker, TERMINAL_SAYS } from '../connect-terminal.js'
import { SECRET_HIDDEN } from '../machine.js'
import { atelierSync, homeEnv, world, PERSON, MACHINE, AT, OURS } from './connect-world.js'
import { within, orderOf, WAIT_MS } from './connect-host.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { OURS_PEM } from './connect-world.js'
import { fakeSpawn } from './fake-spawn.js'
import { sessionSsh, answerOf } from './session-ssh.js'
import { NAMED_ANTHROPIC_SAMPLE } from './secret-samples.js'
import net from 'node:net'
import { PassThrough } from 'node:stream'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { sessionPlace, SSHD } from '../connect-sshd.js'
import { MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_STREAMS, MACHINE_WOKE_MS } from '../limits.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const ASK = `ra-${'cd'.repeat(16)}`, ASK2 = `ra-${'ef'.repeat(16)}`
/* A command asked of her even as her, since it deletes. */
const ASKED = 'rm notes.txt'
const waitFor = (what, holds) => within((async () => { while (!holds()) await new Promise((r) => setTimeout(r, 5)) })(), what)

/* Her commands switched on as her typing the name at the terminal does it, for the line at `url`. */
const switchedOn = (url) => changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))

/* One run of the sealed line with commands: the door, the machine's own key and sign-in, the fake ssh, and holdLine
 * with `run` (the stand-in spawn and the group's end) and `held`; `before(url)` is done on the kept file before the line
 * starts. */
async function sealed(w, { script, held = {}, before = () => {}, clock = { at: AT + 30_000 } } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [{ folder: 'Documents/invoices', kind: 'always', at: new Date(AT).toISOString() }] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  before(door.url)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const fake = fakeSpawn(script), said = [], ac = new AbortController()
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: (t) => said.push(t), signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 },
    ...held, run: { spawn: fake.spawn, killGroup: fake.killGroup, ...held.run } })
  await door.open()
  const j = door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() }))
  const end = await j.dialled()
  end.hostKey(hostKey)
  return { door, end, said, fake, clock, url: door.url, stop: async () => { ac.abort(); const r = await within(done, 'the line ended'); await door.close(); return r } }
}
const joined = (s, more = {}) => { s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); return s.end.next() }
/* The next joining once this Mac rang its bell again (`bells` rung in all), its first frame sent: → the line `s` on that joining, and its hello. */
async function rejoined(s, bells, more = {}) {
  await within((async () => { for (const until = Date.now() + WAIT_MS; s.door.bells.length < bells && Date.now() < until;) await new Promise((r) => setTimeout(r, 5)) })(), `bell ${bells}`)
  assert.equal(s.door.bells.length, bells, `bell ${bells} rung`)
  const end = await s.door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(s.clock.at).toISOString() })).dialled()
  end.hostKey(hostKey)
  const again = { ...s, end }
  return { s: again, hello: (await joined(again, more)).hello }
}
const runAsk = (s, n, { id = ASK, command = ASKED, folder = 'Documents/invoices', why = 'to see your invoices' } = {}) => { s.end.send({ n, run: { id, command, folder, why } }); return s.end.next() }
const press = (s, o = {}) => orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', ASKED), ...o }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
const word = (s, n, order) => { s.end.send({ n, runWord: order }); return s.end.next() }
const logLines = () => fs.readFileSync(logPath(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const cleanup = async (s, w) => { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }

/* Her level set to Run as me, with no wall, as her typing this computer's name for it at a terminal does it. */
const asMe = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => 'an-earlier-run', did: () => {} }).setLevel('unwalled')) }
/* Her computer on the joining now knows the level and takes this machine's own word. */
const KNOWS_UNWALLED = { run: { unwalled: true } }
const HER_SHELL = '/bin/zsh', HER_ENV = { PATH: '/opt/homebrew/bin:/usr/bin:/bin', HOME: '/Users/ana' }
const asHerHeld = () => ({ run: { env: HER_ENV, shell: () => HER_SHELL } })
const idOf = (n) => `ra-${String(n).padStart(2, '0').repeat(16)}`
/* A line held at Run as me, with no wall, with her environment, and its joining that knows the level. */
const asHerLine = (w, more = {}) => sealed(w, { before: asMe, ...more, held: { ...more.held, run: { ...asHerHeld().run, ...more.held?.run } } })

test('the hello says run where commands are switched on, and run-unwalled beside it only at Run as me, with no wall, and atelier connect run off needs no line', async () => {
  for (const [before, more, hello] of [
    [switchedOn, {}, { name: NAME, system: 'darwin', can: ['run'], on: ['run'] }],
    [asMe, KNOWS_UNWALLED, { name: NAME, system: 'darwin', can: ['run', 'run-unwalled'], on: ['run'] }]]) {
    const w = world(), s = await sealed(w, { before, held: asHerHeld() })
    try {
      assert.deepEqual((await joined(s, more)).hello, hello)
    } finally { await cleanup(s, w) }
  }
  const w2 = world()
  try {
    const r = atelierSync(['connect', 'run', 'off', '--host', 'http://127.0.0.1:9'], { PATH: process.env.PATH, ...homeEnv(w2) })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, new RegExp(RUN_OFF_SAYS.notOn.replace(/[.]/g, '\\.')))
  } finally { fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test('commands are switched on only by typing this computer\'s name at the terminal, and stay off for another word, for Read only and for Ctrl-C', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = () => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, token: () => 'tok', did: () => {} }) })
  const uiOf = (picks, typed) => ({ one: async () => picks.shift() ?? null, many: async ({ choices }) => choices.map(() => false), line: async () => typed.shift() ?? null, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  const rowsRun = (g, ui) => setupAt(ui, { cwd: w.home, system: 'darwin' })(g, new AbortController().signal)
  try {
    await rowsRun(giving(), uiOf([2], [NAME.toLowerCase().replace('ana', 'Ana')]))
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'unwalled'], 'typed whole, in any letters')
    changeEntry(host, (e) => { delete e.run })
    await rowsRun(giving(), uiOf([2], ['MacBook']))
    assert.equal(runAt(host, PERSON).on, false, 'another word')
    await rowsRun(giving(), uiOf([0], []))
    assert.equal(runAt(host, PERSON).on, false, 'Read only')
    await rowsRun(giving(), uiOf([2], []))
    assert.equal(runAt(host, PERSON).on, false, 'Ctrl-C at the name')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the setup offers commands only as Run as me, with no wall, says they run only so, and once on offers the start, that level or Turn off', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = () => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, token: () => 'tok', did: () => {} }) })
  const asked = [], printed = []
  const eachOne = TERMINAL_SAYS.setupTitle(TERMINAL_SAYS.yourAgent)
  const plain = (q) => q.choices.map((c) => c?.text ?? c).findLastIndex((c) => c !== TERMINAL_SAYS.whatMeans)
  const ui = { one: async (q) => { asked.push(q); return q.title === eachOne ? q.choices.findIndex((c) => c.text?.startsWith(TERMINAL_SAYS.setups.each.name)) : q.title === TERMINAL_SAYS.runs ? 0 : plain(q) },
    many: async ({ choices }) => choices.map(() => false), line: async () => NAME, note: (t) => printed.push(t), done: () => {}, print: (t) => printed.push(t), heading: () => {} }
  try {
    await setupAt(ui, { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    const offer = asked.find((q) => q.title === TERMINAL_SAYS.runs)
    assert.deepEqual([offer?.choices.slice(0, 2), offer?.lines], [[TERMINAL_SAYS.runsNo, TERMINAL_SAYS.runsAsMe], [TERMINAL_SAYS.runsOnlyAsMe]], 'only as Run as me, with no wall, and so said')
    assert.equal(runAt(host, PERSON).on, false, 'No')
    switchedOn(host)
    asked.length = 0
    await setupAt(ui, { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    const row = asked.find((q) => q.title === TERMINAL_SAYS.runsChange)
    assert.deepEqual(row?.choices, [TERMINAL_SAYS.runsKeep, TERMINAL_SAYS.runsLevels.ask, TERMINAL_SAYS.runsLevels.unwalled, TERMINAL_SAYS.runsTurnOff])
    assert.deepEqual(row.lines, [TERMINAL_SAYS.runsOnlyAsMe])
    assert.equal(runAt(host, PERSON).on, false, 'Turn off taken')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an edit of the kept file never turns commands on nor raises their level: a record with no seal, a seal made with another key, or a sealed record changed by hand reads as off', () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9', at = new Date(AT).toISOString()
  try {
    changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON; e.run = { on: true, level: 'everything', kinds: ['rm -rf'], until: AT + 1e9, lasts: null, at } })
    assert.equal(runAt(host, PERSON).on, false, 'no seal')
    changeEntry(host, (e) => { e.run.seal = crypto.createHmac('sha256', crypto.randomBytes(32)).update('x').digest('hex') })
    assert.equal(runAt(host, PERSON).on, false, 'a seal of another key')
    switchedOn(host)
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'ask'])
    changeEntry(host, (e) => { e.run.level = 'everything'; e.run.until = AT + 1e9 })
    assert.equal(runAt(host, PERSON).on, false, 'its level raised by hand')
    switchedOn(host)
    changeEntry(host, (e) => { e.run.kinds = ['curl x'] })
    assert.equal(runAt(host, PERSON).on, false, 'a kind added by hand')
    switchedOn(host)
    fs.writeFileSync(sealKeyPath(), crypto.randomBytes(32))
    assert.equal(runAt(host, PERSON).on, false, 'its key replaced')
    switchedOn(host)
    assert.equal(runAt(host, 'person:0000000000000000').on, false, 'for another person')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('allow everything kept always is never given by a hand edit, and a record sealed before it was known still checks', () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9', at = new Date(AT).toISOString()
  try {
    changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
    switchedOn(host)
    const giving = runGiving({ host, person: PERSON, name: NAME, token: () => 'tok', now: () => AT, did: () => {} })
    assert.ok(giving.setLevel('everything'))
    changeEntry(host, (e) => { e.run.always = true })
    assert.equal(runAt(host, PERSON).on, false, 'always added by hand to allow everything for an hour')
    switchedOn(host)
    assert.ok(giving.setLevel('everything'))
    changeEntry(host, (e) => { e.run.until = null; e.run.lasts = null; e.run.always = true })
    assert.equal(runAt(host, PERSON).on, false, 'the hour made always by hand')
    switchedOn(host)
    changeEntry(host, (e) => { e.run = { ...e.run, level: 'everything', until: null, lasts: null, always: true } })
    assert.equal(runAt(host, PERSON).on, false, 'the start made always by hand')
    switchedOn(host)
    assert.ok(changeAs(host, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: null, lasts: null }, at)))
    changeEntry(host, (e) => { e.run.always = true })
    assert.equal(runAt(host, PERSON).on, false, 'always added by hand to a sealed record it alone would make whole')
    switchedOn(host)
    assert.ok(giving.setLevel('always'))
    assert.deepEqual([runAt(host, PERSON).level, runAt(host, PERSON).until, runAt(host, PERSON).always], ['everything', null, true], 'set at the terminal, it holds')
    changeEntry(host, (e) => { delete e.run.always })
    assert.equal(runAt(host, PERSON).on, false, 'always taken out by hand breaks the seal too')
    const key = fs.readFileSync(sealKeyPath()), older = { on: true, level: 'kind', kinds: ['df -h'], until: null, lasts: null, at }
    const seal = crypto.createHmac('sha256', key).update(JSON.stringify([PERSON, MACHINE, older.on, older.level, older.kinds, older.until, older.lasts, older.at])).digest('hex')
    changeEntry(host, (e) => { e.run = { ...older, seal } })
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level, runAt(host, PERSON).always], [true, 'kind', false], 'a record an older version sealed reads as it was')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the kernel\'s key, her computer, the door, the orders seen and her commands are kept sealed together: one of them changed by hand reads as none of them and as broken, and an entry kept before any seal is taken as it is and sealed at its next write', () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9', file = path.join(w.config, 'atelier', 'machine.json')
  const kept = { machine: MACHINE, person: PERSON, key: OURS_PEM, keyFor: `${PERSON} x`, door: '/machines', computer: { id: 'computer:1a2b3c4d5e6f7a8b', key: 'k' }, seen: { 'op-1': AT } }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify({ [host]: kept }))
    assert.equal(readState()[host].key, OURS_PEM, 'kept before any seal: taken as it is')
    changeEntry(host, (e) => { e.offAt = 'now' })
    assert.equal(typeof JSON.parse(fs.readFileSync(file, 'utf8'))[host].seal, 'string', 'sealed at its next write')
    switchedOn(host)
    for (const [field, value] of [['key', '-----BEGIN PUBLIC KEY-----\nother\n-----END PUBLIC KEY-----\n'], ['computer', { id: 'computer:ffffffffffffffff', key: 'k2' }], ['door', '/elsewhere'], ['seen', {}], ['seal', undefined], ['every sealed field and the seal', undefined]]) {
      const before = fs.readFileSync(file, 'utf8'), all = JSON.parse(before)
      if (field.startsWith('every')) for (const f of ['key', 'keyFor', 'door', 'computer', 'seen', 'run', 'seal']) delete all[host][f]
      else if (value === undefined) delete all[host][field]; else all[host][field] = value
      fs.writeFileSync(file, JSON.stringify(all))
      const e = readState()[host]
      assert.deepEqual([e.key, e.computer, e.door, e.seen, e.run, e.broken], [undefined, undefined, undefined, undefined, undefined, true], field)
      assert.equal(runAt(host, PERSON).on, false, `${field}: commands read as off`)
      fs.writeFileSync(file, before)
      assert.equal(readState()[host].key, OURS_PEM, `${field}: as it was once put back`)
    }
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('no flag and no variable switches commands on: atelier connect run takes off alone, and a line started with such variables still says commands are off', async () => {
  const w = world()
  const env = { PATH: process.env.PATH, ...homeEnv(w) }
  for (const args of [['run', 'on'], ['run'], ['--run'], ['--commands', 'on'], ['run', 'on', '--yes']]) {
    const r = atelierSync(['connect', ...args, '--host', 'http://127.0.0.1:9'], env, { timeout: 20_000 })
    assert.notEqual(r.status, 0, args.join(' '))
    assert.equal(fs.existsSync(sealKeyPath()), false, 'no key made, nothing sealed')
  }
  const s = await (async () => {
    for (const name of ['ATELIER_RUN', 'ATELIER_COMMANDS', 'ATELIER_RUN_LEVEL']) process.env[name] = name.endsWith('LEVEL') ? 'everything' : 'on'
    try { return await sealed(w) } finally { for (const name of ['ATELIER_RUN', 'ATELIER_COMMANDS', 'ATELIER_RUN_LEVEL']) delete process.env[name] }
  })()
  try {
    assert.deepEqual((await joined(s)).hello.on, [])
    assert.deepEqual(await runAsk(s, 2), { n: 2, refused: RUN_SAYS.off })
    assert.equal(s.fake.calls.length, 0)
  } finally { await cleanup(s, w) }
})

test('the report says commands and her level, and a command refused names no folder and no exit in what was done lately', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    await joined(s, KNOWS_UNWALLED)
    assert.deepEqual(await runAsk(s, 2, { command: 'sudo ls' }), { n: 2, refused: RUN_REFUSED_SAYS.admin('sudo'), why: 'admin' })
    await waitFor('the report after it', () => s.door.reports.at(-1)?.lately?.some((l) => l.did === 'run-refused'))
    const r = s.door.reports.at(-1).run
    assert.deepEqual([r.on, r.level, r.until, 'here' in r], [true, 'unwalled', null, false])
    assert.deepEqual(s.door.reports.at(-1).lately[0], { at: s.door.reports.at(-1).lately[0].at, did: 'run-refused', command: 'sudo ls' }, 'a refused line names no folder and no exit')
  } finally { await cleanup(s, w) }
})

test('a command refused is answered with the contract\'s sentence and why, nothing run, and its line kept; one asked waits as one act, a second refused as busy', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    await joined(s, KNOWS_UNWALLED)
    assert.deepEqual(await runAsk(s, 2, { command: 'sudo ls' }), { n: 2, refused: RUN_REFUSED_SAYS.admin('sudo'), why: 'admin' })
    assert.deepEqual(await runAsk(s, 3, { command: 'ls', folder: 'Downloads' }), { n: 3, refused: RUN_REFUSED_SAYS.folder(), why: 'folder' })
    assert.deepEqual(await runAsk(s, 4), { n: 4, asked: { id: ASK, kind: null, asks: 'deletes' } })
    assert.deepEqual(await runAsk(s, 5, { id: ASK2 }), { n: 5, refused: RUN_SAYS.busy })
    const report = await waitFor('the ask reported', () => s.door.reports.some((r) => r.runAsk)).then(() => s.door.reports.findLast((r) => r.runAsk))
    assert.deepEqual({ ...report.runAsk, at: undefined }, { id: ASK, command: ASKED, folder: 'Documents/invoices', why: 'to see your invoices', agent: 'Bayard', at: undefined, kind: null, asks: 'deletes' })
    assert.equal(s.fake.calls.length, 0)
    assert.deepEqual(logLines().filter((l) => l.did.startsWith('run')).map((l) => [l.did, l.command]), [['run-refused', 'sudo ls'], ['run-refused', 'ls'], ['run-asked', ASKED]])
  } finally { await cleanup(s, w) }
})

test('below Run as me, with no wall nothing of a command is offered or run: the hello says run alone, each report says the start, a run frame and her signed press refused, Turn off still obeyed', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn, held: asHerHeld() })
  try {
    assert.deepEqual((await joined(s, KNOWS_UNWALLED)).hello, { name: NAME, system: 'darwin', can: ['run'], on: ['run'] })
    assert.deepEqual(await runAsk(s, 2), { n: 2, refused: RUN_SAYS.notGiven })
    assert.deepEqual(await word(s, 3, press(s)), { n: 3, refused: RUN_SAYS.notGiven })
    assert.deepEqual(await word(s, 4, press(s, { answer: 'kind' })), { n: 4, refused: RUN_SAYS.notGiven })
    const off = orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 5, off), { n: 5, ok: true }, 'it only closes')
    assert.equal(runAt(s.url, PERSON).on, false)
    await waitFor('a report', () => s.door.reports.length > 0)
    assert.ok(s.door.reports.every((r) => r.run?.level === 'ask' && r.run.until === null && r.runAsk === undefined && !('here' in r.run)), 'every report says the start, so her page says commands are not given here')
    assert.equal(s.fake.calls.length, 0, 'nothing started')
  } finally { await cleanup(s, w) }
})

/* The folders a profile lets a command write, and those it lets it read alone, the command's own throwaway folder left out. */
const always = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => 'an-earlier-run', did: () => {} }).setLevel('always')) }
const declined = (s, n, id, command, folder = 'Documents/invoices') => word(s, n, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'declined', commandDigest: runDigest(id, folder, command) },
  person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }))
const pressed = (s, n, id, command, folder = 'Documents/invoices') => word(s, n, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'once', commandDigest: runDigest(id, folder, command) },
  person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }))

test('a press the kernel did not sign, or one asked through a paired computer, is refused on this computer and runs nothing, and Don\'t run is obeyed', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    const other = crypto.generateKeyPairSync('ed25519').privateKey
    const forged = orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', ASKED) }, person: PERSON, privateKey: other, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 3, forged), { n: 3, refused: WORD_SAYS.unsigned })
    assert.deepEqual(await word(s, 4, { ...press(s), stamp: { ...press(s).stamp, sig: 'x' } }), { n: 4, refused: WORD_SAYS.unsigned })
    const through = orderOf({ args: JSON.parse(press(s).body).args, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString(), bodyExtra: { device: 'a1b2c3d4' } })
    assert.deepEqual(await word(s, 6, through), { n: 6, refused: WORD_SAYS.byDevice }, 'one the kernel signed, asked through a paired computer')
    assert.equal(s.fake.calls.length, 0, 'nothing started')
    assert.deepEqual(await word(s, 5, press(s, { answer: 'declined' })), { n: 5, ok: true })
    assert.equal(s.fake.calls.length, 0, 'still nothing started')
  } finally { await cleanup(s, w) }
})

test('Turn off is obeyed as it comes: the ask waiting dropped, commands off and kept off, a press and the next ask refused as commands off', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 3)
    const off = orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 4, { ...off, stamp: { ...off.stamp, sig: 'x' } }), { n: 4, ok: true }, 'it only closes, so it needs no proof')
    assert.equal(runAt(s.url, PERSON).on, false)
    const again = await rejoined(s, 2, KNOWS_UNWALLED)
    assert.deepEqual(again.hello.on, [], 'off said in the next hello')
    assert.deepEqual(await word(again.s, 2, press(s)), { n: 2, refused: RUN_SAYS.off }, 'a press after off is refused as commands off')
    assert.deepEqual(await runAsk(again.s, 3, { id: ASK2 }), { n: 3, refused: RUN_SAYS.off })
    assert.equal(s.fake.calls.length, 0)
  } finally { await cleanup(s, w) }
})

test('commands switched off in the kept file are obeyed by her press and by her answer at the terminal as they come, before the file is watched again, and nothing runs', async () => {
  for (const by of ['press', 'here']) {
    const w = world()
    let seen = null, answer
    const s = await asHerLine(w, { held: { settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 600_000 },
      asker: { folder: async () => null, run: (view) => { seen = view; return new Promise((r) => { answer = r }) } } } })
    try {
      await joined(s, KNOWS_UNWALLED)
      await runAsk(s, 2)
      await waitFor('asked at the terminal', () => !!seen)
      changeAs(s.url, PERSON, { gives: false }, (e) => runSwitchedOff(e, PERSON, new Date(AT).toISOString()))
      if (by === 'press') assert.deepEqual(await word(s, 3, press(s)), { n: 3, refused: RUN_SAYS.off })
      else {
        answer('once')
        await waitFor('her answer not taken', () => s.said.some((t) => t.includes(COMMAND_SAYS.off)))
      }
      assert.equal(s.fake.calls.length, 0, `${by}: nothing started`)
    } finally { await cleanup(s, w) }
  }
})

test('a command that could not be started frees the one act, so the next ask is asked and not refused as busy', async () => {
  const w = world(), s = await asHerLine(w, { held: { run: { spawn: () => { throw new Error('not started') }, killGroup: () => {} } } })
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    assert.ok((await word(s, 3, press(s))).refused)
    assert.deepEqual(await runAsk(s, 4, { id: ASK2 }), { n: 4, asked: { id: ASK2, kind: null, asks: 'deletes' } })
  } finally { await cleanup(s, w) }
})

test('a press whose order could not be kept as seen is refused and runs nothing, so it can never be obeyed twice', async () => {
  const w = world(), s = await asHerLine(w)
  const kept = path.join(w.config, 'atelier')
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    fs.chmodSync(kept, 0o500)
    const r = await word(s, 3, press(s))
    fs.chmodSync(kept, 0o700)
    assert.deepEqual(r, { n: 3, refused: COMMAND_SAYS.notKept })
    assert.equal(s.fake.calls.length, 0)
  } finally { fs.chmodSync(kept, 0o700); await cleanup(s, w) }
})

test('a joining\'s end stops the command running by its group and drops the ask held, and a result that comes after it is said here and kept in the log, never sent on another joining', async () => {
  const w = world(), s = await asHerLine(w, { script: () => {} })
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    s.end.send({ n: 3, runWord: press(s) })
    await waitFor('the command started', () => s.fake.calls.length === 1)
    s.door.apart()
    await waitFor('its group ended', () => s.fake.groups.some(([pid, sig]) => pid === s.fake.calls[0].child.pid && sig === 'SIGTERM'))
    s.fake.calls[0].child.end(null, 'SIGTERM')
    await waitFor('said here', () => s.said.includes(COMMAND_SAYS.resultUnsent(ASKED)))
    assert.ok(logLines().some((l) => l.did === 'run-stopped' && l.command === ASKED), 'kept in the log')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await asHerLine(w2)
  try {
    await joined(s2, KNOWS_UNWALLED)
    await runAsk(s2, 2)
    s2.door.apart()
    await waitFor('the ask dropped', () => s2.door.reports.at(-1) && !s2.door.reports.at(-1).runAsk && s2.door.reports.some((r) => r.runAsk))
  } finally { await cleanup(s2, w2) }
})

test('Don\'t run is obeyed as it comes and its line kept, and a stop ends the command running by its process group', async () => {
  const w = world(), s = await asHerLine(w, { script: () => {} })
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    assert.deepEqual(await word(s, 3, press(s, { answer: 'declined', commandDigest: 'e'.repeat(64) })), { n: 3, ok: true })
    assert.ok(logLines().some((l) => l.did === 'run-declined' && l.command === ASKED))
    await runAsk(s, 4, { id: ASK2 })
    s.end.send({ n: 5, runWord: orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK2, answer: 'once', commandDigest: runDigest(ASK2, 'Documents/invoices', ASKED) }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }) })
    await waitFor('the command started', () => s.fake.calls.length === 1)
    const fake = s.fake
    s.end.send({ n: 6, runStop: ASK2 })
    assert.deepEqual(await s.end.next(), { n: 6, ok: true })
    assert.deepEqual(fake.groups[0], [fake.calls[0].child.pid, 'SIGTERM'])
    fake.calls[0].child.end(null, 'SIGTERM')
    const ran = await s.end.next()
    assert.deepEqual([ran.n, ran.ran.ended, ran.ran.exit], [5, 'stopped', null])
    assert.ok(logLines().some((l) => l.did === 'run-stopped' && l.by === 'press'))
  } finally { await cleanup(s, w) }
})

test('at the terminal the ask shows the command whole, Don\'t run first, that it runs as her, and her answer there runs it and goes up as the machine\'s own word', async () => {
  const w = world()
  let seen = null, answer
  const s = await asHerLine(w, { held: { asker: { folder: async () => null, run: (view) => { seen = view; return new Promise((r) => { answer = r }) } } } })
  try {
    await joined(s, KNOWS_UNWALLED)
    await runAsk(s, 2)
    await waitFor('asked at the terminal', () => !!seen)
    assert.equal(seen.command, ASKED)
    assert.equal(seen.here, true)
    assert.deepEqual(seen.notes, [RUN_AS_HER], 'that it runs as her')
    answer('once')
    const up = await s.end.next()
    assert.deepEqual({ ...up.here.run, result: { ...up.here.run.result, ms: 0 } }, { ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', ASKED),
      result: { exit: 0, ended: 'exit', output: '', hidden: 0, cut: false, ms: 0, by: 'here' } })
    assert.equal(s.fake.calls[0].file, HER_SHELL, 'run as her')
  } finally { await cleanup(s, w) }
  const lines = [], ui = { one: async (q) => { lines.push(q); return 0 }, note: () => {} }
  assert.equal(await terminalAsker(ui).run({ agent: 'Bayard', command: 'df -h', folder: null, why: 'your disk', kind: 'df -h', asks: null, asksSaid: null, here: true, notes: [] }), 'no')
  assert.deepEqual([lines[0].choices, lines[0].quoted[0], lines[0].wholeQuoted, lines[0].whole], [["Don't run", 'Run once', 'Always allow df -h'], 'df -h', true, true])
  assert.equal(TERMINAL_SAYS.runIn(null), 'in an empty folder of its own')
})

test('on a joining that is not sealed nothing of a run is offered, and a run frame there is not known', async () => {
  const { line } = await import('./connect-world.js')
  const w = world()
  const h = await line(w, { held: { run: { spawn: fakeSpawn().spawn, killGroup: () => {} } } })
  try {
    assert.equal(h.joined.hello.can, undefined, 'nothing it can beside its folders')
    const r = await h.host.send({ run: { id: ASK, command: 'ls', folder: null, why: 'x' } })
    assert.ok(r.refused)
  } finally { await h.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})


test('Run as me, with no wall is set only by this computer\'s name typed at its terminal, by Full access or alone, never by another word, a hand edit, a frame or her page, and an older seal still reads', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9', at = new Date(AT).toISOString()
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = () => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, token: () => 'tok', did: () => {} }) })
  const full = TERMINAL_SAYS.setupTitle(TERMINAL_SAYS.yourAgent)
  const fullUi = (typed) => ({ one: async (q) => (q.title === full ? q.choices.findIndex((c) => c.text?.startsWith(TERMINAL_SAYS.setups.full.name)) : 0), many: async ({ choices }) => choices.map(() => false),
    line: async () => typed, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  const label = (c) => c?.text ?? c
  const lastPlain = (q) => q.choices.map(label).findLastIndex((c) => c !== TERMINAL_SAYS.whatMeans)
  const eachUi = (typed) => ({ one: async (q) => (q.title === full ? q.choices.findIndex((c) => label(c)?.startsWith(TERMINAL_SAYS.setups.each.name)) : q.title === TERMINAL_SAYS.runs ? q.choices.indexOf(TERMINAL_SAYS.runsAsMe) : lastPlain(q)),
    many: async ({ choices }) => choices.map(() => false), line: async () => typed, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  try {
    changeEntry(host, (e) => { delete e.run })
    await setupAt(fullUi('MacBook'), { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    assert.equal(runAt(host, PERSON).on, false, 'Full access, another word typed')
    await setupAt(fullUi(NAME), { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'unwalled'], 'Full access with the name')
    changeEntry(host, (e) => { delete e.run })
    await setupAt(eachUi('MacBook'), { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    assert.equal(runAt(host, PERSON).on, false, 'chosen alone, another word typed')
    await setupAt(eachUi(NAME), { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'unwalled'], 'chosen alone with the name')

    const sealedAlways = (() => { changeEntry(host, (e) => { delete e.run }); switchedOn(host); changeAs(host, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: null, lasts: null, always: true }, at)); return readState()[host].run })()
    assert.deepEqual([runAt(host, PERSON).level, runAt(host, PERSON).always], ['everything', true], 'a record sealed as before still reads whole')
    changeEntry(host, (e) => { e.run = { ...sealedAlways, level: 'unwalled', always: undefined } })
    assert.equal(runAt(host, PERSON).on, false, 'a sealed record raised by hand reads as off')
    changeEntry(host, (e) => { e.run = { on: true, level: 'unwalled', kinds: [], until: null, lasts: null, at, seal: 'a'.repeat(64) } })
    assert.equal(runAt(host, PERSON).on, false, 'a record with a seal of no key reads as off')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }

  const w2 = world(), s = await sealed(w2, { before: (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: null, lasts: null, always: true }, new Date(AT).toISOString())) }, held: asHerHeld() })
  try {
    await joined(s, KNOWS_UNWALLED)
    const raised = orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level: 'unwalled' }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 2, raised), { n: 2, refused: WORD_SAYS.notARun }, 'a frame or her page never names it')
    assert.equal(runAt(s.url, PERSON).level, 'everything')
  } finally { await cleanup(s, w2) }
})

test('only at Run as me, with no wall does a command start, through her login shell with her environment, and at every level below it nothing starts, her press included, as runGiven says for every class', async () => {
  const at = { system: 'darwin', home: '/Users/ana', given: ['Documents/invoices'], folder: 'Documents/invoices', most: 2000 }
  for (const level of RUN_LEVELS)
    for (const pressed of [false, true])
      for (const command of ['ls', 'touch x', 'curl https://example.com/', 'rm x', 'pip3 list', 'python3 x.py', 'sort notes.txt']) {
        const given = runGiven(runClass(command, at), { pressed, level })
        assert.equal(given, level === 'unwalled' && (pressed || command !== 'rm x'), `${level} ${pressed} ${command}`)
      }
  const below = [['ask', switchedOn], ['kind', (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt'] }, new Date(AT).toISOString())) }], ['everything', always]]
  for (const [level, before] of below) {
    const w = world(), s = await sealed(w, { before, held: asHerHeld() })
    try {
      assert.ok(!(await joined(s, KNOWS_UNWALLED)).hello.can.includes('run-unwalled'), `${level}: said only while that level is in force`)
      assert.deepEqual(await runAsk(s, 2, { id: idOf(2), command: level === 'kind' ? 'sort notes.txt' : 'ls -la' }), { n: 2, refused: RUN_SAYS.notGiven }, level)
      assert.deepEqual(await pressed(s, 3, idOf(2), 'ls -la'), { n: 3, refused: RUN_SAYS.notGiven }, `${level}: her press`)
      assert.equal(s.fake.calls.length, 0, `${level}: nothing started`)
    } finally { await cleanup(s, w) }
  }
  const w = world(), s = await asHerLine(w)
  try {
    await joined(s, KNOWS_UNWALLED)
    assert.equal((await runAsk(s, 2, { id: idOf(2), command: 'git status' })).ran?.by, 'level')
    const call = s.fake.calls.at(-1)
    assert.deepEqual([call.file, call.args], [HER_SHELL, ['-l', '-c', AS_HER, '/bin/sh', '-c', 'git status']], 'through her login shell')
    assert.deepEqual([call.options.cwd, call.options.env], [w.inv, HER_ENV], 'in the folder she gave, with her environment')
  } finally { await cleanup(s, w) }
})

test('at Run as me, with no wall a command that deletes, changes the system or hides what it runs is asked, a refused program is refused, and nothing runs once she lowers it', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    const hello = (await joined(s, KNOWS_UNWALLED)).hello
    assert.ok(hello.can.includes('run-unwalled') && hello.on.includes('run') && !('cannot' in hello), JSON.stringify(hello))
    let n = 2
    for (const [command, asks] of [['rm notes.txt', 'deletes'], ['git clean -fd', 'deletes'], ['kill 1', 'changes'], ['defaults write x y', 'changes'], ['claude -p hi', 'claude'], ['ls; rm x', 'signs'], ['/bin/rm x', 'path']]) {
      assert.deepEqual(await runAsk(s, n, { id: idOf(n), command }), { n, asked: { id: idOf(n), kind: null, asks } }, command)
      assert.deepEqual(await declined(s, n + 100, idOf(n), command), { n: n + 100, ok: true })
      n++
    }
    for (const [command, why] of [['sudo ls', 'admin'], ['security find-generic-password', 'passwords'], ['osascript -e x', 'scripting'], ['cat ~/.ssh/id_x', 'hidden']])
      assert.equal((await runAsk(s, n, { id: idOf(n++), command })).why, why, command)
    for (const command of ['curl -o page.html https://example.com/', 'pip3 install six', 'python3 tidy.py']) assert.equal((await runAsk(s, n, { id: idOf(n++), command })).ran?.by, 'level', command)
    assert.ok(s.fake.calls.length === 3 && s.fake.calls.every((c) => c.file === HER_SHELL), 'only those three ran, each as her')
    const lowered = orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level: 'ask' }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, n++, lowered), { n: n - 1, ok: true })
    const again = await rejoined(s, 2, KNOWS_UNWALLED)
    assert.deepEqual(again.hello.can, ['run'], 'the lowered level said in the next hello')
    assert.deepEqual(await runAsk(again.s, 2, { id: idOf(n), command: 'ls -la' }), { n: 2, refused: RUN_SAYS.notGiven }, 'lowered, nothing runs')
    assert.equal(s.fake.calls.length, 3)
  } finally { await cleanup(s, w) }
})

test('a computer that does not say it knows Run as me, with no wall, has it held as the start: no run-unwalled in the hello and nothing run', async () => {
  for (const more of [{ unasked: true, run: { unaskedWrites: true } }, { unasked: true }, {}]) {
    const w = world(), s = await asHerLine(w)
    try {
      const hello = (await joined(s, more)).hello
      assert.ok(!(hello.can ?? []).includes('run-unwalled'), JSON.stringify([more, hello]))
      for (const [n, command] of [[2, 'git status'], [3, 'ls -la']]) assert.deepEqual(await runAsk(s, n, { id: idOf(n), command }), { n, refused: RUN_SAYS.notGiven }, command)
      assert.equal(s.fake.calls.length, 0)
    } finally { await cleanup(s, w) }
  }
})


test('where her computer does not say it takes this machine\'s own word, Run as me, with no wall is held as the start: no run-unwalled in the hello, an ask refused, nothing run', async () => {
  const w = world(), s = await asHerLine(w)
  try {
    const hello = (await joined(s, { here: false, run: { unwalled: true } })).hello
    assert.ok(!(hello.can ?? []).includes('run-unwalled'), JSON.stringify(hello))
    assert.deepEqual(await runAsk(s, 2, { id: idOf(2), command: 'ls -la' }), { n: 2, refused: RUN_SAYS.notGiven })
    assert.equal(s.fake.calls.length, 0)
  } finally { await cleanup(s, w) }
})

/* Her whole computer given, as her press on Connect in the Atelier app gives it. */
const wholeGiven = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => 'an-earlier-run', did: () => {} }).setLevel('whole')) }
const KNOWS_WHOLE = { run: { unwalled: true, whole: true } }
const computerEnd = () => ({ key: lineKeyOf(publicLine(crypto.randomBytes(32))), chunkBytes: MACHINE_STREAM_CHUNK_BYTES, windowBytes: MACHINE_STREAM_WINDOW_BYTES, streams: MACHINE_STREAMS })
const portOpen = (port) => new Promise((done) => { const c = net.connect(port, '127.0.0.1'); c.once('connect', () => { c.destroy(); done(true) }); c.once('error', () => done(false)) })
const SKIP_SSHD = process.platform === 'darwin' && fs.existsSync(SSHD) && fs.existsSync('/usr/bin/ssh-keygen') ? false : "macOS's own sshd and ssh-keygen alone"

/* Her press on Connect in the Atelier app, done as connect.js does it: commands switched on and her whole computer given. */
const connectPressed = (url) => { const r = runGiving({ host: url, person: PERSON, name: NAME, token: () => null, did: () => {} }); assert.ok((r.on() || r.switchOn()) && r.setLevel('whole')) }

test('her press on Connect on a Mac never connected before, made before the line has its machine id, still gives her whole computer in the first hello', async () => {
  const w = world(), s = await sealed(w, { before: (url) => { changeEntry(url, (e) => { delete e.machine }); connectPressed(url) }, held: asHerHeld() })
  try {
    assert.deepEqual((await joined(s, KNOWS_WHOLE)).hello, { name: NAME, system: 'darwin', can: ['run', 'run-unwalled', 'run-whole'], on: ['run'] })
  } finally { await cleanup(s, w) }
})

test('her press on Connect is reported as commands on at Run as me, with no wall before any joining, while the hello to a computer that does not know the level still says run alone', async () => {
  const w = world(), s = await sealed(w, { before: connectPressed, held: asHerHeld() })
  try {
    await waitFor('a report before any joining', () => s.door.reports.length > 0)
    const first = s.door.reports[0].run
    assert.deepEqual([first.on, first.level], [true, 'unwalled'], 'her page says her agent can run commands here while her agent\'s computer sleeps')
    assert.deepEqual((await joined(s)).hello, { name: NAME, system: 'darwin', can: ['run'], on: ['run'] })
    assert.deepEqual(await runAsk(s, 2, { id: idOf(2), command: 'ls -la' }), { n: 2, refused: RUN_SAYS.notGiven })
    assert.equal(s.fake.calls.length, 0, 'nothing started')
  } finally { await cleanup(s, w) }
})

test('commands turned off or her level lowered after her press on Connect are reported so before any joining', async () => {
  const lowered = (url) => { connectPressed(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, token: () => null, did: () => {} }).setLevel('ask')) }
  const off = (url) => { connectPressed(url); runGiving({ host: url, person: PERSON, name: NAME, token: () => null, did: () => {} }).off() }
  for (const [before, on] of [[lowered, true], [off, false]]) {
    const w = world(), s = await sealed(w, { before, held: asHerHeld() })
    try {
      await waitFor('a report before any joining', () => s.door.reports.length > 0)
      const first = s.door.reports[0].run
      assert.deepEqual([first.on, first.level], [on, 'ask'])
    } finally { await cleanup(s, w) }
  }
})

test('her press on Connect while a joining stands is said at once in a new hello on a new joining, Pause in a further one, and a change that alters nothing makes no new joining', async () => {
  let look = null
  const w = world(), s = await sealed(w, { held: { ...asHerHeld(), looks: (l) => { look = l }, settings: { retryFirstMs: 600_000, retryMaxMs: 600_000, watchMs: 20 } } })
  const giving = runGiving({ host: s.url, person: PERSON, name: NAME, token: () => null, did: () => {} })
  const joinedAgain = (bells) => rejoined(s, bells, KNOWS_WHOLE).then((r) => ({ end: r.s.end, hello: r.hello }))
  try {
    assert.deepEqual((await joined(s, KNOWS_WHOLE)).hello, { name: NAME, system: 'darwin', can: ['run'], on: [] }, 'her commands not on yet')
    connectPressed(s.url)
    look()
    const second = await joinedAgain(2)
    assert.deepEqual(second.hello, { name: NAME, system: 'darwin', can: ['run', 'run-unwalled', 'run-whole'], on: ['run'] }, 'her whole computer said without the retry wait')
    assert.ok(giving.setLevel('whole'))
    look()
    second.end.send({ n: 2, given: {} })
    assert.equal((await second.end.next()).n, 2, 'the joining still stands after a change that alters nothing')
    giving.off()
    look()
    assert.deepEqual((await joinedAgain(3)).hello, { name: NAME, system: 'darwin', can: ['run'], on: [] }, 'Pause said in a further hello')
    assert.equal(s.door.bells.length, 3, 'one new joining for each change that alters what is given')
  } finally { await cleanup(s, w) }
})

test('a computer that carries no key of its own for the session road, or one where her whole computer is not given, hears no run-ssh and nothing of the road, and this Mac starts no sshd', async () => {
  for (const [before, more] of [[wholeGiven, KNOWS_WHOLE], [asMe, { ...KNOWS_UNWALLED, ssh: computerEnd() }], [wholeGiven, { run: { unwalled: true }, ssh: computerEnd() }]]) {
    const w = world(), s = await sealed(w, { before, held: asHerHeld() })
    try {
      const hello = (await joined(s, more)).hello
      assert.ok(!(hello.can ?? []).includes('run-ssh') && !('ssh' in hello), JSON.stringify(hello))
      assert.equal(fs.existsSync(sessionPlace(s.url).authorized), false, 'no key authorized, so no sshd started')
    } finally { await cleanup(s, w) }
  }
})

test("a computer that carries its key, her whole computer given, hears run-ssh and this Mac's end, whose sshd listens on its loopback port until the line ends", { skip: SKIP_SSHD }, async () => {
  const w = world()
  const s = await sealed(w, { before: wholeGiven, held: asHerHeld() })
  let port = null
  try {
    fs.symlinkSync('/usr/bin/ssh-keygen', path.join(w.top, 'ssh-bin', 'ssh-keygen'))
    const theirs = computerEnd(), hello = (await joined(s, { ...KNOWS_WHOLE, ssh: theirs })).hello
    assert.deepEqual(hello.can, ['run', 'run-unwalled', 'run-whole', 'run-ssh'])
    assert.equal(hello.ssh.key, lineKeyOf(fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8')), "this Mac's end names its sshd's host key")
    assert.deepEqual([hello.ssh.chunkBytes, hello.ssh.windowBytes, hello.ssh.streams, hello.ssh.user], [MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_STREAMS, os.userInfo().username], 'its bounds, and the account its sshd takes the session as')
    assert.ok(fs.readFileSync(sessionPlace(s.url).authorized, 'utf8').trim().endsWith(theirs.key), "the computer's key, authorized alone")
    port = Number(/^ListenAddress 127\.0\.0\.1:(\d+)$/m.exec(fs.readFileSync(sessionPlace(s.url).conf, 'utf8'))[1])
    assert.ok(await portOpen(port), 'listening on its loopback port')
  } finally {
    await cleanup(s, w)
    if (port) assert.equal(await portOpen(port), false, 'its port closed once the line ended')
  }
})

test("Turn off ends this Mac's sshd of the session road at once, its port closed without waiting for the kept file to be read again", { skip: SKIP_SSHD }, async () => {
  const w = world()
  const s = await sealed(w, { before: wholeGiven, held: { ...asHerHeld(), settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 600_000 } } })
  let port = null
  try {
    fs.symlinkSync('/usr/bin/ssh-keygen', path.join(w.top, 'ssh-bin', 'ssh-keygen'))
    assert.ok((await joined(s, { ...KNOWS_WHOLE, ssh: computerEnd() })).hello.can.includes('run-ssh'))
    port = Number(/^ListenAddress 127\.0\.0\.1:(\d+)$/m.exec(fs.readFileSync(sessionPlace(s.url).conf, 'utf8'))[1])
    assert.ok(await portOpen(port), 'listening on its loopback port')
    const off = orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 2, off), { n: 2, ok: true })
    await within((async () => { while (await portOpen(port)) await new Promise((r) => setTimeout(r, 20)) })(), 'its port closed at Turn off')
  } finally {
    await cleanup(s, w)
    if (port) assert.equal(await portOpen(port), false, 'its port closed once the line ended')
  }
})

const KEPT = `st-${'0a'.repeat(16)}`
/* A line at which her computer opened one connection of the session road, `KEPT`, and asks no command on it: `said()` the next line up that is no byte of it. */
async function keptLine(w, held, more = {}) {
  const s = await sealed(w, { before: wholeGiven, held: { ...asHerHeld(), ...held } })
  fs.symlinkSync('/usr/bin/ssh-keygen', path.join(w.top, 'ssh-bin', 'ssh-keygen'))
  const hello = (await joined(s, { ...KNOWS_WHOLE, letGo: true, ssh: computerEnd(), ...more })).hello
  const said = async () => { for (;;) { const f = await s.end.next(); if (!('stream' in f)) return f } }
  /* That connection opened on the joining now, its sshd's first words come. */
  const kept = async () => { s.end.send({ stream: KEPT, open: true }); while (typeof (await s.end.next()).data !== 'string'); }
  await kept()
  return { s, hello, said, kept }
}
const waits = (promise, ms = 300) => Promise.race([promise.then(() => false), new Promise((r) => setTimeout(() => r(true), ms))])

test('a connection only kept holds back neither the word that something is in hand, nor a change of what this Mac gives, nor a newer program: her computer is asked to let go, and the line goes on once it holds none', { skip: SKIP_SSHD }, async () => {
  const w = world()
  let newer = false, inHand = null
  const line = { yieldsWhen: async () => newer, inHand: (f) => { inHand = f }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, yieldLookMs: 20 } }
  const verbs = { verbs: { chunkBytes: MACHINE_STREAM_CHUNK_BYTES, windowBytes: MACHINE_STREAM_WINDOW_BYTES, streams: 1, lineBytes: 1024 } }
  const { s, hello, said, kept } = await keptLine(w, line, verbs)
  let n = 1
  const answered = async (f, held) => { assert.match(f.letGo?.ref ?? '', /^[0-9a-f]{32}$/, JSON.stringify(f)); s.end.send({ n: ++n, letGone: { ref: f.letGo.ref, held } }); assert.deepEqual(await said(), { n, ok: true }) }
  try {
    assert.equal(hello.can.at(-1), 'let-go')
    const now = inHand()
    await answered(await said(), 0)
    assert.equal(await now, false, 'nothing in hand')
    await kept()
    verbsSwitched(s.url, PERSON, true, new Date(s.clock.at).toISOString())
    await answered(await said(), 0)
    const again = await rejoined(s, 2, { ...KNOWS_WHOLE, ...verbs, letGo: true, ssh: computerEnd() })
    assert.deepEqual(again.hello.on, ['run', 'verbs'], 'the change said in the next hello')
    s.end = again.s.end
    n = 1
    await kept()
    newer = true
    const first = await said()
    s.end.send({ n: ++n, letGone: { ref: first.letGo.ref, held: 1 } })
    let next = await said()
    if (!next.letGo) next = await said()
    assert.notEqual(next.letGo.ref, first.letGo.ref, 'a command on it there: the line stays, and asks again')
    assert.ok(readState()[s.url].running, 'still held')
    s.end.send({ n: ++n, letGone: { ref: next.letGo.ref, held: 0 } })
    await waitFor('the line goes to the newer program', () => readState()[s.url].running === undefined)
    assert.deepEqual(await s.stop(), { code: 0, yielded: true })
    const log = logLines().filter((l) => l.did === 'session').map((l) => l.why)
    assert.deepEqual(log.filter((l) => l.includes(next.letGo.ref)).map((l) => l.replace(/\d+ ms/, 'N ms')), [`let-go ${next.letGo.ref}: asked, 1 open`, `let-go ${next.letGo.ref}: answered after N ms, held 0`, `let-go ${next.letGo.ref}: 1 closed`])
  } finally { await cleanup(s, w) }
})

test('her switch for the private network, on, has the next hello say tunnel while its sshd listens at the address found there, an idle connection let go first; off, the hello says it no more and nothing listens there', { skip: SKIP_SSHD }, async () => {
  const w = world(), probe = net.createServer()
  const macPort = await new Promise((done) => probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => done(port)) }))
  const named = { tunnel: { up: '127.0.0.1:2201', range: '127.0.0.0/30', macPort } }, knows = { ...KNOWS_WHOLE, letGo: true, ssh: computerEnd(), ...named }
  const { s, hello, said } = await keptLine(w, { interfaces: () => ({ utun9: [{ family: 'IPv4', address: '127.0.0.1' }] }), settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 } }, named)
  const switched = (on) => assert.ok(tunnelSwitched(s.url, PERSON, on, new Date(s.clock.at).toISOString()))
  try {
    assert.equal(hello.can.at(-1), 'let-go', 'off until she switches it on')
    assert.equal(await portOpen(macPort), false)
    switched(true)
    const f = await said()
    s.end.send({ n: 2, letGone: { ref: f.letGo.ref, held: 0 } })
    const on = await rejoined(s, 2, knows)
    assert.deepEqual(on.hello.can.slice(-2), ['let-go', 'tunnel'])
    assert.equal(readState()[s.url].running.tunnel, `127.0.0.1:${macPort}`)
    assert.ok(await portOpen(macPort))
    await waitFor('that look at its port over', () => logLines().some((l) => /^tunnel \d+: over/.test(l.why ?? '')))
    switched(false)
    const off = await rejoined(s, 3, knows)
    assert.equal(off.hello.can.at(-1), 'let-go')
    assert.equal(await portOpen(macPort), false)
    changeEntry(s.url, (e) => { e.tunnel = { on: true, at: e.tunnel.at } })
    assert.equal(tunnelAt(s.url, PERSON), false, 'a switch nobody sealed reads as off')
  } finally { await cleanup(s, w) }
})

for (const [way, wokeLookMs] of [['its own clock tells', 20], ['the app tells, its clock not looking', 600_000]])
  test(`once this Mac slept past what her computer waits for a sign of life, as ${way}, the session road's connections are closed and the line is joined again at once, while a shorter sleep leaves both`, { skip: SKIP_SSHD }, async () => {
    const w = world()
    let asleep = 0, app = null
    const { s, kept } = await keptLine(w, { clock: () => Date.now() + asleep, sleeps: (words) => { app = words }, settings: { retryFirstMs: 600_000, retryMaxMs: 600_000, watchMs: 20, wokeLookMs } })
    const sleeps = (ms) => { const told = wokeLookMs > 20; if (told) app.willSleep(); asleep += ms; if (told) app.didWake() }
    try {
      sleeps(MACHINE_WOKE_MS - 5_000)
      assert.ok(await waits(waitFor('a bell', () => s.door.bells.length > 1).catch(() => {})), 'a short sleep changes nothing')
      sleeps(MACHINE_WOKE_MS + 5_000)
      const again = await rejoined(s, 2, { ...KNOWS_WHOLE, ssh: computerEnd() })
      assert.deepEqual(again.hello.can, ['run', 'run-unwalled', 'run-whole', 'run-ssh'], 'joined afresh, with no word to a computer that does not know it')
      assert.equal(logLines().filter((l) => l.did === 'session' && l.why.endsWith('the line is opened again')).length, 1)
      s.end = again.s.end
      await kept()
    } finally { await cleanup(s, w) }
  })

/* Her computer on the joining now says how many commands it runs at once, her whole computer given. */
const manyAt = (atOnce) => ({ run: { unwalled: true, whole: true, atOnce } })
/* A line held with her whole computer given, whose commands run until the test ends them: `run(n, more)` asks one by the
 * frame `n` and its own id, `answer(n)` that frame's answer whenever it came, `child(n)` the n-th command started;
 * `spawns` every stand-in spawn of the test, whose commands still running are ended with it. */
async function manyLine(w, more = {}) {
  const s = await asHerLine(w, { before: wholeGiven, script: () => {}, ...more }), came = new Map(), waits = new Map(), spawns = [s.fake]
  void (async () => { for (;;) { const f = await s.end.next().catch(() => null); if (!f) { if (s.over) return; continue } waits.get(f.n)?.(f); came.set(f.n, f) } })()
  /* One nobody waits for is no failure: its command is left running as the test ends. */
  const answer = (n) => { const a = within(new Promise((r) => { if (came.has(n)) r(came.get(n)); else waits.set(n, r) }), `the answer ${n}`); a.catch(() => {}); return a }
  const send = (n, frame) => { s.end.send({ n, ...frame }); return answer(n) }
  const run = (n, m = {}) => send(n, { run: { id: idOf(n), command: `sleep ${n}`, folder: null, why: 'to see how long it takes', ...m } })
  const started = (n) => waitFor(`${n} started`, () => s.fake.calls.length >= n)
  const hello = async (first) => (await send(1, { joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...first } })).hello
  return { ...s, spawns, came, answer, send, run, started, hello, child: (n) => s.fake.calls[n - 1].child, groups: () => s.fake.groups.map(([pid, signal]) => [pid - 40_000 + 1, signal]),
    /* Each command still running is ended and its folder gone before the line is, so its line of the log is never the next test's. */
    stop: async () => {
      s.over = true
      const calls = spawns.flatMap((f) => f.calls)
      for (const { child } of calls) child.end(null, 'SIGKILL')
      await waitFor('its commands ended', () => calls.every(({ temp }) => !temp || !fs.existsSync(temp)))
      await new Promise((r) => setImmediate(r))
      await s.stop()
    } }
}

test('the hello says run-many last, only beside her whole computer given and only to a computer whose first frame said how many commands run at once', async () => {
  const works = { says: { wordsChars: 100, answerChars: 100, answerWaitMs: 1000 }, workspace: { chunkBytes: 1024, windowBytes: 4096, streams: 2 } }
  for (const [before, more, can] of [
    [wholeGiven, manyAt(3), ['run', 'run-unwalled', 'run-whole', 'run-many']],
    [wholeGiven, { ...manyAt(3), ...works }, ['run', 'run-unwalled', 'run-whole', 'says', 'workspace', 'run-many']],
    [asMe, manyAt(3), ['run', 'run-unwalled']],
    [wholeGiven, { run: { unwalled: true, atOnce: 3 } }, ['run', 'run-unwalled']],
    [wholeGiven, KNOWS_WHOLE, ['run', 'run-unwalled', 'run-whole']],
    ...[0, -1, 1.5, '3', null, true].map((atOnce) => [wholeGiven, manyAt(atOnce), ['run', 'run-unwalled', 'run-whole']]),
  ]) {
    const w = world(), s = await sealed(w, { before, held: asHerHeld() })
    try { assert.deepEqual((await joined(s, more)).hello.can, can, JSON.stringify(more)) } finally { await cleanup(s, w) }
  }
})

test('where her computer said three, three commands run at once and a fourth is refused as busy, until one ends; its bound counts where lower and never above this program\'s own; each command is one line of the log', async () => {
  for (const [atOnce, most] of [[3, 3], [2, 2], [9, 3]]) {
    const w = world(), s = await manyLine(w)
    try {
      await s.hello(manyAt(atOnce))
      const n = [2, 3, 4].slice(0, most)
      for (const each of n) void s.run(each)
      await s.started(most)
      assert.deepEqual(await s.run(9), { n: 9, refused: RUN_SAYS.busy }, `one past ${most}`)
      assert.equal(s.fake.calls.length, most, 'nothing more started')
      assert.equal(s.came.size, 2, 'the others go on')
      s.child(1).end(0)
      assert.equal((await s.answer(2)).ran.exit, 0)
      void s.run(10)
      await s.started(most + 1)
      for (const call of s.fake.calls) call.child.end(0)
      for (const each of [...n, 10]) assert.equal((await s.answer(each)).ran.ended, 'exit')
      assert.deepEqual(logLines().filter((l) => l.command).map((l) => [l.did, l.command]).sort(), [...n, 10].map((x) => ['ran', `sleep ${x}`]).sort(), 'one line for each that ran')
    } finally { await cleanup(s, w) }
  }
})

test('the same ask handed down twice runs once', async () => {
  const w = world(), s = await manyLine(w)
  try {
    await s.hello(manyAt(3))
    void s.run(2)
    await s.started(1)
    assert.deepEqual(await s.run(3, { id: idOf(2) }), { n: 3, refused: RUN_SAYS.busy })
    assert.equal(s.fake.calls.length, 1)
  } finally { await cleanup(s, w) }
})

test('to a computer that says nothing of several at once this program is as before: no run-many, one command at a time, one of the session road beside it asking no place, and one that cannot be killed keeps its place', async () => {
  const w = world(), s = await manyLine(w, { held: { run: { settings: { stopGraceMs: 10, killWaitMs: 10 } } } })
  try {
    assert.deepEqual(await s.hello(KNOWS_WHOLE), { name: NAME, system: 'darwin', can: ['run', 'run-unwalled', 'run-whole'], on: ['run'] })
    void s.run(2)
    await s.started(1)
    assert.deepEqual(await s.run(3), { n: 3, refused: RUN_SAYS.busy })
    const side = sessionAt(w, s, 4)
    await side.started()
    side.child().end(0)
    assert.equal((await side.answer).ran.ended, 'exit', 'its command ran beside the one of the frames')
    await s.send(5, { runStop: idOf(2) })
    await waitFor('killed', () => s.groups().some(([, signal]) => signal === 'SIGKILL'))
    await new Promise((r) => setTimeout(r, 80))
    assert.equal(s.came.has(2), false, 'no answer until it ends')
    assert.deepEqual(await s.run(6), { n: 6, refused: RUN_SAYS.busy })
    s.child(1).end(null, 'SIGKILL')
    assert.deepEqual([(await s.answer(2)).ran.ended, (await s.answer(2)).ran.output], ['stopped', ''])
  } finally { await cleanup(s, w) }
})

test('a command asked of her is alone both ways: not asked while others run, and nothing starts beside it while it waits or runs, whatever she gives meanwhile', async () => {
  const w = world(), s = await manyLine(w), level = (l) => assert.ok(runGiving({ host: s.url, person: PERSON, name: NAME, token: () => null, did: () => {} }).setLevel(l))
  try {
    await s.hello(manyAt(3))
    void s.run(2)
    void s.run(3)
    await s.started(2)
    level('unwalled')
    assert.deepEqual(await s.run(4, { command: ASKED }), { n: 4, refused: RUN_SAYS.busy }, 'nothing asked of her while others run')
    assert.deepEqual(await s.run(5), { n: 5, refused: RUN_SAYS.busy }, 'nor one more started unasked, where her whole computer is given no longer')
    s.child(1).end(0)
    s.child(2).end(0)
    await Promise.all([s.answer(2), s.answer(3)])
    assert.equal((await s.run(6, { command: ASKED })).asked.id, idOf(6))
    level('whole')
    assert.deepEqual(await s.run(7), { n: 7, refused: RUN_SAYS.busy }, 'nothing starts while it waits')
    const pressed = s.send(8, { runWord: orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: idOf(6), answer: 'once', commandDigest: runDigest(idOf(6), null, ASKED) }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }) })
    await s.started(3)
    assert.deepEqual(await s.run(9), { n: 9, refused: RUN_SAYS.busy }, 'nor while it runs')
    s.child(3).end(0)
    assert.equal((await pressed).ran.by, 'press')
    void s.run(10)
    void s.run(11)
    await s.started(5)
  } finally { await cleanup(s, w) }
})

test('a stop ends the command of its id alone, by its process group, and an id of nothing here ends nothing', async () => {
  const w = world(), s = await manyLine(w)
  try {
    await s.hello(manyAt(3))
    for (const n of [2, 3, 4]) void s.run(n)
    await s.started(3)
    assert.deepEqual(await s.send(5, { runStop: idOf(3) }), { n: 5, ok: true })
    assert.deepEqual(await s.send(6, { runStop: idOf(9) }), { n: 6, ok: true })
    assert.deepEqual(s.groups(), [[2, 'SIGTERM']])
    s.child(2).end(null, 'SIGTERM')
    assert.equal((await s.answer(3)).ran.ended, 'stopped')
    assert.deepEqual([s.came.has(2), s.came.has(4)], [false, false], 'the others go on')
    assert.ok(!s.groups().some(([n]) => n !== 2))
  } finally { await cleanup(s, w) }
})

test('Turn off, commands switched off at a terminal, and the joining\'s end each end every command running', async () => {
  for (const [what, ends] of [
    ['Turn off', (s) => s.send(8, { runWord: orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }) })],
    ['a terminal', (s) => runGiving({ host: s.url, person: PERSON, name: NAME, token: () => null, did: () => {} }).off()],
    ['the joining ended', (s) => s.end.close()],
  ]) {
    const w = world(), s = await manyLine(w)
    try {
      await s.hello(manyAt(3))
      for (const n of [2, 3, 4]) void s.run(n)
      await s.started(3)
      await ends(s)
      await waitFor(`${what}: each group ended`, () => [1, 2, 3].every((n) => s.groups().some(([of, signal]) => of === n && signal === 'SIGTERM')))
      if (what === 'Turn off') assert.deepEqual(await s.run(9), { n: 9, refused: RUN_SAYS.off })
      assert.equal(s.fake.calls.length, 3)
    } finally { await cleanup(s, w) }
  }
})

test('a command that does not end once it was killed is answered within a bound, saying that it may still run, and its place is free', async () => {
  const w = world(), s = await manyLine(w, { held: { run: { settings: { stopGraceMs: 10, killWaitMs: 10 } } } })
  try {
    await s.hello(manyAt(1))
    void s.run(2)
    await s.started(1)
    s.child(1).stdout.write('one\n')
    void s.send(3, { runStop: idOf(2) })
    const { ran } = await s.answer(2)
    assert.deepEqual({ ...ran, ms: 0 }, { exit: null, ended: 'stopped', output: `${RUNNER_SAYS.mayStillRun}\none\n`, hidden: 0, cut: false, ms: 0, by: 'level' })
    assert.deepEqual(s.groups(), [[1, 'SIGTERM'], [1, 'SIGKILL']])
    void s.run(4)
    await s.started(2)
  } finally { await cleanup(s, w) }
})

/* A command of the session road as the wrapper runs it (connect-session.js) beside the line `s`: its record as this Mac's
 * sshd's start writes it, `more` the bounds of a joining where commands run at once. */
function sessionAt(w, s, n, more = {}) {
  const runFile = path.join(w.top, `run-${n}.json`), fake = fakeSpawn(() => {}), input = new PassThrough()
  fs.writeFileSync(runFile, JSON.stringify({ config: w.config, host: s.url, person: PERSON, token: readState()[s.url].running.token, home: w.home, system: 'darwin', bounds: { runMs: 60_000, outputChars: 1000, commandChars: 1000, whyChars: 200, ...more } }), { mode: 0o600 })
  s.spawns.push(fake)
  const answer = sessionRun({ runFile, word: sessionWord({ id: idOf(n), command: `sleep ${n}`, folder: null, why: 'to see how long it takes' }), env: HER_ENV, input, shell: () => HER_SHELL, spawn: fake.spawn, killGroup: fake.killGroup })
  return { answer, input, fake, child: () => fake.calls[0].child, started: () => waitFor(`the session's command ${n} started`, () => fake.calls.length === 1) }
}
const PLACED = { atOnce: 3 }

test('a command of the session road counts among those run at once, both ways, is refused as busy past them, gives its place back once it ended, and is stopped by its own id, by its input\'s end and by Turn off', async () => {
  const w = world(), s = await manyLine(w)
  try {
    await s.hello(manyAt(3))
    void s.run(2)
    await s.started(1)
    const a = sessionAt(w, s, 3, PLACED), b = sessionAt(w, s, 4, PLACED)
    await Promise.all([a.started(), b.started()])
    assert.deepEqual(await s.run(5), { n: 5, refused: RUN_SAYS.busy }, 'a frame past them')
    const past = sessionAt(w, s, 6, PLACED)
    assert.deepEqual(await within(past.answer, 'the session past them'), { refused: RUN_SAYS.busy })
    assert.equal(past.fake.calls.length, 0, 'nothing started')
    await s.send(7, { runStop: idOf(3) })
    await waitFor('its group ended', () => a.fake.groups.length > 0)
    assert.deepEqual([a.fake.groups[0][1], b.fake.groups.length, s.fake.groups.length], ['SIGTERM', 0, 0], 'that one alone')
    assert.deepEqual(await s.run(8), { n: 8, refused: RUN_SAYS.busy }, 'its place kept until it ended')
    a.child().end(null, 'SIGTERM')
    assert.equal((await within(a.answer, 'its answer')).ran.ended, 'stopped')
    const c = sessionAt(w, s, 9, PLACED)
    await c.started()
    c.input.end()
    await waitFor('ended by its input', () => c.fake.groups.length > 0)
    c.child().end(null, 'SIGTERM')
    assert.equal((await within(c.answer, 'its answer')).ran.ended, 'stopped')
    void s.run(10)
    await s.started(2)
    await s.send(11, { runWord: orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }) })
    await waitFor('Turn off ended it', () => b.fake.groups.length > 0)
    assert.deepEqual([...new Set(s.groups().map(([n]) => n))].sort(), [1, 2], 'and both of the frames')
    b.child().end(null, 'SIGTERM')
    await within(b.answer, 'its answer')
  } finally { await cleanup(s, w) }
})

test("over this Mac's own sshd, commands of real ssh sessions run at once beside one of the frames, one more is busy, a stop ends its own, and commands switched off end the others", { skip: SKIP_SSHD || (fs.existsSync('/usr/bin/ssh') ? false : "macOS's own ssh alone") }, async () => {
  const w = world(), s = await manyLine(w), key = path.join(w.top, 'computer'), known = path.join(w.top, 'known')
  try {
    fs.symlinkSync('/usr/bin/ssh-keygen', path.join(w.top, 'ssh-bin', 'ssh-keygen'))
    assert.equal(spawnSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', key]).status, 0)
    const hello = await s.hello({ ...manyAt(3), ssh: { ...computerEnd(), key: lineKeyOf(fs.readFileSync(`${key}.pub`, 'utf8')) } })
    assert.deepEqual([hello.can.slice(-2), hello.ssh.streams], [['run-ssh', 'run-many'], MACHINE_STREAMS])
    fs.writeFileSync(known, `atelier-session ${hello.ssh.key}\n`)
    const port = Number(/^ListenAddress 127\.0\.0\.1:(\d+)$/m.exec(fs.readFileSync(sessionPlace(s.url).conf, 'utf8'))[1])
    /* One command over a session: a file made as it starts, then a wait far past the test's. */
    const session = (n) => { const at = path.join(w.top, `started-${n}`), answer = sessionSsh({ port, key, known, word: sessionWord({ id: idOf(n), command: `touch ${at}; sleep 120`, folder: null, why: 'to see' }) }).then(answerOf); return { answer, started: () => waitFor(`the session ${n} started`, () => fs.existsSync(at)), ran: () => fs.existsSync(at) } }
    void s.run(2)
    const a = session(3), b = session(4)
    await Promise.all([s.started(1), a.started(), b.started()])
    const past = session(5)
    assert.deepEqual([await within(past.answer, 'the one past them'), past.ran()], [{ refused: RUN_SAYS.busy }, false])
    await s.send(6, { runStop: idOf(3) })
    assert.equal((await within(a.answer, 'the stopped one')).ran?.ended, 'stopped')
    const next = session(7)
    await next.started()
    runGiving({ host: s.url, person: PERSON, name: NAME, token: () => null, did: () => {} }).off()
    for (const x of [b, next]) await within(x.answer, 'the others ended')
    assert.equal(logLines().filter((l) => l.host === s.url && l.did === 'run-stopped' && l.command.startsWith('touch ')).length, 3, 'each one line of the log')
  } finally { await cleanup(s, w) }
})
