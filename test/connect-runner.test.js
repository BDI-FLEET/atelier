// One command run on her Mac (connect-runner.js) and the check that the wall around it starts. The program that starts
// a command and the end of its group are stand-ins: what would run (its arguments, environment, folder and profile) is
// read from what the stand-in was handed, and nothing is run, neither sandbox-exec nor any command. Every folder is a
// fixture under the system's temporary folder.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { runCommand, linkedFiles, wallStarts, networkWallStarts, LOOPBACK_CHECK, commandEnv, systemVersion, SYSTEM_PATH, START_CHECK } from '../connect-runner.js'
import { SANDBOX, verifiedOn, WALL_VERIFIED_ON } from '../machine-wall.js'
import { SECRET_HIDDEN } from '../machine.js'
import { NAMED_ANTHROPIC_SAMPLE, ANTHROPIC_SAMPLE } from './secret-samples.js'
import { fakeSpawn } from './fake-spawn.js'

/* Every fixture folder made here, each removed by its exact name once the tests ended. */
const made = []
after(() => { for (const top of made) fs.rmSync(top, { recursive: true, force: true }) })

/* A fixture home with a given folder holding a file, and atelier's own folder. */
function fixture() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-runner-')))
  made.push(top)
  const home = path.join(top, 'home'), given = path.join(home, 'Documents', 'lease'), own = path.join(home, '.config', 'atelier')
  for (const d of [given, own]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(given, 'lease.txt'), 'the lease')
  return { top, home, given, own }
}

const base = (f, more = {}) => ({ command: 'cat lease.txt', cwd: f.given, read: [f.given], closed: [], home: f.home, own: [f.own], ...more })

test('nothing of the program\'s environment reaches a command, a secret-looking variable among them: it gets the system\'s PATH and a HOME and TMPDIR of its throwaway folder alone', async () => {
  const f = fixture(), fake = fakeSpawn()
  process.env.ATELIER_TEST_TOKEN = 'sk-' + 'a1b2c3d4'.repeat(4)
  try {
    {
      await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup }).done
      const { env } = fake.calls.at(-1).options
      assert.deepEqual(Object.keys(env).sort(), ['HOME', 'PATH', 'TMPDIR'])
      assert.equal(env.PATH, SYSTEM_PATH)
      const temp = fake.calls.at(-1).temp
      assert.ok(env.HOME.startsWith(temp + path.sep) && env.TMPDIR.startsWith(temp + path.sep), 'its home and temporary folder are inside its throwaway folder')
      assert.ok(!JSON.stringify(env).includes(process.env.ATELIER_TEST_TOKEN))
      assert.ok(!Object.values(env).includes(os.homedir()))
    }
  } finally { delete process.env.ATELIER_TEST_TOKEN }
  assert.deepEqual(commandEnv('/x'), { PATH: SYSTEM_PATH, HOME: '/x/home', TMPDIR: '/x/tmp' })
})

test('under the wall a command runs as sandbox-exec with its profile, then the shell with its line last, in its working folder, its own process group, its input closed', async () => {
  const f = fixture(), fake = fakeSpawn()
  await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup }).done
  const [call] = fake.calls
  assert.equal(call.file, SANDBOX)
  assert.deepEqual([call.args[0], ...call.args.slice(2)], ['-p', '/bin/sh', '-c', 'cat lease.txt'])
  assert.equal(call.options.cwd, f.given)
  assert.equal(call.options.detached, true, 'a process group of its own')
  assert.equal(call.options.shell, false)
  assert.deepEqual(call.options.stdio, ['ignore', 'pipe', 'pipe'])
  const profile = call.args[1]
  assert.ok(profile.includes(`(allow file-read* (subpath "${f.given}"))`), 'the folder given, read')
  assert.ok(!profile.split('\n').some((l) => l.startsWith('(allow') && l.includes(f.given) && l.includes('file-write')), 'never allowed to be written')
  assert.ok(profile.includes(`(allow file-read* file-write* (subpath "${call.temp}"))`), 'its throwaway folder its one place to write')
  assert.ok(profile.includes('(deny network*)'), 'the network denied: an ask carries no word that opens it')
  assert.ok(profile.includes(`(deny file-read* file-write* (subpath "${f.own}"))`))
})

test('a command with no working folder runs in its throwaway folder\'s own empty folder, and every command runs under the wall, whatever it is handed', async () => {
  const f = fixture(), fake = fakeSpawn()
  await runCommand({ ...base(f, { cwd: null, walled: false }), spawn: fake.spawn, killGroup: fake.killGroup }).done
  const [call] = fake.calls
  assert.deepEqual([call.file, call.args[0], ...call.args.slice(2)], [SANDBOX, '-p', '/bin/sh', '-c', 'cat lease.txt'])
  assert.equal(path.dirname(call.options.cwd), call.temp)
  assert.equal(call.options.detached, true)
})

