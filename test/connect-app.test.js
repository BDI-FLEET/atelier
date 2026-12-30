import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { appWire, connectWord, ownRun, APP_IN } from '../connect-app.js'
import { APP_LINE_BYTES, APP_WELCOME_VARIABLE } from '../limits.js'
import { standInApp } from './stand-in-app.js'
import { atelierGiven, givenOf, homeEnv, OURS_PEM, world } from './connect-world.js'
import { machinesDoor } from './machine-door.js'
import { filesOf, own, SKIP, started } from './app-run.js'
import { logPath } from '../connect-state.js'
import { within } from './connect-host.js'

const tick = () => new Promise((done) => setImmediate(done))

test("the app's wire hears only its own words from a whole JSON object of one bounded line, and drops everything else unread", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const wire = appWire(input, output, () => 0)
  const heard = []
  for (const word of APP_IN) wire.on(word, (v) => heard.push([word, v]))
  for (const line of ['connect', '{"connect":', '[{"connect":true}]', '"connect"', '{"level":"unwalled","give":"/"}', JSON.stringify({ connect: true, pad: 'x'.repeat(APP_LINE_BYTES) })]) input.write(`${line}\n`)
  await tick()
  assert.deepEqual(heard, [])
  input.write('{"connect":false}\n{"pause":true}\n')
  await tick()
  assert.deepEqual(heard, [['connect', false], ['pause', true]])
})

test("a word the run waits for is handed once to that wait, and the wire's end is told when the app's side closes", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const wire = appWire(input, output, () => 0)
  const first = wire.heard('connect')
  input.write('{"connect":true}\n')
  assert.equal(await first, true)
  wire.emit({ state: 'asks', name: 'mac' })
  assert.deepEqual(JSON.parse(output.read().toString()), { at: '1970-01-01T00:00:00.000Z', state: 'asks', name: 'mac' })
  input.end()
  await wire.closed
})

test("this computer is given to her agent only once the app said connect true itself, never on another value, another word, silence or the app's end", async () => {
  const asked = async (lines, end = false) => {
    const input = new PassThrough(), output = new PassThrough()
    const wire = appWire(input, output, () => 0)
    let given = 0
    const word = connectWord({ wire, name: 'mac', gives: () => false, give: () => { given += 1; return true } })
    for (const l of lines) input.write(`${l}\n`)
    if (end) input.end()
    return { word: await Promise.race([word, tick().then(tick).then(() => 'waits')]), given, said: JSON.parse(output.read().toString().split('\n')[0]).state }
  }
  for (const lines of [['{"connect":false}'], ['{"connect":"true"}'], ['{"connect":1}'], ['{"connect":null}'], ['{"connect":{"yes":true}}']])
    assert.deepEqual(await asked(lines), { word: false, given: 0, said: 'asks' }, lines[0])
  for (const lines of [[], ['{"resume":true}'], ['{"takeOver":true}'], ['connect'], ['{"level":"whole"}']])
    assert.deepEqual(await asked(lines), { word: 'waits', given: 0, said: 'asks' }, lines[0] ?? 'silence')
  assert.deepEqual(await asked([], true), { word: false, given: 0, said: 'asks' })
  assert.deepEqual(await asked(['{"connect":true}']), { word: true, given: 1, said: 'asks' })
  const input = new PassThrough(), output = new PassThrough()
  assert.equal(await connectWord({ wire: appWire(input, output), name: 'mac', gives: () => true, give: () => assert.fail('given before') }), true)
  assert.equal(output.read(), null)
})

test("the app's run tells her agent's name and the line's joining only from the record its own claim wrote, never from one a run killed before it left behind", () => {
  const left = { token: 'a-run-killed-before', door: '/tmp/x', agent: 'Bayard', joined: true }
  assert.equal(ownRun(left, 'this-run'), null, "an earlier run's record: no agent, so a tried program is never taken as joined by it")
  assert.equal(ownRun(left, null), null, 'before this run claimed the line')
  const own = { ...left, token: 'this-run' }
  assert.equal(ownRun(own, 'this-run'), own)
})

/* The run the app starts on a Mac not signed in yet, at a host with a machines' door that makes one activation nobody approves:
 * `opened` the links its browser was given, `reached()` how often anything reached the host at all, a connection with no
 * request too, counted once a request of the test's own, made after all of them, was answered; `over` the run's end. */
