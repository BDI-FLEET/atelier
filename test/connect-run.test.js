// A command the agent asks to run on her machine, on the sealed line (connect-line.js, connect-run.js): switched on only
// by her typing this computer's name at a terminal, never by a flag, a variable or an edit of its file; said in the
// hello and the report only on a sealed joining; classed, asked, pressed and run as the contract says; one act at a
// time; Turn off, a lower level and Don't run obeyed as they come; her answer here only where the wall holds; one line
// of the log per command, never what it printed. The door, ssh, the kernel's key and the program that starts a command
// are stand-ins (machine-door.js, fake-spawn.js): no command and no sandbox-exec is run, and every folder is a fixture.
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
import { runDigest, runKindDigest, RUN_MAY_CHANGE, RUN_SAYS, RUN_REFUSED_SAYS, RUN_KINDS_MOST, RUN_KIND_CHARS, MACHINE_CANNOT_SAYS, WORD_SAYS, RUN_LEVELS, runGiven, runClass } from '../machine.js'
import { SANDBOX } from '../machine-wall.js'
import { AS_HER } from '../login-shell.js'
import { runAt, runChanged, runSwitchedOn, runSwitchedOff, changeAs, changeEntry, readState, logPath, sealKeyPath } from '../connect-state.js'
import { runGiving, COMMAND_SAYS, RUN_OFF_SAYS } from '../connect-run.js'
import { commandsOffered } from '../connect-runner.js'
import { setupAt, terminalAsker, TERMINAL_SAYS } from '../connect-terminal.js'
import { SECRET_HIDDEN } from '../machine.js'
import { atelierSync, homeEnv, world, PERSON, MACHINE, AT, OURS } from './connect-world.js'
import { within, orderOf } from './connect-host.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { OURS_PEM } from './connect-world.js'
import { fakeSpawn } from './fake-spawn.js'
import { NAMED_ANTHROPIC_SAMPLE } from './secret-samples.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const ASK = `ra-${'cd'.repeat(16)}`, ASK2 = `ra-${'ef'.repeat(16)}`
const waitFor = (what, holds) => within((async () => { while (!holds()) await new Promise((r) => setTimeout(r, 5)) })(), what)

/* Her commands switched on as her typing the name at the terminal does it, for the line at `url`. */
const switchedOn = (url) => changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))

/* One run of the sealed line with commands: the door, the machine's own key and sign-in, the fake ssh, and holdLine
 * with `run` (the stand-in spawn, the group's end and the wall's start check) and `held`; `before(url)` is done on the
 * kept file before the line starts. */
async function sealed(w, { wall = { holds: true }, script, held = {}, before = () => {}, clock = { at: AT + 30_000 } } = {}) {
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
    chats: { root: w.root, env: { PATH: w.bin, FAKE_CLAUDE_PLAN: w.plan } }, run: { spawn: fake.spawn, killGroup: fake.killGroup, starts: async () => wall }, ...held })
  await door.open()
  const j = door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() }))
  const end = await j.dialled()
  end.hostKey(hostKey)
  return { door, end, said, fake, clock, url: door.url, stop: async () => { ac.abort(); const r = await within(done, 'the line ended'); await door.close(); return r } }
}
const joined = (s, more = {}) => { s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); return s.end.next() }
const runAsk = (s, n, { id = ASK, command = 'ls', folder = 'Documents/invoices', why = 'to see your invoices' } = {}) => { s.end.send({ n, run: { id, command, folder, why } }); return s.end.next() }
const press = (s, o = {}) => orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', 'ls'), ...o }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
const word = (s, n, order) => { s.end.send({ n, runWord: order }); return s.end.next() }
const logLines = () => fs.readFileSync(logPath(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const cleanup = async (s, w) => { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }

test('commands are offered only where the wall holds: without it the hello says run among what it cannot, also with no chats door, and with it run and run-here, and atelier connect run off needs no line', async () => {
  assert.deepEqual([commandsOffered({ holds: true }), commandsOffered({ holds: false }), commandsOffered({}), commandsOffered(null)], [true, false, false, false])
  for (const [wall, chats, hello] of [
    [{ holds: false, why: 'the start check failed' }, undefined, { name: NAME, system: 'darwin', can: ['chats'], on: [], cannot: ['run'] }],
    [{ holds: false, why: 'no sandbox-exec' }, null, { name: NAME, system: 'darwin', cannot: ['run'] }],
    [{ holds: true }, undefined, { name: NAME, system: 'darwin', can: ['chats', 'run', 'run-here'], on: ['run'] }]]) {
    const w = world(), s = await sealed(w, { wall, before: switchedOn, held: chats === null ? { chats: null } : {} })
    try {
      const said = (await joined(s)).hello
      assert.deepEqual(said, hello, JSON.stringify(wall))
      assert.ok(!(said.can ?? []).includes('run') || !said.cannot, 'never both ways')
      assert.ok(!JSON.stringify(said).includes(wall.why ?? '\u0000'), 'the start check\'s own words never leave this computer')
    } finally { await cleanup(s, w) }
  }
  const w2 = world()
  try {
    const r = atelierSync(['connect', 'run', 'off', '--host', 'http://127.0.0.1:9'], { PATH: process.env.PATH, ...homeEnv(w2) })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, new RegExp(RUN_OFF_SAYS.notOn.replace(/[.]/g, '\\.')))
  } finally { fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test('commands are switched on only by typing this computer\'s name at the terminal, and stay off for another word, for No and for Ctrl-C', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = () => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'tok', did: () => {} }) })
  const uiOf = (picks, typed) => ({ one: async () => picks.shift() ?? null, many: async ({ choices }) => choices.map(() => false), line: async () => typed.shift() ?? null, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  const rowsRun = (g, ui) => setupAt(ui, { cwd: w.home, system: 'darwin' })(g, new AbortController().signal)
  try {
    await rowsRun(giving(), uiOf([1], [NAME.toLowerCase().replace('ana', 'Ana')]))
    assert.equal(runAt(host, PERSON).on, true, 'typed whole, in any letters')
    changeEntry(host, (e) => { delete e.run })
    await rowsRun(giving(), uiOf([1], ['MacBook']))
    assert.equal(runAt(host, PERSON).on, false, 'another word')
    await rowsRun(giving(), uiOf([0], []))
    assert.equal(runAt(host, PERSON).on, false, 'No')
    await rowsRun(giving(), uiOf([1], []))
    assert.equal(runAt(host, PERSON).on, false, 'Ctrl-C at the name')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('without the wall the setup at the terminal offers commands only as Run as me, with no wall, says why the levels inside the wall do not run here, and where they were on offers the start, that level or Turn off', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = () => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, wall: { holds: false }, token: () => 'tok', did: () => {} }) })
  const asked = [], printed = []
  const eachOne = TERMINAL_SAYS.setupTitle(TERMINAL_SAYS.yourAgent)
  const plain = (q) => q.choices.map((c) => c?.text ?? c).findLastIndex((c) => c !== TERMINAL_SAYS.whatMeans)
  const ui = { one: async (q) => { asked.push(q); return q.title === eachOne ? q.choices.findIndex((c) => c.text?.startsWith(TERMINAL_SAYS.setups.each.name)) : q.title === TERMINAL_SAYS.runs ? 0 : plain(q) },
    many: async ({ choices }) => choices.map(() => false), line: async () => NAME, note: (t) => printed.push(t), done: () => {}, print: (t) => printed.push(t), heading: () => {} }
  try {
    await setupAt(ui, { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    const offer = asked.find((q) => q.title === TERMINAL_SAYS.runs)
    assert.deepEqual([offer?.choices.slice(0, 2), offer?.lines], [[TERMINAL_SAYS.runsChoices[0], TERMINAL_SAYS.runsAsMe], [TERMINAL_SAYS.runsNoWall]], 'only as Run as me, with no wall, and why')
    assert.equal(runAt(host, PERSON).on, false, 'No')
    switchedOn(host)
    asked.length = 0
    await setupAt(ui, { cwd: w.home, system: 'darwin' })(giving(), new AbortController().signal)
    const row = asked.find((q) => q.title === TERMINAL_SAYS.runsChange)
    assert.deepEqual(row?.choices, [TERMINAL_SAYS.runsKeep, TERMINAL_SAYS.runsLevels.ask, TERMINAL_SAYS.runsLevels.unwalled, TERMINAL_SAYS.runsTurnOff])
    assert.deepEqual(row.lines, [TERMINAL_SAYS.runsNoWall])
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
    const giving = runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'tok', now: () => AT, did: () => {} })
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
    try { return await sealed(w, { wall: { holds: true } }) } finally { for (const name of ['ATELIER_RUN', 'ATELIER_COMMANDS', 'ATELIER_RUN_LEVEL']) delete process.env[name] }
  })()
  try {
    assert.deepEqual((await joined(s)).hello.on, [])
    assert.deepEqual(await runAsk(s, 2), { n: 2, refused: RUN_SAYS.off })
    assert.equal(s.fake.calls.length, 0)
  } finally { await cleanup(s, w) }
})

