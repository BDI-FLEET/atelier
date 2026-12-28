// A program on this computer prompts her agent as her (connect-prompts.js, machine-prompts.js): only while she switched it
// on in the Atelier app, whose word on its pipe is the one act that does and whose key in the Keychain (a stand-in's map
// here, never a keychain) seals it; off with Pause, Turn off and Disconnect; sent only to a computer that said its bounds,
// one at a time, her computer woken first; the agent's text alone and whole on stdout, every other end one sentence on
// stderr; each prompt two lines of the log and of the machine's report, its first line with secrets hidden. The run is
// atelier itself as the app starts it (app-run.js), the verb as a person's program runs it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { appHolds, appPlace, changeAs, changeEntry, logPath, movedToApp, promptsSwitched, readState, runAt, runSwitchedOn, runSwitchedOff, sealKeyPath, statePath } from '../connect-state.js'
import { runGiving } from '../connect-run.js'
import { askRun } from '../connect-state.js'
import { WORKSPACE_SAYS } from '../connect-workspace.js'
import { promptsAt, promptsHanded, PROMPTS_HERE, PROMPTS_SWITCH_SAYS } from '../connect-prompts.js'
import { promptFrame, PROMPT_AWAY, PROMPT_REF, PROMPTS_CAN } from '../machine-prompts.js'
import { NOT_WAITED } from '../connect-says.js'
import { AT, SKIP, own, started, filesOf } from './app-run.js'
import { atelierRun, homeEnv, PERSON, MACHINE, OURS_PEM } from './connect-world.js'
import { machinesDoor } from './machine-door.js'
import { ANTHROPIC_SAMPLE } from './secret-samples.js'
import { SECRET_HIDDEN } from '../machine.js'
import { MACHINE_PROMPT_CHARS } from '../limits.js'

const BOUNDS = { wordsChars: 8000, answerChars: 20_000, queueMs: 120_000, answerWaitMs: 900_000 }
/* What a computer that takes her whole computer says of commands in its first frame. */
const WHOLE = { run: { unwalled: true, whole: true } }
const HOST = 'https://atelier.example.com', LATER = '2026-12-24T10:00:00.000Z'
const giving = (host = HOST) => runGiving({ host, person: PERSON, name: 'mac', token: () => null, did: () => {} })
const wholeAt = (host = HOST) => { changeEntry(host, (e) => { Object.assign(e, { machine: MACHINE, person: PERSON }) }); const g = giving(host); assert.ok(g.switchOn() && g.setLevel('whole')); return g }
/* The record of her commands with prompts on, sealed with `key` as this program seals it: what a program of hers that reads the key can write. */
function forged(key, r) {
  const next = { ...r, prompts: true, promptsAt: AT }
  delete next.seal
  const said = [PERSON, MACHINE, next.on, next.level, next.kinds, next.until, next.lasts, next.at, ['whole', true], ['prompts', AT]]
  return { ...next, seal: crypto.createHmac('sha256', key).update(JSON.stringify(said)).digest('hex') }
}

test('prompts are switched on only beside her whole computer in the entry the app keeps with its own key: with the key in a file they never are, though a program sealed the record itself, and none comes in with that file', own(async () => {
  const g = wholeAt()
  assert.deepEqual([g.switchPrompts(true), g.prompts(), runAt(HOST, PERSON).whole], [false, false, true], 'the key in a file')
  const key = fs.readFileSync(sealKeyPath())
  changeEntry(HOST, (e) => { e.run = forged(key, e.run) })
  assert.deepEqual([runAt(HOST, PERSON).on, g.prompts()], [true, false], 'its seal checks, and it says nothing')
  movedToApp(HOST, crypto.randomBytes(32))
  assert.deepEqual([runAt(HOST, PERSON).whole, g.prompts()], [true, false], 'moved in without it')
  assert.deepEqual([g.switchPrompts(true), g.prompts(), runAt(HOST, PERSON).at !== runAt(HOST, PERSON).promptsAt], [true, true, true])
  assert.ok(giving().takeBack('nothing kept') === false && g.prompts(), 'another change keeps it')
}))

