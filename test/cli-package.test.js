// A host's shell hands a person signed in at it the host's own copy of this package, and the copy's version and commit,
// from the folder the setting cliPackage names; nobody gets the refusal every path of the shell's own gives, never the
// file; a host that holds no copy answers 404 with one sentence and runs as it did. A host's cliTicket(req) opens a GET
// of the package file alone to a request with no session, and the file it opens is the gzip tarball npm installs. Run
// against the real shell.
import { test, after } from 'node:test'
import { execFileSync } from 'node:child_process'
import zlib from 'node:zlib'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startServer, awayFromHome } from './helpers.js'
import { ROOT as CHECKOUT, read } from './ours.js'
import { CLI_PATH, CLI_PACKAGE_FILE, CLI_PACKAGE_PATH, CLI_VERSION_PATH, CLI_FACTS_FILE, CLI_CONNECT_FILE, CLI_CONNECT_PATH, NO_COPY } from '../cli-package.js'
import { npmCall } from '../collections.js'
import { MODULE_ID } from '../router.js'
import { isSpecialDir, isWorkspaceDir } from '../discovery.js'

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-cli-package-'))
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-cli-package-root-'))
const PACKAGE = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-cli-package-copy-'))
const put = (base) => (rel, body) => { fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true }); fs.writeFileSync(path.join(base, rel), body); return path.join(base, rel) }
const host = put(DIR), root = put(ROOT), copy = put(PACKAGE)

const FIRST_WORD = CLI_PATH.split('/')[1]
host('pages/home.jsx', 'export default () => null\n')
host('pages/signin.jsx', 'export default () => null\n')
const FILE = host('host.js', `export function person(req) {
  const said = /who=alex/.test(req.headers.cookie || '') || req.headers.authorization === 'Session alex-session'
  return said ? { person: 'alex', name: 'Alex' } : null
}
export function sidebar() { return [{ workspace: '${FIRST_WORD}', name: 'Taken' }, { id: '${FIRST_WORD}', name: 'Taken', origin: 'http://x.localhost' }, { workspace: 'cli', name: 'Cli' }] }
export const pages = { '/': { title: 'Home', file: './pages/home.jsx' }, signIn: { title: 'Sign in', file: './pages/signin.jsx' } }\n`)
root('skin/frontend.jsx', `export const meta = { name: 'Skin', isChrome: true }\nexport function chrome() { return null }\n`)
root(`${FIRST_WORD}/frontend.jsx`, 'export default function M() { return null }\n')
root(`$${FIRST_WORD}/cli/frontend.jsx`, 'export default function M() { return null }\n')

// A host that opens the package to a request whose address holds TICKET, and says so for any path it is asked about: the
// shell asks it for a GET of the package file alone. Each question it was asked, by method and path.
const TICKET = 'a-ticket-the-host-made-0123456789'
const ASKED = host('asked.log', '')
const TICKETED = host('ticketed.js', `import fs from 'node:fs'
export * from './host.js'
export function cliTicket(req) {
  fs.appendFileSync(${JSON.stringify(ASKED)}, req.method + ' ' + req.url.split('?')[0] + '\\n')
  return new URL(req.url, 'http://x').searchParams.get('ticket') === '${TICKET}'
}
`)
const asked = () => fs.readFileSync(ASKED, 'utf8').split('\n').filter(Boolean)

const BYTES = crypto.randomBytes(3 * 1024 * 1024)
const FACTS = { version: '0.22.0', commit: '0123456789abcdef0123456789abcdef01234567' }
const TGZ = copy(CLI_PACKAGE_FILE, BYTES)
const FACTS_AT = copy(CLI_FACTS_FILE, JSON.stringify(FACTS))

const GATED = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-cli-package-gated-'))
put(GATED)('gate/backend.js', `export default {
  async authenticate(req) { return req.headers['x-test-user'] === 'alex' ? { id: 'alex', name: 'Alex', workspaces: [] } : { id: 'guest', anonymous: true, workspaces: [] } },
  async handleUnauth(req, res) { res.writeHead(401); res.end() },
  mountRoutes() {},
}\n`)

