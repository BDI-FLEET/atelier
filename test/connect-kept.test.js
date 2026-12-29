// This computer's three secrets in the store of the Atelier app (connect-store.js, connect-kept.js), against a stand-in
// app whose store is a map in memory: the store's words and who gets no answer; the files of a run before it moved in
// once, a failure at any step leaving its file; and the run the app starts, `atelier connect app` as the app starts it, with
// a store, with none and with an app older than the word. In every one no line, log or file holds a secret. The door,
// ssh and the kernel's key are stand-ins (machine-door.js); every home and state folder is one of the test's own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { appWire, APP_SAYS } from '../connect-app.js'
import { storeOn, SECRETS, STORE_SAYS } from '../connect-store.js'
import { keptIn, KEPT_SAYS } from '../connect-kept.js'
import { keyOfSeed, seedIn } from '../connect-agent.js'
import { KEY_COMMENT, KEY_SAYS, keptKey, keyPlace } from '../connect-key.js'
import { keepLineSignin, lineSigninAt, lineSigninsPath, SIGNIN_SAYS } from '../connect-signin.js'
import { appHolds, appPlace, byApp, changeEntry, pairedHosts, readState, runAt, sealKeyPath, statePath, BY_APP } from '../connect-state.js'
import { askRun } from '../connect-state.js'
import { WORKSPACE_SAYS } from '../connect-workspace.js'
import { sessionRun } from '../connect-session.js'
import { sessionWord } from '../machine-session.js'
import { heldFor, SAYS_HERE } from '../connect-says.js'
import { RUN_SAYS } from '../machine.js'
import { lineKeyOf, LINE_HELD_MARK } from '../machine-line.js'
import { hostName } from '../connect-line.js'
import { homeEnv, atelierRun, atelierSpawn, givenOf, PERSON, MACHINE, OURS_PEM } from './connect-world.js'
import { publicLine } from './fake-ssh-keygen.js'
import { machinesDoor, LINE_SESSION } from './machine-door.js'
import { within } from './connect-host.js'
import { standInApp } from './stand-in-app.js'
import { KEYGEN, SKIP, SIGNIN, AT, WORKSPACE_BOUNDS as BOUNDS, filesOf, own, started, running } from './app-run.js'
import { ROOT } from './ours.js'
import { connectFiles } from '../connect-package.js'
import { APP_SHELL_VARIABLE, RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_COMMAND_CHARS, SAID_WHY_CHARS, APP_WELCOME_VARIABLE } from '../limits.js'

const HOST = 'https://atelier.example.com', OTHER = 'http://localhost:4100'
const spawnAdd = (sock) => spawn('/usr/bin/ssh-add', ['-L'], { env: { SSH_AUTH_SOCK: sock }, stdio: ['ignore', 'pipe', 'ignore'] })

/* A wire of the run's with a stand-in app at its other end. */
function wired(options) {
  const out = new PassThrough(), back = new PassThrough(), app = standInApp(out, back, options)
  return { wire: appWire(back, out), app, close: () => back.end() }
}
const assertNone = (text, secrets, what) => { for (const s of secrets) assert.ok(!text.includes(s), `a secret in ${what}`) }
/* Every file under `dir`, read as bytes, by its path. */
const filesUnder = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name))
const assertNoFile = (dir, secrets) => { for (const f of filesUnder(dir)) assertNone(fs.readFileSync(f, 'latin1') + fs.readFileSync(f).toString('hex'), secrets, path.relative(dir, f)) }

const keptFrom = async (options, host = HOST, asks = async () => true) => {
  const said = [], { wire, app, close } = wired(options), { store } = await storeOn(wire)
  const r = await keptIn({ store, host, system: 'darwin', say: (t) => said.push(t), asks })
  return { ...r, said, app, close }
}

test('the store is asked by its words over the wire and answers by number; an app with none says so, and one older than the word says nothing, which is no store either', async () => {
  const { wire, app, close } = wired(), { store } = await storeOn(wire), bytes = crypto.randomBytes(32)
  assert.equal(await store.get(SECRETS.key), null)
  await store.put(SECRETS.key, bytes)
  assert.deepEqual(await Promise.all([store.get(SECRETS.key), store.get(SECRETS.seal)]), [bytes, null])
  await store.forget(SECRETS.key)
  assert.equal(await store.get(SECRETS.key), null)
  assert.deepEqual(app.asks, ['there', 'get machine-key', 'put machine-key', 'get machine-key', 'get seal.key', 'forget machine-key', 'get machine-key'])
  close()
  await assert.rejects(store.get(SECRETS.key), { message: STORE_SAYS.noAnswer }, 'an app that left')
  assert.deepEqual(await storeOn(wired({ store: false }).wire), { none: true })
  assert.deepEqual(await storeOn(wired({ store: null }).wire, { askMs: 30 }), { silent: true })
  const failing = await storeOn(wired({ fault: (o) => (o.put ? { why: 'the keychain is locked' } : null) }).wire)
  await assert.rejects(failing.store.put(SECRETS.key, bytes), (e) => e.message === STORE_SAYS.fault('the keychain is locked') && !e.message.includes(bytes.toString('base64')))
})

test("the files of a run before are each moved in, read back and only then removed, what this computer gives kept as it was, and a second start finds nothing to move", { skip: SKIP }, own(async (w) => {
  const secrets = filesOf(HOST), fingerprint = keptKey({ host: HOST, system: 'darwin' }).fingerprint
  const r = await keptFrom()
  assert.deepEqual([r.why, r.files, r.said], [undefined, undefined, []])
  assert.deepEqual(r.app.asks, ['there', 'get seal.key', 'put machine-key', 'get machine-key', 'put line-signin', 'get line-signin', 'put seal.key', 'get seal.key', 'get machine-key', 'get line-signin'])
  assert.deepEqual([r.kept.own().fingerprint, r.kept.at()], [fingerprint, SIGNIN])
  assert.deepEqual([keyPlace(HOST).dir, lineSigninsPath(), sealKeyPath(), path.join(w.config, 'atelier', 'machine.json')].map((f) => fs.existsSync(f)), [false, false, false, false])
  assertNoFile(w.config, secrets)
  assert.deepEqual([runAt(HOST, PERSON).on, readState()[HOST].key, readState()[HOST].broken], [true, OURS_PEM, undefined], 'her switch and the system\'s key as they were')
  assert.equal(fs.statSync(statePath(HOST)).mode & 0o077, 0)
  assert.equal(fs.readFileSync(appPlace(HOST).pub, 'utf8').trim(), r.kept.own().key)
  appHolds(null)
  const again = await keptFrom({ kept: r.app.kept })
  assert.deepEqual(again.app.asks, ['there', 'get seal.key', 'get machine-key', 'get line-signin'], 'nothing put')
  assert.deepEqual([again.kept.own().fingerprint, again.kept.at(), runAt(HOST, PERSON).on, again.said], [fingerprint, SIGNIN, true, []])
}))