test('a file of the app\'s edited to say prompts are on turns off what it seals and never them on, and every act that ends or lowers what she gives ends them', own(async () => {
  appHolds(HOST, crypto.randomBytes(32))
  changeEntry(HOST, () => {})
  const kept = () => JSON.parse(fs.readFileSync(statePath(HOST), 'utf8'))
  const g = wholeAt()
  const edited = kept()
  Object.assign(edited[HOST].run, { prompts: true, promptsAt: AT })
  fs.writeFileSync(statePath(HOST), JSON.stringify(edited))
  assert.deepEqual([runAt(HOST, PERSON).on, g.prompts()], [false, false])
  for (const [what, act] of [['Pause', () => g.off()], ['Turn off', () => changeAs(HOST, PERSON, { gives: false }, (e) => runSwitchedOff(e, PERSON, LATER))], ['a level lowered', () => g.setLevel('ask')],
    ['Connect again', () => g.setLevel('whole')], ['its own word', () => g.switchPrompts(false)]]) {
    fs.rmSync(appPlace(HOST).dir, { recursive: true })
    appHolds(HOST, crypto.randomBytes(32))
    wholeAt()
    assert.ok(g.switchPrompts(true) && g.prompts(), what)
    act()
    assert.equal(g.prompts(), false, what)
    if (what !== 'its own word') { g.switchOn(); g.setLevel('whole') }
    assert.deepEqual([runAt(HOST, PERSON).whole, g.prompts()], [true, false], `${what}: given again, they stay off`)
  }
  g.off()
  assert.deepEqual([g.switchPrompts(true), g.prompts()], [false, false], 'paused, nothing to stand beside')
  changeEntry(HOST, (e) => { runSwitchedOn(e, AT); assert.equal(promptsSwitched(e, PERSON, true, AT), false) })
  assert.equal(readState()[HOST].run.prompts, undefined, 'commands on at a lower level')
}))

/* The run the app starts, joined by a computer that says `run` of commands, prompts on where `on` says so and her computer told of it: its app, `prompt(words, input)`
 * the verb as a program runs it, `next(key)` the next frame up that has `key`, `again(more)` the joining after a change. */
