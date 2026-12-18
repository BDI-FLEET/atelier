// machine.js is the CLI's copy of the core's contract for a connected machine (contract/machine.ts and the stamp of
// contract/stamp.ts): every value below is the contract's own, taken from its test or made by its own code, so a copy
// that drifts from the contract is red here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  folderPath, folderDigest, neverAllowed, neverCopied, folderRefused, notAFolder, NEVER_ALLOWED, NEVER_SAID, NEVER_COPIED_KINDS,
  MACHINE_SYSTEMS, MACHINE_ID, FOLDER_ASK_ID, ALLOW_KINDS, MACHINE_DIDS, newMachineId, stampBytes, marksOf, signedByKernel,
  MACHINE_CANS, CHAT_SESSION_ID, SECRET_SHAPES, SECRET_FLAGS, SECRET_HIDDEN, hideSecrets, checkChats, WORD_SAYS, CHATS_SAYS, DID_WITHOUT_FOLDER,
} from '../machine.js'
import * as M from '../machine.js'
import { PIECE } from '../limits.js'
import { orderOf, messageStampOf, ticketStampOf } from './connect-host.js'
import { SECRET_SAMPLES, NAMED_ANTHROPIC_SAMPLE } from './secret-samples.js'

const FIXTURE = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'connect-order.json'), 'utf8'))

test('a folder\'s path has the contract\'s one form, and its digest is the contract\'s for the five values the core\'s test pins', () => {
  for (const [given, form] of [['Documents/invoices', 'Documents/invoices'], ['Documents/invoices/', 'Documents/invoices'], ['./Documents//invoices', 'Documents/invoices'],
    ['Documents/./invoices', 'Documents/invoices'], ['~/Documents/invoices', 'Documents/invoices'], ['Documents\\invoices', 'Documents/invoices'], ['Documents/Invoices', 'Documents/Invoices'],
    ['~', '~'], ['~/', '~'], ['/', '/'], ['/Volumes/Photos/', '/Volumes/Photos'], ['C:', 'C:/'], ['C:\\Projects\\2025', 'C:/Projects/2025'], ['Documents/~', 'Documents/~'],
    ['Cafe\u0301', 'Café'], ['Documents/.git', 'Documents/.git']]) {
    assert.equal(folderPath(given), form, given)
    assert.equal(folderPath(form), form, `${form} is its own form`)
  }
  for (const none of ['', '  ', 'Documents/../.ssh', '..', '//server/share', '\\\\server\\share', 'Documents/in\u202evoices', 'Docu\u200bments', 'Docu\u00adments', 'a\u2028b', 'a\nb', './~/Documents', './C:/x', 7])
    assert.equal(folderPath(none), null, JSON.stringify(none))
  const pinned = {
    'Documents/invoices': '1a80f93db00be3b4b275b6d41fe4827f5f9580c38c9fc6760f92b980e67e56ca',
    'Documents/Invoices': 'ee504d4a400113b801406674edfc935f725d434ee171bc55f516bbd99d191f8c',
    '~': 'abb2e1b33ce860f67b7261f4cab7213e1ccc885a5cd25f01780aba8d2acf9bd3',
    'C:/Photos': '2b803fb3816326594b0cf5a43f92054718fd4c58fa9f59dd32777d1a250295c2',
    '/Volumes/Photos': 'bccdc4fdd68d9593965a688b61725e6223538166b6bf0ba6b4114ccdf8685a98',
  }
  for (const [folder, digest] of Object.entries(pinned)) assert.equal(folderDigest(folder), digest, folder)
  for (const same of ['Documents/invoices/', '~/Documents/invoices', './Documents//invoices', 'Documents/./invoices', 'Documents\\invoices'])
    assert.equal(folderDigest(same), pinned['Documents/invoices'], same)
  assert.equal(folderDigest('Documents/../invoices'), null)
})

