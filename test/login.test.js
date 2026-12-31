// atelier login / whoami / logout (login.js, whoami.js, logout.js) — the identity verbs, exercised through the
// real CLI against an in-process fake of the host API's routes: the session
// kept private and never printed, whoami in words, sign-out ends it on the host.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { screen, SCENE, SCENE_WIDTH } from '../login-screen.js'
import { resolveHost, unreachable, DEFAULT_HOST } from '../session.js'
import { stayName } from '../connect-stay.js'
import { atelierRun, homeEnv } from './connect-world.js'
import { MODES, ON_WINDOWS } from './on-windows.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLI = path.resolve(HERE, '..', 'cli.js')
const NUMBER = '+15555550100'
const CODE = '123456'
const SECRET = 'sess_test_9f3c2a7d1e5b4c60a8d2f1e3b7c9a0d4'
const HANDLE = 'h_2b8e0c4f6a1d3e5f7a9b0c2d4e6f8a1b'

// The fake host: one person, one code, sessions it handed out.
async function fakeHost() {
  const sessions = new Set()
  const calls = []
  const activation = { polls: 0, spent: false, machine: null }
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    calls.push({ method: req.method, url: req.url, body, auth: req.headers.authorization || null })
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    const sessionOf = () => (req.headers.authorization || '').replace(/^Session /, '')
    if (req.method === 'POST' && req.url === '/api/login') return send(202, { sent: true })
    if (req.method === 'POST' && req.url === '/api/login/code') {
      if (body.number !== NUMBER || body.code !== CODE) return send(401, { refused: 'That code is not the one we sent.' })
      sessions.add(SECRET)
      return send(200, { session: SECRET, expires: '2026-10-31T12:00:00.000Z', person: { id: 'p_alex', name: 'Alex' } })
    }
    if (req.method === 'GET' && req.url === '/api/whoami') {
      if (!sessions.has(sessionOf())) return send(401, { refused: 'No session.' })
      return send(200, { person: { id: 'p_alex', name: 'Alex' }, expires: '2026-10-31T12:00:00.000Z',
        grants: ['chat:c2d8e1#member@person:7f3a2c', 'sandbox:3d9f04#watch@person:7f3a2c', 'session:5e55aa#of@person:7f3a2c'] })
    }
    // the activation: a code for the machine, waiting until the person approves it on the page, then the session once
    if (req.method === 'POST' && req.url === '/api/activate/new') {
      activation.machine = body.machine
      return send(201, { code: 'DOJ83-KKIUQ', handle: HANDLE, expires: new Date(Date.now() + 600_000).toISOString() })
    }
    if (req.method === 'GET' && req.url === `/api/activate/${HANDLE}`) {
      if (activation.spent) return send(200, { state: 'spent' })
      if (++activation.polls < 2) return send(200, { state: 'waiting' })
      activation.spent = true
      sessions.add(SECRET)
      return send(200, { state: 'approved', session: SECRET, expires: '2026-10-31T12:00:00.000Z', person: { id: 'p_alex', name: 'Alex' } })
    }
    if (req.method === 'POST' && req.url === '/api/logout') {
      if (!sessions.delete(sessionOf())) return send(401, { refused: 'No session.' })
      return send(200, { ok: true })
    }
    send(404, { refused: 'No such route.' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    calls, sessions, activation,
    close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }),
  }
}

// A browser that only writes down what it was asked to open: the login opens the link itself, and a test must never
// open a real one on the machine running it ($BROWSER is the opener's first choice, login-screen.js).
function fakeBrowser(home) {
  const bin = path.join(home, 'browser.sh')
  fs.writeFileSync(bin, `#!/bin/sh\nprintf '%s' "$1" > "${path.join(home, 'opened')}"\n`, { mode: 0o755 })
  return bin
}
async function opened(home) {
  const f = path.join(home, 'opened')
  for (let i = 0; i < 50 && !fs.existsSync(f); i++) await new Promise((r) => setTimeout(r, 50))
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null
}

