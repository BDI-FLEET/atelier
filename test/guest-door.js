// The made-up machines' door of the guest lines' test, holding many bells of one sign-in: her own computer's (POST
// <door>/line) and one for each room's computer asked for (POST <door>/guest { machine, computer }), each joining's pipe
// (GET <door>/pipe upgraded to a web socket) found by the joining it names among them all, and the computer ends the test
// plays. Beside it a stand-in for a room's computer: a real sshd on loopback answering each stream the machine opened.
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { frameOf, framesIn, LINE_SESSION } from './machine-door.js'
import { lineKeyOf, MACHINES_DOOR_SAYS } from '../machine-line.js'
import { KEY_COMMENT } from '../connect-key.js'
import { within } from './connect-host.js'

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', DOOR = '/machines'

/* The computer's end of one joining's pipe: `hear(fn)` hands every line the machine wrote up to `fn`, those before it
 * first; `next()` the next one where none hears them. */
function endOf(socket) {
  const lines = [], readers = []
  let hears = null, buf = Buffer.alloc(0), text = ''
  socket.on('error', () => {})
  socket.on('data', (d) => {
    const read = framesIn(Buffer.concat([buf, d]))
    buf = read.rest
    for (const f of read.frames) {
      if (f.op === 8) { socket.end(); continue }
      text += f.payload.toString('utf8')
      for (let nl = text.indexOf('\n'); nl >= 0; nl = text.indexOf('\n')) {
        let line = null
        try { line = JSON.parse(text.slice(0, nl)) } catch {}
        text = text.slice(nl + 1)
        if (line === null) continue
        if (hears) hears(line); else if (readers.length) readers.shift()(line); else lines.push(line)
      }
    }
  })
  return {
    hostKey: (line) => socket.write(frameOf(Buffer.from(JSON.stringify({ hostKey: line }) + '\n'))),
    send: (obj) => socket.write(frameOf(Buffer.from(JSON.stringify(obj) + '\n'))),
    bytes: (b) => socket.write(frameOf(b)),
    next: () => within(new Promise((r) => { if (lines.length) r(lines.shift()); else readers.push(r) }), 'a line up the pipe'),
    hear: (fn) => { hears = fn; for (const l of lines.splice(0)) fn(l) },
    closed: new Promise((r) => { socket.on('close', r) }),
  }
}

/**
 * The door: `key` the kernel's key the portal answers. `guests`, by the label a guest bell names: { vouch() } joins it,
 * { status, refused } refuses it at the bell, at its first `times` bells where that is said, { closed } closes the bell with
 * that word, { wake(), vouch() } leaves it apart until that computer is asked awake (POST <door>/wake { computer }), answers
 * that ask with `wake()`'s { code, body } and joins it soon after where the code is 200, or whatever it is where `slow` says
 * that computer is awake and only slow to join, {} leaves it apart; a label not
 * there is no computer of hers. With no `guests` it is an older door, which knows no such route. `bells` and `guestBells`
 * list each bell's { headers, body }, `wakes` each wake's body; `join(vouch)` joins the own bell and resolves with the computer's end; `joined(label)`
 * is the end of that label's next joining; `guestGone(label)` resolves once the machine let its bell go; `sayGuest(label,
 * frame)` writes one on it.
 */
export async function guestDoor({ key, guests = null }) {
  const bells = [], guestBells = [], wakes = [], waiting = new Map(), sockets = new Set(), ends = new Map(), ringing = new Map(), gone = new Map()
  let own = null, onOwn = null
  const later = (map, name) => { if (!map.has(name)) { let r; const p = new Promise((ok) => { r = ok }); map.set(name, { p, r }) } return map.get(name) }
  const join = (res, vouch) => {
    const joining = `jn-${crypto.randomBytes(16).toString('hex')}`, dialled = new Promise((r) => { waiting.set(joining, r) })
    res.write(JSON.stringify({ computer: 'joined', joining, vouch }) + '\n')
    return dialled
  }
  const joins = (label, answer) => void join(ringing.get(label), answer.vouch()).then((end) => { later(ends, label).r(end) })
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks).toString('utf8'), body = raw ? JSON.parse(raw) : null
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    const refuse = (code, why) => send(code, { refused: why, door: true })
    const opened = () => { res.writeHead(200, { 'content-type': 'application/x-ndjson' }); res.write(JSON.stringify({ computer: 'apart' }) + '\n') }
    if (req.headers.authorization !== `Session ${LINE_SESSION}`) return refuse(401, 'sign in again')
    if (req.method === 'GET' && req.url === '/api/machine/key') return send(200, { key })
    if (req.method === 'POST' && req.url === `${DOOR}/report`) return send(200, { ok: true })
    if (req.method === 'POST' && req.url === `${DOOR}/line`) { bells.push({ headers: req.headers, body }); opened(); own = res; onOwn?.(); return }
    if (req.method === 'POST' && req.url === `${DOOR}/guest` && guests) {
      const label = body.computer, answer = guests[label]
      guestBells.push({ headers: req.headers, body })
      if (!answer) return refuse(403, MACHINES_DOOR_SAYS.noRoom)
      if (answer.status && !(answer.times-- <= 0)) return refuse(answer.status, answer.refused)
      opened()
      if (answer.closed) return res.end(JSON.stringify({ closed: answer.closed }) + '\n')
      ringing.set(label, res)
      const left = later(gone, label)
      res.on('close', () => left.r())
      if (answer.vouch && !answer.wake) joins(label, answer)
      return
    }
    if (req.method === 'POST' && req.url === `${DOOR}/wake` && guests) {
      wakes.push(body)
      const answer = guests[body?.computer]
      if (!answer?.wake) return refuse(409, MACHINES_DOOR_SAYS.noLine)
      const a = answer.wake()
      if ((a.code === 200 || answer.slow) && answer.vouch) setTimeout(() => joins(body.computer, answer), 50)
      return send(a.code, a.body)
    }
    refuse(404, "the machines' door answers its line, its report and its pipe alone")
  })
  server.on('upgrade', (req, socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('end', () => socket.end())
    const joining = req.headers['x-atelier-joining'], dialled = waiting.get(joining)
    if (req.url !== `${DOOR}/pipe` || req.headers.authorization !== `Session ${LINE_SESSION}` || !dialled) { socket.end('HTTP/1.1 404 Not Found\r\ncontent-length: 0\r\n\r\n'); return }
    waiting.delete(joining)
    const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + WS_GUID).digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
    dialled(endOf(socket))
  })
  await new Promise((r) => { server.listen(0, '127.0.0.1', r) })
  return {
    url: `http://127.0.0.1:${server.address().port}`, bells, guestBells, wakes,
    open: () => within(new Promise((r) => { if (own) r(); else onOwn = r }), 'the own bell'),
    join: (vouch) => within(join(own, vouch), 'the own pipe dialled'),
    joined: (label) => within(later(ends, label).p, `the pipe of ${label} dialled`).then((end) => { ends.delete(label); return end }),
    guestGone: (label) => within(later(gone, label).p, `the bell of ${label} let go`).then(() => { gone.delete(label) }),
    sayGuest: (label, frame) => ringing.get(label).write(JSON.stringify(frame) + '\n'),
    close: () => new Promise((r) => { for (const s of sockets) s.destroy(); server.closeAllConnections(); server.close(r) }),
  }
}

