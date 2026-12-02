// atelier catalog and atelier catalog add (catalog.js) and atelier install (install.js), with catalog-host.js — exercised
// through the real CLI against a stand-in of a host's catalog routes on loopback (GET /api/catalog, POST
// /api/catalog/offer, POST /api/catalog/install, and GET /api/computers, which the catalog never needs), as the core's
// portal answers them; the follow's ceiling in-process, its waits shortened.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { SECRET, homeAt } from './files-host.js'
import { cli } from './adopt-host.js'
import { spawnSync } from 'node:child_process'
import { followInstall } from '../catalog-host.js'
import { CATALOG_ASK_MS } from '../limits.js'

const NO_ROUTE = { error: 'no such route' }
const NO_OWN = 'an app is installed onto the computer of your own 1:1, and you have none yet'
const NOT_IN = 'that app is not in the catalog'

const version = (n, day, note) => ({ n, commit: `c0ffee${n}`.padEnd(40, '0'), source: `5eed${n}`.padEnd(40, '0'), at: `${day}T12:00:00.000Z`, ...(note ? { note } : {}) })
const ENTRIES = [
  { id: 'ce_reading', label: 'reading-list', name: 'Reading List', description: 'A list of what to read,\nwith a note on each.', by: 'Alex',
    versions: [version(1, '2026-11-02'), version(3, '2026-11-30', 'sorts by the day added'), version(2, '2026-11-20')] },
  { id: 'ce_notes', label: 'notes', name: 'Notes', description: 'Notes kept per chat.', by: 'Sam', versions: [version(1, '2026-11-10')] },
  { id: 'ce_drafts', label: 'drafts', name: 'Drafts', description: 'Drafts before they are sent.', by: 'Alex', versions: [version(1, '2026-11-12')] },
  { id: 'ce_kanban', label: 'kanban', name: 'Board', description: 'Cards in columns.', by: 'Sam', versions: [version(1, '2026-11-14')] },
  { id: 'ce_white', label: 'whiteboard', name: 'Board', icon: 'pen', description: 'One page to draw on.', by: 'Sam', versions: [version(1, '2026-11-15')] },
  { id: 'ce_journal', label: 'journal', name: 'Day Book', description: 'A line a day.', by: 'Alex', versions: [version(1, '2026-11-16')] },
]
const install = (entry, label, state, at, more = {}) => ({ module: `module:${label}-${at.slice(8, 10)}`, entry, label, version: 1, commit: 'c0ffee1'.padEnd(40, '0'), computer: 'computer:9b3e', state, at, ...more })
const INSTALLS = [
  install('ce_reading', 'reading-list', 'failed', '2026-11-21T12:00:00.000Z', { why: 'an older try' }),
  install('ce_reading', 'reading-list', 'live', '2026-11-20T12:00:00.000Z', { version: 2 }),
  install('ce_notes', 'notes', 'asked', '2026-11-29T12:00:00.000Z'),
  install('ce_drafts', 'drafts', 'failed', '2026-11-29T12:00:00.000Z', { why: 'the build stopped: npm install failed' }),
  install('ce_white', 'whiteboard', 'live', '2026-11-28T12:00:00.000Z'),
]

const COMMIT = 'c0ffee7'.padEnd(40, '0')
const offer = (module, state, more = {}) => ({ id: `of_${module.slice(7)}`, module, person: 'person:7f3a2c', name: 'Alex', commit: COMMIT, at: '2026-12-01T12:00:00.000Z', state, ...more })
const COMPUTERS = [
  { id: '9b3e', label: 'alex', kind: 'own', line: 'your own', modules: [{ name: 'Reading List', label: 'reading-list', maintain: true, module: 'module:a1' }, { name: 'Notes', label: 'notes', maintain: true, module: 'module:b2' }] },
  { id: '5d1a', label: 'alex-sam', kind: 'chat', line: 'your chat with Sam', modules: 2 },
]
const WAITING = { offer: offer('module:a1', 'waiting', { description: 'A list.', note: 'Sorted.' }) }
const DESCRIBE = 'say in a sentence or two what the app is for: people read it in the catalog before they install it'

