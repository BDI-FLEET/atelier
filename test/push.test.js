// atelier create / remote / computers / push (create.js, remote.js, computers.js, push.js, and inside a sandbox the
// computer's socket through sandbox.js) — exercised through the real CLI
// against an in-process fake host: the host's API (computers, the push token)
// and a receiver that is git's own http-backend behind the token check, its
// pre-receive hook printing the receiver's lines.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterTest } from './at-end.js'
import { SANDBOX } from './on-windows.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLI = path.resolve(HERE, '..', 'cli.js')
const SECRET = 'sess_test_7c2e9a1f4b6d8e0a3c5f7b9d1e2a4c6e'
const TOKEN = 'push_4f8a2c6e0b1d3f5a7c9e2b4d6f8a0c1e'
const NO_GRANT = 'the grant is missing: maintain on example-co'
const OWN_COMPUTER_ONLY = 'from a sandbox, only the apps of this computer (k1) for now'
const MACHINE_ONLY = 'inside a sandbox there is no login: a person runs this on a machine signed in at the host'
const COMPUTERS = [
  { id: 'computer:5d1a', label: 'alex-sam', kind: 'chat', line: 'your chat with Sam', modules: 2 },
  { id: 'computer:9b3e', label: 'alex', kind: 'own', line: 'your own', modules: 1 },
  { id: 'computer:2c7f', label: 'example-co', kind: 'room', line: 'shared with your team', modules: 0 },
]

const LIVE = `#!/bin/sh
read old new ref
c=$(git rev-parse --short=7 "$new")
echo "-----> reading-list: building $c"
echo "-----> runtime started"
echo "-----> live: reading-list @ $c"
`
const REFUSE = `#!/bin/sh
read old new ref
echo "-----> release script: exited 1"
echo "       Error: column \\"owner\\" already exists"
echo " !     data restored from the backup; reading-list stays where it was"
exit 1
`

// git, quietly, as nobody in particular
const g = (cwd, ...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' }).stdout.trim()

async function fakeHost() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-receiver-'))
  // the app on alex, and an empty repository on k1 as the receiver makes one for a first push
  const bares = ['alex', 'k1'].map((computer) => path.join(root, 'git', computer, 'reading-list.git'))
  for (const b of bares) { fs.mkdirSync(b, { recursive: true }); g(b, 'init', '-q', '--bare'); fs.writeFileSync(path.join(b, 'hooks', 'pre-receive'), LIVE, { mode: 0o755 }) }
  const [bare, firstOnK1] = bares
  const hook = (text) => fs.writeFileSync(path.join(bare, 'hooks', 'pre-receive'), text, { mode: 0o755 })
  const calls = []
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x')
    calls.push({ method: req.method, path: u.pathname, auth: req.headers.authorization || null })
    if (u.pathname.startsWith('/git/')) {
      // the receiver: no password yet → ask for one; the token as atelier's password → git's own backend
      if (!req.headers.authorization) { res.writeHead(401, { 'www-authenticate': 'Basic realm="atelier"' }); return res.end() }
      if (req.headers.authorization !== `Basic ${Buffer.from(`atelier:${TOKEN}`).toString('base64')}`) { res.writeHead(403); return res.end() }
      const cgi = spawn('git', ['http-backend'], { env: { ...process.env, GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: '1', REMOTE_USER: 'atelier',
        PATH_INFO: u.pathname, QUERY_STRING: u.search.slice(1), REQUEST_METHOD: req.method,
        CONTENT_TYPE: req.headers['content-type'] || '', HTTP_CONTENT_ENCODING: req.headers['content-encoding'] || '',
        ...(req.headers['content-length'] ? { CONTENT_LENGTH: req.headers['content-length'] } : {}) } })
      req.pipe(cgi.stdin)
      let head = Buffer.alloc(0), started = false
      cgi.stdout.on('data', (d) => {
        if (started) return res.write(d)
        head = Buffer.concat([head, d])
        const at = head.indexOf('\r\n\r\n')
        if (at < 0) return
        started = true
        const headers = {}
        let status = 200
        for (const l of head.subarray(0, at).toString().split('\r\n')) {
          const [k, ...v] = l.split(':')
          if (k.toLowerCase() === 'status') status = parseInt(v.join(':'), 10)
          else headers[k] = v.join(':').trim()
        }
        res.writeHead(status, headers)
        res.write(head.subarray(at + 4))
      })
      cgi.stdout.on('end', () => res.end())
      return
    }
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    calls.at(-1).body = body
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { error: 'not signed in' })
    if (req.method === 'GET' && u.pathname === '/api/computers') return send(200, { computers: COMPUTERS })
    if (req.method === 'GET' && u.pathname === '/api/releases') {
      // the record: the receiver's main is the push live now
      const live = spawnSync('git', ['rev-parse', '--verify', '-q', 'main'], { cwd: bare, encoding: 'utf8' }).stdout.trim()
      return send(200, { releases: live ? [{ commit: live, at: '2026-10-06T14:05:00Z', by: 'Alex', from: 'a laptop', live: true }] : [] })
    }
    if (req.method === 'POST' && u.pathname === '/api/push/token') {
      if (body.computer !== 'alex') return send(403, { error: NO_GRANT })
      return send(201, { token: TOKEN, expires: new Date(Date.now() + 300_000).toISOString(),
        url: `${host}/git/${body.computer}/${body.module}.git` })
    }
    send(404, { error: 'no such route' })
  })
  const close = () => new Promise((r) => { server.closeAllConnections(); server.close(r) })
  afterTest(close)
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const host = `http://127.0.0.1:${server.address().port}`
  return { url: host, bare, firstOnK1, hook, calls, close }
}

