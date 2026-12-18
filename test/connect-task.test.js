// atelier connect's tasks (connect-task.js, wired in connect-line.js): a new Claude Code session started on this machine,
// as her, in a folder she gave, on the sealed line alone and only where her computer handed a task's bounds, only while
// she switched tasks on by typing this computer's name at a terminal here, each task waiting for her press unless her
// standing word starts it on a message of hers. A fake `claude` on a PATH that holds nothing else plays Claude Code
// (fake-claude.js: its arguments, standard input and folder recorded, its answer or its silence as the plan says), started
// only through the spawn a test hands in, which refuses any other program; the machines' door, ssh and the kernel's key
// are stand-ins (machine-door.js), and every environment handed in is a fixture's (connect-world.js fixtureEnv). Nothing
// here runs the real claude.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn as nodeSpawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import * as M from '../machine.js'
import * as L from '../limits.js'
import { holdLine } from '../connect-line.js'
import { tasksGiving } from '../connect-task.js'
import { FIXTURE_HOME } from '../connect-home.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { changeEntry, changeAs, allowIn, readState, statePath, sealKeyPath } from '../connect-state.js'
import * as state from '../connect-state.js'
import { orderOf, within, messageStampOf, ticketStampOf } from './connect-host.js'
import { PERSON, MACHINE, OURS, OURS_PEM, CHAT_BOUNDS, AT, world, fixtureEnv } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { fakeClaude } from './fake-claude.js'
import { fakeSpawn } from './fake-spawn.js'
import { AWS_SAMPLE } from './secret-samples.js'
import { dialogAsker } from '../connect-dialog.js'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

const adapter = await import('../connect-task-claude.js').catch(() => ({}))

