// The made-up world of atelier connect's tests: a home folder with its folders, and one run of the line against a
// stand-in host (connect-host.js), in a home and a config folder of its own, the machine's id the fixture's.
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { holdLine } from '../connect-line.js'
import { changeEntry, readState } from '../connect-state.js'
import { machineHost, within, SESSION } from './connect-host.js'
import { afterTest } from './at-end.js'
import { ON_WINDOWS } from './on-windows.js'
import { FIXTURE_HOME } from '../connect-home.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLI = path.resolve(HERE, '..', 'cli.js')
export const FIXTURE = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'connect-order.json'), 'utf8'))
export const { person: PERSON, machine: MACHINE, ask: ASK, folder: FOLDER } = FIXTURE
export const AT = Date.parse(FIXTURE.order.at)
export const { privateKey: OURS, publicKey: OURS_PUBLIC } = crypto.generateKeyPairSync('ed25519')
export const OURS_PEM = OURS_PUBLIC.export({ type: 'spki', format: 'pem' }).toString()

/* The environment a test runs atelier itself with, `env` as given: refused, before anything runs, unless HOME,
 * XDG_CONFIG_HOME and the fixture's home (connect-home.js FIXTURE_HOME) each name a folder under the system's temporary
 * folder, so no run ever reads or writes the home of the person running the tests, her sign-ins or her machine's state,
 * and no run starts the wall. */
export function fixtureEnv(env) {
  const tmp = [os.tmpdir(), fs.realpathSync(os.tmpdir()), fs.realpathSync.native(os.tmpdir())].map((t) => path.resolve(t) + path.sep), real = path.resolve(os.userInfo().homedir)
  // on Windows the temporary folder lies in the home, so to be under it is to be apart from the rest of the home
  const apart = (at) => (at !== real && !(at + path.sep).startsWith(real + path.sep)) || (ON_WINDOWS && tmp.some((t) => t.startsWith(real + path.sep)))
  for (const name of ['HOME', 'XDG_CONFIG_HOME', FIXTURE_HOME]) {
    const at = env[name]
    const fixture = typeof at === 'string' && path.isAbsolute(at) && apart(path.resolve(at))
      && tmp.some((t) => (path.resolve(at) + path.sep).startsWith(t))
    if (!fixture) throw new Error(`a test runs atelier only with ${name} in a fixture folder of its own, not ${at === undefined ? 'unset' : at}`)
  }
  return env
}

/* The home, config folder and fixture of the world `w` as atelier's environment reads them. */
export const homeEnv = (w) => ({ HOME: w.home, XDG_CONFIG_HOME: w.config, [FIXTURE_HOME]: w.home })

/* atelier itself started with `args` in a fixture (fixtureEnv), the one road a test spawns it by, its temporary folder
 * this one's unless `env` names another, so the fixture lies under it: `cli` another copy of it, `node` node's own flags
 * before it, the rest as spawn takes them. */
const argvOf = (args, cli = CLI, node = []) => [...node, cli, ...args]
const envOf = (env) => fixtureEnv({ TMPDIR: os.tmpdir(), ...env })
export function atelierSpawn(args, env, { cli, node, ...options } = {}) {
  const run = spawn(process.execPath, argvOf(args, cli, node), { stdio: ['ignore', 'pipe', 'pipe'], ...options, env: envOf(env) })
  afterTest(() => { run.kill() })
  return run
}
export const atelierSync = (args, env, { cli, node, ...options } = {}) =>
  spawnSync(process.execPath, argvOf(args, cli, node), { encoding: 'utf8', ...options, env: envOf(env) })

/* What the Atelier app reads of the program whose cli.js is `cli`, and the words and first bytes it starts node with
 * (mac-app/Sources/Programs.swift ProgramFiles, mac-app/node-start.cjs): → { node, first }. */
const NODE_START = fs.readFileSync(path.join(HERE, '..', 'mac-app', 'node-start.cjs'), 'utf8')
export function givenOf(cli = CLI) {
  const folder = path.dirname(cli), names = fs.readdirSync(folder).filter((f) => f.endsWith('.js') || f === 'package.json')
  const first = Buffer.from(JSON.stringify(Object.fromEntries(names.map((f) => [f, fs.readFileSync(path.join(folder, f), 'base64')]))))
  return { node: ['--disable-sigusr1', '--eval', NODE_START, '--', folder, String(first.length)], first }
}
/* atelier started with `args` as the app starts it, on the bytes of `given` alone. */
export function atelierGiven(args, env, given, options = {}) {
  const run = spawn(process.execPath, [...given.node, ...args], { stdio: ['pipe', 'pipe', 'pipe'], ...options, env: envOf(env) })
  afterTest(() => { run.kill() })
  run.stdin.on('error', () => {})
  run.stdin.write(given.first)
  return run
}