// a home: signed in at the host (or not), a temp folder of its own for the push's helper
function home(host) {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-push-home-'))
  fs.mkdirSync(path.join(h, 'tmp'))
  if (host) {
    fs.mkdirSync(path.join(h, '.config', 'atelier'), { recursive: true, mode: 0o700 })
    fs.writeFileSync(path.join(h, '.config', 'atelier', 'credentials'),
      JSON.stringify({ [host]: { session: SECRET, expires: '2026-12-31T00:00:00Z', person: { id: 'p_alex', name: 'Alex' } } }), { mode: 0o600 })
  }
  return h
}

function cli(h, cwd, args, host, sandbox) {
  return new Promise((resolve) => {
    const env = { ...process.env, HOME: h, TMPDIR: path.join(h, 'tmp') }
    delete env.XDG_CONFIG_HOME
    if (host) env.ATELIER_HOST = host; else delete env.ATELIER_HOST
    delete env.ATELIER_SOCKET; delete env.ATELIER_SANDBOX
    if (sandbox) Object.assign(env, sandbox)
    const p = spawn(process.execPath, [CLI, ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => { stdout += d })
    p.stderr.on('data', (d) => { stderr += d })
    p.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }))
  })
}

// a module folder with one commit and, when given, the remote atelier
function moduleFolder(h, remote) {
  const dir = path.join(h, 'reading-list')
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'module.json'), '{ "name": "Reading List" }\n')
  g(dir, 'init', '-q', '-b', 'main'); g(dir, 'add', '.'); g(dir, 'commit', '-q', '-m', 'first')
  if (remote) g(dir, 'remote', 'add', 'atelier', remote)
  return dir
}

