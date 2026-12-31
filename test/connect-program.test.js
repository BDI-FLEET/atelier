// The program the Atelier app runs, brought up to date on her own computer's word (connect-program.js, connect-line.js
// joinedSealed): the word read from a sealed joining's first frame alone, the package fetched from the host's own address
// or https, its sha256 compared before anything of it is read, unpacked only as plain files and folders inside it,
// placed in a folder of its own for its host, and the line let go to it only at a quiet moment. The door, ssh, the host's
// package and her home are stand-ins in the system's temporary folder; nothing of the person running the tests is read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { readState } from '../connect-state.js'
import { FIXTURE_HOME } from '../connect-home.js'
import { packConnect, CONNECT_VERBS, CLIENT_VERBS } from '../connect-package.js'
import { programVersion } from '../login-screen.js'
import { programUpdates, programsDir, programsHost, placedAt, placeProgram, filesOf, treeDigest, fetchableFrom, PROGRAM_SAYS, PROGRAM_FOLDER, PLACED_FILE, REFUSED_FILE, PROGRAMS_PLACE } from '../connect-program.js'
import { APP_COMMAND_MARKER, APP_COMMAND_PLACES, APP_COMMAND_VARIABLE, APP_STORE_SINCE, PROGRAM_STORE_SINCE, PROGRAM_REFUSED_TRIES, PROGRAM_PACKAGE_BYTES, PROGRAM_UNPACKED_BYTES, PROGRAM_FILES, SAID_ROW_CHARS } from '../limits.js'
import { KEPT_SAYS } from '../connect-kept.js'
import { STORE_SAYS } from '../connect-store.js'
import { appCommandFolder, appCommandOf } from '../connect-command.js'
import { SKIP, filesOf as keepsFiles, own, started } from './app-run.js'
import { world, line, atelierSync, PERSON, MACHINE, OURS, OURS_PEM, FOLDER, ASK, AT } from './connect-world.js'
import { within, untilSeen } from './connect-host.js'
import { afterTest } from './at-end.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { MAC_APP, SCRIPT_TOOLS } from './on-windows.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', SHELL = '0.32.2'
const VERSION = programVersion()
/* The digest of the tree of three files below, the one the app's self-check holds for the same tree (main.swift). */
const TREE_DIGEST = '3e27cea9c7ff21c908be857e79ecac44af8c5e97f36ac7796b172c9b3a2e3ac3'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const waitFor = (what, holds) => untilSeen(holds, what)

/* The real package of this tree the app runs, packed once. */
const PACKAGE = (() => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-pack-')); try { return fs.readFileSync(packConnect(ROOT, dir)) } finally { fs.rmSync(dir, { recursive: true, force: true }) } })()
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const wordOf = (from, more = {}) => ({ version: VERSION, from, sha256: sha(PACKAGE), shellAtLeast: SHELL, ...more })

/* A gzip of ustar entries, each { name, type, bytes, link }, as a hostile package would hold them. */
function tarOf(entries) {
  const blocks = entries.flatMap(({ name, type = '0', bytes = Buffer.alloc(0), link = '' }) => {
    const h = Buffer.alloc(512)
    h.write(name, 0, 100, 'latin1'); h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116)
    h.write(`${bytes.length.toString(8).padStart(11, '0')}\0`, 124); h.write('00000000000\0', 136); h.write(' '.repeat(8), 148)
    h.write(type, 156); h.write(link, 157, 100, 'latin1'); h.write('ustar\0', 257); h.write('00', 263)
    h.write(`${h.reduce((s, b) => s + b, 0).toString(8).padStart(6, '0')}\0 `, 148)
    return [h, bytes, Buffer.alloc((512 - (bytes.length % 512)) % 512)]
  })
  return zlib.gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]))
}
const MANIFEST = { name: 'package/package.json', bytes: Buffer.from(JSON.stringify({ version: VERSION })) }
const CLI = { name: 'package/cli.js', bytes: Buffer.from('console.log(1)\n') }

/* A stand-in host that hands out `files` by path and counts each GET: { url, gets, close }. */
async function packageHost(files) {
  const gets = []
  const server = http.createServer((req, res) => {
    gets.push(req.url)
    const f = files[req.url]
    if (typeof f === 'function') return f(req, res)
    if (!f) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'content-length': f.length }); res.end(f)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, gets, close: () => new Promise((r) => server.close(r)) }
}

