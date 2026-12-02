// The maintain verbs (ps, logs, restart, run, config, data, through ops.js whereOf) name the live app as push and releases
// do: the remote given with -r, else the remote atelier of the module folder they run in. Outside a module folder, with
// no -r, they would act on your own instance, which the CLI does not do: one sentence says so and how to name an app.
// Exercised through the real CLI against an in-process fake of the host's op routes, each op ending at once.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'cli.js')
const SECRET = 'sess_test_8e2c4a6f0b1d3e5a7c9f2b4d6e8a0c1f'
const OP = 'op-9a8b7c6d'

async function fakeHost() {
  const ops = []
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (req.method === 'POST' && req.url === '/api/ops') { ops.push(body); return send(201, { op: OP, computer: body.computer }) }
    if (req.method === 'GET' && req.url === `/api/ops/${OP}/stream`) {
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.end(`${JSON.stringify({ started: true })}\n${JSON.stringify({ line: `${ops.at(-1).op.verb} done` })}\n${JSON.stringify({ done: true, code: 0 })}\n`)
      return
    }
    if (req.method === 'POST' && req.url === `/api/ops/${OP}/in`) return send(200, { ok: true })
    send(404, { error: 'no such route' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, ops, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

/* A home signed in at the host, a module folder notes in it, its remote atelier on computer k1 when `remote`. */
function homeAt(host, { remote = true } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-ops-'))
  fs.mkdirSync(path.join(home, '.config', 'atelier'), { recursive: true, mode: 0o700 })
  fs.writeFileSync(path.join(home, '.config', 'atelier', 'credentials'), JSON.stringify({
    [host]: { session: SECRET, expires: '2099-10-31T12:00:00.000Z', person: { id: 'person:7f3a2c', name: 'Alex' } },
  }), { mode: 0o600 })
  const mod = path.join(home, 'notes')
  fs.mkdirSync(mod)
  fs.writeFileSync(path.join(mod, 'module.json'), JSON.stringify({ name: 'notes' }))
  execFileSync('git', ['init', '-q'], { cwd: mod })
  if (remote) execFileSync('git', ['remote', 'add', 'atelier', `${host}/git/k1/notes.git`], { cwd: mod })
  return { home, mod }
}

function cli(home, cwd, args) {
  return new Promise((resolve) => {
    const env = { ...process.env, HOME: home }
    delete env.ATELIER_HOST; delete env.ATELIER_SOCKET; delete env.ATELIER_SANDBOX; delete env.XDG_CONFIG_HOME
    const p = spawn(process.execPath, [CLI, ...args], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => { stdout += d })
    p.stderr.on('data', (d) => { stderr += d })
    p.stdin.end()
    p.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }))
  })
}

const VERBS = [[['ps'], 'ps'], [['logs'], 'logs'], [['restart'], 'restart'], [['config'], 'config'], [['run', '--', 'true'], 'run'], [['data', 'pull', '--yes'], 'data-pull']]

test('in a module folder with no -r, ps, logs, restart, config, run and data take its remote atelier, as push and releases do', async () => {
  const host = await fakeHost()
  try {
    const { home, mod } = homeAt(host.url)
    for (const [args, verb] of VERBS) {
      const r = await cli(home, mod, args)
      if (verb !== 'data-pull') assert.equal(r.code, 0, `${args.join(' ')}: ${r.out}`)
      assert.deepEqual({ computer: host.ops.at(-1).computer, module: host.ops.at(-1).module, verb: host.ops.at(-1).op.verb }, { computer: 'k1', module: 'notes', verb }, args.join(' '))
    }
    assert.equal(host.ops.length, VERBS.length)
  } finally { await host.close() }
})

test('outside a module folder with no -r a maintain verb says it would act on your own instance and how to name an app (exit 1); a module folder without the remote atelier says it is not set (exit 2); nothing is asked of the host', async () => {
  const host = await fakeHost()
  try {
    const { home } = homeAt(host.url)
    const outside = await cli(home, home, ['ps'])
    assert.equal(outside.code, 1, outside.out)
    assert.equal(outside.stderr, '\natelier ps: outside a module folder it would act on your own instance, which this CLI does not do · run it in the app\'s folder: atelier ps takes its remote atelier, -r <remote> another\n\n')
    const data = await cli(home, home, ['data', 'pull'])
    assert.equal(data.code, 1, data.out)
    assert.match(data.stderr, /atelier data pull takes its remote atelier/)

    const bare = homeAt(host.url, { remote: false })
    const unset = await cli(bare.home, bare.mod, ['logs'])
    assert.equal(unset.code, 2, unset.out)
    assert.equal(unset.stderr, '\natelier logs: remote "atelier" not set: atelier remote <computer>\n\n')
    assert.deepEqual(host.ops, [])
  } finally { await host.close() }
})
