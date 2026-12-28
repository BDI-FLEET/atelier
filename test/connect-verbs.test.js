// Her verbs through this computer's line (connect-verbs.js, ops.js runOp, connect-workspace.js, connect-line.js): where this
// computer is paired, she switched the atelier command on and her computer said it takes it, a verb for her own computer
// goes up one stream of the sealed line and says what the host's road says, with nobody signed in here; where any of that
// is not so it goes to the host as before. One stand-in plays her computer for both roads, so what a verb prints is held to
// be the same on each. The verbs run as the real CLI; the door, ssh and the kernel's key are stand-ins (sealed-line.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { MACHINE_CANS } from '../machine.js'
import { STREAM_TO } from '../machine-session.js'
import { DEVICE_VERBS } from '../machine-verbs.js'
import { readState, changeEntry, appPlace, verbsAt, verbsSwitched, openDoor } from '../connect-state.js'
import { writeCredentials } from '../session.js'
import { VERBS_CAN, VERBS_SAYS, keepOwnName, ownNameAt } from '../connect-verbs.js'
import { WORKSPACE_SAYS } from '../connect-workspace.js'
import { sealed } from './sealed-line.js'
import { homeEnv, world, atelierRun, atelierSpawn, PERSON, MACHINE, OURS_PEM } from './connect-world.js'
import { machinesDoor } from './machine-door.js'
import { SKIP, filesOf, own, started, running } from './app-run.js'
import { within } from './connect-host.js'

const BOUNDS = Object.freeze({ chunkBytes: 16 * 1024, windowBytes: 256 * 1024, streams: 2, lineBytes: 512 * 1024 })
const LOGIN = 'a-session-of-atelier-login', OWN_LABEL = 'alex', OP = 'op-9a8b7c6d'
const COMPUTERS = [{ id: 'r1', label: 'room-1', kind: 'room', modules: [] }, { id: 'm1', label: OWN_LABEL, kind: 'own', direct: PERSON, modules: [] }]
const BACKUP = '20261227-030000-notes', sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')
/* A snapshot of an app's data/ holding one file, as a tar. */
const SNAPSHOT = (() => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-snapshot-'))
  fs.mkdirSync(path.join(top, 'data'))
  fs.writeFileSync(path.join(top, 'data', 'notes.db'), 'live')
  try { return execFileSync('tar', ['-cf', '-', '-C', top, 'data']) } finally { fs.rmSync(top, { recursive: true, force: true }) }
})()
const until = (what, is) => within((async () => { while (!is()) await new Promise((r) => setTimeout(r, 5)) })(), what)