/* The run's side of an update in a home of the test's own, every outcome it says kept. */
function updatesFor(home, host, { own = '0.0.1', shell = SHELL, digests } = {}) {
  const said = []
  return { said, ...programUpdates({ home, host, own, shell, digests, emit: (o) => said.push(o) }) }
}
/* The mark the app writes when the version told did not join: `tries` times so far, for the package of this tree. */
const markRefused = (home, host, tries, more = {}) => fs.writeFileSync(path.join(programsDir(home, host), REFUSED_FILE), JSON.stringify({ version: VERSION, sha256: sha(PACKAGE), tries, ...more }))
const leftIn = (home, host) => { try { return fs.readdirSync(programsDir(home, host)) } catch { return [] } }

/* One run of the sealed line with `held` handed to holdLine, the package served by the door at /p/atelier-connect.tgz. */
async function sealed(w, held = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM, files: { '/p/atelier-connect.tgz': PACKAGE } })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const ac = new AbortController(), clock = { at: AT + 30_000 }
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, yieldLookMs: 20 }, ...held })
  await door.open()
  const end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() })).dialled()
  end.hostKey(hostKey)
  return { door, end, done, stop: async () => { ac.abort(); const r = await within(done, 'the line ended'); await door.close(); return r } }
}

test("her computer's word on a sealed joining has the host's own package fetched, checked against its sha256, placed whole for that host, and the line let go to it at a quiet moment", { skip: SCRIPT_TOOLS }, async () => {
  const w = world()
  let updates, s
  try {
    s = await sealed(w, { joinedSealed: (j) => void updates.told(j.program), yieldsWhen: async () => updates.ready() !== null })
    updates = updatesFor(w.home, s.door.url)
    const word = wordOf(`${s.door.url}/p/atelier-connect.tgz`)
    s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, program: word } })
    assert.deepEqual((await s.end.next()).hello.name, 'Ana\'s MacBook', 'the hello goes first, the package after it')
    assert.deepEqual(await within(s.done, 'the line let go'), { code: 0, yielded: true })
    assert.deepEqual(updates.said, [{ version: VERSION, placed: true, tree: treeDigest(path.join(programsDir(w.home, s.door.url), VERSION, PROGRAM_FOLDER)) }], 'told with the digest of its files')
    const placed = placedAt(w.home, s.door.url, VERSION, word.sha256)
    assert.ok(placed, 'placed, its record and its tree as recorded')
    assert.equal(placed.host, programsHost(s.door.url))
    const dir = path.join(w.home, ...PROGRAMS_PLACE, programsHost(s.door.url), VERSION)
    assert.equal(fs.readFileSync(path.join(dir, PROGRAM_FOLDER, 'cli.js'), 'utf8'), fs.readFileSync(path.join(ROOT, 'cli.js'), 'utf8'))
    assert.ok(fs.existsSync(path.join(dir, PROGRAM_FOLDER, 'node_modules', 'ws', 'package.json')), 'the package whole, ws inside it')
    assert.deepEqual(leftIn(w.home, s.door.url), [VERSION], 'nothing half-written beside it')
    assert.equal(readState()[s.door.url]?.running, undefined, 'the line let go: the run the app starts next takes it')
  } finally { await s?.door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

for (const [what, more, after] of [['never tells the app that it joined where it then goes to the program her computer names', {}, 'swap'], ['tells the app that it joined once the program her computer names was refused', { sha256: 'f'.repeat(64) }, 'joined']]) {
  test(`a run ${what}`, { skip: SKIP }, own(async (w) => {
    const told = '0.32.5', bytes = tarOf([{ ...MANIFEST, bytes: Buffer.from(JSON.stringify({ version: told })) }, CLI])
    const door = await machinesDoor({ key: OURS_PEM, files: { '/p.tgz': bytes } })
    keepsFiles(door.url)
    const s = await started(w, door)
    try {
      await s.join({ program: { version: told, from: `${door.url}/p.tgz`, sha256: sha(bytes), shellAtLeast: '0.0.1', ...more } })
      await s.app.heard('what the run goes on as', (o) => o.state === 'swap' || (o.state === 'holds' && o.joined))
      const said = s.app.said.flatMap((o) => (o.state === 'holds' && o.joined ? ['joined'] : ['update', 'swap'].includes(o.state) ? [o.state] : []))
      assert.deepEqual(said.filter((x, i) => x !== said[i - 1]), ['update', after])
    } finally { s.child.kill('SIGKILL'); await door.close() }
  }))
}

test('while an ask of hers is open the placed program waits, and the line goes to it only once nothing is in hand', { skip: SCRIPT_TOOLS }, async () => {
  const w = world()
  let updates, s, joined = null, answer
  const herAnswer = new Promise((r) => { answer = r })
  try {
    s = await sealed(w, { joinedSealed: (j) => { joined = j }, yieldsWhen: async () => updates.ready() !== null, asker: { folder: () => herAnswer } })
    updates = updatesFor(w.home, s.door.url)
    s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, program: wordOf(`${s.door.url}/p/atelier-connect.tgz`) } })
    await s.end.next()
    await waitFor('the first frame handed on', () => joined !== null)
    s.end.send({ n: 2, ask: { id: ASK, folder: FOLDER, why: 'to read your invoices' } })
    await s.end.next()
    await updates.told(joined.program)
    assert.equal(updates.ready(), VERSION, 'placed')
    const settled = await Promise.race([s.done.then(() => 'ended'), new Promise((r) => setTimeout(() => r('waits'), 400))])
    assert.equal(settled, 'waits', 'an ask of hers in hand: the line is not let go')
    answer('no')
    assert.deepEqual(await within(s.done, 'the line let go once quiet'), { code: 0, yielded: true })
  } finally { answer?.('no'); await s?.door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a word in a frame of the older road, or in any frame but a sealed joining's first, is never handed on", { skip: SCRIPT_TOOLS }, async () => {
  const w = world()
  const handed = []
  const h = await line(w, { held: { joinedSealed: (j) => handed.push(j) } })
  try {
    await h.host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, program: wordOf(`${h.host.url}/p/atelier-connect.tgz`) } })
    assert.deepEqual(handed, [], 'the portal\'s road carries no word of the app\'s program')
  } finally { await h.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const v = world()
  let s
  try {
    s = await sealed(v, { joinedSealed: (j) => handed.push(j) })
    s.end.send({ n: 1, given: {}, program: wordOf(`${s.door.url}/p/atelier-connect.tgz`) })
    await s.end.next()
    assert.deepEqual(handed, [], 'a frame that is not the first frame of a joining')
  } finally { await s?.stop(); fs.rmSync(v.top, { recursive: true, force: true }) }
  const x = world()
  let t
  try {
    t = await sealed(x, { joinedSealed: (j) => handed.push(j) })
    t.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    await t.end.next()
    t.end.send({ n: 2, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, program: wordOf(`${t.door.url}/p/atelier-connect.tgz`) } })
    await t.end.next()
    assert.deepEqual(handed.map((j) => j.program), [undefined], 'a later frame of the same joining that carries joined and a word is not handed on')
  } finally { await t?.stop(); fs.rmSync(x.top, { recursive: true, force: true }) }
})

