// atelier connect's own sign-in (connect-signin.js): asked by its own line activation { machine, line: true, key }, the
// code and the key's fingerprint said for her to compare on Activate, and kept apart from atelier login's, readable by
// her alone; a sign-in of another kind answered is signed out at once and never kept; signing the line out is its own
// act and leaves login's sign-in as it was. The host is a stand-in on this machine; no browser is ever opened.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { askLineSignin, lineSigninAt, keepLineSignin, forgetLineSignin, lineSignOut, lineSigninsPath, SIGNIN_SAYS } from '../connect-signin.js'
import { credentialsPath, readCredentials, keepSession } from '../session.js'
import { fingerprintOf } from '../machine-key.js'
import { kernelKeyFingerprint } from '../machine-line.js'
import { publicLine } from './fake-ssh-keygen.js'
import { LINE_SESSION } from './machine-door.js'

const LOGIN = 'sess_login_2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b'
const PERSON = { id: 'person:7a1c3e5f9b2d4c6e', name: 'Ana' }

function place() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-signin-')))
  process.env.XDG_CONFIG_HOME = path.join(top, 'config')
  return { top, end: () => fs.rmSync(top, { recursive: true, force: true }) }
}

/* A host that makes one activation, its start carrying `kernelKey` (none for null, as an older host's), and answers it `answer`
 * once asked `waits` times; every call is kept in `calls`. */
async function activations({ answer = { state: 'approved', session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON }, waits = 1, made = 201, kernelKey = KERNEL_PEM, refused = 'not now' } = {}) {
  const calls = []
  let asked = 0
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null
    calls.push({ method: req.method, url: req.url, body, authorization: req.headers.authorization ?? null })
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.method === 'POST' && req.url === '/api/activate/new') return made === 201 ? send(201, { code: 'ABCDE-FGHJK', handle: 'h-1', expires: new Date(Date.now() + 60_000).toISOString(), ...(kernelKey === null ? {} : { kernelKey }) }) : send(made, { refused })
    if (req.method === 'GET' && req.url === '/api/activate/h-1') return send(200, ++asked > waits ? answer : { state: 'waiting' })
    if (req.method === 'POST' && req.url === '/api/logout') return send(200, { ok: true })
    send(404, { refused: 'no such route' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, calls, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

const key = publicLine(crypto.randomBytes(32))
const KERNEL_PEM = crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString()

test("atelier connect asks its own line activation with the machine's name and its key, says the code and the key's fingerprint, and keeps the line sign-in apart from login's", async () => {
  const p = place(), host = await activations()
  try {
    keepSession(host.url, { session: LOGIN, expires: '2027-01-01T00:00:00.000Z', person: PERSON })
    const loginBefore = fs.readFileSync(credentialsPath(), 'utf8')
    const said = [], opened = [], order = []
    const r = await askLineSignin({ host: host.url, name: 'studio', key, say: (t) => { said.push(t); order.push('said') }, open: (link) => { opened.push(link); order.push('opened'); return true }, askMs: 10 })
    assert.equal(r.why, undefined, r.why)
    assert.deepEqual(host.calls[0], { method: 'POST', url: '/api/activate/new', body: { machine: 'studio', line: true, key }, authorization: null }, 'no sign-in goes with it')
    assert.ok(host.calls.every((c) => c.authorization === null), "login's sign-in never goes to ask for the line's")
    assert.equal(said.join('\n'), SIGNIN_SAYS.approve(`${host.url}/activate?code=ABCDE-FGHJK`, 'ABCDE-FGHJK', fingerprintOf(key), kernelKeyFingerprint(KERNEL_PEM)))
    const lines = said.join('\n').split('\n')
    assert.deepEqual(lines.slice(lines.findIndex((l) => l.startsWith('The code:')) + 1, -1), [`This computer's key: ${fingerprintOf(key)}`, `The system's key: ${kernelKeyFingerprint(KERNEL_PEM)}`], 'under the code, each on its own line, as her page labels them')
    assert.deepEqual(order, ['said', 'opened'], 'said before the browser opens')
    assert.equal(r.kernelKey, KERNEL_PEM, 'the key she compared, handed on to be kept')
    assert.match(said.join('\n'), /SHA256:/)
    assert.deepEqual(opened, [`${host.url}/activate?code=ABCDE-FGHJK`])
    assert.deepEqual(lineSigninAt(host.url), { session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON })
    assert.equal(fs.readFileSync(credentialsPath(), 'utf8'), loginBefore, "login's file is untouched")
    assert.equal(readCredentials()[host.url].session, LOGIN)
    assert.notEqual(lineSigninsPath(), credentialsPath())
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(lineSigninsPath()).mode & 0o777, 0o600)
      assert.equal(fs.statSync(path.dirname(lineSigninsPath())).mode & 0o777, 0o700)
    }
  } finally { await host.close(); p.end() }
})

