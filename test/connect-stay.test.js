// connect-stay.js: "this computer stays connected", set up for the user alone with the system's own way of starting a
// program at log in: a LaunchAgent on macOS, a task at logon on Windows. Nothing here calls launchctl or schtasks or
// writes under the real home folder: the home is a folder made here, every call goes to a stand-in that records it, and
// the test reads the files and arguments each system would get.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { stayOn, stayOff, stayState, stayStart, stayPlan, stayName, stayRestart, movedTo, moveStarts, backgroundEnd, backgroundSay, backgroundLog, stableNode, STAY_SAYS } from '../connect-stay.js'
import { STAY_THROTTLE_S } from '../limits.js'
import * as limits from '../limits.js'
import { MAC_APP, MAC_STAYS, MODES } from './on-windows.js'

const HOST = 'https://portal.example.com'
const MAC_NODE = '/opt/node/bin/node', MAC_CLI = '/opt/lib/node_modules/atelier/cli.js'
const WIN_NODE = 'C:\\Program Files\\nodejs\\node.exe', WIN_CLI = 'C:\\Users\\ana\\AppData\\Roaming\\npm\\node_modules\\atelier\\cli.js'
const WIN_ENV = { SystemRoot: 'C:\\Windows', USERDOMAIN: 'HALDEN', USERNAME: 'ana', PATH: 'C:\\Windows\\System32' }

/* A home folder and a state folder made here, and the paths a real install would name, which exist in it. */
function world() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-stay-')))
  const home = path.join(top, 'home'), state = path.join(home, '.config', 'atelier'), bin = path.join(top, 'bin'), lib = path.join(top, 'lib')
  for (const d of [home, bin, lib]) fs.mkdirSync(d, { recursive: true })
  const node = path.join(bin, 'node'), cli = path.join(lib, 'cli.js')
  fs.writeFileSync(node, '')
  fs.writeFileSync(cli, '')
  return { top, home, state, node, cli, done: () => fs.rmSync(top, { recursive: true, force: true }) }
}

/* A stand-in for the system's tools: each call recorded with what any file it names held at that moment, answered by `codes`. */
function runner(codes = () => 0) {
  const calls = []
  const run = async (cmd, args) => {
    const held = Object.fromEntries(args.filter((a) => typeof a === 'string' && fs.existsSync(a) && fs.statSync(a).isFile()).map((a) => [a, fs.readFileSync(a)]))
    calls.push({ cmd, args, held })
    return { code: codes(cmd, args), out: '', err: '' }
  }
  return { run, calls, said: () => calls.map(({ cmd, args }) => [cmd, ...args]) }
}
/* The system's answers once what ran was unloaded: launchctl print finds no such service. */
const unloads = (cmd, args) => (args[0] === 'print' ? 113 : 0)

const mac = (w, o = {}) => ({ system: 'darwin', host: HOST, home: w.home, uid: 501, node: w.node, cli: w.cli, stateDir: w.state,
  env: { PATH: '/opt/node/bin:/usr/bin', XDG_CONFIG_HOME: path.join(w.home, '.config'), ATELIER_HOST: 'https://elsewhere.example.com', SOME_TOKEN: 'never carried' }, ...o })
const win = (w, o = {}) => ({ system: 'win32', host: HOST, home: 'C:\\Users\\ana', node: WIN_NODE, cli: WIN_CLI, stateDir: w.state, env: WIN_ENV, ...o })
const filesUnder = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile()).sort() : [])