const served = await startServer(ROOT, { ATELIER_HOSTED: FILE, ATELIER_CLI_PACKAGE: PACKAGE })
const bare = await startServer(ROOT, { ATELIER_HOSTED: FILE })
const ticketed = await startServer(ROOT, { ATELIER_HOSTED: TICKETED, ATELIER_CLI_PACKAGE: PACKAGE })
const ungated = await startServer(GATED, { ATELIER_CLI_PACKAGE: PACKAGE })
const gated = await startServer(GATED, { ATELIER_CLI_PACKAGE: PACKAGE, ATELIER_AUTH: 'gate' })
const SERVERS = [served, bare, ungated, gated, ticketed]
after(async () => { for (const s of SERVERS) await s.stop(); for (const d of [DIR, ROOT, PACKAGE, GATED]) fs.rmSync(d, { recursive: true, force: true }) })

const BROWSER = { cookie: 'who=alex', accept: 'text/html', 'accept-encoding': 'gzip' }
const CLI = { authorization: 'Session alex-session' }
const ask = (server, p, headers = {}, method = 'GET') => fetch(server.base + p, { method, headers })
const answer = async (r) => ({ status: r.status, type: r.headers.get('content-type'), body: await r.text() })

test('a person signed in by the browser gets the host\'s package file as application/gzip saved as atelier.tgz, byte for byte, its length said, never compressed again', async () => {
  const r = await ask(served, CLI_PACKAGE_PATH, BROWSER)
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('content-type'), 'application/gzip')
  assert.equal(r.headers.get('content-disposition'), `attachment; filename="${CLI_PACKAGE_FILE}"`)
  assert.equal(r.headers.get('content-length'), String(BYTES.length))
  assert.equal(r.headers.get('content-encoding'), null)
  assert.equal(r.headers.get('cache-control'), 'no-store')
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(BYTES))
})

test('a person signed in by the CLI\'s session header gets the same file, and a HEAD its headers alone', async () => {
  const r = await ask(served, CLI_PACKAGE_PATH, CLI)
  assert.equal(r.status, 200)
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(BYTES))
  const head = await ask(served, CLI_PACKAGE_PATH, CLI, 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('content-length'), String(BYTES.length))
  assert.equal((await head.arrayBuffer()).byteLength, 0)
})

test('a person signed in gets the copy\'s version and commit, and nothing more, at the version path', async () => {
  for (const headers of [BROWSER, CLI]) {
    const r = await ask(served, CLI_VERSION_PATH, headers)
    assert.equal(r.status, 200)
    assert.match(r.headers.get('content-type'), /^application\/json\b/)
    assert.deepEqual(await r.json(), FACTS)
  }
})

test('nobody gets the answer every path of the shell\'s own gives nobody, never the file nor its version, with or without a copy on the host', async () => {
  for (const server of [served, bare]) {
    const refusal = await answer(await ask(server, '/_atelier/whoami'))
    assert.equal(refusal.status, 401)
    for (const p of [CLI_PACKAGE_PATH, CLI_VERSION_PATH]) {
      for (const headers of [{}, { accept: 'text/html' }, { cookie: 'who=sam' }, { authorization: 'Session sam-session' }]) {
        assert.deepEqual(await answer(await ask(server, p, headers)), refusal, `${p} ${JSON.stringify(headers)}`)
      }
    }
  }
})

test('no path is open: a shell no gate signs anyone in to, and an auth module\'s guest, get 401 not signed in and never the file, a person the auth module names gets it', async () => {
  const refused = { status: 401, type: 'text/plain; charset=utf-8', body: 'not signed in' }
  for (const p of [CLI_PACKAGE_PATH, CLI_VERSION_PATH]) {
    assert.deepEqual(await answer(await ask(ungated, p)), refused, `ungated ${p}`)
    assert.deepEqual(await answer(await ask(gated, p)), refused, `guest ${p}`)
  }
  const r = await ask(gated, CLI_PACKAGE_PATH, { 'x-test-user': 'alex' })
  assert.equal(r.status, 200)
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(BYTES))
})

test('a host whose shell names no copy answers both paths 404 with one sentence, and its pages as before', async () => {
  for (const p of [CLI_PACKAGE_PATH, CLI_VERSION_PATH]) {
    for (const headers of [BROWSER, CLI]) assert.deepEqual(await answer(await ask(bare, p, headers)), { status: 404, type: 'text/plain; charset=utf-8', body: NO_COPY })
  }
  assert.equal((await ask(bare, '/global/', BROWSER)).status, 200)
  assert.equal((await ask(bare, '/global/', { accept: 'text/html' })).status, 401)
})

