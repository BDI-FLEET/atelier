// Streams up to her workspace (connect-workspace.js, connect-line.js): the run that holds the sealed line opens a door of
// its own, beside its own door, in a folder only this user may enter; a program there is let in only with the token of
// that run as machine.json keeps it, and only while a joining stands whose computer said its bounds, the hello saying
// `workspace` only then; `atelier ssh-proxy`, run from the package a person's own computer runs atelier from, as packed, pipes its input up a stream and
// what comes back to its output, and says its computer's refusal on stderr; the workspace's door her computer tells kept by
// the run, `atelier ssh-config` printing a session that takes it alone, and `atelier ssh` running a command through the
// system's ssh into a stand-in sshd at the computer's end, its exit code kept. The door, ssh and the kernel's key are
// stand-ins (machine-door.js); the computer's end of the streams is played here.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey, keyPlace, KEY_COMMENT } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { readState, changeEntry, openDoor } from '../connect-state.js'
import { writeCredentials } from '../session.js'
import { workspaceAt, WORKSPACE_SAYS, WORKSPACE_CAN, WORKSPACE_ALIAS, WORKSPACE_HOST, workspacePlace } from '../connect-workspace.js'
import { packConnect } from '../connect-package.js'
import { ROOT } from './ours.js'
import { homeEnv, world, atelierRun, PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'
import { APP_COMMAND_VARIABLE, APP_COMMAND_MARKER, MACHINE_WORKSPACE_SIGNIN_MS, MACHINE_WORKSPACE_WINDOW_BYTES } from '../limits.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook', REFUSED = 'the workspace is asleep in this test'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const BOUNDS = { chunkBytes: 16 * 1024, windowBytes: 256 * 1024, streams: 2 }

const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-workspace-'))
after(() => fs.rmSync(SCRATCH, { recursive: true, force: true }))

/* One run of the sealed line on a joining its computer answers with `more` in its first frame: the computer end, the
 * hello, the door kept in machine.json, and the stop. `asleep`, the door's answer to a wake (machinesDoor `wake`; null, an
 * older door): no joining stands until `join()`. */
async function sealed(w, more, { asleep } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM, ...(asleep ? { wake: asleep } : {}) })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const ac = new AbortController(), clock = { at: AT + 30_000 }
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, wakeJoinMs: 20 } })
  await door.open()
  const s = { end: null, hello: null }
  const join = async () => {
    const end = s.end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() })).dialled()
    end.hostKey(hostKey)
    if (more) { end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); s.hello = (await end.next()).hello }
  }
  const running = () => readState()[door.url].running
  const asked = (lines) => knock(running().work, lines)
  if (asleep === undefined) await join()
  else for (const until = Date.now() + 10_000; !running()?.connected; await new Promise((r) => setTimeout(r, 5))) assert.ok(Date.now() < until, 'the line open')
  return { s, join, get end() { return s.end }, url: door.url, get hello() { return s.hello }, running, asked, others: door.others, stop: async () => { ac.abort(); await within(done, 'the line ended'); await door.close() } }
}

/* A program at the door: `lines` written, the first line the door answers. */
function knock(at, lines) {
  return within(new Promise((done, fail) => {
    const c = net.connect(at)
    let got = ''
    c.on('error', fail)
    c.on('connect', () => c.write(lines))
    c.on('data', (d) => { got += d; const nl = got.indexOf('\n'); if (nl >= 0) { c.destroy(); done(JSON.parse(got.slice(0, nl))) } })
    c.on('end', () => done(got ? JSON.parse(got) : null))
  }), 'the door\'s answer')
}