test('the throwaway folder is made for the command and removed by its exact name once it ended', async () => {
  const f = fixture(), fake = fakeSpawn()
  await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup }).done
  assert.equal(fake.calls[0].exists, true)
  assert.equal(fs.existsSync(fake.calls[0].temp), false)
  assert.ok(path.basename(fake.calls[0].temp).startsWith('atelier-command-'))
})

test('a command that runs past its time is ended by its process group, by the pid of its leader, SIGTERM then SIGKILL, and says it ran out of time with no exit', async () => {
  const f = fixture(), fake = fakeSpawn(() => {})
  const fake2 = { ...fake, killGroup: (pid, signal) => { fake.groups.push([pid, signal]); if (signal === 'SIGKILL') fake.calls[0].child.end(null, 'SIGKILL') } }
  const r = await runCommand({ ...base(f), spawn: fake2.spawn, killGroup: fake2.killGroup, settings: { runMs: 20, stopGraceMs: 10 } }).done
  const pid = fake.calls[0].child.pid
  assert.deepEqual(fake.groups.slice(0, 2), [[pid, 'SIGTERM'], [pid, 'SIGKILL']])
  assert.deepEqual([r.exit, r.ended], [null, 'timeout'])
})

test('a stop ends the command by its group and says it was stopped; one that exits by itself says its code, and its group is ended after it so nothing it started stays', async () => {
  const f = fixture()
  const fake = fakeSpawn(() => {})
  const run = runCommand({ ...base(f), spawn: fake.spawn, killGroup: (pid, signal) => { fake.groups.push([pid, signal]); if (signal === 'SIGTERM') fake.calls[0].child.end(null, 'SIGTERM') } })
  await new Promise((r) => setTimeout(r, 20))
  run.stop()
  const r = await run.done
  assert.deepEqual([r.exit, r.ended], [null, 'stopped'])
  assert.deepEqual(fake.groups[0], [fake.calls[0].child.pid, 'SIGTERM'])
  const exits = fakeSpawn((child) => child.end(3))
  const e = await runCommand({ ...base(f), spawn: exits.spawn, killGroup: exits.killGroup }).done
  assert.deepEqual([e.exit, e.ended], [3, 'exit'])
  assert.deepEqual(exits.groups, [[exits.calls[0].child.pid, 'SIGKILL']])
})

test('a command whose streams stay held after its end, by something it started that left its group, is ended after its grace: its streams destroyed, its result said, its throwaway folder removed', { timeout: 10_000 }, async () => {
  const f = fixture(), fake = fakeSpawn((child) => { child.stdout.write('one'); setImmediate(() => child.emit('exit', 0, null)) })
  try {
    const r = await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup, settings: { stopGraceMs: 20 } }).done
    assert.deepEqual([r.exit, r.ended, r.output], [0, 'exit', 'one'])
    assert.deepEqual([fake.calls[0].child.stdout.destroyed, fake.calls[0].child.stderr.destroyed], [true, true])
    assert.equal(fs.existsSync(fake.calls[0].temp), false)
  } finally { fs.rmSync(f.top, { recursive: true, force: true }) }
})

test('what a command printed comes up as both streams in the order they came, its secrets hidden first and then cut to its size', async () => {
  const f = fixture()
  const fake = fakeSpawn((child) => {
    child.stdout.write('one ')
    setImmediate(() => { child.stderr.write(`two ${NAMED_ANTHROPIC_SAMPLE} `); setImmediate(() => { child.stdout.write('three'); child.end(0) }) })
  })
  const r = await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup }).done
  assert.deepEqual([r.output, r.hidden, r.cut], [`one two ${SECRET_HIDDEN} three`, 1, false])
  const cutAt = 'one two '.length + SECRET_HIDDEN.length
  const again = fakeSpawn((child) => { child.stdout.write(`one two ${NAMED_ANTHROPIC_SAMPLE} three`); child.end(0) })
  const c = await runCommand({ ...base(f), spawn: again.spawn, killGroup: again.killGroup, settings: { outputChars: cutAt } }).done
  assert.deepEqual([c.output, c.hidden, c.cut], [`one two ${SECRET_HIDDEN}`, 1, true], 'hidden before it is cut, so a secret is never cut in half and shown')
})

