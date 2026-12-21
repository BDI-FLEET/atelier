// The session road's streams on this Mac (connect-streams.js): each stream one connection to a loopback port, opened only
// while she gives her whole computer, held within its bounds and the other side's, a slow side holding the other back.
// The loopback ends are the test's own servers; the frames are the test's.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { streamsOf } from '../connect-streams.js'
import { RUN_SAYS } from '../machine.js'
import { within, WAIT_MS } from './connect-host.js'

const A = `st-${'0a'.repeat(16)}`, B = `st-${'0b'.repeat(16)}`, C = `st-${'0c'.repeat(16)}`
const OWN = Object.freeze({ chunkBytes: 1024, windowBytes: 4096, streams: 2 }), PEER = Object.freeze({ chunkBytes: 1024, windowBytes: 4096, streams: 2 })
const waitFor = (what, holds) => within((async () => {
  for (const until = Date.now() + WAIT_MS; !holds(); await new Promise((r) => setTimeout(r, 5))) if (Date.now() > until) throw new Error(`${what}: no longer looked for`)
})(), what)
const data = (id, bytes) => ({ stream: id, data: Buffer.from(bytes).toString('base64') })

/* A loopback server whose every connection `serve` handles; → { port, close() }. */
async function loopback(serve) {
  const sockets = new Set(), server = net.createServer((s) => { sockets.add(s); s.on('error', () => {}); serve(s) })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { port: server.address().port, close: () => { for (const s of sockets) s.destroy(); return new Promise((r) => server.close(r)) } }
}
function road(port, { may = () => null } = {}) {
  const sent = [], logged = []
  const s = streamsOf({ send: (f) => sent.push(f), connect: () => net.connect(port, '127.0.0.1'), own: OWN, peer: PEER, may, log: (l) => logged.push(l) })
  const of = (id, key) => sent.filter((f) => f.stream === id && key in f)
  return { s, sent, logged, of, got: (id) => Buffer.concat(of(id, 'data').map((f) => Buffer.from(f.data, 'base64'))).toString() }
}

test('a stream past its bounds is ended alone, said in the log, and the line and its other streams go on', async () => {
  const held = await loopback((s) => s.pause()), echo = await loopback((s) => s.pipe(s))
  const r = road(echo.port)
  try {
    r.s.heard({ stream: A, open: true })
    r.s.heard({ stream: B, open: true })
    r.s.heard({ stream: C, open: true })
    assert.deepEqual(r.of(C, 'close').length, 1, 'one more than its streams is ended as it opens')
    r.s.heard(data(A, Buffer.alloc(OWN.chunkBytes + 1)))
    assert.equal(r.of(A, 'close').length, 1, 'a frame past its chunk ends its stream')
    r.s.heard(data(B, 'hello'))
    await waitFor('the other stream goes on', () => r.got(B) === 'hello')
    assert.deepEqual(r.of(B, 'ack').map((f) => f.ack), [5], 'what was passed on is acknowledged')
    r.s.heard({ stream: B, ack: 1 + PEER.windowBytes })
    assert.equal(r.of(B, 'close').length, 1, 'an ack of more than is in flight ends its stream')
    r.s.heard(data(`st-${'0d'.repeat(16)}`, 'x'))
    assert.equal(r.of(`st-${'0d'.repeat(16)}`, 'close').length, 1, 'a frame of a stream not open is answered by its close')
    assert.ok(r.logged.length >= 4, 'each said in the log')

    const w = road(held.port)
    w.s.heard({ stream: A, open: true })
    await new Promise((resolve) => setTimeout(resolve, 20))
    for (let i = 0; i <= OWN.windowBytes / OWN.chunkBytes; i++) w.s.heard(data(A, Buffer.alloc(OWN.chunkBytes)))
    assert.equal(w.of(A, 'close').length, 1, 'more than its window sent and not acknowledged ends its stream')
    w.s.heard({ stream: B, open: true })
    assert.equal(w.of(B, 'close').length, 0, 'and a new stream opens beside it')
    w.s.end()
  } finally { r.s.end(); await held.close(); await echo.close() }
})

test('a slow side holds the other back: no more than its window is ever in flight to it, and the rest follows its acks', async () => {
  const total = 3 * PEER.windowBytes + 100
  const talker = await loopback((s) => { s.end(Buffer.alloc(total, 7)) })
  const r = road(talker.port)
  try {
    r.s.heard({ stream: A, open: true })
    const bytes = () => r.of(A, 'data').reduce((n, f) => n + Buffer.from(f.data, 'base64').length, 0)
    let acked = 0
    while (acked < total) {
      await waitFor('more comes once acknowledged', () => bytes() > acked)
      await new Promise((resolve) => setTimeout(resolve, 20))
      assert.ok(bytes() - acked <= PEER.windowBytes, `in flight ${bytes() - acked} within its window`)
      assert.ok(r.of(A, 'data').every((f) => Buffer.from(f.data, 'base64').length <= PEER.chunkBytes))
      const seen = bytes()
      r.s.heard({ stream: A, ack: seen - acked })
      acked = seen
    }
    await waitFor('its end said once everything went', () => r.of(A, 'close').length === 1)
    assert.equal(acked, total)
  } finally { r.s.end(); await talker.close() }
})

test('a stream is opened only while she gives her whole computer, refused with the run frames\' own sentence otherwise, and nothing is connected', async () => {
  let connected = 0
  const echo = await loopback(() => { connected++ })
  for (const said of [RUN_SAYS.off, RUN_SAYS.notGiven]) {
    const r = road(echo.port, { may: () => said })
    r.s.heard({ stream: A, open: true })
    assert.deepEqual(r.of(A, 'close'), [{ stream: A, close: true, refused: said }])
    r.s.end()
  }
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(connected, 0)
  await echo.close()
})