/* What her computer does with a verb: `io` = { line(text), out(text), next() → { body, answer(reply) }, gone (a promise) } → its code, or { refused, status }. */
const PLAYS = {
  async logs(op, io) { io.out('09:41 started\n09:42 é ready\n'); io.line('that is all of today'); return 0 },
  async restart() { return { refused: 'the grant is missing: maintain on notes', status: 403 } },
  async config(op, io) { const { body, answer } = await io.next(); answer({ ok: true }); io.line(`${op.set.join(' ')} set, ${body.values.MAIL_HOST.length} characters · restarting`); return 0 },
  async run(op, io) {
    io.line('running as notes, beside its data')
    let typed = ''
    for (;;) { const { body, answer } = await io.next(); answer({ ok: true }); if (body.eof) break; typed += body.keys }
    io.out(typed.toUpperCase())
    io.line('exit 3')
    return 3
  },
  async 'files-push'(op, io) {
    const got = {}
    for (;;) {
      const { body, answer } = await io.next()
      if (body.have) answer({ need: body.have.map(({ sha256 }) => ({ sha256, from: 0 })) })
      else if (body.put) { const b = Buffer.from(body.data, 'base64'); got[body.put] = Buffer.concat([got[body.put] ?? Buffer.alloc(0), b]); answer({ at: body.at + b.length }) }
      else if (body.place) answer({ placed: body.place.length })
      else { answer({ ok: true }); break }
    }
    io.line(`${Object.values(got).reduce((n, b) => n + b.length, 0)} bytes kept`)
    return 0
  },
  async 'files-pull'(op, io) {
    const text = Buffer.from('from the drive'), file = { path: 'a/b.txt', size: text.length, sha256: sha256(text), mtime: 1_760_000_000_000 }
    for (;;) {
      const { body, answer } = await io.next()
      if (body.list) answer({ files: [file], more: false })
      else if (body.get) answer({ data: text.subarray(body.at).toString('base64'), at: body.at, size: text.length })
      else { answer({ ok: true }); return 0 }
    }
  },
  async 'data-pull'(op, io) {
    for (;;) {
      const { body, answer } = await io.next()
      if (body.end) { answer({ ok: true }); return 0 }
      answer({ data: SNAPSHOT.subarray(body.at, body.at + 1000).toString('base64'), at: body.at, size: SNAPSHOT.length, sha256: sha256(SNAPSHOT) })
    }
  },
  async 'data-push'(op, io) {
    let got = Buffer.alloc(0)
    for (;;) {
      const { body, answer } = await io.next()
      if (body.end) { const whole = sha256(got) === body.sha256; answer(whole ? { ok: true } : { refused: 'not whole' }); io.line(`${op.confirm}: replaced`); return whole ? 0 : 1 }
      got = Buffer.concat([got, Buffer.from(body.data, 'base64')])
      answer({ at: got.length })
    }
  },
  async 'data-backups'(op, io) { io.out(`${BACKUP} · 12 kB · 2026-12-27 03:00\n`); io.line('the last seven are kept'); return 0 },
  async 'data-restore'(op, io) { io.line(`${op.confirm}: ${op.id} is the live data now`); return 0 },
  async ps(op, io) { io.out('notes · live d41b7e2 · resting\n'); return 0 },
  async follow(op, io) { io.out('09:41 started\n'); await io.gone; return 0 },
  async agents(op, io) { io.out('main\n'); return 0 },
}
for (const verb of ['artifacts-adopt', 'apps-adopt', 'memory-adopt']) PLAYS[verb] = async (op, io) => { io.line(`${op.path} · adopted`); return 0 }
const playOf = (op) => PLAYS[op.verb === 'logs' && op.follow ? 'follow' : op.verb]
/* The requests into a verb, one at a time in the order they came. */
function requests() {
  const came = [], waiting = []
  return { put: (r) => { const w = waiting.shift(); if (w) w(r); else came.push(r) }, next: () => (came.length ? Promise.resolve(came.shift()) : new Promise((r) => waiting.push(r))) }
}

/* The host's own routes, on atelier login's session: her computers, and an op played as PLAYS says; `asked`, each op's body. */
function portalOf(asked) {
  const into = requests()
  return async ({ method, url, session, body, send, res }) => {
    if (!url.startsWith('/api/ops') && url !== '/api/computers') return false
    if (session !== `Session ${LOGIN}`) { send(401, { refused: 'sign in again' }); return true }
    if (url === '/api/computers') { send(200, { computers: COMPUTERS }); return true }
    if (method === 'POST' && url === '/api/ops') {
      asked.push(body)
      if (body.op.verb === 'restart') { const r = await PLAYS.restart(); send(r.status, { error: r.refused }) } else send(201, { op: OP })
    } else if (url === `/api/ops/${OP}/stream`) {
      const say = (f) => res.write(`${JSON.stringify(f)}\n`)
      res.writeHead(200, { 'content-type': 'application/x-ndjson' })
      say({ started: true })
      const code = await playOf(asked.at(-1).op)(asked.at(-1).op, { line: (line) => say({ line }), out: (out) => say({ out }), next: into.next, gone: new Promise((r) => res.on('close', r)) })
      res.end(`${JSON.stringify({ done: true, code })}\n`)
    } else await new Promise((r) => into.put({ body, answer: (a) => { send(200, a); r() } }))
    return true
  }
}

/* Her computer's end of the joining standing now: each stream `verbs` played as PLAYS says, its bytes acknowledged as they
 * come but while `holds`. `opened`, each open's `to`; `asked`, each ask; `closed`, how many streams this machine closed;
 * `refuse`, what it says in place of opening one, true for no word. */