/* atelier run to its end with `input` and nothing else of a terminal: → { code, out, err }. */
export function atelierRun(args, env, input = '', options = {}) {
  const run = atelierSpawn(args, env, { stdio: ['pipe', 'pipe', 'pipe'], ...options })
  let out = '', err = ''
  run.stdout.on('data', (d) => { out += d })
  run.stderr.on('data', (d) => { err += d })
  run.stdin.end(input)
  const ended = within(new Promise((r) => run.on('exit', (code) => r({ code, out, err }))), `atelier ${args.join(' ')}`)
  ended.catch(() => run.kill())
  return ended
}

/* A home folder: Documents/invoices with two invoices, a folder inside, a hidden file, a password store, a link to a
 * file beside and one to a folder outside; Documents/mail a link into Library/Mail; a folder outside the home folder. */
export function world() {
  // by the names the disk itself keeps, as the program reads them: on Windows the temporary folder may be told by its short one
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-connect-')))
  const home = path.join(top, 'home'), inv = path.join(home, 'Documents', 'invoices'), outside = path.join(top, 'outside')
  for (const d of [path.join(inv, 'sub'), path.join(inv, '.git'), path.join(home, 'Library', 'Mail'), outside, path.join(top, 'config')]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(inv, 'a.pdf'), 'aaa')
  fs.writeFileSync(path.join(inv, 'b.pdf'), 'bbbbb')
  fs.writeFileSync(path.join(inv, 'sub', 'c.pdf'), 'c')
  fs.writeFileSync(path.join(inv, '.secret'), 'hidden')
  fs.writeFileSync(path.join(inv, '.git', 'config'), 'hidden')
  fs.writeFileSync(path.join(inv, 'Passwords.kdbx'), 'store')
  fs.writeFileSync(path.join(home, 'Library', 'Mail', 'm.eml'), 'mail')
  fs.writeFileSync(path.join(outside, 'x.txt'), 'outside')
  fs.symlinkSync(path.join(inv, 'a.pdf'), path.join(inv, 'link-file'))
  fs.symlinkSync(outside, path.join(inv, 'link-out'))
  fs.symlinkSync(path.join(home, 'Library', 'Mail'), path.join(home, 'Documents', 'mail'))
  fs.symlinkSync(home, path.join(home, 'Documents', 'up'))
  const bin = path.join(top, 'bin')
  fs.mkdirSync(bin)
  return { top, home, inv, outside, config: path.join(top, 'config'), ctx: { system: 'darwin', home }, bin }
}

/* One run of the line: `held` is handed to holdLine beside the run's own options (give, asks); `heard(text)` hears what
 * it says beside the list kept. */
export async function line(w, { key = FIXTURE.publicKey, settings = {}, clock = { at: AT + 30_000 }, seedMachine = true, expires = '2027-01-11T10:00:00.000Z', signedOut = false, early = false, confirmKey, person = PERSON, held = {}, heard = () => {} } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const host = await machineHost({ key })
  if (seedMachine) {
    const last = w.lastHost ? readState()[w.lastHost] : undefined
    changeEntry(host.url, (e) => Object.assign(e, last, { machine: MACHINE }))
    w.lastHost = host.url
  }
  if (signedOut) host.signOut()
  const said = [], ac = new AbortController()
  afterTest(() => { ac.abort(); return done })
  const done = holdLine({ host: host.url, session: SESSION, expires, person, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: (t) => { said.push(t); heard(t) }, signal: ac.signal, now: () => clock.at, confirmKey, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, ...settings }, ...held })
  if (signedOut || early) return { host, said, done, abort: () => ac.abort() }
  await host.open()
  host.join()
  const joined = await host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
  return { host, said, done, joined, clock, stop: async () => { ac.abort(); const r = await done; await host.close(); return r } }
}

export const asked = (h, folder = FOLDER, id = ASK) => h.send({ ask: { id, folder, why: 'to copy your invoices into the project Halden' } })

/* What machine.json keeps for the host at `url`. */
export const keptAt = (w, url) => JSON.parse(fs.readFileSync(path.join(w.config, 'atelier', 'machine.json'), 'utf8'))[url]

/* The fs calls that open or list what they name: a folder's names, or a file's bytes. */
export const OPENS = Object.freeze(['opendirSync', 'readdirSync', 'openSync', 'readFileSync', 'createReadStream'])

/* The paths given to the fs calls named in `calls` while `run(seen)` runs, each [call, path] in `seen` as it comes; the
 * calls are put back as they were, whatever `run` does. A name with a dot is a call hung on another (realpathSync.native). */
export async function touchedBy(calls, run) {
  const seen = [], undo = []
  for (const call of calls) {
    const [first, second] = call.split('.'), owner = second ? fs[first] : fs, key = second ?? first, real = owner[key]
    owner[key] = function (p, ...rest) { seen.push([call, String(p)]); return real.call(this, p, ...rest) }
    undo.push(() => { owner[key] = real })
  }
  try { await run(seen) } finally { for (const put of undo) put() }
  return seen
}