test('the places no press allows, the kinds never copied and the sentences of a refusal are the contract\'s, on darwin and on win32, with and without the home folder', () => {
  assert.deepEqual(NEVER_ALLOWED, { darwin: { wide: ['/', '/Users', '/Volumes/*', '~'], apps: ['~/Library'] }, win32: { wide: ['*:/', '*:/Users', '~'], apps: ['~/AppData'] } })
  assert.deepEqual([...MACHINE_SYSTEMS], ['darwin', 'win32'])
  const refused = {
    darwin: [['/', 'wide'], ['/Users', 'wide'], ['/Volumes', 'wide'], ['/Volumes/Backup', 'wide'], ['~', 'wide'], ['~/', 'wide'],
      ['Library', 'apps'], ['library', 'apps'], ['Library/Keychains', 'apps'], ['Library/Application Support/Google/Chrome/Default', 'apps'], ['Library/Safari', 'apps'],
      ['Library/Cookies', 'apps'], ['Library/Mail', 'apps'], ['Library/Messages', 'apps'], ['Library/Group Containers', 'apps'], ['Library/Containers', 'apps'],
      ['Library/Application Support/1Password', 'apps'], ['.ssh', 'hidden'], ['.gnupg', 'hidden'], ['.aws', 'hidden'], ['.config', 'hidden'], ['.config/atelier', 'hidden'], ['Documents/.git', 'hidden']],
    win32: [['C:/', 'wide'], ['D:', 'wide'], ['c:/users', 'wide'], ['~', 'wide'], ['AppData', 'apps'], ['AppData/Roaming/Mozilla/Firefox', 'apps'], ['AppData/Local/Microsoft/Credentials', 'apps'],
      ['AppData/Local/Google/Chrome/User Data', 'apps'], ['.ssh', 'hidden']],
  }
  for (const [system, rows] of Object.entries(refused)) for (const [folder, why] of rows) assert.equal(neverAllowed(folder, system), why, `${system}: ${folder}`)
  for (const folder of ['Documents', 'Documents/invoices', 'Desktop', 'Downloads/2025', 'Pictures', '/Volumes/Backup/Photos', 'Documents/Library']) assert.equal(neverAllowed(folder, 'darwin'), null, folder)
  for (const folder of ['Documents', 'C:/Projects', 'D:/Photos/2025']) assert.equal(neverAllowed(folder, 'win32'), null, folder)
  const users = ['', 'Users'].join('/'), home = `${users}/ana`, disk = `C:${users}/ana`
  assert.equal(neverAllowed(home, 'darwin', home), 'wide')
  assert.equal(neverAllowed(`${home}/Library/Mail`, 'darwin', home), 'apps')
  assert.equal(neverAllowed(`${home}/library`.toUpperCase(), 'darwin', home), 'apps')
  assert.equal(neverAllowed(`${home}/Documents/invoices`, 'darwin', home), null)
  assert.equal(neverAllowed(`${home}/Library/Mail`, 'darwin'), null)
  assert.equal(neverAllowed(`${disk}/AppData/Roaming`, 'win32', disk), 'apps')
  assert.equal(neverAllowed('/srv', 'darwin', '/srv/ana'), 'wide')
  assert.equal(folderRefused('Library/Mail', 'darwin'), NEVER_SAID.apps('Library/Mail'))
  assert.equal(folderRefused('~/.ssh/', 'darwin'), NEVER_SAID.hidden('.ssh'))
  assert.equal(folderRefused('/', 'darwin'), NEVER_SAID.wide('/'))
  assert.equal(folderRefused('Documents/../.ssh', 'darwin'), notAFolder('Documents/../.ssh'))
  assert.equal(folderRefused('Documents/invoices/', 'darwin'), null)
  assert.equal(NEVER_SAID.apps('Library'), 'Library is never allowed: apps keep sign-ins, browsers, mail, messages and passwords there')
  assert.equal(NEVER_SAID.wide('/'), '/ is never allowed: it is too wide; ask for the one folder inside it that you need')
  assert.equal(NEVER_SAID.hidden('.ssh'), '.ssh is never allowed: a name beginning with a dot is hidden, where keys and sign-ins are kept')
  assert.equal(notAFolder('Documents/../.ssh'), '"Documents/../.ssh" is not a folder\'s path: name it from the home folder, like Documents/invoices')
  assert.equal(notAFolder(`a \n ${'x'.repeat(200)}`), `"a ${'x'.repeat(155)}…" is not a folder's path: name it from the home folder, like Documents/invoices`)
  for (const name of ['Passwords.kdbx', 'export.1PUX', 'archive.pst', 'Outlook.ost']) assert.equal(neverCopied(name), true, name)
  for (const name of ['invoice.pdf', 'kdbx-notes.txt', 'post.ost.txt']) assert.equal(neverCopied(name), false, name)
  assert.deepEqual([...NEVER_COPIED_KINDS].sort(), ['.1pux', '.kdbx', '.ost', '.pst'])
})