function computerEnd(s) {
  const seen = { opened: [], asked: [], closed: 0, refuse: null, holds: false }, open = new Map()
  void (async () => {
    for (;;) {
      const f = await s.end.next().catch(() => null)
      if (!f) return
      if (!f.stream) continue
      if (f.open === true) {
        seen.opened.push(f.to)
        if (seen.refuse) { s.end.send({ stream: f.stream, close: true, ...(seen.refuse === true ? {} : { refused: seen.refuse }) }); continue }
        const o = { text: '', into: requests(), asked: false }
        o.gone = new Promise((r) => { o.end = r })
        open.set(f.stream, o)
        continue
      }
      const o = open.get(f.stream)
      if (!o) continue
      if (f.close === true) { seen.closed++; open.delete(f.stream); o.end(); continue }
      if (typeof f.data !== 'string') continue
      const say = (line) => { const b = Buffer.from(`${JSON.stringify(line)}\n`); for (let i = 0; i < b.length; i += BOUNDS.chunkBytes) s.end.send({ stream: f.stream, data: b.subarray(i, i + BOUNDS.chunkBytes).toString('base64') }) }
      const bytes = Buffer.from(f.data, 'base64')
      o.text += bytes.toString('latin1')
      if (!seen.holds) s.end.send({ stream: f.stream, ack: bytes.length })
      for (let nl = o.text.indexOf('\n'); nl >= 0; nl = o.text.indexOf('\n')) {
        const line = JSON.parse(Buffer.from(o.text.slice(0, nl), 'latin1').toString('utf8'))
        o.text = o.text.slice(nl + 1)
        if (o.asked) { const { n, ...body } = line; o.into.put({ body, answer: (a) => say({ n, ...a }) }); continue }
        o.asked = true
        seen.asked.push(line)
        void (async () => {
          const refused = line.op.verb === 'restart' ? await PLAYS.restart() : null
          if (refused) say(refused)
          else {
            say({ started: true })
            const code = await playOf(line.op)(line.op, { line: (l) => say({ line: l }), out: (out) => say({ out }), next: o.into.next, gone: o.gone })
            if (!open.has(f.stream)) return
            say({ done: true, code })
          }
          s.end.send({ stream: f.stream, close: true })
        })()
      }
    }
  })()
  return seen
}

/* A module folder notes in the world `w`, its remote atelier `computer`'s on `host`. */
function moduleIn(w, host, computer = OWN_LABEL) {
  const dir = path.join(w.home, `notes-of-${computer}`)
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'module.json'), '{ "name": "notes" }')
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['remote', 'add', 'atelier', `${host}/git/${computer}/notes.git`], { cwd: dir })
  return dir
}
/* What a verb in the folder of an app whose remote names `host` says where she is not signed in there. */
const notSignedIn = (verb, host, more = '') => `\natelier ${verb}: not signed in at ${host} · atelier login --host ${host}${more}\n\n`
const loginAt = (host, person = PERSON) => writeCredentials({ [host]: { session: LOGIN, expires: '2099-10-31T12:00:00.000Z', person: { id: person, name: 'Ana' } } })

/* A run of the line in a world of its own whose computer says `joined`, this computer paired with its host, the atelier
 * command switched on where `on`, that computer's name known where `named`; `atelier(args, input)` the real CLI in the
 * folder of her app. */
async function paired({ joined = { verbs: BOUNDS }, on = true, named = true, asleep } = {}) {
  const w = world(), portalAsked = []
  let seen = null
  process.env.XDG_CONFIG_HOME = w.config
  const s = await sealed(w, joined, { asleep: asleep ?? null, portal: portalOf(portalAsked) })
  changeEntry(s.url, (e) => { e.sealed = true })
  if (on) assert.ok(verbsSwitched(s.url, PERSON, true, new Date().toISOString()))
  if (named) keepOwnName(s.url, PERSON, OWN_LABEL)
  const join = async () => { await s.join(); seen = computerEnd(s) }
  const cwd = moduleIn(w, s.url), env = { PATH: process.env.PATH, ...homeEnv(w) }
  await until('the run\'s record says what she switched', () => (s.running().verbs === true) === on)
  if (asleep === undefined) { await join(); await until('the record says what her computer takes', () => s.running().joined === true) }
  return { w, s, env, cwd, join, portalAsked, get seen() { return seen }, atelier: (args, input = '', at = cwd) => atelierRun(args, env, input, { cwd: at }),
    async stop() { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) } }
}

