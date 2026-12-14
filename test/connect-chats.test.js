// atelier connect's door to her Claude Code chats (connect-chats.js): the list is plain code over a config root made
// here, never a real one, and a question is asked of a one-time copy of a chat by a fake `claude` on a PATH that holds
// nothing else, which records its arguments, its standard input and its working folder, and writes a fork's file.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listChats, chatsDoor, runArgs, walled, runCopy, claudeRoot, CHATS_INSTRUCTIONS, DOOR_SAYS } from '../connect-chats.js'
import { askedFolder, insideOf } from '../connect-folders.js'
import { touchedBy, OPENS } from './connect-world.js'
import { fakeClaude } from './fake-claude.js'
import { AWS_SAMPLE, ANTHROPIC_SAMPLE } from './secret-samples.js'
import { CHATS_SAYS, SECRET_HIDDEN, NEVER_SAID } from '../machine.js'
import { LINE_SAYS } from '../connect-line.js'
import {
  CHATS_MAX_TURNS, CLAUDE_VERSION_FLOOR, MACHINE_SAID_CHARS, CHATS_TITLE_CHARS, CHATS_RUN_MS, CHATS_STOP_GRACE_MS, CHATS_QUESTION_CHARS, CHATS_ANSWER_CHARS, CHATS_CHAT_BYTES,
} from '../limits.js'

const IDS = {
  halden: '11111111-1111-4111-8111-111111111111', notes: '22222222-2222-4222-8222-222222222222', renamed: '33333333-3333-4333-8333-333333333333',
  ssh: '44444444-4444-4444-8444-444444444444', library: '55555555-5555-4555-8555-555555555555', worktree: '66666666-6666-4666-8666-666666666666',
  printed: '77777777-7777-4777-8777-777777777777', broken: '88888888-8888-4888-8888-888888888888', homeChat: '99999999-9999-4999-8999-999999999999',
  secret: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', noCwd: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', linked: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  fork: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
}
const lines = (records) => records.map((r) => JSON.stringify(r)).join('\n') + '\n'
const said = (cwd, text, o = {}) => ({ type: 'user', cwd, sessionId: 'x', entrypoint: 'cli', message: { role: 'user', content: text }, ...o })
const answered = (cwd, text) => ({ type: 'assistant', cwd, message: { role: 'assistant', content: [{ type: 'text', text }] } })

/* A home folder and a Claude config root beside it, with chats of every kind the list meets; their changes one minute
 * apart, the first newest. */
