// A test never reaches the home of the person running it nor starts the wall: atelier connect takes its home, the
// system's tools and the wall's start through one place (connect-home.js), which a test names its fixture in, and every
// test starts atelier through connect-world.js alone, which refuses an environment without that fixture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIXTURE_HOME, HOME_SAYS, fixtureOf, homeOf, toolOn, wallSpawnOf } from '../connect-home.js'
import { wallStarts } from '../connect-runner.js'
import { SANDBOX } from '../machine-wall.js'
import { keepLineSignin } from '../connect-signin.js'
import { atelierSpawn, atelierSync, fixtureEnv, homeEnv, world, PERSON, OURS_PEM } from './connect-world.js'
import { within } from './connect-host.js'
import { machinesDoor, LINE_SESSION } from './machine-door.js'
import { ROOT } from './ours.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const RECORDER = path.join(HERE, 'fixture-recorder.js')
const realHome = () => [os.userInfo().homedir, fs.realpathSync(os.userInfo().homedir)]
const inside = (root, p) => p === root || p.startsWith(root + path.sep)
const SSH_NAMES = Object.freeze({ win32: 'ssh.exe', other: 'ssh' })

/* A program named `name` that only ends, in the folder `dir`. */
const aTool = (dir, name) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), '#!/bin/sh\nexit 0\n', { mode: 0o755 }); return path.join(dir, name) }