test('the stamp\'s signed bytes, the digest of an order\'s marks, the shapes of the ids and the words of a connection are the contract\'s', () => {
  const fields = { who: 'pe-11111111', from: 'pe-11111111', in: 'sb-22222222', as: 'pa-33333333', word: 'pe-11111111', target: 'cp-44444444', at: '2026-12-12T10:00:00.000Z',
    expires: '2026-12-12T10:01:00.000Z', kind: 'op', id: 'op-55555555', parent: null, body: 'a'.repeat(64), marks: 'b'.repeat(64) }
  assert.equal(crypto.createHash('sha256').update(stampBytes(fields)).digest('hex'), 'c16e54d805936783c9d1a535d20b757860e385a82986f16291aa02a59317d5c6')
  assert.equal(crypto.createHash('sha256').update(marksOf({ at: '2026-12-12T10:00:00.000Z' })).digest('hex'), '129f6ac2f6abaae82fd3a291890ea53471aa49051c49c092804497e269579502')
  for (const id of [`mc-${'ab'.repeat(16)}`, 'mc-abababab']) assert.match(id, MACHINE_ID)
  for (const id of ['mc-ABABABAB', `mc-${'ab'.repeat(12)}`, 'fa-abababab', 'a laptop']) assert.doesNotMatch(id, MACHINE_ID)
  for (const id of [`fa-${'cd'.repeat(16)}`, 'fa-cdcdcdcd']) assert.match(id, FOLDER_ASK_ID)
  assert.doesNotMatch('op-12345678', FOLDER_ASK_ID)
  const made = newMachineId()
  assert.match(made, /^mc-[0-9a-f]{32}$/, 'made with 32 hex, the long form of the shape')
  assert.notEqual(newMachineId(), made, 'made at random')
  assert.deepEqual([...ALLOW_KINDS], ['once', 'always'])
  assert.deepEqual([...MACHINE_DIDS], ['asked', 'allowed', 'declined', 'removed', 'looked', 'copied', 'refused', 'chats-listed', 'chat-asked',
    'run-asked', 'ran', 'run-declined', 'run-unanswered', 'run-refused', 'run-stopped', ...M.DOOR_OUTCOMES.map((o) => `door-${o}`),
    'task-unsent', 'task-gone', 'task-answered', 'task-unanswered', 'task-failed', 'task-stopped', 'task-timed-out'])
  assert.deepEqual([...MACHINE_CANS], ['chats', 'run', 'run-here', 'door', 'task', 'one-ask', 'own-word', 'run-unwalled', 'run-whole'])
  for (const id of ['0b6c1f9e-3a2d-4e5f-8a7b-9c0d1e2f3a4b']) assert.match(id, CHAT_SESSION_ID)
  for (const id of ['0B6C1F9E-3A2D-4E5F-8A7B-9C0D1E2F3A4B', '0b6c1f9e3a2d4e5f8a7b9c0d1e2f3a4b', '--fork-session', '../0b6c1f9e-3a2d-4e5f-8a7b-9c0d1e2f3a4b', '0b6c1f9e-3a2d-4e5f-8a7b-9c0d1e2f3a4b.jsonl'])
    assert.doesNotMatch(id, CHAT_SESSION_ID, id)
  assert.equal(PIECE, 262144, 'a piece of a copy is at most the contract\'s BRIDGE_PIECE')
})