const LABEL = 'atelier.connect.portal.example.com'
const plistOf = (w) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>Label</key>
\t<string>${LABEL}</string>
\t<key>ProgramArguments</key>
\t<array>
\t\t<string>${w.node}</string>
\t\t<string>${w.cli}</string>
\t\t<string>connect</string>
\t\t<string>background</string>
\t\t<string>--host</string>
\t\t<string>${HOST}</string>
\t</array>
\t<key>EnvironmentVariables</key>
\t<dict>
\t\t<key>PATH</key>
\t\t<string>/opt/node/bin:/usr/bin</string>
\t\t<key>XDG_CONFIG_HOME</key>
\t\t<string>${path.join(w.home, '.config')}</string>
\t</dict>
\t<key>WorkingDirectory</key>
\t<string>${w.home}</string>
\t<key>RunAtLoad</key>
\t<true/>
\t<key>KeepAlive</key>
\t<dict>
\t\t<key>Crashed</key>
\t\t<true/>
\t</dict>
\t<key>ThrottleInterval</key>
\t<integer>${STAY_THROTTLE_S}</integer>
\t<key>LimitLoadToSessionType</key>
\t<string>Aqua</string>
</dict>
</plist>
`

test('on macOS staying on writes one LaunchAgent of the user in her own home and loads it into her own session, with no administrator and no other file', { skip: MAC_STAYS }, async () => {
  const w = world()
  try {
    const r = runner(unloads), plist = path.join(w.home, 'Library', 'LaunchAgents', `${LABEL}.plist`)
    const done = await stayOn(mac(w), r)
    assert.deepEqual(done, { said: STAY_SAYS.on('portal.example.com') })
    assert.deepEqual(filesUnder(w.home), [plist])
    assert.equal(fs.readFileSync(plist, 'utf8'), plistOf(w))
    assert.equal(fs.statSync(plist).mode & 0o777, 0o644)
    assert.deepEqual(r.said(), [
      ['/bin/launchctl', 'bootout', `gui/501/${LABEL}`],
      ['/bin/launchctl', 'print', `gui/501/${LABEL}`],
      ['/bin/launchctl', 'enable', `gui/501/${LABEL}`],
      ['/bin/launchctl', 'bootstrap', 'gui/501', plist],
    ])
    assert.equal(String(r.calls[3].held[plist]), plistOf(w), 'the file is whole before it is loaded')
    assert.equal(r.calls.some(({ args }) => args.some((a) => /sudo|system\/|\/Library\/LaunchDaemons/.test(a))), false)
  } finally { w.done() }
})

test('staying on over a setup that runs waits until macOS has unloaded it before loading the new one, and a load that fails sets up again what was there', { skip: MAC_STAYS }, async () => {
  const w = world()
  try {
    const plist = path.join(w.home, 'Library', 'LaunchAgents', `${LABEL}.plist`)
    await stayOn(mac(w), runner(unloads))
    const before = fs.readFileSync(plist, 'utf8')
    const other = path.join(w.top, 'lib', 'other.js')
    fs.writeFileSync(other, '')
    let stillLoaded = 2
    const r = runner((cmd, args) => (args[0] === 'print' ? (stillLoaded-- > 0 ? 0 : 113) : 0))
    assert.deepEqual(await stayOn(mac(w, { cli: other }), { ...r, pause: async () => {} }), { said: STAY_SAYS.on('portal.example.com') })
    const said = r.said().map((c) => c[1])
    const out = said.indexOf('bootout'), lastLook = said.lastIndexOf('print'), load = said.indexOf('bootstrap')
    assert.ok(out >= 0 && said.indexOf('print') > out, `a look after the unload: ${said}`)
    assert.ok(load > lastLook, `the load only after a look found it gone: ${said}`)
    assert.equal(said.filter((x) => x === 'print').length, 3, 'looked until it was gone')
    assert.ok(fs.readFileSync(plist, 'utf8').includes(other), 'the new setup')
    const failed = runner((cmd, args) => (args[0] === 'print' ? 113 : args[0] === 'bootstrap' && fs.readFileSync(plist, 'utf8').includes('broken.js') ? 5 : 0))
    const broken = path.join(w.top, 'lib', 'broken.js')
    fs.writeFileSync(broken, '')
    const kept = fs.readFileSync(plist, 'utf8')
    assert.match((await stayOn(mac(w, { cli: broken }), { ...failed, pause: async () => {} })).why, /code 5/)
    assert.equal(fs.readFileSync(plist, 'utf8'), kept, 'what was set up before is there again, never nothing')
    assert.equal(failed.said().filter((c) => c[1] === 'bootstrap').length, 2, 'and loaded again')
    assert.notEqual(before, kept)
    const neither = runner((cmd, args) => (args[0] === 'print' ? 113 : args[0] === 'bootstrap' ? 5 : 0))
    const back = (await stayOn(mac(w, { cli: broken }), { ...neither, pause: async () => {} })).why
    assert.equal(fs.readFileSync(plist, 'utf8'), kept, 'what was set up before is back in its place')
    assert.match(back, /next time you log in/, `a setup put back that did not load again is not said loaded: ${back}`)
  } finally { w.done() }
})

test('staying off on macOS unloads the LaunchAgent from her session and removes its file, and says so plainly when it was never set', { skip: MAC_STAYS }, async () => {
  const w = world()
  try {
    await stayOn(mac(w), runner(unloads))
    const r = runner()
    assert.deepEqual(await stayOff(mac(w), r), { said: STAY_SAYS.off })
    assert.deepEqual(r.said(), [['/bin/launchctl', 'bootout', `gui/501/${LABEL}`]])
    assert.deepEqual(filesUnder(w.home), [])
    assert.deepEqual(await stayOff(mac(w), runner(() => 3)), { said: STAY_SAYS.wasOff })
  } finally { w.done() }
})

test('the state on macOS reads the file and the user\'s session and changes nothing: off, on, on from the next log in, or on but starting a program that is gone or another', { skip: MAC_STAYS }, async () => {
  const w = world()
  try {
    const off = runner(() => 113)
    assert.deepEqual(await stayState(mac(w), off), { on: false, said: STAY_SAYS.notOn })
    await stayOn(mac(w), runner(unloads))
    const before = filesUnder(w.home).map((f) => [f, fs.readFileSync(f, 'utf8')])
    const r = runner()
    assert.deepEqual(await stayState(mac(w), r), { on: true, said: STAY_SAYS.on('portal.example.com') })
    assert.deepEqual(r.said(), [['/bin/launchctl', 'print', `gui/501/${LABEL}`]])
    assert.deepEqual(filesUnder(w.home).map((f) => [f, fs.readFileSync(f, 'utf8')]), before, 'nothing changed')
    assert.deepEqual(await stayState(mac(w), runner(() => 113)), { on: true, said: STAY_SAYS.nextLogIn })
    assert.deepEqual(await stayState(mac(w, { env: { PATH: '/usr/bin' } }), runner()), { on: true, said: STAY_SAYS.on('portal.example.com') }, 'asked from a shell with another PATH, the same program')
    assert.deepEqual(await stayState(mac(w, { cli: path.join(w.top, 'other', 'cli.js') }), runner()), { on: true, said: STAY_SAYS.other }, 'another copy of atelier than the one asking')
    fs.rmSync(w.node)
    assert.deepEqual(await stayState(mac(w), runner()), { on: true, said: STAY_SAYS.gone }, 'node moved or updated away')
  } finally { w.done() }
})

const taskOf = () => `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>atelier connect: this computer stays connected to portal.example.com</Description>
  </RegistrationInfo>
  <Triggers>
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>HALDEN\\ana</UserId>
    </LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>HALDEN\\ana</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>false</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${WIN_NODE}</Command>
      <Arguments>${WIN_CLI} connect background --host ${HOST}</Arguments>
      <WorkingDirectory>C:\\Users\\ana</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`
const utf16 = (text) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text.replaceAll('\n', '\r\n'), 'utf16le')])

test('on Windows staying on registers one task of the user at her logon from a file of its own, with no administrator, no time limit and no battery stop, and removes that file', async () => {
  const w = world()
  try {
    const r = runner(), xml = path.join(w.state, 'stay-portal.example.com.xml')
    assert.deepEqual(await stayOn(win(w), r), { said: STAY_SAYS.on('portal.example.com') })
    assert.deepEqual(r.said(), [['C:\\Windows\\System32\\schtasks.exe', '/Create', '/TN', 'Atelier connect portal.example.com', '/XML', xml, '/F']])
    assert.deepEqual(r.calls[0].held[xml], utf16(taskOf()))
    assert.deepEqual(filesUnder(w.state), [], 'the task\'s file is removed once the system took it')
    assert.equal(r.calls[0].args.some((a) => /\/RL|HIGHEST|\/RU|SYSTEM/i.test(a)), false)
  } finally { w.done() }
})

test('on Windows staying off ends the task\'s run and deletes the task, and the state asks the system and changes nothing', async () => {
  const w = world()
  try {
    const r = runner()
    assert.deepEqual(await stayOff(win(w), r), { said: STAY_SAYS.off })
    assert.deepEqual(r.said(), [
      ['C:\\Windows\\System32\\schtasks.exe', '/End', '/TN', 'Atelier connect portal.example.com'],
      ['C:\\Windows\\System32\\schtasks.exe', '/Delete', '/TN', 'Atelier connect portal.example.com', '/F'],
    ])
    assert.deepEqual(await stayOff(win(w), runner(() => 1)), { said: STAY_SAYS.wasOff })
    const q = runner()
    assert.deepEqual(await stayState(win(w), q), { on: true, said: STAY_SAYS.on('portal.example.com') })
    assert.deepEqual(q.said(), [['C:\\Windows\\System32\\schtasks.exe', '/Query', '/TN', 'Atelier connect portal.example.com']])
    assert.deepEqual(await stayState(win(w), runner(() => 1)), { on: false, said: STAY_SAYS.notOn })
  } finally { w.done() }
})

test('once she mended an end, the background is started again at once by the system, on its own name, and a computer not set to stay connected starts nothing', async () => {
  const w = world()
  try {
    const r = runner()
    assert.deepEqual(await stayStart(mac(w), r), { started: false })
    assert.deepEqual(r.calls, [], 'no file, no call')
    if (!MAC_STAYS) {
      await stayOn(mac(w), runner(unloads))
      assert.deepEqual(await stayStart(mac(w), r), { started: true })
      assert.deepEqual(r.said(), [['/bin/launchctl', 'kickstart', `gui/501/${LABEL}`]])
    }
    const q = runner()
    assert.deepEqual(await stayStart(win(w), q), { started: true })
    assert.deepEqual(q.said(), [['C:\\Windows\\System32\\schtasks.exe', '/Run', '/TN', 'Atelier connect portal.example.com']])
    assert.deepEqual(await stayStart(win(w), runner(() => 1)), { started: false })
  } finally { w.done() }
})

test('a path with spaces, quotes or markup reaches the plist and the task as text, never as markup or as a second argument', async () => {
  const w = world()
  try {
    if (!MAC_STAYS) {
      const odd = path.join(w.top, 'a & b <c> "d"'), node = path.join(odd, 'node'), cli = path.join(odd, 'cli.js')
      fs.mkdirSync(odd)
      fs.writeFileSync(node, '')
      fs.writeFileSync(cli, '')
      const text = stayPlan(mac(w, { node, cli })).text
      assert.ok(text.includes(`<string>${odd.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')}/node</string>`))
      assert.equal(text.includes('<c>'), false)
    }
    const winCli = 'C:\\Users\\ana\\a & b\\say "hi"\\cli.js'
    const task = stayPlan(win(w, { cli: winCli })).text
    assert.ok(task.includes('<Arguments>&quot;C:\\Users\\ana\\a &amp; b\\say \\&quot;hi\\&quot;\\cli.js&quot; connect background --host https://portal.example.com</Arguments>'))
    assert.equal(stayName('http://localhost:4350'), 'localhost-4350')
  } finally { w.done() }
})