const TBOUNDS = { taskChars: 2000, answerChars: 4000, pressWaitMs: 3000, runMs: 5000, warrantMs: 1_800_000 }
const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook', HER_CHAT = 'chat:5c2b8d'
const TASK = 'Find a free hour on Thursday afternoon in my calendars and hold it for the review.'
const ID = `tq-${'a'.repeat(32)}`
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const records = (w) => (fs.existsSync(w.record) ? fs.readFileSync(w.record, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [])
/* The runs of claude that were a task's session: every run but the version's. */
const sessions = (w) => records(w).filter((r) => Array.isArray(r.args))
const signals = (w) => (fs.existsSync(w.signals) ? fs.readFileSync(w.signals, 'utf8').trim().split('\n') : [])
const clean = (w) => fs.rmSync(w.top, { recursive: true, force: true })
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(ok, what) {
  for (let i = 0; i < 250; i++) { if (ok()) return; await pause(20) }
  assert.fail(`${what} did not come`)
}

/* The spawn of a test: only the fake claude of `w` is started; any other program is refused before it starts. */
function claudeSpawnOf(w) {
  const fake = path.join(w.bin, 'claude'), shell = path.join(w.top, 'shell', 'zsh'), started = [], refused = []
  const spawn = (file, args, options) => {
    if (file !== fake && file !== shell) { refused.push(file); throw new Error(`${file} is not the fake claude`) }
    started.push({ args, cwd: options.cwd, env: options.env })
    return nodeSpawn(file, args, options)
  }
  return { spawn, started, refused }
}
const claudeEnv = (w) => fixtureEnv({ HOME: w.home, XDG_CONFIG_HOME: w.config, [FIXTURE_HOME]: w.home, PATH: w.bin, FAKE_CLAUDE_PLAN: w.plan })

/* One joining's computer end: `send(frame)` numbers a frame from 2 and resolves with the answer of that number. */
function wired(end) {
  const got = new Map(), waiters = new Map()
  let n = 1, reading = null
  const pump = () => {
    if (reading || !waiters.size) return
    reading = end.next().then((u) => {
      reading = null
      const w = Number.isInteger(u?.n) ? waiters.get(u.n) : undefined
      if (w) { waiters.delete(u.n); w(u) } else if (Number.isInteger(u?.n)) got.set(u.n, u)
      pump()
    }, () => { reading = null })
  }
  const answer = (k) => within(new Promise((r) => { if (got.has(k)) { r(got.get(k)); got.delete(k) } else { waiters.set(k, r); pump() } }), `the answer to frame ${k}`)
  return { send: (frame) => { const k = ++n; end.send({ n: k, ...frame }); return answer(k) }, joined: (frame) => { end.send({ n: 1, ...frame }); return answer(1) } }
}
/* A run's wall that holds, so this machine's own word counts where her computer takes it. */
const walled = () => { const f = fakeSpawn(); return { spawn: f.spawn, killGroup: f.killGroup, starts: async () => ({ holds: true }) } }

/* One run of the sealed line whose computer joins it with a task's `bounds` (none: her computer does not offer tasks),
 * tasks switched on as her setup at a terminal switches them on unless `on` is false, and `given` folders always allowed;
 * `here`, this machine's own word counting (the wall holds, her computer takes it). */
async function taskLine(w, { bounds = TBOUNDS, on = true, given = ['code'], settings = {}, before = () => {}, here = false, wall = here, ownWord = false, asker = null, shell = null } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const machines = await machinesDoor({ key: OURS_PEM })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  changeEntry(machines.url, (e) => { e.machine = MACHINE; e.person = PERSON })
  keepLineSignin(machines.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: machines.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const now = new Date(AT).toISOString()
  changeEntry(machines.url, (e) => {
    if (on && state.tasksSwitchedOn) state.tasksSwitchedOn(e, now)
    for (const folder of given) allowIn(e, { folder, kind: 'always', at: now }, w.ctx)
  })
  before(machines.url)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const claude = claudeSpawnOf(w), said = [], ac = new AbortController(), clock = { at: AT + 30_000 }
  const done = holdLine({ host: machines.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: (t) => said.push(t), signal: ac.signal, now: () => clock.at, env: fixtureEnv({ HOME: w.home, XDG_CONFIG_HOME: w.config, [FIXTURE_HOME]: w.home, PATH: bin }),
    settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, ...settings }, chats: { root: w.root, env: claudeEnv(w), spawn: claude.spawn, shell: () => shell },
    ...(asker ? { asker } : {}), ...(wall ? { run: walled() } : here ? { run: { ...walled(), starts: async () => ({ holds: false }) } } : {}) })
  await machines.open()
  let line = null
  const j = machines.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() }))
  const end = await j.dialled()
  end.hostKey(hostKey)
  line = wired(end)
  const joined = await line.joined({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, chats: CHAT_BOUNDS, ...(bounds ? { task: bounds } : {}), ...(here ? { here: true } : {}), ...(ownWord ? { ownWord: true } : {}) } })
  const host = {
    url: machines.url,
    send: (frame) => line.send(frame),
    lastReport: () => machines.reports.at(-1),
    reportWhere: async (pred) => { await until(() => machines.reports.some(pred), 'a report'); return machines.reports.findLast(pred) },
  }
  const stop = async () => {
    ac.abort()
    const r = await within(done, 'the line ended')
    await machines.close()
    assert.deepEqual(claude.refused, [], 'no program but the fake claude was started')
    return r
  }
  return { host, said, joined, claude, clock, stop }
}
const giving = (l, o = {}) => l.host.send({ taskAsk: { id: ID, folder: 'code/calendar', task: TASK, ...o } })
/* Her press on the task her machine reports waiting, as the kernel signs her Profile page's op, `o` over its args. */
const pressOn = (l, o = {}) => {
  const ask = l.host.lastReport()?.taskAsk
  return orderOf({ args: { verb: 'machine-task-press', machine: MACHINE, ask: ask?.id ?? ID, answer: 'start', digest: ask ? M.taskDigest(ask.id, ask.folder, ask.text) : '', ...o }, person: PERSON, privateKey: OURS, at: new Date(l.clock.at).toISOString() })
}
/* Her word for tasks from her page, as the kernel signs a machine-task op, `args` its fields beside the verb and machine. */
const wordOf = (l, args) => orderOf({ args: { verb: 'machine-task', machine: MACHINE, ...args }, person: PERSON, privateKey: OURS, at: new Date(l.clock.at).toISOString() })
const givenOf = async (l) => { const a = await giving(l); await l.host.reportWhere((x) => !!x.taskAsk); return a }
const overOf = async (l) => (await l.host.send({ taskWait: ID })).taskOver
/* The kernel's stamp on a message of hers in her own chat, a minute before the line's clock, `o` over it. */
const hersAt = (l, o = {}) => messageStampOf({ privateKey: OURS, person: PERSON, chat: HER_CHAT, computer: COMPUTER, at: new Date(l.clock.at - 60_000).toISOString(), ...o })
/* The kernel's ticket for the task `a` on its warrant, stamped a moment before the line's clock, `o` over it. */
const ticketFor = (l, a, o = {}) => ticketStampOf({ privateKey: OURS, person: PERSON, chat: HER_CHAT, computer: COMPUTER, kind: M.TASK_WORD, warrant: a.warrant, ask: a.id, to: a.folder, words: a.task,
  at: new Date(l.clock.at - 1_000).toISOString(), ...o })
