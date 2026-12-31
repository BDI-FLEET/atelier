// The sealed line (connect-line.js with a door, connect-ssh.js, connect-pipe.js): the bell at the machines' door on this
// computer's own sign-in, each joining's vouch checked before any ssh starts, the system's ssh started with its own
// config and known-hosts file alone, the relay dialling the pipe, today's frames riding inside unchanged, her answer
// here going up as her own word, never a press, and which road a host is taken on. The door, her computer's end and
// ssh are stand-ins (machine-door.js); no real ssh, no real key and no folder of the person running the tests is used.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { holdLine, roadAt, keptCompared, LINE_SAYS } from '../connect-line.js'
import { keepLineSignin, lineSigninAt, SIGNIN_SAYS } from '../connect-signin.js'
import { keepSession, readCredentials } from '../session.js'
import { backgroundLog } from '../connect-stay.js'
import { machineKey, keyPlace, KEY_SAYS } from '../connect-key.js'
import { sshConfig, LINE_ALIAS, linePlace } from '../connect-ssh.js'
import { relay, PIPE_SAYS } from '../connect-pipe.js'
import { lineKeyOf, doorPathOf, VOUCH_SAYS, MACHINES_DOOR_PATH } from '../machine-line.js'
import { folderDigest } from '../machine.js'
import { PIPE_MESSAGE_BYTES, MACHINE_SSH_ALIVE_S, MACHINE_SSH_ALIVE_COUNT, MACHINE_SSH_CONNECT_S } from '../limits.js'
import { atelierRun, homeEnv, fixtureEnv, world, touchedBy, PERSON, MACHINE, FOLDER, ASK, AT, OURS, OURS_PEM } from './connect-world.js'
import { within, untilSeen } from './connect-host.js'
import { afterTest } from './at-end.js'
import { fakeKeygen } from './fake-ssh-keygen.js'
import { changeEntry, readState } from '../connect-state.js'
import { FIXTURE_HOME } from '../connect-home.js'
import { machinesDoor, fakeSsh, sshRuns, vouchOf, LINE_SESSION } from './machine-door.js'
import { publicLine } from './fake-ssh-keygen.js'
import { SCRIPT_TOOLS } from './on-windows.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const at = (clock) => new Date(clock.at).toISOString()

/* One run of the sealed line: the door, the machine's own key and line sign-in, the fake ssh, and holdLine with `held`. */
async function sealed(w, { held = {}, clock = { at: AT + 30_000 }, door: doorOpts = {}, kept = {}, before = () => {} } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM, ...doorOpts })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, ...kept } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  before(door.url)
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const record = path.join(w.top, 'ssh.jsonl'), bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record })
  const said = [], ac = new AbortController()
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: (t) => said.push(t), signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home, SSH_AUTH_SOCK: '/agent.sock', SSH_ASKPASS: '/askpass' },
    settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 }, ...held })
  const runs = () => sshRuns(record)
  return { door, said, done, clock, runs, stop: async () => { ac.abort(); const r = await within(done, 'the line ended'); await door.close(); return r } }
}

/* A joining said on the bell with `vouch`; resolves with her computer's end once the machine dialled its pipe and its ssh took the key shown. */
async function joinWith(s, vouch, { shown = hostKey } = {}) {
  const j = s.door.joined(vouch)
  const end = await j.dialled()
  end.hostKey(shown)
  return { ...j, end }
}
const goodVouch = (s, more = {}) => vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: at(s.clock), ...more })
const waitFor = (what, holds) => untilSeen(holds, what)