test('staying on refuses a copy of atelier that would be gone, a host that is no address, a system other than macOS and Windows, and a failed load, leaving nothing set up', async () => {
  const w = world()
  try {
    const npx = path.join(w.home, '.npm', '_npx', 'f00d', 'node_modules', 'atelier', 'cli.js')
    for (const [o, why] of [...(MAC_STAYS ? [] : [[mac(w, { cli: npx }), STAY_SAYS.temporary]]), [mac(w, { host: 'portal.example.com' }), STAY_SAYS.notAHost], [mac(w, { system: 'linux' }), STAY_SAYS.system],
      [mac(w, { node: 'node' }), STAY_SAYS.notWhole], [win(w, { cli: 'C:\\Users\\ana\\_npx\\f00d\\cli.js' }), STAY_SAYS.temporary], [win(w, { env: { SystemRoot: 'C:\\Windows' } }), STAY_SAYS.noUser]]) {
      const r = runner()
      assert.deepEqual(await stayOn(o, r), { why })
      assert.deepEqual(r.calls, [])
    }
    if (!MAC_STAYS) {
      const failed = runner((cmd, args) => (args[0] === 'bootstrap' ? 5 : unloads(cmd, args)))
      assert.deepEqual(await stayOn(mac(w), failed), { why: STAY_SAYS.failed(5) })
      assert.deepEqual(filesUnder(w.home), [], 'the file written for it is removed again')
    }
    const winFailed = runner(() => 1)
    assert.deepEqual(await stayOn(win(w), winFailed), { why: STAY_SAYS.failed(1) })
    assert.deepEqual(filesUnder(w.state), [])
  } finally { w.done() }
})