/* Her standing word for tasks set as her setup at a terminal sets it, lasting while the run that holds the line holds it. */
const standing = (l, level) => changeAs(l.host.url, PERSON, { gives: true }, (e) => state.tasksWordSet(e, PERSON, level, e.running?.token ?? null, new Date(l.clock.at).toISOString()))
/* The folder a task runs in, made in the home of `w`. */
const calendar = (w) => { const at = path.join(w.home, 'code', 'calendar'); fs.mkdirSync(at, { recursive: true }); return at }

test('the session is started with exactly -p, its output as json and its turns bounded: never a flag that widens its permission mode, a tool, a server, settings, or one that keeps it unsaved', () => {
  assert.equal(typeof adapter.taskArgs, 'function', 'connect-task-claude.js is there')
  assert.deepEqual([...adapter.taskArgs(L.TASK_MAX_TURNS)], ['-p', '--output-format', 'json', '--max-turns', String(L.TASK_MAX_TURNS)])
  assert.equal(adapter.taskWalled(adapter.taskArgs(7), 7), true)
  for (const more of [['--permission-mode', 'bypassPermissions'], ['--permission-mode', 'acceptEdits'], ['--permission-mode', 'dontAsk'], ['--dangerously-skip-permissions'], ['--allowedTools', 'Bash'],
    ['--no-session-persistence'], ['--settings', '{}'], ['--mcp-config', 'x.json']])
    assert.equal(adapter.taskWalled([...adapter.taskArgs(7), ...more], 7), false, more.join(' '))
})

/* A stand-in for her login shell, named zsh, in a folder of the test's own: it records how it was asked, then does what a
 * login shell does with -c, through /bin/sh. */
function fakeZsh(w) {
  const dir = path.join(w.top, 'shell'), file = path.join(dir, 'zsh')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(file, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${path.join(w.top, 'shell.txt')}'\n[ "$1" = -l ] && [ "$2" = -c ] || exit 9\nshift 2\nexec /bin/sh -c "$@"\n`, { mode: 0o755 })
  return file
}

test('her login shell starts the session, non-interactive, as `<shell> -l -c exec "$0" "$@" <claude> <its arguments>`, and a shell this program does not know, or none, starts claude directly with the same arguments', () => {
  const args = adapter.taskArgs(7), claude = '/opt/bin/claude'
  assert.deepEqual(adapter.startOf({ shell: '/bin/zsh', claude, args }), { file: '/bin/zsh', args: ['-l', '-c', 'exec "$0" "$@"', claude, ...args], through: 'shell' })
  assert.deepEqual(adapter.startOf({ shell: '/usr/local/bin/bash', claude, args }).args.slice(3), [claude, ...args])
  for (const shell of ['/usr/bin/fish', 'zsh', '', null, undefined, '/bin/sh'])
    assert.deepEqual(adapter.startOf({ shell, claude, args }), { file: claude, args: [...args], through: 'direct' }, String(shell))
})

test('where her computer hands no task bounds nothing of tasks is said, given or reported, and a task or a press is refused with nothing run', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const l = await taskLine(w, { bounds: null, before: (url) => state.logLine(url, 'task-answered', 'code/calendar', new Date(AT).toISOString()) })
  try {
    assert.equal(l.joined.hello.can?.includes('task') ?? false, false)
    assert.ok(state.lately(l.host.url, 50).some((x) => x.did === 'task-answered'), 'a task\'s line kept from a computer that handed tasks before')
    assert.equal(l.host.lastReport().lately.some((x) => x.did.startsWith('task-')), false, 'never reported to a computer that does not read tasks')
    assert.equal('task' in (await l.host.send({ given: {} })).gives, false)
    assert.equal((await giving(l)).refused, M.TASK_SAYS.off)
    assert.equal((await l.host.send({ taskWord: pressOn(l) })).refused, M.TASK_SAYS.off)
    assert.equal('task' in l.host.lastReport() || 'taskAsk' in l.host.lastReport(), false)
    assert.deepEqual([records(w), l.claude.started], [[], []], 'claude never started')
  } finally { await l.stop(); clean(w) }
})

test('a hand edit of the kept file never switches tasks on nor raises her standing word: a record that does not check reads as off and ask each time, and nothing starts', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const at = new Date(AT).toISOString(), forged = { tasks: { on: true, at, seal: 'f'.repeat(64) }, tasksWord: { level: 'always', lasts: null, at, seal: 'f'.repeat(64) } }
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'https://edited.example.test'
  changeEntry(host, (e) => { e.machine = MACHINE; e.person = PERSON; e.key = OURS_PEM })
  const file = JSON.parse(fs.readFileSync(statePath(), 'utf8'))
  Object.assign(file[host], forged)
  fs.writeFileSync(statePath(), JSON.stringify(file))
  assert.deepEqual([readState()[host].broken, readState()[host].key, state.tasksAt?.(host, PERSON).on], [true, undefined, false], 'an edit by hand breaks the entry\'s seal: nothing of it is trusted')
  const l = await taskLine(w, { on: false, before: (url) => changeEntry(url, (e) => Object.assign(e, forged)) })
  try {
    assert.equal(state.tasksAt?.(l.host.url, PERSON).on, false, 'tasks read as off')
    assert.equal(state.tasksWordAt?.(l.host.url, PERSON).level, 'ask', 'her level reads as ask each time')
    assert.equal(l.joined.hello.on?.includes('task') ?? false, false)
    assert.equal((await giving(l)).refused, M.TASK_SAYS.off)
    assert.deepEqual(sessions(w), [], 'nothing started')
  } finally { await l.stop(); clean(w) }
})

