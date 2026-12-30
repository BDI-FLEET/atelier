// A command of the session road that outlives its connection (connect-session.js, connect-run.js, connect-line.js): real
// commands on macOS's own sshd, started by this program on 127.0.0.1 alone, with the system's ssh as her computer runs it,
// beside one run of the line whose door and own ssh are stand-ins (machine-door.js), her computer's end played by the test.
// Every key and the state folder are made at run time in the system's temporary folder; every process started here is ended
// by its pid. Skipped where macOS's own sshd, ssh and ssh-keygen are not there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { spawnSync } from 'node:child_process'
import { sessionSsh } from './session-ssh.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { world, OURS, OURS_PEM, PERSON, MACHINE } from './connect-world.js'
import { within } from './connect-host.js'

const READY = process.platform === 'darwin' && ['/usr/sbin/sshd', '/usr/bin/ssh', '/usr/bin/ssh-keygen'].every((p) => fs.existsSync(p))
const SKIP = READY ? false : "macOS's own sshd, ssh and ssh-keygen alone"
const HOST = 'http://127.0.0.1:9', COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Studio laptop'

const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-held-')))
process.env.XDG_CONFIG_HOME = path.join(top, 'config')
process.on('exit', () => fs.rmSync(top, { recursive: true, force: true }))
const { startSshd, sessionPlace } = await import('../connect-sshd.js')
const { holdLine } = await import('../connect-line.js')
const { commandsDoor, runGiving } = await import('../connect-run.js')
const { runPlace } = await import('../connect-workspace.js')
const { sessionRun } = await import('../connect-session.js')
const { keepLineSignin } = await import('../connect-signin.js')
const { machineKey } = await import('../connect-key.js')
const { FIXTURE_HOME } = await import('../connect-home.js')
const { lineKeyOf, MACHINES_DOOR_PATH } = await import('../machine-line.js')
const { sessionWord } = await import('../machine-session.js')
const { RUN_SAYS } = await import('../machine.js')
const { RUN_OVER_KEPT } = await import('../limits.js')
const { changeAs, changeEntry, logPath, openDoor, readState, runSwitchedOn, WORK_SOCKET } = await import('../connect-state.js')

const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(what, look, ms = 15_000) {
  for (const from = Date.now(); ;) { const v = look(); if (v) return v; assert.ok(Date.now() - from < ms, `within ${ms} ms: ${what}`); await sleep(30) }
}
const read = (file) => { try { return fs.readFileSync(file, 'utf8') } catch { return '' } }