// async spawn — spawnSync would block the fake host living in this process
function cli(home, args, { env = {}, input, cwd = home } = {}) {
  return new Promise((resolve) => {
    const childEnv = { ...process.env, HOME: home, BROWSER: fakeBrowser(home), ...env }
    if (!('ATELIER_HOST' in env)) delete childEnv.ATELIER_HOST
    if (!('XDG_CONFIG_HOME' in env)) delete childEnv.XDG_CONFIG_HOME
    delete childEnv.ATELIER_NETWORK
    const p = spawn(process.execPath, [CLI, ...args], { cwd, env: childEnv, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => { stdout += d })
    p.stderr.on('data', (d) => { stderr += d })
    p.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }))
    if (input != null) p.stdin.write(input)
    p.stdin.end()
  })
}

const tmpHome = () => fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-login-'))
const credFile = (home) => path.join(home, '.config', 'atelier', 'credentials')
const creds = (home) => JSON.parse(fs.readFileSync(credFile(home), 'utf8'))

test('a host that cannot be reached is said so, and when none was chosen (no --host, no ATELIER_HOST, no login) the sentence says no host was chosen and how to choose one', async () => {
  const plain = (host) => `the host at ${host} cannot be reached`
  const kept = { ATELIER_HOST: process.env.ATELIER_HOST, HOME: process.env.HOME, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME }
  const signedInNowhere = tmpHome()
  try {
    delete process.env.ATELIER_HOST
    delete process.env.XDG_CONFIG_HOME
    process.env.HOME = signedInNowhere
    assert.equal(resolveHost(), DEFAULT_HOST)
    assert.equal(unreachable(DEFAULT_HOST), `${plain(DEFAULT_HOST)}: no host was chosen, and nothing answers at the default · choose one: --host <url>, or ATELIER_HOST=<url> for every call`)
    assert.equal(resolveHost(DEFAULT_HOST), DEFAULT_HOST)
    assert.equal(unreachable(DEFAULT_HOST), plain(DEFAULT_HOST), '--host names the default: it was chosen')
    process.env.ATELIER_HOST = DEFAULT_HOST
    resolveHost()
    assert.equal(unreachable(DEFAULT_HOST), plain(DEFAULT_HOST), 'ATELIER_HOST names it: it was chosen')
  } finally {
    for (const [k, v] of Object.entries(kept)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
    fs.rmSync(signedInNowhere, { recursive: true, force: true })
  }
  const nowhere = 'http://127.0.0.1:1', home = tmpHome()
  try {
    fs.mkdirSync(path.dirname(credFile(home)), { recursive: true, mode: 0o700 })
    fs.writeFileSync(credFile(home), JSON.stringify({ [nowhere]: { session: SECRET } }), { mode: 0o600 })
    for (const [args, env] of [[['whoami', '--host', nowhere], {}], [['whoami'], { ATELIER_HOST: nowhere }]]) {
      const r = await cli(home, args, { env })
      assert.equal(r.code, 1, r.out)
      assert.equal(r.stderr, `\natelier whoami: ${plain(nowhere)}\n\n`)
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }) }
})

// a home signed in at each of `hosts`, in that order
function signedInAt(...hosts) {
  const home = tmpHome()
  fs.mkdirSync(path.dirname(credFile(home)), { recursive: true, mode: 0o700 })
  fs.writeFileSync(credFile(home), JSON.stringify(Object.fromEntries(hosts.map((h) => [h, { session: SECRET, expires: '2099-10-31T12:00:00.000Z', person: { id: 'p_alex', name: 'Alex' } }]))), { mode: 0o600 })
  return home
}

