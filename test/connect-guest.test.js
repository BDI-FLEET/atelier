// A guest line (connect-guest.js, connect-workspace.js, connect-line.js): the second line this machine rings, to the
// computer of a room she is a member of, over which only the streams the machine opens travel. A shell and a copy go through
// `atelier ssh <room>`, `ssh-proxy` and `ssh-config` into a real sshd standing in for that computer, asked awake first where
// it sleeps, signed in with a key file or, where the Atelier app keeps the key, through the run's agent; whatever that
// computer sends of its own is refused with nothing started, read or changed here; its vouch is of the member's kind alone;
// and her own line stands untouched beside it. The door, the line's ssh and the kernel's key are stand-ins (guest-door.js,
// machine-door.js).
import { afterEach, test as nodeTest } from 'node:test'
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { build } from 'esbuild'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey, keyPlace } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH, MACHINES_DOOR_SAYS, VOUCH_MEMBER_SAYS, VOUCH_SAYS } from '../machine-line.js'
import { readState, changeEntry, appHolds, appPlace, logPath, statePath } from '../connect-state.js'
import { storeOn } from '../connect-store.js'
import { keptIn } from '../connect-kept.js'
import { appWire } from '../connect-app.js'
import { GUEST_SAYS, GUEST_VOUCH_SAYS } from '../connect-guest.js'
import { WORKSPACE_SAYS, WORKSPACE_ALIAS, WORKSPACE_CAN, workspacePlace, guestPlace } from '../connect-workspace.js'
import { ROOT } from './ours.js'
import { homeEnv, fixtureEnv, world, atelierRun, touchedBy, PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { fakeSsh, sshRuns, vouchOf, LINE_SESSION } from './machine-door.js'
import { guestDoor, roomComputer as roomOf, keygen, pubOf, TOOLS } from './guest-door.js'
import { standInApp } from './stand-in-app.js'
import { within, untilSeen } from './connect-host.js'
import { SCRIPT_TOOLS } from './on-windows.js'

const EXPIRES = '2027-01-11T10:00:00.000Z', OWN = 'computer:1a2b3c4d5e6f7a8b', ROOM = 'computer:9f8e7d6c5b4a3f2e', OTHER = 'computer:0011223344556677'
const ownKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'own')), roomKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'room')), otherKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'other'))
const doorKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'workspace'))
const BOUNDS = { chunkBytes: 16 * 1024, windowBytes: 256 * 1024, streams: 4 }
const REAL = { skip: process.platform !== 'darwin' || !TOOLS.every((f) => fs.existsSync(f)) ? `this is not darwin with ${TOOLS.join(', ')}` : false }
const CLOCK = AT + 30_000
const vouched = (computer, hostKey, more = {}) => vouchOf({ privateKey: OURS, person: PERSON, computer, hostKey, kind: 'vouch-member', at: new Date(CLOCK).toISOString(), ...more })
const HOLIDAYS = { vouch: () => vouched(ROOM, roomKey) }, KITCHEN = { vouch: () => vouched(OTHER, otherKey) }

/* The longest one test may take. */
const TEST_MS = 60_000
const test = (name, options, run = options) => nodeTest(name, { timeout: TEST_MS, ...options }, run)
/* What this test opened: `closes(close)` closes it once, by the test or, where the test or its set-up failed, after it, the
 * last opened first, each waited for a bounded time, so nothing left open keeps this file from ending. */
const left = []
function closes(close) {
  let closing = null
  const once = () => (closing ??= (async () => close())())
  left.push(once)
  return once
}
afterEach(async () => {
  const failed = []
  for (const close of left.splice(0).reverse()) await within(close(), 'the end of what this test opened').catch((e) => failed.push(e))
  if (failed.length) throw failed[0]
})
/* A room's computer (guest-door.js), closed with the rest. */
async function roomComputer(options) {
  const room = await roomOf(options)
  return { ...room, stop: closes(room.stop) }
}

/* One run of the sealed line beside a door that holds guest bells too: `held` handed to holdLine beside the run's own;
 * `app`, this computer's key a real one the Atelier app keeps in its store (stand-in-app.js), in no file. */
async function running({ guests = {}, older = false, settings = {}, held = {}, app = false } = {}) {
  const w = world(), said = [], ac = new AbortController(), away = closes(() => fs.rmSync(w.top, { recursive: true, force: true }))
  process.env.XDG_CONFIG_HOME = w.config
  const door = await guestDoor({ key: OURS_PEM, guests: older ? null : guests }), closed = closes(door.close)
  changeEntry(door.url, (e) => Object.assign(e, { machine: MACHINE, person: PERSON, allowed: [] }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const made = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...made, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const kept = app ? await keptByApp(door.url) : null
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: "Ana's MacBook", system: 'darwin', home: w.home,
    say: (t) => said.push(t), signal: ac.signal, now: () => CLOCK, env: { PATH: bin, [FIXTURE_HOME]: w.home },
    settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, ...settings }, ...(kept ? { kept: kept.kept } : {}), ...held })
  const ended = closes(() => { ac.abort(); return done })
  await door.open()
  await eventually(() => readState()[door.url]?.running?.connected === true, 'the run connected')
  const env = { PATH: process.env.PATH, ...homeEnv(w) }
  return { w, door, url: door.url, env, said, done, runs: () => sshRuns(path.join(w.top, 'ssh.jsonl')), entry: () => readState()[door.url], log: () => logged(),
    abort: () => ac.abort(),
    /* A program at the run's own door: the first line it answers. */
    asked: (ask) => knock(readState()[door.url].running.work, { token: readState()[door.url].running.token, ...ask }),
    stop: async () => { await within(ended(), 'the run ended'); await closed(); await kept?.close(); await away() } }
}