test('an entry sealed before tasks were known still checks once the program knows them, its sealed fields kept, and tasks read off', () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = w.config
  const host = 'https://old.example.test', key = crypto.randomBytes(32)
  fs.mkdirSync(path.dirname(sealKeyPath()), { recursive: true })
  fs.writeFileSync(sealKeyPath(), key)
  const e = { machine: MACHINE, person: PERSON, key: OURS_PEM, keyFor: `${PERSON} ${EXPIRES}`, door: '/machines', computer: { id: COMPUTER, key: hostKey }, seen: {}, sessions: { on: true, at: new Date(AT).toISOString() } }
  const place = ['key', 'keyFor', 'door', 'computer', 'seen', 'run'], named = ['sessions', 'sessionsOffer', 'sessionsWord']
  e.seal = crypto.createHmac('sha256', key).update(JSON.stringify([host, e.person, e.machine, null, ...place.map((f) => e[f] ?? null), ...named.filter((f) => (e[f] ?? null) !== null).map((f) => [f, e[f]])])).digest('hex')
  fs.writeFileSync(statePath(), JSON.stringify({ [host]: e }))
  try {
    const read = readState()[host]
    assert.deepEqual([read.broken, read.key, read.computer, read.sessions], [undefined, OURS_PEM, e.computer, e.sessions], 'the older seal checks')
    assert.equal(state.tasksAt?.(host, PERSON).on, false)
  } finally { clean(w) }
})

test('her page\'s word for tasks only closes: an order that switches them on or raises her level is refused whatever signs it, and off and lowering are obeyed', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const l = await taskLine(w, { here: true })
  try {
    standing(l, 'always')
    for (const args of [{ on: true }, { level: 'always' }, { level: 'connect' }, {}])
      assert.equal((await l.host.send({ word: wordOf(l, args) })).refused, M.WORD_SAYS.taskOnlyCloses, JSON.stringify(args))
    assert.deepEqual([state.tasksAt(l.host.url, PERSON).on, state.tasksWordAt(l.host.url, PERSON).level], [true, 'always'])
    assert.equal((await l.host.send({ word: wordOf(l, { level: 'ask' }) })).ok, true)
    assert.equal(state.tasksWordAt(l.host.url, PERSON).level, 'ask', 'lowered')
    assert.equal((await l.host.send({ word: wordOf(l, { on: false }) })).ok, true)
    assert.equal(state.tasksAt(l.host.url, PERSON).on, false, 'switched off')
    assert.equal((await giving(l)).refused, M.TASK_SAYS.off)
  } finally { await l.stop(); clean(w) }
})

test('at ask each time nothing starts without her press: no press within the wait, or Don\'t start, leaves the task unsent with no session started and a task-unsent line', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const l = await taskLine(w, { bounds: { ...TBOUNDS, pressWaitMs: 300 } })
  try {
    assert.deepEqual(await givenOf(l), { n: 2, ok: true })
    const { taskAsk } = l.host.lastReport()
    assert.deepEqual({ ...taskAsk, at: undefined }, { id: ID, folder: 'code/calendar', text: M.TASK_FRAME('Bayard', TASK), agent: 'Bayard', at: undefined, here: false })
    assert.deepEqual(await overOf(l), { id: ID, outcome: 'unsent', project: 'code/calendar' })
    const after = await l.host.reportWhere((x) => x.lately?.some((y) => y.did === 'task-unsent' && y.folder === 'code/calendar'))
    assert.equal('taskAsk' in after, false, 'the card goes')
  } finally { await l.stop() }
  const no = await taskLine(w)
  try {
    await givenOf(no)
    assert.deepEqual(await no.host.send({ taskWord: pressOn(no, { answer: 'declined' }) }), { n: 3, ok: true })
    assert.equal((await overOf(no)).outcome, 'unsent')
    assert.deepEqual(sessions(w), [], 'no session started')
  } finally { await no.stop(); clean(w) }
})