test('every end the line meets in the background is final, so neither system starts it again, and macOS starts it again only after the program was ended by a crash signal, never after an exit code', () => {
  for (const result of [{ code: 0 }, { code: 1, why: 'another atelier connect signed in as you opened its line in place of this one: this one ends' }, { code: 3, why: 'your sign-in ended' }, { code: 1, why: 'the system\'s key changed' }])
    assert.deepEqual(backgroundEnd(result), { exit: 0, why: result.why ?? null }, JSON.stringify(result))
  const w = world()
  try {
    if (!MAC_STAYS) {
      const text = stayPlan(mac(w)).text
      assert.match(text, /<key>KeepAlive<\/key>\n\t<dict>\n\t\t<key>Crashed<\/key>\n\t\t<true\/>\n\t<\/dict>/)
      assert.equal(/SuccessfulExit|<key>KeepAlive<\/key>\n\t<true\/>/.test(text), false, 'an exit is never a reason to start again')
    }
    assert.equal(/RestartOnFailure|<Repetition>/.test(stayPlan(win(w)).text), false)
  } finally { w.done() }
})

test('the background\'s lines go to a log of its own in Atelier\'s state folder, readable by the user alone and moved aside past its bound, so it never grows without end', () => {
  const w = world()
  try {
    const file = backgroundLog(w.state, HOST)
    assert.equal(file, path.join(w.state, 'background-portal.example.com.log'))
    const say = backgroundSay({ file, bytes: 60, now: () => Date.parse('2026-12-14T10:00:00.000Z') })
    say('The line is open.')
    assert.equal(fs.readFileSync(file, 'utf8'), '2026-12-14T10:00:00.000Z · The line is open.\n')
    if (!MODES) assert.deepEqual([fs.statSync(file).mode & 0o777, fs.statSync(w.state).mode & 0o777], [0o600, 0o700])
    say('Connected to Bayard. Nothing is allowed yet.')
    say('Disconnected.')
    assert.equal(fs.readFileSync(`${file}.1`, 'utf8').split('\n').length - 1, 2)
    assert.equal(fs.readFileSync(file, 'utf8'), '2026-12-14T10:00:00.000Z · Disconnected.\n')
    assert.deepEqual(fs.readdirSync(w.state).sort(), ['background-portal.example.com.log', 'background-portal.example.com.log.1'])
  } finally { w.done() }
})