test('the program\'s copy of the contract: a stream of its goes to the workspace or carries one verb, the verbs that ride one are the twenty the op table marks, none a press of hers, a vault\'s or an agent\'s, and the hello\'s word for them is the last', () => {
  assert.deepEqual([...STREAM_TO], ['workspace', 'verbs'])
  assert.equal(MACHINE_CANS.at(-1), VERBS_CAN)
  assert.deepEqual([...DEVICE_VERBS], ['logs', 'ps', 'restart', 'run', 'config', 'data-pull', 'data-push', 'data-size', 'data-backups', 'data-restore', 'files-push', 'files-pull',
    'artifacts-adopt', 'artifacts-take', 'apps-adopt', 'memory-adopt', 'session-adopt', 'storage-list', 'files-list', 'storage-remove'])
  assert.deepEqual(DEVICE_VERBS.filter((v) => /^(machine-|login-box|agent)/.test(v)), [])
})

test('a verb for her own computer goes up the line with nobody signed in here and prints, exits and carries what goes into it exactly as through the host', async () => {
  const roads = []
  for (const on of [true, false]) {
    const p = await paired({ on }), folder = path.join(p.w.home, 'research'), down = path.join(p.w.home, 'down')
    fs.mkdirSync(folder)
    fs.writeFileSync(path.join(folder, 'big.bin'), Buffer.alloc(700_000, 7))
    if (!on) loginAt(p.s.url)
    try {
      const ran = []
      for (const [args, input] of [[['logs', '--since', '1h']], [['run', '--', 'cat'], 'two\nlines é\n'], [['config', 'set', 'MAIL_HOST=mail.example']], [['restart']], [['files', 'push', folder, `${OWN_LABEL}:/research`]],
        [['files', 'pull', `${OWN_LABEL}:/research`, down]], [['ps']], [['data', 'pull']], [['data', 'push', '--confirm', 'notes']], [['data', 'backups']], [['data', 'restore', BACKUP, '--confirm', 'notes']],
        ...['artifacts', 'apps', 'memory'].map((verb) => [[verb, 'adopt', `${OWN_LABEL}:/archive`]])]) {
        const { code, out, err } = await p.atelier(args, input)
        ran.push([args[0], code, out.replace(/· \d+ s/, '· 0 s'), err])
      }
      assert.deepEqual([fs.readFileSync(path.join(down, 'a', 'b.txt'), 'utf8'), fs.readFileSync(path.join(p.cwd, 'data', 'notes.db'), 'utf8')], ['from the drive', 'live'])
      const asks = on ? p.seen.asked : p.portalAsked.map(({ module, op }) => ({ ...(module ? { module } : {}), op }))
      roads.push({ ran, asks })
      assert.deepEqual([p.portalAsked.length, p.seen.asked.length], on ? [0, asks.length] : [asks.length, 0], 'each op took the one road')
      assert.ok(p.seen.opened.every((to) => to === VERBS_CAN))
    } finally { await p.stop() }
  }
  const [line, host] = roads
  assert.deepEqual(line, host)
  assert.deepEqual(line.ran.map(([verb, code]) => [verb, code]), [['logs', 0], ['run', 1], ['config', 0], ['restart', 4], ['files', 0], ['files', 0], ['ps', 0], ['data', 0], ['data', 0], ['data', 0], ['data', 0], ['artifacts', 0], ['apps', 0], ['memory', 0]])
  assert.deepEqual(line.ran[1].slice(2), ['TWO\nLINES É\n', 'remote: running as notes, beside its data\nremote: exit 3\n'])
  assert.deepEqual(line.asks[0], { module: 'notes', op: { verb: 'logs', since: '1h' } })
})

