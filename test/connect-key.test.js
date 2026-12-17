// A machine's own key (connect-key.js, machine-key.js): made once per host by the system's ssh-keygen, kept in atelier's
// own folder readable by its user alone, its public half checked by shape before it can leave, made again only by her act
// at a terminal. Every run of ssh-keygen here is a fake on a PATH of the test's own (fake-ssh-keygen.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { machineKey, keptKey, keyAgain, keyAgainAt, keyPlace, KEY_SAYS, KEY_COMMENT } from '../connect-key.js'
import { KEY_TYPE, keyLineOf, fingerprintOf, lineActivation } from '../machine-key.js'
import { MACHINE_KEY_LINE_CHARS } from '../limits.js'
import { MACHINE_SYSTEMS } from '../machine.js'
import { machineHost, SESSION, within } from './connect-host.js'
import { CLI, FIXTURE, PERSON } from './connect-world.js'
import { fakeKeygen, runsOf, publicLine } from './fake-ssh-keygen.js'

const HOST = 'https://portal.example.com', OTHER = 'https://copy.example.com:8443'
const POSIX = process.platform !== 'win32'

/* A home and a config folder of a test's own, the fake ssh-keygen on a PATH of its own: `plan` as fake-ssh-keygen.js reads it. */
function place(plan = {}) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-key-')))
  const home = path.join(top, 'home'), config = path.join(top, 'config'), record = path.join(top, 'runs.jsonl')
  fs.mkdirSync(home)
  fs.mkdirSync(config)
  process.env.XDG_CONFIG_HOME = config
  const env = { HOME: home, ...fakeKeygen({ bin: path.join(top, 'bin'), planFile: path.join(top, 'plan.json'), record, plan }) }
  const replan = (more) => fakeKeygen({ bin: path.join(top, 'bin'), planFile: path.join(top, 'plan.json'), record, plan: more })
  return { top, home, config, record, env, replan, runs: () => runsOf(record), end: () => fs.rmSync(top, { recursive: true, force: true }) }
}

/* What a public line says the key is: the bytes of its blob, read here apart from the code. */
const blobOf = (line) => Buffer.from(line.split(' ')[1], 'base64')
const sha256 = (line) => `SHA256:${crypto.createHash('sha256').update(blobOf(line)).digest('base64').replace(/=+$/, '')}`
const modeOf = (p) => fs.statSync(p).mode & 0o777
/* Everything under `dir`, by its path from it. */
const under = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).sort() : [])

function terminal(lines = [], { end = false, tty = true } = {}) {
  const input = Object.assign(new PassThrough(), { isTTY: tty }), screen = Object.assign(new PassThrough(), { isTTY: tty })
  let shown = ''
  screen.on('data', (d) => { shown += d })
  return { input, screen, shown: () => shown, type: () => { for (const l of lines) input.write(`${l}\n`); if (end) input.end() } }
}
/* Her act asked at `t`, as atelier connect key again asks it at its own terminal. */
const confirmAt = (t) => (host, signal) => { const asked = keyAgainAt(t.input, t.screen)(host, signal); t.type(); return asked }

test('a machine makes its own key once for each host with the ssh-keygen found on PATH, an Ed25519 pair with no passphrase and a comment that names nothing of the person or the machine', async () => {
  const p = place()
  try {
    const first = await machineKey({ host: HOST, env: p.env, system: 'darwin' })
    assert.equal(first.why, undefined, first.why)
    const [run] = p.runs()
    const at = keyPlace(HOST)
    assert.deepEqual(run.args.slice(0, -1), ['-q', '-t', 'ed25519', '-N', '', '-C', KEY_COMMENT, '-f'])
    assert.equal(path.dirname(path.dirname(run.args.at(-1))), path.dirname(at.dir), 'made in a folder beside where it is kept, then moved into place')
    assert.equal(run.stdinClosed, true, 'nothing it could ask is ever answered')
    assert.ok(!KEY_COMMENT.includes(os.hostname().replace(/\.local$/, '')) && !KEY_COMMENT.includes(os.userInfo().username), 'the comment names neither this machine nor its user')
    assert.equal(first.key, fs.readFileSync(at.pub, 'utf8').trim(), 'the public half is the one line of the .pub file')
    assert.equal(first.fingerprint, sha256(first.key))
    assert.ok(at.dir.startsWith(path.join(p.config, 'atelier') + path.sep), 'kept in atelier\'s own folder beside its sign-in')
    assert.ok(!fs.existsSync(path.join(p.home, '.ssh')), 'nothing under the home\'s .ssh')
    assert.deepEqual(await machineKey({ host: HOST, env: p.env, system: 'darwin' }), first, 'kept: the second ask makes nothing')
    assert.equal(p.runs().length, 1)
    assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), first)
    const other = await machineKey({ host: OTHER, env: p.env, system: 'darwin' })
    assert.notEqual(other.key, first.key, 'another host has a key of its own')
    assert.equal(p.runs().length, 2)
    assert.deepEqual(under(path.dirname(at.dir)).filter((f) => !f.includes(path.sep)).length, 2, 'one folder for each host and nothing left beside them')
  } finally { p.end() }
})