async function road(w, { bounds = BOUNDS, on = true, wake, joins = true, run = WHOLE.run } = {}) {
  const door = await machinesDoor({ key: OURS_PEM, ...(wake ? { wake: () => wake(r) } : {}) })
  filesOf(door.url)
  const s = await started(w, door), more = { run, ...(bounds ? { prompts: bounds } : {}) }, env = { PATH: process.env.PATH, ...homeEnv(w) }
  let bells = 0
  const rung = async () => { for (const until = Date.now() + 20_000; door.bells.length <= bells; await new Promise((k) => setTimeout(k, 10))) assert.ok(Date.now() < until, 'the bell rung again'); bells = door.bells.length }
  const r = { s, door, app: s.app, end: null,
    again: async () => { await rung(); r.end = await s.join(more); return r.end.hello.can },
    switched: async (to) => { s.app.say({ prompts: to }); await s.app.heard(`prompts ${to}`, () => s.app.said.findLast((o) => o.state === 'holds')?.prompts === to) },
    prompt: (words, input = '', env2 = {}) => atelierRun(['prompt', ...[words ?? []].flat(), '--host', door.url], { ...env, ...env2 }, input),
    next: async (key) => { for (;;) { const f = await r.end.next(); if (key in f) return f[key] } },
    answers: async (prompted, n = 9) => { r.end.send({ n, prompted }); for (;;) { const f = await r.end.next(); if (f.n === n) return f } },
    stop: async () => { s.child.kill('SIGKILL'); await door.close() } }
  try {
    if (joins) { await r.again(); if (on) { await r.switched(true); if (bounds) await r.again() } }
    else { await rung(); await r.switched(true) }
  } catch (e) { await r.stop(); throw e }
  return r
}
const logged = () => fs.readFileSync(logPath(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.did === 'agent-prompted')

test("a program's words go up as they were given and her agent's text comes back whole and alone on stdout, from an argument or its input, one at a time, each logged and reported by its first line with secrets hidden", { skip: SKIP }, own(async (w) => {
  const r = await road(w, { run: { ...WHOLE.run, atOnce: 3 } })
  try {
    assert.deepEqual(r.end.hello.can.slice(-2), [PROMPTS_CAN, 'run-many'], 'after every earlier word, the one for several commands at once last')
    const long = `the total is 12\n\n${'0123456789 é\n'.repeat(1500)}the end`
    const first = r.prompt(`add\u202e the invoices with ${ANTHROPIC_SAMPLE}\nthen write the total`)
    const up = await r.next('prompt')
    assert.match(up.ref, PROMPT_REF)
    assert.equal(up.words, `add  the invoices with ${SECRET_HIDDEN}\nthen write the total`)
    assert.deepEqual(await r.prompt('another'), { code: 1, out: '', err: `atelier prompt: ${PROMPT_AWAY.another}\n` })
    assert.equal((await r.answers({ ref: 'cd'.repeat(16), said: 'not yours' })).refused, NOT_WAITED)
    assert.deepEqual(await r.answers({ ref: up.ref, said: long }), { n: 9, ok: true })
    assert.deepEqual(await first, { code: 0, out: `${long}\n`, err: '' })

    const piped = r.prompt(null, 'from the input\n')
    const second = await r.next('prompt')
    assert.equal(second.words, 'from the input')
    await r.answers({ ref: second.ref, said: 'a part', cut: true })
    assert.deepEqual(await piped, { code: 0, out: 'a part\n', err: `atelier prompt: ${PROMPTS_HERE.cut(BOUNDS.answerChars)}\n` })
    const refusedThere = r.prompt('and this'), third = await r.next('prompt')
    await r.answers({ ref: third.ref, away: PROMPT_AWAY.busy('Bayard') })
    assert.deepEqual(await refusedThere, { code: 1, out: '', err: `atelier prompt: ${PROMPT_AWAY.busy('Bayard')}\n` })
    assert.deepEqual(await r.prompt('x'.repeat(MACHINE_PROMPT_CHARS + 1)), { code: 1, out: '', err: `atelier prompt: ${PROMPT_AWAY.tooLong(MACHINE_PROMPT_CHARS)}\n` })
    const lines = logged()
    assert.deepEqual(lines.map((l) => l.prompt), ['asked', 'refused', 'answered', 'asked', 'answered', 'asked', 'refused', 'refused'])
    assert.deepEqual([lines[0].words, lines[2].words, lines[2].chars], [`add the invoices with ${SECRET_HIDDEN}`, lines[0].words, long.length])
    assert.ok(!fs.readFileSync(logPath(), 'utf8').includes(ANTHROPIC_SAMPLE) && !fs.readFileSync(logPath(), 'utf8').includes('then write'), 'the first line alone, its secret hidden')
    for (const until = Date.now() + 5000; r.door.reports.at(-1).prompts.lately.length < 7 && Date.now() < until;) await new Promise((k) => setTimeout(k, 20))
    const { on, at, lately } = r.door.reports.at(-1).prompts
    assert.deepEqual([on, typeof at, lately.at(-1), Object.keys(lately[0])], [true, 'string', { at: lines[0].at, did: 'asked', words: lines[0].words }, ['at', 'did', 'words']])
  } finally { await r.stop() }
}))

test("prompts are off until the app's own word, and no verb, variable or ask at the run's door turns them on; Pause, a terminal's off and Disconnect end them, and the next start finds them off", { skip: SKIP }, own(async (w) => {
  const r = await road(w, { on: false }), given = async () => (await askRun(r.door.url, { ask: 'given' })).prompts
  /* What atelier connect status says of prompts. */
  const status = async () => (await atelierRun(['connect', 'status', '--host', r.door.url], { PATH: process.env.PATH, ...homeEnv(w) })).out.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('Prompts'))
  const off = { code: 1, out: '', err: `atelier prompt: ${PROMPTS_HERE.off}\n` }
  try {
    assert.ok(!r.end.hello.can.includes(PROMPTS_CAN) && r.app.said.findLast((o) => o.state === 'holds').prompts === false)
    assert.deepEqual(await status(), [PROMPTS_HERE.status(false)])
    assert.deepEqual(await r.prompt('hello', '', { ATELIER_PROMPTS: '1', ATELIER_PROMPT: 'on' }), off)
    for (const words of [['--prompts', 'on'], ['--on']]) assert.equal((await r.prompt(words)).code, 2, words.join(' '))
    for (const ask of [{ ask: 'prompts' }, { ask: 'prompts', on: true }, { ask: 'prompts on' }]) assert.deepEqual(await askRun(r.door.url, ask), { refused: WORKSPACE_SAYS.notAnAsk })
    for (const value of ['true', 1, { on: true }, null]) r.app.say({ prompts: value })
    // handed straight into the folder, past the verb's own check
    const ref = 'ab'.repeat(16), dir = promptsHanded(r.door.url).path(), said = path.join(dir, `${ref}.said`)
    fs.writeFileSync(path.join(dir, `${ref}.ask`), JSON.stringify({ words: 'hello' }), { mode: 0o600 })
    for (const until = Date.now() + 10_000; !fs.existsSync(said) && Date.now() < until;) await new Promise((k) => setTimeout(k, 20))
    assert.deepEqual([JSON.parse(fs.readFileSync(said, 'utf8')), await given()], [{ away: PROMPTS_HERE.off }, false])

    await r.switched(true)
    assert.ok((await r.again()).includes(PROMPTS_CAN))
    assert.deepEqual(await status(), [PROMPTS_HERE.status(true)])
    r.app.say({ pause: true })
    await r.app.heard('paused', () => r.app.said.at(-1).paused === true)
    assert.equal(await given(), false)
    r.app.say({ prompts: true })
    assert.equal((await r.app.heard('refused', (o) => o.state === 'prompts')).refused, PROMPTS_SWITCH_SAYS.paused)
    r.app.say({ resume: true })
    await r.app.heard('given again', () => r.app.said.at(-1).paused === false)
    assert.deepEqual([await given(), (await r.prompt('hello')).err], [false, off.err], 'Resume gives commands alone')
    await r.switched(true)
    assert.equal((await atelierRun(['connect', 'run', 'off', '--host', r.door.url], { PATH: process.env.PATH, ...homeEnv(w) })).code, 0)
    assert.equal(await given(), false, 'a terminal turned commands off')
    r.app.say({ resume: true })
    await r.app.heard('given once more', () => r.app.said.at(-1).paused === false)
    await r.switched(true)
    assert.equal(await r.s.stop(), 0)
    r.door.closeBell('over')
    const next = await started(w, r.door, { kept: r.app.kept })
    try {
      assert.equal((await next.app.heard('the line held', (o) => o.state === 'holds')).prompts, false, 'quitting the app ended them')
      const kept = () => JSON.parse(fs.readFileSync(statePath(r.door.url), 'utf8'))[r.door.url].run.prompts
      next.app.say({ prompts: true })
      await next.app.heard('on again', () => next.app.said.findLast((o) => o.state === 'holds')?.prompts === true)
      assert.equal(kept(), true)
      next.app.say({ logout: true })
      await next.app.heard('signed out', (o) => o.state === 'signedOut')
      assert.equal(kept(), undefined, 'Disconnect ends them as it signs this computer out')
    } finally { next.child.kill('SIGKILL') }
  } finally { await r.stop() }
}))