test('a push is a git push with a one-push token whose answer is printed as remote: lines, a refused release exits 1 with the live commit kept, and going back is a push of an older commit', async () => {
  const host = await fakeHost()
  const h = home(host.url)
  try {
    const dir = moduleFolder(h, `${host.url}/git/alex/reading-list.git`)
    const sha = g(dir, 'rev-parse', 'HEAD'), short = sha.slice(0, 7)

    const r = await cli(h, dir, ['push'])
    assert.equal(r.code, 0, r.out)
    assert.match(r.stderr, new RegExp(`remote: -----> reading-list: building ${short}\\s*\\nremote: -----> runtime started\\s*\\nremote: -----> live: reading-list @ ${short}`))
    assert.match(r.stderr, /\* \[new branch\]\s+\S+ -> main/)
    assert.equal(r.stdout, `reading-list @ ${short} → alex at ${host.url}\nin your sidebar on the portal\n`, 'where it goes, before it goes: nothing is live yet')
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha, 'the commit is the receiver\'s main')
    assert.deepEqual(host.calls.find((c) => c.path === '/api/push/token').body, { computer: 'alex', module: 'reading-list' })
    assert.ok(host.calls.some((c) => c.path.endsWith('/git-receive-pack') && c.auth), 'git sent the token as atelier\'s password')
    assert.ok(!r.out.includes(TOKEN), 'the token never reaches the terminal')
    assert.deepEqual(fs.readdirSync(path.join(h, 'tmp')), [], 'the helper is gone')

    // the receiver refuses: its lines still arrive, the exit is 1, the live commit stays
    host.hook(REFUSE)
    fs.writeFileSync(path.join(dir, 'backend.js'), 'export default {}\n')
    g(dir, 'add', '.'); g(dir, 'commit', '-q', '-m', 'second')
    const no = await cli(h, dir, ['push'])
    assert.equal(no.code, 1, no.out)
    assert.match(no.stderr, /remote: -----> release script: exited 1/)
    assert.match(no.stderr, /! \[remote rejected\]/)
    assert.equal(no.stdout, `reading-list @ ${g(dir, 'rev-parse', '--short=7', 'HEAD')} → alex at ${host.url} · live now ${short}\n`, 'where it was going, and nothing more')
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha)

    // --dry-run says where it would go, and what is live there now, and pushes nothing: no token, no git request
    const second = g(dir, 'rev-parse', 'HEAD').slice(0, 7)
    const asked = host.calls.length
    const dry = await cli(h, dir, ['push', '--dry-run'])
    assert.equal(dry.code, 0, dry.out)
    assert.equal(dry.stdout, `reading-list @ ${second} → alex at ${host.url} · live now ${short}\n`)
    assert.equal(dry.stderr, '')
    assert.deepEqual(host.calls.slice(asked).map((c) => c.path), ['/api/releases'])
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha)

    // the release fixed, it goes live; going back is a push of the older commit
    host.hook(LIVE)
    assert.equal((await cli(h, dir, ['push'])).code, 0)
    const back = await cli(h, dir, ['push', 'atelier', short])
    assert.equal(back.code, 0, back.out)
    assert.equal(back.stdout, `reading-list @ ${short} → alex at ${host.url} · live now ${second}\nin your sidebar on the portal\n`)
    assert.match(back.stderr, new RegExp(`remote: -----> live: reading-list @ ${short}`))
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha)
  } finally { await host.close() }
})

