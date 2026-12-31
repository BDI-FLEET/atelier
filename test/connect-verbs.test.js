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
import { changeEntry, verbsSwitched } from '../connect-state.js'
import { writeCredentials } from '../session.js'
import { VERBS_CAN, VERBS_SAYS } from '../connect-verbs.js'
import { WORKSPACE_SAYS } from '../connect-workspace.js'
import { sealed } from './sealed-line.js'
import { homeEnv, world, atelierRun, PERSON } from './connect-world.js'
import { untilSeen } from './connect-host.js'
import { SCRIPT_TOOLS } from './on-windows.js'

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
const until = (what, is) => untilSeen(is, what)

/* What her computer does with a verb: `io` = { line(text), out(text), next() → { body, answer(reply) } } → its code, or { refused, status }. */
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
  async agents(op, io) { io.out('main\n'); return 0 },
}
for (const verb of ['artifacts-adopt', 'apps-adopt', 'memory-adopt']) PLAYS[verb] = async (op, io) => { io.line(`${op.path} · adopted`); return 0 }
const playOf = (op) => PLAYS[op.verb]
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
      const code = await playOf(asked.at(-1).op)(asked.at(-1).op, { line: (line) => say({ line }), out: (out) => say({ out }), next: into.next })
      res.end(`${JSON.stringify({ done: true, code })}\n`)
    } else await new Promise((r) => into.put({ body, answer: (a) => { send(200, a); r() } }))
    return true
  }
}

/* Her computer's end of the joining standing now: each stream `verbs` played as PLAYS says, its bytes acknowledged as they
 * come. `opened`, each open's `to`; `asked`, each ask. */
function computerEnd(s) {
  const seen = { opened: [], asked: [] }, open = new Map()
  void (async () => {
    for (;;) {
      const f = await s.end.next().catch(() => null)
      if (!f) return
      if (!f.stream) continue
      if (f.open === true) {
        seen.opened.push(f.to)
        const o = { text: '', into: requests(), asked: false }
        open.set(f.stream, o)
        continue
      }
      const o = open.get(f.stream)
      if (!o) continue
      if (f.close === true) { open.delete(f.stream); continue }
      if (typeof f.data !== 'string') continue
      const say = (line) => { const b = Buffer.from(`${JSON.stringify(line)}\n`); for (let i = 0; i < b.length; i += BOUNDS.chunkBytes) s.end.send({ stream: f.stream, data: b.subarray(i, i + BOUNDS.chunkBytes).toString('base64') }) }
      const bytes = Buffer.from(f.data, 'base64')
      o.text += bytes.toString('latin1')
      s.end.send({ stream: f.stream, ack: bytes.length })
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
            const code = await playOf(line.op)(line.op, { line: (l) => say({ line: l }), out: (out) => say({ out }), next: o.into.next })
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
const notSignedIn = (verb, host) => `\natelier ${verb}: not signed in at ${host} · atelier login --host ${host}\n\n`
const loginAt = (host) => writeCredentials({ [host]: { session: LOGIN, expires: '2099-10-31T12:00:00.000Z', person: { id: PERSON, name: 'Ana' } } })

/* A run of the line in a world of its own whose computer says `joined`, this computer paired with its host, the atelier
 * command switched on where `on`, that computer's label said by the door where `named`; `atelier(args, input)` the real CLI in the
 * folder of her app. */
async function paired({ joined = { verbs: BOUNDS }, on = true, named = true } = {}) {
  const w = world(), portalAsked = []
  process.env.XDG_CONFIG_HOME = w.config
  const s = await sealed(w, joined, { asleep: null, portal: portalOf(portalAsked), ...(named ? { own: OWN_LABEL } : {}) })
  changeEntry(s.url, (e) => { e.sealed = true })
  if (on) assert.ok(verbsSwitched(s.url, PERSON, true, new Date().toISOString()))
  const cwd = moduleIn(w, s.url), env = { PATH: process.env.PATH, ...homeEnv(w) }
  await until('the run\'s record says what she switched', () => (s.running().verbs === true) === on)
  await s.join()
  const seen = computerEnd(s)
  return { w, s, cwd, portalAsked, seen, atelier: (args, input = '', at = cwd) => atelierRun(args, env, input, { cwd: at }),
    async stop() { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) } }
}

test('a verb for her own computer goes up the line with nobody signed in here and prints, exits and carries what goes into it exactly as through the host', { skip: SCRIPT_TOOLS }, async () => {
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

test('an app verb on a paired Mac nobody ever signed in on goes up the line where the remote names the label the door said, and one naming another label takes the host\'s road', { skip: SCRIPT_TOOLS }, async () => {
  const p = await paired()
  try {
    assert.ok(!fs.existsSync(path.join(p.w.config, 'atelier', 'credentials')), 'never signed in with atelier login')
    const { code, out, err } = await p.atelier(['logs'])
    assert.deepEqual([code, out, err], [0, '09:41 started\n09:42 é ready\n', 'remote: that is all of today\n'])
    assert.deepEqual(p.seen.asked, [{ module: 'notes', op: { verb: 'logs' } }])
    const other = await p.atelier(['logs'], '', moduleIn(p.w, p.s.url, `${OWN_LABEL}-2`))
    assert.deepEqual([other.code, other.err], [3, notSignedIn('logs', p.s.url)])
    assert.deepEqual([p.seen.asked.length, p.portalAsked], [1, []])
  } finally { await p.stop() }
})

test('with the switch off, an older computer, a verb on her agents, another computer or a door that says no label, a verb goes to the host as before, or says how to sign in: exit 3, no stream opened', { skip: SCRIPT_TOOLS }, async () => {
  for (const [what, how, args, computer = OWN_LABEL] of [
    ['the switch off', { on: false }, ['logs']],
    ['an older computer', { joined: {} }, ['logs']],
    ['bounds past this program\'s own', { joined: { verbs: { ...BOUNDS, chunkBytes: BOUNDS.chunkBytes + 1 } } }, ['logs']],
    ['bounds with no line of theirs', { joined: { verbs: { ...BOUNDS, lineBytes: undefined } } }, ['logs']],
    ['a verb on her agents', {}, ['agent', OWN_LABEL]],
    ['a room\'s computer', {}, ['logs'], 'room-1'],
    ['a door that says no label', { named: false }, ['logs']],
  ]) {
    const p = await paired(how)
    try {
      const cwd = computer === OWN_LABEL ? p.cwd : moduleIn(p.w, p.s.url, computer)
      const none = await p.atelier(args, '', cwd)
      assert.deepEqual([none.code, none.out, none.err], [3, '', args[0] === 'agent' ? `\natelier agent: not signed in at ${p.s.url} · atelier login\n\n` : notSignedIn('logs', p.s.url)], what)
      assert.deepEqual([p.seen.opened, p.portalAsked], [[], []], what)
      loginAt(p.s.url)
      const signed = await p.atelier(args, '', cwd)
      assert.equal(signed.code, 0, `${what}: ${signed.err}`)
      assert.deepEqual([p.seen.opened, p.portalAsked.map((a) => a.computer)], [[], [computer]], what)
    } finally { await p.stop() }
  }
})

test('the run\'s door opens a stream for her verbs on her own line alone: one that names a room\'s computer is refused, as is one while she has them off, and nothing goes up', { skip: SCRIPT_TOOLS }, async () => {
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
