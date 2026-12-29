// The agent that offers this computer's own key to ssh without a file of it (connect-agent.js): the system's own ssh-add
// lists it and the system's own ssh signs in through it to the system's own sshd on 127.0.0.1, in a throwaway home; it
// offers that one key alone and signs nothing but an ssh sign-in by it; every other request is refused; its socket and its
// folder are this user's alone and are gone once let go. Every key and folder is made here and removed; sshd is one
// process a connection, ended with it. Skipped where the system's own tools are not there.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { keyAgent, keyOfSeed, seedIn, isSignIn, sshReader, AGENT_SAYS } from '../connect-agent.js'
import { keyLineOf } from '../machine-key.js'
import { sshConfig } from '../connect-ssh.js'
import { LINE_USER } from '../machine-line.js'
import { AGENT_MESSAGE_BYTES } from '../limits.js'

const TOOLS = ['/usr/sbin/sshd', '/usr/bin/ssh', '/usr/bin/ssh-add', '/usr/bin/ssh-keygen']
const SKIP = process.platform === 'darwin' && TOOLS.every((f) => fs.existsSync(f)) ? false : `this is not darwin with ${TOOLS.join(', ')}`
const TOP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-agent-')))
after(() => fs.rmSync(TOP, { recursive: true, force: true }))

const made = (name, type = 'ed25519') => {
  const file = path.join(TOP, name)
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', type, '-N', '', '-C', 'atelier', '-f', file])
  return { file, text: fs.readFileSync(file, 'utf8'), pub: fs.readFileSync(`${file}.pub`, 'utf8').trim() }
}
/* An agent of `own` in a folder of its own. */
let count = 0
const agentOf = (own) => {
  const folder = path.join(TOP, `d${count += 1}`), link = path.join(TOP, `state ${count}`, 'agent')
  fs.mkdirSync(folder, { mode: 0o700 })
  return { folder, link, agent: keyAgent({ own: () => own, folder, link }) }
}
/* One request to the agent at `at`, in bytes: its answer's bytes, or null where it hung up. */
const asked = (at, message, length = message.length) => new Promise((done) => {
  const c = net.connect(at), head = Buffer.alloc(4)
  head.writeUInt32BE(length)
  let got = Buffer.alloc(0)
  c.on('connect', () => c.write(Buffer.concat([head, message])))
  c.on('data', (d) => { got = Buffer.concat([got, d]); if (got.length >= 4 && got.length >= 4 + got.readUInt32BE(0)) { c.destroy(); done(got.subarray(4)) } })
  c.on('error', () => done(null))
  c.on('close', () => done(null))
})
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }
const str = (b) => Buffer.concat([u32(Buffer.from(b).length), Buffer.from(b)])
/* What an ssh client signs to sign in with the key `blob`, `more` changing its fields. */
const signIn = (blob, more = {}) => {
  const f = { type: 50, service: 'ssh-connection', method: 'publickey', signed: 1, alg: 'ssh-ed25519', key: blob, after: Buffer.alloc(0), ...more }
  return Buffer.concat([str(crypto.randomBytes(32)), Buffer.from([f.type]), str(LINE_USER), str(f.service), str(f.method), Buffer.from([f.signed]), str(f.alg), str(f.key), f.after])
}
const toSign = (blob, data) => Buffer.concat([Buffer.from([13]), str(blob), str(data), u32(0)])
const REFUSED = Buffer.from([5])

test("the seed of a key ssh-keygen made is read whole and makes the same key, and nothing is read of another type, of one with a passphrase or of a damaged one", { skip: SKIP }, () => {
  const k = made('plain'), seed = seedIn(k.text), own = keyOfSeed(seed, 'atelier')
  assert.equal(own.key, k.pub)
  assert.equal(keyLineOf(own.key), own.key)
  assert.equal(own.fingerprint, execFileSync('/usr/bin/ssh-keygen', ['-lf', `${k.file}.pub`], { encoding: 'utf8' }).split(' ')[1])
  assert.equal(seedIn(made('curve', 'ecdsa').text), null, 'another type')
  const locked = path.join(TOP, 'locked')
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', 'a phrase', '-f', locked])
  assert.equal(seedIn(fs.readFileSync(locked, 'utf8')), null, 'a passphrase')
  assert.equal(seedIn(k.text.split('\n').toSpliced(2, 1).join('\n')), null, 'a line missing')
  for (const text of ['', 'nothing', null]) assert.equal(seedIn(text), null)
})