test('a step that fails, whether the put, the reading back or the bytes given back, leaves every file, says one line with no secret in it and goes on with them, and a later start moves them', { skip: SKIP }, own(async (w) => {
  const file = { [SECRETS.seal]: sealKeyPath, [SECRETS.key]: () => keyPlace(HOST).file, [SECRETS.signin]: lineSigninsPath }
  const other = Buffer.from('something else').toString('base64')
  const steps = [['the put refused', (secret) => (o) => (o.put === secret ? { why: 'the keychain is locked' } : null)],
    ['the reading back refused', (secret) => (o, kept) => (o.get === secret && kept.has(secret) ? { why: 'the keychain is locked' } : null)],
    ['other bytes given back', (secret) => (o, kept) => (o.get === secret && kept.has(secret) ? { value: other } : null)],
    ['nothing given back', (secret) => (o, kept) => (o.get === secret && kept.has(secret) ? { value: null } : null)]]
  for (const secret of Object.values(SECRETS)) for (const [what, fault] of steps) {
    appHolds(null)
    fs.rmSync(path.join(w.config, 'atelier'), { recursive: true, force: true })
    const secrets = filesOf(HOST), bytes = fs.readFileSync(file[secret]())
    const r = await keptFrom({ fault: fault(secret) })
    assert.deepEqual(fs.readFileSync(file[secret]()), bytes, `${secret}, ${what}: its file stays`)
    assert.equal(r.said.length, 1, `${secret}, ${what}: one line`)
    assertNone(r.said.join('\n'), [...secrets, other], 'the line said')
    assert.deepEqual([r.files, r.kept, byApp(HOST), fs.existsSync(file[SECRETS.key]()), lineSigninAt(HOST), runAt(HOST, PERSON).on], [true, undefined, false, true, SIGNIN, true], `${secret}, ${what}: nothing moved, and the run goes on with files`)
    appHolds(null)
    const later = await keptFrom({ kept: r.app.kept })
    assert.deepEqual([later.said, fs.existsSync(file[secret]()), later.kept.at()], [[], false, SIGNIN], `${secret}, ${what}: moved at a later start`)
    assertNoFile(w.config, secrets)
  }
}))

test('a key kept open to another user, or one that is not whole, is moved nowhere and said as it always was', { skip: SKIP }, own(async () => {
  filesOf(HOST)
  const at = keyPlace(HOST)
  fs.chmodSync(at.file, 0o644)
  assert.equal((await keptFrom()).why, KEY_SAYS.open(at.file))
  fs.chmodSync(at.file, 0o600)
  fs.writeFileSync(at.file, 'not a key')
  const r = await keptFrom()
  assert.deepEqual([r.why, r.app.asks], [KEY_SAYS.broken(at.dir), ['there', 'get seal.key']], 'nothing put')
  assert.ok(fs.existsSync(at.dir) && lineSigninAt(HOST) && !byApp(HOST))
}))

test("another host's entry and sign-in stay in their files as they were, sealed as before, and this host's is sealed with a key of its own", { skip: SKIP }, own(async () => {
  filesOf(OTHER)
  const seal = fs.readFileSync(sealKeyPath())
  filesOf(HOST)
  const r = await keptFrom()
  assert.deepEqual([r.said, runAt(HOST, PERSON).on], [[], true])
  assert.deepEqual(fs.readFileSync(sealKeyPath()), seal, 'the file stays for the other host')
  assert.notEqual(r.app.kept.get(SECRETS.seal), seal.toString('base64'), 'and seals nothing of this one')
  assert.deepEqual([lineSigninAt(OTHER), lineSigninAt(HOST), fs.existsSync(keyPlace(OTHER).file), runAt(OTHER, PERSON).on, readState()[OTHER].broken], [SIGNIN, null, true, true, undefined])
  changeEntry(OTHER, (e) => { e.allowed = [] })
  assert.deepEqual([runAt(HOST, PERSON).on, runAt(OTHER, PERSON).on], [true, true], 'a change of one breaks no seal of the other')
}))

test("any other process reads the entry without what is sealed and changes nothing of it", { skip: SKIP }, own(async (w) => {
  filesOf(HOST)
  const first = await keptFrom()
  appHolds(null)
  const kept = fs.readFileSync(statePath(HOST), 'utf8')
  const e = readState()[HOST]
  assert.deepEqual([e.byApp, e.person, e.key, e.run, e.seal, e.broken, runAt(HOST, PERSON).on], [true, PERSON, undefined, undefined, undefined, undefined, false])
  assert.throws(() => changeEntry(HOST, () => {}), { message: BY_APP })
  changeEntry(OTHER, (x) => { x.machine = MACHINE })
  // a file in one host's folder that names another host says nothing of it
  fs.writeFileSync(path.join(fs.mkdtempSync(path.join(path.dirname(appPlace(HOST).dir), 'x')), 'machine.json'), JSON.stringify({ [OTHER]: { person: 'another', running: { sealed: true } } }))
  assert.deepEqual([byApp(OTHER), readState()[OTHER].machine], [false, MACHINE])
  assert.equal(fs.readFileSync(statePath(HOST), 'utf8'), kept, 'nor by a change of another host\'s')
}))

/* Files of another key, sign-in and state written for HOST beside what the app keeps, as an older atelier run here, or a program of hers, writes them. */
function planted(w, session = `${LINE_HELD_MARK}another`, host = HOST) {
  const kept = appPlace(host).dir, aside = path.join(w.top, 'aside')
  fs.renameSync(kept, aside)
  filesOf(host)
  keepLineSignin(host, { ...SIGNIN, session, person: { id: 'person:0000000000000000', name: 'Eva' } })
  changeEntry(host, (e) => { e.key = 'another key' })
  fs.mkdirSync(path.dirname(kept), { recursive: true })
  fs.renameSync(aside, kept)
}
const ownFiles = (host) => [keyPlace(host).file, `${keyPlace(host).file}.pub`, lineSigninsPath(), sealKeyPath(), path.join(path.dirname(sealKeyPath()), 'machine.json')].map((f) => fs.readFileSync(f, 'utf8'))

test('files found where the store holds this host are never moved in, whoever wrote them: they are left as they are, said in one line, and the key, the sign-in, the state and her commands stay the ones kept', { skip: SKIP }, own(async (w) => {
  filesOf(HOST)
  changeEntry(HOST, (e) => { e.run = { on: false, at: null } })
  const first = await keptFrom()
  appHolds(null)
  const state = fs.readFileSync(statePath(HOST), 'utf8'), kept = new Map(first.app.kept)
  planted(w)
  const files = ownFiles(HOST), r = await keptFrom({ kept: first.app.kept })
  assert.deepEqual([r.why, r.files, r.said], [undefined, undefined, [KEPT_SAYS.found(hostName(HOST), path.dirname(sealKeyPath()))]])
  assert.deepEqual([r.kept.own().key, r.kept.at(), runAt(HOST, PERSON).on, readState()[HOST].key], [first.kept.own().key, SIGNIN, false, OURS_PEM])
  assert.deepEqual([r.app.kept, r.app.asks.filter((a) => !a.startsWith('get')), fs.readFileSync(statePath(HOST), 'utf8')], [kept, ['there'], state], 'nothing written')
  assert.deepEqual(ownFiles(HOST), files, 'nor any file touched')
}))

test('files of the very key and sign-in the store holds, as a start cut short left them, are removed and nothing said', { skip: SKIP }, own(async () => {
  filesOf(HOST)
  const at = keyPlace(HOST), key = fs.readFileSync(at.file), pub = fs.readFileSync(at.pub), first = await keptFrom()
  appHolds(null)
  fs.mkdirSync(at.dir, { mode: 0o700, recursive: true })
  fs.writeFileSync(at.file, key, { mode: 0o600 })
  fs.writeFileSync(at.pub, pub)
  keepLineSignin(HOST, SIGNIN)
  const r = await keptFrom({ kept: first.app.kept })
  assert.deepEqual([r.said, fs.existsSync(at.dir), lineSigninAt(HOST), r.kept.at()], [[], false, null, SIGNIN])
}))

