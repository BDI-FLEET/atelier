// The wrapper this Mac's own sshd forces on the computer's key (connect-session.js): it runs a command of the session road
// only while she gives her whole computer on a joining that stands, held by the run that wrote its record; then as the run
// frame runs one at that level, classed again, as her through her login shell, its line in the log, its answer the run
// frame's. The program that starts a command is a stand-in (fake-spawn.js): nothing is run, and every folder is a fixture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { sessionRun } from '../connect-session.js'
import { sessionWord } from '../machine-session.js'
import { RUN_SAYS, RUN_REFUSED_SAYS } from '../machine.js'
import { AS_HER } from '../login-shell.js'
import { FIRST_ON_PATH } from '../connect-runner.js'
import { keepAppCommand } from '../connect-command.js'
import { changeAs, changeEntry, runSwitchedOn, openDoor, logPath } from '../connect-state.js'
import { runGiving } from '../connect-run.js'
import { APP_COMMAND_MARKER, APP_COMMAND_VARIABLE, RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_COMMAND_CHARS, SAID_WHY_CHARS } from '../limits.js'
import { world, PERSON, MACHINE, AT } from './connect-world.js'
import { fakeSpawn } from './fake-spawn.js'
import { within, untilSeen } from './connect-host.js'
import { MAC_APP, MAC_COMMANDS } from './on-windows.js'

const HOST = 'http://127.0.0.1:9', NAME = 'Ana\'s MacBook', HER_SHELL = '/bin/zsh', ASK = `ra-${'cd'.repeat(16)}`
const BOUNDS = Object.freeze({ runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, commandChars: RUN_COMMAND_CHARS, whyChars: SAID_WHY_CHARS })
const word = (command, folder = null) => sessionWord({ id: ASK, command, folder, why: 'to see what is there' })
const logLines = () => { try { return fs.readFileSync(logPath(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) } catch { return [] } }

/* The line's state at HOST for `w`, as the run that holds it keeps it, and the record its sshd's start wrote for the wrapper. */
async function lineAt(w, { on = true, level = 'whole', running = true, joined = true, token } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  changeEntry(HOST, (e) => { e.machine = MACHINE; e.person = PERSON })
  if (on) {
    changeAs(HOST, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date(AT).toISOString()))
    assert.ok(runGiving({ host: HOST, person: PERSON, name: NAME, token: () => 'a-run', did: () => {} }).setLevel(level))
  }
  const door = await openDoor()
  if (running) changeEntry(HOST, (e) => { e.running = { token: door.token, door: door.door, pid: process.pid, joined } })
  const runFile = path.join(w.top, 'run.json')
  fs.writeFileSync(runFile, JSON.stringify({ config: w.config, host: HOST, person: PERSON, token: token ?? door.token, home: w.home, system: 'darwin', bounds: BOUNDS }), { mode: 0o600 })
  return { runFile, door }
}
const ask = (runFile, fake, w, more = {}) => sessionRun({ runFile, word: word('ls'), env: { PATH: '/usr/bin:/bin', HOME: w.home }, input: new PassThrough(), shell: () => HER_SHELL, spawn: fake.spawn, killGroup: fake.killGroup, ...more })

