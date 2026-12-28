// Her account through this computer's own sign-in (connect-account.js, session.js fetchHost, connect.js the app's run): on a
// Mac the Atelier app connected, with nobody signed in by atelier login, a verb of the atelier command asks the host as her,
// each request signed by the key only the app's run holds. The verbs run as the real CLI, the run as the app starts it; the
// app, the host and her computer are stand-ins, the host checking each signature as the core's contract/signin.ts writes it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { appPlace, pairedHosts } from '../connect-state.js'
import { credentialsPath, writeCredentials } from '../session.js'
import { LINE_ASK_HEADER, LINE_SIGNIN_ONLY, LINE_SIGNIN_ONLY_OLDER } from '../machine-asks.js'
import { VERBS_SAYS } from '../connect-verbs.js'
import { homeEnv, atelierRun, OURS_PEM, PERSON } from './connect-world.js'
import { machinesDoor, LINE_SESSION } from './machine-door.js'
import { filesOf, own, started, SKIP } from './app-run.js'

const LOGIN = 'a-session-of-atelier-login', OWN = 'alex'
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex')
const COMPUTERS = [{ id: 'r1', label: 'room-1', kind: 'room', modules: [] }, { id: 'm1', label: OWN, kind: 'own', direct: PERSON, modules: [] }]
const ENTRY = { id: 'cat-1', label: 'reading-list', name: 'Reading List', versions: [{ n: 1 }] }

/* Whether `header` is a signature by the key in `pub` of that request on the line sign-in, no nonce of it in `taken`. */
function signedBy(pub, header, { method, url, raw }, taken) {
  const m = /^(\d{13})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{86})$/.exec(header ?? '')
  if (!m || taken.has(m[2]) || Math.abs(Date.now() - Number(m[1])) > 60_000) return false
  taken.add(m[2])
  const x = Buffer.from(fs.readFileSync(pub, 'utf8').split(' ')[1], 'base64').subarray(-32).toString('base64url')
  const digest = sha256(['line-ask', `session:${sha256(LINE_SESSION)}`, method, url, sha256(raw), m[1], m[2]].join('\n'))
  return crypto.verify(null, Buffer.from(digest), crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' }), Buffer.from(m[3], 'base64url'))
}

/* The host: `calls` each request it served, by whom; `older` one that knows no signed request; `never` the paths a line sign-in is refused. */
function hostOf(it) {
  const calls = [], taken = new Set()
  let installed = false
  const portal = async ({ method, url, session, headers, raw, body, send, res }) => {
    if (!url.startsWith('/api/')) return false
    if (session === `Session ${LINE_SESSION}`) {
      if (it.older) { send(403, { refused: LINE_SIGNIN_ONLY_OLDER }); return true }
      if (!signedBy(it.pub, headers[LINE_ASK_HEADER], { method, url, raw }, taken) || (it.never ?? []).includes(url)) { send(403, { refused: LINE_SIGNIN_ONLY }); return true }
    } else if (session !== `Session ${LOGIN}`) { send(401, { refused: 'sign in again' }); return true }
    calls.push(`${session.endsWith(LOGIN) ? 'login' : 'line'} ${method} ${url}`)
    if (url === '/api/computers') send(200, { computers: COMPUTERS })
    else if (url === '/api/catalog') send(200, { entries: [ENTRY], installs: installed ? [{ entry: ENTRY.id, state: 'live', version: 1, at: '2026-12-28T10:00:00.000Z' }] : [], offers: [] })
    else if (url === '/api/catalog/install') { installed = body.entry === ENTRY.id; send(202, {}) }
    else if (url.startsWith('/api/releases?')) send(200, { releases: [] })
    else if (url === '/api/push/token') send(403, { error: `the grant is missing: maintain on ${body.module}` })
    else if (url === '/api/ops') send(201, { op: 'op-9a8b7c6d' })
    else if (url === '/api/ops/op-9a8b7c6d/stream') { res.writeHead(200, { 'content-type': 'application/x-ndjson' }); res.end('{"started":true}\n{"out":"started\\n"}\n{"done":true,"code":0}\n') }
    else send(200, {})
    return true
  }
  return { calls, portal }
}