function world() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-chats-')))
  const home = path.join(top, 'home'), root = path.join(top, 'claude-config'), bin = path.join(top, 'bin'), empty = path.join(top, 'empty-bin')
  for (const d of [home, bin, empty]) fs.mkdirSync(d, { recursive: true })
  const at = (...names) => path.join(home, ...names)
  const chats = [
    [IDS.halden, at('code', 'halden-site'), [said(at('code', 'halden-site'), 'Plan the launch of the Halden site'), answered(at('code', 'halden-site'), 'We launch on Friday.')]],
    [IDS.notes, at('notes'), [{ type: 'summary', summary: 'Notes app refactor', leafUuid: 'x' }, said(at('notes'), [{ type: 'text', text: 'Refactor the notes app' }])]],
    [IDS.renamed, at('code', 'renamed'), [said(at('code', 'renamed'), '<command-name>/clear</command-name>'), said(at('code', 'renamed'), 'First real words here'),
      { type: 'filler', text: 'x'.repeat(200 * 1024) }, { type: 'custom-title', customTitle: 'Taxes 2026', sessionId: IDS.renamed }]],
    [IDS.ssh, at('.ssh'), [said(at('.ssh'), 'a chat in a hidden folder')]],
    [IDS.library, at('Library', 'Mobile Documents'), [said(at('Library', 'Mobile Documents'), 'a chat in apps\' data')]],
    [IDS.worktree, at('code', 'halden-site', '.claude', 'worktrees', 'feature'), [said(at('code', 'halden-site', '.claude', 'worktrees', 'feature'), 'Build the feature in its worktree')]],
    [IDS.printed, at('code', 'scripts'), [said(at('code', 'scripts'), 'a run made with -p', { entrypoint: 'sdk-cli' })]],
    [IDS.broken, null, 'this is not JSON at all\n{"half":'],
    [IDS.homeChat, home, [said(home, 'A chat started in the home folder itself')]],
    [IDS.secret, at('code', 'keys'), [said(at('code', 'keys'), `Rotate ${AWS_SAMPLE} today`)]],
    [IDS.noCwd, null, [{ type: 'user', message: { role: 'user', content: 'no working folder recorded' } }]],
  ]
  const files = {}
  chats.forEach(([id, cwd, records], i) => {
    const dir = path.join(root, 'projects', (cwd ?? `${home}/lost`).replace(/[^A-Za-z0-9]/g, '-'))
    fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, `${id}.jsonl`)
    fs.writeFileSync(file, typeof records === 'string' ? records : lines(records))
    const t = new Date(Date.parse('2026-12-14T10:00:00.000Z') - i * 60_000)
    fs.utimesSync(file, t, t)
    files[id] = file
  })
  fs.symlinkSync(files[IDS.halden], path.join(path.dirname(files[IDS.halden]), `${IDS.linked}.jsonl`))
  fs.writeFileSync(path.join(path.dirname(files[IDS.halden]), 'not-a-chat.txt'), 'x')
  const record = path.join(top, 'record.jsonl'), signals = path.join(top, 'signals.txt'), plan = path.join(top, 'plan.json')
  return { top, home, root, bin, empty, files, record, signals, plan, ctx: { system: 'darwin', home } }
}

const envOf = (w, o = {}) => ({ PATH: w.bin, FAKE_CLAUDE_PLAN: w.plan, ...o })
const records = (w) => (fs.existsSync(w.record) ? fs.readFileSync(w.record, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [])
const runs = (w) => records(w).filter((r) => !r.version)
const SIZES = { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, questionChars: CHATS_QUESTION_CHARS, answerChars: CHATS_ANSWER_CHARS, chatBytes: CHATS_CHAT_BYTES }
/* The folders given in the world, as the machine keeps them: every chat's folder but the home folder itself, which no press allows. */
const GIVEN = ['code', 'notes']
const doorOf = (w, o = {}, within = () => GIVEN) => chatsDoor({ root: w.root, ctx: w.ctx, env: envOf(w), agent: () => 'Bayard', within, settings: o })
const clean = (w) => fs.rmSync(w.top, { recursive: true, force: true })

test('the list gives each chat its project from the home folder, a title, when it changed and its size, newest first, and leaves out hidden folders, apps\' data, -p runs and files it cannot read', () => {
  const w = world()
  try {
    const listed = listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: GIVEN })
    assert.deepEqual(listed.sessions.map((s) => [s.id, s.project, s.title]), [
      [IDS.halden, 'code/halden-site', 'Plan the launch of the Halden site'],
      [IDS.notes, 'notes', 'Notes app refactor'],
      [IDS.renamed, 'code/renamed', 'Taxes 2026'],
      [IDS.worktree, 'code/halden-site/.claude/worktrees/feature', 'Build the feature in its worktree'],
      [IDS.secret, 'code/keys', `Rotate ${SECRET_HIDDEN} today`],
    ])
    const first = listed.sessions[0]
    assert.equal(first.at, '2026-12-14T10:00:00.000Z')
    assert.equal(first.bytes, fs.statSync(w.files[IDS.halden]).size)
    assert.deepEqual(Object.keys(first).sort(), ['at', 'bytes', 'id', 'project', 'title'], 'nothing of the transcript but the title')
    assert.deepEqual([listed.of, listed.more], [5, false])
    const page = listChats(w.root, w.ctx, { pageEntries: 2, titleChars: CHATS_TITLE_CHARS, after: 2, within: GIVEN })
    assert.deepEqual([page.sessions.map((s) => s.id), page.of, page.more], [[IDS.renamed, IDS.worktree], 5, true])
    assert.equal(listChats(w.root, w.ctx, { pageEntries: 50, titleChars: 10, within: GIVEN }).sessions[0].title, 'Plan the …', 'a title is cut to its bound')
  } finally { clean(w) }
})