test('the key is kept readable by its user alone, and a key or a folder of it another user could read is refused, nothing made and nothing to send', { skip: !POSIX }, async () => {
  const p = place()
  try {
    await machineKey({ host: HOST, env: p.env, system: 'darwin' })
    const at = keyPlace(HOST)
    assert.equal(modeOf(path.dirname(at.dir)), 0o700)
    assert.equal(modeOf(at.dir), 0o700)
    assert.equal(modeOf(at.file), 0o600)
    for (const [open, mode] of [[path.dirname(at.dir), 0o755], [at.dir, 0o750], [at.file, 0o644]]) {
      fs.chmodSync(open, mode)
      const r = await machineKey({ host: HOST, env: p.env, system: 'darwin' })
      assert.deepEqual(r, { why: KEY_SAYS.open(open) }, open)
      assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), { why: KEY_SAYS.open(open) })
      fs.chmodSync(open, open === at.file ? 0o600 : 0o700)
    }
    assert.equal(p.runs().length, 1, 'a key found open is never replaced by itself')
    p.replan({ privateMode: 0o644 })
    const made = await machineKey({ host: OTHER, env: p.env, system: 'darwin' })
    assert.match(made.why ?? '', /another user could read/, 'a key made open is refused as it is made')
    assert.equal(fs.existsSync(keyPlace(OTHER).dir), false, 'and not kept')
  } finally { p.end() }
})

test('with no ssh-keygen on PATH nothing is made and one sentence says what to install or switch on', async () => {
  const p = place()
  try {
    for (const system of MACHINE_SYSTEMS) {
      const r = await machineKey({ host: HOST, env: { ...p.env, PATH: path.join(p.top, 'nothing-here') }, system })
      assert.deepEqual(r, { why: KEY_SAYS.noKeygen(system) })
      assert.ok(!r.why.includes('\n'), 'one line')
    }
    assert.match(KEY_SAYS.noKeygen('darwin'), /ssh-keygen/)
    assert.match(KEY_SAYS.noKeygen('win32'), /OpenSSH Client/)
    assert.equal(p.runs().length, 0)
    assert.deepEqual(under(path.join(p.config, 'atelier')), [], 'not even its folder is made')
  } finally { p.end() }
})

test('a public half that is not one line of an Ed25519 key in base64 within its bound is refused before it can leave, and nothing is kept', async () => {
  const raw = crypto.randomBytes(32), good = publicLine(raw)
  const blob = blobOf(good)
  const bad = {
    'two lines': `${good}\n${good}`,
    'another type': good.replace('ssh-ed25519 ', 'ssh-rsa '),
    'not base64': good.replace(/ \S+ /, ' not*base64 '),
    'a blob of another type': `ssh-ed25519 ${Buffer.concat([blob.subarray(0, 4), Buffer.from('ssh-ed25518'), blob.subarray(15)]).toString('base64')} atelier`,
    'a key of 31 bytes': publicLine(raw.subarray(0, 31)),
    'bytes past the key': `ssh-ed25519 ${Buffer.concat([blob, Buffer.from([0])]).toString('base64')} atelier`,
    'past its bound': publicLine(raw, 'a'.repeat(MACHINE_KEY_LINE_CHARS)),
    'a comment naming someone': publicLine(raw, 'someone@a-laptop'),
  }
  assert.equal(keyLineOf(good), good)
  assert.equal(keyLineOf(`${good}\n`), good, 'the line ending of the file is not part of it')
  for (const [why, line] of Object.entries(bad)) assert.equal(keyLineOf(line), null, why)
  const p = place()
  try {
    for (const [why, line] of Object.entries(bad)) {
      p.replan({ pub: line })
      assert.deepEqual(await machineKey({ host: HOST, env: p.env, system: 'darwin' }), { why: KEY_SAYS.notAKey }, why)
    }
    p.replan({ fails: true })
    assert.deepEqual(await machineKey({ host: HOST, env: p.env, system: 'darwin' }), { why: KEY_SAYS.notMade })
    assert.deepEqual(under(path.dirname(keyPlace(HOST).dir)), [], 'nothing kept and nothing left half made')
  } finally { p.end() }
})

