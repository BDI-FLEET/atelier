// The sealed line as the tests of what goes up it hold it: one run of it (connect-line.js) in a world of its own
// (connect-world.js) against the stand-in machines' door and a fake ssh (machine-door.js), the computer's end of each joining
// played by the test.
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { FIXTURE_HOME } from '../connect-home.js'
import { holdLine } from '../connect-line.js'
import { keepLineSignin } from '../connect-signin.js'
import { machineKey } from '../connect-key.js'
import { lineKeyOf, MACHINES_DOOR_PATH } from '../machine-line.js'
import { readState } from '../connect-state.js'
import { PERSON, MACHINE, AT, OURS, OURS_PEM } from './connect-world.js'
import { fakeKeygen, publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, fakeSsh, vouchOf, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'
import { afterTest } from './at-end.js'

const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', EXPIRES = '2027-01-11T10:00:00.000Z', NAME = 'Ana\'s MacBook'
const hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))

/* One run of the sealed line on a joining its computer answers with `more` in its first frame: the computer end, the
 * hello, the door kept in machine.json, and the stop. `asleep`, the door's answer to a wake (machinesDoor `wake`; null, an
 * older door): no joining stands until `join()`. `portal`, the host's other routes, `own`, her own computer's label as the door says it (machinesDoor). */
export async function sealed(w, more, { asleep, portal, own } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const door = await machinesDoor({ key: OURS_PEM, ...(asleep ? { wake: asleep } : {}), portal, own })
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [door.url]: { machine: MACHINE, person: PERSON, allowed: [] } }))
  keepLineSignin(door.url, { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } })
  const keygen = fakeKeygen({ bin: path.join(w.top, 'keygen'), planFile: path.join(w.top, 'keygen.json'), record: path.join(w.top, 'keygen.jsonl') })
  assert.equal((await machineKey({ host: door.url, env: { ...keygen, [FIXTURE_HOME]: w.home }, system: 'darwin' })).why, undefined)
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const ac = new AbortController(), clock = { at: AT + 30_000 }
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: door.url, sealedAt: MACHINES_DOOR_PATH, session: LINE_SESSION, expires: EXPIRES, person: PERSON, name: NAME, system: 'darwin', home: w.home,
    say: () => {}, signal: ac.signal, now: () => clock.at, env: { PATH: bin, [FIXTURE_HOME]: w.home }, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, wakeJoinMs: 20 } })
  await door.open()
  const s = { end: null, hello: null }
  const join = async () => {
    const end = s.end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date(clock.at).toISOString() })).dialled()
    end.hostKey(hostKey)
    if (more) { end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, ...more } }); s.hello = (await end.next()).hello }
  }
  const running = () => readState()[door.url].running
  const asked = (lines) => knock(running().work, lines)
  if (asleep === undefined) await join()
  else for (const until = Date.now() + 10_000; !running()?.connected; await new Promise((r) => setTimeout(r, 5))) assert.ok(Date.now() < until, 'the line open')
  return { s, join, get end() { return s.end }, url: door.url, get hello() { return s.hello }, running, asked, bells: door.bells, others: door.others, stop: async () => { ac.abort(); await within(done, 'the line ended'); await door.close() } }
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
