// The sealed line on a real Windows, with the system's own ssh.exe: the config this program writes, the relay and the
// agent of this computer's key at named pipes, and the run's door there. The computer's end is the system's sshd.exe on
// 127.0.0.1, run as this user with a config and a host key made here, whatever it then does with the sign-in. Every key and
// folder is made here and removed. No other system can answer any of it, so everywhere else it is skipped.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { keyAgent, keyOfSeed } from '../connect-agent.js'
import { isPipe } from '../connect-endpoint.js'
import { toolOn } from '../connect-home.js'
import { keptIn } from '../connect-kept.js'
import { holdLine } from '../connect-line.js'
import { LINE_ALIAS, linePlace, sshArgs, sshConfig, sshEnv } from '../connect-ssh.js'
import { workspaceSession, WORKSPACE_SAYS } from '../connect-workspace.js'
import { answers, appHolds, askRun, openDoor, readState } from '../connect-state.js'
import { lineKeyOf, LINE_USER, MACHINES_DOOR_PATH } from '../machine-line.js'
import { machinesDoor, vouchOf, LINE_SESSION } from './machine-door.js'
import { OURS, OURS_PEM, PERSON } from './connect-world.js'
import { freePort } from './helpers.js'

const SKIP = process.platform === 'win32' ? false : 'only Windows has an ssh.exe and named pipes'
const RAN_MS = 90_000, SEEN_MS = 60_000, HOST = '127.0.0.1'
const SYSTEM = '*S-1-5-18', ADMINISTRATORS = '*S-1-5-32-544'
const tool = (name) => toolOn(process.env, 'win32', { win32: name })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const seen = async (what, is) => { for (const end = Date.now() + SEEN_MS; !(await is()); await wait(50)) assert.ok(Date.now() < end, `${what} was not seen`) }
/* `file` run to its end: → { code, err }, never a throw. */
const ran = (file, args, options = {}) => new Promise((done) => {
  execFile(file, args, { timeout: RAN_MS, windowsHide: true, encoding: 'utf8', ...options }, (e, _out, err) => done({ code: e ? e.code ?? null : 0, err }))
})