test("the system's ssh-add lists the one key, its socket and folder are this user's alone, held by two they stand until both let go, and then nothing of them is left", { skip: SKIP }, async () => {
  const own = keyOfSeed(crypto.randomBytes(32), 'atelier'), { folder, link, agent } = agentOf(own)
  assert.deepEqual(fs.readdirSync(folder), [], 'nothing before it is held')
  const [first, second] = await Promise.all([agent.hold(), agent.hold()])
  const at = fs.readlinkSync(link)
  assert.ok(at.startsWith(folder + path.sep), 'the socket lies in the folder given')
  assert.ok(fs.statSync(at).isSocket())
  assert.deepEqual([fs.statSync(at).mode & 0o777, fs.statSync(path.dirname(at)).mode & 0o777, fs.statSync(path.dirname(link)).mode & 0o777], [0o600, 0o700, 0o700])
  // asked beside this process, which answers it
  const listed = await new Promise((done) => { let out = ''; const c = spawn('/usr/bin/ssh-add', ['-L'], { env: { SSH_AUTH_SOCK: link } }); c.stdout.on('data', (d) => { out += d }); c.on('close', (code) => done({ code, out })) })
  assert.deepEqual(listed, { code: 0, out: `${own.key}\n` })
  first(); first()
  await new Promise((r) => setImmediate(r))
  assert.ok(fs.existsSync(at), 'one let go twice is let go once')
  second()
  await agent.end()
  assert.deepEqual([fs.readdirSync(folder), fs.existsSync(link), fs.readdirSync(path.dirname(link))], [[], false, []])
  await assert.rejects(agent.hold(), { message: AGENT_SAYS.notOpened }, 'ended it is never opened again')
})

test("the agent signs an ssh sign-in by its own key alone, refuses another key, other bytes, a message it does not know and one longer than its bound, and is gone once each sign-in it was held for had its signature", { skip: SKIP }, async () => {
  const own = keyOfSeed(crypto.randomBytes(32), 'atelier'), another = keyOfSeed(crypto.randomBytes(32), 'atelier'), { link, agent } = agentOf(own)
  for (let signIns = 0; signIns < 3; signIns++) await agent.hold()
  try {
    const list = sshReader((await asked(link, Buffer.from([11]))).subarray(1))
    assert.deepEqual([list.num(), list.string().equals(own.blob), list.string().toString(), list.over()], [1, true, 'atelier', true], 'one identity')
    for (const more of [{}, { method: 'publickey-hostbound-v00@openssh.com', after: str(another.blob) }]) {
      const data = signIn(own.blob, more), said = sshReader(await asked(link, toSign(own.blob, data)))
      assert.equal(said.take(1)[0], 14)
      const signature = sshReader(said.string())
      assert.equal(signature.string().toString(), 'ssh-ed25519')
      assert.ok(crypto.verify(null, data, crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: own.blob.subarray(-32).toString('base64url') }, format: 'jwk' }), signature.string()))
    }
    const no = [['another key', toSign(another.blob, signIn(another.blob))], ['another key around a sign-in by this one', toSign(another.blob, signIn(own.blob))], ['a sign-in that names another key', toSign(own.blob, signIn(another.blob))], ['other bytes', toSign(own.blob, Buffer.from('a commit'))],
      ['bytes after a sign-in', toSign(own.blob, signIn(own.blob, { after: Buffer.from('more') }))], ['another service', toSign(own.blob, signIn(own.blob, { service: 'ssh-userauth' }))],
      ['a sign-in by password', toSign(own.blob, signIn(own.blob, { method: 'password' }))], ['a file as ssh-keygen -Y signs one', toSign(own.blob, Buffer.concat([Buffer.from('SSHSIG'), str('file'), str(''), str('sha512'), str(crypto.randomBytes(64))]))],
      ['a sign request cut short', Buffer.from([13, 0, 0])], ['adding a key', Buffer.concat([Buffer.from([17]), str('ssh-ed25519')])], ['removing every key', Buffer.from([19])], ['locking it', Buffer.concat([Buffer.from([22]), str('x')])],
      ['an extension', Buffer.concat([Buffer.from([27]), str('session-bind@openssh.com')])], ['a list with bytes after it', Buffer.from([11, 0])], ['a type nobody knows', Buffer.from([200])]]
    for (const [what, message] of no) assert.deepEqual(await asked(link, message), REFUSED, what)
    assert.equal(await asked(link, Buffer.from([11]), AGENT_MESSAGE_BYTES + 1), null, 'past its bound it hangs up')
    assert.equal(await asked(link, Buffer.from([11]), 0), null, 'and on an empty one')
    assert.ok(!isSignIn(Buffer.alloc(0), own.blob))
    assert.equal((await asked(link, toSign(own.blob, signIn(own.blob))))[0], 14, 'the third sign-in, after every refusal')
    for (const until = Date.now() + 5000; fs.existsSync(link) && Date.now() < until;) await new Promise((r) => setImmediate(r))
    assert.ok(!fs.existsSync(link), 'gone with nobody letting go')
  } finally { await agent.end() }
})

test('an agent whose key is gone refuses every request and stands on', { skip: SKIP }, async () => {
  const own = keyOfSeed(crypto.randomBytes(32), 'atelier'), { link, agent } = agentOf(null)
  await agent.hold()
  try { for (const message of [Buffer.from([11]), toSign(own.blob, signIn(own.blob)), Buffer.from([11])]) assert.deepEqual(await asked(link, message), REFUSED) } finally { await agent.end() }
})