async function firstRun(env, run) {
  const w = world(), links = path.join(w.top, 'links'), browser = path.join(w.bin, 'browser')
  fs.writeFileSync(links, '')
  fs.writeFileSync(browser, `#!/bin/sh\necho "$1" >> '${links}'\n`, { mode: 0o755 })
  const kernelKey = crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString()
  let connections = 0, requests = 0
  const host = http.createServer((req, res) => {
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (req.url === '/the-test') return send(200, {})
    requests += 1
    if (req.url === '/api/activate/new') { return send(201, { code: 'ABCDE-FGHJK', handle: 'h-1', expires: new Date(Date.now() + 60_000).toISOString(), kernelKey }) }
    if (req.url === '/api/activate/h-1') return send(200, { state: 'waiting' })
    send(401, { refused: 'sign in again', door: true })
  })
  host.on('connection', () => { connections += 1 })
  await new Promise((r) => host.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${host.address().port}`
  const child = atelierGiven(['connect', 'app', '--host', url], { PATH: process.env.PATH, ...homeEnv(w), BROWSER: browser, ...env }, givenOf())
  const app = standInApp(child.stdout, child.stdin), over = new Promise((done) => child.on('close', done))
  const reached = async () => {
    await new Promise((done, fail) => http.get(`${url}/the-test`, { agent: false }, (res) => res.resume().on('end', done)).on('error', fail))
    return { connections: connections - 1, requests }
  }
  const opened = () => fs.readFileSync(links, 'utf8').split('\n').filter(Boolean)
  const link = async () => { while (opened().length === 0) await new Promise((r) => setTimeout(r, 20)); return opened() }
  try { await run({ app, url, opened, link: () => within(link(), 'the browser opened'), reached, over: () => within(over, "the run's end") }) } finally {
    child.kill('SIGKILL')
    host.closeAllConnections()
    await new Promise((r) => host.close(r))
    fs.rmSync(w.top, { recursive: true, force: true })
  }
}

test("on a Mac not signed in yet, an app that welcomes her reaches the host with nothing at all and opens no browser before her press, and opens the browser once after it", { skip: process.platform === 'win32' }, () =>
  firstRun({ [APP_WELCOME_VARIABLE]: '1' }, async ({ app, opened, reached, over }) => {
    await app.heard('the welcome', (o) => o.state === 'welcome' || o.state === 'signin')
    // read in this order: were the first word a press, the run would go on to the host and the second would end nothing
    app.say({ connect: true })
    app.say({ signin: 'true' })
    await app.heard('the end', (o) => o.state === 'ended')
    await over()
    assert.deepEqual([app.said.map((o) => o.state), await reached(), opened()], [['welcome', 'ended'], { connections: 0, requests: 0 }, []], 'neither another word nor any value but true is a press')
  }).then(() => firstRun({ [APP_WELCOME_VARIABLE]: '1' }, async ({ app, url, link }) => {
    await app.heard('the welcome', (o) => o.state === 'welcome')
    app.say({ signin: true })
    const said = await app.heard('the sign-in', (o) => o.state === 'signin')
    assert.deepEqual([await link(), said.link.startsWith(`${url}/activate?code=`)], [[said.link], true])
  })))

test('an app that has no welcome of its own is asked for no press: its run asks for the sign-in at once, as before', { skip: process.platform === 'win32' }, () =>
  firstRun({}, async ({ app, link }) => {
    const said = await app.heard('the sign-in', (o) => o.state === 'signin')
    assert.deepEqual([await link(), app.said.some((o) => o.state === 'welcome')], [[said.link], false])
  }))

test("the app's word that this Mac woke ends the joining and rings the door again at once, while its word of a sleep to come is a line of the log alone and a word nobody knows, or another value, is dropped", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const s = await started(w, door), log = () => (fs.existsSync(logPath()) ? fs.readFileSync(logPath(), 'utf8') : '').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.did === 'session').map((l) => l.why)
  try {
    await s.join()
    for (const o of [{ napped: true }, { didWake: 'true' }, { willSleep: true }]) s.app.say(o)
    await within((async () => { while (!log().length) await new Promise((r) => setTimeout(r, 20)) })(), 'the sleep in the log')
    await new Promise((r) => setTimeout(r, 300))
    assert.deepEqual([door.bells.length, log()], [1, ['sleep: the app says that this computer is about to sleep']], 'the joining stands')
    s.app.say({ didWake: true })
    await within((async () => { while (door.bells.length < 2) await new Promise((r) => setTimeout(r, 20)) })(), 'the door rung again')
    assert.match(log().at(-1), /^woke: the app says so/)
    s.app.said.length = 0
    await s.join()
  } finally { await s.stop().catch(() => {}); s.child.kill('SIGKILL'); await door.close() }
}))