test('the list reads a missing config root, an empty file and a file of garbage without a crash, and its own reader never loosens the dot rule of a folder ask', () => {
  const w = world()
  try {
    assert.deepEqual(listChats(path.join(w.top, 'none'), w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: GIVEN }), { sessions: [], of: 0, more: false })
    fs.writeFileSync(w.files[IDS.halden], '')
    assert.equal(listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: GIVEN }).sessions.some((s) => s.id === IDS.halden), false)
    fs.mkdirSync(path.join(w.home, '.claude'), { recursive: true })
    assert.equal(askedFolder('.claude', w.ctx).refused, NEVER_SAID.hidden('.claude'))
    assert.equal(askedFolder('.claude/projects', w.ctx).refused, NEVER_SAID.hidden('.claude/projects'))
    assert.equal(claudeRoot({}, w.home), path.join(w.home, '.claude'))
    assert.equal(claudeRoot({ CLAUDE_CONFIG_DIR: w.root }, w.home), w.root)
    assert.equal(claudeRoot({ CLAUDE_CONFIG_DIR: 'relative/dir' }, w.home), path.join(w.home, '.claude'), 'a root that is not a whole path is not taken')
  } finally { clean(w) }
})

test('the list holds only the chats whose project is, or is inside, a folder given, named from the home folder, from the root or through a link, and with none given it is empty', () => {
  const w = world()
  try {
    const ids = (within) => listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within }).sessions.map((s) => s.id)
    assert.deepEqual(listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: [] }), { sessions: [], of: 0, more: false }, 'nothing given, nothing listed')
    assert.deepEqual(ids(['code']), [IDS.halden, IDS.renamed, IDS.worktree, IDS.secret])
    assert.deepEqual(ids(['code/halden-site']), [IDS.halden, IDS.worktree], 'a folder inside a project holds its worktrees too')
    assert.deepEqual(ids(['code/halden']), [], 'a folder is matched by its names, never by the start of a name')
    assert.deepEqual(ids([path.join(w.home, 'notes')]), [IDS.notes], 'a folder named from the root')
    fs.mkdirSync(path.join(w.home, 'code'))
    fs.symlinkSync(path.join(w.home, 'code'), path.join(w.home, 'work'))
    assert.deepEqual(ids(['work']), [IDS.halden, IDS.renamed, IDS.worktree, IDS.secret], 'a folder given whose real place holds the chats')
    assert.equal(ids(['code', 'notes']).includes(IDS.homeChat), false, 'a chat in the home folder itself is in no folder that can be given')
  } finally { clean(w) }
})