test("on a Mac the app connected with nobody signed in, verbs act on her account by requests the app's run signed, and go on as atelier login's only where the host takes none of those and there is one", { skip: SKIP }, own(async (w) => {
  const it = {}, host = hostOf(it), door = await machinesDoor({ key: OURS_PEM, portal: host.portal })
  filesOf(door.url)
  it.pub = appPlace(door.url).pub
  const s = await started(w, door), env = { PATH: process.env.PATH, ...homeEnv(w) }
  const app = path.join(w.top, 'notes')
  fs.mkdirSync(app)
  fs.writeFileSync(path.join(app, 'module.json'), '{"name":"notes"}')
  const git = (...args) => assert.equal(spawnSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@localhost', ...args], { cwd: app, env }).status, 0, args.join(' '))
  git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-q', '-m', 'one'); git('remote', 'add', 'atelier', `${door.url}/git/room-1/notes.git`)
  const verb = async (words, options) => { const from = host.calls.length, r = await atelierRun(words, env, '', options); return { ...r, calls: host.calls.slice(from) } }
  try {
    await s.join()
    assert.deepEqual([pairedHosts(), fs.existsSync(credentialsPath())], [[door.url], false])
    // the app says she has not "Use Atelier from the Terminal": nothing is signed for a program here
    const off = await verb(['computers'])
    assert.deepEqual([off.code, off.calls], [3, []], off.err)
    s.app.say({ verbs: true })
    for (const until = Date.now() + 10_000; Date.now() < until && (await verb(['computers'])).code !== 0;);

    const listed = await verb(['computers'])
    assert.deepEqual([listed.code, listed.calls], [0, ['line GET /api/computers']], listed.err)
    assert.match(listed.out, /room-1[^]*alex/)
    const install = await verb(['install', 'reading-list'])
    assert.deepEqual([install.code, install.calls.includes('line POST /api/catalog/install')], [0, true], install.err)
    const push = await verb(['push'], { cwd: app })
    assert.deepEqual([push.code, push.calls], [4, ['line GET /api/releases?computer=room-1&module=notes', 'line POST /api/push/token']], push.err)
    const logs = await verb(['logs'], { cwd: app })
    assert.deepEqual([logs.code, logs.out, logs.calls], [0, 'started\n', ['line POST /api/ops', 'line GET /api/ops/op-9a8b7c6d/stream']], `a room's app: ${logs.err}`)
    assert.ok(![listed, install, push, logs].some((r) => `${r.out}${r.err}`.includes(LINE_SESSION)), 'the sign-in is never printed')

    it.never = ['/api/computers']
    const never = await verb(['computers'])
    assert.deepEqual([never.code, never.err.includes(LINE_SIGNIN_ONLY)], [4, true], never.err)
    it.older = true
    const older = await verb(['computers'])
    assert.deepEqual([older.code, /not signed in at [^]*atelier login/.test(older.err)], [3, true], older.err)
    writeCredentials({ [door.url]: { session: LOGIN, person: { id: PERSON, name: 'Ana' } } })
    for (const [what, o] of [['an older host', { older: true, never: [] }], ['what the host never does for a line', { older: false, never: ['/api/computers', '/api/ops'] }]]) {
      Object.assign(it, o)
      assert.deepEqual((await verb(['computers'])).calls, ['login GET /api/computers'], what)
      assert.deepEqual((await verb(['logs'], { cwd: app })).calls, ['login POST /api/ops', 'login GET /api/ops/op-9a8b7c6d/stream'], `${what}: the op and its stream on one sign-in`)
    }
    await s.stop()
    fs.rmSync(credentialsPath())
    const away = await verb(['computers'])
    assert.deepEqual([away.code, away.err.includes(VERBS_SAYS.openApp)], [3, true], away.err)
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))