/* Her computer's key and its known host, for the sshd this program starts. */
function computerKey(name) {
  const key = path.join(top, name)
  assert.equal(spawnSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', key]).status, 0)
  return { key, pub: fs.readFileSync(`${key}.pub`, 'utf8').trim().split(' ').slice(0, 2).join(' ') }
}
function knownHost() {
  const known = path.join(top, 'known')
  fs.writeFileSync(known, `atelier-session ${fs.readFileSync(`${sessionPlace().hostKey}.pub`, 'utf8').trim().split(' ').slice(0, 2).join(' ')}\n`)
  return known
}

test("a program this Mac's own sshd started, and what it runs, live on where their connection is lost and where the sshd that listens is stopped", { skip: SKIP }, async () => {
  const helper = path.join(top, 'helper.mjs'), { key, pub } = computerKey('first')
  fs.writeFileSync(helper, `import fs from 'node:fs'; import { spawn } from 'node:child_process'
const at = process.env.SSH_ORIGINAL_COMMAND
process.stdin.on('error', () => {}).on('end', () => fs.appendFileSync(at, 'input ended\\n')).resume()
const c = spawn('/bin/sleep', ['30'], { stdio: 'ignore', detached: true })
fs.writeFileSync(at, process.pid + ' ' + c.pid + '\\n')
setInterval(() => fs.appendFileSync(at, 'lives\\n'), 100)
`)
  const sshd = await startSshd({ key: pub, run: { host: HOST, person: PERSON, token: 't', home: top, system: 'darwin', bounds: { atOnce: 3 } }, command: [process.execPath, helper] })
  assert.equal(sshd.why, undefined, sshd.why)
  const known = knownHost(), started = []
  const begun = async (name) => {
    const at = path.join(top, name), cut = new AbortController(), ended = sessionSsh({ port: sshd.port, key, known, word: at, signal: cut.signal })
    const pids = await until(`${name} began`, () => /^(\d+) (\d+)\n/.exec(read(at))?.slice(1).map(Number))
    started.push(...pids)
    return { at, cut, ended, pids }
  }
  const livesOn = async (x, why) => {
    const lines = () => read(x.at).split('\n').filter((l) => l === 'lives').length, from = lines()
    await until(`${why}: its helper goes on`, () => lines() >= from + 20)
    assert.ok(x.pids.every(alive), `${why}: the helper and what it runs`)
  }
  try {
    const lost = await begun('lost'), stopped = await begun('stopped')
    lost.cut.abort()
    await lost.ended
    await until('its input ended', () => read(lost.at).includes('input ended'))
    await livesOn(lost, 'its connection lost')
    await sshd.stop()
    assert.equal(alive(sshd.pid), false, 'the sshd that listened is gone')
    await livesOn(stopped, 'the listener stopped')
    stopped.cut.abort()
    await stopped.ended
    await livesOn(stopped, 'then its connection lost too')
  } finally {
    await sshd.stop()
    for (const pid of started) try { process.kill(pid, 'SIGKILL') } catch {}
  }
})

const hostKeyOf = () => lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const idOf = (n) => `ra-${String(n).padStart(2, '0').repeat(16)}`
/* Her whole computer given at `url`, or what is left of it at another level; `off` her commands switched off. */
const giving = (url) => runGiving({ host: url, person: PERSON, name: NAME, token: () => null, did: () => {} })
const given = (url) => { changeAs(url, PERSON, { gives: true }, (e) => runSwitchedOn(e, new Date().toISOString())); assert.ok(giving(url).setLevel('whole')) }

/**
 * One run of the line with her whole computer given, her computer's end the test's: `join({ held, hostKey, heldMs })` its
 * next joining, `held` the ids its first frame lists, → the hello; `command(n, sh)` a real one over this Mac's own sshd as
 * the system's ssh asks it, → { pid() of its shell once it began, out(), gone() }; `cut()` the line and every ssh of hers gone at once;
 * `frame(f)` one asked of the Mac, → its answer; `ended(n)` once that command's end is in the log; `skew` what is added to
 * the clock that tells a sleep; `knock(v)` a joining said with a vouch of `v`, which this Mac dials nothing for; `abort()` the run
 * ended, → once it is over.
 */
async function heldLine() {
  const w = world(), door = await machinesDoor({ key: OURS_PEM }), url = door.url, skew = { ms: 0 }
  process.env.XDG_CONFIG_HOME = w.config
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [url]: { machine: MACHINE, person: PERSON, allowed: [] } }))
  keepLineSignin(url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  given(url)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') }), ac = new AbortController()
  fs.symlinkSync('/usr/bin/ssh-keygen', path.join(bin, 'ssh-keygen'))
  const line = holdLine({ host: url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home, say: () => {}, signal: ac.signal,
    clock: () => Date.now() + skew.ms, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, wokeLookMs: 100 }, run: { env: {}, settings: { stopGraceMs: 300 } } })
  await door.open()
  const { key, pub } = computerKey(`key-${crypto.randomBytes(4).toString('hex')}`), first = hostKeyOf(), pids = [], ssh = new Set()
  let end = null, n = 1
  const frame = (f) => { end.send({ n: ++n, ...f }); return end.next() }
  const log = () => read(logPath()).split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const s = {
    url, w, log, skew, frame, bells: () => door.bells.length,
    async join({ held, hostKey = first, heldMs = 60_000 } = {}) {
      await door.open()
      end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey })).dialled()
      end.hostKey(hostKey)
      return (await frame({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ssh: { key: pub, chunkBytes: 65536, windowBytes: 1 << 20, streams: 4 },
        run: { unwalled: true, whole: true, atOnce: 3, ...(heldMs ? { heldMs } : {}), ...(held ? { held } : {}) } } })).hello
    },
    command(n, sh) {
      const at = path.join(w.top, `pid-${n}`), gone = new AbortController(), port = Number(/127\.0\.0\.1:(\d+)/.exec(fs.readFileSync(sessionPlace(url).conf, 'utf8'))[1])
      const over = sessionSsh({ port, key, known: knownHost(), signal: gone.signal, word: sessionWord({ id: idOf(n), command: `echo $$ > '${at}'; ${sh}`, folder: null, why: 'to see it go on' }) }).finally(() => ssh.delete(gone))
      ssh.add(gone)
      return { over, pid: async () => { const pid = Number(await until(`command ${n} began`, () => read(at).trim())); pids.push(pid); return pid } }
    },
    knock: (v) => { door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey: first, ...v })) },
    abort() { ac.abort(); return line },
    async cut() {
      const bells = door.bells.length
      end.close()
      door.closeBell('gone')
      for (const g of ssh) g.abort()
      await until('the bell rung again', () => door.bells.length > bells)
    },
    ended: (n) => until(`command ${n} ended`, () => log().some((l) => ['ran', 'run-stopped'].includes(l.did) && l.command?.includes(`pid-${n}'`))),
    asked: (n) => frame({ runHeld: idOf(n) }).then(({ n: _, ...said }) => said),
    async stop() {
      ac.abort()
      await within(line, 'the line ended')
      for (const pid of pids) try { process.kill(-pid, 'SIGKILL') } catch {}
      await door.close()
      fs.rmSync(w.top, { recursive: true, force: true })
    },
  }
  return s
}
const NOT_HELD = { notHeld: true }

