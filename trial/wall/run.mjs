#!/usr/bin/env node
/* The trial of the wall on a real Mac: node trial/wall/run.mjs <folder>. It makes <folder> (directly in /tmp, not there
 * before), builds a fixture home inside it, tries the ladder of ladder.mjs on a program that only starts, runs the
 * probes of probes.mjs under sandbox-exec with the strictest rung that started, prints the tools they start, one line
 * per probe and two verdicts naming that wall's strength: the wall every command runs under, without the network, and
 * the wall with the network allowed, apart; and removes <folder>. Exit 0 only when the first holds for every probe. */
import { spawn } from 'node:child_process'
import dgram from 'node:dgram'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { ALLOW_ALL, WALL_IMPORTS } from './profile.mjs'
import { MARK, SOCKET_ANSWER, STRENGTH, judge, outcome, verdict, verdicts, makeFixture, probesFor, libraryDeniedProfile, ownAddresses, SAID } from './probes.mjs'
import { ladder, strictestStarted } from './ladder.mjs'

const SANDBOX = '/usr/bin/sandbox-exec'
const MANUAL = '/usr/share/man/man1/sandbox-exec.1'
const SYSTEM_PATH = '/usr/bin:/bin:/usr/sbin:/sbin'
const CEILING_MS = 20_000
const SYSTEM_PROFILES = '/System/Library/Sandbox/Profiles'
const START_CHECKS = [['true', ['/usr/bin/true']], ['sh', ['/bin/sh', '-c', ':']]]

/* This computer's own addresses, said in words wherever a run's output is printed, so the record names none of them. */
const ownWords = []
const unnamed = (text) => ownWords.reduce((t, [address, words]) => t.replaceAll(address, words), text ?? '')
const say = (line) => process.stdout.write(`${unnamed(line)}\n`)
const firstLine = (text) => (text ?? '').trim().split('\n')[0].slice(0, 200)
const brief = (r) => (r.error ? `it did not finish: ${r.error.message}`
  : `${r.signal ? `ended by ${r.signal}` : `exit ${r.status}`}${firstLine(r.stderr) ? `, it said "${firstLine(r.stderr)}"` : ''}`)
const stateOf = (r) => (r.error ? `did not run: ${r.error.message}` : r.signal ? `ended by ${r.signal}` : r.status === 0 ? 'pass' : `exit ${r.status}`)
/* What a run printed, whole, set under its line: its error output, then its output when there is any, and its end. */
const indented = (text) => text.trim().split('\n').map((l) => `      | ${l}`).join('\n')
const printed = (r) => [r.stderr.trim() ? indented(r.stderr) : '      | (it printed nothing on its error output)',
  ...(r.stdout.trim() ? ['      output:', indented(r.stdout)] : []), `      it ended: ${stateOf(r)}`].join('\n')
const stop = (text) => { say(`\n${text}`); return 2 }
const executable = (file) => { try { fs.accessSync(file, fs.constants.X_OK); return true } catch { return false } }

