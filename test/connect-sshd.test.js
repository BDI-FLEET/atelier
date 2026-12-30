// This Mac's own sshd for the session road (connect-sshd.js): macOS's /usr/sbin/sshd started as the person running the
// tests, with the program's own settings, on 127.0.0.1 alone, on a port the program picks, its settings, host key and
// authorized file in a folder of the system's temporary folder, ended in the same test with its port shown closed, also
// when the test fails. Nothing touches Remote Login, launchd, /etc/ssh, her ~/.ssh or her real ~/.config/atelier: every
// key is made at run time in the test's own folder, and ssh runs with no config file of hers. Skipped where macOS's own
// sshd, ssh and ssh-keygen are not there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { startSshd, sessionRoad, sessionPlace, isOurSshd, SSHD } from '../connect-sshd.js'
import { lineKeyOf } from '../machine-line.js'
import { RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_COMMAND_CHARS, SAID_WHY_CHARS, MACHINE_STREAM_CHUNK_BYTES, MACHINE_STREAM_WINDOW_BYTES, MACHINE_STREAMS, MACHINE_SESSION_STILL_MS } from '../limits.js'
import { within } from './connect-host.js'
import { sessionWord } from '../machine-session.js'
import { RUN_SAYS, RUN_REFUSED_SAYS } from '../machine.js'
import { changeAs, changeEntry, runSwitchedOn, openDoor, WORK_SOCKET } from '../connect-state.js'
import { runGiving } from '../connect-run.js'
import { TUNNEL_SAYS } from '../connect-tunnel.js'

const READY = process.platform === 'darwin' && [SSHD, '/usr/bin/ssh', '/usr/bin/ssh-keygen'].every((p) => fs.existsSync(p))
const SKIP = READY ? false : "macOS's own sshd, ssh and ssh-keygen alone"
const PERSON = 'person:7f3a2c9d1e4b6a80', HOST = 'http://127.0.0.1:9'
const waitFor = (what, holds) => within((async () => { while (!(await holds())) await new Promise((r) => setTimeout(r, 20)) })(), what)

/* A folder of the system's temporary folder, every folder above it as sshd's StrictModes asks: the user's own temporary folder. */
const tempTop = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-sshd-')))
/* A key pair made now by the system's ssh-keygen in `dir`: its private file and its public line. */
function keyPair(dir, name) {
  const file = path.join(dir, name)
  assert.equal(spawnSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', file]).status, 0)
  return { file, pub: lineKeyOf(fs.readFileSync(`${file}.pub`, 'utf8')) }
}
/* The system's ssh's arguments to the loopback port with `key`, holding the host key shown alone, no config file, no agent. */
function sshArgs({ port, key, hostKey, dir, word, more = [] }) {
  const known = path.join(dir, `known-${port}`)
  fs.writeFileSync(known, `atelier-session ${hostKey}\n`)
  return ['-F', '/dev/null', '-i', key, '-o', 'IdentitiesOnly=yes', '-o', 'IdentityAgent=none', '-o', 'BatchMode=yes', '-o', `UserKnownHostsFile=${known}`,
    '-o', 'GlobalKnownHostsFile=/dev/null', '-o', 'HostKeyAlias=atelier-session', '-o', 'StrictHostKeyChecking=yes', '-o', 'UpdateHostKeys=no', '-o', 'ConnectTimeout=10', '-p', String(port), ...more,
    `${os.userInfo().username}@127.0.0.1`, word]
}
const sshTo = (o) => spawnSync('/usr/bin/ssh', sshArgs(o), { encoding: 'utf8', timeout: 20_000, env: { PATH: '/usr/bin:/bin' } })
/* The same, the test's own process left free meanwhile, so a door of its own answers: → { stdout, stderr }. */
const sshToFree = (o) => new Promise((done) => {
  const c = spawn('/usr/bin/ssh', sshArgs(o), { env: { PATH: '/usr/bin:/bin' }, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdout = '', stderr = ''
  c.stdout.on('data', (d) => { stdout += d })
  c.stderr.on('data', (d) => { stderr += d })
  const t = setTimeout(() => c.kill(), 20_000)
  c.once('close', () => { clearTimeout(t); done({ stdout, stderr }) })
})
const portOpen = (port) => new Promise((done) => {
  const s = net.connect(port, '127.0.0.1')
  s.once('connect', () => { s.destroy(); done(true) })
  s.once('error', () => done(false))
})
const freePort = () => new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)) }) })
const BOUNDS = Object.freeze({ runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, commandChars: RUN_COMMAND_CHARS, whyChars: SAID_WHY_CHARS })
const computerEnd = (key) => ({ key, chunkBytes: MACHINE_STREAM_CHUNK_BYTES, windowBytes: MACHINE_STREAM_WINDOW_BYTES, streams: MACHINE_STREAMS })

