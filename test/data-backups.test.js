// atelier data backups · atelier data restore (data.js, through the ops client in ops.js) — exercised through the real CLI
// against an in-process stand-in of the host's op routes that plays the computer's answers: its listing (one line a
// backup, then the keeping rule), its receipt of a restore, an older host that does not know the op (400 not an op) and an
// older computer that ends it saying nothing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { atTerminal, NO_TERMINAL } from './at-terminal.js'

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'cli.js')
const SECRET = 'sess_test_5a1c9e3b7d2f4a6c8e0b1d3f5a7c9e2b'
const OP = 'op-1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f'
const PUSHED = 'data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d'
const LISTING = [
  `${PUSHED} · 2026-12-02 09:31 UTC · 12 kB · before a data push · by Alex · from a laptop · kept until 2 more backups are taken`,
  '9c04e1f · 2026-12-01 14:05 UTC · 11.2 kB · before the release of 9c04e1f · by Alex · from a laptop · kept until the next backup is taken, or longer while 9c04e1f is live',
]
const RULE = 'the computer keeps the 2 newest backups and the one taken before the release live now; each backup it takes removes the others'
const RESTORED = `live data backed up as data-restore-${OP} (48 MB) · ${PUSHED} put back (12 kB) · notes restarted`

/* The stand-in host. `as`: 'now' plays a host and computer that know both ops; 'older host' answers the op as a host that
 * does not know it; 'older computer' takes it and ends it saying nothing, as a computer that does not know it does;
 * 'closed' ends the stream as the host does when the computer did not wake. */