test('an order the core\'s own code signed checks with the copy, and the same order with one byte changed does not', () => {
  const key = crypto.createPublicKey(FIXTURE.publicKey), { order } = FIXTURE
  assert.equal(signedByKernel(order.stamp, key), true)
  assert.equal(signedByKernel({ ...order.stamp, expires: '2026-12-12T10:01:00.001Z' }, key), false)
  assert.equal(order.stamp.marks, crypto.createHash('sha256').update(marksOf({ at: order.at })).digest('hex'))
})

test('each shape of a secret hides one example of its own and counts it, and plain words, a path and a short word like token pass unchanged', () => {
  const examples = SECRET_SAMPLES
  assert.equal(SECRET_FLAGS, 'g')
  assert.equal(SECRET_SHAPES.length, examples.length, 'one example for each shape')
  SECRET_SHAPES.forEach((source, i) => assert.equal(examples[i].replace(new RegExp(source, SECRET_FLAGS), ''), '', `shape ${i} matches all of its example`))
  for (const ex of examples) {
    const { text, hidden } = hideSecrets(`we decided this: ${ex} and moved on`)
    assert.equal(hidden, 1, ex)
    assert.equal(text, `we decided this: ${SECRET_HIDDEN} and moved on`, ex)
  }
  const plain = 'We kept the token budget low, renamed Documents/invoices and the key decision was to ship on Friday.'
  assert.deepEqual(hideSecrets(plain), { text: plain, hidden: 0 })
  assert.deepEqual(hideSecrets(`${examples[1]} ${examples[6]}`), { text: `${SECRET_HIDDEN} ${SECRET_HIDDEN}`, hidden: 2 })
  assert.deepEqual(hideSecrets(`set ${NAMED_ANTHROPIC_SAMPLE} then run`), { text: `set ${SECRET_HIDDEN} then run`, hidden: 1 },
    'a named key whose value has a shape of its own is hidden once, whole')
})

test('the sentences a machine says about her chats are the contract\'s, by name, and the list of her chats is the one thing done that names no folder', () => {
  assert.deepEqual(Object.keys(CHATS_SAYS), ['off', 'older', 'notListed', 'noClaude', 'oldClaude', 'notSignedIn', 'busy', 'ranOut', 'noCopy', 'tooLong', 'tooMany', 'tooLarge'])
  assert.equal(CHATS_SAYS.oldClaude('2.1.259'), 'Claude Code on that computer is older than 2.1.259: she updates it there, then you ask again')
  assert.equal(CHATS_SAYS.noCopy, 'a copy of that chat could not be made, so nothing was asked: ask again later')
  assert.equal(DID_WITHOUT_FOLDER, 'chats-listed')
})

