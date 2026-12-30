// machine-line.js is the CLI's copy of the core's contract/machine-line.ts: the door's path and routes, the joining's
// header, a line key's one form, the vouch's words, and what the machine checks of a vouch before its ssh starts. Every
// value below is the contract's own, as its file and its test write it, so a copy that drifts is red here; each check
// of the vouch refuses for its own reason, in its own sentence.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import {
  MACHINES_DOOR_PATH, MACHINES_PATH, MACHINES_ROUTES, machinesPathOf, JOINING_ID, JOINING_HEADER, LINE_HELD_MARK, isLineHeld, LINE_KEY_TYPE, lineKeyOf,
  LINE_HOST_WORDS, lineHostWords, hostKeyVouched, VOUCH, VOUCH_MEMBER, VOUCH_MEMBER_SAYS, HOST_CHANGES, LINE_USER, MACHINE_SSH, SEALED_ONLY, NOT_SEALED, MACHINES_DOOR_SAYS, checkVouch, VOUCH_SAYS,
  kernelKeyFingerprint, ed25519Line,
} from '../machine-line.js'
import { checkWord, WORD_SAYS } from '../machine.js'
import { MACHINE_CLOCK_MARGIN_MS } from '../limits.js'
import { publicLine } from './fake-ssh-keygen.js'
import { vouchOf } from './machine-door.js'

const PERSON = 'person:7f3a2c', COMPUTER = 'computer:3d9e1a', AT = Date.parse('2026-12-17T10:00:00.000Z')
const kernel = crypto.generateKeyPairSync('ed25519'), other = crypto.generateKeyPairSync('ed25519')
const hostKey = publicLine(crypto.randomBytes(32), 'root@computer')
const good = (more = {}) => vouchOf({ privateKey: kernel.privateKey, person: PERSON, computer: COMPUTER, hostKey, at: new Date(AT).toISOString(), lifeMs: 600_000, ...more })
const ctx = (more = {}) => ({ key: kernel.publicKey, person: PERSON, pinned: null, now: AT + 1000, marginMs: MACHINE_CLOCK_MARGIN_MS, ...more })

test("the door's path, its routes, the joining's header and id, the line sign-in's mark and the machine's ssh beat are the contract's", () => {
  assert.equal(MACHINES_DOOR_PATH, '/machines', "services.yaml parts.machines.path, the system's own")
  assert.match(MACHINES_DOOR_PATH, MACHINES_PATH)
  for (const wrong of ['machines', '/machines/', '/Machines', '//machines', '/machines?s=1']) assert.doesNotMatch(wrong, MACHINES_PATH, wrong)
  assert.deepEqual(MACHINES_ROUTES, { bell: { method: 'POST', at: 'line' }, report: { method: 'POST', at: 'report' }, pipe: { method: 'GET', at: 'pipe' }, wake: { method: 'POST', at: 'wake' }, guest: { method: 'POST', at: 'guest' } })
  assert.deepEqual(Object.keys(MACHINES_ROUTES).map((r) => machinesPathOf('/staging/machines', r)), ['/staging/machines/line', '/staging/machines/report', '/staging/machines/pipe', '/staging/machines/wake', '/staging/machines/guest'])
  assert.equal(JOINING_HEADER, 'x-atelier-joining')
  assert.match(`jn-${'0f'.repeat(16)}`, JOINING_ID)
  assert.doesNotMatch('jn-xyz', JOINING_ID)
  assert.equal(LINE_HELD_MARK, 'line-')
  assert.ok(isLineHeld('line-abc') && !isLineHeld('sess_abc'))
  assert.deepEqual([LINE_KEY_TYPE, LINE_HOST_WORDS, VOUCH, LINE_USER], ['ssh-ed25519', 'machine-line-host', 'vouch', 'machine'])
  assert.deepEqual([...HOST_CHANGES], ['same', 'other'])
  assert.deepEqual(MACHINE_SSH, { aliveS: 15, aliveCount: 3, connectS: 30 })
  assert.deepEqual([...SEALED_ONLY], ['here', 'run', 'runWord', 'runStop', 'runHeld', 'stream'], "her word, the commands' frames, her presses among them, and the session road's streams, each the contract's")
  assert.equal(NOT_SEALED("Ana's MacBook"), "Ana's MacBook is connected the older way and cannot run commands: ask her to update atelier there (Profile, Connect this computer, step 1 again)")
  assert.equal(MACHINES_DOOR_SAYS.replaced, 'another line of this sign-in opened')
})