test("the run's door for streams up is this user's alone, refuses a program without the run's token or with another, and refuses every program where no joining stands or its computer said nothing of them", async () => {
  const w = world(), s = await sealed(w)
  try {
    const { work, token } = s.running()
    assert.equal(typeof work, 'string', 'its path kept beside the run\'s token')
    assert.equal(fs.statSync(path.dirname(work)).mode & 0o077, 0, 'its folder this user\'s alone')
    assert.equal(fs.statSync(work).mode & 0o077, 0, 'its socket this user\'s alone')
    assert.deepEqual(await s.asked(`${JSON.stringify({ token, to: 'workspace' })}\n`), { refused: WORKSPACE_SAYS.notJoined }, 'before the joining\'s first frame')
    s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true } })
    assert.ok(!((await s.end.next()).hello.can ?? []).includes(WORKSPACE_CAN), 'no word to a computer that said no bounds')
    assert.deepEqual(await s.asked(`${JSON.stringify({ token, to: 'workspace' })}\n`), { refused: WORKSPACE_SAYS.notTaken })
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world(), t = await sealed(w2, { workspace: BOUNDS })
  try {
    assert.ok(t.hello.can.includes(WORKSPACE_CAN), 'the word to a computer that said its bounds, with no command given')
    const { token } = t.running()
    for (const [lines, said] of [[`${JSON.stringify({ to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours], [`${JSON.stringify({ token: 'f'.repeat(token.length), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours],
      [`${JSON.stringify({ token: token.slice(1), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours], [`${JSON.stringify({ token: '\u00e9'.repeat(token.length), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours],
      ['not a line at all\n', WORKSPACE_SAYS.notYours],
      [`${JSON.stringify({ token, to: 'elsewhere' })}\n`, WORKSPACE_SAYS.nowhere]])
      assert.deepEqual(await t.asked(lines), { refused: said }, lines.slice(0, 40))
    t.end.send({ n: 2, given: {} })
    assert.deepEqual(Object.keys(await t.end.next()), ['n', 'gives'], 'nothing went up for any of them')
  } finally { await t.stop(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test('this machine takes a wider window only from a computer that says it does, the lower of both, says so in its hello, and has no more in flight than that', async () => {
  const windowMostBytes = 512 * 1024
  for (const [more, taken, most] of [[{}, undefined, BOUNDS.windowBytes], [{ windowMostBytes }, { windowBytes: windowMostBytes }, windowMostBytes],
    [{ windowMostBytes: MACHINE_WORKSPACE_WINDOW_BYTES * 2 }, { windowBytes: MACHINE_WORKSPACE_WINDOW_BYTES }, MACHINE_WORKSPACE_WINDOW_BYTES], [{ windowMostBytes: 1 }, undefined, BOUNDS.windowBytes]]) {
    const w = world(), s = await sealed(w, { workspace: { ...BOUNDS, ...more } })
    let c = null
    try {
      assert.deepEqual(s.hello.workspace, taken)
      const { work, token } = s.running()
      c = net.connect(work)
      c.on('error', () => {})
      c.write(`${JSON.stringify({ token, to: 'workspace' })}\n`)
      c.write(Buffer.alloc(MACHINE_WORKSPACE_WINDOW_BYTES + 1024 * 1024))
      let sent = 0
      while (sent < most) { const f = await s.end.next(); if (typeof f.data === 'string') sent += Buffer.from(f.data, 'base64').length }
      assert.equal(sent, most)
      const later = await Promise.race([s.end.next().catch(() => null), new Promise((r) => setTimeout(() => r('nothing'), 200))])
      assert.equal(later, 'nothing', 'nothing more before an ack')
    } finally { c?.destroy(); await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

/* The package a person's own computer runs atelier from, packed and unpacked, its cli.js. */
function packed() {
  const into = path.join(SCRATCH, 'unpacked')
  fs.mkdirSync(into, { recursive: true })
  execFileSync('tar', ['-xzf', packConnect(ROOT, SCRATCH), '-C', into, '--strip-components', '1'])
  return path.join(into, 'cli.js')
}

test("atelier ssh-proxy from the packed package sends its input up a stream to the workspace and writes what comes back, and says its computer's refusal on stderr, exit 1", async () => {
  const cli = packed(), w = world(), s = await sealed(w, { workspace: BOUNDS })
  const proxy = (input) => atelierRun(['ssh-proxy', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, input, { cli })
  try {
    // the computer's end: an open answered as `answer` says, each data frame answered in capitals before it is acknowledged
    let answer = 'echo'
    const opened = []
    void (async () => {
      for (;;) {
        const f = await s.end.next().catch(() => null)
        if (!f) return
        if (f.open === true) { opened.push(f); if (answer !== 'echo') s.end.send({ stream: f.stream, close: true, refused: answer }); continue }
        if (typeof f.data === 'string') {
          const bytes = Buffer.from(f.data, 'base64')
          s.end.send({ stream: f.stream, data: Buffer.from(bytes.toString('utf8').toUpperCase()).toString('base64') })
          s.end.send({ stream: f.stream, ack: bytes.length })
        }
      }
    })()
    const r = await proxy('hello workspace')
    assert.deepEqual([r.code, r.out, r.err], [0, 'HELLO WORKSPACE', ''])
    assert.deepEqual(opened.map((f) => f.to), ['workspace'], 'one stream opened, to the workspace')
    answer = REFUSED
    const no = await proxy('anything')
    assert.deepEqual([no.code, no.out, no.err.trim()], [1, '', `atelier ssh-proxy: ${REFUSED}`])
  } finally { await s.stop() }
  const gone = await proxy('anything')
  assert.deepEqual([gone.code, gone.out, gone.err.trim()], [1, '', `atelier ssh-proxy: ${WORKSPACE_SAYS.notHeld}`], 'no run holding the line')
  fs.rmSync(w.top, { recursive: true, force: true })
})

test("the run keeps the workspace's door her computer tells beside its bounds, its key the one line of a known-hosts file this user's alone and its account in machine.json, and keeps no door not told whole", async () => {
  const w = world(), key = lineKeyOf(publicLine(crypto.randomBytes(32), 'door')), s = await sealed(w, { workspace: { ...BOUNDS, key, user: 'agent' } })
  try {
    const kept = s.running().workDoor
    assert.deepEqual(kept, { user: 'agent', known: workspacePlace(s.url).known })
    assert.equal(fs.readFileSync(kept.known, 'utf8'), `${WORKSPACE_ALIAS} ${key}\n`)
    assert.equal(fs.statSync(kept.known).mode & 0o077, 0, 'this user\'s alone')
    assert.equal(fs.statSync(path.dirname(kept.known)).mode & 0o077, 0)
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world(), t = await sealed(w2, { workspace: { ...BOUNDS, key: `${key} root@computer`, user: 'agent' } })
  try {
    assert.ok(t.hello.can.includes(WORKSPACE_CAN), 'streams up still taken')
    assert.equal(t.running().workDoor, undefined, 'a key not in its one form is no door')
  } finally { await t.stop(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test("atelier ssh-config from the packed package prints a session that takes the told key alone, strictly, logs in as the told account with this computer's line key alone through its own ssh-proxy, and forwards nothing", async () => {
  const cli = packed(), w = world(), key = lineKeyOf(publicLine(crypto.randomBytes(32), 'door')), s = await sealed(w, { workspace: { ...BOUNDS, key, user: 'agent' } })
  try {
    const r = await atelierRun(['ssh-config', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, '', { cli })
    assert.equal(r.code, 0, r.err)
    const said = r.out.trim().split('\n'), comments = said.filter((l) => l.startsWith('#'))
    assert.ok(comments.length > 0 && said.findIndex((l) => !l.startsWith('#')) === comments.length, 'what it means said first, as comments')
    assert.match(comments.join(' '), /agent/, 'it says the far end is the workspace\'s own user, as her agent')
    assert.match(comments.join(' '), /FIRST/, 'it says the block goes first in ~/.ssh/config')
    const set = Object.fromEntries(said.filter((l) => !l.startsWith('#')).map((l) => l.trim()).map((l) => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)]))
    const proxyFile = path.join(fs.realpathSync(path.dirname(cli)), 'ssh-proxy.js')
    assert.deepEqual({ Host: set.Host, HostName: set.HostName, User: set.User, HostKeyAlias: set.HostKeyAlias, UserKnownHostsFile: set.UserKnownHostsFile, GlobalKnownHostsFile: set.GlobalKnownHostsFile,
      StrictHostKeyChecking: set.StrictHostKeyChecking, UpdateHostKeys: set.UpdateHostKeys, IdentityFile: set.IdentityFile, IdentitiesOnly: set.IdentitiesOnly, IdentityAgent: set.IdentityAgent, ProxyCommand: set.ProxyCommand },
    { Host: WORKSPACE_HOST, HostName: WORKSPACE_ALIAS, User: 'agent', HostKeyAlias: WORKSPACE_ALIAS, UserKnownHostsFile: `"${workspacePlace(s.url).known}"`, GlobalKnownHostsFile: '/dev/null',
      StrictHostKeyChecking: 'yes', UpdateHostKeys: 'no', IdentityFile: `"${keyPlace(s.url).file}"`, IdentitiesOnly: 'yes', IdentityAgent: 'none',
      ProxyCommand: [process.execPath, proxyFile, '--host', s.url].map((x) => `'${x}'`).join(' ') }, "the told key and account, this computer's own key, this program's own ssh-proxy by its path")
    assert.deepEqual([set.ForwardAgent, set.ForwardX11, set.ClearAllForwardings, set.Tunnel, set.PermitLocalCommand, set.ControlMaster, set.RequestTTY], ['no', 'no', 'yes', 'no', 'no', 'no', 'auto'], 'nothing forwarded')
    assert.equal(set.ServerAliveInterval, '0', 'no keepalive, one of her own `Host *` neither: its bytes would hold her computer awake under a forgotten session')
    assert.deepEqual(fs.readdirSync(path.dirname(workspacePlace(s.url).known)), ['known_hosts'], 'it wrote nothing')
    // run through the Atelier app's atelier command, the block names that command, which runs whatever program the app picked
    const command = path.join(w.top, 'bin', 'atelier')
    fs.writeFileSync(command, `#!/bin/sh\n${APP_COMMAND_MARKER}\n`, { mode: 0o755 })
    const through = await atelierRun(['ssh-config', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w), [APP_COMMAND_VARIABLE]: command }, '', { cli })
    const proxy = through.out.split('\n').find((l) => l.trim().startsWith('ProxyCommand '))?.trim()
    assert.equal(proxy, `ProxyCommand ${[command, 'ssh-proxy', '--host', s.url].map((x) => `'${x}'`).join(' ')}`, "the app's command, never a program's own folder")
    assert.ok(!through.out.includes(fs.realpathSync(path.dirname(cli))), 'no path of the program that printed it')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world(), t = await sealed(w2, { workspace: BOUNDS })
  try {
    const r = await atelierRun(['ssh-config', '--host', t.url], { PATH: process.env.PATH, ...homeEnv(w2) }, '', { cli })
    assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ssh-config: ${WORKSPACE_SAYS.noSession}`], 'a computer that told no door')
  } finally { await t.stop(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

test("with no host chosen the ssh verbs take the one host whose atelier connect holds this computer's line, ssh-config writing it into its ProxyCommand, name several and say where none does", async () => {
  const signIns = () => writeCredentials(Object.fromEntries(['https://one.example', 'https://two.example'].map((h) => [h, { session: 'a-session-of-atelier-login' }])))
  const w = world(), key = lineKeyOf(publicLine(crypto.randomBytes(32), 'door')), s = await sealed(w, { workspace: { ...BOUNDS, key, user: 'agent' } })
  try {
    signIns()
    const r = await atelierRun(['ssh-config'], { PATH: process.env.PATH, ...homeEnv(w) })
    assert.equal(r.code, 0, r.err)
    assert.match(r.out, new RegExp(`^ {2}ProxyCommand .* '--host' '${s.url.replaceAll('.', '\\.')}'$`, 'm'), 'the host it took is written into the block')
    const own = await atelierRun(['ssh-config', 'own'], { PATH: process.env.PATH, ...homeEnv(w) })
    assert.deepEqual([own.code, own.out], [0, r.out], 'own is her own computer, never a room of that name')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world(), a = 'http://127.0.0.1:9', b = 'http://127.0.0.1:10', doorA = await openDoor(), doorB = await openDoor()
  process.env.XDG_CONFIG_HOME = w2.config
  try {
    signIns()
    const keep = (url, door) => changeEntry(url, (e) => { e.machine = MACHINE; e.person = PERSON; if (door) e.running = { token: door.token, door: door.door, pid: process.pid, since: new Date(AT).toISOString(), connected: true, sealed: true } })
    keep(a); keep(b)
    for (const verb of ['ssh', 'ssh-proxy', 'ssh-config']) {
      const r = await atelierRun([verb], { PATH: process.env.PATH, ...homeEnv(w2) })
      assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ${verb}: ${WORKSPACE_SAYS.notHeld}`], `${verb}: none holds the line, never the sign-ins`)
    }
    keep(a, doorA); keep(b, doorB)
    for (const verb of ['ssh', 'ssh-proxy', 'ssh-config']) {
      const r = await atelierRun([verb], { PATH: process.env.PATH, ...homeEnv(w2) })
      assert.deepEqual([r.code, r.out, r.err.trim()], [2, '', `atelier ${verb}: atelier connect holds this computer's line at ${a} and ${b}, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call`], `${verb}: several`)
      const chosen = await atelierRun([verb, '--host', a], { PATH: process.env.PATH, ...homeEnv(w2) })
      assert.deepEqual([chosen.code, chosen.err.trim()], [1, `atelier ${verb}: ${WORKSPACE_SAYS.notHeld}`], `${verb}: --host wins`)
    }
  } finally { doorA.close(); doorB.close(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

const TOOLS = ['/usr/sbin/sshd', '/usr/bin/ssh', '/usr/bin/ssh-keygen']
/* The whole road of `atelier ssh` with a stand-in sshd at the computer's end: a line held (`sealed`, `asleep` as it takes it),
 * this computer's own line key a real one, an sshd for each stream up, and `pump`, that carries the streams of the joining
 * standing now; its stop. */
async function sshRoad(asleep) {
  const w = world(), me = os.userInfo().username, top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-ssh-'))), sshds = []
  const keygen = (file, comment = '') => assert.equal(execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', comment, '-f', file]).length, 0)
  const pub = (file) => lineKeyOf(fs.readFileSync(`${file}.pub`, 'utf8'))
  const hostFile = path.join(top, 'host'), keys = path.join(top, 'authorized'), conf = path.join(top, 'sshd.conf'), bin = path.join(top, 'bin')
  keygen(hostFile)
  fs.mkdirSync(bin)
  fs.symlinkSync('/usr/bin/ssh', path.join(bin, 'ssh'))
  const s = await sealed(w, { workspace: { ...BOUNDS, key: pub(hostFile), user: me } }, { asleep })
  // this computer's own line key a real one, as atelier connect makes it, the one the stand-in sshd takes
  const own = keyPlace(s.url).file
  fs.rmSync(own); fs.rmSync(`${own}.pub`, { force: true })
  keygen(own, KEY_COMMENT)
  fs.writeFileSync(keys, `${pub(own)}\n`, { mode: 0o600 })
  fs.writeFileSync(conf, [`HostKey ${hostFile}`, `AuthorizedKeysFile ${keys}`, `AllowUsers ${me}`, 'AuthenticationMethods publickey', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no',
    'UsePAM no', 'StrictModes no', 'PermitTTY no', 'DisableForwarding yes', 'PidFile none', 'LogLevel QUIET'].join('\n') + '\n', { mode: 0o600 })
  // the stand-in sshd in inetd mode, one for each connection to a loopback port: a socket on its input, as the system's sshd asks
  const server = net.createServer({ pauseOnConnect: true }, (c) => { sshds.push(spawn('/usr/sbin/sshd', ['-i', '-f', conf], { stdio: [c, c, 'ignore'], env: { PATH: '/usr/bin:/bin' } })); c.destroy() })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  // the computer's end of the streams: each stream up a connection to that port, its bytes carried both ways
  const conns = new Map()
  const pump = async () => {
    for (;;) {
      const f = await s.end.next().catch(() => null)
      if (!f) return
      if (f.open === true) {
        const c = net.connect(server.address().port, '127.0.0.1')
        conns.set(f.stream, c)
        c.on('data', (b) => { for (let i = 0; i < b.length; i += BOUNDS.chunkBytes) s.end.send({ stream: f.stream, data: b.subarray(i, i + BOUNDS.chunkBytes).toString('base64') }) })
        c.on('close', () => { if (conns.delete(f.stream)) s.end.send({ stream: f.stream, close: true }) })
        c.on('error', () => {})
      } else if (typeof f.data === 'string') {
        const bytes = Buffer.from(f.data, 'base64')
        conns.get(f.stream)?.write(bytes, () => s.end.send({ stream: f.stream, ack: bytes.length }))
      } else if (f.close === true) { const c = conns.get(f.stream); conns.delete(f.stream); c?.end() }
    }
  }
  return { s, w, pump, env: { ...homeEnv(w), PATH: `${bin}:${process.env.PATH}` }, async stop() {
    await s.stop()
    await new Promise((r) => server.close(r))
    for (const child of sshds) if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); await new Promise((r) => child.once('exit', r)) }
    fs.rmSync(top, { recursive: true, force: true }); fs.rmSync(w.top, { recursive: true, force: true })
  } }
}
const NO_TOOLS_HERE = process.platform !== 'darwin' || !TOOLS.every((f) => fs.existsSync(f)) ? `this is not darwin with ${TOOLS.join(', ')}` : false

test("atelier ssh from the packed package runs a command through the system's ssh and a stream up into a stand-in sshd at the computer's end, its output and exit code kept", { skip: NO_TOOLS_HERE }, async () => {
  const cli = packed(), road = await sshRoad(), { s, env } = road
  void road.pump()
  try {
    const r = await atelierRun(['ssh', '--host', s.url, '--', 'echo "in $(pwd)"; exit 7'], env, '', { cli })
    assert.deepEqual([r.code, r.out.trim().startsWith('in /')], [7, true], r.err)
    const option = await atelierRun(['ssh', '--host', s.url, '--', '-oProxyCommand=false'], env, '', { cli })
    // taken by ssh as its option the line would end at once (255): it reached the far side's shell as a command's word
    assert.ok(option.code !== 255 && option.code !== 0 && option.err.includes('ProxyCommand=false'), `a word after the host reaches the far side as a command, never ssh's option: ${option.code} ${option.err}`)
    const forward = await atelierRun(['ssh', '--host', s.url, '--', '-A', 'true'], env, '', { cli })
    // taken by ssh as its option the far side would run true (0)
    assert.notEqual(forward.code, 0, `-A after the host is a command's word, never ssh's option: ${forward.err}`)
    const wrongKey = fs.readFileSync(workspacePlace(s.url).known, 'utf8')
    fs.writeFileSync(workspacePlace(s.url).known, `${WORKSPACE_ALIAS} ${lineKeyOf(publicLine(crypto.randomBytes(32), 'x'))}\n`)
    const refused = await atelierRun(['ssh', '--host', s.url, '--', 'true'], env, '', { cli })
    assert.equal(refused.code, 255, 'a host key other than the one told is refused, never asked about')
    fs.writeFileSync(workspacePlace(s.url).known, wrongKey)
  } finally { await road.stop() }
})

const doorSays = (code, refused) => async () => ({ code, body: { refused, door: true } })

test("atelier ssh to a computer asleep asks it awake over the line this computer holds, says so once, and runs the command there once it is joined, its exit code kept", { skip: NO_TOOLS_HERE }, async () => {
  const cli = packed()
  let road, wakes = 0
  road = await sshRoad(async () => { wakes++; setTimeout(() => { road.s.join().then(road.pump, () => {}) }, 100); return { code: 200, body: { ok: true, withinMs: 20_000 } } })
  try {
    const r = await atelierRun(['ssh', '--host', road.s.url, '--', 'echo "in $(pwd)"; exit 7'], road.env, '', { cli })
    assert.deepEqual([r.code, r.out.trim().startsWith('in /')], [7, true], r.err)
    assert.equal(r.err.split(WORKSPACE_SAYS.waking).length - 1, 1, r.err)
    assert.equal(wakes, 1)
    const awake = await atelierRun(['ssh', '--host', road.s.url, '--', 'exit 3'], road.env, '', { cli })
    assert.deepEqual([awake.code, awake.err.includes(WORKSPACE_SAYS.waking), wakes], [3, false, 1], 'joined already: nothing asked, nothing said')
  } finally { await road.stop() }
})

test("atelier ssh-proxy waits for a computer asleep to be joined and then carries its input, and two at once ask one wake", async () => {
  const cli = packed(), w = world()
  let s, wakes = 0
  s = await sealed(w, { workspace: BOUNDS }, { asleep: async () => { wakes++; return { code: 200, body: { ok: true, withinMs: 20_000 } } } })
  const proxy = (input) => atelierRun(['ssh-proxy', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, input, { cli })
  try {
    const both = [proxy('one'), proxy('two')]
    for (const until = Date.now() + 10_000; !wakes; await new Promise((r) => setTimeout(r, 5))) assert.ok(Date.now() < until, 'a wake asked')
    await new Promise((r) => setTimeout(r, 300))
    await s.join()
    void (async () => {
      for (;;) {
        const f = await s.end.next().catch(() => null)
        if (!f) return
        if (typeof f.data === 'string') { s.end.send({ stream: f.stream, data: Buffer.from(Buffer.from(f.data, 'base64').toString('utf8').toUpperCase()).toString('base64') }); s.end.send({ stream: f.stream, ack: Buffer.from(f.data, 'base64').length }) }
      }
    })()
    const said = await Promise.all(both)
    assert.deepEqual(said.map((r) => [r.code, r.out, r.err.trim()]), [[0, 'ONE', `atelier: ${WORKSPACE_SAYS.waking}`], [0, 'TWO', `atelier: ${WORKSPACE_SAYS.waking}`]])
    assert.equal(wakes, 1, 'one wake for both')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the run's agent is not held while a computer wakes, stands from the stream's opening however long its workspace takes to speak, and is let go once its ssh had its time to sign in", async (t) => {
  const folder = fs.mkdtempSync(path.join(SCRATCH, 'door-')), up = [], via = { send: (f) => up.push(f) }
  let held = 0, let_ = 0
  const work = workspaceAt({ token: 'the-token', folder, wake: async () => ({ withinMs: 20_000 }), signsIn: async () => { held++; return () => { let_++ } } })
  assert.ok(await work.start())
  const c = net.connect(work.path), said = []
  c.on('data', (d) => said.push(...d.toString('utf8').trim().split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l))))
  const until = async (what, is) => { for (const end = Date.now() + 5000; !is(); await new Promise((r) => setImmediate(r))) assert.ok(Date.now() < end, what) }
  try {
    c.write(`${JSON.stringify({ token: 'the-token', to: 'workspace', wakes: true })}\n`)
    await until('the wake said', () => said.length === 1)
    assert.deepEqual([said, held], [[{ waking: true }], 0], 'nothing held for a computer still asleep')
    t.mock.timers.enable({ apis: ['setTimeout'] })
    work.joined({ workspace: BOUNDS }, via)
    work.said(via)
    await until('the stream opened', () => up.some((f) => f.open === true))
    t.mock.timers.tick(10 * MACHINE_WORKSPACE_SIGNIN_MS)
    assert.deepEqual([held, let_], [1, 0], 'its SSH server not yet up: the agent stands')
    work.heard({ stream: up.find((f) => f.open === true).stream, data: Buffer.from('SSH-2.0-x\r\n').toString('base64') }, via)
    await until('its first word', () => said.length === 2)
    t.mock.timers.tick(MACHINE_WORKSPACE_SIGNIN_MS - 1)
    assert.equal(let_, 0)
    t.mock.timers.tick(1)
    assert.equal(let_, 1)
  } finally { t.mock.timers.reset(); c.destroy(); work.end() }
})

test("a computer asleep that is not joined in time, one the door would not wake, and a door older than the wake each end atelier ssh and ssh-proxy with one sentence and exit 1", async () => {
  const cli = packed(), OFTEN = 'woken from here as often as it may be'
  for (const [what, asleep, sentence, waking] of [
    ['not joined in time', async () => ({ code: 200, body: { ok: true, withinMs: 30 } }), WORKSPACE_SAYS.notAwake, true],
    ['woken too often', doorSays(429, OFTEN), OFTEN, false],
    ['not started', doorSays(503, 'could not be started now'), 'could not be started now', false],
    ['an older door', null, WORKSPACE_SAYS.notJoined, false],
    ['a door with no line of it', doorSays(409, 'no line of this sign-in is open'), WORKSPACE_SAYS.notJoined, false],
  ]) {
    const w = world(), s = await sealed(w, { workspace: BOUNDS }, { asleep })
    try {
      for (const verb of ['ssh', 'ssh-proxy']) {
        const r = await atelierRun([verb, '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, '', { cli })
        assert.deepEqual([r.code, r.out, r.err.trim().split('\n')], [1, '', [...(waking ? [`atelier: ${WORKSPACE_SAYS.waking}`] : []), `atelier ${verb}: ${sentence}`]], `${what}: ${verb}`)
      }
      const { token } = s.running(), before = s.others.length
      assert.deepEqual(await s.asked(`${JSON.stringify({ token, to: 'workspace' })}\n`), { refused: WORKSPACE_SAYS.notJoined }, 'a program that does not ask for a wake is answered as before')
      assert.equal(s.others.length, before)
    } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
})

test("the run's record is read again before a session: an account not of one word, a known-hosts file other than this host's own, or a door outside the run's own folder opens nothing", async () => {
  const cli = packed(), w = world(), key = lineKeyOf(publicLine(crypto.randomBytes(32), 'door')), s = await sealed(w, { workspace: { ...BOUNDS, key, user: 'agent' } })
  const config = () => atelierRun(['ssh-config', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, '', { cli })
  const proxy = () => atelierRun(['ssh-proxy', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, '', { cli })
  try {
    assert.equal((await config()).code, 0)
    const kept = s.running()
    const told = (change) => changeEntry(s.url, (e) => { Object.assign(e.running, change) })
    for (const [change, what] of [[{ workDoor: { ...kept.workDoor, user: 'agent\n  ProxyCommand touch /tmp/x' } }, 'an account with a line break'],
      [{ workDoor: { ...kept.workDoor, user: '-oProxyCommand=x' } }, 'an account that is an option'],
      [{ workDoor: { ...kept.workDoor, known: path.join(w.top, 'elsewhere') } }, 'a known-hosts file of another place']]) {
      told(change)
      assert.deepEqual([(await config()).code, (await config()).err.trim()], [1, `atelier ssh-config: ${WORKSPACE_SAYS.noSession}`], what)
      told({ workDoor: kept.workDoor })
    }
    told({ work: path.join(w.top, 'work.sock') })
    assert.deepEqual([(await config()).code, (await proxy()).err.trim()], [1, `atelier ssh-proxy: ${WORKSPACE_SAYS.noDoor}`], 'a door outside the run\'s own folder')
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})