test('own and no name at all are her own computer too, on the line with nobody signed in here, its name known or not', async () => {
  for (const named of [true, false]) {
    const p = await paired({ named }), folder = path.join(p.w.home, 'research')
    fs.mkdirSync(folder)
    fs.writeFileSync(path.join(folder, 'a.txt'), 'a')
    try {
      for (const drive of ['own:/research', ':/research']) {
        const r = await p.atelier(['files', 'push', folder, drive, '--host', p.s.url])
        assert.equal(r.code, 0, r.err)
      }
      assert.deepEqual(p.seen.asked.map(({ op }) => op), Array(2).fill({ verb: 'files-push', path: 'research' }))
    } finally { await p.stop() }
  }
})

test('with the switch off, an older computer, a verb that is not marked, another computer or a remote whose computer is not known, a verb goes to the host as before, or says how to sign in: exit 3, no stream opened', async () => {
  for (const [what, how, args, computer = OWN_LABEL] of [
    ['the switch off', { on: false }, ['logs']],
    ['an older computer', { joined: {} }, ['logs']],
    ['bounds past this program\'s own', { joined: { verbs: { ...BOUNDS, chunkBytes: BOUNDS.chunkBytes + 1 } } }, ['logs']],
    ['bounds with no line of theirs', { joined: { verbs: { ...BOUNDS, lineBytes: undefined } } }, ['logs']],
    ['a verb not marked', {}, ['agent', OWN_LABEL]],
    ['a room\'s computer', {}, ['logs'], 'room-1'],
    ['a name not known', { named: false }, ['logs']],
  ]) {
    const p = await paired(how)
    try {
      const cwd = computer === OWN_LABEL ? p.cwd : moduleIn(p.w, p.s.url, computer)
      const none = await p.atelier(args, '', cwd)
      assert.deepEqual([none.code, none.out, none.err], [3, '', args[0] === 'agent' ? `\natelier agent: not signed in at ${p.s.url} · atelier login\n\n` : notSignedIn('logs', p.s.url)], what)
      assert.deepEqual([p.seen.opened, p.portalAsked], [[], []], what)
      if (what === 'a name not known') continue
      loginAt(p.s.url)
      const signed = await p.atelier(args, '', cwd)
      assert.equal(signed.code, 0, `${what}: ${signed.err}`)
      assert.deepEqual([p.seen.opened, p.portalAsked.map((a) => a.computer)], [[], [computer]], what)
    } finally { await p.stop() }
  }
})

test('the name of her own computer is learnt from the host once she is signed in, and known after she signed out', async () => {
  const p = await paired({ named: false })
  try {
    loginAt(p.s.url)
    assert.equal((await p.atelier(['logs'])).code, 0)
    assert.equal(ownNameAt(p.s.url, PERSON), OWN_LABEL)
    writeCredentials({})
    assert.equal((await p.atelier(['logs'])).code, 0)
    assert.deepEqual([p.seen.asked.length, p.portalAsked], [2, []], 'both up the line')
    loginAt(p.s.url, 'person:00000000000000ff')
    assert.equal((await p.atelier(['logs'])).code, 0)
    assert.deepEqual([p.seen.asked.length, p.portalAsked.length], [2, 1], 'signed in here as another person: that person\'s verb, at the host')
  } finally { await p.stop() }
})

test('one, two or five hosts signed in at, and another host paired whose line is down, change nothing for a verb whose remote names its host', async () => {
  const p = await paired(), said = []
  try {
    for (const others of [0, 1, 4]) {
      writeCredentials(Object.fromEntries(Array.from({ length: others }, (_, i) => [`https://host-${i}.example`, { session: LOGIN, person: { id: `person:${i}` } }])))
      if (others) changeEntry(`https://host-${others}.example`, (e) => { e.sealed = true; e.person = PERSON; e.machine = MACHINE })
      said.push(await p.atelier(['logs']))
    }
    assert.equal(said[0].code, 0, said[0].err)
    assert.deepEqual(said, [said[0], said[0], said[0]])
    assert.equal(p.seen.asked.length, 3)
  } finally { await p.stop() }
})