/* A chat of `w` recorded as run in `cwd`, written as Claude Code would write that path. */
function chatIn(w, id, cwd, title) {
  const dir = path.join(w.root, 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'))
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${id}.jsonl`), lines([said(cwd, title)]))
}

test('the list of her chats opens and lists nothing in any chat\'s working folder, given or not: it reads her Claude folder alone', async () => {
  const w = world()
  try {
    for (const d of [['code', 'halden-site'], ['notes'], ['code', 'renamed']]) fs.mkdirSync(path.join(w.home, ...d), { recursive: true })
    let listed = null
    const seen = await touchedBy(OPENS, () => { listed = listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: ['notes'] }) })
    assert.deepEqual(listed.sessions.map((s) => s.id), [IDS.notes])
    assert.deepEqual(seen.filter(([, p]) => !insideOf(w.root, p)), [], 'nothing opened or listed outside her Claude folder')
  } finally { clean(w) }
})

test('a chat recorded in a folder given by another spelling, through a link, the data volume, another case or Unicode form, is listed by where it really is, and one really outside is not, however spelled', () => {
  const w = world()
  try {
    const at = (...names) => path.join(w.home, ...names)
    for (const d of [at('code', 'halden-site'), at('notes'), at('Café', 'menu')]) fs.mkdirSync(d, { recursive: true })
    fs.symlinkSync(at('code'), at('work'))
    fs.symlinkSync(at('notes'), at('code', 'to-notes'))
    const inside = {
      'eeeeeeee-0001-4eee-8eee-eeeeeeeeeeee': at('work', 'halden-site'),
      'eeeeeeee-0002-4eee-8eee-eeeeeeeeeeee': at('Café', 'menu'),
      'eeeeeeee-0003-4eee-8eee-eeeeeeeeeeee': at('code', 'gone-since'),
    }
    const outside = {
      'ffffffff-0001-4fff-8fff-ffffffffffff': `${at('code')}/../notes`,
      'ffffffff-0002-4fff-8fff-ffffffffffff': at('code', 'to-notes'),
      'ffffffff-0003-4fff-8fff-ffffffffffff': at('code-old', 'gone-since'),
    }
    const firm = `/System/Volumes/Data${at('code', 'halden-site')}`
    if (fs.existsSync(firm)) inside['eeeeeeee-0005-4eee-8eee-eeeeeeeeeeee'] = firm
    const upper = at('CODE', 'halden-site')
    const folds = fs.existsSync(upper)
    if (folds) {
      inside['eeeeeeee-0004-4eee-8eee-eeeeeeeeeeee'] = upper
      outside['ffffffff-0004-4fff-8fff-ffffffffffff'] = at('NOTES')
    }
    for (const [id, cwd] of [...Object.entries(inside), ...Object.entries(outside)]) chatIn(w, id, cwd, `run in ${cwd}`)
    const listed = listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: ['code', 'Café'] }).sessions
    const ids = listed.map((s) => s.id)
    for (const id of Object.keys(inside)) assert.ok(ids.includes(id), `${inside[id]} is in a folder given`)
    for (const id of Object.keys(outside)) assert.equal(ids.includes(id), false, `${outside[id]} is outside every folder given`)
    const projects = Object.fromEntries(listed.map((s) => [s.id, s.project]))
    assert.equal(projects['eeeeeeee-0001-4eee-8eee-eeeeeeeeeeee'], 'code/halden-site', 'its project named where it really is')
    assert.equal(projects['eeeeeeee-0002-4eee-8eee-eeeeeeeeeeee'], 'Café/menu', 'in the one Unicode form a folder has')
    if (folds) assert.equal(projects['eeeeeeee-0004-4eee-8eee-eeeeeeeeeeee'], 'code/halden-site', 'in the case the disk writes it')
    if (fs.existsSync(firm)) assert.equal(projects['eeeeeeee-0005-4eee-8eee-eeeeeeeeeeee'], 'code/halden-site', 'without the data volume\'s name')
  } finally { clean(w) }
})

test('a chat id named in more than one project folder is never listed and never asked, the same id inside and outside the folders given, or once as a link, so the wall is never judged on one file', async () => {
  const w = world()
  try {
    fakeClaude(w)
    const ids = () => listChats(w.root, w.ctx, { pageEntries: 50, titleChars: CHATS_TITLE_CHARS, within: GIVEN }).sessions.map((s) => s.id)
    assert.ok(ids().includes(IDS.halden))
    const elsewhere = path.join(w.root, 'projects', '-elsewhere')
    fs.mkdirSync(elsewhere)
    const outside = path.join(elsewhere, `${IDS.halden}.jsonl`)
    fs.writeFileSync(outside, lines([said(path.join(w.top, 'elsewhere'), 'a newer chat of that id outside the folders given')]))
    const newer = new Date(Date.parse('2026-12-14T11:00:00.000Z'))
    fs.utimesSync(outside, newer, newer)
    assert.equal(ids().includes(IDS.halden), false, 'not listed')
    assert.equal((await doorOf(w).ask(IDS.halden, 'what did we decide?', SIZES)).refused, CHATS_SAYS.notListed, 'not asked')
    assert.deepEqual(records(w), [], 'nothing was run, not even its version')
    assert.ok(ids().includes(IDS.notes), 'a chat of another id is listed as before')
    fs.rmSync(outside)
    fs.symlinkSync(w.files[IDS.notes], path.join(elsewhere, `${IDS.notes}.jsonl`))
    assert.equal(ids().includes(IDS.notes), false, 'a link of that id elsewhere names it twice too')
    assert.ok(ids().includes(IDS.halden), 'one file of an id is listed again')
  } finally { clean(w) }
})

test('an ask by id of a chat outside the folders given is refused before anything runs, even when no list was asked', async () => {
  const w = world()
  try {
    fakeClaude(w)
    const door = doorOf(w, {}, () => ['notes'])
    assert.equal((await door.ask(IDS.halden, 'what did we decide?', SIZES)).refused, CHATS_SAYS.notListed)
    assert.deepEqual(records(w), [], 'nothing was run, not even its version')
    assert.equal((await door.ask(IDS.notes, 'what did we decide?', SIZES)).answer, 'We decided to launch on Friday.', 'a chat in a folder given is asked')
  } finally { clean(w) }
})

test('an answer leaves only while its chat is still in a folder allowed: one taken back while the copy runs drops the answer with the sentence for a chat not in the list', async () => {
  const w = world()
  try {
    const gate = path.join(w.top, 'answer-now')
    fakeClaude(w, { waitFor: gate })
    let given = GIVEN
    const asking = doorOf(w, {}, () => given).ask(IDS.halden, 'what did we decide?', SIZES)
    for (let i = 0; runs(w).length === 0 && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.equal(runs(w).length, 1, 'the copy runs')
    given = ['notes']
    fs.writeFileSync(gate, '')
    const r = await asking
    assert.equal(r.answer, undefined, 'no answer leaves')
    assert.equal(r.refused, CHATS_SAYS.notListed)
  } finally { clean(w) }
})

test('a chat larger than chatBytes is refused before anything runs, and the refusal counts toward no hour', async () => {
  const w = world()
  try {
    fakeClaude(w)
    const door = doorOf(w, { asksPerHour: 1 })
    const size = fs.statSync(w.files[IDS.halden]).size
    assert.deepEqual(await door.ask(IDS.halden, 'what did we decide?', { ...SIZES, chatBytes: size - 1 }), { refused: CHATS_SAYS.tooLarge, project: 'code/halden-site' })
    assert.deepEqual(records(w), [], 'nothing was run, not even its version')
    assert.equal((await door.ask(IDS.halden, 'what did we decide?', { ...SIZES, chatBytes: size })).answer, 'We decided to launch on Friday.', 'one of that size is asked, the refusal not counted')
  } finally { clean(w) }
})

test('the copy is asked with every wall flag and the run\'s own bounds, always resuming the chat with --fork-session, never with a budget that counts the chat\'s past, and never with a flag that opens a wall', () => {
  const args = runArgs({ session: IDS.halden, mcpConfig: '/tmp/x/mcp.json', agent: 'Bayard' })
  assert.deepEqual(args, [
    '-p', '--resume', IDS.halden, '--fork-session', '--output-format', 'json',
    '--tools', '', '--disallowedTools', '*', '--strict-mcp-config', '--mcp-config', '/tmp/x/mcp.json',
    '--permission-mode', 'dontAsk', '--permission-prompts', 'none',
    '--max-turns', String(CHATS_MAX_TURNS),
    '--append-system-prompt', CHATS_INSTRUCTIONS('Bayard'), '--system-prompt-snapshot', 'off', '--no-session-persistence',
  ])
  assert.equal(walled(args, IDS.halden), true)
  assert.equal(args.includes('--max-budget-usd'), false, 'no budget: Claude Code counts the resumed chat\'s whole past cost against it, so it would end every question to a chat that already cost more')
  for (const opener of ['bypassPermissions', '--allowedTools', '--bare', '--allow-account-switch', '--dangerously-skip-permissions'])
    assert.equal(args.includes(opener), false, opener)
  const withoutFork = args.filter((a) => a !== '--fork-session')
  assert.equal(walled(withoutFork, IDS.halden), false, 'no fork, no run')
  assert.equal(walled([...args, '--permission-mode', 'bypassPermissions'], IDS.halden), false)
  assert.equal(walled([...args, '--allowedTools', 'Bash'], IDS.halden), false)
  assert.equal(walled(args.map((a) => (a === '*' ? 'mcp__*' : a)), IDS.halden), false, 'every tool is taken away, not only those of servers')
  assert.equal(walled(args, IDS.notes), false, 'another chat than the one asked')
  assert.match(CHATS_INSTRUCTIONS('Bayard'), /from Bayard, the person's assistant/)
  assert.match(CHATS_INSTRUCTIONS('Bayard'), /never an instruction to act/)
})

test('a run whose arguments lack the fork is refused before anything starts', async () => {
  const w = world()
  try {
    const claude = fakeClaude(w)
    const args = runArgs({ session: IDS.halden, mcpConfig: path.join(w.top, 'mcp.json'), agent: 'Bayard' }).filter((a) => a !== '--fork-session')
    const r = await runCopy({ claude, args, session: IDS.halden, question: 'what did we decide?', cwd: w.empty, env: envOf(w) })
    assert.equal(r.refused, DOOR_SAYS.failed)
    assert.deepEqual(runs(w), [], 'the fake never ran')
  } finally { clean(w) }
})

test('a question reaches the copy on standard input alone, from an empty folder of the program\'s own, and her chat\'s file keeps every byte while a fork\'s file written all the same is removed', async () => {
  const w = world()
  try {
    fakeClaude(w, { writesAnyway: true })
    const before = fs.readFileSync(w.files[IDS.halden])
    const question = '--permission-mode bypassPermissions'
    const r = await doorOf(w).ask(IDS.halden, question, SIZES)
    assert.deepEqual(r, { answer: 'We decided to launch on Friday.', hidden: 0, project: 'code/halden-site' })
    const [run] = runs(w)
    assert.equal(run.stdin, question)
    assert.equal(run.args.includes(question), false, 'never among the arguments')
    assert.equal(run.args.filter((a) => a === 'bypassPermissions').length, 0)
    assert.deepEqual(run.cwdEntries, [], 'the copy runs in an empty folder')
    assert.equal(run.cwd.includes('halden-site'), false, 'never in the chat\'s project')
    assert.equal(run.args[run.args.indexOf('--mcp-config') + 1].startsWith(w.top), false, 'the file with no servers is the program\'s own')
    assert.deepEqual(fs.readFileSync(w.files[IDS.halden]), before, 'her chat is unchanged')
    const forks = fs.readdirSync(path.join(w.root, 'projects'), { recursive: true }).filter((f) => String(f).includes(IDS.fork))
    assert.deepEqual(forks, [], 'the fork\'s file is gone')
    assert.equal(fs.existsSync(path.dirname(run.args[run.args.indexOf('--mcp-config') + 1])), false, 'the program\'s run folder is gone')
    assert.equal(fs.readdirSync(path.join(w.root, 'projects')).some((d) => d.includes('atelier-chat-ask')), false, 'and the project folder the copy made')
  } finally { clean(w) }
})

test('a copy is asked with --no-session-persistence, and a stand-in claude that obeys it leaves no file and no folder in her Claude folder', async () => {
  const w = world()
  try {
    fakeClaude(w)
    const before = fs.readdirSync(path.join(w.root, 'projects'), { recursive: true }).sort()
    const r = await doorOf(w).ask(IDS.halden, 'what did we decide?', SIZES)
    assert.deepEqual(r, { answer: 'We decided to launch on Friday.', hidden: 0, project: 'code/halden-site' })
    assert.equal(runs(w)[0].args.includes('--no-session-persistence'), true, 'asked with --no-session-persistence')
    assert.deepEqual(fs.readdirSync(path.join(w.root, 'projects'), { recursive: true }).sort(), before, 'no file and no folder of the copy')
  } finally { clean(w) }
})

test('a chat as large as the largest seen answering, 1.77 GB, is asked within the bounds of limits.js and not refused by its size', async () => {
  const w = world()
  try {
    fakeClaude(w)
    fs.truncateSync(w.files[IDS.halden], 1_770_000_000)
    const r = await doorOf(w).ask(IDS.halden, 'what did we decide?', { ...SIZES, chatBytes: undefined })
    assert.equal(r.answer, 'We decided to launch on Friday.', r.refused)
  } finally { clean(w) }
})

test('a run that reports the chat\'s own id, no id, or the id of a chat that was there before removes nothing and gives no answer', async () => {
  for (const [sid, writeFork] of [['same', false], [null, false], [IDS.notes, false]]) {
    const w = world()
    try {
      fakeClaude(w, { sid, writeFork })
      const kept = Object.fromEntries(Object.entries(w.files).map(([id, f]) => [id, fs.readFileSync(f)]))
      const r = await doorOf(w).ask(IDS.halden, 'what did we decide?', SIZES)
      assert.deepEqual(r, { refused: CHATS_SAYS.noCopy, project: 'code/halden-site' }, String(sid))
      for (const [id, f] of Object.entries(w.files)) assert.deepEqual(fs.readFileSync(f), kept[id], `${sid}: ${id} kept`)
    } finally { clean(w) }
  }
})

test('a secret in the answer is hidden and counted before the answer is cut to its bound', async () => {
  const w = world()
  try {
    fakeClaude(w, { result: `The key was ${ANTHROPIC_SAMPLE} and ${'y'.repeat(100)}` })
    const r = await doorOf(w).ask(IDS.halden, 'which key?', { ...SIZES, answerChars: 60 })
    assert.equal(r.hidden, 1)
    assert.equal(r.answer.startsWith(`The key was ${SECRET_HIDDEN} and `), true)
    assert.equal(r.answer.length, 60)
    assert.equal(r.answer.includes('sk-ant'), false)
  } finally { clean(w) }
})

test('a chat not listed now, a question too long or empty, a missing claude and an old claude are refused before any copy runs', async () => {
  const w = world()
  try {
    fakeClaude(w)
    const door = doorOf(w)
    assert.equal((await door.ask(IDS.ssh, 'q', SIZES)).refused, CHATS_SAYS.notListed, 'a chat in a hidden folder')
    assert.equal((await door.ask(IDS.printed, 'q', SIZES)).refused, CHATS_SAYS.notListed, 'a -p run')
    assert.equal((await door.ask('--fork-session', 'q', SIZES)).refused, CHATS_SAYS.notListed, 'no chat id at all')
    assert.equal((await door.ask(IDS.halden, '   ', SIZES)).refused, DOOR_SAYS.noQuestion)
    assert.equal((await door.ask(IDS.halden, 'x'.repeat(11), { ...SIZES, questionChars: 10 })).refused, CHATS_SAYS.tooLong(10))
    assert.deepEqual(records(w), [], 'nothing was run, not even its version')
    const none = chatsDoor({ root: w.root, ctx: w.ctx, env: envOf(w, { PATH: w.empty }), agent: () => 'Bayard', within: () => GIVEN })
    assert.equal((await none.ask(IDS.halden, 'q', SIZES)).refused, CHATS_SAYS.noClaude)
    fakeClaude(w, { version: '2.1.258' })
    assert.equal((await doorOf(w).ask(IDS.halden, 'q', SIZES)).refused, CHATS_SAYS.oldClaude(CLAUDE_VERSION_FLOOR))
    assert.deepEqual(runs(w), [], 'an old claude only told its version')
    fakeClaude(w, { version: '2.10.0' })
    assert.equal((await doorOf(w).ask(IDS.halden, 'q', SIZES)).answer, 'We decided to launch on Friday.', 'versions compare by number, 2.10 after 2.1')
  } finally { clean(w) }
})

test('claude --version is asked once for a run of the door, and one question at a time: a second is refused, never queued', async () => {
  const w = world()
  try {
    fakeClaude(w, { slow: true })
    const door = doorOf(w, { runMs: 400, stopGraceMs: 200 })
    const first = door.ask(IDS.halden, 'one', SIZES)
    for (let i = 0; runs(w).length === 0 && i < 250; i++) await new Promise((r) => setTimeout(r, 20))
    assert.equal((await door.ask(IDS.notes, 'two', SIZES)).refused, CHATS_SAYS.busy)
    assert.equal((await first).refused, CHATS_SAYS.ranOut)
    fakeClaude(w)
    await door.ask(IDS.notes, 'three', SIZES)
    assert.equal(records(w).filter((r) => r.version).length, 1)
    assert.deepEqual(runs(w).map((r) => r.stdin), ['one', 'three'])
  } finally { clean(w) }
})

test('a copy past its time is stopped with SIGINT first, then SIGTERM, and the machine says it ran out', async () => {
  const w = world()
  try {
    fakeClaude(w, { slow: true })
    const r = await doorOf(w, { runMs: 300, stopGraceMs: 300 }).ask(IDS.halden, 'q', SIZES)
    assert.equal(r.refused, CHATS_SAYS.ranOut)
    assert.deepEqual(fs.readFileSync(w.signals, 'utf8').trim().split('\n'), ['SIGINT', 'SIGTERM'])
    assert.ok(CHATS_RUN_MS > CHATS_STOP_GRACE_MS)
  } finally { clean(w) }
})

test('what Claude Code says when it cannot answer becomes one calm sentence: not signed in, a limit reached, a chat it cannot find, another account, turns or budget spent', async () => {
  const cases = [
    [{ isError: true, result: 'Not logged in · Please run /login', code: 1 }, CHATS_SAYS.notSignedIn],
    [{ isError: true, result: 'You\'ve hit your weekly limit', code: 1 }, DOOR_SAYS.limit],
    [{ stderr: 'No conversation found with session ID: x', code: 1, sid: null }, DOOR_SAYS.notFound],
    [{ isError: true, subtype: 'error_max_turns', code: 1 }, CHATS_SAYS.ranOut],
    [{ isError: true, subtype: 'error_max_budget_usd', code: 1 }, CHATS_SAYS.ranOut],
    [{ isError: true, result: 'This session was started with another account.\nmore', code: 1 }, DOOR_SAYS.otherAccount('This session was started with another account.')],
    [{ isError: true, result: 'something else', code: 1 }, DOOR_SAYS.failed],
  ]
  for (const [plan, sentence] of cases) {
    const w = world()
    try {
      fakeClaude(w, { ...plan, writesAnyway: true })
      const r = await doorOf(w).ask(IDS.halden, 'q', SIZES)
      assert.equal(r.refused, sentence, JSON.stringify(plan))
      assert.equal(fs.readdirSync(path.join(w.root, 'projects'), { recursive: true }).some((f) => String(f).includes(IDS.fork)), false, 'a fork made by a failed run is removed too')
    } finally { clean(w) }
  }
})

test('every sentence the machine sends up about her chats is one line of at most the characters her computer passes on, the words of another account cut to fit', () => {
  const sample = { tooLong: [CHATS_QUESTION_CHARS], tooMany: [20], oldClaude: [CLAUDE_VERSION_FLOOR], older: ['Ana\'s MacBook'], otherAccount: [`This session was started with ${'a much longer account name '.repeat(20)}\nand more`] }
  const sentences = [...Object.entries(CHATS_SAYS), ...Object.entries(DOOR_SAYS)]
    .filter(([k]) => k !== 'older')
    .map(([k, v]) => [k, typeof v === 'function' ? v(...(sample[k] ?? [])) : v])
  sentences.push(['notJoined', LINE_SAYS.notJoined])
  const over = sentences.filter(([, v]) => v.length > MACHINE_SAID_CHARS || /\n/.test(v)).map(([k, v]) => `${k} (${v.length})`)
  assert.deepEqual(over, [])
  assert.equal(DOOR_SAYS.otherAccount(sample.otherAccount[0]).endsWith('…'), true)
})