test('the node a machine stays connected with is the one on PATH that leads to the running node, so an update of node in place keeps it, else the running node itself', () => {
  const w = world()
  try {
    const cellar = path.join(w.top, 'Cellar', 'node', '24.1.0', 'bin'), stable = path.join(w.top, 'homebrew', 'bin')
    fs.mkdirSync(cellar, { recursive: true })
    fs.mkdirSync(stable, { recursive: true })
    fs.writeFileSync(path.join(cellar, 'node'), '')
    fs.symlinkSync(path.join(cellar, 'node'), path.join(stable, 'node'))
    const running = path.join(cellar, 'node')
    assert.equal(stableNode(running, [w.home, stable].join(path.delimiter)), path.join(stable, 'node'))
    assert.equal(stableNode(running, path.dirname(w.node)), running, 'a node on PATH that is another program is not taken')
    assert.equal(stableNode(running, ''), running)
  } finally { w.done() }
})

/* The variable the installer's launcher names itself in, read from limits.js. */
const LAUNCHER = limits.LAUNCHER_VARIABLE
const shQuoted = (p) => `'${p.replaceAll("'", "'\\''")}'`
const xmlText = (p) => p.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
/* A launcher as the installer writes one, in a folder of its own: its own whole path in the program's variable, then a
 * node and `cli`, each a word of sh between single quotes; → its path. */