/* The host's catalog: `reads[i]` the installs its i-th read answers (the last repeated), `offers` the person's offers
 * beside them (absent: none); `refuse` { status, body } what it answers an install's post, else 202; `offered` { status,
 * body } what it answers an offer, or a function of the offer's body to it; `computers` what /api/computers answers (a status: that status); `status` what it
 * answers every route (a host with no catalog). It keeps every call in `calls`. */
async function catalogHost({ entries = ENTRIES, reads = [INSTALLS], offers, refuse, offered = { status: 200, body: WAITING }, computers = COMPUTERS, status } = {}) {
  const calls = []
  let read = 0
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    calls.push({ method: req.method, path: req.url, body: raw ? JSON.parse(raw) : undefined })
    const send = (s, obj) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (status) return send(status, NO_ROUTE)
    if (req.method === 'GET' && req.url === '/api/catalog') return send(200, { entries, installs: reads[Math.min(read++, reads.length - 1)], ...(offers ? { offers } : {}) })
    if (req.method === 'GET' && req.url === '/api/computers') return typeof computers === 'number' ? send(computers, NO_ROUTE) : send(200, { computers })
    if (req.method === 'POST' && req.url === '/api/catalog/offer') {
      const a = typeof offered === 'function' ? offered(calls.at(-1).body) : offered
      return send(a.status, a.body)
    }
    if (req.method === 'POST' && req.url === '/api/catalog/install') return refuse ? send(refuse.status, refuse.body) : send(202, { entry: calls.at(-1).body.entry })
    send(404, NO_ROUTE)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, calls,
    posts: () => calls.filter((c) => c.method === 'POST').map((c) => c.body),
    reads: () => calls.filter((c) => c.path === '/api/catalog').length,
    close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

/* One run against a fresh host: `host` its script, `args` the verb's. */
async function against(script, args) {
  const host = await catalogHost(script), home = homeAt(host.url)
  try { return { ...(await cli(home, [...args, '--host', host.url])), host } }
  finally { await host.close(); fs.rmSync(home, { recursive: true, force: true }) }
}

test('catalog and install given no host act on the host of the one login this machine holds; signed in at several, none chosen, they name them and how to choose (2) and ask nothing', async () => {
  const host = await catalogHost(), home = homeAt(host.url)
  try {
    const listed = await cli(home, ['catalog'])
    assert.equal(listed.code, 0, listed.err)
    assert.match(listed.out, /reading-list/)
    const creds = path.join(home, '.config', 'atelier', 'credentials'), elsewhere = 'https://elsewhere.example'
    fs.writeFileSync(creds, JSON.stringify({ ...JSON.parse(fs.readFileSync(creds, 'utf8')), [elsewhere]: { session: SECRET, expires: '2099-10-31T12:00:00.000Z', person: { id: 'person:7f3a2c', name: 'Alex' } } }), { mode: 0o600 })
    const asked = host.calls.length
    for (const verb of [['catalog'], ['install', 'notes']]) {
      const which = await cli(home, verb)
      assert.equal(which.code, 2, `${verb[0]}: ${which.err}`)
      assert.match(which.err, new RegExp(`signed in at ${host.url} and ${elsewhere}, and no host was chosen`))
    }
    assert.equal(host.calls.length, asked, 'nothing asked of any host')
  } finally { await host.close(); fs.rmSync(home, { recursive: true, force: true }) }
})

test('atelier catalog prints a block per app: its label, name and who added it, its description, its newest version with the day and what is new, and where your own copy stands', async () => {
  const r = await against({}, ['catalog'])
  assert.equal(r.code, 0, r.err)
  const pad = ' '.repeat(17)
  assert.equal(r.out, [
    '',
    '  reading-list   Reading List · by Alex', `${pad}A list of what to read,`, `${pad}with a note on each.`,
    `${pad}version 3 · 2026-11-30 · what is new: sorts by the day added`, `${pad}installed (version 2) · version 3 available`, '',
    '  notes          Notes · by Sam', `${pad}Notes kept per chat.`, `${pad}version 1 · 2026-11-10`, `${pad}installing`, '',
    '  drafts         Drafts · by Alex', `${pad}Drafts before they are sent.`, `${pad}version 1 · 2026-11-12`, `${pad}failed: the build stopped: npm install failed`, '',
    '  kanban         Board · by Sam', `${pad}Cards in columns.`, `${pad}version 1 · 2026-11-14`, `${pad}not installed`, '',
    '  whiteboard     Board · by Sam', `${pad}One page to draw on.`, `${pad}version 1 · 2026-11-15`, `${pad}installed (version 1)`, '',
    '  journal        Day Book · by Alex', `${pad}A line a day.`, `${pad}version 1 · 2026-11-16`, `${pad}not installed`, '',
    '',
  ].join('\n'))
  assert.deepEqual(r.host.calls.map((c) => [c.method, c.path]), [['GET', '/api/catalog']])

  const empty = await against({ entries: [], reads: [[]] }, ['catalog'])
  assert.equal(empty.code, 0, empty.err)
  assert.equal(empty.out, '\n  the catalog is empty\n\n')
})

/* What the host's Catalog page says of each kind of failure, word for word (the core's catalog-offer.jsx FAILURE_SAYS). */
const PAGE_SAYS = {
  build: 'the app could not be built on your computer',
  backup: "the app's data could not be backed up first",
  pause: 'the app could not be paused for the change',
  script: "the app's own setup step failed",
  start: 'the app did not start on your computer',
  cut: 'your computer restarted in the middle of it',
  silent: 'your computer did not answer in time',
  copy: 'the app could not be copied to your computer',
}
const TRY_AGAIN = 'Nothing was installed; you can try again.'

test('atelier catalog says a failed install by its kind in the page\'s words and what holds now, an unknown kind or none as one that did not finish, and an older host\'s why as before', async () => {
  const kinds = [...Object.keys(PAGE_SAYS), 'a kind not named yet', undefined]
  const entries = kinds.map((k, i) => ({ id: `ce_k${i}`, label: `app-${i}`, name: `App ${i}`, description: 'An app.', by: 'Sam', versions: [version(1, '2026-11-10')] }))
  const installs = kinds.map((k, i) => install(`ce_k${i}`, `app-${i}`, 'failed', '2026-11-29T12:00:00.000Z', k ? { failure: k } : {}))
  const r = await against({ entries, reads: [installs] }, ['catalog'])
  assert.equal(r.code, 0, r.err)
  const said = r.out.split('\n').filter((l) => /did not finish|failed/.test(l)).map((l) => l.trim())
  assert.deepEqual(said, kinds.map((k) => k in PAGE_SAYS
    ? `The install did not finish: ${PAGE_SAYS[k]}. ${k === 'silent' ? 'It may still appear on your computer; if it does not, you can try again.' : TRY_AGAIN}`
    : `The install did not finish. ${TRY_AGAIN}`))
  const older = await against({ entries: entries.slice(0, 1), reads: [[install('ce_k0', 'app-0', 'failed', '2026-11-29T12:00:00.000Z', { why: 'the build stopped: npm install failed' })]] }, ['catalog'])
  assert.match(older.out, /\n +failed: the build stopped: npm install failed\n/, 'an older host\'s why, as before')
})

test('atelier catalog says a failed update of a live copy on its line, the version it was to move to and what happened in the page\'s words, the copy\'s version first', async () => {
  const entry = (id, label, n) => ({ id, label, name: label, description: 'An app.', by: 'Sam', versions: Array.from({ length: n }, (_, i) => version(i + 1, '2026-11-10')) })
  const entries = [entry('ce_a', 'built', 2), entry('ce_b', 'unknown', 2), entry('ce_c', 'quiet', 2), entry('ce_d', 'older', 2), entry('ce_e', 'later', 3)]
  const failedUpdate = (to, more) => ({ update: { version: to, commit: 'c0ffee2'.padEnd(40, '0'), state: 'failed', at: '2026-11-30T12:00:00.000Z', ...more } })
  const installs = [
    install('ce_a', 'built', 'live', '2026-11-20T12:00:00.000Z', failedUpdate(2, { failure: 'start' })),
    install('ce_b', 'unknown', 'live', '2026-11-20T12:00:00.000Z', failedUpdate(2, { failure: 'a kind not named yet' })),
    install('ce_c', 'quiet', 'live', '2026-11-20T12:00:00.000Z', failedUpdate(2, { failure: 'silent' })),
    install('ce_d', 'older', 'live', '2026-11-20T12:00:00.000Z', failedUpdate(2, { why: 'build failed: backend.js does not parse' })),
    install('ce_e', 'later', 'live', '2026-11-20T12:00:00.000Z', failedUpdate(2, { failure: 'build' })),
  ]
  const r = await against({ entries, reads: [installs] }, ['catalog'])
  assert.equal(r.code, 0, r.err)
  assert.deepEqual(r.out.split('\n').filter((l) => l.includes('installed (')).map((l) => l.trim()), [
    'installed (version 1) · the update to version 2 did not finish: the app did not start on your computer',
    'installed (version 1) · the update to version 2 did not finish',
    'installed (version 1) · the update to version 2 did not finish: your computer did not answer in time · your copy runs version 1 unless the update still lands',
    'installed (version 1) · the update to version 2 did not finish: build failed: backend.js does not parse',
    'installed (version 1) · the update to version 2 did not finish: the app could not be built on your computer · version 3 available',
  ])
})

test('install by label posts the entry\'s id, follows past the install that failed before until the new one is live, and says where it is', async () => {
  const live = install('ce_drafts', 'drafts', 'live', '2026-12-01T12:00:05.000Z')
  const started = Date.now()
  const r = await against({ reads: [INSTALLS, INSTALLS, [...INSTALLS, live]] }, ['install', 'drafts'])
  assert.equal(r.code, 0, r.err)
  assert.deepEqual(r.host.posts(), [{ entry: 'ce_drafts' }])
  assert.equal(r.host.reads(), 3, 'one read before the post, two after: the failed install of before ended nothing')
  assert.ok(Date.now() - started >= CATALOG_ASK_MS, 'the second ask waited its turn')
  assert.equal(r.out, 'drafts is live · version 1 · in your sidebar on the portal\n')
  assert.match(r.err, /installing drafts · version 1 · onto the computer of your own 1:1/)
})

test('install by name, case ignored, when one entry has that name; an install that fails says the page\'s sentence of its kind, an older host\'s why as before, and exits 1', async () => {
  const byName = await against({ reads: [INSTALLS, [...INSTALLS, install('ce_journal', 'journal', 'live', '2026-12-01T12:00:00.000Z')]] }, ['install', 'day BOOK'])
  assert.equal(byName.code, 0, byName.err)
  assert.deepEqual(byName.host.posts(), [{ entry: 'ce_journal' }])
  assert.equal(byName.out, 'journal is live · version 1 · in your sidebar on the portal\n')

  const asked = install('ce_kanban', 'kanban', 'asked', '2026-12-01T12:00:00.000Z')
  const failed = { ...asked, state: 'failed', why: 'the build stopped', at: '2026-12-01T12:00:09.000Z' }
  const r = await against({ reads: [INSTALLS, [...INSTALLS, asked], [...INSTALLS, failed]] }, ['install', 'kanban'])
  assert.equal(r.code, 1, r.err)
  assert.deepEqual(r.host.posts(), [{ entry: 'ce_kanban' }])
  assert.match(r.err, /atelier install: the install of kanban failed: the build stopped/, 'an older host\'s why')
  assert.equal(r.out, '')

  const kind = { ...asked, state: 'failed', failure: 'start', at: '2026-12-01T12:00:09.000Z' }
  const plain = await against({ reads: [INSTALLS, [...INSTALLS, asked], [...INSTALLS, kind]] }, ['install', 'kanban'])
  assert.equal(plain.code, 1, plain.err)
  assert.equal(plain.err.trim().split('\n').at(-1), 'atelier install: The install did not finish: the app did not start on your computer. Nothing was installed; you can try again.')
  assert.equal(plain.out, '')
})

test('install refuses an app the catalog does not hold, and a name two apps have, naming the labels it could be, with exit 1 and nothing posted', async () => {
  const unknown = await against({}, ['install', 'ledger'])
  assert.equal(unknown.code, 1, unknown.err)
  assert.match(unknown.err, /no app "ledger" in the catalog · it could be: reading-list, notes, drafts, kanban, whiteboard, journal/)
  assert.deepEqual(unknown.host.posts(), [])

  const two = await against({}, ['install', 'board'])
  assert.equal(two.code, 1, two.err)
  assert.match(two.err, /"board" names more than one app of the catalog: kanban, whiteboard · name one by its label/)
  assert.deepEqual(two.host.posts(), [])

  const none = await against({ entries: [], reads: [[]] }, ['install', 'ledger'])
  assert.equal(none.code, 1, none.err)
  assert.match(none.err, /no app "ledger" in the catalog: it is empty/)
})

test('install of an app live on your computer already says so and posts nothing; one installing already is followed, not posted again', async () => {
  const there = await against({}, ['install', 'reading-list'])
  assert.equal(there.code, 0, there.err)
  assert.equal(there.out, 'reading-list is installed already (version 2) · version 3 available\n')
  assert.deepEqual(there.host.posts(), [])
  assert.equal(there.host.reads(), 1)

  const settled = INSTALLS.map((i) => (i.entry === 'ce_notes' ? { ...i, state: 'live', at: '2026-12-01T12:00:00.000Z' } : i))
  const notes = await against({ reads: [INSTALLS, settled] }, ['install', 'notes'])
  assert.equal(notes.code, 0, notes.err)
  assert.deepEqual(notes.host.posts(), [])
  assert.equal(notes.host.reads(), 2)
  assert.match(notes.err, /notes is installing already/)
  assert.equal(notes.out, 'notes is live · version 1 · in your sidebar on the portal\n')
})

test('the host\'s refusal of an install is its sentence, with the exit of its status: 403 is 4, 404 is 1', async () => {
  const own = await against({ refuse: { status: 403, body: { refused: NO_OWN } } }, ['install', 'kanban'])
  assert.equal(own.code, 4, own.err)
  assert.match(own.err, new RegExp(`atelier install: ${NO_OWN}`))
  const gone = await against({ refuse: { status: 404, body: { refused: NOT_IN } } }, ['install', 'kanban'])
  assert.equal(gone.code, 1, gone.err)
  assert.match(gone.err, new RegExp(`atelier install: ${NOT_IN}`))
  assert.doesNotMatch(gone.err, /no catalog/)
})

test('a host with no catalog is said in one line, exit 1, whatever its 404 says; not signed in is exit 3 with nothing asked; inside a sandbox both are a machine\'s', async () => {
  for (const args of [['catalog'], ['install', 'notes']]) {
    const r = await against({ status: 404 }, args)
    assert.equal(r.code, 1, r.err)
    assert.match(r.err, /this host has no catalog/)
    assert.doesNotMatch(r.err, /no such route/)
    assert.deepEqual(r.host.posts(), [])
  }
  const host = await catalogHost(), bare = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-catalog-bare-'))
  try {
    for (const args of [['catalog'], ['install', 'notes']]) {
      const r = await cli(bare, [...args, '--host', host.url])
      assert.equal(r.code, 3, r.err)
      assert.match(r.err, /not signed in at .* · atelier login --host/)
      const sb = await cli(bare, [...args, '--host', host.url], { env: { ATELIER_SOCKET: `${bare}/nowhere.sock`, ATELIER_SANDBOX: 'sandbox:3d9f04' } })
      assert.equal(sb.code, 1, sb.err)
      assert.match(sb.err, /inside a sandbox there is no session: the catalog is a machine's/)
    }
    assert.deepEqual(host.calls, [])
  } finally { await host.close(); fs.rmSync(bare, { recursive: true, force: true }) }
})

test('the follow lets go at its ceiling while the install still runs, having asked again at each turn', async () => {
  const asked = install('ce_kanban', 'kanban', 'asked', '2026-12-01T12:00:00.000Z')
  const host = await catalogHost({ reads: [[...INSTALLS, asked]] })
  try {
    const started = Date.now()
    const ended = await followInstall({ host: host.url, session: SECRET, entry: ENTRIES[3], held: null, fail: (msg) => { throw new Error(msg) }, everyMs: 20, untilMs: 200 })
    assert.equal(ended, null, 'nothing settled: the install still runs')
    assert.ok(Date.now() - started >= 200 && Date.now() - started < 2000, `${Date.now() - started} ms`)
    assert.ok(host.reads() >= 5, `${host.reads()} reads`)
  } finally { await host.close() }
})

test('atelier catalog shows under the apps your offers that wait or were declined, each app by the label the offer itself carries, nothing else asked of the host', async () => {
  const named = (label, appName) => ({ label, appName })
  const offers = [offer('module:a1', 'waiting', named('reading-list', 'Reading List')), offer('module:b2', 'declined', { why: 'not ready yet', ...named('notes', 'Notes') }),
    offer('module:c3', 'accepted', { entry: 'ce_journal', version: 1, ...named('journal', 'Day Book') }), offer('module:zz9', 'waiting', named('field-guide', 'Field Guide'))]
  const r = await against({ offers }, ['catalog'])
  assert.equal(r.code, 0, r.err)
  assert.ok(r.out.endsWith([
    '  journal        Day Book · by Alex', `${' '.repeat(17)}A line a day.`, `${' '.repeat(17)}version 1 · 2026-11-16`, `${' '.repeat(17)}not installed`, '',
    '  your offers',
    '  reading-list   waits for an operator · c0ffee7 · 2026-12-01',
    '  notes          declined: not ready yet',
    '  field-guide    waits for an operator · c0ffee7 · 2026-12-01',
    '', ''].join('\n')), r.out)
  assert.deepEqual(r.host.calls.map((c) => c.path), ['/api/catalog'], 'the offers name their apps: /api/computers is never asked')

  // an older host sends neither field: each app by its id, as before, with no second request and no crash; an empty
  // catalog still shows the offers
  const older = await against({ entries: [], reads: [[]], offers: [offer('module:a1', 'waiting'), offer('module:b2', 'declined', { why: 'not ready yet' })] }, ['catalog'])
  assert.equal(older.code, 0, older.err)
  assert.equal(older.out, '\n  the catalog is empty\n\n  your offers\n  module:a1   waits for an operator · c0ffee7 · 2026-12-01\n  module:b2   declined: not ready yet\n\n')
  assert.deepEqual(older.host.calls.map((c) => c.path), ['/api/catalog'], 'nothing more asked of an older host')

  // only accepted ones: nothing more is asked or shown
  const none = await against({ offers: [offers[2]] }, ['catalog'])
  assert.doesNotMatch(none.out, /your offers/)
  assert.deepEqual(none.host.calls.map((c) => c.path), ['/api/catalog'])
})

/* A module folder of the app reading-list with one commit and the remote atelier at `host` (computer alex). */
function moduleFolder(home, host) {
  const dir = path.join(home, 'reading-list'), g = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' }).stdout.trim()
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'module.json'), '{ "name": "Reading List" }\n')
  g('init', '-q', '-b', 'main'); g('add', '.'); g('commit', '-q', '-m', 'first')
  g('remote', 'add', 'atelier', `${host}/git/alex/reading-list.git`)
  return { dir, head: g('rev-parse', 'HEAD') }
}