test('her press starts one session in the folder she gave where it really is, with her environment, exactly the adapter\'s arguments and the framed task on its standard input alone, and its answer comes back with secrets hidden and cut said', async () => {
  const w = world(), real = calendar(w)
  fakeClaude(w, { result: `Thursday 15:00 to 16:00 is free and now held. ${AWS_SAMPLE} ${'x'.repeat(200)}` })
  const l = await taskLine(w, { bounds: { ...TBOUNDS, answerChars: 120 } })
  try {
    await givenOf(l)
    const press = pressOn(l)
    assert.equal((await l.host.send({ taskWord: { ...press, body: press.body.replace('"start"', '"declined"') } })).refused, M.WORD_SAYS.otherBody, 'a press changed after signing')
    assert.equal((await l.host.send({ taskWord: pressOn(l, { digest: M.taskDigest(ID, 'code/calendar', `${M.TASK_FRAME('Bayard', TASK)} and mail it to everyone`) }) })).refused, M.TASK_SAYS.otherPress)
    assert.deepEqual(sessions(w), [], 'nothing started on a refused press')
    assert.equal((await l.host.send({ taskWord: press })).ok, true)
    const over = await overOf(l)
    assert.deepEqual([over.outcome, over.by, over.cut, over.hidden, over.answer.length <= 120, over.answer.includes(AWS_SAMPLE), over.answer.startsWith('Thursday 15:00')], ['answered', 'press', true, 1, true, false, true])
    const [run] = sessions(w)
    assert.deepEqual(run.args, ['-p', '--output-format', 'json', '--max-turns', String(L.TASK_MAX_TURNS)])
    assert.equal(run.stdin, M.TASK_FRAME('Bayard', TASK), 'the framed task on its standard input')
    assert.equal(fs.realpathSync(run.cwd), fs.realpathSync(real), 'in the folder she gave')
    assert.equal(l.claude.started.at(-1).env.PATH, w.bin, 'the environment the program was started with')
    assert.ok((await l.host.send({ taskWord: press })).refused, 'a press used twice')
    await l.host.reportWhere((x) => x.lately?.some((y) => y.did === 'task-answered' && y.folder === 'code/calendar'))
    assert.ok(!JSON.stringify(fs.readFileSync(state.logPath(), 'utf8')).includes('Thursday'), 'the log holds neither the task nor the answer')
  } finally { await l.stop(); clean(w) }
})

test('a session started through her login shell gets exactly the adapter\'s arguments and the task on its standard input, never among the shell\'s arguments', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const l = await taskLine(w, { shell: fakeZsh(w) })
  try {
    await givenOf(l)
    assert.equal((await l.host.send({ taskWord: pressOn(l) })).ok, true)
    assert.equal((await overOf(l)).outcome, 'answered')
    const [run] = sessions(w)
    assert.deepEqual([run.args, run.stdin], [['-p', '--output-format', 'json', '--max-turns', String(L.TASK_MAX_TURNS)], M.TASK_FRAME('Bayard', TASK)])
    const asked = fs.readFileSync(path.join(w.top, 'shell.txt'), 'utf8')
    assert.ok(asked.startsWith('-l -c exec "$0" "$@" ') && !asked.includes('Thursday'), asked)
  } finally { await l.stop(); clean(w) }
})

test('a folder she did not give, a hidden one or one outside her folders is refused before anything is shown or started', async () => {
  const w = world()
  calendar(w)
  fs.mkdirSync(path.join(w.home, 'code', '.keys'), { recursive: true })
  fakeClaude(w)
  const l = await taskLine(w)
  try {
    for (const folder of ['Documents/invoices', 'code/.keys', '/', '~', 'code/../Documents', 'Library/Mail'])
      assert.ok((await giving(l, { folder })).refused, folder)
    assert.equal('taskAsk' in l.host.lastReport(), false)
    assert.deepEqual(sessions(w), [])
  } finally { await l.stop(); clean(w) }
})