const CLOSED = 'its computer did not wake: the computers part does not say it is starting'
async function standIn(as = 'now') {
  const ops = []
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (req.method === 'POST' && req.url === '/api/ops') {
      if (as === 'older host') return send(400, { error: `not an op: ${body.op.verb}` })
      ops.push(body)
      return send(201, { op: OP, computer: body.computer })
    }
    if (req.method === 'GET' && req.url === `/api/ops/${OP}/stream`) {
      const verb = ops.at(-1).op.verb, frames = [{ started: true }]
      if (as === 'older computer') frames.push({ done: true, code: 1 })
      else if (as === 'closed') frames.push({ closed: CLOSED })
      else if (verb === 'data-backups') frames.push({ out: LISTING.join('\n') + '\n' }, { line: RULE }, { done: true, code: 0 })
      else frames.push({ line: RESTORED }, { done: true, code: 0 })
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.end(frames.map((f) => JSON.stringify(f) + '\n').join(''))
      return
    }
    send(404, { error: 'no such route' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, ops, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

/* A signed-in home and a module folder notes whose remote atelier names computer k1 at the stand-in. */
function moduleAt(host) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-backups-'))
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

function envOf(home) {
  const env = { ...process.env, HOME: home }
  delete env.ATELIER_HOST; delete env.ATELIER_SOCKET; delete env.ATELIER_SANDBOX; delete env.XDG_CONFIG_HOME
  return env
}

/* The CLI in the module folder, its input not a terminal. */
function cli({ home, mod }, args) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [CLI, ...args], { cwd: mod, env: envOf(home), stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    p.stdout.on('data', (d) => { out += d })
    p.stderr.on('data', (d) => { err += d })
    p.stdin.end()
    p.on('close', (code) => resolve({ code, out, err }))
  })
}

async function against(as, args) {
  const host = await standIn(as)
  try { return { ...await cli(moduleAt(host.url), args), ops: host.ops.map((o) => ({ ...o.op, at: `${o.computer}/${o.module}` })) } } finally { await host.close() }
}

test('data backups prints the computer\'s backups of the app\'s data, one line each, the newest first, then its keeping rule once', async () => {
  const r = await against('now', ['data', 'backups'])
  assert.equal(r.code, 0, r.err)
  assert.equal(r.out, LISTING.join('\n') + '\n')
  assert.equal(r.err, `remote: ${RULE}\n`)
  assert.deepEqual(r.ops, [{ verb: 'data-backups', at: 'k1/notes' }])
})

test('data restore <id> --confirm <app> says what it replaces and with which backup, then the computer\'s lines; the op names the id and the label', async () => {
  const r = await against('now', ['data', 'restore', PUSHED, '--confirm', 'notes'])
  assert.equal(r.code, 0, r.err)
  assert.equal(r.err, `\nThis replaces the live data of notes in computer k1 with the backup\n  ${LISTING[0]}\nremote: ${RESTORED}\n`)
  assert.deepEqual(r.ops, [{ verb: 'data-backups', at: 'k1/notes' }, { verb: 'data-restore', id: PUSHED, confirm: 'notes', at: 'k1/notes' }])
})

test('data restore with another word than the label, or with no terminal and no --confirm, restores nothing: exit 1 and exit 2, as data push', async () => {
  const wrong = await against('now', ['data', 'restore', PUSHED, '--confirm', 'Notes'])
  assert.equal(wrong.code, 1, wrong.err)
  assert.match(wrong.err, /atelier data: "Notes" is not notes; nothing changed/)
  const none = await against('now', ['data', 'restore', '9c04e1f'])
  assert.equal(none.code, 2, none.err)
  assert.match(none.err, /atelier data: type the app's name to continue: --confirm notes/)
  for (const r of [wrong, none]) assert.deepEqual(r.ops.map((o) => o.verb), ['data-backups'], 'only the listing asked, nothing restored')
})

test('data restore of an id the computer does not hold says so and restores nothing (exit 1); with no id it is written wrongly (exit 2)', async () => {
  const r = await against('now', ['data', 'restore', 'data-push-op-00000000', '--confirm', 'notes'])
  assert.equal(r.code, 1, r.err)
  assert.match(r.err, /atelier data: no backup data-push-op-00000000 of notes's data on k1: atelier data backups lists those it holds/)
  assert.deepEqual(r.ops.map((o) => o.verb), ['data-backups'])
  const bare = await against('now', ['data', 'restore', '--confirm', 'notes'])
  assert.equal(bare.code, 2, bare.err)
  assert.match(bare.err, /data restore takes a backup's id: atelier data backups lists them/)
  assert.deepEqual(bare.ops, [])
})

test('a host that does not know the ops, and a computer older than its host, are each said in one sentence: exit 1, nothing restored', async () => {
  for (const args of [['data', 'backups'], ['data', 'restore', PUSHED, '--confirm', 'notes']]) {
    const host = await against('older host', args)
    assert.equal(host.code, 1, host.err)
    assert.match(host.err, /atelier data: the host at http:\/\/127\.0\.0\.1:\d+ does not know data backups yet: it runs an older version · nothing was asked of its computer\n/)
    const computer = await against('older computer', args)
    assert.equal(computer.code, 1, computer.err)
    assert.match(computer.err, /atelier data: the computer k1 does not know data backups yet: it runs a version older than its host's · nothing changed\n/)
    assert.deepEqual(computer.ops.map((o) => o.verb), ['data-backups'], args.join(' '))
  }
})

test('an op the host closed, its computer not woken, is said as the host said it and never as a computer older than its host: exit 1', async () => {
  for (const args of [['data', 'backups'], ['data', 'restore', PUSHED, '--confirm', 'notes']]) {
    const r = await against('closed', args)
    assert.equal(r.code, 1, r.err)
    assert.ok(r.err.includes(`remote: ${CLOSED}\n`), r.err)
    assert.doesNotMatch(r.err, /does not know/, args.join(' '))
  }
})

test('at a terminal data pull, push and restore ask nothing, as in a script: each stops with the flag that goes on, exit 2, nothing changed and nothing sent', { skip: NO_TERMINAL }, async () => {
  for (const [args, said, sent] of [
    [['data', 'pull'], 'atelier data: this folder has a data/ (5 B): --yes replaces it', []],
    [['data', 'push'], "atelier data: type the app's name to continue: --confirm notes", []],
    [['data', 'restore', PUSHED], "atelier data: type the app's name to continue: --confirm notes", ['data-backups']],
  ]) {
    const host = await standIn(), { home, mod } = moduleAt(host.url)
    fs.mkdirSync(path.join(mod, 'data'))
    fs.writeFileSync(path.join(mod, 'data', 'mine'), 'local')
    try {
      const r = await atTerminal(args, { cwd: mod, env: envOf(home) }), scripted = await cli({ home, mod }, args)
      assert.deepEqual([r.code, scripted.code], [2, 2], `${args.join(' ')}: ${r.out}`)
      for (const out of [r.out, scripted.err]) assert.ok(out.includes(`\n${said}\n`), `${args.join(' ')}: ${out}`)
      assert.deepEqual(host.ops.map((o) => o.op.verb), [...sent, ...sent])
      assert.equal(fs.readFileSync(path.join(mod, 'data', 'mine'), 'utf8'), 'local')
    } finally { await host.close(); fs.rmSync(home, { recursive: true, force: true }) }
  }
})