test("login's sign-in is never taken for the line, and a sign-in of another kind kept for the line is never used", () => {
  const p = place()
  try {
    keepSession('https://portal.example.com', { session: LOGIN, expires: '2027-01-01T00:00:00.000Z', person: PERSON })
    assert.equal(lineSigninAt('https://portal.example.com'), null)
    keepLineSignin('https://portal.example.com', { session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON })
    assert.equal(lineSigninAt('https://portal.example.com').session, LINE_SESSION)
    const file = JSON.parse(fs.readFileSync(lineSigninsPath(), 'utf8'))
    file['https://portal.example.com'].session = LOGIN
    fs.writeFileSync(lineSigninsPath(), JSON.stringify(file))
    assert.equal(lineSigninAt('https://portal.example.com'), null, 'a sign-in without the line\'s mark is no line sign-in')
    forgetLineSignin('https://portal.example.com')
    assert.equal(lineSigninAt('https://portal.example.com'), null)
    assert.equal(readCredentials()['https://portal.example.com'].session, LOGIN)
  } finally { p.end() }
})

test('a sign-in answered that is not of the line\'s kind is signed out at once and never kept, and a refused, spent or ended activation keeps nothing', async () => {
  const p = place()
  try {
    const full = await activations({ answer: { state: 'approved', session: LOGIN, expires: '2027-01-11T10:00:00.000Z', person: PERSON } })
    try {
      const r = await askLineSignin({ host: full.url, name: 'studio', key, say: () => {}, askMs: 10 })
      assert.deepEqual(r, { why: SIGNIN_SAYS.notALine(new URL(full.url).host) })
      assert.deepEqual(full.calls.at(-1), { method: 'POST', url: '/api/logout', body: null, authorization: `Session ${LOGIN}` }, 'signed out with that session')
      assert.equal(lineSigninAt(full.url), null)
      assert.equal(readCredentials()[full.url], undefined, 'nor kept as login\'s')
    } finally { await full.close() }
    for (const [setup, why] of [[{ answer: { state: 'spent' } }, SIGNIN_SAYS.spent], [{ made: 429 }, 'not now']]) {
      const h = await activations(setup)
      try {
        assert.deepEqual(await askLineSignin({ host: h.url, name: 'studio', key, say: () => {}, askMs: 10 }), { why })
        assert.equal(lineSigninAt(h.url), null)
      } finally { await h.close() }
    }
    const late = await activations({ waits: Infinity })
    try {
      assert.deepEqual(await askLineSignin({ host: late.url, name: 'studio', key, say: () => {}, askMs: 10, codeMs: 50 }), { why: SIGNIN_SAYS.expired })
    } finally { await late.close() }
  } finally { p.end() }
})

test("signing the line out is atelier connect's own act: the host is told with the line's sign-in, it is forgotten here, and login's stays as it was", async () => {
  const p = place(), host = await activations()
  try {
    keepSession(host.url, { session: LOGIN, expires: '2027-01-01T00:00:00.000Z', person: PERSON })
    assert.deepEqual(await lineSignOut({ host: host.url }), { said: SIGNIN_SAYS.none(new URL(host.url).host), told: true })
    assert.equal(host.calls.length, 0, 'with none kept nothing is asked')
    keepLineSignin(host.url, { session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON })
    assert.deepEqual(await lineSignOut({ host: host.url }), { said: SIGNIN_SAYS.signedOut(new URL(host.url).host), told: true })
    assert.deepEqual(host.calls, [{ method: 'POST', url: '/api/logout', body: null, authorization: `Session ${LINE_SESSION}` }])
    assert.equal(lineSigninAt(host.url), null)
    assert.equal(readCredentials()[host.url].session, LOGIN)
    // a host that takes the ask and never answers it, and one that is not there
    const silent = http.createServer(() => {}), quiet = `http://localhost:${await new Promise((done) => silent.listen(0, () => done(silent.address().port)))}`
    keepLineSignin(quiet, { session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON })
    const asked = lineSignOut({ host: quiet })
    await new Promise((done) => silent.once('request', done))
    assert.equal(lineSigninAt(quiet), null, 'forgotten here before the host answers')
    assert.deepEqual(await asked, { said: SIGNIN_SAYS.untold(new URL(quiet).host), told: false }, 'and one that never answers is not waited for beyond a bound, and said')
    silent.closeAllConnections(); silent.close()
  } finally { await host.close(); p.end() }
})

test("a line start with no system's key, one not in its form, or one the portal cannot read now opens no browser and asks nothing more, each said in this program's words", async () => {
  for (const [why, o] of [[SIGNIN_SAYS.olderHost, { kernelKey: null }], [SIGNIN_SAYS.keyNotWhole, { kernelKey: 'not a key' }],
    [SIGNIN_SAYS.keyUnread, { made: 503, refused: "the system's key cannot be read now, so this computer cannot be connected: try again in a moment" }]]) {
    const p = place(), host = await activations(o)
    try {
      const opened = [], said = []
      const r = await askLineSignin({ host: host.url, name: 'studio', key, say: (t) => said.push(t), open: (link) => { opened.push(link); return true }, askMs: 10 })
      assert.equal(r.why, why(new URL(host.url).host))
      assert.deepEqual([opened, said, host.calls.length], [[], [], 1], 'no browser, no code said, asked once')
      assert.equal(lineSigninAt(host.url), null)
    } finally { await host.close(); p.end() }
  }
})