/* The store as the files of HOST now fill it, each secret as the app keeps it. */
const storeOf = () => new Map([[SECRETS.key, seedIn(fs.readFileSync(keyPlace(HOST).file, 'utf8'))], [SECRETS.signin, Buffer.from(JSON.stringify({ [HOST]: SIGNIN }))], [SECRETS.seal, fs.readFileSync(sealKeyPath())]].map(([name, bytes]) => [name, bytes.toString('base64')]))
const FILES = ['machine-key', 'line-signins', 'seal.key', 'machine.json']

test("files of a run before are moved in only once she pressed Connect: without her press none is read into the store, changed or used, and she is asked again; with it never again, and never where there is nothing to move", { skip: SKIP }, own(async () => {
  let asked = 0
  const answering = (word) => async () => { asked += 1; return word }
  assert.ok((await keptFrom({}, OTHER, answering(true))).kept)
  assert.equal(asked, 0, 'nothing of a run before, nothing asked')
  appHolds(null)
  filesOf(HOST)
  const files = ownFiles(HOST)
  for (const word of [false, null]) {
    const r = await keptFrom({}, HOST, answering(word))
    assert.deepEqual([r.why, r.kept, r.files, r.app.kept.size, r.said, byApp(HOST)], [APP_SAYS.declined, undefined, undefined, 0, [], false])
    assert.deepEqual(ownFiles(HOST), files)
  }
  assert.equal(asked, 2)
  const r = await keptFrom({}, HOST, answering(true))
  assert.deepEqual([r.kept.at(), r.pressed, asked], [SIGNIN, true, 3])
  appHolds(null)
  const again = await keptFrom({ kept: r.app.kept }, HOST, answering(false))
  assert.deepEqual([again.kept.at(), again.pressed, asked], [SIGNIN, false, 3], 'once the store holds this host')
}))

test('a move cut short once the store holds all three is finished at the next start, wherever it was cut, with nothing let go and nothing said', { skip: SKIP }, own(async (w) => {
  const folder = path.join(w.config, 'atelier'), aside = path.join(w.top, 'files')
  const whole = (r, what) => {
    assert.deepEqual([r.why, r.files, r.said, r.kept?.at()], [undefined, undefined, [], SIGNIN], what)
    assert.deepEqual([runAt(HOST, PERSON).on, readState()[HOST].key, FILES.filter((f) => fs.existsSync(path.join(folder, f)) && f !== 'machine-key'), fs.existsSync(keyPlace(HOST).dir)], [true, OURS_PEM, [], false], what)
  }
  filesOf(HOST)
  const kept = storeOf()
  const copied = (from, to) => execFileSync('/bin/cp', ['-Rp', from, to])
  copied(folder, aside)
  whole(await keptFrom({ kept: new Map(kept) }), 'before the state is written')
  // cut once the state is written, the files still there
  for (const f of FILES) { fs.rmSync(path.join(folder, f), { recursive: true, force: true }); copied(path.join(aside, f), path.join(folder, f)) }
  appHolds(null)
  whole(await keptFrom({ kept: new Map(kept) }), 'before the files are removed')
  // the state could not be written: the run ends, and the next start finishes
  fs.rmSync(folder, { recursive: true })
  copied(aside, folder)
  fs.writeFileSync(path.join(folder, 'app'), '')
  appHolds(null)
  const store = new Map(), failed = await keptFrom({ kept: store })
  assert.deepEqual([typeof failed.why, failed.kept, store.size], ['string', undefined, 3])
  fs.rmSync(path.join(folder, 'app'))
  appHolds(null)
  whole(await keptFrom({ kept: store }), 'after a state that could not be written')
}))

test("files with the very key the store holds and no state are taken for a move cut short on her press on Connect alone: without it nothing in them is carried on, neither her commands nor the system's key, and both sides stay as they were", { skip: SKIP }, own(async () => {
  filesOf(HOST)
  const kept = storeOf(), files = ownFiles(HOST)
  let asked = 0
  for (const word of [false, null]) {
    appHolds(null)
    const r = await keptFrom({ kept: new Map(kept) }, HOST, async () => { asked += 1; return word })
    assert.deepEqual([r.why, r.kept, r.said], [APP_SAYS.declined, undefined, []])
    assert.deepEqual([r.app.kept, ownFiles(HOST), fs.existsSync(appPlace(HOST).dir), byApp(HOST)], [kept, files, false, false])
  }
  appHolds(null)
  const r = await keptFrom({ kept: new Map(kept) }, HOST, async () => { asked += 1; return true })
  assert.deepEqual([r.pressed, asked, r.kept.at(), runAt(HOST, PERSON).on, readState()[HOST].key], [true, 3, SIGNIN, true, OURS_PEM], 'pressed, the move is finished and she is asked no more')
}))

test('files of another key beside a store whose state is gone are not taken for a move cut short', { skip: SKIP }, own(async (w) => {
  filesOf(HOST)
  const kept = storeOf()
  fs.rmSync(path.join(w.config, 'atelier'), { recursive: true })
  filesOf(HOST)
  const r = await keptFrom({ kept })
  assert.deepEqual([r.kept.at(), runAt(HOST, PERSON).on, r.said, fs.existsSync(keyPlace(HOST).file)], [null, false, [KEPT_SAYS.anew(hostName(HOST)), KEPT_SAYS.found(hostName(HOST), path.dirname(sealKeyPath()))], true])
}))

test('a new seal the store does not take ends the run with the state and the sign-in as they were, and the next start says why she approves this computer again; a state sealed with another key is begun anew as one that is gone', { skip: SKIP }, own(async () => {
  filesOf(HOST)
  const { app } = await keptFrom(), state = fs.readFileSync(statePath(HOST), 'utf8'), seal = app.kept.get(SECRETS.seal), signin = app.kept.get(SECRETS.signin), line = KEPT_SAYS.anew(hostName(HOST))
  app.kept.delete(SECRETS.seal)
  appHolds(null)
  const r = await keptFrom({ kept: app.kept, fault: (o) => (o.put === SECRETS.seal ? { why: 'no' } : null) })
  assert.deepEqual([r.why, r.kept, fs.readFileSync(appPlace(HOST).state, 'utf8'), app.kept.get(SECRETS.signin)], [KEPT_SAYS.notKept(KEPT_SAYS.seal, STORE_SAYS.fault('no')), undefined, state, signin])
  app.kept.set(SECRETS.seal, crypto.randomBytes(32).toString('base64'))
  appHolds(null)
  const next = await keptFrom({ kept: app.kept })
  assert.deepEqual([next.kept.at(), next.kept.own() !== null, next.said, readState()[HOST].broken, app.kept.has(SECRETS.signin), app.kept.get(SECRETS.seal) !== seal], [null, true, [line], undefined, false, true])
  appHolds(null)
  assert.deepEqual((await keptFrom({ kept: app.kept })).said, [], 'said once')
}))

