// A stand-in host for a connected machine, an older one with no machines' door, speaking the wire of the portal's
// services/portal/machines.ts as docs/CLI.md writes it: the kernel's key, the quiet line (JSON lines down: { computer: 'apart' | 'joined' }, { down }, { alive },
// { closed }), the machine's answers up and its report. The test plays the computer: `join()` joins the line,
// `send(frame)` writes a frame down it and resolves with the machine's answer, `drop()` ends the line as a host that
// lost it, `signOut()` closes it as a session revoked and answers 401 from then on, `replace()` closes it as another
// line of the same sign-in, `reportWhere(pred)` waits for a report. It also takes her presses as the portal's ops road
// does (POST /api/ops, its stream to { done }): `ops` lists each op asked, and `onOp(body)`, which the test sets as the
// kernel and the computer would answer, says { code, line? }.
import http from 'node:http'
import crypto from 'node:crypto'
import { stampBytes, marksOf, askSentDigest, onceBody } from '../machine.js'
import { LINE_REPLACED as REPLACED } from '../connect-line.js'

export const SESSION = 'sess_test_4d2a9c7e1b5f3a8d6c0e2f4a6b8c0d1e'

/* How long a test waits for the machine to open its line or answer a frame before it fails, rather than hang. */
export const WAIT_MS = 5000

/* `promise`, or a failure saying what never came once WAIT_MS passed. */
export const within = (promise, what) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error(`${what} did not come within ${WAIT_MS} ms`)), WAIT_MS)
  promise.then((v) => { clearTimeout(t); ok(v) }, (e) => { clearTimeout(t); no(e) })
})

export async function machineHost({ key }) {
  const ups = [], reports = [], lines = [], waiting = new Map(), watchers = new Set(), ops = [], opWatchers = new Set()
  let line = null, opened = 0, signedOut = false, onOpen = null
  const self = {}
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks).toString('utf8')
    const body = raw ? JSON.parse(raw) : {}
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    // an older host has no machines' door: what is not its own API reaches its pages, which say "not signed in" in plain words
    if (!req.url.startsWith('/api/')) { res.writeHead(401, { 'content-type': 'text/plain' }); return res.end('not signed in') }
    if (signedOut || req.headers.authorization !== `Session ${SESSION}`) return send(401, { refused: 'the session is not valid; sign in again' })
    if (req.method === 'GET' && req.url === '/api/machine/key') return send(200, { key })
    if (req.method === 'POST' && req.url === '/api/ops') {
      ops.push(body)
      for (const w of opWatchers) { opWatchers.delete(w); w(body) }
      return send(201, { op: `op-${ops.length}` })
    }
    const stream = /^\/api\/ops\/op-(\d+)\/stream$/.exec(req.url)
    if (req.method === 'GET' && stream) {
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.write(JSON.stringify({ started: true }) + '\n')
      const said = await (self.onOp ?? (() => ({ code: 1, line: 'no computer answers in this test' })))(ops[Number(stream[1]) - 1])
      if (said.line) res.write(JSON.stringify({ line: said.line }) + '\n')
      return res.end(JSON.stringify({ done: true, code: said.code }) + '\n')
    }
    if (req.method === 'POST' && req.url === '/api/machine/line') {
      if (typeof body.machine !== 'string' || !/^mc-[0-9a-f]{32}$/.test(body.machine)) return send(400, { refused: 'a line is { machine, name?, computer? }' })
      line?.end(JSON.stringify({ closed: REPLACED }) + '\n')
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      res.write(JSON.stringify({ computer: 'apart' }) + '\n')
      res.write(JSON.stringify({ alive: true }) + '\n')
      line = res
      lines.push(body)
      opened++
      onOpen?.()
      return
    }
    if (req.method !== 'POST' || !['/api/machine/up', '/api/machine/report'].includes(req.url)) return send(404, { error: 'no such route' })
    if (!line) return send(409, { refused: 'no line of this sign-in is open' })
    if (req.url === '/api/machine/up') {
      ups.push(body)
      waiting.get(body.n)?.(body)
      waiting.delete(body.n)
      return send(200, { ok: true })
    }
    if (body.machine !== lines.at(-1).machine) return send(400, { refused: 'a report is the machine\'s own' })
    reports.push(body)
    for (const w of watchers) if (w.pred(reports.at(-1))) { watchers.delete(w); w.r(reports.at(-1)) }
    return send(200, { ok: true })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  let n = 0
  const write = (obj) => line.write(JSON.stringify(obj) + '\n')
  return Object.assign(self, {
    url: `http://127.0.0.1:${server.address().port}`,
    ups, reports, lines, ops,
    /* Resolves with the next op asked, or the one asked already when `had` ops were asked before. */
    nextOp: (had = ops.length) => within(new Promise((r) => { if (ops.length > had) r(ops[had]); else opWatchers.add(r) }), 'an op'),
    opened: () => opened,
    /* Resolves once the line is open (now, or the next time it opens after `after` openings). */
    open: (after = 0) => within(new Promise((r) => { if (line && opened > after) r(); else onOpen = () => { if (opened > after) { onOpen = null; r() } } }), 'the line'),
    /* The line joined to the computer: its frames are numbered from 1 again. */
    join: () => { n = 0; write({ computer: 'joined' }) },
    apart: () => write({ computer: 'apart' }),
    /* A frame down the line; resolves with the machine's answer to it. */
    send: (frame) => {
      const at = ++n
      const answered = new Promise((r) => waiting.set(at, r))
      write({ down: { n: at, ...frame } })
      return within(answered, `the answer to ${Object.keys(frame)[0]}`)
    },
    drop: () => { const l = line; line = null; l?.destroy() },
    /* The session ended: the line closed with why, every route 401 from then on. */
    signOut: () => { signedOut = true; const l = line; line = null; l?.end(JSON.stringify({ closed: 'the session was revoked' }) + '\n') },
    /* Another line of the same sign-in opened in place of this one. */
    replace: () => { const l = line; line = null; l?.end(JSON.stringify({ closed: REPLACED }) + '\n') },
    lastReport: () => reports.at(-1),
    /* The first report that `pred` holds true of, among those sent or the next ones. */
    reportWhere: (pred) => new Promise((r) => { const had = reports.find(pred); if (had) r(had); else watchers.add({ pred, r }) }),
    close: () => new Promise((r) => { line?.destroy(); server.closeAllConnections(); server.close(r) }),
  })
}