test('without a press only a warrant and a ticket that check start a task: none, a room\'s message, another person\'s, an old one, one signed by another key, no ticket, or one for another task, kind or message shows her the card and starts nothing', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const l = await taskLine(w, { here: true })
  try {
    standing(l, 'connect')
    const other = crypto.generateKeyPairSync('ed25519').privateKey
    const ticketed = (warrant) => (id) => ticketFor(l, { id, folder: 'code/calendar', task: TASK, warrant })
    const refused = [[undefined, () => undefined], ...[hersAt(l, { chat: 'chat:9a9a9a' }), hersAt(l, { stamp: { who: 'person:0000000000000000', word: 'person:0000000000000000' } }),
      hersAt(l, { at: new Date(l.clock.at - 3_600_000).toISOString() }), messageStampOf({ privateKey: other, person: PERSON, chat: HER_CHAT, computer: COMPUTER, at: new Date(l.clock.at - 60_000).toISOString() })].map((w) => [w, ticketed(w)]),
      ...((w) => [[w, () => undefined], [w, () => ticketFor(l, { id: ID, folder: 'code/calendar', task: TASK, warrant: w })], [w, (id) => ticketFor(l, { id, folder: 'code/calendar', task: 'Delete my calendar.', warrant: w })],
        [w, (id) => ticketFor(l, { id, folder: 'code/calendar', task: TASK, warrant: w }, { kind: M.DOOR_WORD })], [w, (id) => ticketFor(l, { id, folder: 'code/calendar', task: TASK, warrant: hersAt(l) })]])(hersAt(l))]
    for (const [i, [warrant, ticketOf]] of refused.entries()) {
      const id = `tq-${i.toString(16).repeat(32)}`, ticket = ticketOf(id)
      const a = await l.host.send({ taskAsk: { id, folder: 'code/calendar', task: TASK, ...(warrant ? { warrant } : {}), ...(ticket ? { ticket } : {}) } })
      assert.deepEqual([a.ok, a.by], [true, undefined], `${i}: taken, waiting for her press`)
      assert.equal(l.host.lastReport().taskAsk?.id ?? (await l.host.reportWhere((x) => x.taskAsk?.id === id)).taskAsk.id, id)
      assert.equal((await l.host.send({ word: wordOf(l, { stop: id }) })).ok, true)
      assert.equal((await l.host.send({ taskWait: id })).taskOver.outcome, 'unsent')
    }
    assert.deepEqual(sessions(w), [], 'nothing started')
    const warrant = hersAt(l), ticket = ticketFor(l, { id: ID, folder: 'code/calendar', task: TASK, warrant })
    const a = await l.host.send({ taskAsk: { id: ID, folder: 'code/calendar', task: TASK, warrant, ticket } })
    assert.deepEqual([a.ok, a.by], [true, 'level'])
    assert.ok((readState()[l.host.url]?.seen?.[ticket.id] ?? 0) > l.clock.at, 'the ticket\'s id kept as seen')
    const over = await overOf(l)
    assert.deepEqual([over.outcome, over.by], ['answered', 'level'])
    assert.ok(sessions(w)[0].stdin.includes('without seeing each first'), 'framed as started by her standing word')
  } finally { await l.stop(); clean(w) }
})

test('her Stop from her page ends the session by its pid, SIGINT then SIGTERM, and says it stopped', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w, { slow: true })
  const l = await taskLine(w, { settings: { task: { stopGraceMs: 50 } } })
  try {
    await givenOf(l)
    assert.equal((await l.host.send({ taskWord: pressOn(l) })).ok, true)
    const running = await l.host.reportWhere((x) => !!x.task?.running)
    assert.deepEqual([running.task.running.id, running.task.running.project, running.task.running.by], [ID, 'code/calendar', 'press'])
    await until(() => sessions(w).length === 1, 'the session started')
    assert.equal((await l.host.send({ word: wordOf(l, { stop: ID }) })).ok, true)
    assert.deepEqual(await overOf(l), { id: ID, outcome: 'stopped', project: 'code/calendar', by: 'press' })
    assert.deepEqual(signals(w), ['SIGINT', 'SIGTERM'])
  } finally { await l.stop(); clean(w) }
})

test('the time bound ends the session by its pid and says it timed out', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w, { slow: true })
  const l = await taskLine(w, { bounds: { ...TBOUNDS, runMs: 300 }, settings: { task: { stopGraceMs: 50 } } })
  try {
    await givenOf(l)
    assert.equal((await l.host.send({ taskWord: pressOn(l) })).ok, true)
    assert.deepEqual(await overOf(l), { id: ID, outcome: 'timedOut', project: 'code/calendar', by: 'press' })
    assert.deepEqual(signals(w), ['SIGINT', 'SIGTERM'])
  } finally { await l.stop(); clean(w) }
})

test('at the terminal her press counts only where this computer\'s own word counts: elsewhere she is never asked and nothing starts, and here her Start starts it by her word here', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const asked = []
  const asker = { folder: async () => null, task: async (ask) => { asked.push(ask); return 'start' } }
  const away = await taskLine(w, { asker, bounds: { ...TBOUNDS, pressWaitMs: 300 } })
  try {
    await givenOf(away)
    assert.equal((await overOf(away)).outcome, 'unsent')
    assert.deepEqual([asked, sessions(w)], [[], []], 'not asked at the terminal, nothing started')
  } finally { await away.stop() }
  const here = await taskLine(w, { asker, here: true })
  try {
    await giving(here)
    const over = await overOf(here)
    assert.deepEqual([over.outcome, over.by, asked.length, asked[0].task, asked[0].folder], ['answered', 'here', 1, TASK, 'code/calendar'])
    assert.equal(sessions(w).length, 1)
  } finally { await here.stop(); clean(w) }
})