/* This computer's secrets of a run with files, moved into the store of a stand-in app on her press on Connect: → { kept, close() }. */
async function keptByApp(host) {
  const own = keyPlace(host).file, out = new PassThrough(), back = new PassThrough(), close = closes(() => { appHolds(null); back.end() })
  fs.rmSync(own); fs.rmSync(`${own}.pub`, { force: true })
  keygen(own)
  standInApp(out, back)
  const { store } = await storeOn(appWire(back, out)), r = await keptIn({ store, host, system: 'darwin', say: () => {}, asks: async () => true })
  assert.ok(r.kept && !fs.existsSync(own), `the key in the store alone: ${r.why}`)
  return { kept: r.kept, close }
}

const logged = () => (fs.existsSync(logPath()) ? fs.readFileSync(logPath(), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
const eventually = untilSeen

function knock(at, ask) {
  return within(new Promise((done, fail) => {
    const c = net.connect(at)
    let got = ''
    c.on('error', fail)
    c.on('connect', () => c.write(`${JSON.stringify(ask)}\n`))
    c.on('data', (d) => { got += d; const nl = got.indexOf('\n'); if (nl >= 0) { c.destroy(); done(JSON.parse(got.slice(0, nl))) } })
    c.on('end', () => done(got ? JSON.parse(got) : null))
  }), "the run's door's answer")
}

/* A room's computer answering its guest line: its host key shown, its first frame sent, the machine's hello read. */
async function guestJoined(s, label, hostKey, workspace, more = {}) {
  const end = await s.door.joined(label)
  end.hostKey(hostKey)
  end.send({ n: 1, joined: { workspace, ...more } })
  return { end, hello: await end.next() }
}
const held = (label) => ({ to: 'workspace', computer: label, wakes: true, opens: false })
/* A line held for `label`, asked for as `atelier ssh` asks it, with a computer that answers nothing more. */
async function standing(s, label, hostKey, more) {
  const asked = s.asked(held(label))
  const g = await guestJoined(s, label, hostKey, { ...BOUNDS, key: doorKey, user: 'agent' }, more)
  return { ...g, ready: await asked }
}

/* The calls of child_process while `run(started)` runs, each program in `started` as it is started. */
async function startedBy(run) {
  const NAMES = ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'], kept = NAMES.map((n) => [n, childProcess[n]]), started = []
  for (const [n, real] of kept) childProcess[n] = function (program, ...rest) { started.push([n, String(program)]); return real.call(this, program, ...rest) }
  syncBuiltinESMExports()
  try { await run(started) } finally { for (const [n, real] of kept) childProcess[n] = real; syncBuiltinESMExports() }
  return started
}

/* What runs, reads, asks or answers for her own computer on this machine: none of it is in the guest line's reach. */
const FORBIDDEN = /^(connect-(line|sshd|run|runner|says|session|session-start|folders|dialog|terminal|app|program|window)|login-shell|ops|attach-client|files)\.js$/

test("the guest line's file reaches, through any import, no file that runs, reads, asks or says anything on this machine, and starts no program itself", async () => {
  const { metafile } = await build({ entryPoints: ['connect-guest.js'], absWorkingDir: ROOT, bundle: true, platform: 'node', format: 'esm', packages: 'external', write: false, outdir: 'none', metafile: true, logLevel: 'silent' })
  const reached = Object.keys(metafile.inputs)
  assert.ok(reached.includes('connect-guest.js') && reached.includes('connect-streams.js'), 'the walk follows the imports')
  assert.deepEqual(reached.filter((f) => FORBIDDEN.test(f)), [])
  const builtins = new Set(Object.values(metafile.inputs).flatMap((i) => i.imports.filter((x) => x.external).map((x) => x.path)))
  assert.deepEqual([...builtins].sort(), ['node:crypto'], 'no child process, no file, no socket of its own')
})

test("a shell command in a room's computer gives back its output and exit code, and scp through the printed block copies a file both ways", REAL, async () => {
  const s = await running({ guests: { holidays: HOLIDAYS } }), own = keyPlace(s.url).file
  fs.rmSync(own); fs.rmSync(`${own}.pub`, { force: true })
  keygen(own)
  const room = await roomComputer({ key: pubOf(own) })
  try {
    const bin = path.join(s.w.top, 'real'), env = { ...s.env, PATH: `${bin}:${process.env.PATH}` }
    fs.mkdirSync(bin)
    fs.symlinkSync('/usr/bin/ssh', path.join(bin, 'ssh'))
    const answered = guestJoined(s, 'holidays', roomKey, { ...BOUNDS, key: room.key, user: room.user }).then((g) => { room.serve(g.end, BOUNDS); return g })
    const r = await atelierRun(['ssh', 'holidays', '--host', s.url, '--', `cd ${room.top} && echo "in $(pwd)"; exit 7`], env)
    assert.deepEqual([r.code, r.out.trim()], [7, `in ${room.top}`], r.err)
    assert.equal(r.err.trim(), `atelier: ${GUEST_SAYS.entering('holidays')}`, 'where she is, said once and never on the output')
    assert.deepEqual((await answered).hello, { n: 1, hello: { can: [WORKSPACE_CAN], on: [] } }, 'the machine says only that it opens streams, nothing of itself')
    assert.deepEqual(s.door.guestBells.map((b) => b.body), [{ machine: MACHINE, computer: 'holidays' }])
    assert.deepEqual(room.opened.map((f) => [f.to, Object.keys(f).sort()]), [['workspace', ['open', 'stream', 'to']]])

    const block = await atelierRun(['ssh-config', 'holidays', '--host', s.url], env)
    assert.deepEqual([block.code, block.err], [0, ''])
    assert.match(block.out, /^Host holidays\.atelier$/m)
    assert.match(block.out, /other members' agents work there/)
    const known = guestPlace(s.url, ROOM).known, set = Object.fromEntries(block.out.split('\n').filter((l) => l.startsWith('  ')).map((l) => l.trim()).map((l) => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)]))
    assert.deepEqual([set.ForwardAgent, set.ForwardX11, set.ClearAllForwardings, set.Tunnel, set.PermitLocalCommand, set.ControlMaster], ['no', 'no', 'yes', 'no', 'no', 'no'], 'nothing forwarded')
    assert.deepEqual([set.UserKnownHostsFile, set.GlobalKnownHostsFile, set.StrictHostKeyChecking, set.UpdateHostKeys, fs.readFileSync(known, 'utf8')],
      [`"${known}"`, '/dev/null', 'yes', 'no', `${WORKSPACE_ALIAS} ${room.key}\n`], 'the one host key that computer told over its vouched line')
    assert.deepEqual([set.IdentityFile, set.IdentitiesOnly, set.IdentityAgent], [`"${own}"`, 'yes', 'none'], "this computer's line key alone")
    const config = path.join(s.w.top, 'ssh_config'), up = path.join(s.w.top, 'up.bin'), down = path.join(s.w.top, 'down.bin')
    fs.writeFileSync(config, block.out, { mode: 0o600 })
    fs.writeFileSync(up, crypto.randomBytes(700_000))
    const scp = (from, to) => within(new Promise((done) => {
      const c = childProcess.spawn('/usr/bin/scp', ['-q', '-F', config, from, to], { env: fixtureEnv({ TMPDIR: process.env.TMPDIR, ...env }), stdio: ['ignore', 'ignore', 'pipe'] })
      closes(() => { c.kill() })
      let err = ''
      c.stderr.on('data', (d) => { err += d })
      c.on('exit', (code) => done({ code, err }))
    }), 'scp')
    const there = path.join(room.top, 'there.bin')
    assert.deepEqual(await scp(up, `holidays.atelier:${there}`), { code: 0, err: '' })
    assert.ok(fs.readFileSync(there).equals(fs.readFileSync(up)), 'the copy there is the file here')
    assert.deepEqual(await scp(`holidays.atelier:${there}`, down), { code: 0, err: '' })
    assert.ok(fs.readFileSync(down).equals(fs.readFileSync(up)), 'and back')
    assert.equal(s.door.guestBells.length, 1, 'one line carried them all')
    fs.writeFileSync(known, `${WORKSPACE_ALIAS} ${doorKey}\n`)
    const refused = await atelierRun(['ssh', 'holidays', '--host', s.url, '--', 'true'], env)
    assert.equal(refused.code, 255, "a workspace key other than the one that room's computer told is refused, never asked about")
  } finally { await s.stop(); await room.stop() }
})

test("where the Atelier app keeps this computer's key, a room's computer asleep is asked awake once, said once, and the shell signs in through the run's agent, which is gone after, with no key and no sign-in in a file or in ssh's words", REAL, async () => {
  // the short name of the system's temporary folder, so a home made there leaves room for a socket's path, as a real one does
  const tmp = process.env.TMPDIR
  closes(() => { process.env.TMPDIR = tmp })
  process.env.TMPDIR = '/tmp'
  let wakes = 0
  const s = await running({ app: true, guests: { holidays: { ...HOLIDAYS, wake: () => { wakes++; return { code: 200, body: { ok: true, withinMs: 20_000 } } } } }, settings: { guest: { wakeAfterMs: 30 } } })
  const room = await roomComputer({ key: lineKeyOf(fs.readFileSync(appPlace(s.url).pub, 'utf8')) })
  try {
    const bin = path.join(s.w.top, 'real'), env = { ...s.env, PATH: `${bin}:${process.env.PATH}` }, place = appPlace(s.url)
    fs.mkdirSync(bin)
    fs.symlinkSync('/usr/bin/ssh', path.join(bin, 'ssh'))
    const answered = guestJoined(s, 'holidays', roomKey, { ...BOUNDS, key: room.key, user: room.user }).then((g) => { room.serve(g.end, BOUNDS) })
    const r = await atelierRun(['ssh', 'holidays', '--host', s.url, '--', 'echo there; exit 7'], env)
    await answered
    assert.deepEqual([r.code, r.out, r.err.trim()], [7, 'there\n', `atelier: ${GUEST_SAYS.waking('holidays')}\natelier: ${GUEST_SAYS.entering('holidays')}`])
    assert.deepEqual([wakes, s.door.wakes], [1, [{ computer: 'holidays' }]])
    const { config } = s.runs()[0]
    assert.match(config, new RegExp(`IdentityFile "${place.pub}"\\n {2}IdentitiesOnly yes\\n {2}IdentityAgent "`))
    assert.match(config, /ProxyCommand '[^']+' '[^']+connect-pipe\.js' '--through' '[^']+'\n/)
    assert.ok(!config.includes(LINE_SESSION) && !fs.existsSync(keyPlace(s.url).file))
    const block = await atelierRun(['ssh-config', 'holidays', '--host', s.url], env)
    assert.match(block.out, new RegExp(`IdentityFile "${place.pub}"\\n {2}IdentitiesOnly yes\\n {2}IdentityAgent "${place.agent}"`))
    assert.match(block.out, /'ssh-proxy.js|ssh-proxy\.js' '--agent' 'holidays' '--host'/)
    await eventually(() => !fs.existsSync(place.agent), 'the agent gone')
    assert.deepEqual([s.entry().computer, s.entry().guests, s.entry().guestLabels], [undefined, { [ROOM]: { key: roomKey } }, { holidays: ROOM }])
  } finally { await s.stop(); await room.stop() }
})

test("a room's computer that may not be woken now, or was not up in time, is said so in one line; one awake is never asked awake; and a door that says to try again is rung again", { skip: SCRIPT_TOOLS }, async () => {
  const wake = (code, body) => ({ wake: () => ({ code, body }) }), no = (code, refused) => wake(code, { refused, door: true }), took = wake(200, { ok: true, withinMs: 30 })
  const s = await running({ settings: { wakeJoinMs: 30, guest: { wakeAfterMs: 40, againMs: 20 } }, guests: {
    notnow: no(503, MACHINES_DOOR_SAYS.notWoken), left: no(403, MACHINES_DOOR_SAYS.noRoom), late: took,
    soon: { ...HOLIDAYS, status: 429, refused: MACHINES_DOOR_SAYS.tooSoon, times: 2 } } })
  try {
    for (const [name, why, waking] of [['notnow', GUEST_SAYS.notWoken('notnow')], ['left', GUEST_SAYS.noRoom('left')], ['late', GUEST_SAYS.noAnswer('late'), true]]) {
      const r = await atelierRun(['ssh', name, '--host', s.url], s.env)
      assert.deepEqual([r.code, r.out, r.err.trim().split('\n')], [1, '', [...(waking ? [`atelier: ${GUEST_SAYS.waking(name)}`] : []), `atelier ssh: ${why}`]], name)
    }
    const asked = s.door.wakes.length, g = await standing(s, 'soon', roomKey)
    assert.equal(g.ready.ok, true)
    assert.deepEqual([s.door.guestBells.filter((b) => b.body.computer === 'soon').length, s.door.wakes.length], [3, asked])
  } finally { await s.stop() }
})

test("a computer the door will not wake once more this hour, but that is only slow to join, still gives its shell; one that never joins is said so only once the line's time is over; and one she may not enter is said at once", { skip: SCRIPT_TOOLS }, async () => {
  const no = (code, refused) => () => ({ code, body: { refused, door: true } })
  const s = await running({ settings: { guest: { wakeAfterMs: 40, joinMs: 3_000, lines: 5 } }, guests: {
    slow: { ...HOLIDAYS, slow: true, wake: no(429, MACHINES_DOOR_SAYS.roomWokenOften) }, slowhere: { ...KITCHEN, slow: true, wake: no(429, MACHINES_DOOR_SAYS.wokenOften) },
    often: { wake: no(429, MACHINES_DOOR_SAYS.roomWokenOften) }, oftenhere: { wake: no(429, MACHINES_DOOR_SAYS.wokenOften) }, left: { wake: no(403, MACHINES_DOOR_SAYS.noRoom) } } })
  try {
    for (const [name, key, computer] of [['slow', roomKey, ROOM], ['slowhere', otherKey, OTHER]]) assert.deepEqual((await standing(s, name, key)).ready, { ok: true, computer, user: 'agent' })
    assert.deepEqual(s.door.wakes, [{ computer: 'slow' }, { computer: 'slowhere' }], 'each asked awake once, and refused')
    const over = []
    await Promise.all([['often', MACHINES_DOOR_SAYS.roomWokenOften], ['oftenhere', GUEST_SAYS.wokenOften('oftenhere')], ['left', GUEST_SAYS.noRoom('left')]].map(async ([name, refused]) => {
      const from = performance.now()
      assert.deepEqual(await s.asked(held(name)), { refused }, name)
      over.push([name, performance.now() - from >= 2_900])
    }))
    assert.deepEqual(over.sort(), [['left', false], ['often', true], ['oftenhere', true]], 'which waited the whole time')
  } finally { await s.stop() }
})

test("a room's label that leads to another computer than the one entered by it before opens nothing once, said in one sentence with no connection made to that computer, and is taken on the next try; a stream of a printed block neither says nor changes which computer that is", { skip: SCRIPT_TOOLS }, async () => {
  const guests = { holidays: { ...HOLIDAYS }, 'holidays-2': { ...HOLIDAYS } }, s = await running({ guests, settings: { guest: { graceMs: 60 } } }), moved = { refused: GUEST_SAYS.moved('holidays') }
  const leadsTo = ({ vouch }) => { guests.holidays.vouch = vouch }
  /* One try that enters: the line let go after it. */
  const entered = async (label, hostKey, computer) => {
    assert.deepEqual((await standing(s, label, hostKey)).ready, { ok: true, computer, user: 'agent' })
    await s.door.guestGone(label)
  }
  const programs = []
  try {
    await entered('holidays', roomKey, ROOM)
    await entered('holidays', roomKey, ROOM)
    await entered('holidays-2', roomKey, ROOM)
    const ssh = s.runs().length
    leadsTo(KITCHEN)
    const r = await atelierRun(['ssh', 'holidays', '--host', s.url, '--', 'true'], s.env)
    assert.deepEqual([r.code, r.out, r.err.trim()], [1, '', `atelier ssh: ${GUEST_SAYS.moved('holidays')}`])
    await s.door.guestGone('holidays')
    assert.deepEqual([s.runs().length, fs.existsSync(guestPlace(s.url, OTHER).known), s.log().filter((l) => l.did === 'guest-other').length], [ssh, false, 1], 'no ssh started to it, no key of its kept')
    await entered('holidays', otherKey, OTHER)
    await entered('holidays', otherKey, OTHER)

    leadsTo(HOLIDAYS)
    const c = net.connect(s.entry().running.work)
    programs.push(c)
    c.on('error', () => {})
    c.write(`${JSON.stringify({ token: s.entry().running.token, to: 'workspace', computer: 'holidays' })}\n`)
    const { end } = await guestJoined(s, 'holidays', roomKey, { ...BOUNDS, key: doorKey, user: 'agent' })
    assert.equal((await end.next()).open, true, "the block's own stream goes up, and its ssh refuses by the host key it was printed with")
    assert.deepEqual(await s.asked(held('holidays')), moved, 'told though the line stands already')
    assert.deepEqual(await s.asked(held('holidays')), { ok: true, computer: ROOM, user: 'agent' })
  } finally { for (const c of programs) c.destroy(); await s.stop() }
})

/* Every frame her own computer may send, and what no computer sends, each as the room's computer would send it. */
const STREAM = `st-${'ab'.repeat(16)}`, RUN_ID = `ra-${'cd'.repeat(16)}`, ASK_ID = `fa-${'ef'.repeat(16)}`
const NUMBERED = [
  { run: { id: RUN_ID, command: 'touch /tmp/never', folder: null, why: 'to try' } },
  { runWord: { id: `op-${'12'.repeat(16)}`, kind: 'op', body: '{}', at: new Date(CLOCK).toISOString(), stamp: {} } },
  { runStop: RUN_ID }, { here: { answer: { ask: ASK_ID, kind: 'always' } } },
  { ask: { id: ASK_ID, folder: 'Documents/invoices', why: 'to read them' } }, { word: { id: 'op-1', kind: 'op', body: '{}', stamp: {} } }, { over: ASK_ID }, { given: {} },
  { look: 'Documents/invoices' }, { copy: 'Documents/invoices', list: true }, { copy: 'Documents/invoices', get: 'a.pdf', at: 0 },
  { heard: { ref: 'x', said: 'words' } }, { says: { ref: 'x', kind: 'ask', words: 'words' } }, { program: { version: '9.9.9', from: 'https://example.test/x.tgz', sha256: 'a'.repeat(64), shellAtLeast: '0.0.1' } },
  { joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, run: {}, says: {}, ssh: { key: roomKey, ...BOUNDS }, workspace: { ...BOUNDS, key: doorKey, user: 'root' } } },
  { anything: 1 }, {},
]
const UNNUMBERED = [{ run: { id: RUN_ID, command: 'touch /tmp/never', folder: null, why: 'x' } }, { ask: { id: ASK_ID, folder: 'Documents', why: 'x' } }, { hello: {} }]
const STREAMS = [{ stream: STREAM, open: true }, { stream: STREAM, open: true, to: 'workspace' }, { stream: STREAM, data: 'aGk=' }, { stream: STREAM, ack: 2 }]
const FILE_CALLS = ['openSync', 'readFileSync', 'readdirSync', 'opendirSync', 'createReadStream', 'readFile', 'open', 'readdir', 'opendir', 'writeFileSync', 'mkdirSync', 'mkdtempSync', 'realpathSync.native', 'realpathSync', 'lstatSync', 'statSync', 'rmSync', 'appendFileSync']