test('the hello says it can run and that its own word counts on a sealed joining where the wall holds, and the report says commands, their level at ask to start', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  try {
    assert.deepEqual((await joined(s)).hello, { name: NAME, system: 'darwin', can: ['chats', 'run', 'run-here'], on: ['run'] })
    assert.deepEqual(await runAsk(s, 2, { command: 'sudo ls' }), { n: 2, refused: RUN_REFUSED_SAYS.admin('sudo'), why: 'admin' })
    await waitFor('the report after it', () => s.door.reports.at(-1)?.lately?.some((l) => l.did === 'run-refused'))
    const r = s.door.reports.at(-1).run
    assert.deepEqual([r.on, r.here, r.level, r.until], [true, true, 'ask', null])
    assert.deepEqual(s.door.reports.at(-1).lately[0], { at: s.door.reports.at(-1).lately[0].at, did: 'run-refused', command: 'sudo ls' }, 'a refused line names no folder and no exit')
  } finally { await cleanup(s, w) }
})

test('a command that only reads runs without asking at the start where her computer says it knows this, logged and reported as her level, and one outside the list, with a sign or in the empty folder asks', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  const decline = (n, id, command, folder = 'Documents/invoices') => word(s, n, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'declined', commandDigest: runDigest(id, folder, command) },
    person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }))
  try {
    await joined(s, { unasked: true })
    assert.equal((await runAsk(s, 2, { command: 'ls -la' })).ran?.by, 'level', 'a read in a folder she gave runs at the start')
    assert.deepEqual(s.fake.calls[0].args.slice(2), ['/bin/sh', '-c', 'ls -la'])
    await waitFor('the read reported', () => s.door.reports.at(-1)?.lately?.some((l) => l.did === 'ran'))
    const r = s.door.reports.at(-1)
    assert.deepEqual([r.run.level, r.run.reads, r.lately.find((l) => l.did === 'ran').by], ['ask', true, 'level'])
    assert.deepEqual(logLines().filter((l) => l.did === 'ran').map((l) => [l.command, l.by]), [['ls -la', 'level']])
    let n = 3
    for (const [command, folder, asked] of [['sort -o out.txt notes.txt', 'Documents/invoices', { kind: 'sort -o', asks: null }], ['find . -delete', 'Documents/invoices', { kind: null, asks: 'deletes' }],
      ['find . -execdir ls', 'Documents/invoices', { kind: null, asks: 'runsAnother' }], ['ls | sh', 'Documents/invoices', { kind: null, asks: 'signs' }], ['cat ../x', 'Documents/invoices', { kind: null, asks: 'notGiven' }],
      ['ls', null, { kind: 'ls', asks: null }]]) {
      const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
      assert.deepEqual(await runAsk(s, n, { id, command, folder }), { n, asked: { id, ...asked } }, command)
      assert.deepEqual(await decline(n + 100, id, command, folder), { n: n + 100, ok: true })
      n++
    }
    assert.deepEqual(await runAsk(s, n, { id: ASK2, folder: 'Downloads' }), { n, refused: RUN_REFUSED_SAYS.folder(), why: 'folder' }, 'a read outside the folders she gave is refused')
    assert.equal(s.fake.calls.length, 1, 'only the read ran')
  } finally { await cleanup(s, w) }
  for (const more of [{}, { here: undefined, unasked: true }]) {
    const w2 = world(), s2 = await sealed(w2, { before: switchedOn })
    try {
      await joined(s2, more)
      assert.ok('asked' in await runAsk(s2, 2), `a computer that does not say it knows this, or does not take this machine's word, has the read asked: ${JSON.stringify(more)}`)
      await waitFor('reported', () => s2.door.reports.at(-1)?.runAsk)
      assert.equal(s2.door.reports.at(-1).run.reads, false)
      assert.equal(s2.fake.calls.length, 0)
    } finally { await cleanup(s2, w2) }
  }
})

test('allow everything kept always is set at the terminal, holds across runs with no end only where her computer knows it, a command always asked still asks, and her page lowers it and never raises it', async () => {
  const always = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'an-earlier-run', did: () => {} }).setLevel('always')) }
  const lvl = (s, level) => orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
  const w = world(), s = await sealed(w, { before: always, clock: { at: AT + 3 * 3_600_000 } })
  try {
    await joined(s, { unasked: true })
    assert.equal((await runAsk(s, 2, { command: 'df -h' })).ran?.by, 'level', 'a plain command runs unasked, set by an earlier run, past the hour')
    await waitFor('reported', () => s.door.reports.at(-1)?.lately?.some((l) => l.did === 'ran'))
    assert.deepEqual([s.door.reports.at(-1).run.level, s.door.reports.at(-1).run.until], ['everything', null])
    assert.deepEqual(await runAsk(s, 3, { id: ASK2, command: 'rm notes.txt' }), { n: 3, asked: { id: ASK2, kind: null, asks: 'deletes' } })
    assert.deepEqual(await word(s, 4, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK2, answer: 'declined', commandDigest: runDigest(ASK2, 'Documents/invoices', 'rm notes.txt') }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })), { n: 4, ok: true })
    assert.deepEqual(await word(s, 5, lvl(s, 'everything')), { n: 5, refused: WORD_SAYS.notARun }, 'her page never sets allow everything')
    assert.deepEqual(await word(s, 6, lvl(s, 'kind')), { n: 6, ok: true })
    assert.deepEqual([runAt(s.url, PERSON).level, runAt(s.url, PERSON).always], ['kind', false], 'lowered, and no longer always')
    assert.deepEqual(await word(s, 7, lvl(s, 'kind')), { n: 7, ok: true })
    assert.deepEqual(await word(s, 8, lvl(s, 'ask')), { n: 8, ok: true })
    assert.deepEqual(await word(s, 9, lvl(s, 'kind')), { n: 9, refused: RUN_SAYS.raise }, 'and never raised again from her page')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await sealed(w2, { before: always })
  try {
    await joined(s2)
    assert.ok('asked' in await runAsk(s2, 2, { command: 'df -h' }), 'where her computer does not say it knows this, always is held as the start')
    await waitFor('reported', () => s2.door.reports.at(-1)?.runAsk)
    assert.deepEqual([s2.door.reports.at(-1).run.level, s2.door.reports.at(-1).run.until], ['ask', null])
  } finally { await cleanup(s2, w2) }
})