test('a copy is the package file and its facts read at each request: either gone or the facts unreadable, both paths answer the 404 sentence', async () => {
  try {
    fs.rmSync(TGZ)
    for (const p of [CLI_PACKAGE_PATH, CLI_VERSION_PATH]) assert.deepEqual(await answer(await ask(served, p, CLI)), { status: 404, type: 'text/plain; charset=utf-8', body: NO_COPY })
    fs.writeFileSync(TGZ, BYTES)
    for (const facts of ['{ "version": "0.22.0" }', 'not json']) {
      fs.writeFileSync(FACTS_AT, facts)
      for (const p of [CLI_PACKAGE_PATH, CLI_VERSION_PATH]) assert.deepEqual(await answer(await ask(served, p, CLI)), { status: 404, type: 'text/plain; charset=utf-8', body: NO_COPY })
    }
  } finally {
    fs.writeFileSync(TGZ, BYTES)
    fs.writeFileSync(FACTS_AT, JSON.stringify(FACTS))
  }
  assert.equal((await ask(served, CLI_PACKAGE_PATH, CLI)).status, 200)
})

test('the copy\'s first word is no name a workspace or an app can take: the shell\'s name rule refuses it, and a host\'s or a folder\'s by that name does not hide the file', async () => {
  assert.equal(CLI_PACKAGE_PATH, '/_atelier/cli/atelier.tgz')
  assert.equal(CLI_VERSION_PATH, '/_atelier/cli/version')
  assert.equal(MODULE_ID.test(FIRST_WORD), false)
  assert.equal(isSpecialDir(FIRST_WORD), true)
  assert.equal(isWorkspaceDir(`$${FIRST_WORD}`), false)
  const doc = await (await ask(served, '/global/', BROWSER)).text()
  const { user } = JSON.parse(/window\.__ATELIER__ = (\{.*?\});<\/script>/.exec(doc)[1])
  const names = user.workspaces.flatMap((w) => [w.id, ...w.modules.map((m) => m.id)])
  assert.ok(names.includes('cli'))
  assert.equal(names.includes(FIRST_WORD), false)
  assert.equal((await ask(served, CLI_PACKAGE_PATH, BROWSER)).status, 200)
})

const NOBODY = { status: 401, type: 'text/plain; charset=utf-8', body: 'not signed in' }
const withTicket = (p, ticket = TICKET) => `${p}?ticket=${ticket}`

test('a GET of the package file with no session gets the file, byte for byte and never kept, when the host\'s cliTicket says yes, and a no is the 401 nobody gets', async () => {
  const r = await ask(ticketed, withTicket(CLI_PACKAGE_PATH))
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('content-type'), 'application/gzip')
  assert.equal(r.headers.get('content-length'), String(BYTES.length))
  assert.equal(r.headers.get('cache-control'), 'no-store')
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(BYTES))
  const refusal = await answer(await ask(ticketed, '/_atelier/whoami'))
  for (const p of [withTicket(CLI_PACKAGE_PATH, 'another-ticket'), CLI_PACKAGE_PATH]) assert.deepEqual(await answer(await ask(ticketed, p)), refusal, p)
  assert.deepEqual(refusal, NOBODY)
})

test('a ticket the host says yes to opens nothing but a GET of the package file: the version, a HEAD, a page and the API stay closed, the host never asked about them', async () => {
  fs.writeFileSync(ASKED, '')
  for (const [p, method] of [[CLI_VERSION_PATH, 'GET'], [CLI_PACKAGE_PATH, 'HEAD'], ['/global/', 'GET'], ['/_atelier/whoami', 'GET'], ['/api/global/x/y', 'GET']]) {
    const r = await ask(ticketed, withTicket(p), {}, method)
    assert.equal(r.status, 401, `${method} ${p}`)
    assert.notEqual(r.headers.get('content-type'), 'application/gzip', `${method} ${p}`)
    await r.arrayBuffer()
  }
  assert.deepEqual(asked(), [])
  assert.equal((await ask(ticketed, withTicket(CLI_PACKAGE_PATH))).status, 200)
  assert.deepEqual(asked(), [`GET ${CLI_PACKAGE_PATH}`], 'asked about the GET of the package file alone')
})

test('a session opens the package as before beside a host\'s cliTicket, and a host file that exports none opens nothing to a ticket', async () => {
  assert.ok(Buffer.from(await (await ask(ticketed, CLI_PACKAGE_PATH, CLI)).arrayBuffer()).equals(BYTES))
  assert.deepEqual(await answer(await ask(served, withTicket(CLI_PACKAGE_PATH))), NOBODY)
})