test('a secret across the bound of what is read is hidden whole before anything is cut, and no piece of it comes up', async () => {
  const f = fixture(), before = 'one two '
  const fake = fakeSpawn((child) => { child.stdout.write(`${before}${ANTHROPIC_SAMPLE} three`); child.end(0) })
  try {
    const r = await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup, settings: { outputBytes: before.length + 6 } }).done
    assert.deepEqual([r.output, r.hidden, r.cut], [`${before}${SECRET_HIDDEN}`, 1, true])
    assert.ok(!r.output.includes(ANTHROPIC_SAMPLE.slice(0, 6)))
  } finally { fs.rmSync(f.top, { recursive: true, force: true }) }
})

/* A given folder with a hard link to a key outside it, as something outside the wall could have placed before a command. */
function linked() {
  const f = fixture(), key = path.join(f.home, '.ssh', 'id_x')
  fs.mkdirSync(path.dirname(key), { recursive: true })
  fs.writeFileSync(key, 'a fake key')
  fs.mkdirSync(path.join(f.given, 'sub'))
  fs.linkSync(key, path.join(f.given, 'sub', 'key-copy'))
  return { ...f, key, copy: path.join(f.given, 'sub', 'key-copy') }
}

test('a file of a given folder with another name on the disk is found before a command runs and denied by its own path in that command\'s profile, the folder still given', async () => {
  const f = linked(), fake = fakeSpawn()
  const found = linkedFiles([f.given], { walkEntries: 100, closedFiles: 10 })
  assert.deepEqual(found, { closed: [f.copy], left: [] })
  await runCommand({ ...base(f, { closed: found.closed }), spawn: fake.spawn, killGroup: fake.killGroup }).done
  const profile = fake.calls[0].args[1]
  assert.ok(profile.includes(`(deny file-read* file-write* (literal "${f.copy}"))`))
  assert.ok(profile.indexOf(`(literal "${f.copy}")`) > profile.indexOf(`(subpath "${f.given}")`), 'the denial after the folder\'s allow, so it stands over it')
  assert.ok(profile.includes(`(allow file-read* (subpath "${f.given}"))`))
})

test('a folder too large to look through, one holding more files with another name than a profile carries, or one whose such file the profile cannot name is left out whole', () => {
  const f = linked()
  for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(f.given, `f${i}.txt`), 'x')
  assert.deepEqual(linkedFiles([f.given], { walkEntries: 3, closedFiles: 10 }), { closed: [], left: [{ folder: f.given, why: 'large' }] })
  assert.deepEqual(linkedFiles([f.given], { walkEntries: 100, closedFiles: 0 }), { closed: [], left: [{ folder: f.given, why: 'many' }] })
  fs.linkSync(f.key, path.join(f.given, 'scan (1).pdf'))
  assert.deepEqual(linkedFiles([f.given], { walkEntries: 100, closedFiles: 10 }), { closed: [], left: [{ folder: f.given, why: 'name' }] })
  fs.symlinkSync(f.key, path.join(f.given, 'link-to-key'))
  fs.unlinkSync(path.join(f.given, 'scan (1).pdf'))
  assert.deepEqual(linkedFiles([f.given], { walkEntries: 100, closedFiles: 10 }), { closed: [f.copy], left: [] }, 'a link is never followed: the wall follows it itself and finds it outside')
})