test('her switch for Claude chats is obeyed only when the kernel signed it for her, for this machine, unexpired and never obeyed before', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519')
  const person = FIXTURE.person, machine = FIXTURE.machine, at = '2026-12-12T10:00:00.000Z', now = Date.parse(at) + 30_000
  const ctx = (o = {}) => ({ key: publicKey, person, machine, now, marginMs: 120_000, seen: () => false, ...o })
  const on = (o = {}) => orderOf({ args: { verb: 'machine-chats', machine, on: true }, person, privateKey, at, ...o })
  const good = on()
  const passed = checkChats(good, ctx())
  assert.equal(passed.why, undefined)
  assert.equal(passed.until, Date.parse(good.stamp.expires) + 120_000)
  const other = crypto.generateKeyPairSync('ed25519')
  assert.equal(checkChats(on({ privateKey: other.privateKey }), ctx()).why, WORD_SAYS.unsigned, 'signed by another key')
  assert.equal(checkChats({ ...good, body: good.body.replace('true', 'false') }, ctx()).why, WORD_SAYS.otherBody, 'the body changed after signing')
  assert.equal(checkChats(on({ args: { verb: 'machine-chats', machine, on: false } }), ctx()).why, WORD_SAYS.notChats, 'an off is never checked as an on')
  assert.equal(checkChats(on({ args: { verb: 'machine-allow', machine, on: true } }), ctx()).why, WORD_SAYS.notChats, 'another verb')
  assert.equal(checkChats(on({ args: { verb: 'machine-chats', machine, on: 'yes' } }), ctx()).why, WORD_SAYS.notChats)
  assert.equal(checkChats(on({ stamp: { word: 'person:0000000000000000' } }), ctx()).why, WORD_SAYS.otherPerson, 'on another person\'s word')
  assert.equal(checkChats(good, ctx({ person: 'person:0000000000000000' })).why, WORD_SAYS.otherPerson, 'signed in as someone else')
  assert.equal(checkChats(good, ctx({ machine: `mc-${'0'.repeat(32)}` })).why, WORD_SAYS.otherMachine)
  assert.equal(checkChats(good, ctx({ now: passed.until })).why, WORD_SAYS.expired)
  assert.equal(checkChats(good, ctx({ seen: (id) => id === good.id })).why, WORD_SAYS.seen)
  assert.equal(checkChats(FIXTURE.order, ctx({ key: crypto.createPublicKey(FIXTURE.publicKey) })).why, WORD_SAYS.notChats, 'her allowance of a folder never switches chats on')
})

test('the door\'s words to her agent and to her, the shape of a running session\'s key and of a question\'s id, and the checks of a question are the contract\'s', () => {
  assert.deepEqual(Object.keys(M.DOOR_SAYS ?? {}), ['off', 'notListed', 'unmarked', 'unmarkedOnly', 'noName', 'waitsThere', 'sharedName', 'busy', 'noQuestion', 'tooLong', 'unseen', 'tooMany', 'noWarrant', 'notHeld', 'otherPress', 'notWaiting'])
  assert.equal(M.DOOR_SAYS.tooLong(2000), 'a question to a session is at most 2000 characters: ask a shorter one')
  assert.deepEqual(Object.keys(M.DOOR_HERS), ['setup', 'setupMeans', 'setupAnswers', 'mark', 'press', 'state', 'mode', 'last', 'hold', 'pressButtons', 'release', 'releaseButtons', 'notSent', 'failed',
    'level', 'levelMeans', 'levels', 'reach', 'anyMeans', 'reaches', 'stayedBusy'])
  assert.deepEqual([[...M.DOOR_HERS.setupAnswers], [...M.DOOR_HERS.pressButtons]], [['No', 'Yes'], ['Don\'t send', 'Send']])
  assert.deepEqual([Object.keys(M.DOOR_HERS.levels), Object.keys(M.DOOR_HERS.reaches)], [[...M.DOOR_LEVELS], [...M.DOOR_REACHES]], 'each level and reach worded, lowest first')
  assert.equal(M.DOOR_HERS.notSent('Bayard', 'halden'), 'Bayard\'s question to halden was not sent')
  assert.match('rs-0a1b2c3d', M.RUNNING_KEY)
  for (const key of ['rs-0A1B2C3D', 'rs-0a1b2c3', 'rs-0a1b2c3d4', 'fa-0a1b2c3d']) assert.doesNotMatch(key, M.RUNNING_KEY, key)
  assert.match(`dq-${'ab'.repeat(16)}`, M.DOOR_ASK_ID)
  assert.deepEqual([[...M.RUNNING_STATES], [...M.DOOR_OUTCOMES]], [['idle', 'busy'], ['unsent', 'busy', 'gone', 'held', 'answered', 'sent', 'unanswered', 'failed']])
  assert.equal(M.questionRefused('What did we decide?\nAnd why?', 2000), null, 'a line break is allowed')
  assert.equal(M.questionRefused('  ', 2000), M.DOOR_SAYS.noQuestion)
  assert.equal(M.questionRefused('a'.repeat(2001), 2000), M.DOOR_SAYS.tooLong(2000))
  assert.equal(M.questionRefused('send it\u202e there', 2000), M.DOOR_SAYS.unseen)
  assert.equal(M.questionRefused('a\tb', 2000), M.DOOR_SAYS.unseen, 'a tab is a character a screen hides')
})