test("the bell rings on this computer's own sign-in, and a joining's ssh starts only once its vouch checked, with its own config, a known-hosts file of the vouched key alone, and none of her environment", { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w)
  try {
    await s.door.open()
    assert.equal(s.door.bells[0].headers.authorization, `Session ${LINE_SESSION}`)
    assert.deepEqual(s.door.bells[0].body, { machine: MACHINE, name: 'Ana\'s MacBook' })
    const { joining, end } = await joinWith(s, goodVouch(s))
    end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true } })
    assert.deepEqual(await end.next(), { n: 1, hello: { name: 'Ana\'s MacBook', system: 'darwin' } })
    const [run] = s.runs()
    const config = run.args[1]
    assert.deepEqual(run.args, ['-F', config, '-T', LINE_ALIAS, MACHINE], 'the machine names itself by its id, the one word after the host')
    assert.ok(config.startsWith(linePlace(s.door.url) + path.sep), 'its files are in atelier\'s own folder')
    assert.deepEqual(run.env.filter((k) => ['PATH', 'SSH_AUTH_SOCK', 'SSH_ASKPASS', 'HOME', 'XDG_CONFIG_HOME'].includes(k)), [], 'no agent, no askpass, nothing of her environment')
    const known = path.join(path.dirname(config), 'known_hosts')
    assert.equal(run.config, sshConfig({ identity: keyPlace(s.door.url).file, knownHosts: known, proxy: run.config.match(/ProxyCommand (.*)/)[1].split(' ').map((w) => w.slice(1, -1)),
      control: path.join(path.dirname(readState()[s.door.url].running.door), 'line-1') }), 'its connection shared at a socket in the run\'s own door folder alone')
    for (const line of ['IdentitiesOnly yes', 'IdentityAgent none', 'BatchMode yes', 'StrictHostKeyChecking yes', 'GlobalKnownHostsFile /dev/null', 'ClearAllForwardings yes', 'RequestTTY no',
      `ServerAliveInterval ${MACHINE_SSH_ALIVE_S}`, `ServerAliveCountMax ${MACHINE_SSH_ALIVE_COUNT}`, `ConnectTimeout ${MACHINE_SSH_CONNECT_S}`, 'User machine', `HostKeyAlias ${LINE_ALIAS}`])
      assert.ok(run.config.split('\n').includes(`  ${line}`), line)
    assert.ok(!/\.ssh/.test(run.config), 'nothing under ~/.ssh')
    assert.ok(!run.config.includes(LINE_SESSION), 'the sign-in is never in the config')
    const [pipe] = s.door.pipes
    assert.equal(pipe.headers.authorization, `Session ${LINE_SESSION}`)
    assert.equal(pipe.headers['x-atelier-joining'], joining)
    assert.ok(pipe.messages.every((m) => m.op === 2 && m.masked), 'binary messages alone')
    const report = await waitFor('a report at the door', () => s.door.reports.length > 0).then(() => s.door.reports.at(-1))
    assert.equal(report.machine, MACHINE)
    assert.deepEqual(s.door.others.filter((c) => c.url !== '/api/machine/key'), [], 'nothing asked of the portal but the kernel\'s key')
    s.door.apart()
    await waitFor('the joining\'s files removed', () => !fs.existsSync(path.dirname(config)))
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a vouch refused for any reason starts no ssh and dials no pipe, and says why', { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w)
  try {
    await s.door.open()
    const other = crypto.generateKeyPairSync('ed25519')
    const bad = [
      [vouchOf({ privateKey: other.privateKey, person: PERSON, computer: COMPUTER, hostKey, at: at(s.clock) }), VOUCH_SAYS.unsigned],
      [goodVouch(s, { person: 'person:0000000000000000' }), VOUCH_SAYS.otherPerson],
      [goodVouch(s, { kind: 'op' }), VOUCH_SAYS.notAVouch],
      [goodVouch(s, { at: new Date(AT - 3_600_000 * 24).toISOString() }), VOUCH_SAYS.expired],
      [goodVouch(s, { words: `other-use ${hostKey}` }), VOUCH_SAYS.notHostKey],
    ]
    const made = await touchedBy(['mkdtempSync'], async () => {
      for (const [vouch, why] of bad) {
        s.door.joined(vouch)
        await waitFor(why, () => s.said.includes(LINE_SAYS.notJoinedWhy(why)))
      }
    })
    assert.deepEqual(made.filter(([, p]) => p.startsWith(linePlace(s.door.url))), [], 'no joining\'s files made, so no ssh started')
    assert.equal(s.runs().length, 0, 'no ssh started')
    assert.equal(s.door.pipes.length, 0, 'no pipe dialled')
    const { end } = await joinWith(s, goodVouch(s))
    end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    assert.ok((await end.next()).hello)
    assert.equal(s.runs().length, 1)
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a host key other than the one vouched for is refused by ssh, and nothing of the joining is read', { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w)
  try {
    await s.door.open()
    const { end } = await joinWith(s, goodVouch(s), { shown: lineKeyOf(publicLine(crypto.randomBytes(32))) })
    end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    await waitFor('ssh\'s refusal said', () => s.said.some((t) => t.includes('Host key verification failed'))).catch((e) => { console.log('SAID', s.said); throw e })
    assert.equal(s.door.reports.every((r) => r.asks.length === 0), true)
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her answer here goes up the sealed line as her own word once done here, never as a press, and where her computer did not say it takes it, it is not taken', { skip: SCRIPT_TOOLS }, async () => {
  for (const takes of [true, false]) {
    const w = world()
    let answer
    const s = await sealed(w, { held: { asker: { folder: () => new Promise((r) => { answer = r }) } } })
    try {
      await s.door.open()
      const { end } = await joinWith(s, goodVouch(s))
      end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, ...(takes ? { here: true } : {}) } })
      await end.next()
      end.send({ n: 2, ask: { id: ASK, folder: FOLDER, why: 'to copy your invoices' } })
      assert.deepEqual(await end.next(), { n: 2, ok: true })
      await waitFor('the question asked', () => !!answer)
      answer('always')
      if (takes) {
        assert.deepEqual(await end.next(), { here: { answer: { ask: ASK, kind: 'always', folderDigest: folderDigest(FOLDER) } } })
        await waitFor('the allowance said', () => s.said.includes(LINE_SAYS.allowedAlways('Bayard', FOLDER)))
        end.send({ n: 3, look: FOLDER })
        assert.equal((await end.next()).refused, undefined, 'the folder allowed here is read')
      } else {
        await waitFor('not taken said', () => s.said.includes(LINE_SAYS.notTaken(LINE_SAYS.noHere)))
        end.send({ n: 3, given: {} })
        assert.deepEqual(await end.next(), { n: 3, gives: { allowed: [] } }, 'nothing allowed, and nothing sent up before it')
      }
      assert.deepEqual(s.door.others.filter((c) => c.url !== '/api/machine/key'), [], 'no op asked')
    } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