test('the hello says her verbs last, in can to a computer that said its bounds for them, and in on only while she switched them on here; a change of it rings her computer again', async () => {
  const p = await paired({ on: false })
  try {
    assert.deepEqual([p.s.hello.can.at(-1), p.s.hello.on.includes(VERBS_CAN)], [VERBS_CAN, false])
    const before = p.s.bells.length
    assert.ok(verbsSwitched(p.s.url, PERSON, true, new Date().toISOString()))
    await until('the bell rung again', () => p.s.bells.length > before)
    await p.join()
    assert.deepEqual(p.s.hello.on, [VERBS_CAN])
    assert.equal(p.s.running().verbs, true)
  } finally { await p.stop() }
  const older = await paired({ joined: { workspace: BOUNDS } })
  try { assert.deepEqual([older.s.hello.can.includes(VERBS_CAN), older.s.hello.on, older.s.running().verbs], [false, [], false]) } finally { await older.stop() }
})

test('the run\'s door opens a stream for her verbs on her own line alone: one that names a room\'s computer is refused, as is one while she has them off, and nothing goes up', async () => {
  const p = await paired()
  try {
    const { token } = p.s.running(), ask = (more) => p.s.asked(`${JSON.stringify({ token, to: VERBS_CAN, wakes: true, ...more })}\n`)
    assert.deepEqual(await ask({ computer: 'room-1' }), { refused: VERBS_SAYS.ownOnly })
    assert.deepEqual(await ask({ token: 'f'.repeat(token.length) }), { refused: WORKSPACE_SAYS.notYours })
    changeEntry(p.s.url, (e) => { e.verbs = { on: true, at: e.verbs.at, seal: 'f'.repeat(64) } })
    assert.deepEqual(await ask(), { refused: VERBS_SAYS.off, none: true }, 'a switch written by anything but her act')
    assert.deepEqual([p.seen.opened, p.s.others], [[], []], 'no stream, no guest line')
  } finally { await p.stop() }
})

test('a verb whose stream her computer would not open says why, or, closed with no word, that nothing answered: exit 1, and nothing is asked of the host', async () => {
  const p = await paired(), WHY = 'this computer is restarting'
  try {
    p.seen.refuse = WHY
    const r = await p.atelier(['logs'])
    assert.deepEqual([r.code, r.out, r.err, p.portalAsked], [1, '', `\natelier logs: ${WHY}\n\n`, []])
    p.seen.refuse = true
    const bare = await p.atelier(['logs'])
    assert.deepEqual([bare.code, bare.err], [1, `\natelier logs: ${VERBS_SAYS.unanswered}\n\n`])
  } finally { await p.stop() }
})

test('Ctrl-C ends a verb that goes on: its stream is closed at once and it exits as a shell reports it; so does switching the atelier command off here', async () => {
  const p = await paired(), runs = []
  const followed = async () => {
    const run = atelierSpawn(['logs', '-f'], p.env, { cwd: p.cwd }), ended = new Promise((r) => run.on('exit', (code) => r(code)))
    let out = '', err = ''
    runs.push(run)
    run.stderr.on('data', (d) => { err += d })
    await within(new Promise((r) => run.stdout.on('data', (d) => { out += d; if (out.includes('started')) r() })), 'the log')
    return { run, ended, err: () => err }
  }
  try {
    const a = await followed()
    assert.equal(p.seen.closed, 0)
    a.run.kill('SIGINT')
    assert.equal(await within(a.ended, 'the end'), 130)
    await until('its stream closed', () => p.seen.closed === 1)
    p.seen.holds = true
    const b = await followed()
    b.run.kill('SIGINT')
    await b.ended
    await until('closed too while her computer has not taken what went in', () => p.seen.closed === 2)
    p.seen.holds = false
    const c = await followed()
    assert.ok(verbsSwitched(p.s.url, PERSON, false, new Date().toISOString()))
    assert.equal(await within(c.ended, 'the end'), 1)
    assert.match(c.err(), /the computer went quiet before the op ended/)
    await until('its stream closed', () => p.seen.closed === 3)
  } finally { for (const run of runs) run.kill('SIGKILL'); await p.stop() }
})

