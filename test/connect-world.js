// The made-up world of atelier connect's tests: a home folder with its folders, and one run of the line against a
// stand-in host (connect-host.js), in a home and a config folder of its own, the machine's id the fixture's.
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { holdLine } from '../connect-line.js'
import { machineHost, SESSION } from './connect-host.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const CLI = path.resolve(HERE, '..', 'cli.js')
export const FIXTURE = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'connect-order.json'), 'utf8'))
export const { person: PERSON, machine: MACHINE, ask: ASK, folder: FOLDER } = FIXTURE
export const AT = Date.parse(FIXTURE.order.at)
export const CHAT = '11111111-1111-4111-8111-111111111111'
export const CHAT_BOUNDS = { pageEntries: 50, questionChars: 2000, answerChars: 4000, titleChars: 120, runMs: 180_000 }
export const { privateKey: OURS, publicKey: OURS_PUBLIC } = crypto.generateKeyPairSync('ed25519')
export const OURS_PEM = OURS_PUBLIC.export({ type: 'spki', format: 'pem' }).toString()

/* The environment a test runs atelier itself with, `env` as given: refused, before anything runs, unless HOME and
 * XDG_CONFIG_HOME both name a folder under the system's temporary folder, so no run ever reads or writes the home of the
 * person running the tests, her sign-ins or her machine's state. */
export function fixtureEnv(env) {
  const tmp = [os.tmpdir(), fs.realpathSync(os.tmpdir())].map((t) => path.resolve(t) + path.sep), real = path.resolve(os.userInfo().homedir)
  for (const name of ['HOME', 'XDG_CONFIG_HOME']) {
    const at = env[name]
    const fixture = typeof at === 'string' && path.isAbsolute(at) && path.resolve(at) !== real && !(path.resolve(at) + path.sep).startsWith(real + path.sep)
      && tmp.some((t) => (path.resolve(at) + path.sep).startsWith(t))
    if (!fixture) throw new Error(`a test runs atelier only with ${name} in a fixture folder of its own, not ${at === undefined ? 'unset' : at}`)
  }
  return env
}

/* A home folder: Documents/invoices with two invoices, a folder inside, a hidden file, a password store, a link to a
 * file beside and one to a folder outside; Documents/mail a link into Library/Mail; a folder outside the home folder. */
export function world() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-connect-')))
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
  const root = path.join(top, 'claude-config'), chatDir = path.join(root, 'projects', '-home-code-halden-site'), bin = path.join(top, 'bin')
  fs.mkdirSync(chatDir, { recursive: true })
  fs.mkdirSync(bin)
  const chatFile = path.join(chatDir, `${CHAT}.jsonl`)
  fs.writeFileSync(chatFile, JSON.stringify({ type: 'user', cwd: path.join(home, 'code', 'halden-site'), message: { role: 'user', content: 'Plan the launch of the Halden site' } }) + '\n')
  return { top, home, inv, outside, config: path.join(top, 'config'), ctx: { system: 'darwin', home },
    root, bin, chatFile, plan: path.join(top, 'plan.json'), record: path.join(top, 'record.jsonl'), signals: path.join(top, 'signals.txt') }
}

/* One run of the line: `held` is handed to holdLine beside the run's own options (give, asks); `heard(text)` hears what
 * it says beside the list kept. */
export async function line(w, { key = FIXTURE.publicKey, settings = {}, clock = { at: AT + 30_000 }, seedMachine = true, expires = '2027-01-11T10:00:00.000Z', signedOut = false, early = false, confirmKey, person = PERSON, held = {}, heard = () => {} } = {}) {
  process.env.XDG_CONFIG_HOME = w.config
  const host = await machineHost({ key })
  if (seedMachine) {
    fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
    const file = path.join(w.config, 'atelier', 'machine.json')
    const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
    if (w.lastHost) kept[host.url] = kept[w.lastHost]
    kept[host.url] = { ...kept[host.url], machine: MACHINE }
    w.lastHost = host.url
    fs.writeFileSync(file, JSON.stringify(kept))
  }
  if (signedOut) host.signOut()
  const said = [], ac = new AbortController()
  const done = holdLine({ host: host.url, session: SESSION, expires, person, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: (t) => { said.push(t); heard(t) }, signal: ac.signal, now: () => clock.at, confirmKey, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, ...settings },
    chats: { root: w.root, env: { PATH: w.bin, FAKE_CLAUDE_PLAN: w.plan } }, ...held })
  if (signedOut || early) return { host, said, done, abort: () => ac.abort() }
  await host.open()
  host.join()
  const joined = await host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, chats: CHAT_BOUNDS } })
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
