// atelier computers (computers.js): the computers you hold a grant on and, where the host names them, the apps on each,
// by the label clone and remote take, the name people see, and whether you look after it; and which of them take atelier ssh. Through the real CLI against
// an in-process stand-in of the host's GET /api/computers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'cli.js')
const SECRET = 'sess_test_5b7d9f1a3c5e7a9c1e3b5d7f9a1c3e5b'

async function fakeHost(computers, companies = null) {
  const server = http.createServer((req, res) => {
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { error: 'not signed in' })
    if (req.method === 'GET' && req.url === '/api/computers') return send(200, { computers })
    if (req.method === 'GET' && req.url === '/api/companies' && companies) return send(200, { companies })
    send(404, { error: 'no such route' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

function computers(host, ...args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-computers-'))
  fs.mkdirSync(path.join(home, '.config', 'atelier'), { recursive: true, mode: 0o700 })
  fs.writeFileSync(path.join(home, '.config', 'atelier', 'credentials'),
    JSON.stringify({ [host]: { session: SECRET, expires: '2099-12-31T00:00:00Z', person: { id: 'p_alex', name: 'Alex' } } }), { mode: 0o600 })
  return new Promise((resolve) => {
    const env = { ...process.env, HOME: home }
    delete env.ATELIER_HOST; delete env.ATELIER_SOCKET; delete env.ATELIER_SANDBOX; delete env.XDG_CONFIG_HOME
    const p = spawn(process.execPath, [CLI, 'computers', ...args], { cwd: home, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => { stdout += d })
    p.stderr.on('data', (d) => { stderr += d })
    p.on('close', (code) => resolve({ code, stdout, stderr }))
  })
}

test('computers names the apps on each computer under it: the label clone and remote take, the name people see, and you look after it where you do; a count stays a count', async () => {
  const host = await fakeHost([
    { id: '5d1a', label: 'alex-sam', kind: 'chat', line: 'your chat with Sam', modules: [
      { module: 'module:aa01', name: 'Reading List', label: 'reading-list', maintain: true },
      { module: 'module:aa02', name: 'Tally', label: 'tally', maintain: false },
    ] },
    { id: '9b3e', label: 'alex', kind: 'own', line: 'your own', modules: [{ module: 'module:bb01', name: 'Notes', label: 'notes', maintain: true }] },
    { id: '2c7f', label: 'example-co', kind: 'room', line: 'shared with your team', modules: [] },
    { id: '7e4d', label: 'old-box', kind: 'project', line: 'a project', modules: 3 },
  ])
  try {
    const r = await computers(host.url)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.stdout, [
      '',
      '  alex-sam     your chat with Sam · 2 modules',
      '               reading-list   Reading List · you look after it',
      '               tally          Tally',
      '  alex         your own · 1 module · atelier ssh',
      '               notes          Notes · you look after it',
      '  example-co   shared with your team',
      '  old-box      a project · 3 modules',
      '',
      '',
    ].join('\n'))
  } finally { await host.close() }
})

test('computers marks her own as taking atelier ssh and, by its label, a room she is in whose company she is at; never one she sees only as an admin, one of a company she is not at, a chat of two or a project', async () => {
  const her = [{ id: 'p_alex', name: 'Alex' }], room = (label, more) => ({ id: label, label, kind: 'room', line: 'a room you are in', modules: [], company: 'company:ours', members: her, ...more })
  const computers_ = [{ id: 'a', label: 'alex', kind: 'own', line: 'your own', modules: [], company: 'company:hers', members: her }, room('holidays'), room('kitchen', { company: 'company:theirs' }),
    room('board', { line: 'a computer of your company', members: [{ id: 'p_sam', name: 'Sam' }] }), room('nowhere', { company: null }), { ...room('alex-sam'), kind: 'chat' }, { ...room('halden'), kind: 'project' }]
  const marked = async (companies) => {
    const host = await fakeHost(computers_, companies)
    try {
      const r = await computers(host.url)
      assert.equal(r.code, 0, r.stderr)
      return r.stdout.split('\n').filter((l) => l.includes('atelier ssh')).map((l) => [l.trim().split(' ')[0], l.slice(l.indexOf('atelier ssh'))])
    } finally { await host.close() }
  }
  assert.deepEqual(await marked([{ id: 'company:ours', name: 'Ours', kind: 'company', role: 'member' }, { id: 'company:hers', name: 'Hers', kind: 'private', role: 'admin' }]), [['alex', 'atelier ssh'], ['holidays', 'atelier ssh holidays']])
  assert.deepEqual(await marked(null), [['alex', 'atelier ssh']], 'a host that does not say her companies: no room is marked')
})

/* Her own among others, beside another chat she is alone in, which the host marks of the same kind but not as her 1:1. */
const HERS = { id: '9b3e', label: 'alex', kind: 'own', line: 'your own', direct: 'p_alex', modules: [{ module: 'module:bb01', name: 'Notes', label: 'notes', maintain: true }] }
const ALONE = { id: '1c2d', label: 'old-group', kind: 'own', line: 'your own', direct: null, modules: [] }
const SAM = { id: '5d1a', label: 'alex-sam', kind: 'chat', line: 'your chat with Sam', modules: 2 }
const HOLIDAYS = { id: '2c7f', label: 'holidays', kind: 'room', line: 'a room you are in', modules: [], company: 'company:ours', members: [{ id: 'p_alex', name: 'Alex' }, { id: 'p_sam', name: 'Sam' }] }

test('computers --own prints the name of her own computer and nothing else, the same with one, with several and beside another chat she is alone in; with none of her own it prints nothing and says so, exit 1', async () => {
  for (const [listed, want] of [[[HERS], [0, 'alex\n', '']], [[SAM, HERS, HOLIDAYS], [0, 'alex\n', '']], [[ALONE, SAM, HERS], [0, 'alex\n', '']], [[SAM, HOLIDAYS], [1, '', null]], [[], [1, '', null]]]) {
    const host = await fakeHost(listed)
    try {
      const r = await computers(host.url, '--own')
      assert.deepEqual([r.code, r.stdout, r.stderr], [want[0], want[1], want[2] ?? `\natelier computers: no computer of your own at ${host.url}\n\n`])
    } finally { await host.close() }
  }
})

test('computers --json prints one JSON document: the host, and each computer by its name with whether it is her own, whether it takes atelier ssh, and its apps, no member of a room named; with --own hers alone; none is an empty list', async () => {
  const mine = { name: 'alex', id: '9b3e', own: true, kind: 'own', line: 'your own', ssh: true, modules: 1, apps: [{ label: 'notes', name: 'Notes', maintain: true }] }
  const host = await fakeHost([ALONE, SAM, HERS, HOLIDAYS], [{ id: 'company:ours' }])
  try {
    const all = await computers(host.url, '--json')
    assert.equal(all.code, 0, all.stderr)
    assert.deepEqual(JSON.parse(all.stdout), { host: host.url, computers: [
      { name: 'old-group', id: '1c2d', own: false, kind: 'own', line: 'your own', ssh: false, modules: 0, apps: [] },
      { name: 'alex-sam', id: '5d1a', own: false, kind: 'chat', line: 'your chat with Sam', ssh: false, modules: 2, apps: [] },
      mine,
      { name: 'holidays', id: '2c7f', own: false, kind: 'room', line: 'a room you are in', ssh: true, modules: 0, apps: [] },
    ] })
    const own = await computers(host.url, '--json', '--own')
    assert.deepEqual([own.code, JSON.parse(own.stdout)], [0, { host: host.url, computers: [mine] }])
  } finally { await host.close() }
  const empty = await fakeHost([])
  try { assert.deepEqual(JSON.parse((await computers(empty.url, '--json')).stdout), { host: empty.url, computers: [] }) } finally { await empty.close() }
})
