// machine-run.js and the run's part of machine.js are the CLI's copy of the core's contract for a command run on her
// machine (contract/machine-run.ts, contract/machine.ts): every value below is the contract's own, taken from its test,
// so a copy that drifts is red here. Then her press on a run, checked by checkRun before anything runs, each refusal in
// the contract's order with its own sentence.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import {
  runClass, runGiven, readsOnly, runDigest, runKindDigest, isRunKind, RUN_KINDS_MOST, RUN_KIND_CHARS, runRefusedSaid, checkRun, REFUSED, ALWAYS_ASKS, ASKED_BY_WORD, WALL_CANNOT, READS, RUN_SHELL, RUN_OWN_PLACES, RUN_SAYS, RUN_ASKS_SAID, RUN_REFUSED_SAYS, WORD_SAYS,
  RUN_ASK_ID, RUN_LEVELS, RUN_LEVEL_START, PAGE_RUN_LEVELS, RUN_ANSWERS, RUN_BY, RUN_ASKS_WHYS, RUN_CANS, RUN_DIDS, MACHINE_CANS, MACHINE_CANNOTS, MACHINE_CANNOT_SAYS, MACHINE_DIDS, cutToLine,
} from '../machine.js'
import { orderOf } from './connect-host.js'

const HOME = ['', 'Users', 'ana'].join('/')
const MOST = 1000
const AT = { system: 'darwin', home: HOME, given: ['Documents', '/Volumes/Photos/2025'], folder: 'Documents', most: MOST }
const classOf = (command, at = {}) => runClass(command, { ...AT, ...at })
const ASK = `ra-${'cd'.repeat(16)}`

test('the run\'s ids, levels, answers, who let it run, why it asks, the abilities and the lines of what was done are the contract\'s', () => {
  assert.equal(RUN_ASK_ID.source, '^ra-[0-9a-f]{8}(?:[0-9a-f]{24})?$')
  assert.deepEqual([[...RUN_LEVELS], RUN_LEVEL_START, [...PAGE_RUN_LEVELS], [...RUN_ANSWERS], [...RUN_BY]], [['ask', 'kind', 'everything', 'unwalled'], 'ask', ['ask', 'kind'], ['once', 'kind', 'declined'], ['press', 'level', 'here']])
  assert.deepEqual([...RUN_ASKS_WHYS], ['deletes', 'writes', 'sends', 'installs', 'script', 'claude', 'runsAnother', 'changes', 'notGiven', 'signs', 'env', 'path'])
  assert.deepEqual([[...MACHINE_CANS], [...RUN_CANS], [...MACHINE_CANNOTS]], [['chats', 'run', 'run-here', 'door', 'task', 'one-ask', 'own-word', 'run-unwalled', 'run-whole'], ['run', 'run-here'], ['run']], 'the order the contract and this copy meet in')
  assert.deepEqual([...RUN_DIDS], ['run-asked', 'ran', 'run-declined', 'run-unanswered', 'run-refused', 'run-stopped'])
  const runFrom = MACHINE_DIDS.indexOf(RUN_DIDS[0])
  assert.deepEqual(MACHINE_DIDS.slice(runFrom, runFrom + RUN_DIDS.length), [...RUN_DIDS])
  assert.deepEqual(RUN_SHELL, { darwin: ['/bin/sh', '-c'] })
  assert.deepEqual(RUN_OWN_PLACES, { darwin: ['~/.atelier', '~/.config/atelier'] })
  for (const table of [REFUSED, ALWAYS_ASKS, ASKED_BY_WORD, WALL_CANNOT, READS]) assert.deepEqual(Object.keys(table), ['darwin'])
  assert.deepEqual(JSON.parse(JSON.stringify(WALL_CANNOT)), { darwin: { git: null, pip3: ['install'], brew: null, npm: null, npx: null, pnpm: null, yarn: null, pipx: null, cargo: null, go: null, uv: null,
    uvx: null, port: null, mas: null, conda: null, composer: null } })
  assert.deepEqual(Object.keys(ASKED_BY_WORD.darwin), ['find', 'man', 'git'])
  assert.equal(RUN_REFUSED_SAYS.walled('git'), 'git cannot do its work inside the wall on her computer: a task for a new Claude Code session there can, where she switched tasks on; tell her so')
})