test("a real command goes on while its line is gone, and once the same computer joined again and lists it, is answered with what it printed until that computer says it is over", { skip: SKIP }, async () => {
  const s = await heldLine()
  try {
    assert.deepEqual((await s.join()).can, ['run', 'run-unwalled', 'run-whole', 'run-ssh', 'run-many', 'run-held'])
    const pids = [await s.command(1, 'sleep 2; echo survived the drop').pid(), await s.command(2, 'echo ended in the gap').pid()]
    await s.ended(2)
    await s.cut()
    assert.ok(alive(pids[0]), 'it goes on with no line')
    await s.join({ held: [idOf(1), idOf(2)] })
    const [first, second] = [await s.asked(1), await s.asked(2)]
    assert.deepEqual([first, second].map((a) => [a.ran?.exit, a.ran?.ended, a.ran?.by]), [[0, 'exit', 'level'], [0, 'exit', 'level']], JSON.stringify([first, second]))
    assert.match(first.ran.output, /survived the drop\n$/)
    assert.match(second.ran.output, /ended in the gap\n$/)
    assert.deepEqual(await s.asked(1), first, 'asked again before it is over, as where the answer was lost with the line')
    assert.equal((await s.frame({ over: idOf(1) })).ok, true)
    assert.deepEqual(await s.asked(1), NOT_HELD, 'and kept no more')
    assert.equal(s.log().filter((l) => l.command?.includes('survived')).length, 1, 'it ran once')
    const place = await runPlace(s.url, idOf(4), () => {})
    await place.over({ ran: { ended: 'stopped' } })
    assert.deepEqual(await s.asked(4), NOT_HELD, 'an answer that is not whole is none')
  } finally { await s.stop() }
})

test("a computer that does not say how long a command goes on without its line is never told of it, and its command ends with the line", { skip: SKIP }, async () => {
  const s = await heldLine()
  try {
    assert.deepEqual((await s.join({ heldMs: null })).can, ['run', 'run-unwalled', 'run-whole', 'run-ssh', 'run-many'])
    const pid = await s.command(1, 'sleep 60').pid()
    await s.cut()
    await until('ended with its line', () => !alive(pid))
    await s.join({ heldMs: null, held: [idOf(1)] })
    assert.deepEqual(await s.asked(1), NOT_HELD)
  } finally { await s.stop() }
})

