// The computer a verb acts on (own-computer.js): the one named, else the person's own, the computer of their own 1:1, the
// same with one computer and with twenty, and never a question. Each verb through the real CLI against a stand-in of the
// host that keeps what each one asks for and refuses it there, so a run ends once its computer is known.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { homeAt, cli } from './adopt-host.js'
import { SECRET } from './files-host.js'
import { codeLines, ROOT } from './ours.js'

const ME = 'person:7f3a2c', REFUSED = 'asked, and refused here'
const NOTES = { module: 'module:aa01', name: 'Notes', label: 'notes', maintain: true }
const computer = (id, label, kind, more = {}) => ({ id, label, kind, line: kind, computer: `computer:${id}`, chat: `chat:${id}`, direct: null, modules: [], ...more })
const OWN = computer('m1', 'alex', 'own', { direct: ME, modules: [NOTES] })
const room = (i, more) => computer(`r${i}`, `room-${i}`, 'room', { modules: [NOTES], ...more })
/* One computer; the same among twenty, neither first nor last; and beside another chat the person is alone in. */
const ONE = [OWN], TWENTY = [...Array.from({ length: 19 }, (_, i) => room(i))]
TWENTY.splice(7, 0, OWN)
const ALONE_TWICE = [computer('a0', 'old-group', 'own'), OWN, room(1)]

/* The host at `url`, listing `computers`: `asked` keeps the computer each attach, op and token named. */
async function hostOf(computers) {
  const asked = []
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}, send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.headers.authorization !== `Session ${SECRET}`) return send(401, { refused: 'sign in again' })
    if (req.url === '/api/computers') return send(200, { computers })
    if (req.url === '/api/companies') return send(200, { companies: [] })
    asked.push(body.target ?? [body.computer, body.workspace].filter(Boolean).join('/'))
    send(403, { error: REFUSED })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, asked, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}

/* `run(host, home)` against a host listing `computers`, both gone after it. */
async function at(computers, run) {
  const host = await hostOf(computers), home = homeAt(host.url)
  fs.mkdirSync(path.join(home, 'research'))
  try { return await run(host, home) } finally { await host.close(); fs.rmSync(home, { recursive: true, force: true }) }
}

/* Each verb that acts on a computer, with none named and with `own`, and the computer it asks the host for. */
const VERBS = [
  [['attach'], 'm1/main'], [['attach', '/pair'], 'm1/pair'], [['attach', 'own'], 'm1/main'], [['attach', 'own/pair'], 'm1/pair'],
  [['agent', 'attach'], 'm1/main'], [['agent', 'attach', '--watch'], 'm1/main'], [['agent', 'attach', 'own/pair'], 'm1/pair'],
  [['agent'], 'alex'], [['agent', '/pair'], 'alex/pair'], [['agent', 'own'], 'alex'],
  [['agent', 'new', 'reviewer'], 'alex'], [['agent', 'primary', 'reviewer'], 'alex'], [['agent', 'primary', 'reviewer', 'own/pair'], 'alex/pair'],
  [['clone', 'notes'], 'alex'], [['clone', 'notes', '--computer', 'own'], 'alex'],
  [['files', 'push', 'research', ':/research'], 'alex'], [['files', 'push', 'research', 'own:/research'], 'alex'],
  [['files', 'pull', 'own:/research', 'down'], 'alex'], [['files', 'sync', 'research', 'own:/research', '--up'], 'alex'],
  [['artifacts', 'adopt', 'own:/archive'], 'alex'], [['apps', 'adopt', ':/archive'], 'alex'], [['memory', 'adopt', 'own:/archive'], 'alex'],
]