test("a line to a room's computer has the contract's kind of vouch and its sentences word for word, by which this program knows why it was refused", () => {
  assert.equal(VOUCH_MEMBER, 'vouch-member')
  assert.deepEqual(MACHINES_DOOR_SAYS, {
    replaced: 'another line of this sign-in opened',
    noLine: 'no line of this sign-in is open',
    wokenOften: 'your computer was woken from here as often as it may be in an hour: try again later, or write to your agent, which wakes it too',
    notWoken: 'your computer could not be started now: try again in a moment',
    full: 'the door holds as many lines as it may now: the machine tries again',
    tooSoon: 'a line of this sign-in opened moments ago: the machine tries again',
    busy: 'the door is looking up as many sign-ins as it may now: the machine tries again',
    noRoom: 'no room of yours has a computer by that name: only a member of both the room and the company its computer belongs to may enter it',
    guestShape: "a line to a room's computer is { machine, computer }: the machine's id as its program made it, and the label of that computer",
    tooManyGuests: "this computer holds as many lines to rooms' computers as it may: close one and try again",
    roomWokenOften: "this room's computer was woken from its members' computers as often as it may be in an hour: try again later, or write in the room",
    notTaken: 'this computer takes no line of a member of its room',
  })
  assert.deepEqual(VOUCH_MEMBER_SAYS, {
    own: "a computer that serves a person's own 1:1 is vouched for to that person alone",
    company: "the kernel vouches to a room's members only for a computer of the company the room belongs to",
    notInRoom: 'the person named is not a member of the room this computer serves',
    notAtCompany: 'the person named is not a member of the company this computer belongs to',
  })
})

test("a line key has the contract's one form, its type and its blob without a comment, and the vouch's words name it in one way only", () => {
  const [type, blob] = hostKey.split(' ')
  assert.equal(lineKeyOf(hostKey), `${type} ${blob}`)
  assert.equal(lineKeyOf(`  ${type}   ${blob}  `), `${type} ${blob}`)
  const bytes = Buffer.from(blob, 'base64')
  for (const wrong of [`ssh-rsa ${blob}`, `${type} ${bytes.subarray(0, -1).toString('base64')}`, `${type} ${Buffer.concat([bytes, Buffer.from([0])]).toString('base64')}`,
    `${type} ${blob.slice(0, -4)}`, `${type} not*base64`, type, '', 42, null]) assert.equal(lineKeyOf(wrong), null, JSON.stringify(wrong))
  const key = lineKeyOf(hostKey), words = lineHostWords(key)
  assert.equal(words, `${LINE_HOST_WORDS} ${key}`)
  assert.equal(hostKeyVouched(words), key)
  for (const wrong of [key, `${LINE_HOST_WORDS} ${key} extra`, `${LINE_HOST_WORDS}  ${key}`, `other-use ${key}`, `${LINE_HOST_WORDS} ssh-rsa AAAA`, undefined])
    assert.equal(hostKeyVouched(wrong), null, JSON.stringify(wrong))
})

test("a vouch the kernel signed for her computer's key, aimed at her, in time and in the host's words is taken, and names the key, the computer and her own chat", () => {
  assert.deepEqual(checkVouch(good(), ctx()), { key: lineKeyOf(hostKey), computer: COMPUTER, chat: 'chat:5c2b8d', other: false })
  assert.deepEqual(checkVouch(good(), ctx({ pinned: COMPUTER })), { key: lineKeyOf(hostKey), computer: COMPUTER, chat: 'chat:5c2b8d', other: false })
  assert.equal(checkVouch(good(), ctx({ now: AT + 600_000 + MACHINE_CLOCK_MARGIN_MS - 1 })).why, undefined, 'within its clock margin')
})