test('her same computer with a new key vouched for is taken and said once, and another computer of hers is joined only by her act at a terminal', { skip: SCRIPT_TOOLS }, async () => {
  const w = world()
  let asked = 0, act = { why: LINE_SAYS.computerNotConfirmed }
  const s = await sealed(w, { held: { asker: { folder: () => null, computer: async () => { asked++; return act } } } })
  try {
    await s.door.open()
    const first = await joinWith(s, goodVouch(s))
    first.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    await first.end.next()
    const rebuilt = lineKeyOf(publicLine(crypto.randomBytes(32)))
    const again = await joinWith(s, vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey: rebuilt, at: at(s.clock) }), { shown: rebuilt })
    again.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    await again.end.next()
    assert.equal(s.said.filter((t) => t === LINE_SAYS.computerKeyChanged).length, 1)
    const moved = 'computer:9f8e7d6c5b4a3a2b'
    s.door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: moved, hostKey, at: at(s.clock) }))
    await waitFor('her answer asked', () => asked === 1)
    await waitFor('not confirmed said', () => s.said.includes(LINE_SAYS.computerNotConfirmed))
    s.door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: moved, hostKey, at: at(s.clock) }))
    const back = await joinWith(s, goodVouch(s, { hostKey: rebuilt }), { shown: rebuilt })
    back.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    await back.end.next()
    assert.equal(asked, 1, 'asked once for that computer in this run')
    assert.equal(s.runs().length, 3, 'no ssh for the other computer')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world()
  const quiet = await sealed(w2)
  try {
    changeEntry(quiet.door.url, (e) => Object.assign(e, { machine: MACHINE, person: PERSON, computer: { id: COMPUTER, key: hostKey } }))
    await quiet.door.open()
    for (let i = 0; i < 2; i++) quiet.door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: 'computer:9f8e7d6c5b4a3a2b', hostKey, at: at(quiet.clock) }))
    const made = await touchedBy(['mkdtempSync'], async () => {
      const pinned = await joinWith(quiet, goodVouch(quiet))
      pinned.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
      await pinned.end.next()
    })
    assert.equal(quiet.said.filter((t) => t === LINE_SAYS.otherComputer(new URL(quiet.door.url).host)).length, 1, 'said once with no terminal, and it stays apart')
    assert.equal(made.filter(([, p]) => p.startsWith(linePlace(quiet.door.url))).length, 1, 'one joining\'s files, the pinned computer\'s')
  } finally { await quiet.stop(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test("a line sign-in the door refuses ends the run with the line's own sentence, and says so as atelier connect's, never login's", { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w, { door: { status: { code: 401, body: { refused: 'the session was revoked' } } } })
  try {
    const r = await within(s.done, 'the line ended')
    assert.deepEqual(r, { code: 3, why: SIGNIN_SAYS.ended(new URL(s.door.url).host), lineEnded: true })
    assert.ok(!r.why.includes('atelier login'))
  } finally { await s.door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the road is the door's only where a door answers with its own mark, today's at the portal where an older host answers that path, and asked again where nothing answered", async () => {
  const serve = (code, type, body) => new Promise((r) => {
    const server = http.createServer((req, res) => { res.writeHead(code, { 'content-type': type }); res.end(body) })
    server.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((d) => server.close(d)) }))
  })
  const cases = [[401, 'application/json', JSON.stringify({ refused: 'sign in', door: true }), 'door'], [403, 'application/json', JSON.stringify({ refused: 'this door takes only…', door: true }), 'door'],
    [401, 'application/json', JSON.stringify({ refused: 'sign in again' }), 'portal'], [403, 'application/json', JSON.stringify({ refused: 'this sign-in only connects this computer' }), 'portal'],
    [401, 'application/json', JSON.stringify({ refused: 'sign in', door: 'yes' }), 'portal'], [401, 'application/json', JSON.stringify({ refused: 'sign in', door: true, more: 1 }), 'portal'],
    [401, 'text/plain', 'not signed in', 'portal'], [401, 'text/html', '<html>sign in</html>', 'portal'], [404, 'text/plain', 'Not found', 'portal'],
    [404, 'application/json', JSON.stringify({ refused: 'no such door' }), 'portal'], [503, 'application/json', JSON.stringify({ refused: 'busy' }), null]]
  for (const [code, type, body, road] of cases) {
    const h = await serve(code, type, body)
    try { assert.equal(await roadAt(h.url, '/machines'), road, `${code} ${type}`) } finally { await h.close() }
  }
  assert.equal(await roadAt('http://127.0.0.1:1', '/machines'), null, 'nothing answered')
})