test('every verb that acts on a computer takes the person\'s own where none is named or the word is own, the same with one computer, with twenty and beside another chat they are alone in, asking nothing', async () => {
  for (const [args, computer] of VERBS) {
    const runs = []
    for (const computers of [ONE, TWENTY, ALONE_TWICE]) runs.push(await at(computers, async (host, home) => {
      const r = await cli(home, [...args, '--host', host.url])
      return { code: r.code, out: r.out, err: r.err, asked: host.asked }
    }))
    const [one, ...more] = runs
    assert.deepEqual([one.code, one.out, one.asked], [4, '', [computer]], `${args.join(' ')}: ${one.err}`)
    assert.match(one.err, new RegExp(`atelier [a-z ]+: ${REFUSED}\n`), args.join(' '))
    for (const r of more) assert.deepEqual(r, one, args.join(' '))
  }
})

test('with no computer of their own a verb given none asks the host for nothing and says in one sentence how to name one: exit 2, the same with one other computer and with several', async () => {
  for (const computers of [[], [room(1)], [room(1), room(2)]]) {
    for (const [args, how] of [[['attach'], 'atelier attach <computer>'], [['agent', 'attach', '/pair'], 'atelier agent attach <computer>/pair'], [['agent'], 'atelier agent <computer>'],
      [['agent', 'new', 'reviewer'], 'atelier agent new reviewer <computer>'], [['files', 'push', 'research', 'own:/research'], '<computer>:/<path>']]) {
      await at(computers, async (host, home) => {
        const r = await cli(home, [...args, '--host', host.url])
        assert.deepEqual([r.code, r.out, host.asked], [2, '', []], args.join(' '))
        assert.equal(r.err, `\natelier ${args[0] === 'agent' && args[1] === 'attach' ? 'agent attach' : args[0]}: no computer of your own at ${host.url}: name one, ${how} · atelier computers lists them\n\n`)
      })
    }
  }
})

test('clone takes an app on the person\'s own computer alone unless --computer names another: one that runs elsewhere is said to need the flag, on one other computer and on several, and nothing is asked', async () => {
  const bare = { ...OWN, modules: [] }
  for (const computers of [[bare, room(1)], [bare, room(1), room(2)], [room(1)]]) {
    await at(computers, async (host, home) => {
      const r = await cli(home, ['clone', 'notes', '--host', host.url])
      assert.deepEqual([r.code, r.out, host.asked], [2, '', []])
      assert.equal(r.err, '\natelier clone: notes is not on your own computer: name the one it runs on, atelier clone notes --computer <computer> · atelier computers lists them\n\n')
      const named = await cli(home, ['clone', 'notes', '--computer', 'room-1', '--host', host.url])
      assert.deepEqual([named.code, host.asked], [4, ['room-1']], named.err)
    })
  }
})

test('remote always needs its computer named, one or many, own among the words it takes: the remote then points at the person\'s own computer by its name', async () => {
  for (const computers of [ONE, TWENTY]) {
    await at(computers, async (host, home) => {
      const mod = path.join(home, 'notes')
      fs.mkdirSync(mod)
      fs.writeFileSync(path.join(mod, 'module.json'), '{ "name": "notes" }')
      execFileSync('git', ['init', '-q'], { cwd: mod })
      const none = await cli(home, ['remote', '--host', host.url], { cwd: mod })
      assert.equal(none.code, 2, none.err)
      assert.match(none.err, /^\natelier remote: which computer\? name one, or own for your own · atelier computers lists them\n/)
      const own = await cli(home, ['remote', 'own', '--host', host.url], { cwd: mod })
      assert.deepEqual([own.code, own.out], [0, 'remote → alex · workspaces: main\n'], own.err)
      assert.equal(execFileSync('git', ['remote', 'get-url', 'atelier'], { cwd: mod, encoding: 'utf8' }).trim(), `${host.url}/git/alex/notes.git`)
    })
  }
})

test('no verb asks a person anything but where they wrote the word that asks for it: login with a number, its code', () => {
  const asking = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js')).flatMap((f) => codeLines(f).filter(({ line }) => /\.question\(/.test(line)).map(() => f))
  assert.deepEqual(asking.filter((f) => !f.startsWith('connect')), ['login.js'])
})