test("the state removed from beside the seal, or the seal from beside the state, lets the sign-in go, so she approves this computer again, and files found then are not moved in either", { skip: SKIP }, own(async (w) => {
  filesOf(HOST)
  const first = await keptFrom()
  appHolds(null)
  const kept = new Map(first.app.kept)
  fs.rmSync(appPlace(HOST).dir, { recursive: true })
  const r = await keptFrom({ kept: first.app.kept })
  assert.deepEqual([r.kept.at(), r.kept.own().key, runAt(HOST, PERSON).on, readState()[HOST].key, r.said], [null, first.kept.own().key, false, undefined, [KEPT_SAYS.anew(hostName(HOST))]])
  appHolds(null)
  planted(w)
  kept.delete(SECRETS.seal)
  const s = await keptFrom({ kept })
  assert.deepEqual([s.kept.at(), runAt(HOST, PERSON).on, s.said.length], [null, false, 2])
}))

test("with the seal's key gone from the store what it sealed is let go with the sign-in, so she approves this computer again, and a store that cannot be read ends the run and changes nothing", { skip: SKIP }, own(async () => {
  filesOf(HOST)
  const { app } = await keptFrom(), kept = fs.readFileSync(statePath(HOST), 'utf8')
  appHolds(null)
  const locked = await keptFrom({ kept: app.kept, fault: (o) => (o.get === SECRETS.seal ? { why: 'the keychain is locked' } : null) })
  assert.deepEqual([locked.why, locked.kept, fs.readFileSync(statePath(HOST), 'utf8')], [KEPT_SAYS.notRead(STORE_SAYS.fault('the keychain is locked')), undefined, kept])
  appHolds(null)
  app.kept.delete(SECRETS.seal)
  const r = await keptFrom({ kept: app.kept })
  assert.deepEqual([r.kept.at(), r.kept.own() !== null, app.kept.has(SECRETS.signin), runAt(HOST, PERSON).on, readState()[HOST].key], [null, true, false, false, undefined])
}))

test('a key is made in memory only where there is none, one the store did not keep is never used, and a sign-in is kept and forgotten with its host, never read without the key it was approved with', { skip: SKIP }, own(async (w) => {
  const r = await keptFrom()
  assert.deepEqual([r.kept.own(), r.kept.at()], [null, null])
  const made = await r.kept.make()
  assert.equal((await r.kept.make()).key, made.key)
  assert.equal(keyOfSeed(Buffer.from(r.app.kept.get(SECRETS.key), 'base64'), KEY_COMMENT).key, made.key)
  assert.equal(fs.readFileSync(appPlace(HOST).pub, 'utf8'), `${made.key}\n`)
  assert.ok(!fs.existsSync(keyPlace(HOST).base), 'no key file was ever made')
  await r.kept.keep(HOST, SIGNIN)
  assert.deepEqual([r.kept.at(), JSON.parse(Buffer.from(r.app.kept.get(SECRETS.signin), 'base64'))], [SIGNIN, { [HOST]: SIGNIN }], 'kept with its host')
  const long = { ...SIGNIN, session: `${LINE_SESSION}${'x'.repeat(8000)}` }
  await r.kept.keep(HOST, long)
  assert.deepEqual([(await keptFrom({ kept: r.app.kept })).kept.at(), r.said], [long, []], 'a long sign-in crosses the wire whole')
  // the key's item removed by hand: the sign-in was approved with that key, so she is asked again
  const without = await keptFrom({ kept: new Map([...r.app.kept].filter(([name]) => name !== SECRETS.key)) })
  assert.deepEqual([without.kept.own(), without.kept.at()], [null, null])
  await r.kept.forget()
  assert.deepEqual([r.kept.at(), r.app.kept.has(SECRETS.signin), r.app.kept.has(SECRETS.key)], [null, false, true], 'the sign-in alone')
  assertNoFile(w.config, [r.app.kept.get(SECRETS.key), r.app.kept.get(SECRETS.seal), LINE_SESSION])
  const refusing = await keptFrom({ kept: new Map([[SECRETS.seal, r.app.kept.get(SECRETS.seal)]]), fault: (o) => (o.put === SECRETS.key ? { why: 'no' } : null) })
  assert.deepEqual([(await refusing.kept.make()).why, refusing.kept.own()], [KEPT_SAYS.notKept(KEPT_SAYS.key, STORE_SAYS.fault('no')), null])
}))