test('a command refused is answered with the contract\'s sentence and why, nothing run, and its line kept; one asked waits as one act, a second refused as busy', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  try {
    await joined(s)
    assert.deepEqual(await runAsk(s, 2, { command: 'sudo ls' }), { n: 2, refused: RUN_REFUSED_SAYS.admin('sudo'), why: 'admin' })
    assert.deepEqual(await runAsk(s, 3, { folder: 'Downloads' }), { n: 3, refused: RUN_REFUSED_SAYS.folder(), why: 'folder' })
    assert.deepEqual(await runAsk(s, 4), { n: 4, asked: { id: ASK, kind: 'ls', asks: null } })
    assert.deepEqual(await runAsk(s, 5, { id: ASK2 }), { n: 5, refused: RUN_SAYS.busy })
    const report = await waitFor('the ask reported', () => s.door.reports.some((r) => r.runAsk)).then(() => s.door.reports.findLast((r) => r.runAsk))
    assert.deepEqual({ ...report.runAsk, at: undefined }, { id: ASK, command: 'ls', folder: 'Documents/invoices', why: 'to see your invoices', agent: 'Bayard', at: undefined, kind: 'ls', asks: null })
    assert.equal(s.fake.calls.length, 0)
    assert.deepEqual(logLines().filter((l) => l.did.startsWith('run')).map((l) => [l.did, l.command]), [['run-refused', 'sudo ls'], ['run-refused', 'ls'], ['run-asked', 'ls']])
  } finally { await cleanup(s, w) }
})

test('without the wall nothing of a command is offered or run: the hello says run among what it cannot, each report says no wall, a run frame and her signed press refused, Turn off still obeyed', async () => {
  const w = world(), s = await sealed(w, { wall: { holds: false }, before: switchedOn })
  try {
    assert.deepEqual((await joined(s)).hello, { name: NAME, system: 'darwin', can: ['chats'], on: [], cannot: ['run'] })
    assert.deepEqual(await runAsk(s, 2), { n: 2, refused: MACHINE_CANNOT_SAYS.run })
    assert.deepEqual(await word(s, 3, press(s)), { n: 3, refused: MACHINE_CANNOT_SAYS.run })
    assert.deepEqual(await word(s, 4, press(s, { answer: 'kind' })), { n: 4, refused: MACHINE_CANNOT_SAYS.run })
    const off = orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 5, off), { n: 5, ok: true }, 'it only closes')
    assert.equal(runAt(s.url, PERSON).on, false)
    await waitFor('a report', () => s.door.reports.length > 0)
    assert.ok(s.door.reports.every((r) => r.run?.here === false && r.run.level === 'ask' && r.run.until === null && r.runAsk === undefined), 'every report says the wall does not hold, so her page says commands do not run here')
    assert.equal(s.fake.calls.length, 0, 'nothing started')
  } finally { await cleanup(s, w) }
})

test('where her computer does not take this machine\'s own word her signed press runs the command once under the wall, with the bare environment, what it printed hidden, and a kind is refused', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn, script: (child) => { child.stdout.write(`total 2 ${NAMED_ANTHROPIC_SAMPLE}`); child.end(0) } })
  try {
    await joined(s, { here: undefined })
    await runAsk(s, 2)
    assert.deepEqual(await word(s, 3, press(s, { answer: 'kind' })), { n: 3, refused: RUN_SAYS.notHere })
    const ran = await word(s, 4, press(s))
    assert.deepEqual({ ...ran.ran, ms: 0 }, { exit: 0, ended: 'exit', output: `total 2 ${SECRET_HIDDEN}`, hidden: 1, cut: false, ms: 0, by: 'press' })
    const [call] = s.fake.calls
    assert.deepEqual([call.file, ...call.args.slice(2)], ['/usr/bin/sandbox-exec', '/bin/sh', '-c', 'ls'])
    assert.equal(call.options.cwd, path.join(w.home, 'Documents', 'invoices'))
    assert.deepEqual(Object.keys(call.options.env).sort(), ['HOME', 'PATH', 'TMPDIR'])
    const line = logLines().find((l) => l.did === 'ran')
    assert.deepEqual({ ...line, at: undefined, host: undefined, ms: undefined }, { at: undefined, host: undefined, did: 'ran', folder: 'Documents/invoices', command: 'ls', by: 'press', exit: 0, ended: 'exit', ms: undefined })
    assert.ok(Number.isInteger(line.ms))
    assert.ok(!fs.readFileSync(logPath(), 'utf8').includes('total 2'), 'never what it printed')
    assert.deepEqual(await word(s, 5, press(s)), { n: 5, refused: RUN_SAYS.notWaiting }, 'the same press again: its ask is no longer waiting')
  } finally { await cleanup(s, w) }
})

test('with the wall a kind she pressed is kept and runs the next time by her level, under sandbox-exec, and a command always asked is still asked', async () => {
  const w = world(), s = await sealed(w, { wall: { holds: true }, before: switchedOn })
  try {
    await joined(s)
    await runAsk(s, 2)
    assert.equal((await word(s, 3, press(s, { answer: 'kind' }))).ran.by, 'press')
    assert.deepEqual([runAt(s.url, PERSON).level, runAt(s.url, PERSON).kinds], ['kind', ['ls']])
    const again = await runAsk(s, 4, { id: ASK2 })
    assert.equal(again.ran.by, 'level')
    assert.equal(s.fake.calls[1].file, '/usr/bin/sandbox-exec')
    assert.deepEqual(s.fake.calls[1].args.slice(2), ['/bin/sh', '-c', 'ls'])
    assert.deepEqual(await runAsk(s, 5, { id: `ra-${'aa'.repeat(16)}`, command: 'rm notes.txt' }), { n: 5, asked: { id: `ra-${'aa'.repeat(16)}`, kind: null, asks: 'deletes' } })
  } finally { await cleanup(s, w) }
})