test('a fixture is taken only where it names a folder under the system\'s temporary folder, outside the home of the person running the tests, and a run that names another reads nothing', () => {
  const w = world()
  try {
    process.env.XDG_CONFIG_HOME = w.config
    assert.equal(fixtureOf({}), null)
    assert.deepEqual(fixtureOf({ [FIXTURE_HOME]: w.home }), { home: w.home })
    assert.deepEqual(homeOf({ [FIXTURE_HOME]: w.home }, 'darwin'), { home: w.home })
    for (const at of [os.userInfo().homedir, path.join(os.userInfo().homedir, 'Documents'), '/etc', os.tmpdir(), path.join(w.top, 'none'), 'relative/home'])
      assert.deepEqual(fixtureOf({ [FIXTURE_HOME]: at }), { why: HOME_SAYS.notAFixture }, at)
    assert.deepEqual(homeOf({ [FIXTURE_HOME]: '/etc' }, 'darwin'), { why: HOME_SAYS.notAFixture }, 'atelier connect ends on it before reading anything')
    const had = process.env.XDG_CONFIG_HOME
    try {
      process.env.XDG_CONFIG_HOME = path.join(os.userInfo().homedir, '.config')
      assert.deepEqual(fixtureOf({ [FIXTURE_HOME]: w.home }), { why: HOME_SAYS.notAFixture }, 'atelier\'s own folder outside the temporary folders: no fixture, so no tool is taken from PATH')
      process.env.XDG_CONFIG_HOME = w.config
      assert.deepEqual(fixtureOf({ [FIXTURE_HOME]: w.home }), { home: w.home })
    } finally { if (had === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = had }
    const r = atelierSync(['connect', 'status', '--host', 'http://127.0.0.1:9'], { ...homeEnv(w), PATH: '/usr/bin:/bin', TMPDIR: os.tmpdir() })
    assert.equal(r.status, 0, r.stderr)
    assert.throws(() => fixtureEnv({ HOME: w.home, XDG_CONFIG_HOME: w.config }), new RegExp(`${FIXTURE_HOME} in a fixture folder of its own, not unset`))
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('on a Mac ssh and ssh-keygen are /usr/bin\'s alone, whatever comes first on PATH, and in a fixture only one in a folder of PATH under the temporary folder', () => {
  const w = world(), early = aTool(path.join(w.top, 'early'), 'ssh')
  try {
    assert.equal(toolOn({ PATH: `${path.dirname(early)}:/usr/bin` }, 'darwin', SSH_NAMES), '/usr/bin/ssh')
    assert.equal(toolOn({ PATH: path.dirname(early) }, 'darwin', SSH_NAMES), '/usr/bin/ssh', 'never the one on PATH')
    assert.equal(toolOn({ PATH: `/usr/bin:${path.dirname(early)}`, [FIXTURE_HOME]: w.home }, 'darwin', SSH_NAMES), early, 'a fixture\'s own, never the system\'s')
    assert.equal(toolOn({ PATH: '/usr/bin', [FIXTURE_HOME]: w.home }, 'darwin', SSH_NAMES), null)
    assert.equal(toolOn({ PATH: path.dirname(early), [FIXTURE_HOME]: '/etc' }, 'darwin', SSH_NAMES), null, 'a fixture refused finds nothing')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('in a fixture the wall\'s start check starts nothing and says the wall does not hold', async () => {
  const w = world(), started = []
  try {
    const spawn = (...a) => { started.push(a); throw new Error('started') }
    assert.equal(wallSpawnOf({}, spawn), spawn)
    const r = await wallStarts({ system: 'darwin', home: w.home, own: [w.config], version: () => '27.2.1', spawn: wallSpawnOf({ [FIXTURE_HOME]: w.home }, spawn) })
    assert.deepEqual(r, { holds: false, why: HOME_SAYS.fixtureWall })
    assert.deepEqual(started, [])
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect run in a fixture names no path in the home of the person running the tests but its own program\'s, and never starts sandbox-exec, its line held at a door and ended', { skip: process.platform !== 'darwin' }, async () => {
  const w = world(), door = await machinesDoor({ key: OURS_PEM }), record = path.join(w.top, 'record.jsonl')
  const env = { ...homeEnv(w), PATH: '/usr/bin:/bin', TMPDIR: os.tmpdir(), ATELIER_HOST: '', CLAUDE_CONFIG_DIR: w.root, ATELIER_TEST_RECORD: record }
  const node = ['--import', RECORDER]
  process.env.XDG_CONFIG_HOME = w.config
  keepLineSignin(door.url, { session: LINE_SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } })
  const held = atelierSpawn(['connect', 'background', '--host', door.url], env, { node, cwd: w.top })
  const ended = new Promise((r) => held.on('exit', (code) => r(code)))
  try {
    for (const args of [['status'], ['chats', 'off'], ['forget', 'Documents/invoices'], ['key']])
      assert.equal(atelierSync(['connect', ...args, '--host', door.url], env, { node, cwd: w.top }).status, 0, args.join(' '))
    await door.open()
    assert.equal(atelierSync(['connect', 'off', '--host', door.url], env, { node, cwd: w.top }).status, 0)
    assert.equal(await within(ended, 'the background ended'), 0)
    const seen = fs.readFileSync(record, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    const own = fs.realpathSync(ROOT), homes = realHome()
    const named = seen.map((x) => ({ ...x, at: path.resolve(w.top, x.what) }))
    assert.ok(named.some((x) => inside(w.top, x.at)), 'the record holds the fixture\'s own paths')
    assert.deepEqual(named.filter((x) => homes.some((h) => inside(h, x.at)) && !inside(own, x.at) && !inside(ROOT, x.at)).map((x) => x.what), [])
    assert.deepEqual(named.filter((x) => x.kind === 'start' && x.what === SANDBOX), [], 'sandbox-exec never started')
  } finally { if (held.exitCode === null) held.kill(); await door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('every test starts atelier connect through connect-world.js alone, so none runs it without a fixture', () => {
  const spawned = /spawn(?:Sync)?\(\s*process\.execPath\s*,\s*\[[^\]]*(?:\bCLI\b|cli\.js)/
  for (const f of fs.readdirSync(HERE).filter((n) => n.endsWith('.js') && n !== 'connect-world.js')) {
    const text = fs.readFileSync(path.join(HERE, f), 'utf8')
    if (!/connect/.test(f) && !/'connect'/.test(text)) continue
    assert.doesNotMatch(text, spawned, `${f} starts atelier by itself`)
    assert.doesNotMatch(text, /import\s*\{[^}]*\bCLI\b[^}]*\}\s*from\s*'\.\/connect-world\.js'/, f)
  }
})