test('push, remote and computers keep the one exit convention: 2 written wrongly, 3 not signed in before anything is asked, 4 the grant is missing before any git request', async () => {
  const host = await fakeHost()
  try {
    const h = home(host.url)
    // 2 · outside a module folder; no remote atelier
    const outside = await cli(h, h, ['push'])
    assert.equal(outside.code, 2, outside.out)
    assert.match(outside.stderr, /not in a module folder/)
    const dir = moduleFolder(h, null)
    const noRemote = await cli(h, dir, ['push'])
    assert.equal(noRemote.code, 2)
    assert.match(noRemote.stderr, /remote "atelier" not set: atelier remote <computer>/)
    assert.equal((await cli(h, dir, ['remote'])).code, 2)

    // 4 · a computer you hold no grant on: the remote is not set; a push there is refused before git, the sentence the host's
    const notMine = await cli(h, dir, ['remote', 'nobodys'], host.url)
    assert.equal(notMine.code, 4, notMine.out)
    assert.match(notMine.stderr, /the grant is missing: maintain on nobodys/)
    g(dir, 'remote', 'add', 'atelier', `${host.url}/git/example-co/reading-list.git`)
    const refused = await cli(h, dir, ['push'])
    assert.equal(refused.code, 4, refused.out)
    assert.match(refused.stderr, new RegExp(NO_GRANT))
    assert.ok(!host.calls.some((c) => c.path.startsWith('/git/')), 'no git request was made')

    // 3 · not signed in at the remote's host: before any token is asked for
    const before = host.calls.length
    const h2 = home(null)
    const dir2 = moduleFolder(h2, `${host.url}/git/alex/reading-list.git`)
    const out = await cli(h2, dir2, ['push'])
    assert.equal(out.code, 3, out.out)
    assert.match(out.stderr, /not signed in at .* · atelier login/)
    assert.equal((await cli(h2, h2, ['computers'], host.url)).code, 3)
    assert.equal(host.calls.length, before, 'nothing was asked of the host')
  } finally { await host.close() }
})

test('computers given no host lists the computers at the host of the one login this machine holds', async () => {
  const host = await fakeHost()
  try {
    const h = home(host.url)
    const r = await cli(h, h, ['computers'])
    assert.equal(r.code, 0, r.out)
    assert.match(r.stdout, /alex-sam +your chat with Sam · 2 modules\n  alex +your own · 1 module · atelier ssh\n/)
  } finally { await host.close() }
})

// a computer's socket, as a sandbox has it: hello first, then `push`. Like the real one it
// holds the token itself and runs the git push from the sandbox's checkout, streaming git's lines back as `{ line }`, then
// `{ ok, code }`; or the host's sentence before any git runs. With `forge`, as the core's supervisor does: the remote's
// two words read, its host never; a computer word not its own token refused; the push to its forge's repository of them
async function fakeComputer(dir, { forge } = {}) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-sock-')), 'computer.sock')
  const askpass = path.join(path.dirname(file), 'askpass')
  fs.writeFileSync(askpass, '#!/bin/sh\ncase "$1" in Username*) echo atelier ;; *) head -n 1 <&3 ;; esac\n', { mode: 0o700 })
  const asked = []
  const server = net.createServer((c) => {
    let buf = '', cwd = ''
    c.setEncoding('utf8')
    c.on('data', (d) => {
      buf += d
      for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
        const r = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1)
        asked.push(r)
        const send = (a) => c.write(JSON.stringify({ ...a, id: r.id }) + '\n')
        if (r.verb === 'hello') {
          const ok = fs.realpathSync(r.cwd).startsWith(fs.realpathSync(dir))
          if (ok) cwd = r.cwd
          send(ok ? { ok: true, sandbox: r.sandbox, computer: 'computer:k1' } : { refused: 'not a sandbox of this computer' })
          continue
        }
        if (r.verb !== 'push') { send({ refused: 'not this verb' }); continue }
        let url = g(cwd, 'remote', 'get-url', r.remote || 'atelier')
        if (forge) {
          const [, computer, module] = /\/git\/([^/]+)\/([^/]+)\.git$/.exec(new URL(url).pathname) ?? []
          if (computer !== 'k1') { send({ refused: OWN_COMPUTER_ONLY }); continue }
          url = `${forge}/git/${computer}/${module}.git`
        } else if (!url.endsWith('/git/alex/reading-list.git') || r.module !== 'reading-list') { send({ refused: NO_GRANT, status: 403 }); continue }
        const git = spawn('git', ['-c', 'credential.helper=', 'push', url, `+${r.commit}:refs/heads/main`],
          { cwd, stdio: ['ignore', 'pipe', 'pipe', 'pipe'], env: { ...process.env, GIT_ASKPASS: askpass, GIT_TERMINAL_PROMPT: '0' } })
        git.stdio[3].end(`${TOKEN}\n`)
        for (const s of [git.stdout, git.stderr]) s.on('data', (x) => { for (const line of String(x).split(/\r?\n|\r/)) if (line.trim()) send({ line }) })
        git.on('close', (code) => send({ ok: true, code }))
      }
    })
  })
  await new Promise((r) => server.listen(file, r))
  return { env: { ATELIER_SOCKET: file, ATELIER_SANDBOX: 'sandbox:3d9f04' }, asked, close: () => new Promise((r) => server.close(r)) }
}