test('a command run on her press may write the given folder its working folder lies in and nothing else, hidden names and files with another name still denied, and one run unasked writes nowhere but its own folder', async () => {
  const writes = (profile) => [...profile.matchAll(/^\(allow file-read\* file-write\* (.*)\)$/gm)].flatMap((m) => [...m[1].matchAll(/\(subpath "([^"]+)"\)/g)].map((x) => x[1]))
  const w = world(), s = await sealed(w, { before: switchedOn })
  try {
    await joined(s, { unasked: true })
    await runAsk(s, 2, { command: 'touch test.txt' })
    assert.equal((await word(s, 3, press(s, { commandDigest: runDigest(ASK, 'Documents/invoices', 'touch test.txt') }))).ran?.by, 'press')
    const pressed = s.fake.calls[0].args[1], written = writes(pressed)
    assert.ok(written.includes(w.inv), 'the given folder it runs in, for writing')
    assert.deepEqual(written.filter((f) => f !== w.inv && !f.includes('atelier-command-')), [], 'and nothing else but its own throwaway folder')
    assert.ok(pressed.includes(`(deny process-exec* (subpath "${w.inv}")`), 'nothing it writes there starts')
    assert.ok(pressed.includes(`(deny file-read* file-write* (regex #"^${w.inv.replace(/[.*+?^${}|[\]]/g, '\\$&')}/(.*/)?\\.[^/]*(/.*)?$"))`), 'a hidden name there stays denied for writing')
    assert.ok(/\(deny network\*\)/.test(pressed), 'still no network')
    assert.equal((await runAsk(s, 4, { id: ASK2, command: 'ls -la' })).ran?.by, 'level')
    assert.deepEqual(writes(s.fake.calls[1].args[1]).filter((f) => !f.includes('atelier-command-')), [], 'a read run unasked writes nowhere')
    const own = `ra-${'aa'.repeat(16)}`
    await runAsk(s, 5, { id: own, command: 'touch test.txt', folder: null })
    assert.equal((await word(s, 6, press(s, { ask: own, commandDigest: runDigest(own, null, 'touch test.txt') }))).ran?.by, 'press')
    assert.deepEqual(writes(s.fake.calls[2].args[1]).filter((f) => !f.includes('atelier-command-')), [], 'in its own empty folder nothing changes')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await sealed(w2, { before: (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt'] }, new Date(AT).toISOString())) } })
  try {
    await joined(s2)
    assert.equal((await runAsk(s2, 2, { command: 'sort notes.txt' })).ran?.by, 'level')
    assert.deepEqual(writes(s2.fake.calls[0].args[1]).filter((f) => !f.includes('atelier-command-')), [], 'a kind allowed always runs unasked and writes nowhere')
  } finally { await cleanup(s2, w2) }
})

/* The folders a profile lets a command write, and those it lets it read alone, the command's own throwaway folder left out. */
const writesOf = (profile) => [...profile.matchAll(/^\(allow file-read\* file-write\* (.*)\)$/gm)].flatMap((m) => [...m[1].matchAll(/\(subpath "([^"]+)"\)/g)].map((x) => x[1])).filter((f) => !f.includes('atelier-command-'))
const readsOf = (profile) => [...profile.matchAll(/^\(allow file-read\* (\(subpath .*)\)$/gm)].flatMap((m) => [...m[1].matchAll(/\(subpath "([^"]+)"\)/g)].map((x) => x[1])).filter((f) => f.includes('/home/'))
/* Her level set to Run without asking, always, at the terminal of an earlier run. */
const always = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'an-earlier-run', did: () => {} }).setLevel('always')) }
const declined = (s, n, id, command, folder = 'Documents/invoices') => word(s, n, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'declined', commandDigest: runDigest(id, folder, command) },
  person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }))
const pressed = (s, n, id, command, folder = 'Documents/invoices') => word(s, n, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'once', commandDigest: runDigest(id, folder, command) },
  person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }))
const KNOWS_WRITES = { unasked: true, run: { unaskedWrites: true } }

test('at Run without asking a command that changes files, a script or a wrapper runs unasked with write to its folder and no network, while deleting, sending, system changes and claude still ask', async () => {
  const w = world(), s = await sealed(w, { wall: { holds: true, network: { holds: true } }, before: always })
  try {
    await joined(s, KNOWS_WRITES)
    let n = 2
    for (const command of ['touch new.txt', 'python3 tidy.py', 'nice mkdir drafts']) {
      const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
      assert.equal((await runAsk(s, n, { id, command })).ran?.by, 'level', command)
      const profile = s.fake.calls.at(-1).args[1]
      assert.deepEqual(writesOf(profile), [w.inv], `${command}: the folder it runs in, for writing, and nothing else`)
      assert.ok(/\(deny network\*\)/.test(profile), `${command}: no network`)
      n++
    }
    for (const [command, asks] of [['rm notes.txt', 'deletes'], ['nice rm notes.txt', 'deletes'], ['env find . -delete', 'deletes'], ['curl -o page.html https://example.com/', 'sends'], ['nohup curl https://example.com/', 'sends'],
      ['defaults write x y', 'changes'], ['claude -p hi', 'claude'], ['xargs claude', 'claude']]) {
      const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
      assert.deepEqual(await runAsk(s, n, { id, command }), { n, asked: { id, kind: null, asks } }, command)
      assert.deepEqual(await declined(s, n + 100, id, command), { n: n + 100, ok: true })
      n++
    }
    assert.equal(s.fake.calls.length, 3, 'only the three ran')
  } finally { await cleanup(s, w) }
})

test('the two lower levels run nothing that changes files without her press and give no write unasked', async () => {
  const kinds = (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt'] }, new Date(AT).toISOString())) }
  for (const before of [switchedOn, kinds]) {
    const w = world(), s = await sealed(w, { wall: { holds: true, network: { holds: true } }, before })
    try {
      await joined(s, KNOWS_WRITES)
      let n = 2
      for (const [command, asks] of [['touch new.txt', 'writes'], ['python3 tidy.py', 'script'], ['env ls', 'runsAnother']]) {
        const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
        assert.deepEqual(await runAsk(s, n, { id, command }), { n, asked: { id, kind: null, asks } }, command)
        assert.deepEqual(await declined(s, n + 100, id, command), { n: n + 100, ok: true })
        n++
      }
      for (const command of ['ls -la', ...(before === kinds ? ['sort notes.txt'] : [])]) {
        assert.equal((await runAsk(s, n, { id: `ra-${String(n).padStart(2, '0').repeat(16)}`, command })).ran?.by, 'level', command)
        assert.deepEqual(writesOf(s.fake.calls.at(-1).args[1]), [], `${command} writes nowhere`)
        n++
      }
    } finally { await cleanup(s, w) }
  }
})

test('a command that sends is given the network on her press alone, reading only the folder it may write, and only where the wall given the network held and her computer knows it', async () => {
  const receipts = (w) => (url) => { switchedOn(url); fs.mkdirSync(path.join(w.home, 'Documents', 'receipts'), { recursive: true })
    changeEntry(url, (e) => { e.allowed.push({ folder: 'Documents/receipts', kind: 'always', at: new Date(AT).toISOString() }) }) }
  const download = 'curl -o page.html https://example.com/'
  for (const [what, wall, more, network] of [['the wall given the network held', { holds: true, network: { holds: true } }, KNOWS_WRITES, true],
    ['it did not hold', { holds: true, network: { holds: false, why: 'x' } }, KNOWS_WRITES, false], ['her computer is older', { holds: true, network: { holds: true } }, { unasked: true }, false]]) {
    const w = world(), s = await sealed(w, { wall, before: receipts(w) })
    try {
      await joined(s, more)
      assert.deepEqual(await runAsk(s, 2, { command: download }), { n: 2, asked: { id: ASK, kind: null, asks: 'sends' } }, `${what}: asked`)
      await waitFor('reported', () => s.door.reports.at(-1)?.runAsk)
      assert.equal(s.door.reports.at(-1).run.net, more.run ? network : undefined, `${what}: the report says whether her press gives it the network`)
      assert.equal((await pressed(s, 3, ASK, download)).ran?.by, 'press', what)
      const profile = s.fake.calls.at(-1).args[1]
      assert.equal(/\(deny network\*\)/.test(profile), !network, `${what}: the network ${network ? 'given' : 'not given'}`)
      assert.equal(/\(allow network-outbound/.test(profile), network, what)
      assert.deepEqual(writesOf(profile), [w.inv], `${what}: the press's write to its folder`)
      assert.deepEqual(readsOf(profile), network ? [] : [path.join(w.home, 'Documents', 'receipts')], `${what}: ${network ? 'no other folder of hers read' : 'the other folders read as before'}`)
    } finally { await cleanup(s, w) }
  }
})

test('a computer that does not say it knows the highest level changes files has every always-asked command asked there, one that creates or changes files said as one that deletes', async () => {
  const w = world(), s = await sealed(w, { wall: { holds: true, network: { holds: true } }, before: always })
  try {
    await joined(s, { unasked: true })
    let n = 2
    for (const [command, asks] of [['touch new.txt', 'deletes'], ['python3 tidy.py', 'script'], ['env ls', 'runsAnother']]) {
      const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
      assert.deepEqual(await runAsk(s, n, { id, command }), { n, asked: { id, kind: null, asks } }, command)
      await waitFor('reported', () => s.door.reports.at(-1)?.runAsk?.id === id)
      assert.equal(s.door.reports.at(-1).runAsk.asks, asks, `${command}: reported in a word that computer reads`)
      assert.deepEqual(await declined(s, n + 100, id, command), { n: n + 100, ok: true })
      n++
    }
    assert.equal(s.fake.calls.length, 0, 'nothing ran')
  } finally { await cleanup(s, w) }
})

test('git and pip3 install are refused before any ask with the sentence that names a task for a new session, at the start, at the kinds she chose and under allow everything kept always, and nothing runs', async () => {
  const levels = { start: (url) => switchedOn(url), kinds: (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['git status'] }, new Date(AT).toISOString())) },
    always: (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'an-earlier-run', did: () => {} }).setLevel('always')) } }
  for (const [level, before] of Object.entries(levels)) {
    const w = world(), s = await sealed(w, { before })
    try {
      await joined(s, { unasked: true })
      let n = 2
      for (const [command, word] of [['git status', 'git'], ['git log --oneline', 'git'], ['pip3 install six', 'pip3']]) {
        const id = `ra-${String(n).padStart(2, '0').repeat(16)}`
        assert.deepEqual(await runAsk(s, n, { id, command }), { n, refused: RUN_REFUSED_SAYS.walled(word), why: 'walled' }, `${level}: ${command}`)
        n++
      }
      assert.equal(s.fake.calls.length, 0, `${level}: nothing ran`)
      await waitFor('reported', () => s.door.reports.at(-1)?.lately?.filter((l) => l.did === 'run-refused').length === 3)
      assert.equal(s.door.reports.at(-1).runAsk, undefined, `${level}: nothing asked`)
      assert.ok('asked' in await runAsk(s, n, { id: ASK2, command: 'sort notes.txt' }) || s.fake.calls.length === 1, `${level}: a program not on the table is classed as before`)
    } finally { await cleanup(s, w) }
  }
})