function launcherIn(w, { cli = w.cli, dir = path.join(w.top, "a launcher's place", 'bin') } = {}) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o755 })
  const file = path.join(dir, 'atelier')
  fs.writeFileSync(file, `#!/bin/sh\n${LAUNCHER}=${shQuoted(file)}\nexport ${LAUNCHER}\nexec ${shQuoted(w.node)} ${shQuoted(cli)} "$@"\n`, { mode: 0o755 })
  return file
}
const throughLauncher = (w, launcher, o = {}) => mac(w, { uid: process.getuid(), env: { ...mac(w).env, [LAUNCHER]: launcher }, ...o })

test('started through the installer\'s launcher, which names itself in the program\'s own variable, staying connected runs that launcher alone, no node and no path of the program, so an update keeps it', { skip: MAC_APP }, async () => {
  const w = world()
  try {
    const launcher = launcherIn(w), o = throughLauncher(w, launcher)
    const plan = stayPlan(o)
    assert.deepEqual(plan.program, [launcher, 'connect', 'background', '--host', HOST])
    assert.ok(plan.text.includes(`<key>ProgramArguments</key>\n\t<array>\n\t\t<string>${xmlText(launcher)}</string>\n\t\t<string>connect</string>`), plan.text)
    assert.equal(plan.text.includes(w.node) || plan.text.includes(w.cli), false, 'neither node nor the program\'s own path')
    assert.equal(plan.text.includes(LAUNCHER), false, 'the variable is the launcher\'s to set, never carried')
    await stayOn(o, runner(unloads))
    assert.deepEqual(await stayState(o, runner()), { on: true, said: STAY_SAYS.on('portal.example.com') })
    assert.deepEqual(await stayState(mac(w, { uid: process.getuid() }), runner()), { on: true, said: STAY_SAYS.other }, 'asked by this copy started without its launcher')
    fs.rmSync(launcher)
    assert.deepEqual(await stayState(o, runner()), { on: true, said: STAY_SAYS.gone }, 'the launcher gone, as after an uninstall, is said at the next status and setup')
  } finally { w.done() }
})

