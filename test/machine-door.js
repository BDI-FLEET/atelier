// The made-up machines' door of the sealed line's tests, speaking the wire of the core's contract/machine-line.ts: the
// bell (POST <door>/line, JSON lines down: { computer: 'apart' }, { computer: 'joined', joining, vouch }, { alive },
// { closed }), the machine's report (POST <door>/report), and the pipe of one joining (GET <door>/pipe upgraded to a web
// socket, binary messages), joined to a made-up computer end the test plays. Its web socket is written here, by hand,
// so the relay under test meets a server that is not its own client's twin. Also a fake `ssh` for a PATH of the test's
// own: it reads the config it is given with -F, runs its ProxyCommand as ssh would, takes the host key the computer end
// shows first and refuses it unless the known-hosts file holds exactly that key for the host's alias, then copies its
// own input and output through. A vouch is made here with the test's own kernel key, never a key of the core's.
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Duplex } from 'node:stream'
import { stampBytes } from '../machine.js'
import { afterTest } from './at-end.js'
import { within } from './connect-host.js'

export const LINE_SESSION = 'line-test-5e1b9c2a7d4f6e8a0c3b5d7f9a1e2c4b'
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')

/* A vouch for `hostKey` as the kernel signs one, with `privateKey`: the ticket { id, kind, body, stamp }, `words` in place of the host's words when given. */
export function vouchOf({ privateKey, person, computer, hostKey, at = new Date().toISOString(), lifeMs = 3_600_000, words, kind = 'vouch', id = `vo-${crypto.randomBytes(16).toString('hex')}`, stamp = {} }) {
  const body = words ?? `machine-line-host ${hostKey.split(' ').slice(0, 2).join(' ')}`
  const fields = { who: computer, from: computer, in: 'chat:5c2b8d', as: 'persona:1b4f6e', word: computer, target: person, at,
    expires: new Date(Date.parse(at) + lifeMs).toISOString(), kind, id, parent: null, body: sha(body), ...stamp }
  return { id, kind, body, stamp: { ...fields, sig: crypto.sign(null, stampBytes(fields), privateKey).toString('base64') } }
}

/* One web-socket frame from a server: unmasked, final, binary (2), text (1) or close (8). */
export function frameOf(payload, op = 2) {
  const n = payload.length
  const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b })()])
  return Buffer.concat([head, payload])
}

/* The frames a client sent, read from `buf` as they come: → { frames: [{ op, payload }], rest }. */
export function framesIn(buf) {
  const frames = []
  for (;;) {
    if (buf.length < 2) break
    let n = buf[1] & 127, at = 2
    if (n === 126) { if (buf.length < 4) break; n = buf.readUInt16BE(2); at = 4 }
    else if (n === 127) { if (buf.length < 10) break; n = Number(buf.readBigUInt64BE(2)); at = 10 }
    const masked = (buf[1] & 128) !== 0, mask = masked ? buf.subarray(at, at + 4) : null
    if (masked) at += 4
    if (buf.length < at + n) break
    const payload = Buffer.from(buf.subarray(at, at + n))
    if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4]
    frames.push({ op: buf[0] & 15, masked, payload })
    buf = buf.subarray(at + n)
  }
  return { frames, rest: buf }
}

/**
 * The door at `door` on a server of its own. `bells` lists each bell's { headers, body }; `reports` each report;
 * `pipes` each pipe's { headers, messages }, the sizes of the client's messages and whether each was masked.
 * `joined(vouch)` says `joined` on the open bell with a joining of its own and resolves with the computer end once the
 * machine dials the pipe: `end.hostKey(line)` shows the host key ssh is to check, `end.send(obj)` writes a frame down
 * as a JSON line, `end.next()` resolves with the next line the machine wrote up, `end.text()` sends a text message.
 * `joined(vouch, joining, { raw: true })` resolves with the pipe's bytes as they are in place of it, a stream both ways.
 * `status` answers the bell with a status of the test's own; `key`, the kernel's key the portal answers the line
 * sign-in with (GET /api/machine/key), `names` naming the door's path beside it; `files`, the bytes a GET of each path
 * answers, as the host hands out a package; `wake`, called as the machine asks its computer awake (POST <door>/wake) with
 * the door's answer { code, body } its result, none given: a door older than the wake; `portal`, the host's own routes beside
 * the door, handed each call the door does not take, → whether it answered it; `others` lists every other call, by
 * its method, address and sign-in; `own`, the label the bell's `apart` says her own computer by, none: an older door.
 */