/* What ends a command held here and drops what is kept of another: `act` done in the gap, `back` before the next joining, `rejoins` how that joins, `rings` where the act rings the bell anew. */
const HOUR = 3_600_000
const CONTROLS = {
  'commands switched off, as Pause does': { act: (s) => giving(s.url).off(), back: (s) => given(s.url) },
  'a lower level': { act: (s) => giving(s.url).setLevel('ask'), back: (s) => given(s.url) },
  'her whole computer taken back': { act: (s) => giving(s.url).setLevel('unwalled'), back: (s) => given(s.url) },
  'its time passed': { heldMs: 1500 },
  'its time passed on a clock set back': { heldMs: 1500, act: (s) => { s.skew.ms = -HOUR } },
  'a sleep longer than its time': { act: (s) => { s.skew.ms = HOUR }, rings: true },
  'a first frame that does not list it': { rejoins: { held: [idOf(3)] } },
  "another computer's key": { rejoins: { hostKey: hostKeyOf() } },
}
for (const [what, { heldMs, act, back, rejoins, rings }] of Object.entries(CONTROLS))
  test(`held past its line, a command is ended and what is kept of another dropped by ${what}`, { skip: SKIP }, async () => {
    const s = await heldLine(), held = [idOf(1), idOf(2)]
    try {
      await s.join({ heldMs })
      const pid = await s.command(1, 'echo printed before; sleep 60').pid(), other = await s.command(2, 'sleep 0.7; echo kept').pid()
      await s.cut()
      assert.ok(alive(pid) && alive(other), 'both go on with no line')
      await s.ended(2)
      const rung = s.bells()
      act?.(s)
      if (!rejoins) await until('ended before any line came back', () => !alive(pid))
      if (rings) await until('the bell rung again', () => s.bells() > rung)
      back?.(s)
      await s.join({ held, ...rejoins })
      if (rejoins) await until('ended as the next joining began', () => !alive(pid))
      await s.ended(1)
      const first = await s.asked(1)
      assert.ok(first.notHeld || (first.ran.ended === 'stopped' && first.ran.output === ''), `at most that it was stopped: ${JSON.stringify(first)}`)
      assert.deepEqual(await s.asked(2), NOT_HELD)
    } finally { await s.stop() }
  })

for (const [what, vouch] of [['of another computer', { computer: 'computer:9f8e7d6c5b4a3f2e' }], ['whose vouch does not count', { lifeMs: -HOUR }]])
  test(`a joining ${what} ends what is held at once and drops what is kept, before the right computer is back`, { skip: SKIP }, async () => {
    const s = await heldLine()
    try {
      await s.join()
      const pid = await s.command(1, 'sleep 60').pid()
      await s.command(2, 'echo kept').pid()
      await s.ended(2)
      await s.cut()
      s.knock(vouch)
      await until('ended', () => !alive(pid))
      await s.join({ held: [idOf(1), idOf(2)] })
      assert.deepEqual(await s.asked(2), NOT_HELD)
    } finally { await s.stop() }
  })

test("the run ended with its line gone, as by Disconnect, ends a held command at once, though the run itself still waits for its host", { skip: SKIP }, async () => {
  const s = await heldLine(), fetched = globalThis.fetch
  let release, over = false
  const answers = new Promise((r) => { release = r }), waiting = []
  try {
    await s.join()
    const pid = await s.command(1, 'sleep 60').pid()
    globalThis.fetch = async (at, ...more) => { if (String(at).endsWith('/report')) { waiting.push(at); await answers } return fetched(at, ...more) }
    await s.cut()
    await until('the run waits for its host', () => waiting.length > 0)
    assert.ok(alive(pid))
    void s.abort().then(() => { over = true })
    await until('ended', () => !alive(pid))
    assert.equal(over, false, 'before the run is over')
  } finally { globalThis.fetch = fetched; release(); await s.stop() }
})

/* The commands of one run (commandsDoor) on a joining whose computer holds them, no command started: `stopped` the ids told to end. */
function heldDoor() {
  const w = world(), stopped = []
  process.env.XDG_CONFIG_HOME = w.config
  changeEntry(HOST, (e) => { e.machine = MACHINE; e.person = PERSON })
  given(HOST)
  const runs = commandsDoor({ host: HOST, person: PERSON, machine: MACHINE, ctx: { system: 'darwin', home: w.home }, here: () => true, allowed: () => [], own: [], agent: () => 'Bayard', notice: () => {}, report: () => {},
    joinedTo: () => ({ computer: COMPUTER, key: 'k' }) })
  runs.bounds({ unwalled: true, whole: true, atOnce: 3, heldMs: 60_000 })
  return { runs, stopped, place: (n) => runs.onSession(idOf(n), () => stopped.push(n)), end: () => { runs.end(); fs.rmSync(w.top, { recursive: true, force: true }) } }
}
const ranAs = (ended, output) => ({ ran: { exit: ended === 'exit' ? 0 : null, ended, output, hidden: 0, cut: false, ms: 5, by: 'level' } })