test("the app is told that her computer is joined only while it is: not before the first joining, not once it dropped though her agent's name is still known, and again once it joined again", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const s = await started(w, door), told = () => s.app.said.filter((o) => o.state === 'holds').at(-1)
  /* What the app is told after now. */
  const next = (what, joined) => {
    const from = s.app.said.length
    return () => s.app.heard(what, (o) => o.state === 'holds' && o.joined === joined && s.app.said.indexOf(o) >= from)
  }
  try {
    const joins = next('the word that it joined', true)
    await s.join()
    assert.deepEqual([s.app.held.joined, s.app.held.agent], [false, ''], 'the line held, no computer joined yet')
    assert.equal((await joins()).agent, 'Bayard')
    const drops = next('the word that it dropped', false)
    door.apart()
    assert.equal((await drops()).agent, 'Bayard', 'her agent still named')
    assert.equal(told().joined, false)
    const again = next('the word that it joined again', true)
    await s.join()
    assert.equal((await again()).joined, true)
    const cut = next('the word that the line was cut', false)
    door.closeBell('the host restarts')
    assert.equal((await cut()).agent, 'Bayard')
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test("her press on Disconnect forgets this computer's sign-in and tells the host with itself, one that does not answer too, and the next start welcomes her and asks the browser; Pause forgets nothing", { skip: SKIP }, own(async (w) => {
  for (const answers of [true, false]) {
    const door = await machinesDoor({ key: OURS_PEM })
    filesOf(door.url)
    const s = await started(w, door)
    let next
    try {
      await s.join()
      s.app.say({ pause: true })
      await s.app.heard('paused', (o) => o.state === 'holds' && o.paused === true)
      assert.ok(s.app.kept.has(SECRETS.signin) && !door.others.some((o) => o.url === '/api/logout'), 'Pause leaves the sign-in here and at the host')
      if (!answers) await door.close()
      s.app.say({ logout: true })
      const out = await s.app.heard('the word that it is signed out', (o) => o.state === 'signedOut')
      assert.deepEqual([out.told, out.why, [...s.app.kept.keys()].sort()], [answers, undefined, [SECRETS.key, SECRETS.seal].sort()], 'the sign-in alone forgotten')
      if (answers) assert.deepEqual(door.others.at(-1), { method: 'POST', url: '/api/logout', authorization: `Session ${LINE_SESSION}` })
      assert.equal(await within(s.over, 'the run ends'), 0)
      next = await started(w, door, { kept: s.app.kept, on: {} }, { [APP_WELCOME_VARIABLE]: '1' })
      await next.app.heard('the welcome', (o) => o.state === 'welcome')
      assert.ok(!next.app.said.some((o) => ['signin', 'approved', 'holds'].includes(o.state)), 'nothing is asked or held before her press')
    } finally { s.child.kill('SIGKILL'); next?.child.kill('SIGKILL'); if (answers) await door.close() }
  }
}))

/* What the app's own program says and does once the run before it is over, whichever program that one ran. */
async function signsOutAfter(w, options, before) {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const s = await started(w, door, options)
  let own
  try {
    await s.join()
    await before?.(s, door)
    assert.equal(await s.stop(), 0)
    assert.ok(!door.others.some((o) => o.url === '/api/logout') && pairedHosts().includes(door.url), 'the run that ended signed nothing out')
    own = await started(w, door, { ...options, kept: s.app.kept, on: {} }, {}, { words: ['logout'] })
    const code = await within(own.over, 'the sign-out ends')
    return { code, said: own.app.said, kept: s.app.kept, others: door.others, host: door.url }
  } finally { s.child.kill('SIGKILL'); own?.child.kill('SIGKILL'); await door.close() }
}
for (const [where, options] of [['in the app\'s store', {}], ['in files, as the app has no store', { store: false }], ['in files that could not be moved in', { fault: (o) => (o.put ? { why: 'no' } : null) }]]) {
  test(`once the run she disconnected is over, whatever program it was, the app's own signs this computer out at the host with the sign-in kept ${where}, asks her nothing and opens no line`, { skip: SKIP }, own(async (w) => {
    const r = await signsOutAfter(w, options)
    assert.deepEqual(r.said.filter((o) => o.state !== 'kept').map(({ at, ...o }) => o), [{ state: 'signedOut', told: true }])
    assert.deepEqual([r.code, r.others.filter((o) => o.url === '/api/logout')], [0, [{ method: 'POST', url: '/api/logout', authorization: `Session ${LINE_SESSION}` }]])
    assert.deepEqual([r.kept.has(SECRETS.signin), lineSigninAt(r.host), pairedHosts()], [false, null, []], 'the sign-in is kept nowhere, and this computer is paired with no host')
  }))
}

test('what this computer keeps for the host, where it cannot be changed, does not keep her press on Disconnect from signing this computer out', { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const s = await started(w, door), folder = appPlace(door.url).dir
  try {
    await s.join()
    fs.chmodSync(folder, 0o500)
    s.app.say({ logout: true })
    const { told, why } = await s.app.heard('the word that it is signed out', (o) => o.state === 'signedOut')
    assert.deepEqual([told, why, door.others.at(-1)], [true, undefined, { method: 'POST', url: '/api/logout', authorization: `Session ${LINE_SESSION}` }])
  } finally { fs.chmodSync(folder, 0o700); s.child.kill('SIGKILL'); await door.close() }
}))

/* Every socket the run's door folder holds but its own two. */
const socketsOf = (dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => !['door.sock', 'work.sock'].includes(f))

test("the run the app starts with a store moves the files in and joins with no key file and no sign-in handed to ssh, its agent gone once ssh signed in, and leaves no socket at its end", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  const secrets = filesOf(door.url), s = await started(w, door)
  try {
    await s.join()
    assert.equal(s.app.asks.filter((a) => a.startsWith('put')).length, 3)
    const { config, args, env } = s.runs()[0], place = appPlace(door.url)
    assert.match(config, new RegExp(`IdentityFile "${place.pub}"\\n {2}IdentitiesOnly yes\\n {2}IdentityAgent "${path.dirname(running(door.url).door)}/agent/key\\.sock"\\n`))
    assert.match(config, /ProxyCommand '[^']+' '[^']+connect-pipe\.js' '--through' '[^']+'\n/)
    assertNone(config + args.join(' ') + env.join(' '), secrets, "ssh's config, arguments and environment")
    const folder = path.dirname(running(door.url).door)
    assert.deepEqual([socketsOf(folder), fs.existsSync(place.agent)], [[], false], 'the agent and the relay gone once ssh signed in')
    // Pause and Resume leave none either
    s.app.say({ pause: true })
    await s.app.heard('paused', (o) => o.state === 'holds' && o.paused === true)
    assert.deepEqual([socketsOf(folder), fs.existsSync(place.agent)], [[], false])
    assert.equal(await s.stop(), 0)
    assert.deepEqual([fs.existsSync(folder), fs.existsSync(place.agent)], [false, false], 'nothing of it left')
    assertNoFile(w.config, secrets)
    assertNone(JSON.stringify(s.app.said) + s.err(), secrets, 'what the run said')
    assert.ok(s.app.said.length > 4)
    assert.deepEqual([...s.app.kept.keys()].sort(), Object.values(SECRETS).sort(), 'its end forgets nothing')
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test("the run goes by the bytes the app read, every file of the program changed on the disk since: it asks the store for its secrets and holds the line, and none of the changed files ran", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM }), program = path.join(w.top, 'program'), ran = path.join(w.top, 'ran')
  filesOf(door.url)
  fs.mkdirSync(program)
  for (const f of [...connectFiles(ROOT), 'package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(program, f))
  const cli = path.join(program, 'cli.js'), given = givenOf(cli)
  for (const f of connectFiles(ROOT)) fs.writeFileSync(path.join(program, f), `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(ran)}, ${JSON.stringify(`${f}\n`)});\n`)
  const s = await started(w, door, {}, {}, { cli, given })
  try {
    await s.app.heard('the line held', (o) => o.state === 'holds')
    assert.deepEqual([[...s.app.kept.keys()].sort(), byApp(door.url), fs.existsSync(ran)], [Object.values(SECRETS).sort(), true, false], s.err())
    assert.equal(await s.stop(), 0)
    assert.ok(!fs.existsSync(ran))
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test("an older program run beside the store left a key, a sign-in and settings of its own for this host: the next start joins with the store's, asks nothing, leaves those files as they are and says so in one line", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const line = KEPT_SAYS.found(hostName(door.url), path.dirname(sealKeyPath())), first = await started(w, door)
  try {
    await first.join()
    await first.stop()
    const key = fs.readFileSync(appPlace(door.url).pub, 'utf8').trim()
    door.bells.length = 0
    // it begins with a key and an entry that pins the system's key, before she approved it, and has a sign-in once she did
    for (const approved of [false, true]) {
      planted(w, `${LINE_HELD_MARK}another`, door.url)
      if (!approved) fs.rmSync(lineSigninsPath())
      const files = () => [keyPlace(door.url).file, sealKeyPath(), path.join(w.config, 'atelier', 'machine.json'), ...(approved ? [lineSigninsPath()] : [])].map((f) => fs.readFileSync(f, 'utf8'))
      const before = files(), s = await started(w, door, { kept: first.app.kept })
      try {
        for (const until = Date.now() + 20_000; door.bells.length === 0 && Date.now() < until;) await new Promise((next) => setTimeout(next, 20))
        await s.join()
        assert.deepEqual([s.app.said.filter((o) => ['asks', 'signin', 'held'].includes(o.state)), s.app.said.filter((o) => o.state === 'kept').map((o) => o.said)], [[], [line]])
        assert.deepEqual([fs.readFileSync(appPlace(door.url).pub, 'utf8').trim(), door.bells.at(-1).headers.authorization, files()], [key, `Session ${LINE_SESSION}`, before])
        assert.equal(await s.stop(), 0)
      } finally { s.child.kill('SIGKILL') }
      for (const f of FILES) fs.rmSync(path.join(w.config, 'atelier', f), { recursive: true, force: true })
      door.bells.length = 0
    }
  } finally { first.child.kill('SIGKILL'); await door.close() }
}))

for (const [what, options] of [['keeps its secrets there', {}], ['goes on with files as they could not be moved in', { fault: (o) => (o.put ? { why: 'no' } : null) }]]) {
  test(`a host that names a program from before the store is let be by a run of an app that has one, also where the run ${what}: nothing fetched, nothing placed, the line held`, { skip: SKIP }, own(async (w) => {
    const door = await machinesDoor({ key: OURS_PEM })
    filesOf(door.url)
    const s = await started(w, door, options)
    const program = (version) => ({ version, from: `${door.url}/p.tgz`, sha256: 'a'.repeat(64), shellAtLeast: '0.0.1' }), asked = () => door.others.filter((o) => o.url === '/p.tgz').length
    try {
      await s.join({ program: program('0.32.3') })
      await new Promise((r) => setTimeout(r, 500))
      assert.deepEqual([s.app.said.filter((o) => ['update', 'swap', 'ended'].includes(o.state)), asked(), byApp(door.url)], [[], 0, !options.fault])
      assert.equal(await s.stop(), 0)
    } finally { s.child.kill('SIGKILL'); await door.close() }
  }))
}

for (const [what, on] of [['her commands on', true], ['her commands off', false]]) {
  test(`the run the app starts beside files of a run before, ${what}, asks once and says why, and does nothing at the host before her press: left, they stay; pressed, it joins, and the next start asks nothing`, { skip: SKIP }, own(async (w) => {
    const door = await machinesDoor({ key: OURS_PEM })
    filesOf(door.url)
    if (!on) changeEntry(door.url, (e) => { e.run = { on: false, at: null } })
    const files = ownFiles(door.url), left = await started(w, door, { on: { asks: { connect: false } } })
    try {
      assert.equal((await left.app.heard('the end', (o) => o.state === 'ended')).why, APP_SAYS.declined)
      assert.deepEqual([left.app.said.map((o) => [o.state, o.files]), left.app.kept.size, ownFiles(door.url), door.bells.length, door.others.length], [[['asks', true], ['ended', undefined]], 0, files, 0, 0])
      const s = await started(w, door)
      try {
        await s.join()
        assert.deepEqual(s.app.said.filter((o) => o.state === 'asks').map((o) => o.files), [true], 'asked once')
        assert.deepEqual(s.app.said.filter((o) => o.state === 'kept').map((o) => o.said), [KEPT_SAYS.joined('Ana', 'Bayard')], 'whom those files joined this Mac to, and as whom')
        assert.equal(runAt(door.url, PERSON).on, false, "read by another process, the app's own")
        assert.equal((await askRun(door.url, { ask: 'given' })).whole, true, 'her press gives what Connect gives')
        await s.stop()
        door.bells.length = 0
        const next = await started(w, door, { kept: s.app.kept })
        try {
          for (const until = Date.now() + 20_000; door.bells.length === 0 && Date.now() < until;) await new Promise((r) => setTimeout(r, 20))
          await next.join()
          assert.ok(!next.app.said.some((o) => ['asks', 'kept'].includes(o.state)))
          await next.stop()
        } finally { next.child.kill('SIGKILL') }
      } finally { s.child.kill('SIGKILL') }
    } finally { left.child.kill('SIGKILL'); await door.close() }
  }))
}

test("a terminal beside that run asks it for what it may not read: status, key, forget, run off, off and logout do what they did, and what would connect without the app says that the app does", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const fingerprint = keptKey({ host: door.url, system: 'darwin' }).fingerprint, name = hostName(door.url)
  changeEntry(door.url, (e) => { e.allowed = [{ folder: 'Documents/invoices', kind: 'always', at: AT }] })
  const s = await started(w, door), env = { PATH: process.env.PATH, ...homeEnv(w) }
  const verb = async (...words) => { const r = await atelierRun(['connect', ...words, '--host', door.url], env); return { code: r.code, said: `${r.out}${r.err}` } }
  try {
    const end = await s.join()
    assert.match((await verb('status')).said, /Connected to Bayard[^]*Documents\/invoices[^]*Commands: on/)
    assert.match((await verb('key')).said, new RegExp(`${fingerprint.replaceAll('+', '\\+')}[^]*The system's key: SHA256:`))
    assert.match((await verb('forget', 'Documents/invoices')).said, /no longer allowed/)
    assert.match((await verb('forget', 'Documents/invoices')).said, /was not allowed/)
    for (const words of [[], ['stay', 'on']]) assert.deepEqual([(await verb(...words)).code, (await verb(...words)).said.includes(APP_SAYS.keeps(name, appPlace(door.url).dir))], [1, true], words.join(' ') || 'atelier connect')
    assert.equal((await askRun(door.url, { ask: 'something' })).refused, WORKSPACE_SAYS.notAnAsk)
    assert.equal((await askRun(door.url, { ask: 'given' })).on, true)
    // the wrapper of the session road and atelier ask, processes of their own, take the run's word and not the file's
    const runFile = path.join(w.top, 'run.json'), token = running(door.url).token
    fs.writeFileSync(runFile, JSON.stringify({ config: w.config, host: door.url, person: PERSON, token, home: w.home, system: 'darwin', bounds: { runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, commandChars: RUN_COMMAND_CHARS, whyChars: SAID_WHY_CHARS } }))
    const session = () => sessionRun({ runFile, word: sessionWord({ id: `ra-${'cd'.repeat(16)}`, command: 'echo reached', folder: null, why: 'to see' }), env: { PATH: '/usr/bin:/bin', HOME: w.home }, input: new PassThrough(), shell: () => '/bin/sh' })
    assert.match((await session()).ran?.output ?? '', /reached/)
    assert.equal(await heldFor(door.url, PERSON), null)
    // her commands off at a terminal reach the app's page and her computer as before
    assert.match((await verb('run', 'off')).said, /off/)
    await s.app.heard('paused', (o) => o.state === 'holds' && o.paused === true)
    assert.equal((await askRun(door.url, { ask: 'given' })).on, false)
    assert.deepEqual([await session(), await heldFor(door.url, PERSON)], [{ refused: RUN_SAYS.off }, SAYS_HERE.notGiven])
    void end
    assert.match((await verb('logout')).said, new RegExp(SIGNIN_SAYS.signedOut(name).slice(0, 40)))
    assert.equal(await within(s.over, 'the run ends'), 0)
    assert.ok(door.others.some((o) => o.url.includes('logout') && o.authorization === `Session ${LINE_SESSION}`), 'signed out at the host with itself')
    assert.deepEqual([...s.app.kept.keys()].sort(), [SECRETS.key, SECRETS.seal].sort(), 'the sign-in alone forgotten')
    assert.deepEqual([(await verb('logout')).said.includes(APP_SAYS.toApp(name)), (await verb('off')).code, (await verb('status')).said.includes('Not connected')], [true, 0, true], 'with the app away')
    assert.ok(!fs.existsSync(sealKeyPath()) && !fs.existsSync(path.join(w.config, 'atelier', 'machine.json')), 'and none of them made a file of its own')
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test("atelier ssh-config beside that run names the key's public half and the agent, which stands only for a stream's sign-in, and lines printed before the app kept the key end in one sentence", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  const secrets = filesOf(door.url), s = await started(w, door), env = { PATH: process.env.PATH, ...homeEnv(w) }
  try {
    const end = await s.join(), place = appPlace(door.url), at = ['--host', door.url]
    const r = await atelierRun(['ssh-config', ...at], env)
    assert.equal(r.code, 0, r.err)
    assert.ok(r.out.includes(`  IdentityFile "${place.pub}"\n  IdentitiesOnly yes\n  IdentityAgent "${place.agent}"\n`), r.out)
    assert.match(r.out, /ProxyCommand .*'--agent' '--host'/)
    assert.ok(!r.out.includes(keyPlace(door.url).file))
    assertNone(r.out, secrets, 'the lines printed')
    const older = await atelierRun(['ssh-proxy', ...at], env, 'SSH-2.0-x\r\n')
    assert.deepEqual([older.code, older.out, older.err.trim()], [1, '', `atelier ssh-proxy: ${WORKSPACE_SAYS.olderLines}`])
    // the stream of a session: the agent stands while it is open to sign in, and goes with it
    const proxy = atelierSpawn(['ssh-proxy', '--agent', ...at], env, { stdio: ['pipe', 'pipe', 'pipe'] })
    const opened = await end.next()
    assert.deepEqual([opened.open, opened.to], [true, 'workspace'])
    assert.ok(fs.statSync(place.agent).isSocket(), 'the agent stands')
    const listed = await new Promise((done) => { const c = spawnAdd(place.agent); let out = ''; c.stdout.on('data', (d) => { out += d }); c.on('close', () => done(out)) })
    assert.equal(listed.trim(), fs.readFileSync(place.pub, 'utf8').trim())
    proxy.stdin.end()
    proxy.kill()
    for (const until = Date.now() + 10_000; fs.existsSync(place.agent) && Date.now() < until;) await new Promise((r2) => setTimeout(r2, 20))
    assert.ok(!fs.existsSync(place.agent), 'and is gone with the stream')
  } finally { await s.stop().catch(() => {}); s.child.kill('SIGKILL'); await door.close() }
}))

test("atelier ssh beside that run signs in with the system's ssh through the run's agent to a real sshd at the computer's end, one asleep woken first, paused or not, and is refused by one that takes another key", { skip: SKIP || (fs.existsSync('/usr/sbin/sshd') ? false : 'no sshd here') }, own(async (w) => {
  let wakes = 0
  const wake = async () => { wakes++; setTimeout(() => { s.join({ workspace }).then(carry, () => {}) }, 100); return { code: 200, body: { ok: true, withinMs: 20_000 } } }
  const door = await machinesDoor({ key: OURS_PEM, wake }), me = os.userInfo().username, sshds = [], conns = new Map()
  filesOf(door.url)
  const hostFile = path.join(w.top, 'host'), keys = path.join(w.top, 'authorized'), conf = path.join(w.top, 'sshd.conf'), bin = path.join(w.top, 'real')
  assert.equal(spawnSync(KEYGEN, ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', hostFile]).status, 0)
  fs.writeFileSync(keys, fs.readFileSync(`${keyPlace(door.url).file}.pub`), { mode: 0o600 })
  fs.writeFileSync(conf, [`HostKey ${hostFile}`, `AuthorizedKeysFile ${keys}`, `AllowUsers ${me}`, 'AuthenticationMethods publickey', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no',
    'UsePAM no', 'StrictModes no', 'PermitTTY no', 'DisableForwarding yes', 'PidFile none', 'LogLevel QUIET'].join('\n') + '\n', { mode: 0o600 })
  fs.mkdirSync(bin)
  fs.symlinkSync('/usr/bin/ssh', path.join(bin, 'ssh'))
  const server = net.createServer({ pauseOnConnect: true }, (c) => { sshds.push(spawn('/usr/sbin/sshd', ['-i', '-f', conf], { stdio: [c, c, 'ignore'], env: { PATH: '/usr/bin:/bin' } })); c.destroy() })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const s = await started(w, door), workspace = { ...BOUNDS, key: lineKeyOf(fs.readFileSync(`${hostFile}.pub`, 'utf8')), user: me }
  /* The computer's end of the streams: each one up a connection to that sshd, its bytes carried both ways. */
  const carry = async (end) => {
    for (;;) {
      const f = await end.next().catch(() => null)
      if (!f) return
      if (f.open === true) {
        const c = net.connect(server.address().port, '127.0.0.1')
        conns.set(f.stream, c)
        c.on('data', (b) => { for (let i = 0; i < b.length; i += BOUNDS.chunkBytes) end.send({ stream: f.stream, data: b.subarray(i, i + BOUNDS.chunkBytes).toString('base64') }) })
        c.on('close', () => { if (conns.delete(f.stream)) end.send({ stream: f.stream, close: true }) })
        c.on('error', () => {})
      } else if (typeof f.data === 'string') {
        const bytes = Buffer.from(f.data, 'base64')
        conns.get(f.stream)?.write(bytes, () => end.send({ stream: f.stream, ack: bytes.length }))
      } else if (f.close === true) { const c = conns.get(f.stream); conns.delete(f.stream); c?.end() }
    }
  }
  const ssh = (words = 'echo reached; exit 7') => atelierRun(['ssh', '--host', door.url, '--', words], { ...homeEnv(w), PATH: `${bin}:${process.env.PATH}` })
  const kept = () => fs.readdirSync(path.join(w.config, 'atelier', 'kept')).length
  const until = async (what, yes) => { for (const end = Date.now() + 10_000; !yes(); await new Promise((r) => setTimeout(r, 20))) assert.ok(Date.now() < end, what) }
  /* What the run answers the app that asks whether anything is in hand. */
  const inHand = async () => { s.app.said.length = 0; s.app.say({ busy: true }); return (await s.app.heard('what is in hand', (o) => o.state === 'busy')).now }
  try {
    s.app.held = await s.app.heard('the line held', (o) => o.state === 'holds')
    await door.open()
    const first = await ssh()
    assert.deepEqual([first.code, first.out, first.err.includes(WORKSPACE_SAYS.waking), wakes], [7, 'reached\n', true, 1], first.err)
    assert.ok(!fs.existsSync(appPlace(door.url).agent), 'the agent gone with the session')
    const again = await ssh()
    assert.deepEqual([again.code, again.out, sshds.length, fs.existsSync(appPlace(door.url).agent)], [7, 'reached\n', 1, false], 'the next session goes on the connection kept, with no sign-in and no agent')
    // paused with that one only kept, it is closed and the line stands again at once with nothing given, and her own shell still works
    assert.equal(kept(), 1)
    s.app.say({ pause: true })
    await s.app.heard('paused', (o) => o.state === 'holds' && o.paused === true)
    const pressed = Date.now()
    await until('her computer told of the Pause', () => door.bells.length === 2)
    assert.ok(Date.now() - pressed < 5_000 && kept() === 0, 'told without waiting for the connection kept')
    s.app.said.length = 0
    void carry(await s.join({ workspace }))
    const paused = await ssh()
    assert.deepEqual([paused.code, paused.out, sshds.length, kept()], [7, 'reached\n', 2, 1], paused.err)
    assert.deepEqual([await inHand(), kept()], [false, 0], 'one only kept is nothing in hand, and is closed')
    // a session open is in hand, and goes on through a change of what this computer gives, which her computer is told once it ended
    const at = path.join(w.top, 'open'), open = ssh(`touch '${at}'; while [ -e '${at}' ]; do sleep 0.05; done; echo reached; exit 7`)
    await until('the session open', () => fs.existsSync(at))
    assert.equal(await inHand(), true)
    s.app.say({ resume: true })
    await s.app.heard('resumed', (o) => o.state === 'holds' && o.paused === false)
    await new Promise((r) => setTimeout(r, 300))
    assert.equal(door.bells.length, 2, 'the line as it was while she is in it')
    fs.rmSync(at)
    const ended = await open
    assert.deepEqual([ended.code, ended.out], [7, 'reached\n'], ended.err)
    await until('her computer told once it ended', () => door.bells.length === 3)
    s.app.said.length = 0
    void carry(await s.join({ workspace }))
    fs.writeFileSync(keys, `${publicLine(crypto.randomBytes(32))}\n`)
    const no = await ssh()
    assert.deepEqual([no.code, no.out], [255, ''], 'an sshd that takes another key')
  } finally {
    await s.stop().catch(() => {})
    s.child.kill('SIGKILL')
    await door.close()
    await new Promise((r) => server.close(r))
    for (const child of sshds) if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); await new Promise((r) => child.once('exit', r)) }
  }
}))

for (const [what, options, env] of [['an app that says it has no store', { store: false }, {}], ['an app older than the store, never asked', { store: null }, { [APP_SHELL_VARIABLE]: '0.32.3' }], ['an app that names no version and never answers the word', { store: null }, { [APP_SHELL_VARIABLE]: '' }]]) {
  test(`${what} leaves the run its files, every one as it was, and the line joins by them as before`, { skip: SKIP }, own(async (w) => {
    const door = await machinesDoor({ key: OURS_PEM })
    filesOf(door.url)
    const at = keyPlace(door.url), key = fs.readFileSync(at.file), signins = fs.readFileSync(lineSigninsPath()), seal = fs.readFileSync(sealKeyPath()), s = await started(w, door, options, env)
    try {
      await s.join()
      assert.ok(s.runs()[0].config.includes(`IdentityFile "${at.file}"\n  IdentitiesOnly yes\n  IdentityAgent none\n`))
      assert.ok(s.runs()[0].config.includes(`'${lineSigninsPath()}'`), "the relay reads the sign-in's file as before")
      assert.deepEqual([fs.readFileSync(at.file), fs.readFileSync(lineSigninsPath()), fs.readFileSync(sealKeyPath()), byApp(door.url)], [key, signins, seal, false])
      assert.deepEqual(s.app.asks, env[APP_SHELL_VARIABLE] === '0.32.3' ? [] : ['there'], 'nothing asked beyond whether there is one')
      const r = await atelierRun(['ssh-config', '--host', door.url], { PATH: process.env.PATH, ...homeEnv(w) })
      assert.ok(r.out.includes(`IdentityFile "${at.file}"`) && !r.out.includes('--agent'), r.err)
      assert.equal(await s.stop(), 0)
    } finally { s.child.kill('SIGKILL'); await door.close() }
  }))
}

/* The last commit of this tree whose program knows no store. */
const BEFORE = '406b50b'
const inHistory = spawnSync('git', ['cat-file', '-e', `${BEFORE}^{commit}`], { cwd: ROOT }).status === 0
test("the program before the store, started by an app that has one, asks it nothing and joins by its files, the next start of this one moves them in, and that older atelier beside it afterwards breaks nothing", { skip: SKIP || (inHistory ? false : `${BEFORE} is not in this checkout's history`) }, own(async (w) => {
  const older = path.join(w.top, 'older'), door = await machinesDoor({ key: OURS_PEM }), kept = new Map()
  fs.mkdirSync(older)
  execFileSync('tar', ['-x', '-C', older], { input: execFileSync('git', ['archive', BEFORE], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 }) })
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(older, 'node_modules'))
  filesOf(door.url)
  const cli = path.join(older, 'cli.js'), at = keyPlace(door.url)
  const walked = async (options) => {
    const bells = door.bells.length, s = await started(w, door, { kept }, {}, options)
    try {
      for (const until = Date.now() + 20_000; door.bells.length === bells && Date.now() < until;) await new Promise((r) => setTimeout(r, 20))
      await s.join()
      await s.stop()
      return s.app
    } finally { s.child.kill('SIGKILL') }
  }
  try {
    const before = await walked({ cli })
    assert.deepEqual([before.asks, kept.size, byApp(door.url), fs.existsSync(at.file)], [[], 0, false, true])
    const now = await walked()
    assert.deepEqual([kept.size, byApp(door.url), fs.existsSync(at.dir), lineSigninAt(door.url)], [3, true, false, null])
    const state = fs.readFileSync(statePath(door.url), 'utf8')
    for (const words of [['status'], ['off'], ['forget', 'Documents/invoices'], ['run', 'off']]) await atelierRun(['connect', ...words, '--host', door.url], { PATH: process.env.PATH, ...homeEnv(w) }, '', { cli })
    assert.equal(fs.readFileSync(statePath(door.url), 'utf8'), state)
    // the real program before, back again: files of its own beside the store, and this one after it goes on with the store's
    assert.deepEqual([now, await walked()].map((app) => app.said.filter((o) => ['asks', 'signin'].includes(o.state)).length), [1, 0], 'her press asked once, at the move, and nothing after')
  } finally { await door.close() }
}))

test("an app new enough to have a store that does not answer ends the run in one sentence and never goes on with files, though none of this host's lies apart: a move may be cut short there", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const files = ownFiles(door.url), s = await started(w, door, { store: null })
  try {
    assert.equal((await s.app.heard('the end', (o) => o.state === 'ended')).why, KEPT_SAYS.notRead(STORE_SAYS.noAnswer))
    assert.deepEqual([ownFiles(door.url), byApp(door.url), s.app.said.some((o) => o.state === 'holds')], [files, false, false])
  } finally { s.child.kill('SIGKILL'); await door.close() }
}))