test('an ssh-keygen that does not answer within its bound is stopped and nothing is kept', async () => {
  const p = place({ slow: true })
  try {
    assert.deepEqual(await within(machineKey({ host: HOST, env: p.env, system: 'darwin', ms: 200 }), 'a key that never comes'), { why: KEY_SAYS.notMade })
    assert.deepEqual(under(path.dirname(keyPlace(HOST).dir)), [])
  } finally { p.end() }
})

test('two runs making the key at once keep one key, and both answer it', async () => {
  const p = place()
  try {
    const [a, b] = await Promise.all([machineKey({ host: HOST, env: p.env, system: 'darwin' }), machineKey({ host: HOST, env: p.env, system: 'darwin' })])
    assert.equal(a.why ?? b.why, undefined)
    assert.deepEqual(a, b)
    assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), a)
    assert.deepEqual(under(path.dirname(keyPlace(HOST).dir)).filter((f) => !f.includes(path.sep)), [path.basename(keyPlace(HOST).dir)], 'nothing left beside it')
  } finally { p.end() }
})

test('the line activation carries the machine\'s name and its public half as one line, and the fingerprint is SHA256 and the key\'s digest in base64 with no padding', () => {
  const line = publicLine(crypto.randomBytes(32))
  assert.deepEqual(lineActivation({ machine: 'studio', key: line }), { machine: 'studio', line: true, key: line })
  assert.equal(KEY_TYPE, 'ssh-ed25519')
  assert.equal(fingerprintOf(line), sha256(line))
  assert.match(fingerprintOf(line), /^SHA256:[A-Za-z0-9+/]{43}$/)
  assert.throws(() => lineActivation({ machine: 'studio', key: `${line}\nmore` }), 'a line that is no key never goes into one')
})

test('a new key is made only by her act at a terminal: the host\'s name typed makes it and says her computer asks her to approve this computer again, and anything else makes nothing', async () => {
  const p = place()
  try {
    const name = 'portal.example.com', none = await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(terminal([name])) })
    assert.deepEqual(none, { why: KEY_SAYS.none(name) }, 'with no key kept nothing is made')
    assert.equal(p.runs().length, 0)
    const first = await machineKey({ host: HOST, env: p.env, system: 'darwin' })
    for (const [t, why] of [[terminal(['yes']), KEY_SAYS.otherWord(name)], [terminal(['']), KEY_SAYS.notConfirmed], [terminal([], { end: true }), KEY_SAYS.notConfirmed],
      [terminal([name], { tty: false }), KEY_SAYS.notConfirmed]]) {
      assert.deepEqual(await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(t) }), { why })
      assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), first, 'the key kept is untouched')
    }
    const asked = terminal([` ${name.toUpperCase()} `])
    const again = await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(asked) })
    assert.equal(asked.shown(), KEY_SAYS.question(name), 'what is about to happen is said before the word is asked')
    assert.match(KEY_SAYS.question(name), /approve this computer again/)
    assert.notEqual(again.key, first.key)
    assert.equal(again.said, KEY_SAYS.madeAgain(again.fingerprint))
    assert.match(again.said, /approve this computer again/)
    assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), { key: again.key, fingerprint: again.fingerprint })
    assert.equal(p.runs().length, 2)
    p.replan({ fails: true })
    assert.deepEqual(await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(terminal([name])) }), { why: KEY_SAYS.notMade })
    assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), { key: again.key, fingerprint: again.fingerprint }, 'a new key not made leaves the one kept')
  } finally { p.end() }
})

test('a key or its folder found open to another user is mended by her act alone: atelier connect key again closes the folder and makes a new key, and no other key is made under an open folder', { skip: !POSIX }, async () => {
  const p = place()
  try {
    const name = 'portal.example.com', at = keyPlace(HOST)
    let was = await machineKey({ host: HOST, env: p.env, system: 'darwin' })
    for (const [open, mode] of [[at.base, 0o755], [at.dir, 0o750], [at.file, 0o644]]) {
      fs.chmodSync(open, mode)
      assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), { why: KEY_SAYS.open(open) }, open)
      if (open === at.base) {
        assert.deepEqual(keptKey({ host: OTHER, system: 'darwin' }), { why: KEY_SAYS.open(at.base) }, 'every host\'s key is in that folder')
        assert.deepEqual(await machineKey({ host: OTHER, env: p.env, system: 'darwin' }), { why: KEY_SAYS.open(at.base) }, 'and none is made there')
      }
      const again = await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(terminal([name])) })
      assert.equal(again.why, undefined, again.why)
      assert.notEqual(again.key, was.key)
      assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), { key: again.key, fingerprint: again.fingerprint })
      assert.deepEqual([modeOf(at.base), modeOf(at.dir), modeOf(at.file)], [0o700, 0o700, 0o600])
      was = again
    }
    assert.equal(fs.existsSync(keyPlace(OTHER).dir), false)
  } finally { p.end() }
})

