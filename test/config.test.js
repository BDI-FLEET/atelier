// config.js: the CLI's side of an app's settings and secrets, where it refuses before any op, and how a value reaches the
// computer: on the command line, on its input, or typed with nothing shown.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { valueOf, typedValue } from '../value-in.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CONFIG = path.resolve(HERE, '..', 'config.js')
const CLI = path.resolve(HERE, '..', 'cli.js')
const SECRET = 'sess_test_1d3f5a7c9e2b4d6f8a0c1e3a5c7e9b2d'
const OP = 'op-c0f1a2b3'

test("inside a sandbox, atelier config set is refused at once with the one sentence, no value leaving the process; unset is not refused here", () => {
  const sandbox = { ...process.env, ATELIER_SOCKET: '/nowhere/atelier.sock', ATELIER_SANDBOX: 'sandbox:0f0f0f' }
  const set = spawnSync(process.execPath, [CONFIG, 'set', 'STRIPE_KEY=sk_live_nope', '-r', 'atelier'], { env: sandbox, encoding: 'utf8' })
  assert.equal(set.status, 1, set.stderr)
  assert.match(set.stderr, /a secret's value is set on the portal by the person who looks after the app, never typed to an agent/)
  assert.ok(!set.stderr.includes('sk_live_nope') && !set.stdout.includes('sk_live_nope'), 'the value in the CLI\'s own words')
  const piped = spawnSync(process.execPath, [CONFIG, 'set', 'STRIPE_KEY', '-r', 'atelier'], { env: sandbox, encoding: 'utf8', input: 'sk_live_piped\n' })
  assert.equal(piped.status, 1, piped.stderr)
  assert.match(piped.stderr, /never typed to an agent/)
  assert.ok(!`${piped.stdout}${piped.stderr}`.includes('sk_live_piped'))
  const unset = spawnSync(process.execPath, [CONFIG, 'unset', 'STRIPE_KEY', '-r', 'atelier'], { env: sandbox, encoding: 'utf8' })
  assert.ok(!/never typed to an agent/.test(unset.stderr), 'unset goes on to the op')
})

/* A host's op routes: the op recorded, its stream held open until what goes into it came, the /in bodies kept. */
async function fakeHost() {
  const ops = [], ins = []
  let came = () => {}
  const arrived = new Promise((r) => { came = r })
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (req.method === 'POST' && req.url === '/api/ops') { ops.push({ raw, body }); return send(201, { op: OP, computer: body.computer }) }
    if (req.method === 'POST' && req.url === `/api/ops/${OP}/in`) { ins.push(body); came(); return send(200, { ok: true }) }
    if (req.method === 'GET' && req.url === `/api/ops/${OP}/stream`) {
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.write(`${JSON.stringify({ started: true })}\n`)
      if (ops.at(-1).body.op.set) await arrived
      res.end(`${JSON.stringify({ line: 'keys set · notes restarted' })}\n${JSON.stringify({ done: true, code: 0 })}\n`)
      return
    }
    send(404, { error: 'no such route' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, ops, ins, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

function homeAt(host) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-config-'))
  fs.mkdirSync(path.join(home, '.config', 'atelier'), { recursive: true, mode: 0o700 })
  fs.writeFileSync(path.join(home, '.config', 'atelier', 'credentials'), JSON.stringify({
    [host]: { session: SECRET, expires: '2099-10-31T12:00:00.000Z', person: { id: 'person:7f3a2c', name: 'Alex' } },
  }), { mode: 0o600 })
  const mod = path.join(home, 'notes')
  fs.mkdirSync(mod)
  fs.writeFileSync(path.join(mod, 'module.json'), JSON.stringify({ name: 'notes' }))
  execFileSync('git', ['init', '-q'], { cwd: mod })
  execFileSync('git', ['remote', 'add', 'atelier', `${host}/git/k1/notes.git`], { cwd: mod })
  return { home, mod }
}

/* The CLI with `input` piped to it (none: an input that ends at once). */
function cli(home, cwd, args, input = '') {
  return new Promise((resolve) => {
    const env = { ...process.env, HOME: home }
    delete env.ATELIER_HOST; delete env.ATELIER_SOCKET; delete env.ATELIER_SANDBOX; delete env.XDG_CONFIG_HOME
    const p = spawn(process.execPath, [CLI, ...args], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => { stdout += d })
    p.stderr.on('data', (d) => { stderr += d })
    p.stdin.on('error', () => {})
    p.stdin.end(input)
    p.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }))
  })
}