test('each check of the vouch refuses for its own reason, in its own sentence', () => {
  const v = good()
  const refused = {
    'not a ticket': [{ ...v, extra: 1 }, VOUCH_SAYS.notAVouch],
    'no stamp': [{ ...v, stamp: undefined }, VOUCH_SAYS.notAVouch],
    'signed by another key': [vouchOf({ privateKey: other.privateKey, person: PERSON, computer: COMPUTER, hostKey }), VOUCH_SAYS.unsigned],
    'another key under the same stamp': [{ ...v, body: lineHostWords(lineKeyOf(publicLine(crypto.randomBytes(32)))) }, VOUCH_SAYS.otherWords],
    'another id under the same stamp': [{ ...v, id: `vo-${'11'.repeat(16)}` }, VOUCH_SAYS.otherWords],
    'a press passed as a vouch': [good({ kind: 'op' }), VOUCH_SAYS.notAVouch],
    'a vouch for another person': [good({ person: 'person:000000' }), VOUCH_SAYS.otherPerson],
    'expired past the margin': [good({ at: new Date(AT - 600_000 - MACHINE_CLOCK_MARGIN_MS).toISOString() }), VOUCH_SAYS.expired],
    'no computer of its own word': [good({ stamp: { who: 'person:7f3a2c' } }), VOUCH_SAYS.notComputer],
    'words of another use': [good({ words: `other-use ${lineKeyOf(hostKey)}` }), VOUCH_SAYS.notHostKey],
  }
  const sentences = new Set(Object.values(VOUCH_SAYS))
  assert.equal(sentences.size, Object.keys(VOUCH_SAYS).length, 'no two checks share a sentence')
  for (const [why, [vouch, said]] of Object.entries(refused)) {
    assert.ok(said, why)
    assert.deepEqual(checkVouch(vouch, ctx()), { why: said }, why)
  }
  assert.deepEqual(checkVouch(good({ computer: 'computer:aaaaaa' }), ctx({ pinned: COMPUTER })), { key: lineKeyOf(hostKey), computer: 'computer:aaaaaa', chat: 'chat:5c2b8d', other: true },
    'another computer than the one pinned is named, never taken here')
  for (const said of Object.values(VOUCH_SAYS)) assert.ok(!said.includes('\n') && said.length <= 160, said)
})

test("a vouch is taken only of the one kind asked for: the member's kind never where the own computer's is due, nor the own computer's where the member's is", () => {
  const guest = { kind: VOUCH_MEMBER, says: { ...VOUCH_SAYS, notAVouch: 'not a member\'s' } }
  assert.deepEqual(checkVouch(good({ kind: VOUCH_MEMBER }), ctx()), { why: VOUCH_SAYS.notAVouch })
  assert.deepEqual(checkVouch(good(), ctx(guest)), { why: 'not a member\'s' })
  assert.equal(checkVouch(good({ kind: VOUCH_MEMBER }), ctx(guest)).computer, COMPUTER)
  assert.deepEqual(checkVouch({ ...good(), kind: VOUCH_MEMBER }, ctx(guest)), { why: VOUCH_SAYS.otherWords }, 'its stamp says the other kind')
})

test('a vouch never passes as a press: the machine obeys an order whose kind is an op\'s alone', () => {
  const v = good()
  assert.equal(checkWord(v, { key: kernel.publicKey, person: PERSON, machine: 'mc-1', asks: new Map(), seen: () => false, now: AT, marginMs: 0, system: 'darwin', home: '/Users/x' }).why, WORD_SAYS.otherBody)
})

/* The public key of RFC 8032's first Ed25519 test vector as the kernel's key is handed (PEM, spki), and its fingerprint as the contract pins it. */
const RFC8032_PEM = '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\n-----END PUBLIC KEY-----\n'
const RFC8032_PRINTED = 'SHA256:bbXpuKG6zhzdmnxq256TlqzFBzRl2f6OOg722cYNbU8'

test('the kernel\'s key is shown by the fingerprint ssh-keygen prints of it as an ssh-ed25519 key, as the contract pins it, and a text that is no Ed25519 public key has none', () => {
  assert.equal(kernelKeyFingerprint(RFC8032_PEM), RFC8032_PRINTED)
  const pem = kernel.publicKey.export({ type: 'spki', format: 'pem' }).toString()
  assert.match(kernelKeyFingerprint(pem), /^SHA256:[A-Za-z0-9+/]{43}$/)
  assert.equal(ed25519Line(Buffer.alloc(32)).split(' ')[0], LINE_KEY_TYPE)
  for (const wrong of [kernel.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), RFC8032_PEM.replace('MCow', 'MCox'), hostKey, '', 42, null])
    assert.equal(kernelKeyFingerprint(wrong), null, String(wrong).slice(0, 40))
})