test('lowering to the start forgets every kind she allowed always, from her page, at the terminal and when an hour of allow everything ran out, so a kind asks again, also after another kind is allowed', async () => {
  const keeps = (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt', 'date'] }, new Date(AT).toISOString())) }
  const lvl = (s, level) => orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
  const kindPress = (s, id, command) => orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'kind', commandDigest: runDigest(id, 'Documents/invoices', command) }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
  const w = world(), s = await sealed(w, { before: keeps })
  try {
    await joined(s)
    assert.deepEqual(await word(s, 2, lvl(s, 'ask')), { n: 2, ok: true })
    assert.deepEqual([runAt(s.url, PERSON).level, runAt(s.url, PERSON).kinds], ['ask', []], 'every kind forgotten, sealed')
    assert.deepEqual(await runAsk(s, 3, { command: 'sort notes.txt' }), { n: 3, asked: { id: ASK, kind: 'sort notes.txt', asks: null } }, 'a kind allowed before asks again')
    assert.deepEqual(await word(s, 4, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'declined', commandDigest: runDigest(ASK, 'Documents/invoices', 'sort notes.txt') }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })), { n: 4, ok: true })
    await runAsk(s, 5, { id: ASK2, command: 'date' })
    assert.equal((await word(s, 6, kindPress(s, ASK2, 'date'))).ran?.by, 'press')
    assert.deepEqual([runAt(s.url, PERSON).level, runAt(s.url, PERSON).kinds], ['kind', ['date']], 'Always allow of another kind keeps that one alone')
    const third = `ra-${'aa'.repeat(16)}`
    assert.deepEqual(await runAsk(s, 7, { id: third, command: 'sort notes.txt' }), { n: 7, asked: { id: third, kind: 'sort notes.txt', asks: null } }, 'and the kind forgotten never comes back by itself')
    await waitFor('reported', () => s.door.reports.at(-1)?.runAsk?.id === third)
    assert.deepEqual(s.door.reports.at(-1).run.kinds, ['date'])
  } finally { await cleanup(s, w) }
  const w2 = world()
  process.env.XDG_CONFIG_HOME = w2.config
  const host = 'http://127.0.0.1:9'
  try {
    changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
    keeps(host)
    const giving = runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'tok', now: () => AT, did: () => {} })
    assert.ok(giving.setLevel('everything'))
    assert.deepEqual([runAt(host, PERSON).level, giving.kinds()], ['everything', ['sort notes.txt', 'date']], 'allow everything keeps them, not in use')
    assert.ok(giving.setLevel('kind'))
    assert.deepEqual(giving.kinds(), ['sort notes.txt', 'date'], 'and lowering from it to the kinds she chose uses them again')
    assert.ok(giving.setLevel('ask'))
    assert.deepEqual([runAt(host, PERSON).kinds, giving.kinds()], [[], []], 'at the terminal too')
    keeps(host)
    const later = runGiving({ host, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'another-run', now: () => AT, did: () => {} })
    assert.ok(giving.setLevel('everything'))
    assert.deepEqual([later.level(), later.kinds()], ['ask', []], 'an hour of allow everything that ran out reads as the start, with no kind')
  } finally { fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test('her page takes back one kind by its digest as it comes, her level as it was, the same command then asks, and an order naming no kind kept, the kind itself, a raise, both or neither adds nothing', async () => {
  const keeps = (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt', 'date'] }, new Date(AT).toISOString())) }
  const lvl = (s, args) => orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, ...args }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
  const w = world(), s = await sealed(w, { before: keeps })
  try {
    await joined(s)
    assert.equal((await runAsk(s, 2, { command: 'sort notes.txt' })).ran?.by, 'level', 'a kind kept runs unasked')
    await waitFor('the kinds reported', () => s.door.reports.at(-1)?.lately?.some((l) => l.did === 'ran'))
    assert.deepEqual(s.door.reports.at(-1).run.kinds, ['sort notes.txt', 'date'])
    const kept = () => [runAt(s.url, PERSON).on, runAt(s.url, PERSON).level, runAt(s.url, PERSON).kinds]
    let n = 3
    for (const args of [{ kindDigest: runKindDigest('rm notes.txt') }, { kindDigest: runKindDigest('sort notes.txt'), level: 'kind' }, { kindDigest: runKindDigest('sort notes.txt'), level: 'ask' },
      { level: 'everything' }, {}, { kind: 'curl x' }, { kinds: ['curl x'] }]) {
      const said = await word(s, n++, lvl(s, args))
      assert.ok(said.ok === true || said.refused === WORD_SAYS.notARun, JSON.stringify(said))
      assert.deepEqual(kept(), [true, 'kind', ['sort notes.txt', 'date']], `nothing added, nothing taken: ${JSON.stringify(args)}`)
    }
    const order = lvl(s, { kindDigest: runKindDigest('sort notes.txt') })
    assert.deepEqual(await word(s, n, { ...order, stamp: { ...order.stamp, sig: 'x' } }), { n, ok: true }, 'it only closes, so it needs no proof')
    n++
    assert.deepEqual(kept(), [true, 'kind', ['date']], 'that one kind taken back, sealed, her level as it was')
    assert.ok(s.said.includes(COMMAND_SAYS.kindTakenBack('sort notes.txt')), 'said at the terminal')
    assert.deepEqual(await runAsk(s, n, { id: ASK2, command: 'sort notes.txt' }), { n, asked: { id: ASK2, kind: 'sort notes.txt', asks: null } }, 'and the same command asks again at once')
    await waitFor('the kind gone from the report', () => s.door.reports.at(-1)?.runAsk)
    assert.deepEqual(s.door.reports.at(-1).run.kinds, ['date'])
    assert.equal(s.fake.calls.length, 1, 'only the first ran')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await sealed(w2, { before: keeps })
  try {
    await joined(s2, { here: undefined })
    assert.ok('asked' in await runAsk(s2, 2, { command: 'sort notes.txt' }), 'where this machine\'s own word does not count a kind is not in force')
    await waitFor('reported', () => s2.door.reports.at(-1)?.runAsk)
    assert.ok(!('kinds' in s2.door.reports.at(-1).run), 'nor said')
  } finally { await cleanup(s2, w2) }
})

test('a kind past its bounds is never kept: her press that would keep one more than the most, or one too long to list, is refused, nothing runs, and the kinds stay as they were', async () => {
  const most = Array.from({ length: RUN_KINDS_MOST }, (_, i) => `cat n${i}.txt`)
  const full = (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: most }, new Date(AT).toISOString())) }
  const w = world(), s = await sealed(w, { before: full })
  try {
    await joined(s)
    await runAsk(s, 2, { command: 'sort notes.txt' })
    const digest = runDigest(ASK, 'Documents/invoices', 'sort notes.txt')
    assert.deepEqual(await word(s, 3, press(s, { answer: 'kind', commandDigest: digest })), { n: 3, refused: COMMAND_SAYS.kindNotKept })
    assert.deepEqual([runAt(s.url, PERSON).kinds, s.fake.calls.length], [most, 0])
    assert.equal((await word(s, 4, press(s, { commandDigest: digest }))).ran?.by, 'press', 'once still runs it, the ask still waiting')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await sealed(w2, { before: switchedOn })
  try {
    await joined(s2)
    const long = `sort ${'x'.repeat(RUN_KIND_CHARS)}`
    await runAsk(s2, 2, { command: long })
    assert.deepEqual(await word(s2, 3, press(s2, { answer: 'kind', commandDigest: runDigest(ASK, 'Documents/invoices', long) })), { n: 3, refused: COMMAND_SAYS.kindNotKept })
    assert.deepEqual([runAt(s2.url, PERSON).kinds, s2.fake.calls.length], [[], 0])
  } finally { await cleanup(s2, w2) }
})