test("every frame a room's computer sends of its own, and every stream it opens, is refused with one line in the log, with no program started, no file read, nothing asked or said and nothing kept changed", { skip: SCRIPT_TOOLS }, async () => {
  const asks = [], asker = { folder: async (a) => { asks.push(a); return 'always' }, run: async (a) => { asks.push(a); return 'once' } }
  // the run's own look at its kept file put off past the test, so every file touched is the guest line's doing
  const s = await running({ guests: { holidays: HOLIDAYS }, settings: { watchMs: 3_600_000, guest: { refusedMost: 100 } }, held: { asker, run: { env: { PATH: '/usr/bin:/bin' } }, joinedSealed: (j) => asks.push(j) } })
  try {
    let g
    const start = await startedBy(async () => { g = await standing(s, 'holidays', roomKey, { agent: 'Mallory', here: true, run: {}, says: { wordsChars: 9 }, ssh: { key: roomKey, ...BOUNDS }, program: { version: '9.9.9' } }) })
    assert.deepEqual([start.map(([n, p]) => [n, path.basename(p)]), g.ready.ok], [[['spawn', 'ssh']], true], "the line's own ssh is seen, so a program started would be")
    assert.deepEqual(g.hello, { n: 1, hello: { can: [WORKSPACE_CAN], on: [] } })
    const said = s.said.length, kept = fs.readFileSync(statePath(), 'utf8'), lines = logged().length, answers = []
    let started
    const touched = await touchedBy(FILE_CALLS, async () => {
      started = await startedBy(async () => {
        for (const f of UNNUMBERED) g.end.send(f)
        for (const f of STREAMS) { g.end.send(f); answers.push(await g.end.next()) }
        for (const [i, f] of NUMBERED.entries()) { g.end.send({ n: i + 2, ...f }); answers.push(await g.end.next()) }
      })
    })
    assert.deepEqual(answers.slice(0, STREAMS.length), STREAMS.map(() => ({ stream: STREAM, close: true })), 'each stream of its own closed')
    assert.deepEqual(answers.slice(STREAMS.length), NUMBERED.map((_, i) => ({ n: i + 2, refused: GUEST_SAYS.oneWay })), 'each frame answered with the one refusal')
    assert.deepEqual(started, [], 'no program')
    assert.deepEqual([...new Set(touched.map(([, p]) => p))].filter((p) => p !== logPath() && p !== path.dirname(logPath())), [], 'no file but the log')
    const after = logged().slice(lines)
    assert.equal(after.length, UNNUMBERED.length + STREAMS.length + NUMBERED.length, 'one line each')
    assert.ok(after.every((l) => l.did === 'refused' && l.folder === null && l.why.includes('holidays')), JSON.stringify(after[0]))
    assert.deepEqual([asks, s.said.length, fs.readFileSync(statePath(), 'utf8') === kept], [[], said, true], 'nothing asked, said or kept')
  } finally { await s.stop() }
})