test('config set KEY reads its one value from a piped input, one trailing newline dropped: the op names the key alone, the value goes only into the op, and is never printed', async () => {
  const host = await fakeHost()
  try {
    const { home, mod } = homeAt(host.url)
    const r = await cli(home, mod, ['config', 'set', 'STRIPE_KEY'], 'sk_live_piped\nsecond line\n')
    assert.equal(r.code, 0, r.out)
    assert.deepEqual(host.ops.map((o) => o.body.op), [{ verb: 'config', set: ['STRIPE_KEY'] }])
    assert.ok(!host.ops[0].raw.includes('sk_live_piped'), 'the op the host records carries no value')
    assert.deepEqual(host.ins, [{ values: { STRIPE_KEY: 'sk_live_piped\nsecond line' } }])
    assert.ok(!r.out.includes('sk_live_piped'), 'the value is never printed')
  } finally { await host.close() }
})

test('config set refuses before anything is asked: an empty value, a second key beside the one read from the input, and a word that is no key, never printing a value', async () => {
  const host = await fakeHost()
  try {
    const { home, mod } = homeAt(host.url)
    const empty = await cli(home, mod, ['config', 'set', 'STRIPE_KEY'], '\n')
    assert.equal(empty.code, 2, empty.out)
    assert.match(empty.stderr, /STRIPE_KEY: an empty value; nothing is set/)
    const two = await cli(home, mod, ['config', 'set', 'STRIPE_KEY', 'MAIL_HOST'], 'sk_live_two\n')
    assert.equal(two.code, 2, two.out)
    assert.match(two.stderr, /one key at a time reads its value from your input/)
    const mixed = await cli(home, mod, ['config', 'set', 'STRIPE_KEY', 'MAIL_HOST=imap.example.org'], 'sk_live_mixed\n')
    assert.equal(mixed.code, 2, mixed.out)
    const unkeyed = await cli(home, mod, ['config', 'set', '=sk_live_bare'])
    assert.equal(unkeyed.code, 2, unkeyed.out)
    const pasted = await cli(home, mod, ['config', 'set', 'sk_live_pasted'])
    assert.equal(pasted.code, 2, pasted.out)
    for (const [r, value] of [[two, 'sk_live_two'], [mixed, 'sk_live_mixed'], [unkeyed, 'sk_live_bare'], [pasted, 'sk_live_pasted']]) assert.ok(!r.out.includes(value), r.out)
    assert.deepEqual(host.ops, [], 'nothing is asked of the host')
  } finally { await host.close() }
})

/* A terminal as the reader sees it: its keys come as data, raw mode switched; what is written to the screen is kept. */
function terminal() {
  const input = Object.assign(new EventEmitter(), { isTTY: true, raw: [], setRawMode(on) { this.raw.push(on) }, resume() {}, pause() {}, setEncoding() {} })
  const screen = { said: '', write(s) { this.said += s } }
  return { input, screen }
}

test('typed at a terminal, the value is read with nothing shown: the prompt alone, a backspace takes the last character back, Enter ends it, Ctrl-C stops', async () => {
  const t = terminal()
  const typed = typedValue('STRIPE_KEY', t.input, t.screen)
  for (const k of ['sk_', 'livX', '\x7f', 'e', '\r']) t.input.emit('data', k)
  assert.equal(await typed, 'sk_live')
  assert.equal(t.screen.said, 'STRIPE_KEY (typed, not shown): \n')
  assert.deepEqual(t.input.raw, [true, false], 'the terminal is given back as it was')

  const c = terminal()
  const stopped = typedValue('STRIPE_KEY', c.input, c.screen)
  c.input.emit('data', 'sk\x03')
  assert.equal(await stopped, null, 'Ctrl-C: no value')
  assert.deepEqual(c.input.raw, [true, false])

  const piped = new EventEmitter()
  const read = valueOf('STRIPE_KEY', Object.assign(piped, { isTTY: false, setEncoding() {} }), terminal().screen)
  piped.emit('data', 'sk_live_piped\r\n')
  piped.emit('end')
  assert.equal(await read, 'sk_live_piped')
})