test("this Mac's own sshd takes the computer's key alone, runs nothing but its forced command, refuses a second key, and once ended its port is closed", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config')
  process.env.XDG_CONFIG_HOME = config
  let sshd = null
  try {
    const computer = keyPair(top, 'computer'), stranger = keyPair(top, 'stranger'), wrapper = path.join(top, 'wrapper.sh')
    fs.writeFileSync(wrapper, '#!/bin/sh\nprintf "forced:%s" "$SSH_ORIGINAL_COMMAND"\n', { mode: 0o700 })
    sshd = await startSshd({ key: computer.pub, run: { host: HOST, person: PERSON, token: 'tok', bounds: BOUNDS }, command: ['/bin/sh', wrapper] })
    assert.equal(sshd.why, undefined, sshd.why)
    const hostKey = lineKeyOf(fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8'))
    assert.ok(await portOpen(sshd.port), 'it listens on its loopback port')
    const ran = sshTo({ port: sshd.port, key: computer.file, hostKey, dir: top, word: 'echo-me' })
    assert.equal(ran.stdout, 'forced:echo-me', ran.stderr)
    const shell = sshTo({ port: sshd.port, key: computer.file, hostKey, dir: top, word: 'id', more: ['-tt'] })
    assert.ok(!/uid=/.test(shell.stdout) && /PTY allocation request failed|^forced:id$/.test(`${shell.stderr}${shell.stdout.replace(/\r/g, '')}`), `no terminal, and no command but the forced one: ${shell.stderr}`)
    const refused = sshTo({ port: sshd.port, key: stranger.file, hostKey, dir: top, word: 'must-not-run' })
    assert.notEqual(refused.status, 0)
    assert.ok(!refused.stdout.includes('forced'), 'a second key runs nothing')
    assert.match(refused.stderr, /Permission denied/)
    const listed = fs.readFileSync(sessionPlace(HOST).authorized, 'utf8').trim().split('\n')
    assert.deepEqual(listed.map((l) => l.split(' ').slice(-2).join(' ')), [computer.pub], 'one key authorized, the computer\'s')
    assert.ok(listed[0].startsWith('restrict,command="'), 'restricted and forced')
    const port = sshd.port
    await sshd.stop()
    sshd = null
    assert.equal(await portOpen(port), false, 'its port is closed once it ended')
    assert.equal(fs.existsSync(sessionPlace(HOST).authorized), false, 'its authorized file goes with it')
  } finally {
    const port = sshd?.port
    await sshd?.stop()
    if (port) assert.equal(await portOpen(port), false)
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("two lines held at once, to two hosts, each keep their own authorized key, record and settings, and the end of one removes its own files alone", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), other = 'http://127.0.0.2:9'
  process.env.XDG_CONFIG_HOME = config
  const started = []
  try {
    const hostKey = () => lineKeyOf(fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8'))
    const startFor = async (host, name) => {
      const key = keyPair(top, name), wrapper = path.join(top, `${name}.sh`)
      fs.writeFileSync(wrapper, `#!/bin/sh\nprintf "${name}:%s" "$SSH_ORIGINAL_COMMAND"\n`, { mode: 0o700 })
      const sshd = await startSshd({ key: key.pub, run: { host, person: PERSON, token: name, bounds: BOUNDS }, command: ['/bin/sh', wrapper] })
      assert.equal(sshd.why, undefined, sshd.why)
      started.push(sshd)
      return { key, sshd }
    }
    const live = await startFor(HOST, 'live'), copy = await startFor(other, 'copy')
    assert.notEqual(sessionPlace(HOST).authorized, sessionPlace(other).authorized)
    assert.ok(fs.readFileSync(sessionPlace(HOST).authorized, 'utf8').trim().endsWith(live.key.pub), "the first host's authorized file still names its own computer's key")
    assert.ok(fs.readFileSync(sessionPlace(other).authorized, 'utf8').trim().endsWith(copy.key.pub))
    assert.equal(JSON.parse(fs.readFileSync(sessionPlace(HOST).run, 'utf8')).token, 'live', "the first host's record is still its own")
    assert.equal(sshTo({ port: live.sshd.port, key: live.key.file, hostKey: hostKey(), dir: top, word: 'echo-me' }).stdout, 'live:echo-me', "the first host's sshd still runs its own forced command")
    for (const dir of [sessionPlace(HOST).hostFolder, sessionPlace(other).hostFolder]) assert.equal(fs.statSync(dir).mode & 0o777, 0o700, 'each host folder its owner\'s alone')
    await live.sshd.stop()
    assert.equal(fs.existsSync(sessionPlace(HOST).authorized), false, 'the first host\'s authorized file goes with its end')
    assert.ok(fs.existsSync(sessionPlace(other).authorized) && fs.existsSync(sessionPlace(other).run), 'the other host\'s files stay while it runs')
    assert.equal(sshTo({ port: copy.sshd.port, key: copy.key.file, hostKey: hostKey(), dir: top, word: 'echo-me' }).stdout, 'copy:echo-me')
  } finally {
    for (const s of started) { await s.stop(); assert.equal(await portOpen(s.port), false, 'its port closed') }
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test('a pid file is taken as a leftover sshd of ours only where its command line is sshd started on that host\'s own settings file, never another program, another host\'s file or a longer name', () => {
  const sshd = '/usr/sbin/sshd', conf = '/Users/ana/.config/atelier/session/example.com/sshd.conf'
  assert.equal(isOurSshd(`sshd: ${sshd} -D -e -f ${conf} [listener] 0 of 2-2 startups`, { sshd, conf }), true)
  assert.equal(isOurSshd(`sshd: ${sshd} -D -e -f ${path.dirname(conf)}/s f   `, { sshd, conf }), true, 'its name cut short in the room of its arguments, as ps shows it')
  assert.equal(isOurSshd(`${sshd} -D -e -f ${conf}\n`, { sshd, conf }), true, 'as it starts, before it names itself')
  for (const other of ['', '/bin/sleep 30', `/usr/bin/vim ${conf}`, `sshd: ${sshd} -D -e -f ${path.dirname(conf)}2/sshd.conf [listener] 0 of 2-2 startups`, `${sshd} -D -e -f ${conf}2`,
    `sshd: ${sshd} -D -e -f /Users/ana/.config/atelier/session/other.com/sshd.conf [listener] 0 of 2-2 startups`, `sshd-session: ana [priv]`, `/opt/evil/sshd -D -e -f ${conf}`])
    assert.equal(isOurSshd(other, { sshd, conf }), false, other)
})

test("a leftover sshd of an earlier start for that host is ended before the next start writes anything, and a pid file naming any other process leaves it alone", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config')
  process.env.XDG_CONFIG_HOME = config
  const started = [], other = spawn('/bin/sleep', ['60'], { stdio: 'ignore' })
  try {
    const computer = keyPair(top, 'computer'), wrapper = path.join(top, 'wrapper.sh')
    fs.writeFileSync(wrapper, '#!/bin/sh\nprintf "forced:%s" "$SSH_ORIGINAL_COMMAND"\n', { mode: 0o700 })
    const start = async () => {
      const s = await startSshd({ key: computer.pub, run: { host: HOST, person: PERSON, token: 'tok', bounds: BOUNDS }, command: ['/bin/sh', wrapper] })
      assert.equal(s.why, undefined, s.why)
      started.push(s)
      return s
    }
    const left = await start()
    assert.equal(fs.statSync(sessionPlace(HOST).pid).mode & 0o777, 0o600, 'its pid file its owner\'s alone')
    const next = await start()
    assert.equal(await portOpen(left.port), false, 'the leftover ended')
    assert.ok(await portOpen(next.port), 'the next one listens')
    assert.equal(fs.readFileSync(sessionPlace(HOST).pid, 'utf8').trim(), String(next.pid ?? ''), 'the pid file names the one running now')
    await next.stop()
    assert.equal(fs.existsSync(sessionPlace(HOST).pid), false, 'its pid file goes at its end')
    fs.writeFileSync(sessionPlace(HOST).pid, `${other.pid}\n`, { mode: 0o600 })
    await start()
    assert.equal(other.exitCode === null && other.signalCode === null, true, 'a process that is not our sshd is never ended')
  } finally {
    for (const s of started) { await s.stop(); assert.equal(await portOpen(s.port), false, 'its port closed') }
    other.kill('SIGTERM')
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("this Mac's own sshd listens only while a joining whose computer carried its key stands and her whole computer is given, and its port closes at her pause and once the joining ended", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home')
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  let given = false
  const ports = new Set()
  const runs = { canWhole: () => given, boundsNow: () => BOUNDS }
  const road = sessionRoad({ host: HOST, person: PERSON, token: () => 'tok', system: 'darwin', home, env: { PATH: '/usr/bin:/bin' }, runs, report: () => {} })
  const opened = async () => { const p = road.port(); if (p) ports.add(p); return p !== null && portOpen(p) }
  const allClosed = async () => (await Promise.all([...ports].map(portOpen))).every((open) => !open)
  try {
    const computer = keyPair(top, 'computer'), j = { send: () => {} }, j2 = { send: () => {} }
    assert.equal(await road.joined(j, computerEnd(computer.pub)), null, 'no end of the road while her whole computer is not given')
    assert.equal(road.port(), null, 'and no sshd')
    given = true
    const own = await road.joined(j, computerEnd(computer.pub))
    assert.equal(own.key, lineKeyOf(fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8')), "this Mac's end names its sshd's host key")
    assert.ok(await opened(), 'listening while she gives her whole computer on a joining that stands')
    given = false
    road.watch()
    await waitFor('its port closed at her pause', allClosed)
    assert.equal(road.port(), null)
    given = true
    road.watch()
    await waitFor('listening again once she gives it again', opened)
    road.apart(j)
    await waitFor('its port closed once the joining ended', allClosed)
    assert.equal(await road.joined(j2, { ...computerEnd(computer.pub), key: 'not a key' }), null, 'a computer whose key is no line key opens no road')
    assert.equal(road.port(), null)
    assert.ok(await road.joined(j2, computerEnd(computer.pub)))
    await waitFor('listening for the next joining', opened)
    await road.end()
    await waitFor('its port closed once the line ended', allClosed)
  } finally {
    await road.end()
    assert.ok(await allClosed(), 'no port of it left open')
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("under this Mac's own sshd the program's own wrapper answers in the run frame's words, running nothing while her whole computer is not given, nor a command naming the program's own places", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home')
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  changeEntry(HOST, (e) => { e.machine = `mc-${'ab'.repeat(16)}`; e.person = PERSON })
  const door = await openDoor()
  changeEntry(HOST, (e) => { e.running = { token: door.token, door: door.door, pid: process.pid, joined: true } })
  let sshd = null
  try {
    const computer = keyPair(top, 'computer')
    sshd = await startSshd({ key: computer.pub, run: { host: HOST, person: PERSON, token: door.token, home, system: 'darwin', bounds: BOUNDS } })
    assert.equal(sshd.why, undefined, sshd.why)
    const hostKey = lineKeyOf(fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8'))
    const asked = async (command) => {
      const r = await sshToFree({ port: sshd.port, key: computer.file, hostKey, dir: top, word: sessionWord({ id: `ra-${'cd'.repeat(16)}`, command, folder: null, why: 'to see' }) })
      try { return JSON.parse(r.stdout) } catch { return r }
    }
    assert.deepEqual(await asked('ls'), { refused: RUN_SAYS.off }, 'commands off: nothing runs')
    changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString()))
    assert.deepEqual(await asked('ls'), { refused: RUN_SAYS.notGiven }, 'on, but her whole computer not given: nothing runs')
    assert.ok(runGiving({ host: HOST, person: PERSON, name: 'Studio laptop', token: () => door.token, did: () => {} }).setLevel('whole'))
    assert.deepEqual(await asked(`cat ${path.join(config, 'atelier', 'machine.json')}`), { refused: RUN_REFUSED_SAYS.own(''), why: 'own' }, "the program's own places are refused before anything runs")
    changeEntry(HOST, (e) => { e.running.joined = false })
    assert.deepEqual(await asked('ls'), { refused: RUN_SAYS.notGiven }, 'given, but its joining apart: nothing runs')
  } finally {
    const port = sshd?.port
    await sshd?.stop()
    door.close()
    if (port) assert.equal(await portOpen(port), false)
    fs.rmSync(top, { recursive: true, force: true })
  }
})

/* A connection of the computer's (`c`) as a lane of this Mac's: the line its opening begins with, then its bytes as they are. */
function laneOver(c) {
  const lane = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), kill: () => c.destroy() })
  lane.stdout.write('{"ok":true}\n')
  c.on('error', () => {})
  c.pipe(lane.stdout)
  lane.stdin.pipe(c)
  c.once('close', () => lane.emit('close'))
  return lane
}

test("a connection the computer's ssh keeps with no command on it leaves the road not busy, a command makes it busy from its wrapper's start, before it has its place and where none is asked, and an older computer's is closed here only once no command runs", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home'), at = path.join(top, 'running'), id = `st-${'0f'.repeat(16)}`
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  changeEntry(HOST, (e) => { e.machine = `mc-${'ab'.repeat(16)}`; e.person = PERSON })
  changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString()))
  assert.ok(runGiving({ host: HOST, person: PERSON, name: 'Studio laptop', token: () => 'tok', did: () => {} }).setLevel('whole'))
  /* The run's door, which the wrapper asks before anything runs: it answers only once `answering`. */
  let answering = false
  const asking = [], door = net.createServer((c) => { c.on('error', () => {}); if (answering) c.end('tok'); else asking.push(c) })
  await new Promise((r) => door.listen(path.join(top, 'door'), r))
  changeEntry(HOST, (e) => { e.running = { token: 'tok', door: path.join(top, 'door'), pid: process.pid, joined: true } })
  const log = [], conns = [], ssh = []
  const road = sessionRoad({ host: HOST, person: PERSON, token: () => 'tok', system: 'darwin', home, env: { PATH: '/usr/bin:/bin' }, runs: { canWhole: () => true, boundsNow: () => BOUNDS }, log: (line) => log.push(line) })
  const j = { send: () => {}, lane: () => laneOver(conns.at(-1)) }
  const computer = net.createServer((c) => { conns.push(c); road.heard({ stream: id, open: true, lane: 'down' }, j) })
  await new Promise((r) => computer.listen(0, '127.0.0.1', r))
  /* The system's ssh in the test's folder, the connection it shares at `c` there. */
  const sshIn = (args) => { const c = spawn('/usr/bin/ssh', args, { cwd: top, env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'inherit'] }); ssh.push(c); return c }
  const settled = () => new Promise((r) => setTimeout(r, MACHINE_SESSION_STILL_MS + 200))
  try {
    const key = keyPair(top, 'computer'), own = await road.joined(j, computerEnd(key.pub), { byLanes: true })
    const args = sshArgs({ port: road.port(), key: key.file, hostKey: own.key, dir: top, word: null, more: ['-N', '-o', 'ControlMaster=yes', '-o', 'ControlPath=c', '-o', `ProxyCommand=/usr/bin/nc 127.0.0.1 ${computer.address().port}`] })
    sshIn(args.slice(0, -1))
    await waitFor('the connection kept', () => fs.existsSync(path.join(top, 'c')))
    assert.equal(road.open(), true)
    await settled()
    assert.equal(await road.busy(), false, 'one only kept is no command')
    assert.deepEqual(log, [`lane ${id}: its ssh started`, log[1], log[2]])
    assert.match(log[1], new RegExp(`^lane ${id}: opening answered after \\d+ ms$`))
    assert.match(log[2], new RegExp(`^lane ${id}: connected to sshd after \\d+ ms$`))

    const c = sshIn(['-F', '/dev/null', '-o', 'ControlMaster=no', '-o', 'ControlPath=c', `${os.userInfo().username}@127.0.0.1`,
      sessionWord({ id: `ra-${'cd'.repeat(16)}`, command: `touch '${at}'; while [ -e '${at}' ]; do sleep 0.05; done; echo done`, folder: null, why: 'to see' })])
    let out = ''
    c.stdout.on('data', (d) => { out += d })
    const ended = new Promise((r) => c.once('close', r))
    await waitFor('the wrapper at its checks', () => asking.length > 0)
    await settled()
    assert.deepEqual([fs.existsSync(at), await road.busy(), await road.letGo(), road.open()], [false, true, true, true], 'its wrapper started and its command not yet: busy, and nothing closed')
    answering = true
    for (const a of asking) a.end('tok')
    await waitFor('the command runs', () => fs.existsSync(at))
    await settled()
    assert.deepEqual([await road.busy(), await road.letGo(), road.open()], [true, true, true], 'a silent command with no place asked: busy, and nothing closed')
    fs.rmSync(at)
    await within(ended, 'its answer')
    assert.equal(JSON.parse(out).ran?.output, 'done\n', out)
    await settled()
    assert.deepEqual([await road.letGo(), road.open()], [false, false], 'none runs: the idle one closed here')
    assert.equal(log.at(-1), 'let-go: 1 idle closed here, her computer lets go of none by itself')
    await within(new Promise((r) => { if (ssh[0].exitCode !== null) r(); else ssh[0].once('close', r) }), "the computer's ssh ended")
  } finally {
    for (const c of ssh) c.kill('SIGKILL')
    for (const c of [...asking, ...conns]) c.destroy()
    await road.end()
    await new Promise((r) => computer.close(r))
    await new Promise((r) => door.close(r))
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("this Mac's sshd takes as many commands at once on one connection as its end says, each checked by a wrapper of its own, refuses one more there, and her pause ends them all at once", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home'), id = `st-${'0f'.repeat(16)}`
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  changeEntry(HOST, (e) => { e.machine = `mc-${'ab'.repeat(16)}`; e.person = PERSON })
  changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString()))
  assert.ok(runGiving({ host: HOST, person: PERSON, name: 'Studio laptop', token: () => 'tok', did: () => {} }).setLevel('whole'))
  /* The run's two doors as a wrapper asks them: whether it holds the line, and a place for its command, held until either end closes. */
  const places = [], conns = [], ssh = []
  const door = net.createServer((c) => { c.on('error', () => {}); c.end('tok') })
  const work = net.createServer((c) => { c.on('error', () => {}); c.once('data', (d) => { places.push(JSON.parse(d)); c.write('{"ok":true}\n') }); conns.push(c) })
  await Promise.all([[door, 'door'], [work, WORK_SOCKET]].map(([s, name]) => new Promise((r) => s.listen(path.join(top, name), r))))
  changeEntry(HOST, (e) => { e.running = { token: 'tok', door: path.join(top, 'door'), work: path.join(top, WORK_SOCKET), pid: process.pid, joined: true } })
  let given = true
  const road = sessionRoad({ host: HOST, person: PERSON, token: () => 'tok', system: 'darwin', home, env: { PATH: '/usr/bin:/bin' }, runs: { canWhole: () => given, boundsNow: () => ({ ...BOUNDS, atOnce: 2 }) }, log: () => {} })
  const computer = net.createServer((c) => { conns.push(c); road.heard({ stream: id, open: true, lane: 'down' }, j) }), j = { send: () => {}, lane: () => laneOver(conns.at(-1)) }
  await new Promise((r) => computer.listen(0, '127.0.0.1', r))
  /* The system's ssh in the test's folder, the connection it shares at `c` there: → what it wrote, once it ended. */
  const sshIn = (args) => { const c = spawn('/usr/bin/ssh', args, { cwd: top, env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'ignore'] }); ssh.push(c); let out = ''; c.stdout.on('data', (d) => { out += d }); return new Promise((r) => c.once('close', () => r(out))) }
  /* A command over that connection alone, never one of its own, which writes its shell's pid as it starts and then waits. */
  const command = (n) => { const at = path.join(top, `pid-${n}`); return { ended: sshIn(['-F', '/dev/null', '-o', 'ControlMaster=no', '-o', 'ControlPath=c', '-o', 'ProxyCommand=/usr/bin/false', `${os.userInfo().username}@127.0.0.1`,
    sessionWord({ id: `ra-${String(n).repeat(32)}`, command: `echo $$ > '${at}.part'; mv '${at}.part' '${at}'; sleep 300`, folder: null, why: 'to see' })]), at } }
  const runs = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
  const pids = []
  try {
    const key = keyPair(top, 'computer'), own = await road.joined(j, computerEnd(key.pub), { byLanes: true })
    assert.equal(own.sessions, 2, 'as many as may run at once on that joining')
    const args = sshArgs({ port: road.port(), key: key.file, hostKey: own.key, dir: top, word: null, more: ['-N', '-o', 'ControlMaster=yes', '-o', 'ControlPath=c', '-o', `ProxyCommand=/usr/bin/nc 127.0.0.1 ${computer.address().port}`] })
    const connection = sshIn(args.slice(0, -1))
    await waitFor('the connection', () => fs.existsSync(path.join(top, 'c')))
    const both = [command(1), command(2)]
    await waitFor('both run', () => both.every(({ at }) => fs.existsSync(at)))
    pids.push(...both.map(({ at }) => Number(fs.readFileSync(at, 'utf8'))))
    assert.deepEqual(places.map((p) => p.place).sort(), [1, 2].map((n) => `ra-${String(n).repeat(32)}`), 'a place asked for each')
    const past = command(3)
    assert.deepEqual([await within(past.ended, 'the one past them'), fs.existsSync(past.at), places.length, pids.map(runs)], ['', false, 2, [true, true]], 'sshd itself takes no more, and the two go on')
    given = false
    road.watch()
    await within(Promise.all([connection, ...both.map((c) => c.ended)]), 'the connection and both ended')
    const log = path.join(config, 'atelier', 'connect.log'), stopped = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('"run-stopped"').length - 1 : 0)
    await waitFor('both commands ended, each said in the log', () => !pids.some(runs) && stopped() === 2)
    assert.deepEqual([road.open(), road.port()], [false, null])
  } finally {
    for (const c of ssh) c.kill('SIGKILL')
    for (const pid of pids.filter(runs)) process.kill(pid, 'SIGKILL')
    for (const c of conns) c.destroy()
    await road.end()
    for (const s of [computer, door, work]) await new Promise((r) => s.close(r))
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("this Mac's sshd on a private network listens at this computer's own address there alone, from that network's interface and in the range told, only while she switched it on and gives her whole computer, and goes with every connection it took", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home')
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  const macPort = await freePort()
  const address = { family: 'IPv4', address: '127.0.0.1' }, network = { utun9: [{ family: 'IPv6', address: 'fe80::1' }, address] }, named = { up: '127.0.0.1:2201', range: '127.0.0.0/30', macPort }
  let given = true, on = false, here = network
  const log = [], ended = () => log.findLast((l) => l.startsWith('tunnel: its sshd ended')).replace(/with \d+ open/, 'with 1 open')
  const road = sessionRoad({ host: HOST, person: PERSON, token: () => 'tok', system: 'darwin', home, env: { PATH: '/usr/bin:/bin' }, runs: { canWhole: () => given, boundsNow: () => BOUNDS },
    tunnel: { on: () => on, changed: () => {}, interfaces: () => here, watchMs: 20 }, log: (line) => log.push(line) })
  const shut = async (why) => { await waitFor(why, async () => road.listens() === null && !(await portOpen(macPort))) }
  const listens = async (why) => { await waitFor(why, async () => road.listens() === `127.0.0.1:${macPort}` && (await portOpen(macPort))) }
  /* One connection taken, and how long it lives past `cut`. */
  const cutBy = async (cut) => {
    const c = net.connect(macPort, '127.0.0.1')
    c.on('error', () => {})
    await new Promise((r) => c.once('data', r))
    const gone = new Promise((r) => c.once('close', r)), from = Date.now()
    cut()
    await within(gone, 'its connection ended')
    assert.ok(Date.now() - from < 1000, `ended ${Date.now() - from} ms after`)
  }
  const watched = (change) => () => { change(); road.watch() }
  try {
    const computer = keyPair(top, 'computer'), end = computerEnd(computer.pub), join = (told) => road.joined({ send: () => {} }, end, { through: told })
    assert.ok(await join(named))
    assert.equal(road.listens(), null, 'not while she has not switched it on')
    assert.deepEqual(log, [], 'and nothing said of a network she does not use')
    on = true
    await join(undefined)
    assert.equal(road.listens(), null, 'nor for a computer that names no network')
    await join({ ...named, range: '0.0.0.0/0' })
    assert.equal(road.listens(), null, 'nor for one that names every address')
    for (const other of [{ en0: [address], lo0: [address] }, { utun9: [{ family: 'IPv4', address: '100.64.0.1' }] }, {}]) {
      here = other
      await join(named)
      assert.equal(road.listens(), null, `nor at ${JSON.stringify(other)}`)
      assert.equal(await portOpen(macPort), false)
      assert.equal(log.at(-1), TUNNEL_SAYS.down(TUNNEL_SAYS.noAddress))
    }
    here = network
    await listens('listening as the network comes, with nothing told')
    assert.match(fs.readFileSync(sessionPlace(HOST, 'tunnel').conf, 'utf8'), new RegExp(`^ListenAddress 127\\.0\\.0\\.1:${macPort}\\n[^]*\\nAllowUsers ${os.userInfo().username}@127\\.0\\.0\\.1\\n`), 'that address alone, for sessions from its far end alone')
    await cutBy(() => { here = {} })
    await shut('gone with the network')
    assert.equal(ended(), TUNNEL_SAYS.over(TUNNEL_SAYS.noAddress, 1))
    here = network
    await listens('back with it')
    await cutBy(watched(() => { given = false }))
    await shut('gone at her pause')
    assert.equal(ended(), TUNNEL_SAYS.over(TUNNEL_SAYS.notGiven, 1))
    watched(() => { given = true })()
    await listens('back as she resumes')
    await cutBy(watched(() => { on = false }))
    await shut('gone as she switches it off')
    assert.equal(ended(), TUNNEL_SAYS.over(TUNNEL_SAYS.off, 1))
    watched(() => { on = true })()
    await listens('back once on')
    await cutBy(() => { void road.end() })
    await shut('gone with the line')
    assert.equal(ended(), TUNNEL_SAYS.over(TUNNEL_SAYS.apart, 1))
  } finally {
    await road.end()
    assert.equal(await portOpen(macPort), false, 'nothing of it left open')
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("a connection through the private network is one of the road: an idle one is no command and goes with the ask to let go, one a command runs on is busy and stays, her pause ends it with its command, and with the network gone a command sent through it runs nowhere", { skip: SKIP }, async () => {
  const top = tempTop(), config = path.join(top, 'config'), home = path.join(top, 'home'), at = path.join(top, 'running')
  fs.mkdirSync(home)
  process.env.XDG_CONFIG_HOME = config
  changeEntry(HOST, (e) => { e.machine = `mc-${'ab'.repeat(16)}`; e.person = PERSON })
  changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString()))
  assert.ok(runGiving({ host: HOST, person: PERSON, name: 'Studio laptop', token: () => 'tok', did: () => {} }).setLevel('whole'))
  const door = net.createServer((c) => { c.on('error', () => {}); c.end('tok') })
  await new Promise((r) => door.listen(path.join(top, 'door'), r))
  changeEntry(HOST, (e) => { e.running = { token: 'tok', door: path.join(top, 'door'), pid: process.pid, joined: true } })
  const macPort = await freePort(), network = { utun9: [{ family: 'IPv4', address: '127.0.0.1' }] }, named = { up: '127.0.0.1:2201', range: '127.0.0.0/30', macPort }
  let given = true, here = network, held = 0
  const log = [], up = [], ssh = []
  const road = sessionRoad({ host: HOST, person: PERSON, token: () => 'tok', system: 'darwin', home, env: { PATH: '/usr/bin:/bin' }, runs: { canWhole: () => given, boundsNow: () => BOUNDS },
    tunnel: { on: () => true, changed: () => {}, interfaces: () => here, watchMs: 20 }, log: (line) => log.push(line) })
  /* Her computer, which answers each ask to let go with how many it holds, and leaves the closing to this Mac. */
  const j = { send: (f) => { up.push(f); if (f.letGo) setImmediate(() => road.onLetGone({ n: 1, letGone: { ref: f.letGo.ref, held } }, j)) } }
  const sshIn = (args) => { const c = spawn('/usr/bin/ssh', args, { cwd: top, env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'ignore'] }); c.stdout.resume(); c.over = new Promise((r) => c.once('close', r)); ssh.push(c); return c }
  try {
    const key = keyPair(top, 'computer'), own = await road.joined(j, computerEnd(key.pub), { byLetGo: true, through: named })
    const to = (word, more = []) => sshArgs({ port: macPort, key: key.file, hostKey: own.key, dir: top, word, more })
    const keeps = async () => {
      const c = sshIn(to(null, ['-N', '-o', 'ControlMaster=yes', '-o', 'ControlPath=c']).slice(0, -1))
      await waitFor('the connection kept', () => fs.existsSync(path.join(top, 'c')) && log.at(-1).includes('signed in'))
      return c
    }
    const running = (word = `touch '${at}'; while [ -e '${at}' ]; do sleep 0.05; done`) => sessionWord({ id: `ra-${'cd'.repeat(16)}`, command: word, folder: null, why: 'to see' })
    const runs = async () => { const c = sshIn(['-F', '/dev/null', '-o', 'ControlMaster=no', '-o', 'ControlPath=c', `${os.userInfo().username}@127.0.0.1`, running()]); await waitFor('the command runs', () => fs.existsSync(at)); return c }

    const idle = await keeps()
    assert.equal(road.open(), true, 'counted among what is open')
    assert.deepEqual(log.slice(-2).map((l) => l.replace(/tunnel \d+/, 'tunnel P').replace(/\d+ ms/, 'N ms')), ["tunnel P: a connection arrived from the network's far end", 'tunnel P: signed in after N ms'])
    assert.equal(await road.letGo(), false, 'only kept: nothing in hand')
    assert.match(log.at(-1), /^let-go [0-9a-f]{32}: 1 closed$/)
    assert.equal(road.open(), false)
    await within(idle.over, 'the idle connection ended here')

    const kept = await keeps(), command = await runs(), asks = up.length
    assert.deepEqual([await road.busy(), await road.letGo(), road.open(), up.length], [true, true, true, asks], 'a command on it: busy, nothing asked and nothing closed')
    given = false
    road.watch()
    await within(Promise.all([kept.over, command.over]), 'the connection ended at her pause')
    assert.equal(road.open(), false)
    await waitFor('its command ended with it', () => !spawnSync('/bin/ps', ['-xww', '-o', 'command='], { encoding: 'utf8' }).stdout.includes(at))
    fs.rmSync(at)

    given = true
    road.watch()
    await waitFor('back as she resumes', () => road.listens() !== null)
    here = {}
    await waitFor('gone with the network', () => road.listens() === null)
    const sent = up.length, gone = sshIn(to(running(`touch '${at}'`)))
    assert.notEqual(await within(gone.over, 'its ssh ended'), 0)
    assert.deepEqual([fs.existsSync(at), road.open(), up.length], [false, false, sent], 'it ran nowhere, by no other road')
    assert.equal(log.at(-1), TUNNEL_SAYS.over(TUNNEL_SAYS.noAddress, 0))
  } finally {
    for (const c of ssh) c.kill('SIGKILL')
    await road.end()
    await new Promise((r) => door.close(r))
    assert.equal(await portOpen(macPort), false, 'nothing of it left open')
    fs.rmSync(top, { recursive: true, force: true })
  }
})

test("a program killed hard leaves nothing listening on the private network: its sshd there and a connection it took end with it", { skip: SKIP }, async () => {
  const top = tempTop(), port = await freePort(), computer = keyPair(top, 'computer')
  const o = { key: computer.pub, run: { host: HOST, person: PERSON, token: 'tok', home: top, system: 'darwin', bounds: BOUNDS }, tunnel: { address: '127.0.0.1', port, from: '127.0.0.1' } }
  const program = spawn(process.execPath, ['--input-type=module', '-e', `import { startSshd } from ${JSON.stringify(new URL('../connect-sshd.js', import.meta.url).href)}
const s = await startSshd(${JSON.stringify(o)}); process.stdout.write(JSON.stringify({ pid: s.pid ?? null, why: s.why }) + '\\n'); setInterval(() => {}, 1000)`],
  { env: { PATH: '/usr/bin:/bin', XDG_CONFIG_HOME: path.join(top, 'config') }, stdio: ['ignore', 'pipe', 'inherit'] })
  let sshd = null
  const lives = () => { try { process.kill(sshd, 0); return true } catch { return false } }
  try {
    const said = JSON.parse(await within(new Promise((r) => program.stdout.once('data', r)), 'it listens'))
    assert.equal(said.why, undefined)
    sshd = said.pid
    const c = net.connect(port, '127.0.0.1'), gone = new Promise((r) => c.once('close', r))
    c.on('error', () => {})
    await new Promise((r) => c.once('data', r))
    program.kill('SIGKILL')
    await within(gone, 'the connection it took ended')
    await waitFor('its sshd ended', async () => !lives() && !(await portOpen(port)))
  } finally {
    program.kill('SIGKILL')
    if (sshd && lives()) process.kill(sshd, 'SIGKILL')
    fs.rmSync(top, { recursive: true, force: true })
  }
})