test('a running session is bound to its session id, pid and start, named by its binding, marked by her alone, and a press names the question, the binding and the whole text, as the contract computes them', () => {
  const id = '6f1d2c3b-0a1b-4c2d-9e8f-0123456789ab', at = 1765962000000
  const binding = M.sessionBinding(id, 4242, at)
  assert.equal(binding, 'fa66a7e92a9171ef6a1e7644b9db88000ebc0e3690c5e44fde7e9828c9add1f4')
  assert.equal(M.runningKey(binding), 'rs-fa66a7e9')
  assert.notEqual(M.sessionBinding(id, 4243, at), binding, 'a session started again under its name is another')
  assert.deepEqual([M.sessionBinding(id, '4242', at), M.sessionBinding(id, 4242, String(at))], [null, null], 'a pid and a start are whole numbers')
  assert.deepEqual([`${M.DOOR_MARK}halden`, 'halden', M.DOOR_MARK].map(M.doorMarked), [true, false, false])
  const text = M.DOOR_FRAME('Bayard', 'What did we decide?')
  assert.equal(text.split('\n')[0], '[atelier · a question from Bayard]')
  assert.equal(M.doorDigest(`dq-${'cd'.repeat(16)}`, binding, text), '8118013a6d82969ec68263fe9abbef6a6737069221f48379a9c5cfa325ae09c0')
})

test('her standing word sends without asking only on the kernel\'s stamp of a recent message she wrote in her own chat to her computer, and on nothing else', () => {
  const kernel = crypto.generateKeyPairSync('ed25519'), person = 'person:7f3a2c9d1e0b4a5f', chat = 'chat:5c2b8d', computer = 'computer:1a2b3c4d5e6f7a8b', at = '2026-12-18T10:00:00.000Z'
  const ctx = (o = {}) => ({ key: kernel.publicKey, person, chat, computer, now: Date.parse(at) + 30_000, withinMs: 1_800_000, marginMs: 120_000, seen: () => false, ...o })
  const hers = (o = {}) => messageStampOf({ privateKey: kernel.privateKey, person, chat, computer, at, ...o })
  const ask = (warrant, o = {}) => ({ id: `dq-${'cd'.repeat(16)}`, to: 'rs-0a1b2c3d', words: 'What did we decide?', warrant, ...o })
  const ticketed = (warrant) => ({ ...ask(warrant), ticket: ticketStampOf({ privateKey: kernel.privateKey, person, chat, computer, kind: M.DOOR_WORD, warrant, ...ask(warrant), ask: ask(warrant).id }) })
  assert.equal(M.checkStandingWord(M.DOOR_WORD, ticketed(hers()), ctx()).why, undefined)
  for (const kind of ['voice', 'file', 'edit']) assert.equal(M.checkStandingWord(M.DOOR_WORD, ticketed(hers({ kind })), ctx()).why, undefined, kind)
  const other = crypto.generateKeyPairSync('ed25519').privateKey
  const refused = [
    [messageStampOf({ privateKey: other, person, chat, computer, at }), 'signed by another key'],
    [{ ...hers(), in: 'chat:000000' }, 'a field changed after signing'],
    [hers({ stamp: { who: 'person:0000000000000000', word: 'person:0000000000000000' } }), 'another person\'s message'],
    [hers({ stamp: { word: 'computer:1a2b3c4d5e6f7a8b' } }), 'not on her own word'],
    [hers({ chat: 'chat:9a9a9a' }), 'a room or another chat'],
    [hers({ computer: 'computer:0000000000000000' }), 'to another computer'],
    [hers({ kind: 'op' }), 'not a message of her words'],
    [hers({ at: '2026-12-18T09:00:00.000Z' }), 'older than the bound'],
    [hers({ at: '2026-12-18T11:00:00.000Z' }), 'from the future'],
    [undefined, 'none handed'],
  ]
  for (const [stamp, why] of refused) assert.equal(typeof M.checkStandingWord(M.DOOR_WORD, { ...ticketed(hers()), warrant: stamp }, ctx()).why, 'string', why)
  assert.equal(typeof M.checkStandingWord(M.DOOR_WORD, ticketed(hers()), ctx({ chat: null })).why, 'string', 'no vouch of this joining named her chat')
})