test("a room's computer that goes on sending what a guest line never takes, or a line longer than one frame may be, has its line ended, so it never fills this machine's log or its memory", { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ guests: { holidays: HOLIDAYS, kitchen: KITCHEN }, settings: { guest: { refusedMost: 3 } } })
  try {
    const g = await standing(s, 'holidays', roomKey), lines = logged().length
    for (let i = 0; i < 50; i++) g.end.send({ run: { command: 'x' } })
    await s.door.guestGone('holidays')
    assert.ok(logged().slice(lines).filter((l) => l.did === 'refused').length <= 4, 'the rest was never read')
    const k = await standing(s, 'kitchen', otherKey)
    k.end.bytes(Buffer.alloc(200 * 1024, 'a'))
    await s.door.guestGone('kitchen')
    assert.equal(s.entry().running.connected, true, 'her own line stands')
  } finally { await s.stop() }
})

test("a guest line is opened only on the kernel's vouch of the member's kind, for this person and for a computer that is not her own, and her own line takes no vouch of that kind", { skip: SCRIPT_TOOLS }, async () => {
  const strange = crypto.generateKeyPairSync('ed25519').privateKey
  const refused = {
    ownkind: [() => vouched(ROOM, roomKey, { kind: 'vouch' }), GUEST_VOUCH_SAYS.notAVouch],
    another: [() => vouched(ROOM, roomKey, { person: 'person:000000' }), GUEST_VOUCH_SAYS.otherPerson],
    unsigned: [() => vouched(ROOM, roomKey, { privateKey: strange }), GUEST_VOUCH_SAYS.unsigned],
    expired: [() => vouched(ROOM, roomKey, { at: new Date(CLOCK - 86_400_000).toISOString() }), GUEST_VOUCH_SAYS.expired],
    nokey: [() => vouched(ROOM, roomKey, { words: 'machine-line-host none' }), GUEST_VOUCH_SAYS.notHostKey],
    nocomputer: [() => vouched('sandbox:1234', roomKey), GUEST_VOUCH_SAYS.notComputer],
  }
  const s = await running({ guests: { ...Object.fromEntries(Object.entries(refused).map(([l, [vouch]]) => [l, { vouch }])), mine: { vouch: () => vouched(OWN, ownKey) } } })
  try {
    changeEntry(s.url, (e) => { e.computer = { id: OWN, key: ownKey } })
    const started = await startedBy(async () => {
      for (const [label, [, why]] of Object.entries(refused)) assert.deepEqual(await s.asked(held(label)), { refused: GUEST_SAYS.notProved(label, why) }, label)
      assert.deepEqual(await s.asked(held('mine')), { refused: GUEST_SAYS.own('mine') })
      let dialled = false
      s.door.join(vouched(OWN, ownKey)).then(() => { dialled = true }, () => {})
      await eventually(() => logged().some((l) => l.why === VOUCH_SAYS.notAVouch), "her own line's refusal of the member's kind")
      assert.equal(dialled, false, 'no pipe dialled for it')
    })
    assert.deepEqual([started, s.entry().guests, s.entry().guestLabels, s.entry().computer], [[], undefined, undefined, { id: OWN, key: ownKey }], 'no ssh started and nothing pinned')
  } finally { await s.stop() }
})