test('the wall is said to hold only on darwin, on the macOS it was verified on or a later one, and only where /usr/bin/true started and ended well under it', async () => {
  const f = fixture()
  const at = (o) => wallStarts({ system: 'darwin', home: f.home, own: [f.own], version: () => '27.2.1', ...o })
  const ok = fakeSpawn((child) => child.end(0))
  assert.deepEqual(await at({ spawn: ok.spawn, killGroup: ok.killGroup }), { holds: true })
  assert.equal(ok.calls[0].file, SANDBOX)
  assert.deepEqual([ok.calls[0].args[0], ok.calls[0].args[2]], ['-p', START_CHECK])
  assert.match(ok.calls[0].args[1], /^\(version 1\)\n\(deny default\)/)
  assert.match(ok.calls[0].args[1], /\(deny file-read\* file-write\* \(regex #"/, 'the start check carries the denials by pattern, so a system that cannot read them holds no wall')
  assert.deepEqual(Object.keys(ok.calls[0].options.env).sort(), ['HOME', 'PATH', 'TMPDIR'])
  for (const [what, o] of [['another system', { system: 'win32' }], ['an older macOS', { version: () => '27.2.0' }], ['an unknown version', { version: () => null }],
    ['a start check that fails', { spawn: fakeSpawn((child) => child.end(null, 'SIGABRT')).spawn }], ['a start check that does not start', { spawn: fakeSpawn((child) => child.emit('error', new Error('ENOENT'))).spawn }],
    ['a start check that ends with 1', { spawn: fakeSpawn((child) => child.end(1)).spawn }]]) {
    const r = await at({ spawn: ok.spawn, killGroup: () => {}, ...o })
    assert.equal(r.holds, false, what)
    assert.ok(r.why, what)
  }
  for (const v of ['27.2.1', '27.3', '28.0.0', '27.10.1']) assert.equal(verifiedOn(v), true, v)
  for (const v of ['27.2.0', '27.1.9', '26.9', '', 'x', null]) assert.equal(verifiedOn(v), false, String(v))
  assert.equal(WALL_VERIFIED_ON, '27.2.1')
  const plist = path.join(f.top, 'SystemVersion.plist')
  fs.writeFileSync(plist, '<dict>\n<key>ProductName</key>\n<string>macOS</string>\n<key>ProductVersion</key>\n<string>27.2.1</string>\n</dict>')
  assert.equal(systemVersion(plist), '27.2.1')
  assert.equal(systemVersion(path.join(f.top, 'none')), null)
})

/* A stand-in for the check's listener on this computer: it accepts nothing unless told to, and says whether it was closed. */
const fakeDoor = ({ accepts = false, why } = {}) => {
  const door = { closed: false }
  door.listen = async () => (why ? { why } : { port: 50123, accepted: () => accepts, close: async () => { door.closed = true } })
  return door
}

test('the wall given the network holds only where a walled program trying a listener on this computer was refused by the wall and nothing was accepted, and the listener is closed every time', async () => {
  const f = fixture()
  const at = (o) => networkWallStarts({ system: 'darwin', home: f.home, own: [f.own], version: () => '27.2.1', killGroup: () => {}, ...o })
  const refused = (child, call) => { if (call.args[2] === LOOPBACK_CHECK) child.stderr.write('nc: connectx to 127.0.0.1 port 50123 (tcp) failed: Operation not permitted\n'); child.end(call.args[2] === LOOPBACK_CHECK ? 1 : 0) }
  const ok = fakeSpawn(refused), door = fakeDoor()
  assert.deepEqual(await at({ spawn: ok.spawn, listen: door.listen }), { holds: true })
  assert.equal(door.closed, true)
  const check = ok.calls.find((c) => c.args[2] === LOOPBACK_CHECK)
  assert.equal(check.file, SANDBOX)
  assert.ok(check.args.includes('127.0.0.1') && check.args.at(-1) === '50123', 'it tries the listener on this computer, by its port')
  assert.match(check.args[1], /\(remote ip4 "\*:50123"\)/, 'the listener\'s port is given, so only the denial of this computer\'s addresses can refuse it')
  assert.match(check.args[1], /\(deny network-outbound \(remote ip "localhost:\*"\) \(with no-report\)\)/)
  for (const [what, o] of [
    ['a connection accepted', { spawn: fakeSpawn(refused).spawn, door: fakeDoor({ accepts: true }) }],
    ['a probe that could not run', { spawn: fakeSpawn((child, call) => (call.args[2] === LOOPBACK_CHECK ? child.emit('error', new Error('ENOENT')) : child.end(0))).spawn, door: fakeDoor() }],
    ['a probe that connected', { spawn: fakeSpawn((child, call) => { if (call.args[2] === LOOPBACK_CHECK) child.stderr.write('Connection to 127.0.0.1 port 50123 [tcp/*] succeeded!\n'); child.end(0) }).spawn, door: fakeDoor() }],
    ['a refusal not said by the wall', { spawn: fakeSpawn((child, call) => { if (call.args[2] === LOOPBACK_CHECK) child.stderr.write('nc: connectx failed: Connection refused\n'); child.end(call.args[2] === LOOPBACK_CHECK ? 1 : 0) }).spawn, door: fakeDoor() }],
    ['a probe that did not end in time', { spawn: fakeSpawn((child, call) => { if (call.args[2] !== LOOPBACK_CHECK) child.end(0) }).spawn, door: fakeDoor(), settings: { startMs: 50 } }],
    ['no listener on this computer', { spawn: fakeSpawn(refused).spawn, door: fakeDoor({ why: 'EADDRINUSE' }) }],
    ['a start that fails', { spawn: fakeSpawn((child) => child.end(null, 'SIGABRT')).spawn, door: fakeDoor() }]]) {
    const r = await at({ spawn: o.spawn, listen: o.door.listen, settings: o.settings })
    assert.equal(r.holds, false, what)
    assert.match(r.why ?? '', /^[^\n]+$/, what)
    if (what !== 'no listener on this computer' && what !== 'a start that fails') assert.equal(o.door.closed, true, `${what}: the listener is closed`)
  }
})