test('a verb wakes her computer, says so once on stderr and goes on once it is joined; one stopped while it waits asks nothing', async () => {
  let wakes = 0
  const p = await paired({ asleep: async () => { wakes++; return { code: 200, body: { ok: true, withinMs: 20_000 } } } })
  try {
    const stopped = atelierSpawn(['restart'], p.env, { cwd: p.cwd }), gone = new Promise((r) => stopped.on('exit', r))
    await within(new Promise((r) => stopped.stderr.on('data', r)), 'the waking said')
    stopped.kill('SIGINT')
    await gone
    const waits = p.atelier(['logs'])
    await until('a wake asked', () => wakes === 1)
    await new Promise((r) => setTimeout(r, 300))
    await p.join()
    const r = await waits
    assert.deepEqual([r.code, r.out, r.err], [0, '09:41 started\n09:42 é ready\n', `atelier: ${WORKSPACE_SAYS.waking}\nremote: that is all of today\n`])
    assert.deepEqual([p.seen.asked.map(({ op }) => op.verb), wakes], [['logs'], 1])
  } finally { await p.stop() }
})

test('a computer asleep that turns out to be older, or does not wake: the verb goes to the host where she is signed in, else it says how to sign in or why nothing woke', async () => {
  const older = await paired({ joined: {}, asleep: async () => { setTimeout(() => void older.join(), 50); return { code: 200, body: { ok: true, withinMs: 20_000 } } } })
  try {
    const r = await older.atelier(['logs'])
    assert.deepEqual([r.code, r.err], [3, `atelier: ${WORKSPACE_SAYS.waking}\n${notSignedIn('logs', older.s.url)}`])
  } finally { await older.stop() }
  const p = await paired({ asleep: async () => ({ code: 200, body: { ok: true, withinMs: 30 } }) })
  try {
    const r = await p.atelier(['logs'])
    assert.deepEqual([r.code, r.err], [1, `atelier: ${WORKSPACE_SAYS.waking}\n\natelier logs: ${WORKSPACE_SAYS.notAwake}\n\n`])
    loginAt(p.s.url)
    assert.deepEqual([(await p.atelier(['logs'])).code, p.portalAsked.length], [0, 1])
  } finally { await p.stop() }
})

test('paired with nothing holding the line, a verb says in one sentence to open the Atelier app or start atelier connect, beside how to sign in, and goes to the host where she is signed in', async () => {
  const p = await paired()
  await p.s.stop()
  const url = p.s.url, other = moduleIn(p.w, url, 'room-1')
  try {
    const say = async (cwd) => { const r = await p.atelier(['logs'], '', cwd); return [r.code, r.err] }
    assert.deepEqual(await say(), [3, notSignedIn('logs', url, ` · or ${VERBS_SAYS.runConnect}`)])
    assert.deepEqual(await say(other), [3, notSignedIn('logs', url)], 'for a room\'s computer it would change nothing')
    assert.ok(verbsSwitched(url, PERSON, false, new Date().toISOString()))
    assert.deepEqual(await say(), [3, notSignedIn('logs', url)], 'nor where she has it off')
    // the entry as the app's run keeps it, apart (connect-state.js appPlace)
    const kept = path.join(p.w.config, 'atelier', 'machine.json'), state = JSON.parse(fs.readFileSync(kept, 'utf8'))
    delete state[url].verbs
    fs.mkdirSync(appPlace(url).dir, { recursive: true })
    fs.writeFileSync(appPlace(url).state, JSON.stringify(state))
    fs.rmSync(kept)
    assert.equal(readState()[url].byApp, true)
    assert.deepEqual(await say(), [3, notSignedIn('logs', url, ` · or ${VERBS_SAYS.openApp}`)])
  } finally { fs.rmSync(p.w.top, { recursive: true, force: true }) }
})

