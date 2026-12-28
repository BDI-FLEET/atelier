// `atelier connect app` as the Atelier app starts it, on files of a run before that a stand-in app's store takes in, in a
// home and a state folder of the test's own, with a door whose computer joins it (machine-door.js, stand-in-app.js).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { seedIn } from '../connect-agent.js'
import { KEY_COMMENT, keyPlace } from '../connect-key.js'
import { keepLineSignin } from '../connect-signin.js'
import { appHolds, changeEntry, readState, runSwitchedOn, sealKeyPath } from '../connect-state.js'
import { lineKeyOf } from '../machine-line.js'
import { homeEnv, world, atelierGiven, givenOf, PERSON, MACHINE, OURS, OURS_PEM } from './connect-world.js'
import { publicLine } from './fake-ssh-keygen.js'
import { fakeSsh, sshRuns, vouchOf, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'
import { standInApp } from './stand-in-app.js'
import { APP_SHELL_VARIABLE, APP_STORE_SINCE } from '../limits.js'

export const KEYGEN = '/usr/bin/ssh-keygen', SKIP = process.platform === 'darwin' && fs.existsSync(KEYGEN) ? false : `this is not darwin with ${KEYGEN}`
const EXPIRES = '2099-01-11T10:00:00.000Z'
export const AT = '2026-12-22T10:00:00.000Z'
export const SIGNIN = { session: LINE_SESSION, expires: EXPIRES, person: { id: PERSON, name: 'Ana' } }
const COMPUTER = 'computer:1a2b3c4d5e6f7a8b', hostKey = lineKeyOf(publicLine(crypto.randomBytes(32), 'root@computer'))
export const WORKSPACE_BOUNDS = { chunkBytes: 16 * 1024, windowBytes: 256 * 1024, streams: 2 }

/* What a run with files keeps for `host`: a key ssh-keygen made, a sign-in and an entry with her commands on. → its secrets, as each may be written. */
export function filesOf(host) {
  const at = keyPlace(host)
  fs.mkdirSync(at.dir, { recursive: true, mode: 0o700 })
  fs.chmodSync(at.base, 0o700)
  assert.equal(spawnSync(KEYGEN, ['-q', '-t', 'ed25519', '-N', '', '-C', KEY_COMMENT, '-f', at.file]).status, 0)
  keepLineSignin(host, SIGNIN)
  changeEntry(host, (e) => { Object.assign(e, { machine: MACHINE, person: PERSON, key: OURS_PEM, sealed: true, allowed: [] }); runSwitchedOn(e, AT) })
  return secretsOf(host)
}
/* Every form of a host's secrets a line or a file could hold: the key file's own lines, its seed, the sign-in, the seal's key. */
export function secretsOf(host) {
  const text = fs.readFileSync(keyPlace(host).file, 'utf8'), seed = seedIn(text), seal = fs.readFileSync(sealKeyPath())
  return [...text.split('\n').filter((l) => l.length > 40 && !l.startsWith('-')).slice(1), seed.toString('base64').replace(/=+$/, ''), seed.toString('hex'), LINE_SESSION, seal.toString('base64').replace(/=+$/, ''), seal.toString('hex')]
}

/* A state folder of the test's own, this process holding no entry of the app's as it starts. */
export function own(run) {
  return async () => {
    const before = process.env.XDG_CONFIG_HOME, tmp = process.env.TMPDIR
    // the short name of the system's temporary folder, so a home made there leaves room for a socket's path, as a real one does
    process.env.TMPDIR = '/tmp'
    const w = world()
    process.env.XDG_CONFIG_HOME = w.config
    appHolds(null)
    try { await run(w) } finally { appHolds(null); process.env.XDG_CONFIG_HOME = before; process.env.TMPDIR = tmp; fs.rmSync(w.top, { recursive: true, force: true }) }
  }
}

/* `atelier connect app` started as the app starts it, on the bytes `given` of the program `cli`, in the world `w` with a door
 * of its own whose computer joins it, `words` after `app`. */
export async function started(w, door, options, env = {}, { cli, given = givenOf(cli), words = [] } = {}) {
  const bin = fakeSsh({ bin: path.join(w.top, 'ssh-bin'), record: path.join(w.top, 'ssh.jsonl') })
  const child = atelierGiven(['connect', 'app', ...words, '--host', door.url], { PATH: `${bin}:${process.env.PATH}`, ...homeEnv(w), BROWSER: '/usr/bin/true', [APP_SHELL_VARIABLE]: APP_STORE_SINCE, ...env }, given)
  let err = ''
  child.stderr.on('data', (d) => { err += d })
  const app = standInApp(child.stdout, child.stdin, { on: { asks: { connect: true } }, ...options })
  const over = new Promise((done) => child.on('exit', (code) => done(code)))
  return { app, child, over, err: () => err, runs: () => sshRuns(path.join(w.top, 'ssh.jsonl')),
    async join(more = {}) {
      if (!app.held) app.held = await app.heard('the line held', (o) => o.state === 'holds')
      await door.open()
      const end = await door.joined(vouchOf({ privateKey: OURS, person: PERSON, computer: COMPUTER, hostKey, at: new Date().toISOString() })).dialled().catch((e) => { throw new Error(`${e.message}: ${JSON.stringify(app.said)} ${err}`) })
      end.hostKey(hostKey)
      end.send({ n: 1, joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, here: true, workspace: { ...WORKSPACE_BOUNDS, key: hostKey, user: 'agent' }, ...more } })
      end.hello = (await end.next()).hello
      await app.heard('the joining', (o) => o.state === 'joined')
      return end
    },
    async stop() { app.say({ end: true }); const code = await within(over, 'the run\'s end').catch((e) => { child.kill('SIGKILL'); throw e }); return code } }
}
export const running = (host) => readState()[host].running