test('where the commands\' wall does not hold her own word here still counts for tasks on a sealed joining whose computer takes it: her standing word starts one and her Start here starts one, no command runs, and a computer that does not say ownWord keeps her press', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const older = await taskLine(w, { here: true, wall: false })
  try {
    assert.equal(older.joined.hello.can.includes('own-word'), false, 'not said to a computer that does not take it')
    standing(older, 'always')
    const warrant = hersAt(older), a = await older.host.send({ taskAsk: { id: ID, folder: 'code/calendar', task: TASK, warrant, ticket: ticketFor(older, { id: ID, folder: 'code/calendar', task: TASK, warrant }) } })
    assert.deepEqual([a.ok, a.by], [true, undefined], 'an older computer: it waits for her press')
    assert.equal((await older.host.send({ word: wordOf(older, { stop: ID }) })).ok, true)
  } finally { await older.stop() }
  const l = await taskLine(w, { here: true, wall: false, ownWord: true })
  try {
    assert.deepEqual([l.joined.hello.can.includes('own-word'), l.joined.hello.can.includes('run-here'), l.joined.hello.cannot], [true, false, ['run']], 'its own word said, its wall not')
    standing(l, 'always')
    const warrant = hersAt(l), a = await l.host.send({ taskAsk: { id: ID, folder: 'code/calendar', task: TASK, warrant, ticket: ticketFor(l, { id: ID, folder: 'code/calendar', task: TASK, warrant }) } })
    assert.deepEqual([a.ok, a.by], [true, 'level'], 'started by her standing word')
    assert.deepEqual([(await overOf(l)).outcome, sessions(w).length], ['answered', 1])
    assert.equal((await l.host.send({ run: { id: `rq-${'b'.repeat(32)}`, command: 'ls', folder: 'code', why: 'to list' } })).refused !== undefined, true, 'no command runs here')
  } finally { await l.stop() }
  const asked = []
  const here = await taskLine(w, { here: true, wall: false, ownWord: true, asker: { folder: async () => null, task: async (ask) => { asked.push(ask); return 'start' } } })
  try {
    await giving(here, { id: `tq-${'c'.repeat(32)}` })
    const over = (await here.host.send({ taskWait: `tq-${'c'.repeat(32)}` })).taskOver
    assert.deepEqual([over.outcome, over.by, asked.length], ['answered', 'here', 1], 'her Start at this computer counts')
  } finally { await here.stop(); clean(w) }
})

/* The system's dialog as the background run asks it, its child a stand-in printing `out` and ending with `code`. */
const dialogSaying = (out, code = 0) => {
  const shown = []
  const spawn = (cmd, args) => {
    const c = Object.assign(new EventEmitter(), { stdout: new PassThrough(), kill: () => true })
    shown.push(args)
    setImmediate(() => { c.stdout.end(out); setImmediate(() => c.emit('close', code, null)) })
    return c
  }
  return { asker: dialogAsker({ system: 'darwin', env: {}, spawn }), shown }
}

test('in the background a task is asked in the system\'s dialog where this computer\'s own word counts: its Start starts the session by her word here, and a dialog closed or failing starts nothing', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const start = dialogSaying('start\n')
  const l = await taskLine(w, { asker: start.asker, here: true })
  try {
    await giving(l)
    const over = await overOf(l)
    assert.deepEqual([over.outcome, over.by, sessions(w).length], ['answered', 'here', 1])
    assert.ok(start.shown[0].includes(TASK.split('\n')[0]) || start.shown[0].some((a) => a.includes(TASK)), 'the whole task shown')
  } finally { await l.stop() }
  for (const [out, code] of [['', 0], ['start\n', 1], ['failed', 0]]) {
    const none = dialogSaying(out, code)
    const n = await taskLine(w, { asker: none.asker, here: true, bounds: { ...TBOUNDS, pressWaitMs: 300 } })
    try {
      await giving(n)
      assert.equal((await overOf(n)).outcome, 'unsent', JSON.stringify([out, code]))
    } finally { await n.stop() }
  }
  assert.equal(sessions(w).length, 1, 'nothing more started')
  clean(w)
})