test('a package whose bytes are not the sha256 told is refused once with one line, nothing of it placed, and not fetched again in that run', async () => {
  const w = world(), host = await packageHost({ '/p.tgz': PACKAGE })
  try {
    const u = updatesFor(w.home, host.url)
    const word = wordOf(`${host.url}/p.tgz`, { sha256: 'f'.repeat(64) })
    await u.told(word)
    await u.told(word)
    assert.deepEqual(u.said, [{ version: VERSION, refused: PROGRAM_SAYS.fingerprint }])
    assert.equal(u.ready(), null)
    assert.deepEqual(leftIn(w.home, host.url), [], 'nothing placed, nothing half-written')
    assert.deepEqual(host.gets, ['/p.tgz'], 'fetched once')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a package holding a name outside it, an absolute path, a link of either kind or another version is refused whole, even with its sha256 right', async () => {
  const w = world()
  const hostile = {
    '/up.tgz': tarOf([MANIFEST, CLI, { name: 'package/../escaped.js', bytes: Buffer.from('x') }]),
    '/deep.tgz': tarOf([MANIFEST, CLI, { name: 'package/a/../../escaped.js', bytes: Buffer.from('x') }]),
    '/absolute.tgz': tarOf([MANIFEST, CLI, { name: '/tmp/escaped.js', bytes: Buffer.from('x') }]),
    '/symlink.tgz': tarOf([MANIFEST, CLI, { name: 'package/out', type: '2', link: '../../../../outside' }]),
    '/hardlink.tgz': tarOf([MANIFEST, CLI, { name: 'package/out', type: '1', link: '/etc/hosts' }]),
    '/pax.tgz': tarOf([{ name: 'package/x', type: 'x', bytes: Buffer.from('30 path=../../../escaped.js\n') }, MANIFEST, CLI]),
    '/other.tgz': tarOf([{ name: 'package/package.json', bytes: Buffer.from(JSON.stringify({ version: '9.9.9' })) }, CLI]),
  }
  const host = await packageHost(hostile)
  try {
    for (const [at, bytes] of Object.entries(hostile)) {
      const u = updatesFor(w.home, host.url)
      await u.told(wordOf(`${host.url}${at}`, { sha256: sha(bytes) }))
      assert.equal(u.said.length, 1, at)
      assert.ok(u.said[0].refused && u.said[0].refused !== PROGRAM_SAYS.fingerprint, `${at}: ${JSON.stringify(u.said[0])}`)
      assert.equal(u.ready(), null, at)
      assert.deepEqual(leftIn(w.home, host.url), [], `${at}: nothing placed`)
    }
    assert.equal(fs.existsSync(path.join(w.home, ...PROGRAMS_PLACE, 'escaped.js')) || fs.existsSync(path.join(os.tmpdir(), 'escaped.js')) || fs.existsSync(path.join(w.top, 'outside', 'escaped.js')), false, 'nothing written outside')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a package is fetched only from https or the host's own address, every redirect held to the same, and a word not whole is let be", async () => {
  const w = world(), other = await packageHost({ '/p.tgz': PACKAGE })
  const host = await packageHost({ '/away': (req, res) => { res.writeHead(302, { location: `${other.url}/p.tgz` }); res.end() } })
  try {
    assert.equal(fetchableFrom(`${host.url}/p.tgz`, host.url), true)
    assert.equal(fetchableFrom('https://github.com/x/y.tgz', host.url), true)
    assert.equal(fetchableFrom(`${other.url}/p.tgz`, host.url), false, 'plain http to another origin')
    const u = updatesFor(w.home, host.url)
    await u.told(wordOf(`${other.url}/p.tgz`))
    await u.told(wordOf(`${host.url}/away`, { version: '7.7.7' }))
    assert.deepEqual(u.said.map((x) => x.refused), [PROGRAM_SAYS.address, PROGRAM_SAYS.address])
    assert.deepEqual(other.gets, [], 'nothing asked of an address that is not allowed')
    for (const wrong of [{ ...wordOf(`${host.url}/p.tgz`), version: '../x' }, { ...wordOf(`${host.url}/p.tgz`), more: 1 }, 'x', null]) await u.told(wrong)
    assert.equal(u.said.length, 2, 'a word not of its shape says nothing and fetches nothing')
  } finally { await host.close(); await other.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a package that could not be downloaded is said once for its version and fetched again at the next word, never marked as refused", async () => {
  const w = world(), host = await packageHost({})
  try {
    const u = updatesFor(w.home, host.url)
    await u.told(wordOf(`${host.url}/p.tgz`))
    await u.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([u.said, host.gets.length], [[{ version: VERSION, failed: PROGRAM_SAYS.fetch('the answer was 404') }], 2], 'one line for the version, and asked again')
    await u.told(wordOf(`${host.url}/p.tgz`, { version: '7.7.7' }))
    assert.deepEqual(u.said.at(-1), { version: '7.7.7', failed: PROGRAM_SAYS.fetch('the answer was 404') }, 'another version is said again')
    const cut = (name) => async () => ({ status: 200, headers: new Headers(), body: { cancel: async () => {}, async *[Symbol.asyncIterator]() { yield new Uint8Array(1); throw Object.assign(new Error(`a raw ${name} from ${w.top}`), { name }) } } })
    for (const [name, why] of [['TimeoutError', 'it took too long'], ['TypeError', 'it was cut off']]) {
      const t = programUpdates({ home: w.home, host: host.url, own: '0.0.1', shell: SHELL, emit: (o) => t.said.push(o), fetcher: cut(name) })
      t.said = []
      await t.told(wordOf(`${host.url}/p.tgz`))
      assert.deepEqual(t.said, [{ version: VERSION, failed: PROGRAM_SAYS.fetch(why) }], `a body ${why} while it is read is said in its own words, never the system's`)
    }
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("an older version told is followed down with the same checks, this program's own version is let be, and one needing a newer app is only said", async () => {
  const w = world(), host = await packageHost({ '/p.tgz': PACKAGE })
  try {
    const same = updatesFor(w.home, host.url, { own: VERSION })
    await same.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([same.said, host.gets], [[], []], 'its own version: nothing')
    const newer = updatesFor(w.home, host.url, { own: '99.0.0' })
    await newer.told(wordOf(`${host.url}/p.tgz`, { shellAtLeast: '99.0.0' }))
    assert.deepEqual([newer.said, host.gets], [[{ version: VERSION, newerShell: true }], []], 'an app too old: said, nothing fetched')
    const noShell = updatesFor(w.home, host.url, { own: '99.0.0', shell: null })
    await noShell.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([noShell.said, host.gets], [[], []], 'an app that names no version picks no placed program: nothing placed for it')
    const down = updatesFor(w.home, host.url, { own: '99.0.0' })
    await down.told(wordOf(`${host.url}/p.tgz`))
    const tree = treeDigest(path.join(programsDir(w.home, host.url), VERSION, PROGRAM_FOLDER))
    assert.deepEqual(down.said, [{ version: VERSION, placed: true, tree }], 'followed down')
    assert.ok(placedAt(w.home, host.url, VERSION, sha(PACKAGE)))
    const kept = updatesFor(w.home, host.url, { own: '99.0.0' })
    await kept.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([kept.said, kept.ready(), host.gets.length], [[{ version: VERSION, placed: true }], VERSION, 1], 'the one before, kept whole, taken again without fetching')
    // where the app keeps the digests itself, one whose tree and record were both written over is never vouched for: it is fetched again
    const dir = path.join(programsDir(w.home, host.url), VERSION), record = JSON.parse(fs.readFileSync(path.join(dir, PLACED_FILE), 'utf8'))
    fs.writeFileSync(path.join(dir, PROGRAM_FOLDER, 'cli.js'), 'changed')
    fs.writeFileSync(path.join(dir, PLACED_FILE), JSON.stringify({ ...record, tree: treeDigest(path.join(dir, PROGRAM_FOLDER)) }))
    assert.ok(placedAt(w.home, host.url, VERSION, sha(PACKAGE)), 'the record beside it does not tell')
    const held = updatesFor(w.home, host.url, { own: '99.0.0', digests: true })
    await held.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([held.said, host.gets.length, treeDigest(path.join(dir, PROGRAM_FOLDER))], [[{ version: VERSION, placed: true, tree }], 2, tree])
    markRefused(w.home, host.url, 1)
    assert.equal(kept.ready(), null, 'refused by the app while it waited: the line is not let go to it')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a run of an app that keeps the secrets fetches and places nothing from before the store, whatever lies placed, and follows any other older version down; an app without a store follows down without a floor", async () => {
  const w = world(), host = await packageHost({ '/p.tgz': PACKAGE })
  try {
    const below = wordOf(`${host.url}/p.tgz`, { version: '0.32.3' })
    for (const own of [VERSION, '99.0.0', '0.0.1']) for (const more of [{}, { shellAtLeast: '99.0.0' }]) {
      const kept = updatesFor(w.home, host.url, { own, digests: true })
      await kept.told({ ...below, ...more })
      assert.deepEqual([kept.said, kept.ready(), host.gets, leftIn(w.home, host.url)], [[], null, [], []], `${own}: below the floor there is no update`)
    }
    const down = updatesFor(w.home, host.url, { own: '99.0.0', digests: true })
    await down.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([down.said.map((o) => [o.version, o.placed]), down.ready(), host.gets.length], [[[VERSION, true]], VERSION, 1], 'above it an older one is followed down')
    const free = updatesFor(w.home, host.url, { own: VERSION })
    await free.told(below)
    assert.deepEqual([free.said.length, host.gets.length], [1, 2], 'with no store it is fetched')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("each sentence of an update or of this Mac's secrets fits its row in What your agent did, with every reason the program gives and a host of an ordinary length", () => {
  const swift = (file) => fs.readFileSync(path.join(ROOT, 'mac-app', 'Sources', file), 'utf8')
  assert.equal(Number(swift('main.swift').match(/static let saidChars = (\d+)/)?.[1]), SAID_ROW_CHARS)
  const says = [...swift('Programs.swift').matchAll(/static func (update\w+)\([^)]*\) -> String \{ "(.*)" \}/g)].map((m) => m[2].replaceAll('\\(why)', '<why>').replace(/\\\((?:[^()]|\([^()]*\))*\)/g, '0.32.10'))
  assert.equal(says.length, 5)
  const whys = Object.values(PROGRAM_SAYS).map((v) => (typeof v === 'function' ? v('lib/a-file-of-its.js') : v))
  const locked = STORE_SAYS.fault(swift('Store.swift').match(/static let locked = "([^"]+)"/)[1]), name = 'bayard.atelier.example.com'
  const rows = [...says.flatMap((s) => whys.map((why) => s.replace('<why>', why))),
    KEPT_SAYS.found(name, '~/.config/atelier'), KEPT_SAYS.anew(name), KEPT_SAYS.joined('Ana Maria Fernandes', 'Bayard'), ...[locked, STORE_SAYS.noAnswer, KEPT_SAYS.otherBack].flatMap((why) => [KEPT_SAYS.left(why), KEPT_SAYS.signinLost(why)])]
  assert.deepEqual(rows.filter((s) => s.length > SAID_ROW_CHARS), [])
})

test('the app and the program say the same first version an app gives its store to, and a run goes back below it only under an app from before it, down to the first that knows the store', async () => {
  assert.equal(fs.readFileSync(path.join(ROOT, 'mac-app', 'Sources', 'Programs.swift'), 'utf8').match(/static let storeSince = "([^"]+)"/)?.[1], PROGRAM_STORE_SINCE)
  const w = world(), host = await packageHost({})
  try {
    const gets = async (shell, version) => {
      const before = host.gets.length
      await updatesFor(w.home, host.url, { own: '99.0.0', shell, digests: true }).told(wordOf(`${host.url}/none.tgz`, { version, shellAtLeast: '0.0.1' }))
      return host.gets.length - before
    }
    assert.deepEqual([await gets(PROGRAM_STORE_SINCE, APP_STORE_SINCE), await gets(PROGRAM_STORE_SINCE, PROGRAM_STORE_SINCE)], [0, 1], 'the app that holds to it')
    assert.deepEqual([await gets(APP_STORE_SINCE, '0.32.3'), await gets(APP_STORE_SINCE, APP_STORE_SINCE)], [0, 1], 'the app before it, whose release is taken back')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a program placed for one host is never taken for another, a tree changed after it was placed is not taken, and a version the app refused is not fetched until another is told", async () => {
  const w = world(), host = await packageHost({ '/p.tgz': PACKAGE }), elsewhere = 'https://other.example.org'
  try {
    const u = updatesFor(w.home, host.url)
    await u.told(wordOf(`${host.url}/p.tgz`))
    assert.ok(placedAt(w.home, host.url, VERSION, sha(PACKAGE)))
    assert.equal(placedAt(w.home, elsewhere, VERSION), null, 'nothing placed for the other host')
    fs.cpSync(path.join(programsDir(w.home, host.url), VERSION), path.join(programsDir(w.home, elsewhere), VERSION), { recursive: true })
    assert.equal(placedAt(w.home, elsewhere, VERSION), null, 'a copy into the other host\'s folder still names its own host')
    const cli = path.join(programsDir(w.home, host.url), VERSION, PROGRAM_FOLDER, 'cli.js')
    fs.appendFileSync(cli, '\n// changed\n')
    assert.equal(placedAt(w.home, host.url, VERSION, sha(PACKAGE)), null, 'a changed tree is not the one placed')
    markRefused(w.home, host.url, PROGRAM_REFUSED_TRIES)
    const again = updatesFor(w.home, host.url)
    await again.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([again.said, host.gets.length], [[], 1], 'the version the app refused for good is let be')
    await again.told(wordOf(`${host.url}/p.tgz`, { version: '7.7.7' }))
    assert.equal(fs.existsSync(path.join(programsDir(w.home, host.url), REFUSED_FILE)), false, 'another version told clears the mark')
    markRefused(w.home, host.url, PROGRAM_REFUSED_TRIES)
    await updatesFor(w.home, host.url, { own: '0.0.9' }).told(wordOf(`${host.url}/p.tgz`, { version: '0.0.9' }))
    assert.equal(fs.existsSync(path.join(programsDir(w.home, host.url), REFUSED_FILE)), false, 'and so does the running program\'s own version told')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("a version the app refused fewer times than its tries is fetched again by a run that started with that mark, never by the run it was written under, and is let be once refused that many times", async () => {
  const w = world(), host = await packageHost({ '/p.tgz': PACKAGE })
  try {
    fs.mkdirSync(programsDir(w.home, host.url), { recursive: true })
    markRefused(w.home, host.url, 1)
    const later = updatesFor(w.home, host.url)
    await later.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([later.said, later.ready(), host.gets.length], [[{ version: VERSION, placed: true, tree: treeDigest(path.join(programsDir(w.home, host.url), VERSION, PROGRAM_FOLDER)) }], VERSION, 1], 'a later start tries it again')
    fs.rmSync(path.join(programsDir(w.home, host.url), REFUSED_FILE))
    const under = updatesFor(w.home, host.url)
    markRefused(w.home, host.url, 1)
    await under.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([under.said, under.ready()], [[], null], 'the run the mark was written under does not try it again')
    markRefused(w.home, host.url, 1, { sha256: '1'.repeat(64) })
    const other = updatesFor(w.home, host.url)
    await other.told(wordOf(`${host.url}/p.tgz`))
    assert.equal(fs.existsSync(path.join(programsDir(w.home, host.url), REFUSED_FILE)), false, 'a mark for another package of that version is cleared')
    markRefused(w.home, host.url, PROGRAM_REFUSED_TRIES)
    const done = updatesFor(w.home, host.url)
    await done.told(wordOf(`${host.url}/p.tgz`))
    assert.deepEqual([done.said, done.ready()], [[], null], 'refused that many times: let be until another version or package is told')
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("every host of the list the app's self-check also holds gets the programs folder the list names, and a host not plain as written, or of dots alone, gets none", () => {
  const home = '/nowhere-read'
  for (const [address, folder] of JSON.parse(fs.readFileSync(path.join(ROOT, 'mac-app', 'host-folders.json'), 'utf8'))) {
    let got = null
    try { got = path.basename(programsDir(home, address)) } catch {}
    assert.equal(got, folder, address)
  }
})

test("the tree's digest is the one the app computes, file by file in the order of their names' bytes, and a link in the tree has none", () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-tree-'))
  try {
    fs.mkdirSync(path.join(top, 'node_modules', 'ws'), { recursive: true })
    fs.writeFileSync(path.join(top, 'cli.js'), 'one\n')
    fs.writeFileSync(path.join(top, 'Z.js'), 'two\n')
    fs.writeFileSync(path.join(top, 'node_modules', 'ws', 'index.js'), 'three\n')
    // the same three files and digest the app's self-check holds (main.swift selfCheck, Programs.treeDigest)
    assert.equal(treeDigest(top), TREE_DIGEST)
    fs.symlinkSync('/etc/hosts', path.join(top, 'link'))
    assert.equal(treeDigest(top), null)
  } finally { fs.rmSync(top, { recursive: true, force: true }) }
})

test("with no path kept, the app's atelier command is found where the app places it, and a file there without its marker is not taken", { skip: MAC_APP }, () => {
  const w = world(), before = process.env.XDG_CONFIG_HOME, file = path.join(w.home, APP_COMMAND_PLACES[0])
  process.env.XDG_CONFIG_HOME = w.config
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `#!/bin/sh\n${APP_COMMAND_MARKER}\n`, { mode: 0o755 })
    assert.equal(appCommandFolder({ home: w.home }), path.dirname(file))
    fs.writeFileSync(file, '#!/bin/sh\necho theirs\n')
    assert.equal(appCommandFolder({ home: w.home }), null)
    const [, folder, name] = /static let folder = "([^"]+)", name = "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, 'mac-app', 'Sources', 'main.swift'), 'utf8'))
    assert.deepEqual(APP_COMMAND_PLACES, [`${folder}/${name}`], 'the places the app puts it')
  } finally {
    if (before === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = before
    fs.rmSync(w.top, { recursive: true, force: true })
  }
})

test("atelier ssh-config names the app's atelier command as its ProxyCommand only when run through it, a file of the app's own that no one else may change", { skip: MAC_APP }, () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-command-')), uid = process.getuid()
  try {
    const file = path.join(top, 'atelier')
    fs.writeFileSync(file, `#!/bin/sh\n${APP_COMMAND_MARKER}\n`, { mode: 0o755 })
    assert.equal(appCommandOf({ env: { [APP_COMMAND_VARIABLE]: file }, uid }), file)
    assert.equal(appCommandOf({ env: {}, uid }), null)
    assert.equal(appCommandOf({ env: { [APP_COMMAND_VARIABLE]: 'atelier' }, uid }), null, 'a path not whole')
    fs.chmodSync(file, 0o777)
    assert.equal(appCommandOf({ env: { [APP_COMMAND_VARIABLE]: file }, uid }), null, 'one anyone may change')
    fs.chmodSync(file, 0o755)
    fs.symlinkSync(file, path.join(top, 'link'))
    assert.equal(appCommandOf({ env: { [APP_COMMAND_VARIABLE]: path.join(top, 'link') }, uid }), null, 'a link')
    fs.writeFileSync(path.join(top, 'other'), '#!/bin/sh\necho theirs\n', { mode: 0o755 })
    assert.equal(appCommandOf({ env: { [APP_COMMAND_VARIABLE]: path.join(top, 'other') }, uid }), null, 'a file not the app\'s')
    assert.ok(fs.readFileSync(path.join(ROOT, 'mac-app', 'Sources', 'main.swift'), 'utf8').includes(JSON.stringify(APP_COMMAND_MARKER)), 'the marker the app writes')
  } finally { fs.rmSync(top, { recursive: true, force: true }) }
})

/* A word of the verbs the app writes into its atelier command, as main.swift Command.verbs reads each line. */
const SCRIPT_VERB = /^-{0,2}[a-z][a-z-]*$/

test("the package of this tree passes the placing code's own reader within its bounds, and the placed tree alone, no node_modules around it, lists every verb it carries and answers a client verb's --help", (t) => {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-placed-')))
  try {
    const files = filesOf(PACKAGE)
    const unpacked = files.reduce((n, f) => n + f.bytes.length, 0)
    assert.ok(PACKAGE.length <= PROGRAM_PACKAGE_BYTES && unpacked <= PROGRAM_UNPACKED_BYTES && files.length <= PROGRAM_FILES)
    t.diagnostic(`${PACKAGE.length} bytes packed of ${PROGRAM_PACKAGE_BYTES} · ${unpacked} bytes unpacked of ${PROGRAM_UNPACKED_BYTES} · ${files.length} files of ${PROGRAM_FILES}`)
    const home = path.join(top, 'home'), host = 'https://portal.example'
    fs.mkdirSync(home)
    placeProgram({ home, host, word: wordOf(`${host}/p/atelier-connect.tgz`), bytes: PACKAGE })
    const program = path.join(programsDir(home, host), VERSION, PROGRAM_FOLDER)
    for (let at = path.dirname(program); at !== path.dirname(at); at = path.dirname(at)) assert.equal(fs.existsSync(path.join(at, 'node_modules')), false, `no node_modules in ${at}`)
    const env = { PATH: '/usr/bin:/bin', HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), [FIXTURE_HOME]: home }
    const run = (...args) => atelierSync(args, env, { cli: path.join(program, 'cli.js'), cwd: home })
    const verbs = run('--verbs')
    assert.equal(verbs.status, 0, verbs.stderr)
    const said = verbs.stdout.split('\n').filter(Boolean)
    assert.deepEqual([...said].sort(), [...CONNECT_VERBS, ...CLIENT_VERBS, 'help', '--version', '--verbs'].sort())
    assert.deepEqual(said.filter((w) => !SCRIPT_VERB.test(w)), [], 'every verb a word the app reads')
    const push = run('push', '--help')
    assert.equal(push.status, 0, push.stderr)
    assert.ok(push.stdout.startsWith('usage: atelier push'), push.stdout)
    const line = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('ws')"], { cwd: program, env, encoding: 'utf8' })
    assert.equal(line.status, 0, `ws found inside the placed program: ${line.stderr}`)
  } finally { fs.rmSync(top, { recursive: true, force: true }) }
})