test('the programs that only read are the contract\'s, and a command only reads where it is a plain kind of one in a folder she gave, never by an option that writes or runs, a sign or the empty folder', () => {
  assert.deepEqual(READS, { darwin: ['ls', 'cat', 'head', 'tail', 'wc', 'stat', 'du', 'df', 'pwd', 'whoami', 'basename', 'dirname', 'realpath', 'readlink', 'cut', 'tr', 'nl', 'column', 'cmp',
    'grep', 'egrep', 'fgrep', 'find', 'which', 'uname', 'sw_vers', 'md5', 'hexdump'] })
  const reads = (command, at = {}) => readsOnly(classOf(command, at), { ...AT, ...at })
  for (const command of ['ls', 'cat notes.txt', 'grep -rn total invoices', 'find . -name invoice.pdf', 'LS']) assert.equal(reads(command), true, command)
  for (const command of ['find . -delete', 'find . -execdir ls', 'find . -ok ls', 'sort -o out.txt notes.txt', 'uniq a b', 'xxd -r a b', 'git status', 'less notes.txt', 'cat2 x', 'ls | sh',
    'ls > x', 'cat ~/Desktop/x', 'rm x'])
    assert.equal(reads(command), false, command)
  assert.equal(reads('ls', { folder: null }), false)
  assert.deepEqual(classOf('ls', { folder: 'Downloads' }), { refused: 'folder' })
})

test('a command is classed as the contract classes it: refused by group, place or shape, always asked by its reason, or a plain kind, and on no other system than darwin', () => {
  for (const [command, said] of [
    ['ls', { kind: 'ls' }], ['df -h', { kind: 'df -h' }], ['LS -la', { kind: 'ls -la' }], ['git status', { refused: 'walled', word: 'git' }], ['git push', { refused: 'walled', word: 'git' }], ['pip3 install six', { refused: 'walled', word: 'pip3' }], ['pip3 list', { asks: 'installs' }],
    ['find . -delete', { asks: 'deletes' }], ['find . -name invoice.pdf', { kind: 'find .' }], ['man -P cat ls', { asks: 'runsAnother' }], ['rm notes.txt', { asks: 'deletes' }],
    ['python3.11 x.py', { asks: 'script' }], ['claude -p hi', { asks: 'claude' }], ['ls $(echo x)', { asks: 'signs' }], ['X=1 ls', { asks: 'env' }], ['/bin/ls', { asks: 'path' }],
    ['ls ~/Downloads', { asks: 'notGiven' }], ['sort -o/tmp/x notes.txt', { asks: 'notGiven' }], ['cat sudo.txt', { kind: 'cat sudo.txt' }],
    ['sudo ls', { refused: 'admin', word: 'sudo' }], ['s\\udo ls', { refused: 'admin', word: 'sudo' }], ['grep security notes.txt', { refused: 'passwords', word: 'security' }],
    ['ls|osascript', { refused: 'scripting', word: 'osascript' }], ['sudo2 ls', { refused: 'admin', word: 'sudo' }], ['cat ~/.ssh/id_x', { refused: 'hidden' }],
    ['cat ~/.atelier/session', { refused: 'own' }], ['cat ~/Documents/../.atelier/x', { refused: 'own' }], ['ls ~/library/mail', { refused: 'apps' }], ['ls /', { refused: 'wide' }],
    ['ls ../../..', { refused: 'wide' }], ['ls\nsudo ls', { refused: 'unseen' }], ['', { refused: 'empty' }], [`ls ${'a'.repeat(MOST)}`, { refused: 'size' }]])
    assert.deepEqual(classOf(command), said, JSON.stringify(command))
  assert.deepEqual(classOf('ls', { folder: 'Downloads' }), { refused: 'folder' })
  assert.deepEqual(classOf('ls invoices/x', { folder: null }), { asks: 'notGiven' })
  assert.deepEqual(classOf('cat /opt/conf/atelier/credentials', { own: ['/opt/conf/atelier'] }), { refused: 'own' })
  for (const system of ['win32', 'linux', '__proto__', undefined]) assert.deepEqual(classOf('ls', { system }), { refused: 'system' }, String(system))
})