test('a verb given no host acts on the host of the one login this machine holds; signed in at several, it names them and how to choose; signed in nowhere, the default', async () => {
  const host = await fakeHost()
  host.sessions.add(SECRET)
  const elsewhere = 'http://127.0.0.1:9'
  try {
    const one = signedInAt(host.url)
    const me = await cli(one, ['whoami'])
    assert.equal(me.code, 0, me.out)
    assert.equal(me.stdout, `\n  acting as Alex · at ${host.url}\n\n`)

    const several = signedInAt(host.url, elsewhere)
    const which = await cli(several, ['whoami'])
    assert.equal(which.code, 2, which.out)
    assert.equal(which.stderr, `\natelier whoami: signed in at ${host.url} and ${elsewhere}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call\n\n`)
    assert.equal((await cli(several, ['whoami', '--host', host.url])).code, 0, '--host chooses')
    assert.equal((await cli(several, ['whoami'], { env: { ATELIER_HOST: host.url } })).code, 0, 'ATELIER_HOST chooses')
    const made = await cli(several, ['create', 'todo'])
    assert.equal(made.code, 2, made.out)
    assert.match(made.stderr, /atelier create: signed in at .* and .*, and no host was chosen/)
    assert.ok(!fs.existsSync(path.join(several, 'todo')), 'nothing is made before the host is chosen')

    // inside a module folder whose remote atelier names a host, that host
    const mod = path.join(several, 'notes')
    fs.mkdirSync(mod)
    fs.writeFileSync(path.join(mod, 'module.json'), '{ "name": "notes" }\n')
    spawnSync('git', ['init', '-q'], { cwd: mod })
    spawnSync('git', ['remote', 'add', 'atelier', `${host.url}/git/alex/notes.git`], { cwd: mod })
    const there = await cli(several, ['whoami'], { cwd: mod })
    assert.equal(there.code, 0, there.out)
    assert.match(there.stdout, new RegExp(`acting as Alex · at ${host.url}`))

    // the one login's host is the one logout leaves
    const out = await cli(one, ['logout'])
    assert.equal(out.code, 0, out.out)
    assert.match(out.stdout, new RegExp(`signed out of ${host.url}`))
    assert.equal(creds(one)[host.url], undefined)

    // signed in nowhere: the default, named in the sentence, and nothing is asked of it before a session is found
    const nowhere = tmpHome()
    const none = await cli(nowhere, ['whoami'])
    assert.equal(none.code, 3, none.out)
    assert.equal(none.stderr, `\natelier whoami: not signed in at ${DEFAULT_HOST} · atelier login\n\n`)
    assert.ok(!(me.out + which.out + there.out + out.out).includes(SECRET), 'the session is never printed')
  } finally { await host.close() }
})

// `home` paired with each of `hosts` and no run going: the mark atelier connect keeps from the approval of this computer
// until its logout, in machine.json, or, `byApp`, in the file the Atelier app's run keeps for that host
function pairedWith(home, hosts, { byApp = false } = {}) {
  const dir = path.dirname(credFile(home)), entry = { machine: 'machine:0a1b2c3d', person: 'p_alex', allowed: [], sealed: true }
  if (!byApp) return fs.writeFileSync(path.join(dir, 'machine.json'), JSON.stringify(Object.fromEntries(hosts.map((h) => [h, entry]))), { mode: 0o600 })
  for (const h of hosts) {
    fs.mkdirSync(path.join(dir, 'app', stayName(h)), { recursive: true })
    fs.writeFileSync(path.join(dir, 'app', stayName(h), 'machine.json'), JSON.stringify({ [h]: entry }), { mode: 0o600 })
  }
}