test('a new key that cannot be put in place leaves the one kept whole and says nothing was made', async () => {
  const p = place()
  try {
    const name = 'portal.example.com', first = await machineKey({ host: HOST, env: p.env, system: 'darwin' }), at = keyPlace(HOST)
    const blocked = fs.readdirSync(at.base).length
    for (const f of fs.readdirSync(at.base)) assert.ok(!f.startsWith('.'), f)
    const aside = path.join(at.base, `.old-${path.basename(at.dir)}-${process.pid}`)
    fs.mkdirSync(path.join(aside, 'in-the-way'), { recursive: true })
    assert.deepEqual(await keyAgain({ host: HOST, env: p.env, system: 'darwin', confirm: confirmAt(terminal([name])) }), { why: KEY_SAYS.notMade })
    assert.deepEqual(keptKey({ host: HOST, system: 'darwin' }), first)
    assert.equal(fs.readdirSync(at.base).length, blocked + 1, 'nothing of the new key left beside it')
  } finally { p.end() }
})

/* atelier itself, run as a person runs it: → { code, out, err }. */
function atelier(args, env, input = '') {
  const run = spawn(process.execPath, [CLI, ...args], { env, stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = ''
  run.stdout.on('data', (d) => { out += d })
  run.stderr.on('data', (d) => { err += d })
  run.stdin.end(input)
  const ended = within(new Promise((r) => run.on('exit', (code) => r({ code, out, err }))), `atelier ${args.join(' ')}`)
  ended.catch(() => run.kill())
  return ended
}

test('atelier connect key again with no terminal makes nothing, atelier connect key shows the key kept, and atelier connect itself never runs ssh-keygen', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const p = place()
  const host = await machineHost({ key: FIXTURE.publicKey })
  const env = { ...process.env, ...p.env, XDG_CONFIG_HOME: p.config, ATELIER_HOST: '', CLAUDE_CONFIG_DIR: path.join(p.top, 'claude') }
  fs.mkdirSync(path.join(p.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(p.config, 'atelier', 'credentials'), JSON.stringify({ [host.url]: { session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } } }), { mode: 0o600 })
  const run = spawn(process.execPath, [CLI, 'connect', '--host', host.url], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  const ended = new Promise((r) => run.on('exit', (code) => r(code)))
  try {
    await host.open()
    assert.equal(spawnSync(process.execPath, [CLI, 'connect', 'off', '--host', host.url], { env, encoding: 'utf8' }).status, 0)
    assert.equal(await within(ended, 'atelier connect ended'), 0)
    assert.equal(p.runs().length, 0, 'today\'s atelier connect runs no ssh-keygen')
    assert.ok(!fs.existsSync(path.dirname(keyPlace(host.url).dir)), 'and makes no key')
    const shown = await atelier(['connect', 'key', '--host', host.url], env)
    assert.equal(shown.code, 0, shown.err)
    assert.equal(shown.out.trim(), KEY_SAYS.none(new URL(host.url).host))
    const r = await atelier(['connect', 'key', 'again', '--host', host.url], env, `${new URL(host.url).host}\n`)
    assert.equal(r.code, 1, r.err)
    assert.equal(r.err.trim(), `atelier connect: ${KEY_SAYS.againAtTerminal}`)
    for (const skip of ['--yes', '--force']) assert.notEqual((await atelier(['connect', 'key', 'again', skip, '--host', host.url], env)).code, 0, skip)
    process.env.XDG_CONFIG_HOME = p.config
    const made = await machineKey({ host: host.url, env: p.env, system: process.platform })
    const kept = await atelier(['connect', 'key', '--host', host.url], env)
    assert.equal(kept.out.trim(), KEY_SAYS.kept(new URL(host.url).host, made.fingerprint))
    assert.equal(p.runs().length, 1, 'showing the key makes none')
  } finally { run.kill(); await host.close(); p.end() }
})