/* The system's own programs the stand-in computer and the shells into it need. */
export const TOOLS = Object.freeze(['/usr/sbin/sshd', '/usr/bin/ssh', '/usr/bin/scp', '/usr/bin/ssh-keygen'])
/* A real key pair at `file`, with the comment this machine's own key carries. */
export const keygen = (file) => execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', KEY_COMMENT, '-f', file])
export const pubOf = (file) => lineKeyOf(fs.readFileSync(`${file}.pub`, 'utf8'))

/**
 * A room's computer: a real sshd in inetd mode behind a loopback port, its host key made here, taking `key` alone, as this
 * user. → { key (its workspace door's), user, top (a folder of its own), opened (each open frame), serve(end, bounds), which
 * answers the streams the machine opens on `end` with that sshd, stop() }.
 */
export async function roomComputer({ key }) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-room-'))), user = os.userInfo().username, children = [], opened = []
  const host = path.join(top, 'host'), keys = path.join(top, 'authorized'), conf = path.join(top, 'sshd.conf')
  keygen(host)
  fs.writeFileSync(keys, `${key}\n`, { mode: 0o600 })
  fs.writeFileSync(conf, [`HostKey ${host}`, `AuthorizedKeysFile ${keys}`, `AllowUsers ${user}`, 'AuthenticationMethods publickey', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no',
    'UsePAM no', 'StrictModes no', 'PermitTTY no', 'DisableForwarding yes', 'PidFile none', 'LogLevel QUIET', 'Subsystem sftp internal-sftp'].join('\n') + '\n', { mode: 0o600 })
  const server = net.createServer({ pauseOnConnect: true }, (c) => { children.push(spawn('/usr/sbin/sshd', ['-i', '-f', conf], { stdio: [c, c, 'ignore'], env: { PATH: '/usr/bin:/bin' } })); c.destroy() })
  await new Promise((r) => { server.listen(0, '127.0.0.1', r) })

  /* One stream: a connection to that port, its bytes both ways, never more than the window sent and not acknowledged. */
  function streamed(end, id, bounds, over) {
    const c = net.connect(server.address().port, '127.0.0.1'), out = []
    let flight = 0, ended = false
    const flush = () => {
      while (out.length && flight + out[0].length <= bounds.windowBytes) { const b = out.shift(); flight += b.length; end.send({ stream: id, data: b.toString('base64') }) }
      if (out.length) c.pause()
      else if (!ended) c.resume()
      else if (!flight && over()) end.send({ stream: id, close: true })
    }
    c.on('data', (b) => { for (let i = 0; i < b.length; i += bounds.chunkBytes) out.push(b.subarray(i, i + bounds.chunkBytes)); flush() })
    c.on('close', () => { ended = true; flush() })
    c.on('error', () => {})
    return {
      data: (bytes) => c.write(bytes, () => end.send({ stream: id, ack: bytes.length })),
      ack: (n) => { flight -= n; flush() },
      end: () => c.end(),
    }
  }
  function serve(end, bounds) {
    const open = new Map()
    end.hear((f) => {
      if (f.open === true) { opened.push(f); open.set(f.stream, streamed(end, f.stream, bounds, () => open.delete(f.stream))); return }
      const s = open.get(f.stream)
      if (!s) return
      if (typeof f.data === 'string') s.data(Buffer.from(f.data, 'base64'))
      else if (Number.isInteger(f.ack)) s.ack(f.ack)
      else if (f.close === true) { open.delete(f.stream); s.end() }
    })
  }
  return {
    key: pubOf(host), user, top, opened, serve,
    async stop() {
      await new Promise((r) => { server.close(r) })
      for (const child of children) if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); await new Promise((r) => { child.once('exit', r) }) }
      fs.rmSync(top, { recursive: true, force: true })
    },
  }
}