test('the relay sends what ssh writes as binary messages no larger than the door takes, copies what comes down byte for byte, ends on a text message, and says plainly where node has no web socket client', async () => {
  const door = await machinesDoor()
  try {
    const big = crypto.randomBytes(PIPE_MESSAGE_BYTES * 2 + 1000)
    const input = new PassThrough(), output = new PassThrough(), errors = []
    const out = []
    output.on('data', (d) => out.push(d))
    const ring = await fetch(`${door.url}${door.door}/line`, { method: 'POST', headers: { authorization: `Session ${LINE_SESSION}`, 'content-type': 'application/json' }, body: '{}' })
    const j = door.joined({})
    const ended = relay({ host: door.url, door: door.door, joining: j.joining, session: LINE_SESSION, input, output, error: (t) => errors.push(t) })
    const end = await j.dialled()
    input.write(big)
    await waitFor('every byte up', () => door.pipes[0].messages.reduce((n, m) => n + m.bytes, 0) === big.length)
    assert.ok(door.pipes[0].messages.every((m) => m.bytes <= PIPE_MESSAGE_BYTES && m.op === 2))
    const down = crypto.randomBytes(5000)
    end.bytes(down)
    await waitFor('the bytes down', () => Buffer.concat(out).length === down.length)
    assert.ok(Buffer.concat(out).equals(down))
    end.text()
    assert.equal(await within(ended, 'the relay ended'), 1)
    assert.deepEqual(errors, [PIPE_SAYS.text])
    await ring.body?.cancel()
  } finally { await door.close() }
  const had = globalThis.WebSocket, errors = []
  delete globalThis.WebSocket
  try {
    assert.equal(await relay({ host: 'http://127.0.0.1:1', door: '/machines', joining: 'jn-1', session: LINE_SESSION, input: new PassThrough(), output: new PassThrough(), error: (t) => errors.push(t) }), 1)
    assert.deepEqual(errors, [PIPE_SAYS.noWebSocket(process.version)])
  } finally { globalThis.WebSocket = had }
})

const atelier = (args, env) => atelierRun(args, env)