test('a file given another name after the folder was looked through, a name inside for a file outside or a name outside for a file inside, is denied by its path in the next command\'s profile', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  try {
    await joined(s)
    await runAsk(s, 2)
    assert.equal((await word(s, 3, press(s, { answer: 'kind' }))).ran.by, 'press')
    const first = s.fake.calls[0].args[1], inside = path.join(w.inv, 'sub', 'x-copy.txt'), linked = path.join(w.inv, 'b.pdf')
    assert.ok(!first.includes(`(literal "${inside}")`) && !first.includes(`(literal "${linked}")`))
    fs.linkSync(path.join(w.top, 'outside', 'x.txt'), inside)
    fs.linkSync(linked, path.join(w.top, 'outside', 'b-elsewhere.pdf'))
    assert.equal((await runAsk(s, 4, { id: ASK2 })).ran.by, 'level')
    const next = s.fake.calls[1].args[1]
    for (const file of [inside, linked]) assert.ok(next.includes(`(deny file-read* file-write* (literal "${file}"))`), file)
  } finally { await cleanup(s, w) }
})

test('with the wall a press the kernel did not sign is refused on this computer and runs nothing, and a command always asked is asked again under allow everything', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  try {
    await joined(s)
    await runAsk(s, 2)
    const other = crypto.generateKeyPairSync('ed25519').privateKey
    const forged = orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', 'ls') }, person: PERSON, privateKey: other, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 3, forged), { n: 3, refused: WORD_SAYS.unsigned })
    assert.deepEqual(await word(s, 4, { ...press(s), stamp: { ...press(s).stamp, sig: 'x' } }), { n: 4, refused: WORD_SAYS.unsigned })
    assert.equal(s.fake.calls.length, 0, 'nothing started')
    assert.deepEqual(await word(s, 5, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'declined', commandDigest: runDigest(ASK, 'Documents/invoices', 'ls') }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })), { n: 5, ok: true })
    const token = readState()[s.url].running.token
    assert.ok(changeAs(s.url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: s.clock.at + 600_000, lasts: token }, new Date(s.clock.at).toISOString())))
    assert.equal((await runAsk(s, 6, { id: ASK2 })).ran?.by, 'level', 'a plain command runs unasked under allow everything')
    for (const [n, command] of [[7, 'rm notes.txt'], [8, 'rm notes.txt']]) {
      const id = `ra-${String(n).repeat(32)}`
      assert.deepEqual(await runAsk(s, n, { id, command }), { n, asked: { id, kind: null, asks: 'deletes' } }, `asked every time: ${n}`)
      assert.deepEqual(await word(s, n + 10, orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: id, answer: 'declined', commandDigest: runDigest(id, 'Documents/invoices', command) }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })), { n: n + 10, ok: true })
    }
    assert.equal(s.fake.calls.length, 1, 'only the plain command ran')
  } finally { await cleanup(s, w) }
})

test('Turn off is obeyed as it comes: the ask waiting dropped, commands off and kept off, and the next ask refused; her page only lowers the level, a raise refused', async () => {
  const w = world(), s = await sealed(w, { wall: { holds: true }, before: (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => { e.run = { ...e.run } }) } })
  try {
    await joined(s)
    const lvl = (level) => orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 2, lvl('kind')), { n: 2, refused: RUN_SAYS.raise })
    await runAsk(s, 3)
    const off = orderOf({ args: { verb: 'machine-run-off', machine: MACHINE }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 4, { ...off, stamp: { ...off.stamp, sig: 'x' } }), { n: 4, ok: true }, 'it only closes, so it needs no proof')
    assert.equal(runAt(s.url, PERSON).on, false)
    assert.deepEqual(await word(s, 5, press(s)), { n: 5, refused: RUN_SAYS.off }, 'a press after off is refused as commands off')
    assert.deepEqual(await runAsk(s, 6, { id: ASK2 }), { n: 6, refused: RUN_SAYS.off })
    assert.equal(s.fake.calls.length, 0)
  } finally { await cleanup(s, w) }
})

test('commands switched off in the kept file are obeyed by her press and by her answer at the terminal as they come, before the file is watched again, and nothing runs', async () => {
  for (const by of ['press', 'here']) {
    const w = world()
    let seen = null, answer
    const s = await sealed(w, { before: switchedOn, held: { settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 600_000 },
      asker: { folder: async () => null, run: (view) => { seen = view; return new Promise((r) => { answer = r }) } } } })
    try {
      await joined(s)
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
  const w = world(), s = await sealed(w, { before: switchedOn, held: { run: { spawn: () => { throw new Error('not started') }, killGroup: () => {}, starts: async () => ({ holds: true }) } } })
  try {
    await joined(s)
    await runAsk(s, 2)
    assert.ok((await word(s, 3, press(s))).refused)
    assert.deepEqual(await runAsk(s, 4, { id: ASK2 }), { n: 4, asked: { id: ASK2, kind: 'ls', asks: null } })
  } finally { await cleanup(s, w) }
})

test('a press whose order could not be kept as seen is refused and runs nothing, so it can never be obeyed twice', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn })
  const kept = path.join(w.config, 'atelier')
  try {
    await joined(s)
    await runAsk(s, 2)
    fs.chmodSync(kept, 0o500)
    const r = await word(s, 3, press(s))
    fs.chmodSync(kept, 0o700)
    assert.deepEqual(r, { n: 3, refused: COMMAND_SAYS.notKept })
    assert.equal(s.fake.calls.length, 0)
  } finally { fs.chmodSync(kept, 0o700); await cleanup(s, w) }
})

