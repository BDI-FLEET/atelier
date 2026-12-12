// A stand-in host for a connected machine, speaking the wire docs/CLI.md writes for it: the kernel's key, the quiet line
// (JSON lines down, the frames a computer sends), the machine's answers up and its report. The test plays the computer:
// `send(frame)` writes a frame down the open line and resolves with the machine's answer to it, `drop()` ends
// the line as a host that lost it, `signOut()` makes every route answer 401 from then on, `reportWhere(pred)` waits for a report.
import http from 'node:http'
import crypto from 'node:crypto'
import { stampBytes, marksOf } from '../machine.js'

export const SESSION = 'sess_test_4d2a9c7e1b5f3a8d6c0e2f4a6b8c0d1e'

/* How long a test waits for the machine to open its line or answer a frame before it fails, rather than hang. */
export const WAIT_MS = 5000

/* `promise`, or a failure saying what never came once WAIT_MS passed. */
export const within = (promise, what) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error(`${what} did not come within ${WAIT_MS} ms`)), WAIT_MS)
  promise.then((v) => { clearTimeout(t); ok(v) }, (e) => { clearTimeout(t); no(e) })
})

export async function machineHost({ key }) {
  const ups = [], reports = [], waiting = new Map(), watchers = new Set()
  let line = null, opened = 0, signedOut = false, onOpen = null
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks).toString('utf8')
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (signedOut || req.headers.authorization !== `Session ${SESSION}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (req.method === 'GET' && req.url === '/api/machines/key') return send(200, { key })
    const m = /^\/api\/machines\/(mc-[0-9a-f]+)\/(line|up|report)$/.exec(req.url)
    if (!m) return send(404, { error: 'no such route' })
    if (m[2] === 'line' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.write(JSON.stringify({ alive: true }) + '\n')
      line = res
      opened++
      onOpen?.()
      return
    }
    if (m[2] === 'up') {
      ups.push(body)
      waiting.get(body.n)?.(body)
      waiting.delete(body.n)
      return send(200, { ok: true })
    }
    reports.push({ machine: m[1], ...body })
    for (const w of watchers) if (w.pred(reports.at(-1))) { watchers.delete(w); w.r(reports.at(-1)) }
    return send(200, { ok: true })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  let n = 0
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    ups, reports,
    opened: () => opened,
    /* Resolves once the line is open (now, or the next time it opens after `after` openings). */
    open: (after = 0) => within(new Promise((r) => { if (line && opened > after) r(); else onOpen = () => { if (opened > after) { onOpen = null; r() } } }), 'the line'),
    /* A frame down the line; resolves with the machine's answer to it. */
    send: (frame) => {
      const at = ++n
      const answered = new Promise((r) => waiting.set(at, r))
      line.write(JSON.stringify({ n: at, ...frame }) + '\n')
      return within(answered, `the answer to ${Object.keys(frame)[0]}`)
    },
    drop: () => { const l = line; line = null; l?.destroy() },
    signOut: () => { signedOut = true; line?.end() },
    lastReport: () => reports.at(-1),
    /* The first report that `pred` holds true of, among those sent or the next ones. */
    reportWhere: (pred) => new Promise((r) => { const had = reports.find(pred); if (had) r(had); else watchers.add({ pred, r }) }),
    close: () => new Promise((r) => { line?.destroy(); server.closeAllConnections(); server.close(r) }),
  }
}

/* An op's order as the kernel signs one, with `privateKey`: { id, kind: 'op', body, at, stamp }, the body's args `args`. */
export function orderOf({ args, person, privateKey, at = '2026-12-12T10:00:00.000Z', lifeMs = 60_000, id = `op-${crypto.randomBytes(16).toString('hex')}`, stamp = {}, bodyExtra = {} }) {
  const body = JSON.stringify({ op: id, args, person, name: 'Ana', from: 'portal', sandbox: 'sandbox:9e8d7c6b5a4f3e2d', line: 'computer:1a2b#owner', ...bodyExtra })
  const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
  const fields = { who: person, from: 'service:portal', in: 'sandbox:9e8d7c6b5a4f3e2d', as: 'persona:bayard', word: person, target: 'computer:1a2b', at,
    expires: new Date(Date.parse(at) + lifeMs).toISOString(), kind: 'op', id, parent: null, body: sha(body), marks: sha(marksOf({ at })), ...stamp }
  return { id, kind: 'op', body, at, stamp: { ...fields, sig: crypto.sign(null, stampBytes(fields), privateKey).toString('base64') } }
}