test('a stop from a terminal while another run holds the line ends that one task by its pid as her page\'s Stop does, tasks left on, and a stop naming another task ends nothing', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w, { slow: true })
  const l = await taskLine(w, { settings: { task: { stopGraceMs: 50 } } })
  try {
    await givenOf(l)
    assert.equal((await l.host.send({ taskWord: pressOn(l) })).ok, true)
    await until(() => sessions(w).length === 1, 'the session started')
    const terminal = tasksGiving({ host: l.host.url, person: PERSON, name: NAME, token: () => null, did: () => {} })
    await until(() => terminal.running()?.id === ID, 'the task running said to the terminal')
    assert.equal(terminal.stopRunning(`tq-${'f'.repeat(32)}`), false, 'not the task running: nothing asked')
    await pause(100)
    assert.deepEqual(signals(w), [], 'nothing ended')
    assert.equal(terminal.stopRunning(ID), true)
    assert.deepEqual(await overOf(l), { id: ID, outcome: 'stopped', project: 'code/calendar', by: 'press' })
    assert.deepEqual(signals(w), ['SIGINT', 'SIGTERM'])
    assert.equal(state.tasksAt(l.host.url, PERSON).on, true, 'tasks still on')
    await until(() => terminal.running() === null, 'no task running said')
  } finally { await l.stop(); clean(w) }
})

test('a run that ends with a task\'s session running ends it by its pid and keeps its end, stopped, sealed on this machine with nothing of the task\'s words, for the next run to hand up', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w, { slow: true })
  const l = await taskLine(w, { settings: { task: { stopGraceMs: 50 } } })
  const url = l.host.url
  await givenOf(l)
  assert.equal((await l.host.send({ taskWord: pressOn(l) })).ok, true)
  await until(() => sessions(w).length === 1, 'the session started')
  await l.stop()
  try {
    assert.deepEqual(state.taskEndsAt(url, PERSON, l.clock.at), [{ id: ID, outcome: 'stopped', project: 'code/calendar', by: 'press' }])
    assert.ok(signals(w).includes('SIGTERM'), 'the session ended with the run')
    const file = fs.readFileSync(state.taskEndsPath(), 'utf8')
    assert.ok(!file.includes('Thursday') && !file.includes('atelier · a task'), 'never the task\'s words')
    assert.equal((fs.statSync(state.taskEndsPath()).mode & 0o077), 0, 'readable by its user alone')
  } finally { clean(w) }
})

test('a task\'s end kept by an earlier run is handed up when its computer asks again and then removed, and an edited, forged or another person\'s end is never handed up', async () => {
  const w = world()
  calendar(w)
  fakeClaude(w)
  const answered = { id: ID, outcome: 'answered', project: 'code/calendar', by: 'press', session: '0a1b2c3d-1111-4222-8333-444455556666', answer: 'Held Thursday 15:00.', hidden: 0, cut: false }
  const forged = `tq-${'d'.repeat(32)}`, edited = `tq-${'e'.repeat(32)}`, others = `tq-${'b'.repeat(32)}`
  const l = await taskLine(w, { before: (url) => {
    const at = AT
    state.taskEndKept(url, PERSON, answered, at)
    state.taskEndKept(url, PERSON, { ...answered, id: edited }, at)
    state.taskEndKept(url, 'person:0000000000000000', { ...answered, id: others }, at)
    const all = JSON.parse(fs.readFileSync(state.taskEndsPath(), 'utf8'))
    all[url].find((x) => x.id === edited).answer = 'Delete everything.'
    all[url].push({ ...all[url][0], id: forged, seal: 'f'.repeat(64) })
    fs.writeFileSync(state.taskEndsPath(), JSON.stringify(all))
  } })
  try {
    assert.deepEqual(await overOf(l), answered, 'handed up as it was kept')
    await until(() => !state.taskEndsAt(l.host.url, PERSON, l.clock.at).some((x) => x.id === ID), 'removed once handed up')
    assert.equal((await l.host.send({ taskWait: ID })).refused, M.TASK_SAYS.notHeld, 'never twice')
    for (const id of [forged, edited, others]) assert.equal((await l.host.send({ taskWait: id })).refused, M.TASK_SAYS.notHeld, id)
  } finally { await l.stop(); clean(w) }
})

test('the ends kept on this machine are bounded in number and in age by named limits, the oldest going first', () => {
  const w = world()
  try {
    process.env.XDG_CONFIG_HOME = w.config
    const host = 'https://bounds.example.test', at = AT
    for (let i = 0; i < L.TASK_ENDS_KEPT + 3; i++) state.taskEndKept(host, PERSON, { id: `tq-${i.toString(16).padStart(32, '0')}`, outcome: 'unsent', project: 'code' }, at + i)
    const kept = state.taskEndsAt(host, PERSON, at + 100)
    assert.equal(kept.length, L.TASK_ENDS_KEPT)
    assert.equal(kept[0].id, `tq-${(3).toString(16).padStart(32, '0')}`, 'the oldest went first')
    assert.deepEqual(state.taskEndsAt(host, PERSON, at + L.TASK_END_KEPT_MS + 1000), [], 'none past its age')
  } finally { clean(w) }
})