test('the wrapper runs nothing while her whole computer is not given on a joining that stands: commands off, another level, no line held, a line not joined, or a run gone', async () => {
  for (const [state, said] of [
    [{ on: false }, RUN_SAYS.off],
    [{ level: 'unwalled' }, RUN_SAYS.notGiven],
    [{ running: false }, RUN_SAYS.notGiven],
    [{ joined: false }, RUN_SAYS.notGiven],
    [{ token: 'another-run' }, RUN_SAYS.notGiven],
  ]) {
    const w = world(), fake = fakeSpawn()
    const { runFile, door } = await lineAt(w, state)
    try {
      assert.deepEqual(await ask(runFile, fake, w), { refused: said }, JSON.stringify(state))
      assert.equal(fake.calls.length, 0, `nothing started: ${JSON.stringify(state)}`)
    } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
  }
  const w = world(), fake = fakeSpawn()
  const { runFile, door } = await lineAt(w)
  door.close()
  try {
    assert.deepEqual(await ask(runFile, fake, w), { refused: RUN_SAYS.notGiven }, 'the run that wrote its record no longer answers')
    assert.equal(fake.calls.length, 0)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("given, a command runs as her through her login shell and is answered as the run frame's, one line in the log, and one naming the program's own places runs nothing", { skip: MAC_COMMANDS }, async () => {
  const w = world(), fake = fakeSpawn((child) => { child.stdout.write('notes.txt\n'); child.end(0) })
  const { runFile, door } = await lineAt(w)
  try {
    const answer = await ask(runFile, fake, w, { word: word('ls -la', 'Documents/invoices'), env: { PATH: '/usr/bin:/bin', HOME: w.home, SSH_ORIGINAL_COMMAND: 'x', SSH_CLIENT: '127.0.0.1 1 2', SSH_CONNECTION: '127.0.0.1 1 127.0.0.1 2' } })
    assert.deepEqual({ ...answer.ran, ms: 0 }, { exit: 0, ended: 'exit', output: 'notes.txt\n', hidden: 0, cut: false, ms: 0, by: 'level' })
    const [call] = fake.calls
    assert.deepEqual([call.file, ...call.args], [HER_SHELL, '-l', '-c', AS_HER, '/bin/sh', '-c', 'ls -la'])
    assert.equal(call.options.cwd, fs.realpathSync(path.join(w.home, 'Documents', 'invoices')))
    assert.equal(call.options.detached, true, 'in a process group of its own')
    assert.deepEqual(call.options.env, { PATH: '/usr/bin:/bin', HOME: w.home }, "sshd's environment, none of its words of the session")
    assert.deepEqual(logLines().filter((l) => l.did === 'ran').map((l) => [l.command, l.by, l.exit]), [['ls -la', 'level', 0]])
    const own = await ask(runFile, fake, w, { word: word(`cat ${path.join(w.config, 'atelier', 'machine.json')}`) })
    assert.deepEqual(own, { refused: RUN_REFUSED_SAYS.own(''), why: 'own' })
    assert.equal(fake.calls.length, 1, 'nothing more started')
    assert.deepEqual(await ask(runFile, fake, w, { word: 'not-a-word' }).then((a) => typeof a.refused), 'string', 'a word that names no run runs nothing')
    assert.equal(fake.calls.length, 1)
  } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the app's atelier command, once it ran and named itself, has its folder first on the PATH of a command, and no longer once it is removed", { skip: MAC_APP }, async () => {
  const w = world(), fake = fakeSpawn(), bin = path.join(w.top, 'app-bin'), command = path.join(bin, 'atelier')
  const { runFile, door } = await lineAt(w)
  fs.mkdirSync(bin)
  fs.writeFileSync(command, `#!/bin/sh\n${APP_COMMAND_MARKER}\n`, { mode: 0o755 })
  try {
    keepAppCommand({ env: { [APP_COMMAND_VARIABLE]: command } })
    await ask(runFile, fake, w)
    fs.rmSync(command)
    await ask(runFile, fake, w)
    assert.deepEqual(fake.calls.map((c) => c.args), [
      ['-l', '-c', AS_HER, '/bin/sh', '-c', FIRST_ON_PATH, bin, '/bin/sh', '-c', 'ls'],
      ['-l', '-c', AS_HER, '/bin/sh', '-c', 'ls'],
    ])
  } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test("the session's input closing ends the command's process group as a stop", async () => {
  const w = world(), input = new PassThrough()
  const fake = fakeSpawn(() => { input.end() })
  const { runFile, door } = await lineAt(w)
  try {
    const answering = ask(runFile, fake, w, { input })
    await untilSeen(() => fake.groups.length > 0, 'its group ended')
    assert.deepEqual(fake.groups[0], [fake.calls[0].child.pid, 'SIGTERM'])
    fake.calls[0].child.end(null, 'SIGTERM')
    assert.equal((await within(answering, 'its answer')).ran.ended, 'stopped')
  } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})