test('inside a sandbox, push asks the computer to push: no session, no token in the CLI, the same remote: lines and exit codes', { skip: SANDBOX }, async () => {
  const host = await fakeHost()
  const h = home(null)   // a sandbox's home: never signed in
  const sup = await fakeComputer(h)
  try {
    const dir = moduleFolder(h, `${host.url}/git/alex/reading-list.git`)
    const sha = g(dir, 'rev-parse', 'HEAD'), short = sha.slice(0, 7)
    const r = await cli(h, dir, ['push'], null, sup.env)
    assert.equal(r.code, 0, r.out)
    assert.match(r.stderr, new RegExp(`remote: -----> live: reading-list @ ${short}`))
    assert.equal(r.stdout, `reading-list @ ${short} → alex at ${host.url}\nin your sidebar on the portal\n`, 'where it goes, without the host\'s record: a sandbox has no session')
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha)
    assert.deepEqual(sup.asked.map((x) => x.verb), ['hello', 'push'])
    assert.deepEqual({ module: sup.asked[1].module, remote: sup.asked[1].remote, commit: sup.asked[1].commit }, { module: 'reading-list', remote: 'atelier', commit: sha })
    assert.ok(!host.calls.some((c) => c.path === '/api/push/token'), 'the host was not asked: a sandbox has no session')
    assert.ok(!r.out.includes(TOKEN), 'the token never reaches the terminal')
    assert.deepEqual(fs.readdirSync(path.join(h, 'tmp')), [], 'no helper was made in the sandbox')
    // the host's sentence: 4, nothing pushed
    g(dir, 'remote', 'set-url', 'atelier', `${host.url}/git/example-co/reading-list.git`)
    const no = await cli(h, dir, ['push'], null, sup.env)
    assert.equal(no.code, 4, no.out)
    assert.match(no.stderr, new RegExp(NO_GRANT))
    assert.equal(g(host.bare, 'rev-parse', 'main'), sha)
  } finally { await sup.close(); await host.close() }
})

// a computer's socket that takes the hello and refuses every request with `refusal`
async function refusingComputer(refusal) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-sock-')), 'computer.sock')
  const server = net.createServer((c) => {
    let buf = ''
    c.setEncoding('utf8')
    c.on('data', (d) => {
      buf += d
      for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
        const r = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1)
        c.write(JSON.stringify(r.verb === 'hello' ? { ok: true, sandbox: r.sandbox, id: r.id } : { ...refusal, id: r.id }) + '\n')
      }
    })
  })
  await new Promise((r) => server.listen(file, r))
  return { env: { ATELIER_SOCKET: file, ATELIER_SANDBOX: 'sandbox:3d9f04' }, close: () => new Promise((r) => server.close(r)) }
}

test('inside a sandbox a refusal on the socket exits by its status, never by its words: 403 exits 4, 400 exits 2, one without a status 1', { skip: SANDBOX }, async () => {
  const h = home(null)
  const dir = moduleFolder(h, 'http://127.0.0.1:9/git/alex/reading-list.git')
  const cases = [
    [{ refused: 'nothing of yours runs here', status: 403 }, 4],
    [{ refused: `${NO_GRANT}, as the computer reads it`, status: 400 }, 2],
    [{ refused: NO_GRANT }, 1],
  ]
  for (const [refusal, code] of cases) {
    const computer = await refusingComputer(refusal)
    try {
      const r = await cli(h, dir, ['push'], null, computer.env)
      assert.equal(r.code, code, r.out)
      assert.ok(r.stderr.includes(refusal.refused), 'the sentence is kept for the person')
    } finally { await computer.close() }
  }
})