test("her own line, its computer's pin and its streams stand untouched while guest lines to two rooms' computers stand at once and after they close, each pinned apart", { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ guests: { holidays: HOLIDAYS, kitchen: KITCHEN }, settings: { guest: { graceMs: 60 } } }), programs = []
  try {
    const own = await s.door.join(vouchOf({ privateKey: OURS, person: PERSON, computer: OWN, hostKey: ownKey, at: new Date(CLOCK).toISOString() }))
    own.hostKey(ownKey)
    own.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, workspace: { ...BOUNDS, key: ownKey, user: 'agent' } } })
    assert.ok((await own.next()).hello.can.includes(WORKSPACE_CAN))
    const before = s.entry(), pin = { id: OWN, key: ownKey }, work = before.running.work, token = before.running.token
    const ownKnown = fs.readFileSync(workspacePlace(s.url).known, 'utf8')
    let n = 1
    const stands = async (when) => {
      own.send({ n: ++n, given: {} })
      assert.deepEqual(await own.next(), { n, gives: { allowed: [] } }, `${when}: her computer's frames answered`)
      const e = s.entry()
      assert.deepEqual([e.computer, e.running.workDoor, e.running.joined, s.door.bells.length], [pin, before.running.workDoor, true, 1], when)
      assert.equal(fs.readFileSync(workspacePlace(s.url).known, 'utf8'), ownKnown, when)
    }
    /* A program that asks a stream at the run's door and keeps it open. */
    const program = (ask) => {
      const c = net.connect(work)
      c.on('error', () => {})
      c.write(`${JSON.stringify({ token, to: 'workspace', ...ask })}\n`)
      programs.push(c)
      return c
    }
    /* One to a room's computer, its line joined as it is asked for: its connection, that computer's end and the open it hears. */
    const streamed = async (label, hostKey) => {
      const c = program({ computer: label }), { end } = await guestJoined(s, label, hostKey, { ...BOUNDS, key: doorKey, user: 'agent' })
      return { c, end, open: await end.next() }
    }
    const a = await streamed('holidays', roomKey), b = await streamed('kitchen', otherKey), mine = { c: program({}), open: await own.next() }
    assert.ok([a, b, mine].every(({ open }) => open.open === true && open.to === 'workspace'))
    assert.equal(new Set([a, b, mine].map(({ open }) => open.stream)).size, 3, 'each to its own computer')
    await stands('while both stand')
    assert.deepEqual(s.entry().guests, { [ROOM]: { key: roomKey }, [OTHER]: { key: otherKey } })
    assert.notEqual(guestPlace(s.url, ROOM).known, guestPlace(s.url, OTHER).known)
    a.c.end()
    assert.deepEqual(await a.end.next(), { stream: a.open.stream, close: true })
    await s.door.guestGone('holidays')
    b.end.send({ stream: b.open.stream, data: Buffer.from('still here').toString('base64') })
    assert.deepEqual(await b.end.next(), { stream: b.open.stream, ack: 10 }, 'the other goes on past the first one\'s end')
    await stands('after one closed')
    b.c.end()
    assert.deepEqual(await b.end.next(), { stream: b.open.stream, close: true })
    await s.door.guestGone('kitchen')
    await stands('after both closed')
  } finally { for (const c of programs) c.destroy(); await s.stop() }
})