let TOP, PEER
/* The system's sshd on a port of its own, taking this user by the key in `keys`: → { port, hostKey, keys, log(), stop() }. */
async function peer() {
  const at = (name) => path.join(TOP, name), slashes = (p) => p.replaceAll('\\', '/'), port = await freePort()
  const sshd = tool('sshd.exe'), icacls = path.join(process.env.SystemRoot, 'System32', 'icacls.exe')
  assert.ok(sshd, 'this Windows has no sshd.exe to stand as the computer')
  assert.equal((await ran(tool('ssh-keygen.exe'), ['-q', '-t', 'ed25519', '-N', '', '-f', at('host_key')])).code, 0)
  // sshd refuses a host key others may read
  await ran(icacls, [at('host_key'), '/reset'])
  await ran(icacls, [at('host_key'), '/inheritance:r', '/grant', `${SYSTEM}:F`, '/grant', `${ADMINISTRATORS}:F`])
  await ran(icacls, [at('host_key'), '/setowner', ADMINISTRATORS])
  fs.writeFileSync(at('keys'), '')
  fs.writeFileSync(at('sshd_config'), [`Port ${port}`, `ListenAddress ${HOST}`, `HostKey "${slashes(at('host_key'))}"`, `AuthorizedKeysFile "${slashes(at('keys'))}"`, `PidFile "${slashes(at('pid'))}"`,
    'PubkeyAuthentication yes', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no', 'StrictModes no', 'LogLevel DEBUG3', ''].join('\n'))
  const child = spawn(sshd, ['-D', '-f', at('sshd_config'), '-E', at('log')], { stdio: 'ignore', windowsHide: true })
  child.on('error', () => {})
  const greets = () => new Promise((done) => { const c = net.connect(port, HOST); c.on('error', () => done(false)).once('data', () => { c.destroy(); done(true) }) })
  await seen('the sshd standing', greets)
  const log = () => { try { return fs.readFileSync(at('log'), 'utf8') } catch { return 'no log' } }
  return { port, hostKey: lineKeyOf(fs.readFileSync(at('host_key.pub'), 'utf8')), keys: at('keys'), log, stop: () => child.kill() }
}

before(async () => {
  if (SKIP) return
  TOP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier line ')))
  process.env.XDG_CONFIG_HOME = path.join(TOP, 'config')
})
after(() => {
  if (SKIP) return
  PEER?.stop()
  try { fs.rmSync(TOP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) } catch {}
})

test("ssh.exe is the one in the system's own folder, and the config this program writes starts its ProxyCommand with every word whole", { skip: SKIP }, async () => {
  const ssh = tool('ssh.exe'), dir = path.join(TOP, 'a folder'), recorder = path.join(dir, 'recorder.mjs'), config = path.join(dir, 'config')
  assert.equal(ssh?.toLowerCase(), path.join(process.env.SystemRoot, 'System32', 'OpenSSH', 'ssh.exe').toLowerCase())
  fs.mkdirSync(dir)
  fs.copyFileSync(path.join(import.meta.dirname, '..', 'windows', 'probes', '1-recorder.mjs'), recorder)
  const words = ['first', 'two words', 'C:\\a folder\\two', 'C:\\a folder\\', "it's 100%", 'say "hi"', '\\\\.\\pipe\\atelier-0', 'last']
  fs.writeFileSync(config, sshConfig({ identity: path.join(dir, 'no key'), knownHosts: path.join(dir, 'no hosts'), proxy: [process.execPath, recorder, ...words] }))
  const r = await ran(ssh, sshArgs(config, 'nothing'), { env: sshEnv(process.env, 'win32') }), at = path.join(dir, 'seen.json')
  assert.ok(fs.existsSync(at), `ssh.exe started nothing: ${r.code} ${r.err}`)
  assert.deepEqual(JSON.parse(fs.readFileSync(at, 'utf8')).words, words)
})

test("the run's door is a pipe that says nothing to whoever connects and holds its token in no name, and a program that knows the token finds the run there", { skip: SKIP }, async () => {
  const door = await openDoor(), said = []
  try {
    assert.deepEqual([isPipe(door.door), door.folder, door.door.includes(door.token)], [true, null, false])
    const c = net.connect(door.door)
    c.on('error', () => {})
    c.on('data', (d) => said.push(d))
    await wait(1500)
    assert.deepEqual(said, [], 'nothing said')
    assert.equal(await answers(door), true, 'found beside one that says nothing')
    assert.equal(await answers({ ...door, token: 'f00d'.repeat(6) }), false, 'another token')
    c.destroy()
  } finally { door.close() }
  assert.equal(await answers(door), false, 'gone with the run')
})

test("ssh.exe goes to the agent of this computer's key at the pipe the config names, and signs in by its signature", { skip: SKIP }, async () => {
  PEER ??= await peer()
  const key = keyOfSeed(crypto.randomBytes(32), 'atelier'), at = (name) => path.join(TOP, `agent ${name}`)
  let asked = 0
  const agent = keyAgent({ own: () => { asked++; return key }, folder: null, link: null })
  // stands where the relay stands: ssh's bytes to the peer and back
  fs.writeFileSync(at('through.mjs'), `import net from 'node:net'\nconst c = net.connect(${PEER.port}, '${HOST}')\nc.on('close', () => process.exit(0)).on('error', () => process.exit(1))\nprocess.stdin.pipe(c)\nc.pipe(process.stdout)\n`)
  fs.writeFileSync(at('key.pub'), `${key.key}\n`)
  fs.writeFileSync(at('known'), `${LINE_ALIAS} ${PEER.hostKey}\n`)
  fs.writeFileSync(PEER.keys, `${key.key}\n`)
  await agent.hold()
  const first = agent.at
  try {
    fs.writeFileSync(at('config'), sshConfig({ identity: at('key.pub'), agent: agent.at, knownHosts: at('known'), proxy: [process.execPath, at('through.mjs')] })
      .replace(`User ${LINE_USER}`, `User ${os.userInfo().username}`).replace('LogLevel ERROR', 'LogLevel DEBUG3'))
    const r = await ran(tool('ssh.exe'), sshArgs(at('config'), 'exit'), { env: sshEnv(process.env, 'win32') }), told = `${r.code}\n${r.err}\nthe sshd: ${PEER.log().split('\n').slice(-40).join('\n')}`
    assert.ok(asked > 0, `it never asked the agent: ${told}`)
    // one signature for the one sign-in it was held for lets the agent go
    const gone = await new Promise((done) => { const c = net.connect(first); c.on('error', () => done(true)).once('connect', () => { c.destroy(); done(false) }) })
    assert.ok(gone, `it asked the agent ${asked} times and never for a signature: ${told}`)
    await agent.hold()
    assert.notEqual(agent.at, first, 'the next sign-in is at another name')
  } finally { await agent.end() }
})

test("a run whose key and sign-in the app keeps opens the line on Windows: ssh.exe goes through the relay's pipe to the door, takes the vouched key and asks the agent, and another program of hers reaches the run", { skip: SKIP }, async () => {
  PEER ??= await peer()
  const door = await machinesDoor({ key: OURS_PEM }), held = new Map(), said = [], ac = new AbortController()
  const store = { get: async (k) => held.get(k) ?? null, put: async (k, v) => { held.set(k, Buffer.from(v)) }, forget: async (k) => { held.delete(k) } }
  const { kept, why } = await keptIn({ store, host: door.url, system: 'win32', say: (t) => said.push(t), asks: async () => true })
  assert.equal(why, undefined)
  assert.equal((await kept.make()).why, undefined)
  let asked = 0
  const own = () => { asked++; return kept.own() }
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON, name: 'a Windows computer', system: 'win32', home: TOP,
    kept: { ...kept, own }, asked: async (a) => ({ heard: a.ask }), say: (t) => said.push(t), signal: ac.signal, env: process.env })
  let far = null
  try {
    await door.open()
    const running = readState()[door.url].running
    assert.deepEqual([isPipe(running.door), isPipe(running.work), await answers(running)], [true, true, true])
    assert.deepEqual(await askRun(door.url, { ask: 'given' }), { heard: 'given' }, 'another program of hers is answered')
    assert.deepEqual(await workspaceSession({ host: door.url, person: PERSON, name: 'x' }), { err: WORKSPACE_SAYS.notByApp }, 'a session from her terminal is refused in one sentence')
    const joined = door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: 'computer:1a2b3c4d5e6f7a8b', hostKey: PEER.hostKey }), undefined, { raw: true })
    let end = null
    await seen('the pipe dialled', async () => (end ??= await joined.dialled().catch(() => null)) !== null).catch((e) => { throw new Error(`${e.message}; said: ${said.join(' | ')}`) })
    // nothing of the computer reached ssh.exe yet, so it asked the agent nothing
    const before = asked
    far = net.connect(PEER.port, HOST)
    far.on('error', () => {})
    end.on('error', () => {})
    const up = []
    end.on('data', (d) => up.push(d))
    end.pipe(far)
    far.pipe(end)
    await seen('ssh.exe greeting the computer', () => Buffer.concat(up).toString('latin1').startsWith('SSH-2.0-'))
    await seen('ssh.exe asking the agent', () => asked > before).catch((e) => { throw new Error(`${e.message}; said: ${said.join(' | ')}; the sshd: ${PEER.log().slice(-1500)}`) })
    ac.abort()
    await done
    assert.equal(await answers(running), false, 'the door gone with the run')
    await seen('the files of the joining gone', () => !fs.existsSync(linePlace(door.url)) || fs.readdirSync(linePlace(door.url)).length === 0)
  } finally { ac.abort(); await done; far?.destroy(); appHolds(null); await door.close() }
})