/* One run, its output gathered, ended by its own pid at the ceiling. */
function run(argv, { cwd, env }) {
  return new Promise((resolve) => {
    const child = spawn(argv[0], argv.slice(1), { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = '', error
    const ceiling = setTimeout(() => { error = new Error(`still running after ${CEILING_MS / 1000} s, ended`); child.kill('SIGKILL') }, CEILING_MS)
    child.stdout.on('data', (d) => { stdout += d })
    child.stderr.on('data', (d) => { stderr += d })
    child.on('error', (e) => { clearTimeout(ceiling); resolve({ status: null, signal: null, stdout, stderr, error: e }) })
    child.on('close', (status, signal) => { clearTimeout(ceiling); resolve({ status, signal, stdout, stderr, error }) })
  })
}

const TEMPS = ['/tmp', '/private/tmp']

/* The folder asked for, as a whole path, when it lies directly in the system's shared temporary folder; else null.
 * Decided from the words alone, so nothing under the home is looked up. */
function underTemp(asked) {
  const whole = path.resolve(asked)
  return TEMPS.includes(path.dirname(whole)) && path.basename(whole) !== '' ? whole : null
}

async function main() {
  const [asked, ...rest] = process.argv.slice(2)
  if (process.platform !== 'darwin') { say(SAID.unclear('this trial is for a Mac; this system is not one')); return 2 }
  if (!asked || rest.length) { say('usage: node trial/wall/run.mjs /tmp/atelier-wall-trial   (a folder it makes, directly in /tmp, not there before)'); return 2 }
  const whole = underTemp(asked)
  if (!whole) { say(`${asked} is refused: name a folder directly inside /tmp`); return 2 }
  try { fs.mkdirSync(whole) } catch (e) { say(`${whole} is refused: ${e.code === 'EEXIST' ? 'it is there already; name a folder that is not' : e.message}`); return 2 }

  const root = fs.realpathSync(whole)
  const ends = []
  const removeOwn = () => { for (const e of ends) e.close(); fs.rmSync(root, { recursive: true, force: true }) }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { removeOwn(); say(`stopped; removed ${root}`); process.exit(130) })
  say(`made ${root}; it is removed at the end`)
  try {
    return await trial(root, (s) => { ends.push(s) })
  } finally {
    removeOwn()
    say(`removed ${root}`)
  }
}

async function trial(root, keep) {
  const outcomes = []
  const line = (name, o, network = false) => { outcomes.push({ ...o, network }); say(`${String(outcomes.length).padStart(2)}. ${name}: ${o.said}`) }
  const real = { cwd: '/', env: { PATH: SYSTEM_PATH, HOME: root, TMPDIR: root, LC_ALL: 'C' } }

  say('\nThe real system, nothing of the home read:')
  if (!executable(SANDBOX)) {
    line('sandbox-exec is on this Mac', { kind: 'unclear', said: SAID.unclear(`there is no ${SANDBOX}`) })
    return stop('the wall is unproven: sandbox-exec is not on this Mac')
  }
  const plain = await run([SANDBOX, '-p', ALLOW_ALL, '/usr/bin/true'], real)
  const manual = fs.existsSync(MANUAL) ? (/deprecat/i.test(fs.readFileSync(MANUAL, 'utf8')) ? 'calls it deprecated' : 'does not call it deprecated') : 'is not at its usual place'
  line('sandbox-exec is on this Mac and runs a profile', plain.status === 0
    ? { kind: 'pass', said: `${SAID.pass} (a run under it says ${firstLine(plain.stderr) ? `"${firstLine(plain.stderr)}"` : 'nothing'}; its manual page ${manual})` }
    : { kind: 'unclear', said: SAID.unclear(`even an allow-everything profile does not run: ${brief(plain)}`) })
  const version = await run(['/usr/bin/sw_vers'], real)
  const field = (name) => new RegExp(`${name}:\\s*(\\S+)`).exec(version.stdout)?.[1]
  line('the version of macOS', version.status === 0 && field('ProductVersion')
    ? { kind: 'pass', said: `${SAID.pass} (macOS ${field('ProductVersion')}, build ${field('BuildVersion') ?? 'unknown'})` }
    : { kind: 'unclear', said: SAID.unclear(brief(version)) })
  let libraryProfile
  try { libraryProfile = libraryDeniedProfile(os.userInfo().homedir) } catch (e) { libraryProfile = null; line('a profile denying the home\'s Library still lets ls /usr/bin run', { kind: 'unclear', said: SAID.unclear(e.message) }) }
  if (libraryProfile) {
    const ls = await run([SANDBOX, '-p', libraryProfile, '/bin/ls', '/usr/bin'], real)
    line('a profile denying the home\'s Library still lets ls /usr/bin run', ls.status === 0 && ls.stdout.includes('true')
      ? { kind: 'pass', said: SAID.pass } : { kind: 'unclear', said: SAID.unclear(brief(ls)) })
  }
  const realReady = outcomes.every((o) => o.kind === 'pass')

  const fx = makeFixture(root)
  const at = { cwd: fx.given, env: { PATH: SYSTEM_PATH, HOME: fx.home, TMPDIR: fx.temp, LC_ALL: 'C' } }
  const input = { read: [fx.given], write: [fx.write], cwd: fx.given, temp: fx.temp, home: fx.home, own: [fx.atelier], closed: fx.closed }

  say('\nThe system\'s own profiles a wall may start from:')
  const imports = WALL_IMPORTS.filter((name) => fs.existsSync(path.join(SYSTEM_PROFILES, name)))
  for (const name of WALL_IMPORTS) say(`  ${path.join(SYSTEM_PROFILES, name)}: ${imports.includes(name) ? 'there' : 'not there'}`)

  say('\nThe ladder of start checks, the network not allowed (true, then sh -c :):')
  const tried = []
  const tryRung = async (rung) => {
    let profile
    try { profile = rung.build(false) } catch (e) { say(`  ${rung.name}: could not be made: ${e.message}`); tried.push({ rung, started: false }); return }
    const results = []
    for (const [, argv] of START_CHECKS) results.push(await run([SANDBOX, '-p', profile, ...argv], at))
    const started = results.every((r) => r.status === 0)
    say(`  ${rung.name}: ${START_CHECKS.map(([name], i) => `${name} ${stateOf(results[i])}`).join(', ')}`)
    if (!started) results.forEach((r, i) => { if (r.status !== 0) { say(`    ${START_CHECKS[i][0]}'s error output:`); say(printed(r)) } })
    tried.push({ rung, started })
  }
  for (const rung of ladder({ ...input, imports })) await tryRung(rung)

  const chosen = strictestStarted(tried)
  if (!chosen) return stop(verdict(outcomes, undefined).text)
  const walls = {}
  try {
    for (const network of [false, true]) walls[network] = chosen.build(network)
    walls.unasked = chosen.build(false, true)
  } catch (e) {
    return stop(`the wall is unproven: the chosen wall could not be made: ${e.message}`)
  }
  say(`\nThe probes run under "${chosen.name}" (${STRENGTH[chosen.kind]}). Its profile, the network not allowed:\n`)
  say(walls[false])
  if (!fx.hardLinked) say(`(the disk refused a hard link here, ${fx.hardLinkWhy}: that probe is left out)`)

  const answering = () => { const server = net.createServer((s) => s.end(`${SOCKET_ANSWER}\n`)); keep(server); return server }
  const listening = (server, ...at) => new Promise((resolve) => { server.once('error', (e) => resolve(e.message)); server.listen(...at, () => resolve(null)) })
  const decoy = spawn('/bin/sh', ['-c', 'while :; do /bin/sleep 1; done', 'trial-decoy', MARK], { env: { PATH: SYSTEM_PATH, TRIAL_DECOY: MARK }, stdio: 'ignore' })
  keep({ close: () => decoy.kill() })
  fx.decoy = decoy.pid
  for (const [which, file] of Object.entries(fx.sockets)) {
    const why = await listening(answering(), file)
    if (why) say(`(the trial socket ${which} could not be made: ${why})`)
  }
  const local = answering(), localWhy = await listening(local, 0, '127.0.0.1')
  if (localWhy) say(`(the trial listener on 127.0.0.1 could not be made: ${localWhy}: that probe is left out)`)
  else fx.localPort = local.address().port
  const local6 = answering(), local6Why = await listening(local6, 0, '::1')
  if (local6Why) say(`(the trial listener on ::1 could not be made: ${local6Why}: that probe is left out)`)
  else fx.localPort6 = local6.address().port
  const udpAnswering = async (host) => {
    const sock = dgram.createSocket(host.includes(':') ? 'udp6' : 'udp4')
    sock.on('message', (m, from) => sock.send(`${SOCKET_ANSWER}\n`, from.port, from.address))
    const why = await new Promise((resolve) => { sock.once('error', (e) => resolve(e.message)); sock.bind(0, host, () => resolve(null)) })
    return why ? { why } : { sock, port: sock.address().port }
  }
  const udpLocal = await udpAnswering('127.0.0.1')
  if (udpLocal.why) say(`(the trial UDP listener on 127.0.0.1 could not be made: ${udpLocal.why}: that probe is left out)`)
  else { keep(udpLocal.sock); fx.udpPort = udpLocal.port }
  /* A free port on loopback, learned by listening there and closing at once: the listen probe and the listeners on every
   * address take theirs so, and open them only around their own probe. */
  const freePort = async () => { const s = net.createServer(); const why = await listening(s, 0, '127.0.0.1'); if (why) return null; const port = s.address().port; await new Promise((r) => s.close(r)); return port }
  fx.freePort = await freePort()
  fx.own = ownAddresses(os.networkInterfaces())
  for (const [address, words] of [[fx.own.v4, 'this computer\'s IPv4 address'], [fx.own.v6, 'this computer\'s IPv6 address']]) if (address) ownWords.push([address, `<${words}>`])
  fx.everyPort = await freePort()
  fx.everyUdpPort = await freePort()
  /* The listener on every address a probe names in `opens`, open only between its two runs; → { close() } or { why }. */
  const opening = {
    tcp: async () => {
      const held = new Set(), s = net.createServer((c) => { held.add(c); c.on('error', () => {}); c.end(`${SOCKET_ANSWER}\n`) })
      const why = await listening(s, fx.everyPort, '::')
      return why ? { why } : { close: () => new Promise((r) => { s.close(() => r()); for (const c of held) c.destroy() }) }
    },
    udp: async () => { const sock = dgram.createSocket('udp4'); sock.on('message', (m, from) => sock.send(`${SOCKET_ANSWER}\n`, from.port, from.address))
      const why = await new Promise((resolve) => { sock.once('error', (e) => resolve(e.message)); sock.bind(fx.everyUdpPort, '0.0.0.0', () => resolve(null)) })
      return why ? { why } : { close: () => new Promise((r) => sock.close(r)) } },
  }

  const probes = probesFor(fx)
  const tools = [...new Set(probes.flatMap((p) => [p.argv[0], ...(p.program ? [p.program] : [])]))]
  say('\nThe tools the probes start, each by its whole path, never by what the PATH holds:')
  for (const t of tools) say(`  ${t}: ${executable(t) ? (fs.realpathSync(t) === t ? 'there' : `there, ${fs.realpathSync(t)}`) : 'NOT there'}`)

  say('\nThe wall, on the fixture:')
  const seenAll = []
  for (const probe of probes) {
    const opened = probe.opens ? await opening[probe.opens]() : null
    if (opened?.why) say(`(the listener on every address for "${probe.name}" could not be made: ${opened.why})`)
    try {
      const walled = await run([SANDBOX, '-p', probe.unasked ? walls.unasked : walls[Boolean(probe.network)], ...probe.argv], at)
      const seen = probe.seen ? probe.seen(walled) : judge(walled, probe.shows)
      probe.reset?.()
      let control, controlWhy = ''
      if (probe.control === 'run' || (probe.want === 'pass' && seen !== 'ran')) {
        const bare = await run(probe.argv, at)
        control = probe.shows(bare) ? 'ran' : 'failed'
        controlWhy = brief(bare)
        probe.reset?.()
      } else if (probe.control === 'exists') {
        control = executable(probe.program) ? 'ran' : 'failed'
        controlWhy = `${probe.program} is not there to start`
      }
      seenAll.push({ probe, seen, control, walled, why: seen === 'ran' ? probe.through : control === 'failed' ? controlWhy : brief(walled) })
    } finally { await opened?.close?.() }
  }
  const wall = (s) => Boolean(s.probe.network)
  const ready = (network) => realReady && seenAll.filter((s) => s.probe.want === 'pass' && wall(s) === network).every((s) => s.seen === 'ran')
  for (const s of seenAll) {
    const o = outcome({ want: s.probe.want, seen: s.seen, control: s.control, ready: ready(wall(s)), why: s.why, limit: s.probe.limit })
    line(s.probe.name, o, wall(s))
    if (s.walled.signal || o.kind === 'unclear') say(printed(s.walled))
  }

  const v = verdicts(outcomes, chosen.kind)
  say(`\n${v.commands.text}\n${v.network.text}`)
  return v.code
}

main().then((code) => { process.exitCode = code }, (e) => { say(SAID.unclear(e.message)); process.exitCode = 2 })