test('with a door and no sign-in of its own the background asks none and ends quietly saying so, a window asks its own with its key, and atelier connect logout signs out the line alone', { skip: process.platform !== 'darwin' }, async () => {
  const w = world(), door = await machinesDoor()
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '', PATH: path.join(w.top, 'no-tools') }
  try {
    process.env.XDG_CONFIG_HOME = w.config
    keepSession(door.url, { session: 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b', expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
    const bg = await atelier(['connect', 'background', '--host', door.url], env)
    assert.equal(bg.code, 0, bg.err)
    assert.ok(fs.readFileSync(backgroundLog(path.join(w.config, 'atelier'), door.url), 'utf8').includes(SIGNIN_SAYS.atTerminal(new URL(door.url).host)))
    assert.ok(door.bells.every((b) => b.headers.authorization === undefined), "login's sign-in never went to the door")
    const fg = await atelier(['connect', '--host', door.url], env)
    assert.equal(fg.code, 1)
    assert.equal(fg.err.trim(), `atelier connect: ${KEY_SAYS.noKeygen('darwin')}`, 'a window asks its own sign-in, with its own key first')
    assert.ok(!door.others.some((c) => c.url.startsWith('/api/activate')), 'no key, no activation asked')
    keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
    const out = await atelier(['connect', 'logout', '--host', door.url], env)
    assert.equal(out.out.trim(), SIGNIN_SAYS.signedOut(new URL(door.url).host))
    assert.deepEqual(door.others.at(-1), { method: 'POST', url: '/api/logout', authorization: `Session ${LINE_SESSION}` })
    assert.equal(readCredentials()[door.url].session, 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b', "login's sign-in is as it was")
  } finally { await door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a computer that took the door never falls back: its sign-in refused and forgotten, a host answering that path as an older one does is still taken at its door, and login's sign-in never goes there", { skip: process.platform !== 'darwin' }, async () => {
  const w = world(), calls = []
  const older = await new Promise((r) => {
    const server = http.createServer((req, res) => { calls.push({ method: req.method, url: req.url, authorization: req.headers.authorization ?? null }); res.writeHead(401, { 'content-type': 'text/plain' }); res.end('not signed in') })
    server.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((d) => { server.closeAllConnections(); server.close(d) }) }))
  })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '', PATH: path.join(w.top, 'no-tools') }
  try {
    process.env.XDG_CONFIG_HOME = w.config
    keepSession(older.url, { session: 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b', expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
    fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [older.url]: { machine: MACHINE, person: PERSON, sealed: true } }))
    const bg = await atelier(['connect', 'background', '--host', older.url], env)
    assert.equal(bg.code, 0, bg.err)
    assert.ok(fs.readFileSync(backgroundLog(path.join(w.config, 'atelier'), older.url), 'utf8').includes(SIGNIN_SAYS.atTerminal(new URL(older.url).host)))
    assert.deepEqual(calls, [], 'the door is not even asked which road, and nothing goes to the portal: this computer took the door')
  } finally { await older.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the relay stops reading what ssh writes while the pipe holds more than its high water unsent, and reads on once it drained', async () => {
  const door = await machinesDoor()
  try {
    const input = new PassThrough(), output = new PassThrough()
    const ring = await fetch(`${door.url}${door.door}/line`, { method: 'POST', headers: { authorization: `Session ${LINE_SESSION}`, 'content-type': 'application/json' }, body: '{}' })
    const j = door.joined({})
    let paused = 0
    const pause = input.pause.bind(input)
    input.pause = () => { paused++; return pause() }
    const ended = relay({ host: door.url, door: door.door, joining: j.joining, session: LINE_SESSION, input, output, error: () => {}, settings: { highWaterBytes: 1024, drainMs: 1 } })
    await j.dialled()
    const before = paused
    input.write(crypto.randomBytes(PIPE_MESSAGE_BYTES * 4))
    await waitFor('reading stopped', () => paused > before)
    await waitFor('every byte up', () => door.pipes[0].messages.reduce((n, m) => n + m.bytes, 0) === PIPE_MESSAGE_BYTES * 4)
    await waitFor('reading again', () => !input.isPaused())
    input.end()
    assert.equal(await within(ended, 'the relay ended'), 0)
    await ring.body?.cancel()
  } finally { await door.close() }
})

