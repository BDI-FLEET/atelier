// Streams up to her workspace (connect-workspace.js, connect-line.js): the run that holds the sealed line opens a door of
// its own, beside its own door, in a folder only this user may enter; a program there is let in only with the token of
// that run as machine.json keeps it, and only while a joining stands whose computer said its bounds, the hello saying
// `workspace` only then; `atelier ssh-proxy`, run from the connect-only package as packed, pipes its input up a stream and
// what comes back to its output, and says its computer's refusal on stderr. The door, ssh and the kernel's key are
// stand-ins (machine-door.js); the computer's end of the streams is played here.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { readState } from '../connect-state.js'
import { WORKSPACE_SAYS, WORKSPACE_CAN } from '../connect-workspace.js'
import { packConnect } from '../connect-package.js'
import { ROOT } from './ours.js'
import { homeEnv, world, atelierRun, PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook', REFUSED = 'the workspace is asleep in this test'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
const BOUNDS = { chunkBytes: 16 * 1024, windowBytes: 256 * 1024, streams: 2 }

const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-workspace-'))
after(() => fs.rmSync(SCRATCH, { recursive: true, force: true }))

/* One run of the sealed line on a joining its computer answers with `more` in its first frame: the computer end, the
 * hello, the door kept in machine.json, and the stop. */
async function sealed(w, more) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const ac = new AbortController(), clock = { at: AT + 30_000 }
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 } })
  await door.open()
  const end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() })).dialled()
  end.hostKey(hostKey)
  const running = () => readState()[door.url].running
  const asked = (lines) => knock(running().work, lines)
  let hello = null
  if (more) { end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); hello = (await end.next()).hello }
  return { end, url: door.url, hello, running, asked, stop: async () => { ac.abort(); await within(done, 'the line ended'); await door.close() } }
}

/* A program at the door: `lines` written, the first line the door answers. */
function knock(at, lines) {
  return within(new Promise((done, fail) => {
    const c = net.connect(at)
    let got = ''
    c.on('error', fail)
    c.on('connect', () => c.write(lines))
    c.on('data', (d) => { got += d; const nl = got.indexOf('\n'); if (nl >= 0) { c.destroy(); done(JSON.parse(got.slice(0, nl))) } })
    c.on('end', () => done(got ? JSON.parse(got) : null))
  }), 'the door\'s answer')
}

test("the run's door for streams up is this user's alone, refuses a program without the run's token or with another, and refuses every program where no joining stands or its computer said nothing of them", async () => {
  const w = world(), s = await sealed(w)
  try {
    const { work, token } = s.running()
    assert.equal(typeof work, 'string', 'its path kept beside the run\'s token')
    assert.equal(fs.statSync(path.dirname(work)).mode & 0o077, 0, 'its folder this user\'s alone')
    assert.equal(fs.statSync(work).mode & 0o077, 0, 'its socket this user\'s alone')
    assert.deepEqual(await s.asked(`${JSON.stringify({ token, to: 'workspace' })}\n`), { refused: WORKSPACE_SAYS.notJoined }, 'before the joining\'s first frame')
    s.end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true } })
    assert.ok(!((await s.end.next()).hello.can ?? []).includes(WORKSPACE_CAN), 'no word to a computer that said no bounds')
    assert.deepEqual(await s.asked(`${JSON.stringify({ token, to: 'workspace' })}\n`), { refused: WORKSPACE_SAYS.notTaken })
  } finally { await s.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
  const w2 = world(), t = await sealed(w2, { workspace: BOUNDS })
  try {
    assert.ok(t.hello.can.includes(WORKSPACE_CAN), 'the word to a computer that said its bounds, with no command given')
    const { token } = t.running()
    for (const [lines, said] of [[`${JSON.stringify({ to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours], [`${JSON.stringify({ token: 'f'.repeat(token.length), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours],
      [`${JSON.stringify({ token: token.slice(1), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours], [`${JSON.stringify({ token: '\u00e9'.repeat(token.length), to: 'workspace' })}\n`, WORKSPACE_SAYS.notYours],
      ['not a line at all\n', WORKSPACE_SAYS.notYours],
      [`${JSON.stringify({ token, to: 'elsewhere' })}\n`, WORKSPACE_SAYS.nowhere]])
      assert.deepEqual(await t.asked(lines), { refused: said }, lines.slice(0, 40))
    t.end.send({ n: 2, given: {} })
    assert.deepEqual(Object.keys(await t.end.next()), ['n', 'gives'], 'nothing went up for any of them')
  } finally { await t.stop(); fs.rmSync(w2.top, { recursive: true, force: true }) }
})

/* The connect-only package packed and unpacked, its cli.js. */
function packed() {
  const into = path.join(SCRATCH, 'unpacked')
  fs.mkdirSync(into, { recursive: true })
  execFileSync('tar', ['-xzf', packConnect(ROOT, SCRATCH), '-C', into, '--strip-components', '1'])
  return path.join(into, 'cli.js')
}

test("atelier ssh-proxy from the packed package sends its input up a stream to the workspace and writes what comes back, and says its computer's refusal on stderr, exit 1", async () => {
  const cli = packed(), w = world(), s = await sealed(w, { workspace: BOUNDS })
  const proxy = (input) => atelierRun(['ssh-proxy', '--host', s.url], { PATH: process.env.PATH, ...homeEnv(w) }, input, { cli })
  try {
    // the computer's end: an open answered as `answer` says, each data frame answered in capitals before it is acknowledged
    let answer = 'echo'
    const opened = []
    void (async () => {
      for (;;) {
        const f = await s.end.next().catch(() => null)
        if (!f) return
        if (f.open === true) { opened.push(f); if (answer !== 'echo') s.end.send({ stream: f.stream, close: true, refused: answer }); continue }
        if (typeof f.data === 'string') {
          const bytes = Buffer.from(f.data, 'base64')
          s.end.send({ stream: f.stream, data: Buffer.from(bytes.toString('utf8').toUpperCase()).toString('base64') })
          s.end.send({ stream: f.stream, ack: bytes.length })
        }
      }
    })()
    const r = await proxy('hello workspace')
    assert.deepEqual([r.code, r.out, r.err], [0, 'HELLO WORKSPACE', ''])
    assert.deepEqual(opened.map((f) => f.to), ['workspace'], 'one stream opened, to the workspace')
    answer = REFUSED
    const no = await proxy('anything')
    assert.deepEqual([no.code, no.out, no.err.trim()], [1, '', `atelier ssh-proxy: ${REFUSED}`])
  } finally { await s.stop() }
  const gone = await proxy('anything')
  assert.deepEqual([gone.code, gone.out, gone.err.trim()], [1, '', `atelier ssh-proxy: ${WORKSPACE_SAYS.notHeld}`], 'no run holding the line')
  fs.rmSync(w.top, { recursive: true, force: true })
})