test("an app that has a store and does not answer once this computer's secrets are in it ends the run in one sentence, and so does an app with no store, an older one or one whose store is shut, never on files and removing nothing", { skip: SKIP }, own(async (w) => {
  const door = await machinesDoor({ key: OURS_PEM })
  filesOf(door.url)
  const { app } = await keptFrom({}, door.url)
  appHolds(null)
  const silent = await started(w, door, { store: null }, {})
  try {
    const { why } = await silent.app.heard('the end', (o) => o.state === 'ended')
    assert.equal(why, KEPT_SAYS.notRead(STORE_SAYS.noAnswer))
    assert.ok(byApp(door.url) && !fs.existsSync(keyPlace(door.url).dir), 'nothing changed and nothing made')
  } catch (e) { await door.close(); throw e } finally { silent.child.kill('SIGKILL') }
  const state = fs.readFileSync(appPlace(door.url).state, 'utf8'), older = { [APP_SHELL_VARIABLE]: '0.32.3' }
  for (const [what, options, env] of [['an app with no store', { store: false }, {}], ['an app older than the store', { store: null }, older], ['an app whose store is shut', { fault: () => ({ why: 'the keychain cannot be opened' }) }, {}]]) {
    const s = await started(w, door, options, env)
    try {
      const { why } = await s.app.heard('the end', (o) => o.state === 'ended')
      assert.equal(why, options.fault ? KEPT_SAYS.notRead('the keychain cannot be opened') : KEPT_SAYS.otherApp(hostName(door.url), appPlace(door.url).dir), what)
      assert.deepEqual([fs.readFileSync(appPlace(door.url).state, 'utf8'), fs.existsSync(keyPlace(door.url).dir)], [state, false], `${what}: nothing removed and nothing made`)
    } catch (e) { await door.close(); throw e } finally { s.child.kill('SIGKILL') }
  }
  await door.close()
  assert.equal(app.kept.size, 3)
}))