test('the launcher in the program\'s variable is taken only as a whole path to a plain file of this user, which only it may change, that names this very copy\'s cli.js, else the paths as before', { skip: MAC_APP }, () => {
  const w = world()
  try {
    const before = [w.node, w.cli, 'connect', 'background', '--host', HOST]
    const launcher = launcherIn(w), programOf = (o) => stayPlan(o).program
    fs.symlinkSync(path.join(w.top, 'lib'), path.join(w.top, 'lib-by-another-name'))
    const named = launcherIn(w, { cli: path.join(w.top, 'lib-by-another-name', 'cli.js'), dir: path.join(w.top, 'named', 'bin') })
    assert.deepEqual(programOf(throughLauncher(w, named)), [named, 'connect', 'background', '--host', HOST], 'cli.js named by another path to the same file')
    fs.symlinkSync(launcher, path.join(w.top, 'link-to-launcher'))
    const other = path.join(w.top, 'other', 'cli.js')
    fs.mkdirSync(path.dirname(other))
    fs.writeFileSync(other, '')
    const otherCopy = launcherIn(w, { cli: other, dir: path.join(w.top, 'other-copy', 'bin') })
    for (const [why, o] of [
      ['no variable', mac(w, { uid: process.getuid() })],
      ['a path that is not whole', throughLauncher(w, 'atelier')],
      ['a link to the launcher', throughLauncher(w, path.join(w.top, 'link-to-launcher'))],
      ['a launcher of another copy, as its variable passed on to this one', throughLauncher(w, otherCopy)],
      ['a launcher of another user', throughLauncher(w, launcher, { uid: process.getuid() + 1 })],
      ['nothing there', throughLauncher(w, path.join(w.top, 'none'))],
    ]) assert.deepEqual(programOf(o), before, why)
    for (const [why, change, undo] of [
      ['a launcher others may change', () => fs.chmodSync(launcher, 0o775), () => fs.chmodSync(launcher, 0o755)],
      ['a launcher it may not run', () => fs.chmodSync(launcher, 0o644), () => fs.chmodSync(launcher, 0o755)],
      ['in a folder others may change', () => fs.chmodSync(path.dirname(launcher), 0o777), () => fs.chmodSync(path.dirname(launcher), 0o755)],
      ['below a folder others may change', () => fs.chmodSync(path.dirname(path.dirname(launcher)), 0o777), () => fs.chmodSync(path.dirname(path.dirname(launcher)), 0o755)],
    ]) {
      change()
      try { assert.deepEqual(programOf(throughLauncher(w, launcher)), before, why) } finally { undo() }
    }
    assert.deepEqual(programOf(throughLauncher(w, launcher)), [launcher, 'connect', 'background', '--host', HOST], 'the launcher as the installer leaves it')
    fs.symlinkSync(path.join(w.top, "a launcher's place"), path.join(w.top, 'via'))
    assert.deepEqual(programOf(throughLauncher(w, path.join(w.top, 'via', 'bin', 'atelier'))), [launcher, 'connect', 'background', '--host', HOST], 'named through a link to its folder, the path the checks read is the one started')
  } finally { w.done() }
})

test('after an update puts the launcher over another copy, the run before hands over only where the system starts that launcher and it starts, and the restart ends the running one before it starts the next', { skip: MAC_APP }, async () => {
  const w = world()
  try {
    const launcher = launcherIn(w), o = throughLauncher(w, launcher), uid = process.getuid()
    await stayOn(o, runner(unloads))
    assert.equal(movedTo({ env: o.env, cli: w.cli, uid }), null, 'the launcher still starts this copy')
    const next = path.join(w.top, 'release.next', 'app', 'cli.js')
    fs.mkdirSync(path.dirname(next), { recursive: true })
    fs.writeFileSync(next, '')
    launcherIn(w, { cli: next })
    const moved = movedTo({ env: o.env, cli: w.cli, uid })
    assert.deepEqual([moved?.launcher, moved?.cli], [launcher, next], 'the launcher now starts the new copy')
    fs.rmSync(w.cli)
    assert.equal(movedTo({ env: o.env, cli: w.cli, uid })?.cli, next, 'also once the copy before is gone, as the installer removes it')
    assert.equal(movedTo({ env: o.env, cli: w.cli, uid: uid + 1 }), null, 'a launcher another user owns is never followed')

    const refused = runner((cmd, args) => (cmd === launcher && args[0] === 'help' ? 1 : 0))
    assert.equal(await moveStarts(o, moved, refused), false, 'a new copy that does not start is not handed the line')
    assert.equal(refused.said().some((c) => c.includes('kickstart')), false, 'and nothing asks the system to end the run before')
    const starts = runner()
    assert.equal(await moveStarts(o, moved, starts), true)
    assert.deepEqual(starts.said(), [[launcher, 'help']], 'only the new copy is started, to see that it starts')

    fs.writeFileSync(w.cli, '')
    await stayOn(mac(w, { uid }), runner(unloads))
    const other = runner()
    assert.equal(await moveStarts(o, moved, other), false, 'where the system starts another program than that launcher, the line is never let go for it')
    assert.deepEqual(other.said(), [])

    const restart = runner()
    assert.equal(await stayRestart(o, restart), true)
    assert.deepEqual(restart.said(), [['/bin/launchctl', 'kickstart', '-k', `gui/${uid}/${LABEL}`]])
    assert.equal(await stayRestart(o, runner(() => 1)), false, 'a restart the system refused is said as refused, so the run before holds the line again')
  } finally { w.done() }
})
