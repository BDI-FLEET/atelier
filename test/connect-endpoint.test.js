// The proof a run and a program of hers give each other at a named pipe (connect-endpoint.js), over a real local
// connection: a pipe on Windows, elsewhere a socket, since no other system has such pipes. Every secret is made here.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { endpointAt, isPipe, proved, proving } from '../connect-endpoint.js'
import { DOOR_NONCE_BYTES, MACHINE_DOOR_MS, MACHINE_DOOR_SILENT } from '../limits.js'
import { within } from './connect-host.js'

const TOP = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-end-'))
after(() => fs.rmSync(TOP, { recursive: true, force: true }))
let count = 0
const secretOf = () => crypto.randomBytes(12).toString('hex')

/* A server at a place of its own that serves as `serve(at)` says: → { at, conns, close() }. */
async function serving(serve) {
  const at = endpointAt(process.platform === 'win32' ? null : TOP, `s${count += 1}`), conns = [], taking = serve(at)
  const server = net.createServer((c) => { conns.push(c); taking(c) })
  await new Promise((ok, no) => { server.once('error', no).listen(at, ok) })
  return { at, conns, close: () => { for (const c of conns) c.destroy(); server.close() } }
}
const connected = (at) => new Promise((ok, no) => { const c = net.connect(at); c.on('error', no).once('connect', () => { c.on('error', () => {}); ok(c) }) })
/* Everything the other end of `c` says until it hangs up. */
const heard = (c) => within(new Promise((done) => { const all = []; c.on('data', (d) => all.push(d)); c.on('close', () => done(Buffer.concat(all))) }), 'the hanging up')

test('a pipe is named at random and tells nothing, and a run with a folder of its own has a socket in it', () => {
  const [one, two] = [endpointAt(null, 'door.sock'), endpointAt(null, 'door.sock')]
  assert.match(one, /^\\\\\.\\pipe\\atelier-[0-9a-f]{32}$/)
  assert.notEqual(one, two)
  assert.deepEqual([isPipe(one), isPipe(endpointAt(TOP, 'door.sock')), endpointAt(TOP, 'door.sock')], [true, false, path.join(TOP, 'door.sock')])
})

test('a program and a run that know one secret find each other, and what either says next comes whole and to the one taken alone', async () => {
  const secret = secretOf(), s = await serving((at) => proving(at, secret, (c) => { c.write('from the run'); c.on('data', (d) => c.end(`heard ${d}`)) }))
  try {
    const c = await proved(await connected(s.at), s.at, secret)
    assert.ok(c)
    c.write('from her program')
    assert.equal((await heard(c)).toString(), 'from the runheard from her program')
  } finally { s.close() }
})

test('a program with another secret, or with the proof of another connection, of another pipe or of the run itself, hears no more than what the run made at random, and nothing is done for it', async () => {
  const secret = secretOf(), taken = [], s = await serving((at) => proving(at, secret, (c) => taken.push(c)))
  const digest = (who, at, ...nonces) => crypto.createHmac('sha256', secret).update(JSON.stringify([who, at, ...nonces.map((b) => b.toString('hex'))])).digest()
  const old = [crypto.randomBytes(DOOR_NONCE_BYTES), crypto.randomBytes(DOOR_NONCE_BYTES)]
  try {
    assert.equal(await within(proved(await connected(s.at), s.at, secretOf()), 'the refusal'), null, 'another secret')
    for (const [what, proof] of [['another connection', () => digest('the program', s.at, ...old)], ['another pipe', (ours, theirs) => digest('the program', `${s.at}x`, ours, theirs)],
      ['the run itself', (ours, theirs) => digest('the run', s.at, ours, theirs)], ['nothing at all', () => Buffer.alloc(DOOR_NONCE_BYTES)]]) {
      const c = await connected(s.at), ours = crypto.randomBytes(DOOR_NONCE_BYTES), all = heard(c)
      c.write(ours)
      c.once('data', (theirs) => c.write(proof(ours, theirs)))
      assert.equal((await all).length, DOOR_NONCE_BYTES, what)
    }
    assert.deepEqual(taken, [])
    const right = await proved(await connected(s.at), s.at, secret)
    assert.ok(right, 'and the one that knows it is let in as before')
    right.destroy()
  } finally { s.close() }
})

test('a run whose name another took is not believed: the program takes nothing it says and has told it neither the secret nor what it came to say', async () => {
  const secret = secretOf(), got = []
  for (const answer of [(d) => d, () => crypto.randomBytes(DOOR_NONCE_BYTES)]) {
    const s = await serving(() => (c) => { c.on('error', () => {}); c.on('data', (d) => { got.push(d); c.write(answer(d)) }) })
    try { assert.equal(await within(proved(await connected(s.at), s.at, secret), 'the refusal'), null) } finally { s.close() }
  }
  assert.equal(got.length, 4, 'each was answered as a run answers')
  assert.ok(!Buffer.concat(got).includes(secret) && !Buffer.concat(got).includes(Buffer.from(secret, 'hex')))
  // one that passes every word on to the run itself, at the place it has
  const taken = [], run = await serving((at) => proving(at, secret, (c) => taken.push(c)))
  const between = await serving(() => (c) => { const up = net.connect(run.at); for (const e of [c, up]) e.on('error', () => {}); c.pipe(up); up.pipe(c) })
  try { assert.deepEqual([await within(proved(await connected(between.at), between.at, secret), 'the refusal'), taken], [null, []], 'one between the two') } finally { between.close(); run.close() }
})

test('one that says nothing hears nothing and is dropped once its time passed, the oldest at once past as many as may wait, and a program of hers is let in beside them', async (t) => {
  const secret = secretOf(), taken = [], s = await serving((at) => proving(at, secret, (c) => taken.push(c)))
  const until = async (what, is) => { for (const end = Date.now() + 5000; !is(); await new Promise((r) => setImmediate(r))) assert.ok(Date.now() < end, what) }
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const silent = [], said = []
    for (let i = 0; i < MACHINE_DOOR_SILENT; i++) { const c = await connected(s.at); c.on('data', (d) => said.push(d)); silent.push(c); await until('it came', () => s.conns.length === i + 1) }
    assert.equal(s.conns.filter((c) => c.destroyed).length, 0)
    const c = await proved(await connected(s.at), s.at, secret)
    assert.ok(c, 'a program of hers')
    assert.deepEqual([s.conns[0].destroyed, s.conns.slice(1).some((x) => x.destroyed)], [true, false], 'the oldest alone made place for it')
    t.mock.timers.tick(MACHINE_DOOR_MS)
    await until('the others dropped', () => s.conns.slice(0, MACHINE_DOOR_SILENT).every((x) => x.destroyed))
    assert.deepEqual([said, taken.length, taken[0].destroyed], [[], 1, false], 'nothing said to one of them, and hers stands')
    for (const x of [...silent, c]) x.destroy()
  } finally { t.mock.timers.reset(); s.close() }
})