test('atelier connect verbs: on only at a terminal, off at once from anywhere, status says which; signing this computer out forgets it, and a seal that does not check reads as off', async () => {
  const w = world(), url = 'http://127.0.0.1:9', door = await openDoor(), env = { PATH: process.env.PATH, ...homeEnv(w) }
  process.env.XDG_CONFIG_HOME = w.config
  try {
    changeEntry(url, (e) => { Object.assign(e, { sealed: true, person: PERSON, machine: MACHINE }) })
    const verbs = async (...args) => { const r = await atelierRun(['connect', ...args, '--host', url], env); return [r.code, r.out.trim() || r.err.trim()] }
    assert.deepEqual(await verbs('verbs', 'on'), [1, `atelier connect: ${VERBS_SAYS.atTerminal}`])
    assert.equal(verbsAt(url, PERSON), false)
    assert.ok(verbsSwitched(url, PERSON, true, new Date().toISOString()))
    assert.equal(verbsAt(url, 'person:00000000000000ff'), false, 'hers alone')
    assert.ok((await verbs('status'))[1].includes(VERBS_SAYS.status(true, false)))
    assert.deepEqual(await verbs('verbs', 'off'), [0, VERBS_SAYS.turnedOff])
    assert.deepEqual([verbsAt(url, PERSON), await verbs('verbs', 'off')], [false, [0, VERBS_SAYS.wasOff]])
    assert.ok(verbsSwitched(url, PERSON, true, new Date().toISOString()))
    changeEntry(url, (e) => { e.verbs.at = '2020-01-01T00:00:00.000Z' })
    assert.equal(verbsAt(url, PERSON), false)
    assert.ok(verbsSwitched(url, PERSON, true, new Date().toISOString()))
    await verbs('logout')
    assert.deepEqual([readState()[url].sealed, readState()[url].verbs], [undefined, undefined])
  } finally { door.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the Atelier app says whether its atelier command is placed: said on, a verb goes through the app\'s run, Pause or not; said off, or never said, the hello does not say it on; the terminal does not switch it, and Disconnect forgets it', { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM }), env = { PATH: process.env.PATH, ...homeEnv(w) }
  filesOf(door.url)
  keepOwnName(door.url, PERSON, OWN_LABEL)
  const cwd = moduleIn(w, door.url), s = await started(w, door), rung = (n) => until('the bell rung again', () => door.bells.length > n)
  const connect = async (...args) => (await atelierRun(['connect', ...args, '--host', door.url], env)).out
  try {
    const silent = await s.join({ verbs: BOUNDS })
    assert.deepEqual([silent.hello.can.at(-1), silent.hello.on.includes(VERBS_CAN)], [VERBS_CAN, false], 'an app that never said it')
    let bells = door.bells.length
    s.app.say({ verbs: 'yes' })
    s.app.say({ verbs: true })
    await rung(bells)
    const end = await s.join({ verbs: BOUNDS }), seen = computerEnd({ end })
    assert.ok(end.hello.on.includes(VERBS_CAN))
    assert.ok((await connect('status')).includes(VERBS_SAYS.status(true, true)))
    const r = await atelierRun(['logs'], env, '', { cwd })
    assert.deepEqual([r.code, r.out, seen.asked.length], [0, '09:41 started\n09:42 é ready\n', 1], r.err)
    for (const word of ['on', 'off']) assert.equal((await atelierRun(['connect', 'verbs', word, '--host', door.url], env)).err, `\natelier connect: ${VERBS_SAYS.byApp}\n\n`)
    bells = door.bells.length
    s.app.say({ pause: true })
    await rung(bells)
    assert.deepEqual((await s.join({ verbs: BOUNDS })).hello.on, [VERBS_CAN], 'a Pause leaves it')
    bells = door.bells.length
    s.app.say({ verbs: false })
    await rung(bells)
    assert.deepEqual((await s.join({ verbs: BOUNDS })).hello.on, [])
    assert.equal(running(door.url).verbs, false)
    s.app.say({ verbs: true })
    await until('on again', () => running(door.url).verbs === true)
    s.app.say({ logout: true })
    await s.app.heard('signed out', (o) => o.state === 'signedOut')
    assert.deepEqual([readState()[door.url].sealed, readState()[door.url].verbs], [undefined, undefined])
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))