/* atelier catalog add `args` in the module folder of a fresh host scripted by `script` (`inside: false`: from the home). */
async function offering(script, args, { inside = true, env } = {}) {
  const host = await catalogHost(script), home = homeAt(host.url), { dir, head } = moduleFolder(home, host.url)
  try { return { ...(await cli(home, ['catalog', 'add', ...args], { cwd: inside ? dir : home, env })), host, head } }
  finally { await host.close(); fs.rmSync(home, { recursive: true, force: true }) }
}

test('catalog add offers the app the folder\'s remote names by its two words, with what it is for and what is new and no commit when none is named, and says it waits for an operator', async () => {
  const r = await offering({}, ['--description', 'A list.', '--note', 'Sorted.'])
  assert.equal(r.code, 0, r.err)
  assert.deepEqual(r.host.calls.map((c) => [c.method, c.path, c.body]), [['POST', '/api/catalog/offer', { computer: 'alex', app: 'reading-list', description: 'A list.', note: 'Sorted.' }]])
  assert.equal(r.out, 'reading-list is offered at c0ffee7 and waits for an operator · atelier catalog shows where it stands\n')
})

test('catalog add with a commit named sends its full hash, and an offer in at once says its version and its commit', async () => {
  const inAtOnce = (body) => ({ status: 200, body: { offer: offer('module:a1', 'accepted', { commit: body.commit, entry: 'ce_reading', version: 4 }), entry: ENTRIES[0], version: version(4, '2026-12-01') } })
  const r = await offering({ offered: inAtOnce }, ['HEAD'])
  assert.equal(r.code, 0, r.err)
  assert.deepEqual(r.host.posts(), [{ computer: 'alex', app: 'reading-list', commit: r.head }])
  assert.equal(r.out, `reading-list is in the catalog at version 4 · ${r.head.slice(0, 7)}\n`)

  const wrong = await offering({}, ['nope'])
  assert.equal(wrong.code, 2, wrong.err)
  assert.match(wrong.err, /"nope" isn't a commit of this repository/)
  assert.deepEqual(wrong.host.calls, [], 'nothing offered')
})

test('catalog add says the host\'s refusal with the exit of its status: what the app is for is owed, the app is not the person\'s (4), a body written wrongly (2)', async () => {
  for (const [status, error, code] of [[403, DESCRIBE, 4], [403, 'the grant is missing: maintain on reading-list', 4], [403, 'only the person who looks after an app offers it to the catalog', 4], [400, 'an offer names the app it offers', 2], [503, 'the forge did not answer', 1]]) {
    const r = await offering({ offered: { status, body: { error } } }, [])
    assert.equal(r.code, code, `${error}: ${r.err}`)
    assert.ok(r.err.includes(`atelier catalog: ${error}`), r.err)
    assert.equal(r.out, '')
  }
})

test('catalog add outside a module folder or with a remote not set is written wrongly (2) and asks nothing; a host with no catalog is said (1); not signed in 3; inside a sandbox a machine\'s (1)', async () => {
  const outside = await offering({}, [], { inside: false })
  assert.equal(outside.code, 2, outside.err)
  assert.match(outside.err, /not in a module folder/)
  assert.deepEqual(outside.host.calls, [])
  const unset = await offering({}, ['-r', 'staging'])
  assert.equal(unset.code, 2, unset.err)
  assert.match(unset.err, /remote "staging" not set/)
  assert.deepEqual(unset.host.calls, [])

  const none = await offering({ status: 404 }, ['--description', 'A list.'])
  assert.equal(none.code, 1, none.err)
  assert.match(none.err, /this host has no catalog/)
  assert.doesNotMatch(none.err, /no such route/)

  const host = await catalogHost(), bare = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-catalog-bare-')), { dir } = moduleFolder(bare, host.url)
  try {
    const out = await cli(bare, ['catalog', 'add'], { cwd: dir })
    assert.equal(out.code, 3, out.err)
    const sb = await cli(bare, ['catalog', 'add'], { cwd: dir, env: { ATELIER_SOCKET: `${bare}/nowhere.sock`, ATELIER_SANDBOX: 'sandbox:3d9f04' } })
    assert.equal(sb.code, 1, sb.err)
    assert.match(sb.err, /inside a sandbox there is no session/)
    assert.deepEqual(host.calls, [])
  } finally { await host.close(); fs.rmSync(bare, { recursive: true, force: true }) }
})