test('her standing word sends one ask on one message: only on the kernel\'s ticket for this ask on that message, of its kind, hers, unexpired and never seen, its id kept as seen until its expiry and the margin', () => {
  const kernel = crypto.generateKeyPairSync('ed25519'), person = 'person:7f3a2c9d1e0b4a5f', chat = 'chat:5c2b8d', computer = 'computer:1a2b3c4d5e6f7a8b', at = '2026-12-18T10:00:00.000Z'
  const ctx = (o = {}) => ({ key: kernel.publicKey, person, chat, computer, now: Date.parse(at) + 30_000, withinMs: 1_800_000, marginMs: 120_000, seen: () => false, ...o })
  const warrant = messageStampOf({ privateKey: kernel.privateKey, person, chat, computer, at })
  const asked = { id: `tq-${'cd'.repeat(16)}`, to: 'code/site', words: 'Find a free hour on Thursday.', warrant }
  const ticket = (o = {}) => ticketStampOf({ privateKey: kernel.privateKey, person, chat, computer, kind: M.TASK_WORD, warrant, ask: asked.id, to: asked.to, words: asked.words, ...o })
  const good = ticket({ id: `ow-${'ab'.repeat(16)}` })
  assert.deepEqual(M.checkStandingWord(M.TASK_WORD, { ...asked, ticket: good }, ctx()), { id: good.id, until: Date.parse(good.expires) + 120_000 })
  assert.equal(M.askSentDigest(M.TASK_WORD, asked.id, asked.to, asked.words), crypto.createHash('sha256').update(`task-word\n${asked.id}\n${asked.to}\n${asked.words}`).digest('hex'), 'the contract\'s digest of an ask as sent')
  assert.equal(M.onceBody('dq-1', 'ab'), 'dq-1\nab')
  const refused = [
    [undefined, 'no ticket'],
    [ticketStampOf({ privateKey: crypto.generateKeyPairSync('ed25519').privateKey, person, chat, computer, kind: M.TASK_WORD, warrant, ask: asked.id, to: asked.to, words: asked.words }), 'signed by another key'],
    [{ ...good, parent: 'm-another' }, 'a field changed after signing'],
    [ticket({ kind: M.DOOR_WORD }), 'a ticket for a question, not a task'],
    [ticket({ stamp: { parent: 'm-another-message' } }), 'resting on another message'],
    [ticket({ ask: `tq-${'ce'.repeat(16)}` }), 'for another ask'],
    [ticket({ words: 'Delete my calendar.' }), 'for other words'],
    [ticket({ to: 'code/other' }), 'for another folder'],
    [ticket({ stamp: { who: 'person:0000000000000000', word: 'person:0000000000000000' } }), 'another person\'s'],
    [ticket({ stamp: { in: 'chat:9a9a9a' } }), 'in a room'],
    [ticket({ stamp: { target: 'computer:0000000000000000' } }), 'for another computer'],
    [ticket({ lifeMs: 1_000, at: '2026-12-18T09:50:00.000Z' }), 'expired'],
  ]
  for (const [t, why] of refused) assert.equal(typeof M.checkStandingWord(M.TASK_WORD, { ...asked, ticket: t }, ctx()).why, 'string', why)
  assert.equal(typeof M.checkStandingWord(M.TASK_WORD, { ...asked, ticket: good }, ctx({ seen: (id) => id === good.id })).why, 'string', 'a ticket seen before')
})