/* An op's order as the kernel signs one, with `privateKey`: { id, kind: 'op', body, at, stamp }, the body's args `args`. */
/* The kernel's stamp on a message of hers in the chat `chat` to the computer `computer`, signed by `privateKey`, `stamp` over its fields. */
export function messageStampOf({ privateKey, person, chat, computer, at = '2026-12-12T10:00:00.000Z', kind = 'text', id = `m-${crypto.randomBytes(16).toString('hex')}`, stamp = {} }) {
  const fields = { who: person, from: 'service:messengers', in: chat, as: 'persona:bayard', word: person, target: computer, at,
    expires: new Date(Date.parse(at) + 300_000).toISOString(), kind, id, parent: null, body: crypto.createHash('sha256').update('What did we decide?').digest('hex'), ...stamp }
  return { ...fields, sig: crypto.sign(null, stampBytes(fields), privateKey).toString('base64') }
}

/* The kernel's ticket for one ask of `kind` on the message `warrant`: who and word her, from and target her computer, in her
 * chat, its parent the message, its body the ask's id and digest as sent, `lifeMs` long from `at`; `stamp` over its fields. */
export function ticketStampOf({ privateKey, person, chat, computer, kind, warrant, ask, to, words, at = warrant.at, lifeMs = 60_000, id = `ow-${crypto.randomBytes(16).toString('hex')}`, stamp = {} }) {
  const fields = { who: person, from: computer, in: chat, as: 'persona:bayard', word: person, target: computer, at, expires: new Date(Date.parse(at) + lifeMs).toISOString(),
    kind, id, parent: warrant.id, body: crypto.createHash('sha256').update(onceBody(ask, askSentDigest(kind, ask, to, words))).digest('hex'), ...stamp }
  return { ...fields, sig: crypto.sign(null, stampBytes(fields), privateKey).toString('base64') }
}

export function orderOf({ args, person, privateKey, at = '2026-12-12T10:00:00.000Z', lifeMs = 60_000, id = `op-${crypto.randomBytes(16).toString('hex')}`, stamp = {}, bodyExtra = {} }) {
  const body = JSON.stringify({ op: id, args, person, name: 'Ana', from: 'portal', sandbox: 'sandbox:9e8d7c6b5a4f3e2d', line: 'computer:1a2b#owner', ...bodyExtra })
  const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
  const fields = { who: person, from: 'service:portal', in: 'sandbox:9e8d7c6b5a4f3e2d', as: 'persona:bayard', word: person, target: 'computer:1a2b', at,
    expires: new Date(Date.parse(at) + lifeMs).toISOString(), kind: 'op', id, parent: null, body: sha(body), marks: sha(marksOf({ at })), ...stamp }
  return { id, kind: 'op', body, at, stamp: { ...fields, sig: crypto.sign(null, stampBytes(fields), privateKey).toString('base64') } }
}