test('create makes a module folder with its repository and the remote atelier set to your own computer, and says so: the folder made, where the remote points, that nothing is on the host before the push', async () => {
  const host = await fakeHost()
  try {
    const h = home(host.url)
    const r = await cli(h, h, ['create', 'reading-list'], host.url)
    assert.equal(r.code, 0, r.out)
    assert.equal(r.stdout, `app folder reading-list/ made · remote atelier → alex at ${host.url} · nothing is on alex yet: cd reading-list && atelier push makes it live\n`)
    assert.ok(!host.calls.some((c) => c.method !== 'GET'), 'nothing is made on the host')
    const dir = path.join(h, 'reading-list')
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'module.json'), 'utf8')), { name: 'reading-list' })
    assert.ok(fs.existsSync(path.join(dir, 'frontend.jsx')) && fs.existsSync(path.join(dir, 'backend.js')))
    assert.match(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), /^data\/$/m)
    assert.equal(g(dir, 'log', '--format=%s'), 'atelier create reading-list')
    assert.equal(g(dir, 'remote', 'get-url', 'atelier'), `${host.url}/git/alex/reading-list.git`)
    assert.equal((await cli(h, h, ['create', 'reading-list'], host.url)).code, 2, 'the folder exists')

    // signed in nowhere: the folder is made all the same, and the line says how to point it later
    const offline = home(null)
    const o = await cli(offline, offline, ['create', 'notes'])
    assert.equal(o.code, 0, o.out)
    assert.equal(o.stdout, 'app folder notes/ made · not signed in at http://127.0.0.1:4350 · atelier login, then atelier remote <computer>\n')
  } finally { await host.close() }
})

test('create in a folder whose module.json gives a name names the app as remote does, so both point at one app', async () => {
  const host = await fakeHost()
  try {
    const h = home(host.url)
    const dir = path.join(h, 'shelf')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'module.json'), '{ "name": "Reading List" }\n')
    const r = await cli(h, dir, ['create'], host.url)
    assert.equal(r.code, 0, r.out)
    assert.equal(r.stdout, `this folder is the app Reading List · remote atelier → alex at ${host.url} · nothing is on alex yet: atelier push makes it live\n`)
    const url = `${host.url}/git/alex/reading-list.git`
    assert.equal(g(dir, 'remote', 'get-url', 'atelier'), url)
    const again = await cli(h, dir, ['remote', 'alex'], host.url)
    assert.equal(again.code, 0, again.out)
    assert.equal(g(dir, 'remote', 'get-url', 'atelier'), url)
  } finally { await host.close() }
})

test('inside a sandbox, create points the new app at the computer it runs on, by the token its hello names, in the form the computer reads; the first push from there makes the app live, and a remote naming another computer is refused', { skip: SANDBOX }, async () => {
  const host = await fakeHost()
  const h = home(null)   // a sandbox's home: never signed in
  const sup = await fakeComputer(h, { forge: host.url })
  try {
    const made = await cli(h, h, ['create', 'reading-list'], null, sup.env)
    assert.equal(made.code, 0, made.out)
    assert.equal(made.stdout, 'app folder reading-list/ made · remote atelier → k1, this computer · nothing is on k1 yet: cd reading-list && atelier push makes it live\n')
    assert.deepEqual(sup.asked.map((x) => x.verb), ['hello'], 'the hello alone: nothing is made before the push')
    const dir = path.join(h, 'reading-list')
    assert.equal(g(dir, 'remote', 'get-url', 'atelier'), 'http://atelier/git/k1/reading-list.git')

    const sha = g(dir, 'rev-parse', 'HEAD'), short = sha.slice(0, 7)
    const pushed = await cli(h, dir, ['push'], null, sup.env)
    assert.equal(pushed.code, 0, pushed.out)
    assert.match(pushed.stderr, new RegExp(`remote: -----> live: reading-list @ ${short}`))
    assert.equal(g(host.firstOnK1, 'rev-parse', 'main'), sha, 'the first push reached the computer\'s own host, whatever the remote\'s address says')
    assert.ok(!host.calls.some((c) => c.path.startsWith('/api/')), 'no session asked anything of the host')

    g(dir, 'remote', 'set-url', 'atelier', 'http://atelier/git/alex/reading-list.git')
    const elsewhere = await cli(h, dir, ['push'], null, sup.env)
    assert.equal(elsewhere.code, 1, elsewhere.out)
    assert.ok(elsewhere.stderr.includes(OWN_COMPUTER_ONLY), elsewhere.out)
  } finally { await sup.close(); await host.close() }
})