test('a joining\'s end stops the command running by its group and drops the ask held, and a result that comes after it is said here and kept in the log, never sent on another joining', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn, script: () => {} })
  try {
    await joined(s)
    await runAsk(s, 2)
    s.end.send({ n: 3, runWord: press(s) })
    await waitFor('the command started', () => s.fake.calls.length === 1)
    s.door.apart()
    await waitFor('its group ended', () => s.fake.groups.some(([pid, sig]) => pid === s.fake.calls[0].child.pid && sig === 'SIGTERM'))
    s.fake.calls[0].child.end(null, 'SIGTERM')
    await waitFor('said here', () => s.said.includes(COMMAND_SAYS.resultUnsent('ls')))
    assert.ok(logLines().some((l) => l.did === 'run-stopped' && l.command === 'ls'), 'kept in the log')
  } finally { await cleanup(s, w) }
  const w2 = world(), s2 = await sealed(w2, { before: switchedOn })
  try {
    await joined(s2)
    await runAsk(s2, 2)
    s2.door.apart()
    await waitFor('the ask dropped', () => s2.door.reports.at(-1) && !s2.door.reports.at(-1).runAsk && s2.door.reports.some((r) => r.runAsk))
  } finally { await cleanup(s2, w2) }
})

test('Don\'t run is obeyed as it comes and its line kept, and a stop ends the command running by its process group', async () => {
  const w = world(), s = await sealed(w, { before: switchedOn, script: () => {} })
  try {
    await joined(s)
    await runAsk(s, 2)
    assert.deepEqual(await word(s, 3, press(s, { answer: 'declined', commandDigest: 'e'.repeat(64) })), { n: 3, ok: true })
    assert.ok(logLines().some((l) => l.did === 'run-declined' && l.command === 'ls'))
    await runAsk(s, 4, { id: ASK2 })
    s.end.send({ n: 5, runWord: orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK2, answer: 'once', commandDigest: runDigest(ASK2, 'Documents/invoices', 'ls') }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() }) })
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

test('at the terminal the ask shows the command whole, Don\'t run first, how many files are closed to it, and her answer there runs it and goes up as the machine\'s own word', async () => {
  const w = world()
  fs.linkSync(path.join(w.inv, 'a.pdf'), path.join(w.home, 'Documents', 'a-copy.pdf'))
  let seen = null, answer
  const s = await sealed(w, { before: switchedOn, held: { asker: { folder: async () => null, run: (view) => { seen = view; return new Promise((r) => { answer = r }) } } } })
  try {
    await joined(s)
    await runAsk(s, 2)
    await waitFor('asked at the terminal', () => !!seen)
    assert.equal(seen.command, 'ls')
    assert.equal(seen.here, true)
    assert.deepEqual(seen.notes, [RUN_MAY_CHANGE, COMMAND_SAYS.closed(1)], 'in a folder she gave, that it may change files there, then the files closed to it')
    answer('once')
    const up = await s.end.next()
    assert.deepEqual({ ...up.here.run, result: { ...up.here.run.result, ms: 0 } }, { ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents/invoices', 'ls'),
      result: { exit: 0, ended: 'exit', output: '', hidden: 0, cut: false, ms: 0, by: 'here' } })
    assert.ok(s.fake.calls[0].args[1].includes(`(deny file-read* file-write* (literal "${path.join(w.inv, 'a.pdf')}"))`))
  } finally { await cleanup(s, w) }
  const lines = [], ui = { one: async (q) => { lines.push(q); return 0 }, note: () => {} }
  assert.equal(await terminalAsker(ui).run({ agent: 'Bayard', command: 'df -h', folder: null, why: 'your disk', kind: 'df -h', asks: null, asksSaid: null, here: true, notes: [] }), 'no')
  assert.deepEqual([lines[0].choices, lines[0].quoted[0], lines[0].wholeQuoted, lines[0].whole], [["Don't run", 'Run once', 'Always allow df -h'], 'df -h', true, true])
  assert.equal(TERMINAL_SAYS.runIn(null), 'in an empty folder of its own')
})

test('on a joining that is not sealed nothing of a run is offered, and a run frame there is not known', async () => {
  const { line } = await import('./connect-world.js')
  const w = world()
  const h = await line(w, { held: { run: { spawn: fakeSpawn().spawn, killGroup: () => {}, starts: async () => ({ holds: true }) } } })
  try {
    assert.deepEqual(h.joined.hello.can, ['chats'])
    const r = await h.host.send({ run: { id: ASK, command: 'ls', folder: null, why: 'x' } })
    assert.ok(r.refused)
  } finally { await h.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* Her level set to Run as me, with no wall, as her typing this computer's name for it at a terminal does it. */
const asMe = (url) => { switchedOn(url); assert.ok(runGiving({ host: url, person: PERSON, name: NAME, wall: { holds: true }, token: () => 'an-earlier-run', did: () => {} }).setLevel('unwalled')) }
/* Her computer on the joining now knows the level and takes this machine's own word. */
const KNOWS_UNWALLED = { unasked: true, ownWord: true, run: { unaskedWrites: true, unwalled: true } }
const HER_SHELL = '/bin/zsh', HER_ENV = { PATH: '/opt/homebrew/bin:/usr/bin:/bin', HOME: '/Users/ana' }
const asHerHeld = (w) => ({ chats: { root: w.root, env: HER_ENV, shell: () => HER_SHELL } })
const idOf = (n) => `ra-${String(n).padStart(2, '0').repeat(16)}`

test('Run as me, with no wall is set only by this computer\'s name typed at its terminal: Full access or its own choice, never another word, a hand edit, a frame or her page, and a record sealed before it still reads', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'http://127.0.0.1:9', at = new Date(AT).toISOString()
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON })
  const giving = (holds) => givingAt({ host, person: PERSON, ctx: { system: 'darwin', home: w.home }, run: runGiving({ host, person: PERSON, name: NAME, wall: { holds }, token: () => 'tok', did: () => {} }) })
  const full = TERMINAL_SAYS.setupTitle(TERMINAL_SAYS.yourAgent)
  const fullUi = (typed) => ({ one: async (q) => (q.title === full ? q.choices.findIndex((c) => c.text?.startsWith(TERMINAL_SAYS.setups.full.name)) : 0), many: async ({ choices }) => choices.map(() => false),
    line: async () => typed, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  const label = (c) => c?.text ?? c
  const lastPlain = (q) => q.choices.map(label).findLastIndex((c) => c !== TERMINAL_SAYS.whatMeans)
  const eachUi = (typed) => ({ one: async (q) => (q.title === full ? q.choices.findIndex((c) => label(c)?.startsWith(TERMINAL_SAYS.setups.each.name)) : q.title === TERMINAL_SAYS.runs ? q.choices.indexOf(TERMINAL_SAYS.runsAsMe) : lastPlain(q)),
    many: async ({ choices }) => choices.map(() => false), line: async () => typed, note: () => {}, done: () => {}, print: () => {}, heading: () => {} })
  try {
    for (const holds of [true, false]) {
      changeEntry(host, (e) => { delete e.run })
      await setupAt(fullUi('MacBook'), { cwd: w.home, system: 'darwin' })(giving(holds), new AbortController().signal)
      assert.equal(runAt(host, PERSON).on, false, `Full access, another word typed, wall ${holds}`)
      await setupAt(fullUi(NAME), { cwd: w.home, system: 'darwin' })(giving(holds), new AbortController().signal)
      assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'unwalled'], `Full access with the name, wall ${holds}`)
    }
    changeEntry(host, (e) => { delete e.run })
    await setupAt(eachUi('MacBook'), { cwd: w.home, system: 'darwin' })(giving(true), new AbortController().signal)
    assert.equal(runAt(host, PERSON).on, false, 'chosen alone, another word typed')
    await setupAt(eachUi(NAME), { cwd: w.home, system: 'darwin' })(giving(true), new AbortController().signal)
    assert.deepEqual([runAt(host, PERSON).on, runAt(host, PERSON).level], [true, 'unwalled'], 'chosen alone with the name')

    const sealedAlways = (() => { changeEntry(host, (e) => { delete e.run }); switchedOn(host); changeAs(host, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: null, lasts: null, always: true }, at)); return readState()[host].run })()
    assert.deepEqual([runAt(host, PERSON).level, runAt(host, PERSON).always], ['everything', true], 'a record sealed as before still reads whole')
    changeEntry(host, (e) => { e.run = { ...sealedAlways, level: 'unwalled', always: undefined } })
    assert.equal(runAt(host, PERSON).on, false, 'a sealed record raised by hand reads as off')
    changeEntry(host, (e) => { e.run = { on: true, level: 'unwalled', kinds: [], until: null, lasts: null, at, seal: 'a'.repeat(64) } })
    assert.equal(runAt(host, PERSON).on, false, 'a record with a seal of no key reads as off')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }

  const w2 = world(), s = await sealed(w2, { before: (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'everything', until: null, lasts: null, always: true }, new Date(AT).toISOString())) }, held: asHerHeld(w2) })
  try {
    await joined(s, KNOWS_UNWALLED)
    const raised = orderOf({ args: { verb: 'machine-run-level', machine: MACHINE, level: 'unwalled' }, person: PERSON, privateKey: OURS, at: new Date(s.clock.at).toISOString() })
    assert.deepEqual(await word(s, 2, raised), { n: 2, refused: WORD_SAYS.notARun }, 'a frame or her page never names it')
    assert.equal(runAt(s.url, PERSON).level, 'everything')
  } finally { await cleanup(s, w2) }
})

