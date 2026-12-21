// A command over the session road end to end on this Mac, as the computer runs one: the connect-only package packed and
// unpacked into a folder named as the app's own ("Atelier 2.app/Contents/Resources/program"), node named from a folder
// beside it, both paths holding a space; macOS's own sshd started by that package on 127.0.0.1 alone, the system's ssh
// run with the computer's options, its input held open, and the machine's answer read as its last line. Every key and
// the state folder are made at run time in the system's temporary folder; sshd is ended by its pid and its port shown
// closed. Skipped where macOS's own sshd, ssh and ssh-keygen are not there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { ROOT } from './ours.js'
import { packConnect } from '../connect-package.js'

const SSHD = '/usr/sbin/sshd'
const READY = process.platform === 'darwin' && [SSHD, '/usr/bin/ssh', '/usr/bin/ssh-keygen'].every((p) => fs.existsSync(p))
const SKIP = READY ? false : "macOS's own sshd, ssh and ssh-keygen alone"
const PERSON = 'person:7f3a2c9d1e4b6a80', HOST = 'http://127.0.0.1:9', ASK = `ra-${'cd'.repeat(16)}`

const portOpen = (port) => new Promise((done) => {
  const s = net.connect(port, '127.0.0.1')
  s.once('connect', () => { s.destroy(); done(true) })
  s.once('error', () => done(false))
})
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
const lastLine = (text) => text.split('\n').filter((l) => l.trim() !== '').at(-1) ?? ''

/* The computer's ssh to the loopback port: its own options, the port in place of its relay, its input a pipe held open
 * until ssh ended, the test's process left free meanwhile so the run's door answers. → { code, stdout, stderr }. */
function ssh({ port, key, known, word }) {
  const options = [
    'IdentitiesOnly=yes', 'IdentityAgent=none', 'AddKeysToAgent=no', 'BatchMode=yes', 'PubkeyAuthentication=yes', 'PreferredAuthentications=publickey',
    'PasswordAuthentication=no', 'KbdInteractiveAuthentication=no', 'HostbasedAuthentication=no', 'GSSAPIAuthentication=no',
    `UserKnownHostsFile=${known}`, 'GlobalKnownHostsFile=/dev/null', 'StrictHostKeyChecking=yes', 'HostKeyAlias=atelier-session', 'HostKeyAlgorithms=ssh-ed25519',
    'CheckHostIP=no', 'UpdateHostKeys=no', 'VerifyHostKeyDNS=no', 'ForwardAgent=no', 'ForwardX11=no', 'ClearAllForwardings=yes', 'Tunnel=no', 'RequestTTY=no',
    'EscapeChar=none', 'PermitLocalCommand=no', 'ControlMaster=no', 'ControlPath=none', 'ConnectTimeout=10', 'LogLevel=ERROR',
  ]
  const args = ['-F', '/dev/null', '-T', '-i', key, ...options.flatMap((o) => ['-o', o]), '-l', os.userInfo().username, '-p', String(port), '127.0.0.1', word]
  return new Promise((done) => {
    const c = spawn('/usr/bin/ssh', args, { env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    c.stdout.on('data', (d) => { stdout += d })
    c.stderr.on('data', (d) => { stderr += d })
    c.stdin.on('error', () => {})
    const t = setTimeout(() => c.kill(), 60_000)
    c.once('close', (code) => { clearTimeout(t); done({ code, stdout, stderr }) })
  })
}

test("a real command over this Mac's own sshd, forced to the connect-only package's wrapper with node and the program at paths holding a space, answers its output in one JSON line, and a wrapper that cannot load answers a refusal", { skip: SKIP }, async () => {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-session-road-')))
  const resources = path.join(top, 'Atelier 2.app', 'Contents', 'Resources'), program = path.join(resources, 'program')
  fs.mkdirSync(program, { recursive: true })
  execFileSync('tar', ['-xzf', packConnect(ROOT, top), '-C', program, '--strip-components', '1'])
  const node = path.join(resources, 'node')
  fs.symlinkSync(process.execPath, node)
  process.env.XDG_CONFIG_HOME = path.join(top, 'config')
  const home = path.join(top, 'home'), folder = path.join(home, 'proj')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'notes.txt'), 'x\n')
  const of = (file) => import(pathToFileURL(path.join(program, file)).href)
  const { changeEntry, changeAs, runSwitchedOn, openDoor } = await of('connect-state.js')
  const { runGiving } = await of('connect-run.js')
  const { startSshd, sessionPlace, WRAPPER } = await of('connect-sshd.js')
  const { sessionWord } = await of('machine-session.js')
  const L = await of('limits.js')
  changeEntry(HOST, (e) => { e.machine = `mc-${'ab'.repeat(16)}`; e.person = PERSON })
  const door = await openDoor()
  changeEntry(HOST, (e) => { e.running = { token: door.token, door: door.door, pid: process.pid, joined: true } })
  changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString()))
  assert.ok(runGiving({ host: HOST, person: PERSON, name: 'Studio laptop', token: () => door.token, did: () => {} }).setLevel('whole'))
  let sshd = null
  try {
    const key = path.join(top, 'computer')
    assert.equal(spawnSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', key]).status, 0)
    const pub = fs.readFileSync(`${key}.pub`, 'utf8').trim().split(' ').slice(0, 2).join(' ')
    const bounds = { runMs: L.RUN_COMMAND_MS, outputChars: L.RUN_OUTPUT_CHARS, commandChars: L.RUN_COMMAND_CHARS, whyChars: L.SAID_WHY_CHARS }
    assert.ok(WRAPPER.startsWith(program), 'the wrapper is the package\'s own')
    sshd = await startSshd({ key: pub, run: { host: HOST, person: PERSON, token: door.token, home, system: 'darwin', bounds }, command: [node, WRAPPER, sessionPlace(HOST).run] })
    assert.equal(sshd.why, undefined, sshd.why)
    const known = path.join(top, 'known')
    fs.writeFileSync(known, `atelier-session ${fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8').trim().split(' ').slice(0, 2).join(' ')}\n`)
    const asked = async (command) => {
      const r = await ssh({ port: sshd.port, key, known, word: sessionWord({ id: ASK, command, folder, why: 'to see' }) })
      try { return JSON.parse(lastLine(r.stdout)) } catch { return { noAnswer: r } }
    }
    const ran = await asked('ls')
    assert.deepEqual([ran.ran?.exit, ran.ran?.ended, ran.ran?.by], [0, 'exit', 'level'], JSON.stringify(ran))
    assert.match(ran.ran.output, /notes\.txt\n$/)
    fs.rmSync(path.join(program, 'connect-runner.js'))
    const broken = await asked('ls')
    assert.equal(typeof broken.refused, 'string', `a wrapper whose files do not load still answers: ${JSON.stringify(broken)}`)
  } finally {
    const port = sshd?.port, pid = sshd?.pid
    await sshd?.stop()
    door.close()
    if (port) {
      assert.equal(await portOpen(port), false, 'its port closed')
      assert.equal(alive(pid), false, 'sshd ended by its pid')
    }
    fs.rmSync(top, { recursive: true, force: true })
  }
})