test("this computer's own sign-in refused at the door ends the background quietly with the line's sentence and is forgotten here, login's left as it was", { skip: process.platform !== 'darwin' }, async () => {
  const w = world(), door = await machinesDoor({ key: OURS_PEM, status: { code: 401, body: { refused: 'the session was revoked' } } })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '', PATH: path.join(w.top, 'no-tools') }
  try {
    process.env.XDG_CONFIG_HOME = w.config
    keepSession(door.url, { session: 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b', expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
    keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
    const bg = await atelier(['connect', 'background', '--host', door.url], env)
    assert.equal(bg.code, 0, bg.err)
    assert.ok(fs.readFileSync(backgroundLog(path.join(w.config, 'atelier'), door.url), 'utf8').includes(SIGNIN_SAYS.ended(new URL(door.url).host)))
    assert.equal(lineSigninAt(door.url), null, 'forgotten, so the next run at a terminal asks it again')
    assert.equal(readCredentials()[door.url].session, 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b')
    assert.ok(door.bells.every((b) => b.headers.authorization === `Session ${LINE_SESSION}`), "login's sign-in never went to the door")
  } finally { await door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the door's path is the one the system names with its kernel's key, so a copy's door at its own path is reached, and /machines only where the answer names none", { skip: SCRIPT_TOOLS }, async () => {
  const w = world(), s = await sealed(w, { door: { door: '/staging/machines', names: true } })
  try {
    await s.door.open()
    assert.equal(s.door.bells.length, 1, 'the bell rang at the copy\'s own path')
    const { end } = await joinWith(s, goodVouch(s))
    end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    assert.ok((await end.next()).hello, 'its pipe dialled there too')
    await waitFor('a report at the copy\'s door', () => s.door.reports.length > 0)
    assert.deepEqual(s.door.others.filter((c) => c.url !== '/api/machine/key'), [], 'nothing asked at /machines')
    assert.equal(JSON.parse(fs.readFileSync(path.join(w.config, 'atelier', 'machine.json'), 'utf8'))[s.door.url].door, '/staging/machines', 'kept with the key, for the next run\'s road')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the system\'s key she compared under the code is the one kept: a portal that serves another after her approval ends the run as a changed key, and one that serves the same goes on', { skip: SCRIPT_TOOLS }, async () => {
  const other = crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString()
  for (const [compared, ends] of [[other, true], [OURS_PEM, false]]) {
    const w = world(), s = await sealed(w, { kept: { person: PERSON }, before: (url) => keptCompared(url, compared, new Date(AT).toISOString()) })
    try {
      if (ends) assert.deepEqual(await within(s.done, 'the end of the run'), { code: 1, why: LINE_SAYS.keyChanged })
      else { await s.door.open(); assert.equal(s.said.some((t) => t.startsWith('The system\'s key:')), false, 'already shown under the code') }
    } finally { if (!ends) await s.stop(); else await s.door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

test('a door\'s path kept in the file is taken only in the shape a door\'s path has, so an edit of it never sends the bell elsewhere', { skip: SCRIPT_TOOLS }, async () => {
  for (const door of ['nonsense', '@elsewhere.example/machines', '/machines/../x', '//elsewhere.example']) {
    const w = world(), s = await sealed(w, { kept: { person: PERSON, key: OURS_PEM, keyFor: `${PERSON} ${EXPIRES}`, door } })
    try {
      await s.door.open()
      assert.equal(s.door.bells.length, 1, `${door}: the bell rang at the door's own path`)
    } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
  assert.equal(doorPathOf({ door: '/staging/machines' }), '/staging/machines')
})

test('a test runs atelier itself only with HOME, XDG_CONFIG_HOME and the fixture\'s home in a fixture folder, never the home of the person running it', () => {
  const w = world()
  try {
    const real = os.userInfo().homedir
    assert.throws(() => fixtureEnv({ ...process.env, HOME: real, XDG_CONFIG_HOME: w.config }), /HOME in a fixture folder/)
    assert.throws(() => fixtureEnv({ HOME: w.home, XDG_CONFIG_HOME: path.join(real, '.config') }), /XDG_CONFIG_HOME in a fixture folder/)
    assert.throws(() => fixtureEnv({ HOME: w.home }), /XDG_CONFIG_HOME in a fixture folder of its own, not unset/)
    assert.throws(() => fixtureEnv({ HOME: '/etc', XDG_CONFIG_HOME: w.config }), /HOME/)
    assert.throws(() => fixtureEnv({ HOME: w.home, XDG_CONFIG_HOME: w.config, [FIXTURE_HOME]: real }), new RegExp(`${FIXTURE_HOME} in a fixture folder`))
    const fine = homeEnv(w)
    assert.equal(fixtureEnv(fine), fine)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})