test('only at Run as me, with no wall does a command start outside the wall, through her login shell with her environment: at every level below it under sandbox-exec, as the one function that decides says for every class', async () => {
  const at = { system: 'darwin', home: '/Users/ana', given: ['Documents/invoices'], folder: 'Documents/invoices', most: 2000 }
  for (const level of RUN_LEVELS)
    for (const pressed of [false, true])
      for (const command of ['ls', 'touch x', 'curl https://example.com/', 'rm x', 'pip3 list', 'python3 x.py', 'sort notes.txt']) {
        const given = runGiven(runClass(command, { ...at, ...(level === 'unwalled' ? { unwalled: true } : {}) }), at, { pressed, level, kinds: ['sort notes.txt'], reads: true, writes: true, network: true })
        assert.equal(given?.unwalled === true, level === 'unwalled' && given !== null, `${level} ${pressed} ${command}`)
      }
  const below = [['ask', switchedOn], ['kind', (url) => { switchedOn(url); changeAs(url, PERSON, { gives: true }, (e) => runChanged(e, PERSON, { level: 'kind', kinds: ['sort notes.txt'] }, new Date(AT).toISOString())) }], ['everything', always]]
  for (const [level, before] of below) {
    const w = world(), s = await sealed(w, { wall: { holds: true, network: { holds: true } }, before, held: asHerHeld(w) })
    try {
      assert.ok(!(await joined(s, KNOWS_UNWALLED)).hello.can.includes('run-unwalled'), `${level}: said only while that level is in force`)
      assert.equal((await runAsk(s, 2, { id: idOf(2), command: level === 'kind' ? 'sort notes.txt' : 'ls -la' })).ran?.by, 'level', level)
      assert.deepEqual(await runAsk(s, 3, { id: idOf(3), command: 'touch x' }).then((r) => (r.ran ? 'ran' : 'asked')), level === 'everything' ? 'ran' : 'asked')
      if (level !== 'everything') assert.ok((await pressed(s, 4, idOf(3), 'touch x')).ran, `${level}: her press`)
      assert.ok(s.fake.calls.length > 0 && s.fake.calls.every((c) => c.file === SANDBOX), `${level}: every command under sandbox-exec`)
    } finally { await cleanup(s, w) }
  }
  const w = world(), s = await sealed(w, { wall: { holds: true, network: { holds: true } }, before: asMe, held: asHerHeld(w) })
  try {
    await joined(s, KNOWS_UNWALLED)
    assert.equal((await runAsk(s, 2, { id: idOf(2), command: 'git status' })).ran?.by, 'level')
    const call = s.fake.calls.at(-1)
    assert.deepEqual([call.file, call.args], [HER_SHELL, ['-l', '-c', AS_HER, '/bin/sh', '-c', 'git status']], 'through her login shell, outside the wall')
    assert.deepEqual([call.options.cwd, call.options.env], [w.inv, HER_ENV], 'in the folder she gave, with her environment')
  } finally { await cleanup(s, w) }
})

test('at Run as me, with no wall a command that deletes, changes the system or hides what it runs is asked, a refused program is refused, and where the wall does not hold nothing runs once she lowers it', async () => {
  for (const holds of [true, false]) {
    const w = world(), s = await sealed(w, { wall: { holds }, before: asMe, held: asHerHeld(w) })
    try {
      const hello = (await joined(s, KNOWS_UNWALLED)).hello
      assert.ok(hello.can.includes('run-unwalled') && hello.on.includes('run'), JSON.stringify(hello))
      if (!holds) assert.deepEqual(hello.cannot, ['run'], 'beside cannot run where the wall does not hold')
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
      const after = await runAsk(s, n, { id: idOf(n), command: 'ls -la' })
      if (holds) assert.equal(s.fake.calls.at(-1).file, SANDBOX, 'lowered, under the wall again')
      else assert.deepEqual(after, { n, refused: MACHINE_CANNOT_SAYS.run }, 'lowered where the wall does not hold, nothing runs')
    } finally { await cleanup(s, w) }
  }
})

test('a computer that does not say it knows Run as me, with no wall, or takes not this machine\'s own word, has it held as the start: no run-unwalled in the hello and nothing run outside the wall', async () => {
  for (const [holds, more] of [[true, { unasked: true, ownWord: true, run: { unaskedWrites: true } }], [true, { unasked: true, run: { unaskedWrites: true, unwalled: true } }], [false, { unasked: true, ownWord: true }]]) {
    const w = world(), s = await sealed(w, { wall: { holds }, before: asMe, held: asHerHeld(w) })
    try {
      const hello = (await joined(s, more)).hello
      assert.ok(!(hello.can ?? []).includes('run-unwalled'), JSON.stringify([more, hello]))
      const r = await runAsk(s, 2, { id: idOf(2), command: 'git status' })
      assert.ok(r.refused, JSON.stringify(r))
      const ls = await runAsk(s, 3, { id: idOf(3), command: 'ls -la' })
      assert.ok(holds ? ls.ran && s.fake.calls.every((c) => c.file === SANDBOX) : ls.refused === MACHINE_CANNOT_SAYS.run, JSON.stringify(ls))
    } finally { await cleanup(s, w) }
  }
})