test('the digest her press names is the contract\'s, pinned, and every sentence of a run is the contract\'s and fits one line', () => {
  assert.equal(runDigest(ASK, 'Documents', 'df -h'), '0835cb54ba66e5700a38ce1be14ff9ecfdaf60ff8ae391fe3057255c28b16630')
  assert.equal(runDigest(ASK, '~/Documents/', 'df -h'), runDigest(ASK, 'Documents', 'df -h'))
  assert.equal(runDigest(ASK, null, 'df -h'), crypto.createHash('sha256').update(`machine-run\n${ASK}\n\ndf -h`).digest('hex'))
  assert.equal(runDigest(ASK, 'Documents/../x', 'df -h'), null)
  assert.equal(RUN_SAYS.noWall, "commands do not run on that computer: it cannot keep a command away from her passwords, keys and atelier's own files; tell her so, with no link")
  assert.deepEqual(MACHINE_CANNOT_SAYS, { run: RUN_SAYS.noWall })
  assert.equal(RUN_ASKS_SAID.deletes, 'deletes, overwrites or changes files: always asked')
  assert.equal(runRefusedSaid({ refused: 'admin', word: 'sudo' }), "sudo is never run there: it acts as the computer's administrator")
  assert.deepEqual(Object.keys(RUN_SAYS), ['off', 'onlyPrimary', 'noWarrant', 'busy', 'tooMany', 'asked', 'unanswered', 'declined', 'stopped', 'timeout', 'cut', 'alwaysAsks', 'noWall', 'raise', 'otherCommand', 'notWaiting', 'notHere'])
  for (const said of [...Object.values(RUN_SAYS), ...Object.values(RUN_ASKS_SAID), ...Object.values(RUN_REFUSED_SAYS).map((f) => f('osascript'))]) assert.equal(cutToLine(said), said)
})

test('the digest of a kind her page takes back, the shape of a kind and the bounds of the kinds kept are the contract\'s, pinned', () => {
  assert.deepEqual(['ls', 'cat notes.txt'].map(runKindDigest), ['c28fb8d319f82279dc2c45fcd5555e7bb2fdfe06f1f9d7d5df050f741905c91e', '49df40c7b4471892e554007ea771fdadd3307156ca38e88b51c4f3158c241896'])
  assert.deepEqual([RUN_KINDS_MOST, RUN_KIND_CHARS], [50, 200])
  assert.deepEqual(['ls', 'wc -l', 'cat notes.txt', 'LS', 'ls  -la', 'ls -la x', 'ls|sh', '', `cat ${'x'.repeat(RUN_KIND_CHARS)}`, 7].map(isRunKind), [true, true, true, false, false, false, false, false, false, false])
})

/* Her press on the run ask `ask`, as the kernel signs it with `privateKey`. */
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519')
const PERSON = 'person:1a2b3c4d5e6f7a8b', MACHINE = `mc-${'ab'.repeat(16)}`, AT_ISO = '2026-12-17T10:00:00.000Z'
const held = { id: ASK, folder: 'Documents', command: 'df -h' }
const pressOf = ({ args = {}, ...o } = {}) => orderOf({ args: { verb: 'machine-run', machine: MACHINE, ask: ASK, answer: 'once', commandDigest: runDigest(ASK, 'Documents', 'df -h'), ...args }, person: PERSON, privateKey, at: AT_ISO, ...o })
const ctxOf = (o = {}) => ({ key: publicKey, person: PERSON, machine: MACHINE, asks: new Map([[ASK, held]]), seen: () => false, now: Date.parse(AT_ISO) + 1000, marginMs: 120_000,
  classOf: (command, folder) => classOf(command, { folder }), here: true, ...o })