export async function machinesDoor({ door = '/machines', status = null, key = null, names = false, files = {}, wake = null, portal = null, own } = {}) {
  const bells = [], reports = [], pipes = [], others = []
  let bell = null, waiting = null, onBell = null
  const sockets = new Set()
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks).toString('utf8')
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    /* A refusal of the door's own, with its mark. */
    const refuse = (code, why) => send(code, { refused: why, door: true })
    if (req.method === 'POST' && req.url === `${door}/line`) {
      bells.push({ headers: req.headers, body: raw ? JSON.parse(raw) : null })
      if (status) return send(status.code, status.body)
      if (req.headers.authorization !== `Session ${LINE_SESSION}`) return refuse(401, 'sign in again')
      bell?.end(JSON.stringify({ closed: 'another line of this sign-in opened' }) + '\n')
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.write(JSON.stringify({ computer: 'apart', own }) + '\n')
      bell = res
      onBell?.()
      return
    }
    if (req.method === 'GET' && req.url === '/api/machine/key' && key) {
      if (req.headers.authorization !== `Session ${LINE_SESSION}`) return send(401, { refused: 'sign in again' })
      return send(200, names ? { key, door } : { key })
    }
    if (req.method === 'POST' && req.url === `${door}/report`) {
      if (req.headers.authorization !== `Session ${LINE_SESSION}`) return refuse(401, 'sign in again')
      reports.push(JSON.parse(raw))
      return send(200, { ok: true })
    }
    if (wake && req.method === 'POST' && req.url === `${door}/wake`) {
      if (req.headers.authorization !== `Session ${LINE_SESSION}`) return refuse(401, 'sign in again')
      const a = await wake()
      return send(a.code, a.body)
    }
    if (req.method === 'GET' && Object.hasOwn(files, req.url)) { res.writeHead(200, { 'content-type': 'application/gzip', 'content-length': files[req.url].length }); return res.end(files[req.url]) }
    if (portal && (await portal({ method: req.method, url: req.url, session: req.headers.authorization, headers: req.headers, raw, body: raw ? JSON.parse(raw) : {}, send, res }))) return
    others.push({ method: req.method, url: req.url, authorization: req.headers.authorization ?? null })
    send(404, { refused: 'no such route' })
  })
  server.on('upgrade', (req, socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('end', () => socket.end())
    const pipe = { headers: req.headers, messages: [] }
    pipes.push(pipe)
    if (req.url !== `${door}/pipe` || req.headers.authorization !== `Session ${LINE_SESSION}` || !waiting || req.headers['x-atelier-joining'] !== waiting.joining) {
      socket.end('HTTP/1.1 404 Not Found\r\ncontent-length: 0\r\n\r\n')
      return
    }
    const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + WS_GUID).digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
    let buf = Buffer.alloc(0), text = ''
    if (waiting.raw) {
      const raw = new Duplex({ read() { socket.resume() }, write: (b, _enc, done) => socket.write(frameOf(b), done), final: (done) => { socket.end(frameOf(Buffer.alloc(0), 8)); done() }, destroy: (e, done) => { socket.destroy(); done(e) } })
      socket.on('data', (d) => {
        const read = framesIn(Buffer.concat([buf, d]))
        buf = read.rest
        for (const f of read.frames) if (f.op === 8) socket.end(); else if (!raw.push(f.payload)) socket.pause()
      })
      socket.on('error', () => {})
      socket.on('close', () => raw.destroy())
      const w = waiting
      waiting = null
      w.resolve(raw)
      return
    }
    const ups = [], readers = []
    const end = {
      pipe,
      hostKey: (line) => socket.write(frameOf(Buffer.from(JSON.stringify({ hostKey: line }) + '\n'))),
      send: (obj) => socket.write(frameOf(Buffer.from(JSON.stringify(obj) + '\n'))),
      bytes: (b) => socket.write(frameOf(b)),
      text: () => socket.write(frameOf(Buffer.from('a text message'), 1)),
      next: () => within(new Promise((r) => { if (ups.length) r(ups.shift()); else readers.push(r) }), 'a line up the pipe'),
      close: () => { try { socket.end(frameOf(Buffer.alloc(0), 8)) } catch {} },
    }
    socket.on('data', (d) => {
      const read = framesIn(Buffer.concat([buf, d]))
      buf = read.rest
      for (const f of read.frames) {
        if (f.op === 8) { socket.end(); continue }
        pipe.messages.push({ bytes: f.payload.length, masked: f.masked, op: f.op })
        text += f.payload.toString('utf8')
        for (let nl = text.indexOf('\n'); nl >= 0; nl = text.indexOf('\n')) {
          let line = null
          try { line = JSON.parse(text.slice(0, nl)) } catch {}
          text = text.slice(nl + 1)
          if (line === null) continue
          if (readers.length) readers.shift()(line); else ups.push(line)
        }
      }
    })
    socket.on('error', () => {})
    const w = waiting
    waiting = null
    w.resolve(end)
  })
  const close = () => new Promise((r) => { bell?.destroy(); for (const s of sockets) s.destroy(); server.closeAllConnections(); server.close(r) })
  afterTest(close)
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${server.address().port}`, door, bells, reports, pipes, others,
    open: () => within(new Promise((r) => { if (bell) r(); else onBell = () => { onBell = null; r() } }), 'the bell'),
    joined(vouch, joining = `jn-${crypto.randomBytes(16).toString('hex')}`, { raw = false } = {}) {
      const dialled = new Promise((resolve) => { waiting = { joining, resolve, raw } })
      bell.write(JSON.stringify({ computer: 'joined', joining, vouch }) + '\n')
      return { joining, dialled: () => within(dialled, 'the pipe dialled') }
    },
    apart: () => bell?.write(JSON.stringify({ computer: 'apart', own }) + '\n'),
    closeBell: (why) => { const b = bell; bell = null; b?.end(JSON.stringify({ closed: why }) + '\n') },
    close,
  }
}

/* The fake ssh written into `bin`: each run's arguments, its config's text and its environment's names are a JSON line
 * of `record`; it ends 255 with ssh's own words when the key the computer end shows is not the one its known-hosts file
 * holds for the host's alias. A word to a connection another ssh keeps (-O) is the system's ssh's. → the PATH it is found by. */
export function fakeSsh({ bin, record }) {
  fs.mkdirSync(bin, { recursive: true })
  fs.writeFileSync(path.join(bin, 'ssh'), `#!${process.execPath}
