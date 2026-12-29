// One command run on her Mac (connect-runner.js), as her. The program that starts a command and the end of its group are
// stand-ins: what would run (its arguments, environment and folder) is read from what the stand-in was handed, and
// nothing is run, but where a command finds the app's atelier, read from zsh itself in a fixture home. Every folder is a fixture under the system's temporary folder.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { runCommand, RUNNER_SAYS } from '../connect-runner.js'
import { AS_HER } from '../login-shell.js'
import { SECRET_HIDDEN } from '../machine.js'
import { NAMED_ANTHROPIC_SAMPLE, ANTHROPIC_SAMPLE } from './secret-samples.js'
import { fakeSpawn } from './fake-spawn.js'

/* Every fixture folder made here, each removed by its exact name once the tests ended. */
const made = []
after(() => { for (const top of made) fs.rmSync(top, { recursive: true, force: true }) })

/* A fixture home with a given folder holding a file. */
function fixture() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-runner-')))
  made.push(top)
  const home = path.join(top, 'home'), given = path.join(home, 'Documents', 'lease')
  fs.mkdirSync(given, { recursive: true })
  fs.writeFileSync(path.join(given, 'lease.txt'), 'the lease')
  return { top, home, given }
}

const HER_SHELL = '/bin/zsh', HER_ENV = { PATH: '/opt/homebrew/bin:/usr/bin:/bin', HOME: '/Users/ana' }
const base = (f, more = {}) => ({ command: 'cat lease.txt', cwd: f.given, env: HER_ENV, shell: () => HER_SHELL, ...more })

test('a command runs through her login shell with her environment, the shell with its line last, in its working folder, its own process group, its input closed', async () => {
  const f = fixture(), fake = fakeSpawn()
  await runCommand({ ...base(f), spawn: fake.spawn, killGroup: fake.killGroup }).done
  const [call] = fake.calls
  assert.deepEqual([call.file, call.args], [HER_SHELL, ['-l', '-c', AS_HER, '/bin/sh', '-c', 'cat lease.txt']])
  assert.deepEqual(call.options.env, HER_ENV)
  assert.equal(call.options.cwd, f.given)
  assert.equal(call.options.detached, true, 'a process group of its own')
  assert.equal(call.options.shell, false)
  assert.deepEqual(call.options.stdio, ['ignore', 'pipe', 'pipe'])
})

test('a command finds the Atelier app\'s own atelier before every other one the startup of her login shell puts on its PATH, the rest of that PATH and of its environment as they were', { skip: !fs.existsSync(HER_SHELL) && 'no zsh here' }, async () => {
  const f = fixture(), atelierIn = (name) => {
    const dir = path.join(f.home, name)
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'atelier'), `#!/bin/sh\necho ${name}\n`, { mode: 0o755 })
    return dir
  }
  const app = atelierIn('app'), older = atelierIn('older')
  fs.writeFileSync(path.join(f.home, '.zprofile'), `export PATH="${older}:$PATH"\n`)
  const ran = async (first) => {
    const r = await runCommand({ ...base(f), command: 'atelier; env | grep -v "^_="', env: { PATH: '/usr/bin:/bin', HOME: f.home }, first }).done
    const [found, ...env] = r.output.trim().split('\n')
    return { found, path: env.find((l) => l.startsWith('PATH=')).slice('PATH='.length), rest: env.filter((l) => !l.startsWith('PATH=')).sort() }
  }
  const unknown = await ran(null), known = await ran(app)
  assert.equal(unknown.found, 'older')
  assert.deepEqual(known, { found: 'app', path: `${app}:${unknown.path}`, rest: unknown.rest })
})

test('a command handed no environment of hers starts nothing and says it could not start', async () => {
  const f = fixture(), fake = fakeSpawn()
  for (const env of [undefined, null, 'PATH=/usr/bin']) {
    const r = await runCommand({ ...base(f, { env }), spawn: fake.spawn, killGroup: fake.killGroup }).done
    assert.ok(typeof r.failed === 'string', JSON.stringify(env))
  }
  assert.equal(fake.calls.length, 0, 'nothing started')
})

test('a command with no working folder runs in its throwaway folder\'s own empty folder, made for it and removed by its exact name once it ended', async () => {
  const f = fixture(), fake = fakeSpawn()
  await runCommand({ ...base(f, { cwd: null }), spawn: fake.spawn, killGroup: fake.killGroup }).done
  const [call] = fake.calls
  assert.ok(call.temp && path.basename(call.temp).startsWith('atelier-command-'))
  assert.equal(call.exists, true)
  assert.equal(fs.existsSync(call.temp), false)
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

test('a command that does not end once it was killed is let go only where the settings name a wait for it, its answer saying first that it may still run, within its size; one that ends in that wait says nothing of it', async () => {
  const f = fixture(), hang = (settings) => {
    const fake = fakeSpawn((child) => { child.stdout.write('one two three') })
    const run = runCommand({ ...base(f, { cwd: null }), spawn: fake.spawn, killGroup: fake.killGroup, settings: { runMs: 20, stopGraceMs: 20, ...settings } })
    return { fake, done: run.done }
  }
  const held = hang({ killWaitMs: 20 }), r = await held.done
  assert.deepEqual([r.exit, r.ended, r.output, r.cut], [null, 'timeout', `${RUNNER_SAYS.mayStillRun}\none two three`, false])
  assert.deepEqual([held.fake.calls[0].child.stdout.destroyed, held.fake.calls[0].child.stderr.destroyed], [true, true])
  const most = RUNNER_SAYS.mayStillRun.length + 4, short = await hang({ killWaitMs: 20, outputChars: most }).done
  assert.deepEqual([short.output, short.cut], [`${RUNNER_SAYS.mayStillRun}\none`, true])
  const kept = hang({}), waited = await Promise.race([kept.done, new Promise((k) => setTimeout(() => k('still waits'), 120))])
  assert.equal(waited, 'still waits')
  kept.fake.calls[0].child.end(null, 'SIGKILL')
  assert.equal((await kept.done).output, 'one two three')
  const late = hang({ killWaitMs: 5000 })
  while (late.fake.groups.length < 2) await new Promise((k) => setTimeout(k, 5))
  late.fake.calls[0].child.end(null, 'SIGKILL')
  assert.equal((await late.done).output, 'one two three')
})

test('a command whose streams stay held after its end, by something it started that left its group, is ended after its grace: its streams destroyed, its result said, its throwaway folder removed', { timeout: 10_000 }, async () => {
  const f = fixture(), fake = fakeSpawn((child) => { child.stdout.write('one'); setImmediate(() => child.emit('exit', 0, null)) })
  try {
    const r = await runCommand({ ...base(f, { cwd: null }), spawn: fake.spawn, killGroup: fake.killGroup, settings: { stopGraceMs: 20 } }).done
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
