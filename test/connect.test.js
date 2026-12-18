// atelier connect (connect.js, connect-line.js, connect-folders.js, connect-state.js): a machine connected to its
// person's computer obeys her allowance only once it checked it itself, reads only a folder she allowed and only to read,
// and holds its own limits behind its computer's. Against a stand-in host (connect-host.js) and a home folder made here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { checkWord, folderDigest, neverAllowed, WORD_SAYS, NEVER_SAID, MACHINE_SYSTEMS, CHATS_SAYS } from '../machine.js'
import { askedFolder, givenFolder, reach, look, copyList, pieceOf, insideOf, FOLDER_SAYS } from '../connect-folders.js'
import { holdLine, keyConfirmedAt, keyAgainIs, givingAt, keptCompared, LINE_SAYS } from '../connect-line.js'
import { runGiving } from '../connect-run.js'
import { machineHost, orderOf, SESSION, within } from './connect-host.js'
import { atelierSpawn, atelierSync, atelierRun, homeEnv, FIXTURE, PERSON, MACHINE, ASK, FOLDER, AT, CHAT, OURS, OURS_PUBLIC, OURS_PEM, world, line, asked, keptAt, touchedBy, OPENS } from './connect-world.js'
import { fakeClaude } from './fake-claude.js'
import { changeEntry, allowIn, allowedNow, readState, statePath, runAt, sessionsAt, sessionsWordAt } from '../connect-state.js'

const FIXTURE_KEY = crypto.createPublicKey(FIXTURE.publicKey)
const MARGIN = 120_000
const ctxOf = (o = {}) => ({ key: FIXTURE_KEY, person: PERSON, machine: MACHINE, asks: new Map([[ASK, { folder: FOLDER }]]), now: AT + 30_000, marginMs: MARGIN,
  system: 'darwin', home: '/Users/ana', seen: () => false, ...o })
const allow = (o = {}) => ({ verb: 'machine-allow', machine: MACHINE, ask: ASK, kind: 'once', folderDigest: folderDigest(FOLDER), ...o })
const ours = ({ args, ...o } = {}) => orderOf({ args: allow(args), person: PERSON, privateKey: OURS, ...o })
const withOurs = { key: OURS_PUBLIC }

test('an allowance the kernel signed is obeyed, and one signed by another key, or whose body, time, id or kind changed after signing, is refused', () => {
  assert.deepEqual(checkWord(FIXTURE.order, ctxOf()).args, JSON.parse(FIXTURE.order.body).args, 'the order the core signed passes')
  assert.equal(checkWord(FIXTURE.order, ctxOf(withOurs)).why, WORD_SAYS.unsigned, 'a key other than the one kept')
  const o = FIXTURE.order
  const changedBody = o.body.replace('"once"', '"always"')
  assert.equal(checkWord({ ...o, body: changedBody }, ctxOf()).why, WORD_SAYS.otherBody, 'the body changed after signing')
  assert.equal(checkWord({ ...o, at: '2026-12-12T10:00:30.000Z' }, ctxOf()).why, WORD_SAYS.otherBody, 'the time changed after signing')
  assert.equal(checkWord({ ...o, id: 'op-0000000000000000000000000000000a' }, ctxOf()).why, WORD_SAYS.otherBody, 'another id')
  assert.equal(checkWord(ours({ stamp: { kind: 'ask' } }), ctxOf(withOurs)).why, WORD_SAYS.otherBody, 'a stamp of another kind')
  assert.equal(checkWord({ ...o, extra: 1 }, ctxOf()).why, WORD_SAYS.notAnOrder, 'an order carrying what its stamp does not cover')
})

test('an allowance asked by another person, of another verb, or for another machine is refused even when the kernel signed it', () => {
  assert.equal(checkWord(FIXTURE.order, ctxOf({ person: 'person:0000000000000000' })).why, WORD_SAYS.otherPerson, 'signed in as someone else')
  assert.equal(checkWord(ours({ stamp: { word: 'person:0000000000000000' } }), ctxOf(withOurs)).why, WORD_SAYS.otherPerson, 'on another person\'s word')
  assert.equal(checkWord(ours({ bodyExtra: { person: 'person:0000000000000000' } }), ctxOf(withOurs)).why, WORD_SAYS.otherPerson, 'the body names another person')
  assert.equal(checkWord(ours({ args: { verb: 'machine-join' } }), ctxOf(withOurs)).why, WORD_SAYS.notAnAllow)
  assert.equal(checkWord(ours({ args: { kind: 'forever' } }), ctxOf(withOurs)).why, WORD_SAYS.notAnAllow)
  assert.equal(checkWord(FIXTURE.order, ctxOf({ machine: `mc-${'0'.repeat(32)}` })).why, WORD_SAYS.otherMachine)
})

test('an allowance for a request this machine does not hold, for another folder than the one it showed, or for a place no press allows is refused', () => {
  assert.equal(checkWord(FIXTURE.order, ctxOf({ asks: new Map() })).why, WORD_SAYS.noAsk)
  assert.equal(checkWord(FIXTURE.order, ctxOf({ asks: new Map([[ASK, { folder: 'Documents/Invoices' }]]) })).why, WORD_SAYS.otherFolder, 'another case is another folder')
  const lib = 'Library/Mail'
  const toLib = ours({ args: { folderDigest: folderDigest(lib) } })
  assert.equal(checkWord(toLib, ctxOf({ ...withOurs, asks: new Map([[ASK, { folder: lib }]]) })).why, NEVER_SAID.apps(lib))
})

test('an allowance past its expiry by more than this clock\'s margin is refused, within the margin taken, and an order obeyed once is never obeyed again', () => {
  const expires = Date.parse(FIXTURE.order.stamp.expires)
  assert.equal(checkWord(FIXTURE.order, ctxOf({ now: expires + MARGIN - 1 })).why, undefined, 'within the margin')
  assert.equal(checkWord(FIXTURE.order, ctxOf({ now: expires + MARGIN })).why, WORD_SAYS.expired)
  assert.equal(checkWord(FIXTURE.order, ctxOf({ seen: (id) => id === FIXTURE.order.id })).why, WORD_SAYS.seen)
})