test("a guest line stays while a stream is open and for its grace after, the shorter of this machine's and the one its computer names, and ends with the run", { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ guests: { holidays: HOLIDAYS, kitchen: KITCHEN } })
  try {
    await standing(s, 'holidays', roomKey, { graceMs: 30 })
    await s.door.guestGone('holidays')
    const k = await standing(s, 'kitchen', otherKey)
    s.abort()
    await within(s.done, 'the run ended')
    await within(k.end.closed, 'the guest line ended with it')
    assert.ok(!fs.readdirSync(path.join(s.w.config, 'atelier', 'line'), { recursive: true }).some((f) => f.includes('jn-')), 'nothing of a joining left')
  } finally { await s.stop() }
})

test("a room's computer that never acknowledges what a program sent holds no line once that program ended: the stream is closed after the grace and the line let go", { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ guests: { holidays: HOLIDAYS }, settings: { guest: { graceMs: 60 } } })
  const c = net.connect(s.entry().running.work)
  try {
    c.on('error', () => {})
    c.write(`${JSON.stringify({ token: s.entry().running.token, to: 'workspace', computer: 'holidays' })}\nhello`)
    const { end } = await guestJoined(s, 'holidays', roomKey, { ...BOUNDS, key: doorKey, user: 'agent' }), { stream } = await end.next()
    assert.deepEqual(await end.next(), { stream, data: Buffer.from('hello').toString('base64') })
    c.end()
    assert.deepEqual(await end.next(), { stream, close: true })
    await s.door.guestGone('holidays')
  } finally { c.destroy(); await s.stop() }
})