/** The entries of a tar archive, by name, each its bytes. */
function untar(tar) {
  const out = new Map()
  for (let at = 0; at + 512 <= tar.length;) {
    const head = tar.subarray(at, at + 512)
    if (head.every((b) => b === 0)) break
    const field = (from, to) => head.subarray(from, to).toString('utf8').replace(/\0.*$/s, '')
    const name = [field(345, 500), field(0, 100)].filter(Boolean).join('/'), size = parseInt(field(124, 136).trim() || '0', 8)
    if ('0\0'.includes(String.fromCharCode(head[156]))) out.set(name, tar.subarray(at + 512, at + 512 + size))
    at += 512 + Math.ceil(size / 512) * 512
  }
  return out
}

test('the file a ticket opens is the gzip tarball npm installs: application/gzip, its length said, the same bytes at each GET, and package/package.json naming this package and its command', async () => {
  const packed = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-cli-package-packed-'))
  try {
    execFileSync(...npmCall(['pack', '--ignore-scripts', '--cache', path.join(packed, 'cache'), '--pack-destination', packed]), { cwd: CHECKOUT, stdio: 'ignore', env: { ...process.env, ...awayFromHome() } })
    const made = fs.readdirSync(packed).find((f) => f.endsWith('.tgz'))
    fs.copyFileSync(path.join(packed, made), TGZ)
    const takes = []
    for (let i = 0; i < 2; i++) {
      const r = await ask(ticketed, withTicket(CLI_PACKAGE_PATH))
      assert.equal(r.status, 200)
      assert.equal(r.headers.get('content-type'), 'application/gzip')
      const bytes = Buffer.from(await r.arrayBuffer())
      assert.equal(r.headers.get('content-length'), String(bytes.length))
      takes.push(bytes)
    }
    assert.ok(takes[0].equals(takes[1]) && takes[0].equals(fs.readFileSync(path.join(packed, made))), 'one tarball, byte for byte, at each GET npm makes')
    const entries = untar(zlib.gunzipSync(takes[0]))
    const ours = JSON.parse(read('package.json')), theirs = JSON.parse(entries.get('package/package.json').toString('utf8'))
    assert.deepEqual([theirs.name, theirs.version, theirs.bin], [ours.name, ours.version, ours.bin])
    assert.ok(entries.has(`package/${ours.bin.atelier.replace(/^\.\//, '')}`), 'the command itself')
  } finally {
    fs.writeFileSync(TGZ, BYTES)
    fs.rmSync(packed, { recursive: true, force: true })
  }
})

test('the package a person\'s own computer runs atelier from, beside the copy, is opened as the package file is, to a person signed in and to a GET a ticket opens, and 404 where the copy holds none', async () => {
  const CONNECT = crypto.randomBytes(64 * 1024)
  const refusal = { status: 404, type: 'text/plain; charset=utf-8', body: NO_COPY }
  assert.deepEqual(await answer(await ask(ticketed, withTicket(CLI_CONNECT_PATH))), refusal, 'no such package beside the copy')
  fs.writeFileSync(path.join(PACKAGE, CLI_CONNECT_FILE), CONNECT)
  try {
    fs.writeFileSync(ASKED, '')
    for (const [server, p, headers] of [[served, CLI_CONNECT_PATH, CLI], [ticketed, withTicket(CLI_CONNECT_PATH), {}]]) {
      const r = await ask(server, p, headers)
      assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('content-disposition'), r.headers.get('cache-control')], [200, 'application/gzip', `attachment; filename="${CLI_CONNECT_FILE}"`, 'no-store'], p)
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(CONNECT), p)
    }
    assert.deepEqual(asked(), [`GET ${CLI_CONNECT_PATH}`], 'the host asked about the GET of that package')
    for (const [server, p] of [[served, withTicket(CLI_CONNECT_PATH)], [ticketed, withTicket(CLI_CONNECT_PATH, 'another-ticket')]]) assert.deepEqual(await answer(await ask(server, p)), NOBODY, p)
    fs.writeFileSync(FACTS_AT, 'not json')
    assert.deepEqual(await answer(await ask(served, CLI_CONNECT_PATH, CLI)), refusal, 'a copy that is not whole hands out neither')
  } finally {
    fs.rmSync(path.join(PACKAGE, CLI_CONNECT_FILE), { force: true })
    fs.writeFileSync(FACTS_AT, JSON.stringify(FACTS))
  }
})

test('docs/CLI.md names the two paths as cli-package.js says them, and the 404 sentence', () => {
  const doc = read('docs/CLI.md')
  for (const said of [`GET ${CLI_PACKAGE_PATH}`, `GET ${CLI_VERSION_PATH}`, `404 ${NO_COPY}`]) assert.ok(doc.includes(said), said)
})