test('where the key is in a file the app\'s word is refused in one sentence, and the app is not told of a switch', { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const s = await started(w, door, { store: false })
  try {
    await s.join({ ...WHOLE, prompts: BOUNDS })
    s.app.say({ prompts: true })
    assert.equal((await s.app.heard('refused', (o) => o.state === 'prompts')).refused, PROMPTS_SWITCH_SAYS.keyInFile)
    assert.ok(s.app.said.filter((o) => o.state === 'holds').every((o) => !('prompts' in o)))
    assert.equal(runAt(door.url, PERSON).prompts, false)
    assert.deepEqual(await atelierRun(['prompt', 'hello', '--host', door.url], { PATH: process.env.PATH, ...homeEnv(w) }), { code: 1, out: '', err: `atelier prompt: ${PROMPTS_HERE.off}\n` })
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test('a computer that said no bounds is never told of prompts nor sent one, and the verb says so', { skip: SKIP }, own(async (w) => {
  const r = await road(w, { bounds: null })
  try {
    assert.ok(!r.end.hello.can.includes(PROMPTS_CAN))
    assert.deepEqual(await r.prompt('hello'), { code: 1, out: '', err: `atelier prompt: ${PROMPTS_HERE.notTaken}\n` })
    r.end.send({ n: 9, list: {} })
    const frames = []
    for (;;) { const f = await r.end.next(); frames.push(f); if (f.n === 9) break }
    assert.ok(!frames.some((f) => 'prompt' in f))
  } finally { await r.stop() }
}))

test('her computer asleep is asked awake once and the prompt goes up as it joins; one whose line goes mid-wait says it may have been acted on', { skip: SKIP }, own(async (w) => {
  let wakes = 0
  const r = await road(w, { joins: false, wake: () => { wakes += 1; return { code: 200, body: { ok: true, withinMs: 60_000 } } } })
  try {
    const asked = r.prompt('good morning')
    for (const until = Date.now() + 20_000; wakes === 0 && Date.now() < until;) await new Promise((k) => setTimeout(k, 20))
    r.end = await r.s.join({ ...WHOLE, prompts: BOUNDS })
    const up = await r.next('prompt')
    assert.deepEqual([up.words, wakes], ['good morning', 1])
    r.end.close()
    assert.deepEqual(await asked, { code: 1, out: '', err: `atelier prompt: ${PROMPT_AWAY.gone}\n` })
    assert.deepEqual(logged().map((l) => l.prompt), ['asked', 'unanswered'])
  } finally { await r.stop() }
}))

test('the run gives up a prompt at the end of her computer\'s own bounds, as it is switched off, and where her computer is not woken, each in one sentence', own(async () => {
  let on = true, woken = null, sent = []
  const run = (settings) => promptsAt({ host: HOST, settings: { lookMs: 5, ...settings }, agent: () => 'Bayard', kept: () => ({ prompts: on, promptsAt: AT }), given: () => on, send: (f) => { sent.push(f); return true }, wake: async () => woken, report: () => {} })
  const hand = (ref, words = 'hello') => fs.writeFileSync(path.join(promptsHanded(HOST).path(), `${ref}.ask`), JSON.stringify({ words }))
  const said = async (ref) => { const at = path.join(promptsHanded(HOST).path(), `${ref}.said`); for (const until = Date.now() + 5000; !fs.existsSync(at) && Date.now() < until;) await new Promise((k) => setTimeout(k, 5)); return JSON.parse(fs.readFileSync(at, 'utf8')) }
  const joined = (p, bounds) => { p.joined({ prompts: bounds }, true); p.said(p.offered()) }
  const ref = (n) => String(n).repeat(32)
  let p = run({ marginMs: 20 })
  p.start()
  try {
    joined(p, { ...BOUNDS, queueMs: 20, answerWaitMs: 20, wordsChars: 5 })
    hand(ref(1))
    assert.deepEqual([await said(ref(1)), sent], [{ away: PROMPT_AWAY.noAnswer('Bayard') }, [promptFrame(ref(1), 'hello')]])
    hand(ref(2), 'longer')
    assert.deepEqual(await said(ref(2)), { away: PROMPT_AWAY.tooLong(5) }, 'her computer\'s own bound')
    joined(p, BOUNDS)
    hand(ref(3))
    while (sent.length < 2) await new Promise((k) => setTimeout(k, 5))
    on = false
    p.watch()
    assert.deepEqual([await said(ref(3)), p.busy()], [{ away: PROMPTS_HERE.turnedOff }, false])
    on = true
    for (const [n, away] of [[7, PROMPT_AWAY.noAnswer('Bayard')], [8, PROMPT_AWAY.herFirst]]) {
      const before = sent.length
      hand(ref(n))
      while (sent.length === before) await new Promise((k) => setTimeout(k, 5))
      assert.deepEqual(p.heard({ n: 2, prompted: { ref: ref(n), away } }), { ok: true })
      assert.deepEqual([await said(ref(n)), logged().at(-1).prompt], [{ away }, 'unanswered'], 'what her agent may have acted on is no refusal')
    }
    p.apart()
    woken = 'your computer was woken too often'
    hand(ref(4))
    assert.deepEqual(await said(ref(4)), { away: woken })
    p.end()
    woken = null
    p = run({ wakeJoinMs: 20 })
    p.start()
    hand(ref(5))
    assert.deepEqual([await said(ref(5)), sent.length], [{ away: PROMPTS_HERE.notAwake }, 4])
    fs.chmodSync(promptsHanded(HOST).path(), 0o755)
    hand(ref(6))
    await new Promise((k) => setTimeout(k, 60))
    assert.ok(fs.existsSync(path.join(promptsHanded(HOST).path(), `${ref(6)}.ask`)), 'a folder others may enter is not read')
  } finally { p.end() }
}))