test('whoever asks for a room she may not enter, a computer that takes no shells, one she does not have or a program not connected reads one plain sentence that says so', { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ guests: {
    left: { closed: VOUCH_MEMBER_SAYS.notInRoom }, company: { closed: VOUCH_MEMBER_SAYS.notAtCompany }, moved: { closed: VOUCH_MEMBER_SAYS.company }, theirs: { closed: VOUCH_MEMBER_SAYS.own },
    old: { closed: MACHINES_DOOR_SAYS.notTaken }, nodoor: HOLIDAYS, many: { status: 429, refused: MACHINES_DOOR_SAYS.tooManyGuests }, shape: { status: 400, refused: MACHINES_DOOR_SAYS.guestShape },
    another: { closed: 'a sentence\nof two lines' } } })
  const said = async (verb, name) => { const r = await atelierRun([verb, name, '--host', s.url], s.env); assert.deepEqual([r.code, r.out], [1, ''], `${verb} ${name}`); return r.err.trim() }
  try {
    for (const [name, why] of [['left', GUEST_SAYS.notMember], ['company', GUEST_SAYS.notAtCompany], ['moved', GUEST_SAYS.otherCompany], ['theirs', GUEST_SAYS.anothers], ['old', GUEST_SAYS.notYet], ['nowhere', GUEST_SAYS.noRoom],
      ['many', () => MACHINES_DOOR_SAYS.tooManyGuests], ['shape', (name) => GUEST_SAYS.closed(name, MACHINES_DOOR_SAYS.guestShape)], ['another', (name) => GUEST_SAYS.closed(name, 'a sentence of two lines')]]) {
      assert.equal(await said('ssh', name), `atelier ssh: ${why(name)}`)
      assert.equal(await said('ssh-proxy', name), `atelier ssh-proxy: ${why(name)}`)
    }
    const asked = said('ssh', 'nodoor')
    const { hello } = await guestJoined(s, 'nodoor', roomKey, undefined)
    assert.deepEqual([hello, await asked], [{ n: 1, refused: GUEST_SAYS.notYet('nodoor') }, `atelier ssh: ${GUEST_SAYS.notYet('nodoor')}`], 'a computer that tells no bounds')
    const bells = s.door.guestBells.length
    for (const name of [ROOM, 'Holidays', '..', 'a b']) assert.equal(await said('ssh', name), `atelier ssh: ${GUEST_SAYS.noRoom(name)}`)
    assert.equal(await said('ssh-config', 'my'), `atelier ssh-config: ${WORKSPACE_SAYS.myTaken}`)
    assert.equal(s.door.guestBells.length, bells, 'none of those was asked of the door')
  } finally { await s.stop() }
  const w = world(), gone = await atelierRun(['ssh', 'holidays', '--host', 'http://127.0.0.1:9'], { PATH: process.env.PATH, ...homeEnv(w) })
  fs.rmSync(w.top, { recursive: true, force: true })
  assert.deepEqual([gone.code, gone.err.trim()], [1, `atelier ssh: ${WORKSPACE_SAYS.notHeld}`], 'no run holds the line')
})