test('a paired computer signed in at several hosts acts on the host it is paired with, its line up or not; --host, ATELIER_HOST and the remote of the module folder still win', async () => {
  const paired = await fakeHost(), other = await fakeHost()
  for (const h of [paired, other]) h.sessions.add(SECRET)
  try {
    for (const byApp of [false, true]) {
      const home = signedInAt(other.url, paired.url)
      pairedWith(home, [paired.url], { byApp })
      const me = await cli(home, ['whoami'])
      assert.deepEqual([me.code, me.stdout, me.stderr], [0, `\n  acting as Alex · at ${paired.url} · paired with this computer\n\n`, ''], byApp ? 'kept by the app' : 'kept by atelier connect')

      const mod = path.join(home, 'notes')
      fs.mkdirSync(mod)
      fs.writeFileSync(path.join(mod, 'module.json'), '{ "name": "notes" }\n')
      spawnSync('git', ['init', '-q'], { cwd: mod })
      spawnSync('git', ['remote', 'add', 'atelier', `${other.url}/git/alex/notes.git`], { cwd: mod })
      for (const [what, args, how] of [['--host', ['whoami', '--host', other.url], {}], ['ATELIER_HOST', ['whoami'], { env: { ATELIER_HOST: other.url } }], ['the remote', ['whoami'], { cwd: mod }]]) {
        const r = await cli(home, args, how)
        assert.deepEqual([r.code, r.stdout], [0, `\n  acting as Alex · at ${other.url}\n\n`], `${what} wins`)
      }
    }
  } finally { await paired.close(); await other.close() }
})

test('a paired computer not signed in at its host says so and how to sign in there, whatever other login it holds; that login lands at that host', async () => {
  const paired = await fakeHost(), other = 'http://127.0.0.1:9'
  try {
    const home = signedInAt(other)
    pairedWith(home, [paired.url])
    const none = await cli(home, ['whoami'])
    assert.deepEqual([none.code, none.stderr], [3, `\natelier whoami: not signed in at ${paired.url} · atelier login\n\n`])
    const signed = await cli(home, ['login', '--no-browser'])
    assert.equal(signed.code, 0, signed.out)
    assert.equal(creds(home)[paired.url].session, SECRET)
  } finally { await paired.close() }
})

test('a computer paired with several hosts names them and how to choose, one login or more; one whose pairing ended acts as if it never was', async () => {
  const a = 'http://127.0.0.1:9', b = 'http://127.0.0.1:10', c = 'http://127.0.0.1:11'
  for (const logins of [[a], [a, b, c]]) {
    const home = signedInAt(...logins)
    pairedWith(home, [a])
    pairedWith(home, [b], { byApp: true })
    const which = await cli(home, ['whoami'])
    assert.deepEqual([which.code, which.stderr], [2, `\natelier whoami: this computer is paired with ${a} and ${b}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call\n\n`])
  }
  const home = signedInAt(a, b)
  pairedWith(home, [a])
  const out = await atelierRun(['connect', 'logout'], { PATH: process.env.PATH, ...homeEnv({ home, config: path.join(home, '.config') }) })
  assert.equal(out.code, 0, out.err)
  const which = await cli(home, ['whoami'])
  assert.deepEqual([which.code, which.stderr], [2, `\natelier whoami: signed in at ${a} and ${b}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call\n\n`])
})

test('the session is kept private, per host (0600 in a 0700 folder), and never reaches the terminal', async () => {
  const host = await fakeHost()
  const home = tmpHome()
  try {
    const r = await cli(home, ['login', '--host', host.url, '--network', 'fake', NUMBER, '--code', CODE])
    assert.equal(r.code, 0, r.out)
    assert.match(r.stdout, /signed in as Alex/)
    assert.ok(!r.out.includes(SECRET), 'the session must never reach the terminal')
    assert.equal(creds(home)[host.url].session, SECRET)
    if (MODES) return
    assert.equal(fs.statSync(credFile(home)).mode & 0o777, 0o600)
    assert.equal(fs.statSync(path.dirname(credFile(home))).mode & 0o777, 0o700)
  } finally { await host.close() }
})