test('an agent that cannot be pointed to is not opened, and nothing of it listens on', { skip: SKIP }, async (t) => {
  const folder = path.join(TOP, 'blocked'), file = path.join(TOP, 'a file'), made = t.mock.method(net, 'createServer')
  fs.mkdirSync(folder, { mode: 0o700 })
  fs.writeFileSync(file, '')
  const agent = keyAgent({ own: () => null, folder, link: path.join(file, 'agent') })
  for (const time of [1, 2]) await assert.rejects(agent.hold(), { message: AGENT_SAYS.notOpened }, `hold ${time}`)
  const servers = made.mock.calls.map((c) => c.result)
  try { assert.deepEqual([servers.map((s) => s.listening), fs.readdirSync(folder)], [[false, false], []]) } finally { for (const s of servers) s.close() }
})

test('an agent whose old link cannot be taken away is not opened, and is opened once it can be', { skip: SKIP }, async () => {
  const folder = path.join(TOP, 'held'), holds = path.join(TOP, 'links'), link = path.join(holds, 'agent')
  for (const d of [folder, holds]) fs.mkdirSync(d, { mode: 0o700 })
  fs.symlinkSync('/nowhere', link)
  fs.chmodSync(holds, 0o500)
  const agent = keyAgent({ own: () => null, folder, link })
  try { await assert.rejects(agent.hold(), { message: AGENT_SAYS.notOpened }) } finally { fs.chmodSync(holds, 0o700) }
  try { await agent.hold(); assert.equal(fs.readlinkSync(link), agent.at) } finally { await agent.end() }
})

test("the system's ssh with the line's own config signs in through the agent to the system's sshd, is refused by an sshd that takes another key, and offers nothing once the agent is gone", { skip: SKIP }, async () => {
  const me = os.userInfo().username, own = keyOfSeed(crypto.randomBytes(32), 'atelier'), host = made('host'), other = made('other')
  const pub = path.join(TOP, 'key.pub'), known = path.join(TOP, 'known'), keys = path.join(TOP, 'authorized'), conf = path.join(TOP, 'sshd.conf'), config = path.join(TOP, 'config')
  fs.writeFileSync(pub, `${own.key}\n`)
  fs.writeFileSync(known, `atelier-line ${host.pub.split(' ').slice(0, 2).join(' ')}\n`)
  fs.writeFileSync(conf, [`HostKey ${host.file}`, `AuthorizedKeysFile ${keys}`, `AllowUsers ${me}`, 'AuthenticationMethods publickey', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no',
    'UsePAM no', 'StrictModes no', 'PermitTTY no', 'PidFile none', 'LogLevel QUIET'].join('\n') + '\n')
  const sshds = [], server = net.createServer({ pauseOnConnect: true }, (c) => { sshds.push(spawn('/usr/sbin/sshd', ['-i', '-f', conf], { stdio: [c, c, 'ignore'], env: { PATH: '/usr/bin:/bin' } })); c.destroy() })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const { link, agent } = agentOf(own)
  await agent.hold()
  // the line's own config, her account in place of the line's, and nc in place of its relay
  fs.writeFileSync(config, sshConfig({ identity: pub, agent: link, knownHosts: known, nowhere: '/dev/null', proxy: ['/usr/bin/nc', '127.0.0.1', String(server.address().port)] }).replace(`User ${LINE_USER}`, `User ${me}`))
  const ssh = () => new Promise((done) => {
    const c = spawn('/usr/bin/ssh', ['-F', config, 'atelier-line', 'echo reached'], { env: {}, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = '', err = ''
    c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { err += d })
    c.on('close', (code) => done({ code, out, err }))
  })
  try {
    fs.writeFileSync(keys, `${own.key}\n`)
    const r = await ssh()
    assert.deepEqual([r.code, r.out], [0, 'reached\n'], r.err)
    assert.ok(!fs.existsSync(link), 'gone once it signed')
    const release = await agent.hold()
    fs.writeFileSync(keys, `${other.pub}\n`)
    const no = await ssh()
    assert.deepEqual([no.code, no.out], [255, ''], 'an sshd that takes another key')
    assert.match(no.err, /Permission denied/)
    fs.writeFileSync(keys, `${own.key}\n`)
    release()
    await agent.end()
    const gone = await ssh()
    assert.deepEqual([gone.code, gone.out], [255, ''], 'with the agent gone the public half alone signs nothing')
  } finally {
    await agent.end()
    await new Promise((r) => server.close(r))
    for (const child of sshds) if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); await new Promise((r) => child.once('exit', r)) }
  }
  assert.equal(spawnSync('/usr/bin/ssh-add', ['-l'], { env: { SSH_AUTH_SOCK: link } }).status, 2, 'no agent answers there')
})