test('inside a sandbox, create that cannot learn its computer makes the folder and says why the remote is not set, never to sign in: a sandbox has no login', { skip: SANDBOX }, async () => {
  const h = home(null)
  const gone = await cli(h, h, ['create', 'notes'], null, { ATELIER_SOCKET: path.join(h, 'no.sock'), ATELIER_SANDBOX: 'sandbox:3d9f04' })
  assert.equal(gone.code, 0, gone.out)
  assert.equal(gone.stdout, 'app folder notes/ made · the remote atelier is not set: the computer\'s socket cannot be reached: ENOENT\n')
  const unnamed = await refusingComputer({ refused: 'not this verb' })
  try {
    const r = await cli(h, h, ['create', 'tally'], null, unnamed.env)
    assert.equal(r.code, 0, r.out)
    assert.equal(r.stdout, 'app folder tally/ made · the remote atelier is not set: the computer did not say which computer it is\n')
  } finally { await unnamed.close() }
  for (const dir of ['notes', 'tally']) assert.ok(fs.existsSync(path.join(h, dir, 'module.json')))
})

test('push and releases act on the host their remote names: ATELIER_HOST naming another changes nothing, and they take no --host', async () => {
  const host = await fakeHost()
  try {
    const h = home(host.url)
    const dir = moduleFolder(h, `${host.url}/git/alex/reading-list.git`)
    const short = g(dir, 'rev-parse', '--short=7', 'HEAD')
    const elsewhere = 'http://127.0.0.1:9'
    const dry = await cli(h, dir, ['push', '--dry-run'], elsewhere)
    assert.equal(dry.code, 0, dry.out)
    assert.equal(dry.stdout, `reading-list @ ${short} → alex at ${host.url}\n`)
    const releases = await cli(h, dir, ['releases'], elsewhere)
    assert.equal(releases.code, 0, releases.out)
    assert.equal((await cli(h, dir, ['push', '--host', elsewhere])).code, 2, 'push takes no --host')
    assert.equal((await cli(h, dir, ['releases', '--host', elsewhere])).code, 2, 'releases takes no --host')
  } finally { await host.close() }
})

test('inside a sandbox a machine-only verb says there is no login there and that a person on a machine runs it, never to sign in (exit 3; logout 0)', async () => {
  const h = home(null)
  const dir = moduleFolder(h, 'http://atelier/git/k1/reading-list.git')
  const sandbox = { ATELIER_SOCKET: path.join(h, 'no.sock'), ATELIER_SANDBOX: 'sandbox:3d9f04' }
  for (const [args, code] of [[['whoami'], 3], [['computers'], 3], [['releases'], 3], [['remote', 'k1'], 3], [['logout'], 0]]) {
    const r = await cli(h, dir, args, null, sandbox)
    assert.equal(r.code, code, `${args.join(' ')}: ${r.out}`)
    assert.ok(r.out.includes(MACHINE_ONLY), `${args.join(' ')}: ${r.out}`)
    assert.ok(!r.out.includes('atelier login'), `${args.join(' ')}: ${r.out}`)
  }
})