test('a look into an allowed folder lists only its plain files and folders, never a hidden name, a link or a password store, folders first', () => {
  const w = world()
  try {
    const r = reach(FOLDER, [FOLDER], w.ctx)
    assert.equal(r.refused, undefined)
    const listed = look(r.real, { pageEntries: 10, folderEntries: 100 })
    assert.deepEqual(listed.entries.map((e) => e.name).sort(), ['a.pdf', 'b.pdf', 'sub'])
    assert.equal(listed.entries[0].name, 'sub')
    assert.equal(listed.entries[0].folder, true)
    assert.equal(listed.of, 3)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('nothing is reached outside a folder allowed: another folder, a hidden name, a link inside it, or a folder whose real place no press allows', () => {
  const w = world()
  try {
    assert.equal(reach('Documents', [FOLDER], w.ctx).refused, FOLDER_SAYS.notAllowed('Documents'))
    assert.equal(reach(path.join(w.outside), [FOLDER], w.ctx).refused, FOLDER_SAYS.notAllowed(w.outside))
    assert.equal(reach(`${FOLDER}/.git`, [FOLDER], w.ctx).refused, NEVER_SAID.hidden(`${FOLDER}/.git`))
    assert.equal(reach(`${FOLDER}/link-out`, [FOLDER], w.ctx).refused, FOLDER_SAYS.link(`${FOLDER}/link-out`))
    assert.equal(reach(`${FOLDER}/link-file`, [FOLDER], w.ctx).refused, FOLDER_SAYS.link(`${FOLDER}/link-file`))
    assert.equal(reach(`${FOLDER}/../../outside`, [FOLDER], w.ctx).refused, `"${FOLDER}/../../outside" is not a folder's path: name it from the home folder, like Documents/invoices`)
    const mail = 'Documents/mail', neverMail = NEVER_SAID.apps(mail)
    assert.equal(askedFolder(mail, w.ctx).refused, neverMail, 'an ask for a folder whose real place is in Library is refused with the real home folder, said as asked')
    assert.equal(reach(mail, [mail], w.ctx).refused, neverMail, 'and a read of it, were it ever allowed')
    assert.equal(reach('Documents/up/Documents', ['Documents/up'], w.ctx).refused, NEVER_SAID.wide('Documents/up/Documents'), 'a folder inside one whose real place is the home folder, too wide, were it ever allowed')
    assert.equal(askedFolder('Documents/none', w.ctx).refused, FOLDER_SAYS.notThere('Documents/none'))
    assert.equal(askedFolder(FOLDER, w.ctx).real, w.inv)
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

/* The second name macOS gives every folder of a firmlinked place through the data volume's own mount. */
const DATA_VOLUME = '/System/Volumes/Data'

test('her Library named through the data volume, a link, another case, /var or the boot volume in /Volumes is refused as her Library, while another disk\'s copy of a Library is that disk\'s, allowable', { skip: !fs.existsSync(DATA_VOLUME) }, () => {
  const w = world()
  try {
    const firm = (p) => `${DATA_VOLUME}${p}`
    const mail = firm(path.join(w.home, 'Library', 'Mail'))
    assert.ok(fs.existsSync(mail), 'the temp folder has its data volume spelling on this Mac')
    assert.equal(askedFolder(mail, w.ctx).refused, NEVER_SAID.apps(mail), 'an ask naming Library through the data volume, said as asked')
    assert.equal(givenFolder(mail, w.ctx).refused, NEVER_SAID.apps(mail), 'a folder typed so at the terminal')
    assert.equal(givenFolder(mail, w.ctx, { open: false }).refused, NEVER_SAID.apps(mail), 'a place offered so')
    fs.symlinkSync(mail, path.join(w.home, 'Documents', 'data-mail'))
    assert.equal(askedFolder('Documents/data-mail', w.ctx).refused, NEVER_SAID.apps('Documents/data-mail'), 'a link whose target is spelled through the data volume')
    assert.equal(reach(`${mail}/m.eml`, [mail], w.ctx).refused, NEVER_SAID.apps(`${mail}/m.eml`), 'a read under such a folder, were it kept allowed from before')
    assert.equal(reach('Documents/data-mail', ['Documents/data-mail'], w.ctx).refused, NEVER_SAID.apps('Documents/data-mail'))
    const upper = path.join(w.home.toUpperCase(), 'LIBRARY', 'MAIL')
    if (fs.existsSync(upper)) assert.equal(askedFolder(upper, w.ctx).refused, NEVER_SAID.apps(upper), 'another case of the same names, where the disk folds case')
    const inv = firm(w.inv)
    assert.equal(askedFolder(inv, w.ctx).refused, FOLDER_SAYS.ownName(inv, FOLDER), 'an ordinary folder so named is asked by its own name')
    assert.deepEqual(givenFolder(inv, w.ctx), { folder: FOLDER, real: w.inv }, 'and typed so, given by its own name')
    assert.equal(reach(`${inv}/a.pdf`, [inv], w.ctx).real, path.join(w.inv, 'a.pdf'))
    assert.equal(askedFolder(DATA_VOLUME, w.ctx).refused, FOLDER_SAYS.secondName(DATA_VOLUME), 'the data volume itself, which is no folder of its own name')
    const varSpelled = mail.slice(DATA_VOLUME.length).replace(/^\/private\/var\//, '/var/')
    if (varSpelled.startsWith('/var/')) assert.equal(askedFolder(varSpelled, w.ctx).refused, NEVER_SAID.apps(varSpelled), '/var, which the system links to /private/var')
    const boot = fs.readdirSync('/Volumes').find((v) => { try { return fs.realpathSync(path.join('/Volumes', v)) === '/' } catch { return false } })
    if (boot) {
      const viaBoot = path.join('/Volumes', boot, w.home, 'Library', 'Mail')
      assert.equal(askedFolder(viaBoot, w.ctx).refused, NEVER_SAID.apps(viaBoot), 'the boot volume named under /Volumes')
    }
    for (const hidden of [`/.vol/1/2/Library`, `/.nofollow${w.home}/Library/Mail`, `/.resolve/1/2`]) assert.equal(askedFolder(hidden, w.ctx).refused, NEVER_SAID.hidden(hidden), hidden)
    const otherDisk = path.join('/Volumes', 'Backup', w.home, 'Library', 'Mail')
    assert.equal(neverAllowed(otherDisk, 'darwin', w.home), null, 'another disk\'s copy of a Library is a folder of that disk, which the contract\'s places no press allows do not hold')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder typed by a link\'s name is given by the name of the folder it leads to, and asked so it is refused as passing through a link, never saying where, and no card, allowance or lately line carries the link\'s name', async () => {
  const w = world()
  for (const d of [path.join(w.home, 'given'), path.join(w.home, 'secret')]) fs.mkdirSync(d)
  fs.symlinkSync(path.join(w.home, 'secret'), path.join(w.home, 'given', 'out'))
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(givenFolder('given/out', w.ctx), { folder: 'secret', real: path.join(w.home, 'secret') }, 'typed at the terminal, given by where it leads')
    assert.equal(givenFolder(path.join(w.home, 'given', 'out'), w.ctx).folder, 'secret', 'typed as a whole path')
    assert.equal(givenFolder(path.join(w.home, 'given', 'out'), w.ctx, { open: false }).folder, 'secret', 'offered')
    const refused = askedFolder('given/out', w.ctx).refused
    assert.equal(refused, FOLDER_SAYS.link('given/out'), 'an ask by the link\'s name is refused as one through a link, where it leads never said')
    const id = `fa-${'9'.repeat(32)}`
    assert.deepEqual(await asked(l.host, 'given/out', id), { n: 2, refused })
    assert.deepEqual(await asked(l.host, 'secret', id), { n: 3, ok: true })
    assert.deepEqual((await l.host.reportWhere((r) => r.asks.length === 1)).asks.map((a) => a.folder), ['secret'], 'the card')
    await l.host.send({ word: orderOf({ args: allow({ ask: id, kind: 'always', folderDigest: folderDigest('secret') }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at }) })
    const after = await l.host.reportWhere((r) => r.allowed.length === 1)
    assert.deepEqual(after.allowed.map((a) => a.folder), ['secret'], 'the allowance')
    assert.deepEqual(after.lately.map((x) => [x.did, x.folder]), [['allowed', 'secret'], ['asked', 'secret'], ['refused', 'secret']], 'the lately lines on her page, the refusal of the ask by the link\'s name too')
    fs.symlinkSync(path.join(w.home, 'Library', 'Mail'), path.join(w.home, 'given', 'mail'))
    assert.equal(askedFolder('given/mail', w.ctx).refused, NEVER_SAID.apps('given/mail'), 'one leading where no press allows is refused as before, as asked')
    assert.equal(givenFolder('given/mail', w.ctx).refused, NEVER_SAID.apps('given/mail'))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an allowance is kept under the one name of its folder: two spellings an older run kept are one row, and her page\'s remove by that name takes both', async () => {
  const w = world()
  fs.symlinkSync(w.inv, path.join(w.home, 'Documents', 'inv-link'))
  const l = await line(w, { key: OURS_PEM })
  try {
    const at = new Date(AT).toISOString()
    changeEntry(l.host.url, (e) => { e.allowed = [{ folder: 'Documents/inv-link', kind: 'always', at }, { folder: FOLDER, kind: 'once', at, ask: ASK, until: AT + 3_600_000 }] })
    assert.deepEqual(allowedNow(l.host.url, PERSON, AT, w.ctx).map((a) => [a.folder, a.kind]), [[FOLDER, 'always']], 'one row, under the folder\'s own name, the stronger allowance')
    assert.deepEqual((await l.host.send({ given: {} })).gives.allowed, [{ folder: FOLDER, kind: 'always' }], 'what this computer gives')
    const forget = orderOf({ args: { verb: 'machine-forget', machine: MACHINE, folderDigest: folderDigest(FOLDER) }, person: PERSON, privateKey: OURS })
    assert.deepEqual((await l.host.send({ word: forget })).ok, true)
    assert.deepEqual(keptAt(w, l.host.url).allowed, [], 'neither spelling is left to fold back')
    assert.equal((await l.host.send({ look: 'Documents/inv-link' })).refused, FOLDER_SAYS.notAllowed('Documents/inv-link'))
    changeEntry(l.host.url, (e) => { e.allowed = [{ folder: 'Documents/inv-link', kind: 'always', at }] })
    changeEntry(l.host.url, (e) => allowIn(e, { folder: FOLDER, kind: 'always', at }, w.ctx))
    assert.deepEqual(keptAt(w, l.host.url).allowed.map((a) => a.folder), [FOLDER], 'allowed again by the other spelling, one row')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a name kept on the disk in another Unicode form than the agent writes it is the same name, so reading where a path really is never refuses it as outside', () => {
  const w = world()
  try {
    fs.mkdirSync(path.join(w.inv, 'Cafe\u0301'))
    fs.writeFileSync(path.join(w.inv, 'Cafe\u0301', 'menu.pdf'), 'menu')
    const r = reach(`${FOLDER}/Caf\u00e9/menu.pdf`, [FOLDER], w.ctx)
    assert.equal(r.refused, undefined, r.refused)
    assert.equal(r.stat.size, 4)
    assert.equal(reach(`${FOLDER}/Cafe\u0301`, [FOLDER], w.ctx).refused, undefined, 'and as the disk keeps it')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('on a disk that folds case a name in another case than the disk writes it is refused, and the refusal tells the agent to name it as the disk writes it, saying that spelling', () => {
  const w = world()
  try {
    const upper = path.join(w.inv, 'SUB', 'c.pdf')
    if (!fs.existsSync(upper)) return
    const asked = `${FOLDER}/SUB/c.pdf`, refused = reach(asked, [FOLDER], w.ctx).refused
    assert.equal(refused, FOLDER_SAYS.otherSpelling(asked, `${FOLDER}/sub/c.pdf`))
    assert.match(refused, /^name it as this computer's disk writes it/, 'what to do comes first, before any path the computer may cut')
    assert.equal(reach(`${FOLDER}/sub/c.pdf`, [FOLDER], w.ctx).refused, undefined, 'and so named it is read')
    assert.equal(reach(`${FOLDER}/link-out`, [FOLDER], w.ctx).refused, FOLDER_SAYS.link(`${FOLDER}/link-out`), 'a link is still refused as one')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the machine\'s own log keeps what the agent named as one bounded line, however long or broken the folder it asked for', async () => {
  const w = world()
  const l = await line(w)
  try {
    const named = `Documents/${'x'.repeat(5000)}${' '.repeat(50)}y`
    await asked(l.host, named, `fa-${'2'.repeat(32)}`)
    const last = fs.readFileSync(path.join(w.config, 'atelier', 'connect.log'), 'utf8').trim().split('\n').at(-1)
    assert.ok(last.length < 1000, `${last.length} characters`)
    const kept = JSON.parse(last)
    assert.equal(kept.did, 'refused')
    assert.doesNotMatch(`${kept.folder ?? ''} ${kept.why}`, /\S {2,}\S/)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a hard link inside a folder allowed is read as the plain file it is, which is inherent: a hard link is that file itself, and no name of it tells it from a file made there', async () => {
  const w = world()
  try {
    fs.linkSync(path.join(w.outside, 'x.txt'), path.join(w.inv, 'hard.txt'))
    const r = reach(`${FOLDER}/hard.txt`, [FOLDER], w.ctx)
    assert.equal(r.refused, undefined, r.refused)
    assert.equal(r.stat.nlink, 2, 'the file outside, by a second name')
    assert.ok((await copyList(reach(FOLDER, [FOLDER], w.ctx), FOLDER, 100)).files.some((f) => f.path === 'hard.txt'))
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a copy lists only plain files and gives bytes only of a file it listed, and a file turned into a link after the list is refused', async () => {
  const w = world()
  try {
    const r = reach(FOLDER, [FOLDER], w.ctx)
    const listed = await copyList(r, FOLDER, 100)
    assert.deepEqual(listed.files.map((f) => f.path), ['a.pdf', 'b.pdf', 'sub/c.pdf'])
    assert.equal(listed.files[0].sha256, crypto.createHash('sha256').update('aaa').digest('hex'))
    assert.deepEqual(pieceOf(r, 'b.pdf', 1, 2), { data: Buffer.from('bb').toString('base64'), at: 1, size: 5 })
    assert.equal(pieceOf(r, '.secret', 0, 10).refused, FOLDER_SAYS.notListed('.secret'))
    assert.equal(pieceOf(r, 'Passwords.kdbx', 0, 10).refused, FOLDER_SAYS.notListed('Passwords.kdbx'))
    fs.rmSync(path.join(w.inv, 'a.pdf'))
    fs.symlinkSync(path.join(w.outside, 'x.txt'), path.join(w.inv, 'a.pdf'))
    assert.equal(pieceOf(r, 'a.pdf', 0, 10).refused, FOLDER_SAYS.link('a.pdf'))
    assert.equal((await copyList(r, FOLDER, 1)).refused, FOLDER_SAYS.tooMany(FOLDER, 1))
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})


test('connected, the machine says once that it is connected and nothing is allowed, tells its computer only its name and system, and opens its line again by itself', async () => {
  const w = world()
  const l = await line(w)
  try {
    assert.deepEqual(l.joined, { n: 1, hello: { name: 'Ana\'s MacBook', system: 'darwin', can: ['chats'], on: [] } })
    const taken = LINE_SAYS.kernelKey(kernelPrint(FIXTURE.publicKey))
    assert.deepEqual(l.said, [taken, LINE_SAYS.waiting, 'Connected to Bayard. Nothing is allowed yet.'])
    assert.deepEqual(l.host.lines, [{ machine: MACHINE, name: 'Ana\'s MacBook' }], 'the line names the machine by its id and its own name, nothing more')
    const r = l.host.lastReport()
    assert.deepEqual({ machine: r.machine, name: r.name, system: r.system, allowed: r.allowed, asks: r.asks, chats: r.chats }, { machine: MACHINE, name: 'Ana\'s MacBook', system: 'darwin', allowed: [], asks: [], chats: { on: false, at: null } })
    l.host.drop()
    await l.host.open(1)
    assert.equal(l.host.opened(), 2, 'the line opened again')
    l.host.join()
    await l.host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })
    assert.deepEqual(l.said, [taken, LINE_SAYS.waiting, 'Connected to Bayard. Nothing is allowed yet.'], 'said once')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('an ask opens, lists and counts nothing of its folder before her answer, so its card on her page carries no count, and its computer is answered only that it was taken', async () => {
  const w = world()
  const l = await line(w)
  try {
    let up
    const opened = (await touchedBy(OPENS, async () => { up = await asked(l.host) })).filter(([, p]) => insideOf(w.inv, p))
    assert.deepEqual(up, { n: 2, ok: true })
    assert.deepEqual(opened, [], 'nothing of the folder was opened or listed')
    const card = (await l.host.reportWhere((r) => r.asks.length === 1)).asks[0]
    assert.deepEqual({ ...card, at: undefined }, { id: ASK, folder: FOLDER, agent: 'Bayard', why: 'to copy your invoices into the project Halden', at: undefined })
    assert.equal(l.said.at(-1), LINE_SAYS.asked('Bayard', FOLDER))
    assert.equal(l.host.ups.some((u) => 'files' in u || 'bytes' in u), false)
    assert.deepEqual(await asked(l.host, 'Library/Mail', `fa-${'1'.repeat(32)}`), { n: 3, refused: NEVER_SAID.apps('Library/Mail') })
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder the system keeps closed is still asked, and found closed only once she allowed it, said to her and to her agent in the privacy sentence', async () => {
  const w = world()
  const l = await line(w)
  fs.chmodSync(w.inv, 0o000)
  try {
    assert.deepEqual(await asked(l.host), { n: 2, ok: true }, 'her answer is asked before anything of the folder is read')
    assert.deepEqual(await l.host.send({ word: FIXTURE.order }), { n: 3, ok: true })
    const why = FOLDER_SAYS.privacy(FOLDER)
    assert.equal((await l.host.send({ look: FOLDER })).refused, why, 'her agent\'s look')
    assert.ok(l.said.includes(why), 'and said where she reads what the line does')
  } finally { fs.chmodSync(w.inv, 0o755); await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder gone between her agent\'s ask and her allow is said to her agent as not there and to her as one this machine could not read', async () => {
  const w = world()
  const l = await line(w)
  try {
    assert.deepEqual(await asked(l.host), { n: 2, ok: true })
    fs.rmSync(w.inv, { recursive: true, force: true })
    assert.deepEqual(await l.host.send({ word: FIXTURE.order }), { n: 3, ok: true })
    assert.equal((await l.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notThere(FOLDER), 'her agent\'s look')
    assert.equal((await l.host.send({ copy: FOLDER, list: true })).refused, FOLDER_SAYS.notThere(FOLDER), 'and its copy')
    assert.ok(l.said.includes(LINE_SAYS.unreadable(FOLDER)), `said where she reads what the line does: ${l.said.join(' | ')}`)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('nothing is read before her allowance, a folder allowed once is read until its computer says the ask is over, and never past the machine\'s own limit', async () => {
  const w = world()
  const l = await line(w, { settings: { onceMs: 60_000 } })
  try {
    await asked(l.host)
    assert.equal((await l.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'nothing allowed yet')
    assert.deepEqual(await l.host.send({ word: FIXTURE.order }), { n: 4, ok: true })
    assert.deepEqual((await l.host.reportWhere((r) => r.allowed.length === 1)).allowed.map((a) => [a.folder, a.kind]), [[FOLDER, 'once']])
    assert.deepEqual((await l.host.send({ look: FOLDER })).entries.map((e) => e.name).sort(), ['a.pdf', 'b.pdf', 'sub'])
    assert.equal((await l.host.send({ word: FIXTURE.order })).refused, WORD_SAYS.noAsk, 'the same order again: its request is no longer waiting')
    await l.host.send({ over: ASK })
    assert.equal((await l.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'over: no longer read')
  } finally { await l.stop() }
  const again = await line(w, { settings: { onceMs: 60_000 } })
  try {
    await asked(again.host)
    assert.equal((await again.host.send({ word: FIXTURE.order })).refused, WORD_SAYS.seen, 'an order obeyed in an earlier run is never obeyed again')
  } finally { await again.stop() }
  fs.rmSync(path.join(w.config, 'atelier'), { recursive: true, force: true })
  const third = await line(w, { settings: { onceMs: 60_000 } })
  try {
    await asked(third.host)
    await third.host.send({ word: FIXTURE.order })
    third.clock.at += 60_000
    assert.equal((await third.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'past the machine\'s own limit, with no word from its computer')
  } finally { await third.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a folder always allowed stays allowed in the next run, and a forget from her page or from atelier connect forget ends it at once', async () => {
  const w = world()
  const always = orderOf({ args: allow({ kind: 'always' }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at })
  const l = await line(w, { key: OURS_PEM })
  try {
    await asked(l.host)
    assert.deepEqual(await l.host.send({ word: always }), { n: 3, ok: true })
  } finally { await l.stop() }
  const next = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(next.said, [LINE_SAYS.waiting, 'Connected to Bayard. Allowed: Documents/invoices.'])
    assert.ok((await next.host.send({ look: FOLDER })).entries)
    const forget = orderOf({ args: { verb: 'machine-forget', machine: MACHINE, folderDigest: folderDigest(FOLDER) }, person: PERSON, privateKey: OURS })
    assert.deepEqual(await next.host.send({ word: forget }), { n: 3, ok: true })
    assert.equal((await next.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER))
    await asked(next.host, FOLDER, `fa-${'3'.repeat(32)}`)
    await next.host.send({ word: orderOf({ args: allow({ kind: 'always', ask: `fa-${'3'.repeat(32)}` }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at }) })
    assert.ok((await next.host.send({ look: FOLDER })).entries)
    const forgot = atelierSync(['connect', 'forget', FOLDER, '--host', next.host.url], { ...process.env, ...homeEnv(w), ATELIER_HOST: '' })
    assert.equal(forgot.status, 0, forgot.stderr)
    assert.match(forgot.stdout, /Documents\/invoices is no longer allowed\./)
    assert.equal((await next.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'a running line reads the folder no more')
  } finally { await next.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a copy over the line is refused before her allowance, gives only files it listed, and is refused once its computer says the ask is over', async () => {
  const w = world()
  const l = await line(w)
  try {
    await asked(l.host)
    assert.equal((await l.host.send({ copy: FOLDER, list: true })).refused, FOLDER_SAYS.notAllowed(FOLDER))
    await l.host.send({ word: FIXTURE.order })
    const listed = await l.host.send({ copy: FOLDER, list: true })
    assert.deepEqual(listed.files.map((f) => f.path), ['a.pdf', 'b.pdf', 'sub/c.pdf'])
    assert.equal(listed.more, false)
    const piece = await l.host.send({ copy: FOLDER, get: 'b.pdf', at: 0 })
    assert.deepEqual({ data: Buffer.from(piece.data, 'base64').toString(), at: piece.at, size: piece.size }, { data: 'bbbbb', at: 0, size: 5 })
    assert.equal((await l.host.send({ copy: FOLDER, get: 'Passwords.kdbx', at: 0 })).refused, 'Passwords.kdbx is not a file of this copy')
    assert.equal((await l.host.send({ copy: FOLDER, end: true })).ok, true)
    assert.equal((await l.host.send({ copy: FOLDER, get: 'b.pdf', at: 0 })).refused, 'b.pdf is not a file of this copy', 'a copy ended gives nothing more')
    await l.host.send({ copy: FOLDER, list: true })
    await l.host.send({ over: ASK })
    assert.equal((await l.host.send({ copy: FOLDER, get: 'b.pdf', at: 0 })).refused, FOLDER_SAYS.notAllowed(FOLDER))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a copy\'s list made across the wait of its hashes is refused when its folder was taken back meanwhile, so no name or hash of it leaves', async () => {
  const w = world()
  const always = orderOf({ args: allow({ kind: 'always' }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at })
  const l = await line(w, { key: OURS_PEM })
  try {
    await asked(l.host)
    assert.equal((await l.host.send({ word: always })).ok, true)
    const big = path.join(w.inv, 'big.bin')
    fs.writeFileSync(big, '')
    fs.truncateSync(big, 512 * 1024 * 1024)
    const listing = l.host.send({ copy: FOLDER, list: true })
    const forget = orderOf({ args: { verb: 'machine-forget', machine: MACHINE, folderDigest: folderDigest(FOLDER) }, person: PERSON, privateKey: OURS })
    assert.equal((await l.host.send({ word: forget })).ok, true, 'taken back while its files are hashed')
    const r = await listing
    assert.equal(r.files, undefined, 'no name or hash leaves')
    assert.equal(r.refused, FOLDER_SAYS.notAllowed(FOLDER))
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a line the host refuses for a session that ended stops by itself before anything was said, with the kernel\'s key kept', async () => {
  const w = world()
  const first = await line(w)
  await first.stop()
  const idle = await line(w, { signedOut: true })
  try {
    assert.deepEqual(await within(idle.done, 'the end of the line'), { code: 3, why: LINE_SAYS.signedOut(idle.host.url) })
  } finally { idle.abort(); await idle.done; await idle.host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a line closed because another of the same sign-in opened is opened again after its wait, saying so, and only so many times before this run ends, so two runs never knock each other off for ever', async () => {
  const w = world(), heard = []
  const l = await line(w, { settings: { replacedTries: 2 }, heard: (t) => heard.push(t) })
  try {
    for (const time of [1, 2]) {
      l.host.replace()
      await l.host.open(time)
      assert.equal(heard.filter((t) => t === LINE_SAYS.replacedAgain).length, time, `said each time, ${time}`)
    }
    l.host.replace()
    assert.deepEqual(await within(l.done, 'the end of the line'), { code: 1, why: LINE_SAYS.replaced })
    assert.equal(l.host.opened(), 3)
  } finally { await l.host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('past the machine\'s own count of asks in an hour, its computer\'s asks are refused and she is told once', async () => {
  const w = world()
  const l = await line(w, { settings: { asksPerHour: 2 } })
  try {
    assert.equal((await asked(l.host, FOLDER, `fa-${'4'.repeat(32)}`)).ok, true)
    assert.equal((await asked(l.host, FOLDER, `fa-${'5'.repeat(32)}`)).ok, true)
    assert.equal((await asked(l.host, FOLDER, `fa-${'6'.repeat(32)}`)).refused, LINE_SAYS.asksPast(2))
    assert.equal((await asked(l.host, FOLDER, `fa-${'7'.repeat(32)}`)).refused, LINE_SAYS.asksPast(2))
    assert.equal(l.said.filter((s) => s === LINE_SAYS.tooManyAsks('Bayard', 2)).length, 1)
    l.clock.at += 3_600_000
    assert.equal((await asked(l.host, FOLDER, `fa-${'8'.repeat(32)}`)).ok, true, 'an hour later it takes asks again')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a session the host no longer takes ends the line by itself, saying to sign in again, and nothing allowed once outlives the run', async () => {
  const w = world()
  const l = await line(w, { settings: { onceMs: 60_000 } })
  try {
    await asked(l.host)
    await l.host.send({ word: FIXTURE.order })
    l.host.signOut()
    const r = await l.done
    assert.deepEqual(r, { code: 3, why: LINE_SAYS.signedOut(l.host.url) })
    const kept = JSON.parse(fs.readFileSync(path.join(w.config, 'atelier', 'machine.json'), 'utf8'))[l.host.url]
    assert.deepEqual(kept.allowed, [])
    assert.equal(kept.running, undefined)
  } finally { await l.host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('with no key from the host the machine reads nothing and stops, and a session ended at the key stops it', async () => {
  const w = world()
  process.env.XDG_CONFIG_HOME = path.join(w.top, 'config-of-the-stops')
  const run = (host) => holdLine({ host: host.url, session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    say: () => {}, settings: { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20 } })
  const keyless = await machineHost({ key: null })
  try { assert.deepEqual(await run(keyless), { code: 1, why: LINE_SAYS.noKey(keyless.url) }) } finally { await keyless.close() }
  const out = await machineHost({ key: FIXTURE.publicKey })
  out.signOut()
  try { assert.deepEqual(await run(out), { code: 3, why: LINE_SAYS.signedOut(out.url) }) } finally { await out.close() }
  fs.rmSync(w.top, { recursive: true, force: true })
})

/* A terminal a person types at, its input and screen both TTYs unless `tty` is false: `lines` typed after the question,
 * then the input ended when `end`. */
function terminal(lines = [], { end = false, tty = true, screenTty = tty } = {}) {
  const input = Object.assign(new PassThrough(), { isTTY: tty }), screen = Object.assign(new PassThrough(), { isTTY: screenTty })
  let shown = ''
  screen.on('data', (d) => { shown += d })
  return { input, screen, shown: () => shown, type: () => { for (const l of lines) input.write(`${l}\n`); if (end) input.end() } }
}
/* Her act asked at `t`, as atelier connect again asks it at its own terminal. */
const confirmedAt = (t) => (host, signal) => { const asked = keyConfirmedAt(t.input, t.screen)(host, signal); t.type(); return asked }
const nameOf = (url) => new URL(url).host

test('a new key is taken only on the host\'s name typed at a terminal, and another word, an empty line, the end of input, Ctrl-C or no terminal take nothing', async () => {
  const url = 'https://portal.example.com', name = 'portal.example.com'
  const right = terminal([name])
  assert.deepEqual(await confirmedAt(right)(url), { taken: true })
  assert.equal(right.shown(), LINE_SAYS.keyQuestion(name), 'what is about to happen is said before the word is asked')
  assert.deepEqual(await confirmedAt(terminal(['  Portal.Example.COM ']))(url), { taken: true }, 'a host\'s name in other letters is the same name')
  for (const word of ['yes', 'y', 'again', 'portal.example.co'])
    assert.deepEqual(await confirmedAt(terminal([word]))(url), { why: LINE_SAYS.keyOtherWord(name) }, word)
  assert.deepEqual(await confirmedAt(terminal(['']))(url), { why: LINE_SAYS.keyNotConfirmed }, 'an empty line')
  assert.deepEqual(await confirmedAt(terminal([], { end: true }))(url), { why: LINE_SAYS.keyNotConfirmed }, 'the end of input')
  const ac = new AbortController(), waiting = terminal()
  const stopped = confirmedAt(waiting)(url, ac.signal)
  ac.abort()
  assert.deepEqual(await within(stopped, 'the question ended by Ctrl-C'), { why: LINE_SAYS.keyNotConfirmed }, 'Ctrl-C')
  for (const t of [terminal([name], { tty: false }), terminal([name], { screenTty: false })]) {
    assert.deepEqual(await confirmedAt(t)(url), { why: LINE_SAYS.keyNotConfirmed }, 'no terminal on its input or its output')
    assert.equal(t.shown(), '', 'and nothing is asked')
  }
  const q = LINE_SAYS.keyQuestion(name)
  for (const words of [name, 'not the one this computer kept', 'every folder allowed on this computer', 'only if you know why the key changed', 'the system was moved', `type ${name}`])
    assert.ok(q.includes(words), words)
})

/* The fingerprint of the kernel's Ed25519 key `pem` as ssh-keygen -l prints one of a line key's, worked out here apart
 * from the code: SHA256: and the base64 of the sha256 of its ssh blob, no padding. */
function kernelPrint(pem) {
  const raw = Buffer.from(crypto.createPublicKey(pem).export({ format: 'jwk' }).x, 'base64url'), str = (b) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length); return Buffer.concat([n, b]) }
  return `SHA256:${crypto.createHash('sha256').update(Buffer.concat([str(Buffer.from('ssh-ed25519')), str(raw)])).digest('base64').replace(/=+$/, '')}`
}

test('the kernel\'s key is shown by its fingerprint, in the form of a line key\'s, with a sentence to compare it with her approve page, each time a key is taken and never when the one kept is read', async () => {
  const w = world()
  const first = await line(w, { key: OURS_PEM })
  try {
    assert.match(kernelPrint(OURS_PEM), /^SHA256:[A-Za-z0-9+/]{43}$/)
    assert.equal(first.said.filter((t) => t === LINE_SAYS.kernelKey(kernelPrint(OURS_PEM))).length, 1)
    assert.match(LINE_SAYS.kernelKey('SHA256:x'), /approve page/)
  } finally { await first.stop() }
  const later = await line(w, { key: OURS_PEM })
  try {
    assert.equal(later.said.some((t) => t.includes('SHA256:')), false, 'the key kept is not shown again')
  } finally { await later.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a kept entry whose seal does not check never takes the host\'s key by itself: the run ends as for a changed key, and her act at a terminal takes it', async () => {
  const w = world()
  const first = await line(w, { key: OURS_PEM })
  await first.stop()
  const file = path.join(w.config, 'atelier', 'machine.json'), all = JSON.parse(fs.readFileSync(file, 'utf8'))
  all[first.host.url].door = '/elsewhere'
  fs.writeFileSync(file, JSON.stringify(all))
  const broken = await line(w, { key: OURS_PEM, early: true })
  try {
    assert.deepEqual(await within(broken.done, 'the end of the run'), { code: 1, why: LINE_SAYS.keyChanged })
  } finally { await broken.host.close() }
  const taken = await line(w, { key: OURS_PEM, confirmKey: async () => ({ taken: true }) })
  try {
    assert.ok(taken.said.includes(LINE_SAYS.keyTaken))
    assert.equal(keptAt(w, taken.host.url).broken, undefined)
  } finally { await taken.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a key other than the one kept serves nothing and obeys no word until she confirms it at a terminal, which takes it and leaves no folder allowed', async () => {
  const w = world()
  const always = orderOf({ args: allow({ kind: 'always' }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at })
  const first = await line(w, { key: OURS_PEM })
  try {
    await asked(first.host)
    assert.deepEqual(await first.host.send({ word: always }), { n: 3, ok: true })
  } finally { await first.stop() }
  const kept = keptAt(w, first.host.url)
  const changed = await line(w, { expires: '2027-01-12T10:00:00.000Z', early: true })
  try {
    assert.deepEqual(await within(changed.done, 'the end of the run'), { code: 1, why: LINE_SAYS.keyChanged })
    assert.equal(changed.host.opened(), 0, 'no line is held, so nothing is read and no word is obeyed')
    assert.deepEqual(changed.said, [])
  } finally { changed.abort(); await changed.done; await changed.host.close() }
  const declined = await line(w, { expires: '2027-01-12T10:00:00.000Z', early: true, confirmKey: confirmedAt(terminal(['yes'])) })
  try {
    assert.deepEqual(await within(declined.done, 'the end of the run'), { code: 1, why: LINE_SAYS.keyOtherWord(nameOf(declined.host.url)) })
    assert.equal(declined.host.opened(), 0)
    const after = keptAt(w, declined.host.url)
    assert.deepEqual([after.key, after.allowed], [kept.key, kept.allowed], 'the kept key and the folders allowed are as they were')
  } finally { declined.abort(); await declined.done; await declined.host.close() }
  const waiting = terminal()
  const stopped = await line(w, { expires: '2027-01-12T10:00:00.000Z', early: true, confirmKey: confirmedAt(waiting) })
  try {
    for (let i = 0; !waiting.shown() && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    stopped.abort()
    assert.deepEqual(await within(stopped.done, 'the end of the run'), { code: 1, why: LINE_SAYS.keyNotConfirmed }, 'Ctrl-C at the question ends the run unconfirmed')
    assert.deepEqual(keptAt(w, stopped.host.url).allowed, kept.allowed)
  } finally { stopped.abort(); await stopped.done; await stopped.host.close() }
  const again = await line(w, { expires: '2027-01-12T10:00:00.000Z', confirmKey: (host, signal) => confirmedAt(terminal([nameOf(host)]))(host, signal) })
  try {
    assert.deepEqual(again.said.slice(0, 4), [LINE_SAYS.keyTaken, LINE_SAYS.kernelKey(kernelPrint(FIXTURE.publicKey)), LINE_SAYS.waiting, 'Connected to Bayard. Nothing is allowed yet.'])
    assert.equal((await again.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER), 'an allowance under the old key is not carried over')
    await asked(again.host)
    assert.deepEqual(await again.host.send({ word: FIXTURE.order }), { n: 4, ok: true }, 'her answers are checked with the key she took')
  } finally { await again.stop() }
  const later = await line(w, { expires: '2027-01-12T10:00:00.000Z' })
  try {
    assert.equal(later.said.includes(LINE_SAYS.keyTaken), false, 'the key taken is kept')
    assert.equal((await later.host.send({ look: FOLDER })).refused, FOLDER_SAYS.notAllowed(FOLDER))
  } finally { await later.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect again with the key this computer kept asks nothing and leaves every folder allowed as it was', async () => {
  const w = world()
  const always = orderOf({ args: allow({ kind: 'always' }), person: PERSON, privateKey: OURS, at: FIXTURE.order.at })
  const first = await line(w, { key: OURS_PEM })
  try {
    await asked(first.host)
    assert.deepEqual(await first.host.send({ word: always }), { n: 3, ok: true })
  } finally { await first.stop() }
  let questioned = false
  const again = await line(w, { key: OURS_PEM, expires: '2027-01-12T10:00:00.000Z', confirmKey: () => { questioned = true; return { taken: true } } })
  try {
    assert.equal(questioned, false)
    assert.deepEqual(again.said.slice(0, 3), [LINE_SAYS.keySame(nameOf(again.host.url)), LINE_SAYS.waiting, `Connected to Bayard. Allowed: ${FOLDER}.`])
    assert.equal((await again.host.send({ look: FOLDER })).refused, undefined, 'the folder allowed is read as before')
  } finally { await again.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect again compares the system\'s key before anything else and writes nothing: with the key kept every folder allowed and every sealed setting stay as they were, and another key or an entry changed by hand is one to ask her', async () => {
  const w = world()
  const first = await line(w, { key: OURS_PEM })
  await first.stop()
  const host = await machineHost({ key: OURS_PEM }), other = await machineHost({ key: crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString() })
  try {
    for (const url of [host.url, other.url]) {
      changeEntry(url, (e) => Object.assign(e, readState()[first.host.url], { sessionsOffer: { agent: 'Bayard', reads: true } }))
      const g = givingAt({ host: url, person: PERSON, ctx: { system: 'darwin', home: w.home }, door: true, token: () => 'a-run' })
      g.give(FOLDER)
      const run = runGiving({ host: url, person: PERSON, name: 'Ana\'s MacBook', wall: { holds: true }, token: () => 'a-run', did: () => {} })
      assert.ok(run.switchOn() && run.setLevel('always'))
      assert.ok(g.door.open() && g.door.standing({ level: 'always', reach: 'any' }))
    }
    const kept = fs.readFileSync(statePath(), 'utf8')
    assert.equal(await keyAgainIs(host.url, SESSION), 'same')
    assert.equal(await keyAgainIs(other.url, SESSION), 'other', 'another key')
    assert.equal(fs.readFileSync(statePath(), 'utf8'), kept, 'nothing was written')
    assert.deepEqual(readState()[host.url].allowed.map((a) => a.folder), [FOLDER])
    assert.deepEqual([runAt(host.url, PERSON).level, runAt(host.url, PERSON).always, sessionsWordAt(host.url, PERSON).level], ['everything', true, 'always'], 'every sealed setting as it was')
    const edited = JSON.parse(kept)
    edited[host.url].keyFor = 'changed by hand'
    fs.writeFileSync(statePath(), JSON.stringify(edited))
    assert.equal(await keyAgainIs(host.url, SESSION), 'other', 'an entry whose seal does not check')
  } finally { await host.close(); await other.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a door she opened stays open after the run ends, after off and as the next one starts, what she set until atelier connect ends ending with its run, and closes at her close, a sign-in crossed out, another person and another key, never opened by a hand edit', async () => {
  const w = world(), ctx = { system: 'darwin', home: w.home }
  const doorOf = (url) => givingAt({ host: url, person: PERSON, ctx, door: true, token: () => readState()[url]?.running?.token ?? null }).door
  const opened = (url, word) => { changeEntry(url, (e) => { e.sessionsOffer = { agent: 'Bayard', reads: true } }); const d = doorOf(url); assert.ok(d.open()); if (word) assert.ok(d.standing(word)) }
  /* A run that holds the line and never joins, so no joining speaks of the door: → once it holds the line. */
  const holding = async (o = {}) => {
    const l = await line(w, { key: OURS_PEM, early: true, ...o })
    await within((async () => { while (!readState()[l.host.url]?.running) await new Promise((r) => setTimeout(r, 5)) })(), 'the line claimed')
    return { ...l, stop: async () => { l.abort(); const r = await l.done; await l.host.close(); return r } }
  }
  try {
    const first = await holding()
    opened(first.host.url, { level: 'connect', reach: 'any' })
    assert.deepEqual([sessionsWordAt(first.host.url, PERSON).level, sessionsWordAt(first.host.url, PERSON).reach], ['connect', 'any'])
    await first.stop()
    assert.equal(sessionsAt(first.host.url, PERSON).on, true, 'open after the run ended')
    assert.deepEqual([sessionsWordAt(first.host.url, PERSON).level, sessionsWordAt(first.host.url, PERSON).reach], ['ask', 'marked'], 'what lasted until atelier connect ended ended with it')
    const second = await holding()
    assert.equal(sessionsAt(second.host.url, PERSON).on, true, 'open as the next run starts')
    changeEntry(second.host.url, (e) => { e.running.off = e.running.token; e.offAt = new Date().toISOString() })
    assert.deepEqual(await within(second.done, 'the end of the run off ended'), { code: 0 })
    await second.host.close()
    assert.equal(sessionsAt(second.host.url, PERSON).on, true, 'off ends the line and leaves the door as she set it')
    const third = await line(w, { key: OURS_PEM, signedOut: true })
    assert.equal((await within(third.done, 'the end of the line')).code, 3)
    await third.host.close()
    assert.equal(sessionsAt(third.host.url, PERSON).on, false, 'a sign-in crossed out closes it')
    const fourth = await holding()
    opened(fourth.host.url)
    await fourth.stop()
    const other = await holding({ person: 'person:0000000000000000' })
    assert.equal(sessionsAt(other.host.url, PERSON).on, false, 'another person signed in closes it')
    await other.stop()
    const sixth = await holding()
    opened(sixth.host.url)
    assert.ok(doorOf(sixth.host.url).close())
    assert.equal(sessionsAt(sixth.host.url, PERSON).on, false, 'her close at a terminal')
    await sixth.stop()
    const fifth = await holding()
    opened(fifth.host.url)
    await fifth.stop()
    keptCompared(fifth.host.url, crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString(), new Date().toISOString())
    assert.equal(sessionsAt(fifth.host.url, PERSON).on, false, 'another key of the system\'s closes it')
    const edited = JSON.parse(fs.readFileSync(statePath(), 'utf8'))
    edited[sixth.host.url].sessions = { on: true, at: new Date().toISOString() }
    fs.writeFileSync(statePath(), JSON.stringify(edited))
    assert.equal(sessionsAt(sixth.host.url, PERSON).on, false, 'a hand edit never opens it')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('the sentence that stops a changed key says nothing was read and leaves taking the new key to her at a terminal, never as a step to run', () => {
  const s = LINE_SAYS.keyChanged
  assert.match(s, /^The system's key changed since this computer was connected, so nothing was read here and no answer of yours was obeyed\./)
  assert.match(s, /yours to decide, at a terminal on this computer, with atelier connect again, which asks you to confirm\.$/)
  assert.doesNotMatch(s, /If you expect this|connect this computer again|: atelier connect again/)
  assert.doesNotMatch(LINE_SAYS.signedOut('https://portal.example.com'), /connect again/, 'signing in again never points at taking a key')
})

const atelier = atelierRun

test('atelier connect again with no terminal takes nothing and changes nothing, and no option or typed input skips the person at a terminal', async () => {
  const w = world()
  const host = await machineHost({ key: OURS_PEM })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '' }
  const dir = path.join(w.config, 'atelier'), file = path.join(dir, 'machine.json')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'credentials'), JSON.stringify({ [host.url]: { session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } } }), { mode: 0o600 })
  fs.writeFileSync(file, JSON.stringify({ [host.url]: { machine: MACHINE, key: FIXTURE.publicKey, keyFor: `${PERSON} 2027-01-11T10:00:00.000Z`, person: PERSON,
    allowed: [{ folder: FOLDER, kind: 'always', at: FIXTURE.order.at }], seen: {} } }))
  const before = fs.readFileSync(file)
  try {
    const r = await atelier(['connect', 'again', '--host', host.url], env, `${nameOf(host.url)}\n`)
    assert.equal(r.code, 1, r.err)
    assert.equal(r.err.trim(), `atelier connect: ${LINE_SAYS.keyAtTerminal}`)
    for (const skip of ['--yes', '--force']) assert.notEqual((await atelier(['connect', 'again', skip, '--host', host.url], env, `${nameOf(host.url)}\n`)).code, 0, skip)
    assert.deepEqual(fs.readFileSync(file), before, 'the kept key and the folders allowed are untouched')
    assert.equal(host.opened(), 0)
  } finally { await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect holds the line as the person signed in, atelier connect status says so, and atelier connect off ends it', { skip: !MACHINE_SYSTEMS.includes(process.platform) }, async () => {
  const w = world()
  const host = await machineHost({ key: FIXTURE.publicKey })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '', CLAUDE_CONFIG_DIR: w.root, PATH: w.bin }
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'credentials'), JSON.stringify({ [host.url]: { session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: { id: PERSON, name: 'Ana' } } }), { mode: 0o600 })
  const run = atelierSpawn(['connect', '--host', host.url], env)
  let out = ''
  run.stdout.on('data', (d) => { out += d })
  const ended = new Promise((r) => run.on('exit', (code) => r(code)))
  try {
    await host.open()
    host.join()
    assert.deepEqual((await host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000 } })).hello.system, process.platform)
    const status = () => atelierSync(['connect', 'status', '--host', host.url], env).stdout
    for (let i = 0; !/Connected to Bayard/.test(status()) && i < 50; i++) await new Promise((r) => setTimeout(r, 20))
    assert.match(status(), /Connected to Bayard · since/)
    assert.match(status(), /Nothing is allowed\./)
    assert.match(status(), /Your Claude chats: closed\. You open them on your Profile page, under Connected computers, or as atelier connect starts at a terminal\./)
    const off = atelierSync(['connect', 'off', '--host', host.url], env)
    assert.equal(off.status, 0, off.stderr)
    assert.match(off.stdout, /Disconnected: nothing of this machine can be read now\./)
    assert.equal(await ended, 0)
    assert.match(out, /Connected to Bayard\. Nothing is allowed yet\./)
    assert.match(status(), /Not connected: atelier connect is not running here/)
    assert.equal(out.includes(SESSION), false, 'the session is never printed')
  } finally {
    if (run.exitCode === null) run.kill()
    await host.close()
    fs.rmSync(w.top, { recursive: true, force: true })
  }
})

test('atelier connect status says each thing done lately in one bounded line, whatever folder the agent named', async () => {
  const w = world(), url = 'http://127.0.0.1:1'
  const dir = path.join(w.config, 'atelier')
  fs.mkdirSync(dir, { recursive: true })
  const named = `Documents/x${' '.repeat(90)}Allowed:${'z'.repeat(1000)}\x1b[2J`
  fs.writeFileSync(path.join(dir, 'connect.log'), JSON.stringify({ at: FIXTURE.order.at, host: url, did: 'refused', folder: named, why: 'no' }) + '\n')
  try {
    const r = await atelier(['connect', 'status', '--host', url], { ...process.env, ...homeEnv(w), ATELIER_HOST: '' })
    assert.equal(r.code, 0, r.err)
    const row = r.out.split('\n').find((l) => l.includes('refused'))
    assert.ok(row, r.out)
    assert.doesNotMatch(row, /\S {2,}\S/)
    assert.ok(row.length < 600, row)
    assert.equal(r.out.includes('\x1b'), false)
    assert.equal(r.out.split('\n').some((l) => l.trim().startsWith('Allowed:')), false, 'no false line of what is allowed')
  } finally { fs.rmSync(w.top, { recursive: true, force: true }) }
})

const chatsOn = (o = {}) => orderOf({ args: { verb: 'machine-chats', machine: MACHINE, on: true }, person: PERSON, privateKey: OURS, ...o })
const chatsOff = () => orderOf({ args: { verb: 'machine-chats', machine: MACHINE, on: false }, person: PERSON, privateKey: OURS })
const fakeRuns = (w) => (fs.existsSync(w.record) ? fs.readFileSync(w.record, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => !r.version) : [])

/* A folder given always on the machine as her setup at a terminal gives it, read by the running line at its next frame. */
const giveAlways = (l, folder, ctx) => changeEntry(l.host.url, (e) => allowIn(e, { folder, kind: 'always', at: new Date(AT).toISOString() }, ctx))

test('what this computer gives is answered fresh at each ask: the folders allowed now and how, and whether her chats are open', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(await l.host.send({ given: {} }), { n: 2, gives: { allowed: [], chats: false } })
    giveAlways(l, 'Documents/invoices', w.ctx)
    assert.deepEqual(await l.host.send({ word: chatsOn() }), { n: 3, ok: true })
    assert.deepEqual(await l.host.send({ given: {} }), { n: 4, gives: { allowed: [{ folder: 'Documents/invoices', kind: 'always' }], chats: true } })
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('with her chats open and no folder given, the list is empty and a chat named by its id is refused, nothing run', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(await l.host.send({ word: chatsOn() }), { n: 2, ok: true })
    assert.deepEqual(await l.host.send({ chats: {} }), { n: 3, sessions: [], of: 0, more: false })
    assert.deepEqual(await l.host.send({ chatAsk: { session: CHAT, question: 'what did we decide?' } }), { n: 4, refused: CHATS_SAYS.notListed })
    assert.deepEqual(fakeRuns(w), [], 'no copy ran')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her Claude chats are closed until her switch: closed, nothing is listed or asked, and a switch not signed for her, this machine or now is refused', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(await l.host.send({ chats: {} }), { n: 2, refused: CHATS_SAYS.off })
    assert.deepEqual(await l.host.send({ chatAsk: { session: CHAT, question: 'what did we decide?' } }), { n: 3, refused: CHATS_SAYS.off })
    assert.deepEqual(fakeRuns(w), [], 'no copy ran')
    const other = crypto.generateKeyPairSync('ed25519')
    assert.equal((await l.host.send({ word: chatsOn({ privateKey: other.privateKey }) })).refused, WORD_SAYS.unsigned)
    assert.equal((await l.host.send({ word: orderOf({ args: { verb: 'machine-chats', machine: `mc-${'0'.repeat(32)}`, on: true }, person: PERSON, privateKey: OURS }) })).refused, WORD_SAYS.otherMachine)
    assert.equal((await l.host.send({ word: chatsOn({ stamp: { word: 'person:0000000000000000' } }) })).refused, WORD_SAYS.otherPerson)
    l.clock.at = Date.parse('2026-12-12T10:05:00.000Z')
    assert.equal((await l.host.send({ word: chatsOn() })).refused, WORD_SAYS.expired)
    assert.equal((await l.host.send({ chats: {} })).refused, CHATS_SAYS.off, 'still closed')
    assert.equal(l.host.lastReport().chats.on, false)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her switch opens her chats: the list and a question are answered, she is told in one calm line, the row says what was done, and her off closes them at once', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    const on = chatsOn()
    assert.deepEqual(await l.host.send({ word: on }), { n: 2, ok: true })
    assert.equal(l.said.at(-1), LINE_SAYS.chatsOn('Bayard'))
    assert.equal((await l.host.send({ word: on })).refused, WORD_SAYS.seen, 'the same press is never obeyed twice')
    assert.equal((await l.host.reportWhere((r) => r.chats?.on === true)).chats.at, new Date(AT + 30_000).toISOString())
    giveAlways(l, 'code', w.ctx)
    const listed = await l.host.send({ chats: {} })
    assert.deepEqual(listed.sessions.map((s) => [s.id, s.project, s.title]), [[CHAT, 'code/halden-site', 'Plan the launch of the Halden site']])
    assert.equal(l.said.at(-1), LINE_SAYS.chatsListed('Bayard'))
    const before = fs.readFileSync(w.chatFile)
    const answer = await l.host.send({ chatAsk: { session: CHAT, question: 'what did we decide?' } })
    assert.deepEqual(answer, { n: 5, answer: 'We decided to launch on Friday.', hidden: 0, project: 'code/halden-site' })
    assert.deepEqual(fs.readFileSync(w.chatFile), before)
    assert.equal(l.said.at(-1), 'Bayard asked your Claude chat in code/halden-site a question: a copy of it answered, and the chat itself is unchanged.')
    const lately = (await l.host.reportWhere((r) => r.lately.some((x) => x.did === 'chat-asked'))).lately
    assert.deepEqual(lately.slice(0, 2).map(({ did, folder }) => ({ did, folder })), [{ did: 'chat-asked', folder: 'code/halden-site' }, { did: 'chats-listed', folder: undefined }])
    assert.equal(JSON.stringify(lately).includes('what did we decide'), false, 'never the question')
    assert.equal(JSON.stringify(lately).includes('Friday'), false, 'never the answer')
    assert.deepEqual(await l.host.send({ word: chatsOff() }), { n: 6, ok: true })
    assert.equal(l.said.at(-1), LINE_SAYS.chatsOff)
    assert.equal((await l.host.send({ chats: {} })).refused, CHATS_SAYS.off)
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('a chat listed while its folder is allowed once is refused as not listed when the ask comes once that allowance has ended, nothing run', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(await l.host.send({ word: chatsOn() }), { n: 2, ok: true })
    changeEntry(l.host.url, (e) => allowIn(e, { folder: 'code', kind: 'once', at: new Date(AT).toISOString(), ask: ASK, until: AT + 3_600_000 }, w.ctx))
    assert.deepEqual((await l.host.send({ chats: {} })).sessions.map((s) => s.id), [CHAT], 'listed while allowed once')
    assert.deepEqual(await l.host.send({ over: ASK }), { n: 4, ok: true })
    assert.equal((await l.host.send({ chatAsk: { session: CHAT, question: 'what did we decide?' } })).refused, CHATS_SAYS.notListed)
    assert.deepEqual(fakeRuns(w), [], 'no copy ran')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('her chats opened in one run stay open as given in the next run until she closes them, while a run signed in as another person starts closed', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(await l.host.send({ word: chatsOn() }), { n: 2, ok: true })
    assert.equal(l.said.at(-1), LINE_SAYS.chatsOn('Bayard'))
    assert.match(LINE_SAYS.chatsOn('Bayard'), /until you switch them off\.$/)
  } finally { await l.stop() }
  const next = await line(w, { key: OURS_PEM })
  try {
    assert.deepEqual(next.joined.hello.on, ['chats'], 'a new run, as after a restart, finds them open')
    assert.ok(Array.isArray((await next.host.send({ chats: {} })).sessions))
    await next.host.send({ word: chatsOff() })
  } finally { await next.stop() }
  const closed = await line(w, { key: OURS_PEM })
  try { assert.deepEqual(closed.joined.hello.on, [], 'closed by her, closed in the next run too') } finally { await closed.stop() }
  const file = path.join(w.config, 'atelier', 'machine.json'), kept = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const e of Object.values(kept)) e.chats = { on: true, at: FIXTURE.order.at }
  fs.writeFileSync(file, JSON.stringify(kept))
  const someone = await line(w, { key: OURS_PEM, person: 'person:0000000000000000' })
  try {
    assert.deepEqual(someone.joined.hello.on, [])
    assert.equal((await someone.host.send({ chats: {} })).refused, CHATS_SAYS.off)
  } finally { await someone.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})

test('atelier connect chats off closes her chats at once, also for a running atelier connect, and atelier connect status says whether they are open', async () => {
  const w = world()
  fakeClaude(w)
  const l = await line(w, { key: OURS_PEM })
  const env = { ...process.env, ...homeEnv(w), ATELIER_HOST: '' }
  const cli = (...args) => atelierSync(['connect', ...args, '--host', l.host.url], env)
  try {
    await l.host.send({ word: chatsOn() })
    fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
    assert.match(cli('status').stdout, /Your Claude chats: open, since /)
    const off = cli('chats', 'off')
    assert.equal(off.status, 0, off.stderr)
    assert.match(off.stdout, /Your Claude chats on this computer are closed: your agent can no longer see them or ask them\./)
    assert.equal((await l.host.send({ chats: {} })).refused, CHATS_SAYS.off, 'the running line lists nothing')
    assert.match(cli('status').stdout, /Your Claude chats: closed\./)
    assert.match(cli('chats', 'off').stdout, /Your Claude chats on this computer were not open\./)
    assert.notEqual(cli('chats', 'on').status, 0, 'only her switch on her page opens them')
  } finally { await l.stop(); fs.rmSync(w.top, { recursive: true, force: true }) }
})