const fs = require('fs'), { spawn } = require('child_process')
const args = process.argv.slice(2)
if (args.includes('-O')) process.exit(require('child_process').spawnSync('/usr/bin/ssh', args, { stdio: 'inherit' }).status ?? 255)
const config = fs.readFileSync(args[args.indexOf('-F') + 1], 'utf8')
const option = (name) => { const m = new RegExp('^\\\\s*' + name + '\\\\s+(.*)$', 'mi').exec(config); return m ? m[1].trim() : null }
const unquote = (v) => v.replace(/^"(.*)"$/, '$1').replace(/%%/g, '%')
fs.appendFileSync(${JSON.stringify(record)}, JSON.stringify({ args, config, env: Object.keys(process.env).sort() }) + '\\n')
const known = fs.readFileSync(unquote(option('UserKnownHostsFile')), 'utf8').trim().split('\\n')
const alias = option('HostKeyAlias')
const relay = spawn('/bin/sh', ['-c', 'exec ' + option('ProxyCommand').replace(/%%/g, '%')], { stdio: ['pipe', 'pipe', 'inherit'] })
let head = Buffer.alloc(0), checked = false
relay.stdout.on('data', (d) => {
  if (checked) return process.stdout.write(d)
  head = Buffer.concat([head, d])
  const nl = head.indexOf(10)
  if (nl < 0) return
  const shown = JSON.parse(head.subarray(0, nl).toString()).hostKey
  if (known.length !== 1 || known[0] !== alias + ' ' + shown) { process.stderr.write('Host key verification failed.\\n'); relay.kill(); process.exit(255) }
  checked = true
  process.stdout.write(head.subarray(nl + 1))
})
process.stdin.pipe(relay.stdin)
relay.stdout.on('end', () => process.exit(0))
relay.on('exit', (code) => { if (!checked) process.exit(255) })
`, { mode: 0o755 })
  return bin
}

/* The runs the fake ssh recorded, in order. */
export const sshRuns = (record) => (fs.existsSync(record) ? fs.readFileSync(record, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