test("a computer already waiting for a held command as she pauses, lowers the level or ends the run is answered that it was stopped, nothing it printed, and what was kept of another is dropped", async () => {
  for (const act of [() => giving(HOST).off(), () => giving(HOST).setLevel('ask'), null]) {
    const d = heldDoor()
    try {
      const [first, second, third] = [1, 2, 3].map(d.place)
      const waits = [1, 2].map((n) => d.runs.onHeld(idOf(n)))
      third.answered(ranAs('exit', 'kept\n'))
      third.over()
      assert.deepEqual(d.runs.onHeld(idOf(3)), ranAs('exit', 'kept\n'))
      if (act) { act(); d.runs.watch() } else d.runs.close()
      assert.deepEqual(d.stopped, [1, 2])
      first.answered(ranAs('stopped', 'printed before\n'))
      second.answered(ranAs('exit', 'printed too\n'))
      for (const p of [first, second]) p.over()
      assert.deepEqual(await Promise.all(waits), [ranAs('stopped', ''), NOT_HELD])
      assert.deepEqual([1, 2, 3].map((n) => d.runs.onHeld(idOf(n))), [ranAs('stopped', ''), NOT_HELD, NOT_HELD])
    } finally { d.end() }
  }
})

test("a command this Mac said it does not hold, or heard is over, is given no place after, whatever came between, and the ids so remembered are bounded", () => {
  const d = heldDoor()
  try {
    assert.deepEqual(d.runs.onHeld(idOf(1)), NOT_HELD)
    d.runs.onOver(idOf(2))
    for (const n of [1, 2]) assert.deepEqual(d.place(n), { refused: RUN_SAYS.stopped })
    assert.equal(d.place(3).refused, undefined, 'another takes its place')
    for (let i = 0; i < RUN_OVER_KEPT; i++) d.runs.onOver(`ra-${i.toString(16).padStart(32, '0')}`)
    assert.equal(d.place(1).refused, undefined, 'the oldest forgotten')
  } finally { d.end() }
})

test("a command ends where the program that holds its place is gone, as one killed hard, and never goes on without it", { skip: SKIP }, async () => {
  const w = world(), runFile = path.join(w.top, 'run.json'), at = path.join(w.top, 'pid')
  process.env.XDG_CONFIG_HOME = w.config
  changeEntry(HOST, (e) => { e.machine = MACHINE; e.person = PERSON })
  given(HOST)
  const door = await openDoor(), work = path.join(door.folder, WORK_SOCKET), places = []
  const server = net.createServer((c) => { places.push(c); c.once('data', () => c.write('{"ok":true}\n')) })
  await new Promise((r) => server.listen(work, r))
  changeEntry(HOST, (e) => { e.running = { token: door.token, door: door.door, pid: process.pid, joined: true, work } })
  fs.writeFileSync(runFile, JSON.stringify({ config: w.config, host: HOST, person: PERSON, token: door.token, home: w.home, system: 'darwin', bounds: { runMs: 60_000, outputChars: 1000, commandChars: 1000, whyChars: 200, stopGraceMs: 300, atOnce: 3, heldMs: 60_000 } }))
  const input = new PassThrough()
  try {
    const answer = sessionRun({ runFile, word: sessionWord({ id: idOf(1), command: `echo $$ > '${at}'; sleep 60`, folder: null, why: 'to see it end' }), env: { PATH: '/usr/bin:/bin', HOME: w.home }, input })
    const pid = Number(await until('it began', () => read(at).trim()))
    input.end()
    await sleep(500)
    assert.ok(alive(pid), 'its input closed ends nothing')
    places[0].destroy()
    assert.equal((await within(answer, 'its answer')).ran.ended, 'stopped')
    assert.equal(alive(pid), false)
  } finally {
    server.close()
    door.close()
    fs.rmSync(w.top, { recursive: true, force: true })
  }
})