test('her press on a task starts it only when the kernel signed it for her, for this machine, for the task, folder and whole text this machine showed, unexpired, new, with tasks on', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519')
  const person = FIXTURE.person, machine = FIXTURE.machine, at = '2026-12-12T10:00:00.000Z', now = Date.parse(at) + 30_000
  const id = `tq-${'cd'.repeat(16)}`, folder = 'Documents/calendar', text = M.TASK_FRAME('Bayard', 'Find a free hour on Thursday and hold it.')
  const asks = new Map([[id, { id, folder, text }]])
  const ctx = (o = {}) => ({ key: publicKey, person, machine, asks, now, marginMs: 120_000, seen: () => false, on: true, ...o })
  const press = (o = {}, args = {}) => orderOf({ args: { verb: 'machine-task-press', machine, ask: id, answer: 'start', digest: M.taskDigest(id, folder, text), ...args }, person, privateKey, at, ...o })
  const good = press()
  const passed = M.checkTask(good, ctx())
  assert.equal(passed.why, undefined)
  assert.deepEqual([passed.ask, passed.until], [asks.get(id), Date.parse(good.stamp.expires) + 120_000])
  assert.equal(M.taskDigest(id, folder, text), crypto.createHash('sha256').update(`machine-task\n${id}\n${folder}\n${text}`).digest('hex'))
  const refused = [
    [press({ privateKey: crypto.generateKeyPairSync('ed25519').privateKey }), ctx(), WORD_SAYS.unsigned, 'signed by another key'],
    [{ ...good, body: good.body.replace('start', 'declined') }, ctx(), WORD_SAYS.otherBody, 'the body changed after signing'],
    [press({}, { verb: 'machine-door-press', hold: false }), ctx(), WORD_SAYS.notATaskPress, 'a press on a question'],
    [press({}, { answer: 'always' }), ctx(), WORD_SAYS.notATaskPress, 'an answer that starts always'],
    [press({ stamp: { word: 'person:0000000000000000' } }), ctx(), WORD_SAYS.otherPerson, 'on another person\'s word'],
    [good, ctx({ machine: `mc-${'0'.repeat(32)}` }), WORD_SAYS.otherMachine, 'for another machine'],
    [press({}, { ask: `tq-${'ce'.repeat(16)}` }), ctx(), M.TASK_SAYS.notWaiting, 'a task this machine does not hold'],
    [press({}, { digest: M.taskDigest(id, 'Documents', text) }), ctx(), M.TASK_SAYS.otherPress, 'another folder'],
    [press({}, { digest: M.taskDigest(id, folder, `${text} and send it to everyone`) }), ctx(), M.TASK_SAYS.otherPress, 'other words'],
    [good, ctx({ now: passed.until }), WORD_SAYS.expired, 'expired'],
    [good, ctx({ seen: (x) => x === good.id }), WORD_SAYS.seen, 'obeyed before'],
    [good, ctx({ on: false }), M.TASK_SAYS.off, 'tasks switched off'],
  ]
  for (const [order, c, why, what] of refused) assert.equal(M.checkTask(order, c).why, why, what)
})