test('a code typed at the prompt goes back with what the host answered its ask with, so a host that takes a code only beside its ask signs in', async () => {
  // a host that ties a code to its ask: the ask's answer sets a handle, and the code is taken only with that handle beside it
  const SIGNIN = 'sg_7c1e9a3b5d2f4a6c8e0b1d3f5a7c9e2b'
  const seen = []
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(obj)) }
    if (req.url === '/api/login') return send(202, { sent: true }, { 'set-cookie': [`__Host-atelier_signin=${SIGNIN}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=600`] })
    if (req.url === '/api/login/code') {
      seen.push(req.headers.cookie ?? null)
      if (req.headers.cookie !== `__Host-atelier_signin=${SIGNIN}` || body.code !== CODE) return send(401, { refused: 'That code was not asked for here.' })
      return send(200, { session: SECRET, expires: '2026-10-31T12:00:00.000Z', person: { id: 'p_alex', name: 'Alex' } })
    }
    send(404, { refused: 'No such route.' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${server.address().port}`
  const home = tmpHome()
  try {
    const r = await cli(home, ['login', '--host', url, '--network', 'fake', NUMBER], { input: `${CODE}\n` })
    assert.equal(r.code, 0, r.out)
    assert.match(r.stdout, /signed in as Alex/)
    assert.deepEqual(seen, [`__Host-atelier_signin=${SIGNIN}`])
    assert.ok(!r.out.includes(SIGNIN), 'the handle must never reach the terminal')
    assert.ok(!JSON.stringify(creds(home)).includes(SIGNIN), 'the handle is kept nowhere')
  } finally { server.closeAllConnections(); await new Promise((r) => server.close(r)); fs.rmSync(home, { recursive: true, force: true }) }
})

test('the credentials live under XDG_CONFIG_HOME when it is set, else under ~/.config', async () => {
  const host = await fakeHost()
  const home = tmpHome()
  const config = path.join(home, 'elsewhere')
  try {
    const env = { XDG_CONFIG_HOME: config }
    assert.equal((await cli(home, ['login', '--host', host.url, '--network', 'fake', NUMBER, '--code', CODE], { env })).code, 0)
    assert.equal(JSON.parse(fs.readFileSync(path.join(config, 'atelier', 'credentials'), 'utf8'))[host.url].session, SECRET)
    assert.ok(!fs.existsSync(credFile(home)), 'nothing under ~/.config')
    assert.equal((await cli(home, ['whoami', '--host', host.url], { env })).code, 0)
    assert.equal((await cli(home, ['whoami', '--host', host.url])).code, 3, 'without it, ~/.config holds no session')
  } finally { await host.close() }
})

test('whoami says in words who this machine acts as and where, never with a raw grant line or the session', async () => {
  const host = await fakeHost()
  const home = tmpHome()
  try {
    assert.equal((await cli(home, ['login', '--host', host.url, '--network', 'fake', NUMBER, '--code', CODE])).code, 0)
    const g = await cli(home, ['whoami', '--grants', '--host', host.url])
    assert.equal(g.code, 0, g.out)
    assert.match(g.stdout, new RegExp(`acting as Alex · at ${host.url}\n    a member of chat:c2d8e1\n    may watch sandbox:3d9f04\n`))
    assert.ok(!g.stdout.includes('#'), 'no raw grant line')
    assert.ok(!g.out.includes(SECRET))
  } finally { await host.close() }
})

test('sign-out is one revoke: logout ends the session on the host and forgets it here', async () => {
  const host = await fakeHost()
  const home = tmpHome()
  try {
    assert.equal((await cli(home, ['login', '--host', host.url, '--network', 'fake', NUMBER, '--code', CODE])).code, 0)
    const r = await cli(home, ['logout', '--host', host.url])
    assert.equal(r.code, 0, r.out)
    assert.equal(host.sessions.size, 0)
    assert.equal(creds(home)[host.url], undefined)
    assert.equal((await cli(home, ['whoami', '--host', host.url])).code, 3)
  } finally { await host.close() }
})

test('atelier login without a number activates through the portal and stores the session', async () => {
  const host = await fakeHost()
  const home = tmpHome()
  try {
    const r = await cli(home, ['login', '--host', host.url])
    assert.equal(r.code, 0, r.out)
    // no terminal here: the words of the screen only, the browser opened on the link with the code in it
    const version = JSON.parse(fs.readFileSync(path.resolve(HERE, '..', 'package.json'), 'utf8')).version
    const link = `${host.url}/activate?code=DOJ83-KKIUQ`
    // the browser here is a script, which Windows starts none of: there the words say that none opened
    const [how, above] = ON_WINDOWS ? ['open the link below in a browser where you are signed in, and approve it.', 'The link'] : ['approve it in the browser that just opened.', "Browser didn't open? Use the link below"]
    assert.equal(r.stdout, `Welcome to the atelier · ${version}\n\n`
      + `This signs this terminal in to your atelier at ${host.url}: ${how}\n\n`
      + `${above}\n${link}\nCode DOJ83-KKIUQ\n\nwaiting … signed in as Alex\n`)
    if (!ON_WINDOWS) assert.equal(await opened(home), link)
    assert.equal(host.activation.machine, os.hostname().replace(/\.local$/, ''))
    assert.ok(!r.out.includes(SECRET) && !r.out.includes(HANDLE), 'the session and the handle never reach the terminal')
    assert.equal(creds(home)[host.url].session, SECRET)
    assert.match((await cli(home, ['whoami', '--host', host.url])).stdout, new RegExp(`acting as Alex · at ${host.url}`))
  } finally { await host.close() }
})

test('the login screen draws the title, a horse in block characters, the link with the code and the code, and with --plain the words alone', async () => {
  const link = 'http://127.0.0.1:4350/activate?code=DOJ83-KKIUQ'
  const drawn = screen({ version: '0.22.0', host: 'http://127.0.0.1:4350', link, code: 'DOJ83-KKIUQ', opened: true, canCopy: true, art: true })
  const bare = drawn.replace(/\x1b\[[0-9;]*m/g, '')
  assert.match(bare, /^Welcome to the atelier · 0\.22\.0\n/)
  assert.ok(bare.includes(link + '\n') && bare.includes('Code DOJ83-KKIUQ\n'))
  assert.ok(bare.includes("Browser didn't open? Use the link below (c to copy)"))
  assert.ok(/[▀▄█]/.test(bare), 'the scene is drawn in block characters')
  // the scene: two pixel rows a line, every line as wide as the rules around it, every letter a colour of the palette
  assert.ok(SCENE.every((row) => row.length === SCENE_WIDTH && /^[.*adkgcCm]+$/.test(row)))
  const lines = bare.split('\n'), rule = '·'.repeat(SCENE_WIDTH)
  const top = lines.indexOf(rule), bottom = lines.indexOf(rule, top + 1)
  assert.equal(bottom - top - 1, SCENE.length / 2)
  assert.ok(lines.slice(top + 1, bottom).every((l) => [...l].length === SCENE_WIDTH))
  assert.ok(!/paste|enter the code/i.test(bare), 'nothing is typed back into the terminal in this flow')

  // the real CLI with --plain and --no-browser: no colour, no block character, nothing opened
  const host = await fakeHost()
  const home = tmpHome()
  try {
    const r = await cli(home, ['login', '--host', host.url, '--plain', '--no-browser'])
    assert.equal(r.code, 0, r.out)
    assert.ok(!/[▀▄█\x1b]/.test(r.stdout), 'no block character and no colour')
    assert.ok(r.stdout.includes(`${host.url}/activate?code=DOJ83-KKIUQ\nCode DOJ83-KKIUQ\n`))
    assert.match(r.stdout, /open the link below in a browser where you are signed in/)
    assert.match(r.stdout, /waiting … signed in as Alex\n$/)
    assert.equal(await opened(home), null, '--no-browser opens nothing')
  } finally { await host.close() }
})