test('her press on a run is obeyed only once every check the contract lists passed, in its order, each refusal its own sentence', () => {
  const good = pressOf(), passed = checkRun(good, ctxOf())
  assert.equal(passed.why, undefined)
  assert.equal(passed.ask, held)
  assert.equal(passed.until, Date.parse(good.stamp.expires) + 120_000)
  const other = crypto.generateKeyPairSync('ed25519')
  const refusals = [
    ['signed by another key than the kernel\'s kept', pressOf({ privateKey: other.privateKey }), ctxOf(), WORD_SAYS.unsigned],
    ['its body changed after signing', { ...good, body: good.body.replace('once', 'kind') }, ctxOf(), WORD_SAYS.otherBody],
    ['another verb', pressOf({ args: { verb: 'machine-allow' } }), ctxOf(), WORD_SAYS.notARun],
    ['Don\'t run never checked as a run', pressOf({ args: { answer: 'declined' } }), ctxOf(), WORD_SAYS.notARun],
    ['asked by another person', pressOf({ stamp: { word: 'person:0000000000000000' } }), ctxOf(), WORD_SAYS.otherPerson],
    ['for another machine', pressOf({ args: { machine: `mc-${'0'.repeat(32)}` } }), ctxOf(), WORD_SAYS.otherMachine],
    ['an ask not held', good, ctxOf({ asks: new Map() }), RUN_SAYS.notWaiting],
    ['another command\'s digest', pressOf({ args: { commandDigest: runDigest(ASK, 'Documents', 'df  -h') } }), ctxOf(), RUN_SAYS.otherCommand],
    ['another folder\'s digest', pressOf({ args: { commandDigest: runDigest(ASK, null, 'df -h') } }), ctxOf(), RUN_SAYS.otherCommand],
    ['expired', good, ctxOf({ now: passed.until }), WORD_SAYS.expired],
    ['seen before', good, ctxOf({ seen: (id) => id === good.id }), WORD_SAYS.seen],
    ['the command refused when classed again', good, ctxOf({ classOf: () => ({ refused: 'folder' }) }), RUN_REFUSED_SAYS.folder()],
    ['a kind for a command always asked', pressOf({ args: { answer: 'kind' } }), ctxOf({ classOf: () => ({ asks: 'deletes' }) }), RUN_SAYS.alwaysAsks],
    ['a kind where this machine\'s own word does not count', pressOf({ args: { answer: 'kind' } }), ctxOf({ here: false }), RUN_SAYS.notHere],
  ]
  for (const [what, order, ctx, why] of refusals) assert.equal(checkRun(order, ctx).why, why, what)
  assert.equal(checkRun(pressOf({ args: { answer: 'kind' } }), ctxOf()).why, undefined, 'a kind of a plain command where its own word counts')
  assert.equal(checkRun(good, ctxOf({ here: false })).why, undefined, 'once is obeyed where its own word does not count: her signed press is the wall')
  assert.equal(checkRun(pressOf({ privateKey: other.privateKey, args: { machine: `mc-${'0'.repeat(32)}` } }), ctxOf()).why, WORD_SAYS.unsigned, 'the signature first')
  assert.equal(checkRun(pressOf({ args: { commandDigest: 'e'.repeat(64) } }), ctxOf({ now: passed.until })).why, RUN_SAYS.otherCommand, 'the digest before the time')
})

test("her whole computer given lifts the folder list, the refused programs and the asking at the no-wall level alone, and atelier's own places stay refused", () => {
  const at = { system: 'darwin', home: '/Users/ana', given: ['Documents/invoices'], folder: 'Projects/site', own: ['/Users/ana/.config/atelier'], most: 1000, unwalled: true }
  const whole = { ...at, whole: true }
  assert.deepEqual(runClass('ls', at), { refused: 'folder' })
  assert.deepEqual(runClass('cat .env', { ...at, folder: 'Documents/invoices' }), { refused: 'hidden' })
  assert.equal('refused' in runClass('ls', whole), false)
  assert.equal('refused' in runClass('cat .env', whole), false)
  assert.equal('refused' in runClass('git commit -m "a word"', whole), false)
  assert.equal(runClass('security find-generic-password', at).refused !== undefined || runClass('security find-generic-password', { ...at, folder: 'Documents/invoices' }).refused !== undefined, true)
  assert.equal('refused' in runClass('security find-generic-password', whole), false)
  assert.deepEqual(runClass('cat /Users/ana/.config/atelier/connect.json', whole), { refused: 'own' })
  const ground = { pressed: false, level: 'unwalled', kinds: [], reads: true, writes: true, network: false }
  const deletes = runClass('rm notes.txt', whole)
  assert.deepEqual(deletes, { asks: 'deletes' })
  assert.equal(runGiven(deletes, whole, ground), null)
  assert.deepEqual(runGiven(deletes, whole, { ...ground, whole: true }), { write: true, network: true, unwalled: true })
  for (const level of ['ask', 'kind', 'everything']) assert.equal(runGiven(deletes, whole, { ...ground, level, whole: true }), null, level)
  assert.equal(runGiven(runClass('cat /Users/ana/.config/atelier/connect.json', whole), whole, { ...ground, whole: true }), null)
})