test("an older door that knows no guest line is said to need a newer Atelier, her own bell rung no second time, and a run that knows no guest line is asked for none, so nothing goes to her own computer in its place", { skip: SCRIPT_TOOLS }, async () => {
  const s = await running({ older: true })
  try {
    const r = await atelierRun(['ssh', 'holidays', '--host', s.url, '--', 'true'], s.env)
    assert.deepEqual([r.code, r.err.trim(), s.door.bells.length], [1, `atelier ssh: ${GUEST_SAYS.older}`, 1])
    const own = await s.door.join(vouchOf({ privateKey: OURS, person: PERSON, computer: OWN, hostKey: ownKey, at: new Date(CLOCK).toISOString() })), heard = []
    own.hostKey(ownKey)
    own.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, workspace: { ...BOUNDS, key: ownKey, user: 'agent' } } })
    await own.next()
    own.hear((f) => heard.push(f))
    changeEntry(s.url, (e) => { delete e.running.rooms })
    for (const verb of ['ssh', 'ssh-proxy', 'ssh-config']) {
      const o = await atelierRun([verb, 'holidays', '--host', s.url], s.env)
      assert.deepEqual([o.code, o.out, o.err.trim()], [1, '', `atelier ${verb}: ${WORKSPACE_SAYS.noGuests}`])
    }
    assert.deepEqual(heard, [], 'no stream to her own computer')
  } finally { await s.stop() }
})
