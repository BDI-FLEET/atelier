// backend-procs.js on its own: what server.js hands createBackendProcs, and what the processes it starts answer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createBackendProcs } from '../backend-procs.js'
import { isPipe } from '../connect-endpoint.js'
import { SHELL_HEADER } from '../router.js'

const HOST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mod = (id) => ({ id, workspace: 'global', qualifiedId: `global/${id}`, dir: HOST_DIR })

// fork() passes this process's flags to its child: the test runner's are not the shell's, so the child runs without them.
process.execArgv.length = 0

test("every backend but the configured auth module's runs in a process the shell starts, forwards to with what it decided, and stops at shutdown", async (t) => {
  const told = []
  const procs = createBackendProcs({
    hostDir: HOST_DIR, auth: 'gate', label: null, port: 0, host: '127.0.0.1', baseUrl: 'http://localhost',
    bundle: async () => `export default { mountRoutes(r, ctx) { r.get('/who', (q, s) => s.json({ pid: process.pid, caller: ctx.caller })) } }`,
    broadcast: () => {}, setError: (...a) => told.push(['error', ...a]), clearError: (qid) => told.push(['clear', qid]), enrichError: (e) => String(e),
  })
  t.after(() => procs.stopAll())
  assert.equal(procs.runsApart(mod('gate')), false)
  assert.equal(procs.runsApart(mod('notes')), true)
  assert.equal(await procs.start(mod('notes')), true)
  assert.deepEqual([...procs.ids()], ['global/notes'])
  assert.deepEqual(told, [['clear', 'global/notes']])

  const shell = http.createServer((req, res) => procs.proxy(req, res, 'global/notes', { user: { id: 'alex' }, caller: { person: 'alex', name: null } }))
  await new Promise((r) => shell.listen(0, '127.0.0.1', r))
  t.after(() => shell.close())
  const answer = await (await fetch(`http://127.0.0.1:${shell.address().port}/api/global/notes/who`)).json()
  assert.notEqual(answer.pid, process.pid)
  assert.deepEqual(answer.caller, { person: 'alex', name: null })

  assert.equal(procs.stopAll(), 1)
  await procs.stop('global/notes')
  assert.deepEqual([...procs.ids()], [])
})

test("on Windows a backend stands at a named pipe that serves the shell alone: one that proved nothing is not heard, whatever it says of who is asking", async (t) => {
  // elsewhere a pipe's name is a socket's file in the folder the two run in: one made here
  const was = process.cwd(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-pipes-')), told = []
  process.chdir(dir)
  t.after(() => { process.chdir(was); fs.rmSync(dir, { recursive: true, force: true }) })
  const started = []
  const procs = createBackendProcs({
    hostDir: HOST_DIR, auth: null, label: null, port: 0, host: '127.0.0.1', baseUrl: 'http://localhost', system: 'win32',
    fork: (...a) => { const child = fork(...a), send = child.send.bind(child); child.send = (m, ...more) => { if (m.type === 'load') started.push({ child, ...m.info }); return send(m, ...more) }; return child },
    bundle: async () => `let asked = 0
      export default { mountRoutes(r, ctx) {
        r.post('/who', async (q, s) => s.json({ asked: ++asked, user: q.user, caller: ctx.caller, body: await q.json() }))
        return () => ctx.broadcast({ torn: true })
      } }`,
    broadcast: (...a) => told.push(a), setError: (...a) => told.push(['error', ...a]), clearError: () => {}, enrichError: (e) => String(e),
  })
  t.after(() => procs.stopAll())
  assert.equal(await procs.start(mod('notes')), true, JSON.stringify(told))
  const { socketPath: at, secret, child } = started[0]
  assert.ok(isPipe(at) && !at.includes(secret))
  const shell = http.createServer((req, res) => procs.proxy(req, res, 'global/notes', { user: { id: 'alex' }, caller: { person: 'alex', name: null } }))
  await new Promise((r) => shell.listen(0, '127.0.0.1', r))
  t.after(() => shell.close())
  const ask = async () => { const r = await fetch(`http://127.0.0.1:${shell.address().port}/api/global/notes/who`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":1}' }); return [r.status, await r.json()] }

  const heard = await new Promise((done) => {
    const c = net.connect(at), all = []
    c.on('error', () => {})
    c.on('data', (d) => all.push(d))
    c.on('close', () => done(Buffer.concat(all).toString('latin1')))
    c.write(`POST /api/global/notes/who HTTP/1.1\r\nhost: x\r\ncontent-type: application/json\r\ncontent-length: 2\r\n${SHELL_HEADER}: ${Buffer.from('{"user":{"id":"root"}}').toString('base64')}\r\n\r\n{}`)
  })
  assert.doesNotMatch(heard, /HTTP/, 'no answer to one that proved nothing')
  for (const asked of [1, 2]) assert.deepEqual(await ask(), [200, { asked, user: { id: 'alex' }, caller: { person: 'alex', name: null }, body: { a: 1 } }], 'and the shell is answered, the first to have asked')

  const gone = new Promise((r) => child.once('exit', (code) => r(code)))
  assert.equal(procs.stopAll(), 1)
  assert.equal(await gone, 0, 'it ended by itself')
  assert.deepEqual(told, [['global/notes', { torn: true }]], 'after its teardown')
})

test('the shell takes no answer from a pipe whose name another took, and tells it nothing of who is asking', async (t) => {
  const was = process.cwd(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-pipes-')), got = []
  process.chdir(dir)
  t.after(() => { process.chdir(was); fs.rmSync(dir, { recursive: true, force: true }) })
  const other = net.createServer((c) => { c.on('error', () => {}); c.on('data', (d) => { got.push(d); c.end(Buffer.alloc(64)) }) })
  t.after(() => other.close())
  const procs = createBackendProcs({
    hostDir: HOST_DIR, auth: null, label: null, port: 0, host: '127.0.0.1', baseUrl: 'http://localhost', system: 'win32', bundle: async () => '', broadcast: () => {}, setError: () => {}, clearError: () => {}, enrichError: String,
    // a backend whose name another program took before it listened there
    fork: () => {
      const child = Object.assign(new EventEmitter(), { pid: 1, kill: () => true })
      child.send = (m) => {
        if (m.type === 'load') other.listen(m.info.socketPath, () => child.emit('message', { type: 'loaded' }))
        if (m.type === 'mount') setImmediate(() => child.emit('message', { type: 'ready' }))
        if (m.type === 'stop') setImmediate(() => child.emit('exit', 0, null))
      }
      return child
    },
  })
  assert.equal(await procs.start(mod('notes')), true)
  const shell = http.createServer((req, res) => procs.proxy(req, res, 'global/notes', { user: { id: 'alex' }, caller: null }))
  await new Promise((r) => shell.listen(0, '127.0.0.1', r))
  t.after(() => shell.close())
  assert.equal((await fetch(`http://127.0.0.1:${shell.address().port}/api/global/notes/who`)).status, 502)
  assert.doesNotMatch(Buffer.concat(got).toString('latin1'), /HTTP|x-atelier/i)
  procs.stopAll()
})
