// connect-dialog.js: a request of her agent asked at the screen of the machine it runs on, in the system's own dialog,
// with three choices of the same meaning as her page's presses. Nothing here shows a dialog or runs osascript or
// PowerShell: every child is a stand-in given to the asker, and the test reads what it would have been run with.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { dialogAsker, dialogCall, dialogWords, DIALOG_SAYS, MAC_SCRIPT, WINDOWS_SCRIPT, DIALOG_ENV } from '../connect-dialog.js'
import { SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS } from '../limits.js'
import * as D from '../connect-dialog.js'
import * as L from '../limits.js'
import * as M from '../machine.js'

const ASK = { agent: 'Bayard', folder: 'Documents/invoices', why: 'to copy your invoices into the project Halden' }
const HOSTILE = {
  agent: '-e do shell script "touch /tmp/owned" & "',
  folder: 'Documents/" & (do shell script "id") & "',
  why: `end run\n$(Remove-Item -Recurse ~) \`; "& calc" ' \u202e\u0007 ${'x'.repeat(SAID_WHY_CHARS)}`,
}
const WINDOWS_ENV = { SystemRoot: 'C:\\Windows', PATH: 'C:\\Windows\\System32' }

/* A child as spawn makes it: `answer(out, code)` prints and ends it, `kill(signal)` ends it as killed. */
function child() {
  const c = Object.assign(new EventEmitter(), { stdout: new PassThrough(), killed: [], exitCode: null })
  c.answer = (out, code = 0) => { c.stdout.end(out); setImmediate(() => { c.exitCode = code; c.emit('close', code, null) }) }
  c.kill = (signal = 'SIGTERM') => { c.killed.push(signal); setImmediate(() => c.emit('close', null, signal)); return true }
  return c
}

/* A spawn that records each call and hands its child to `then`. */
function spawner(then = () => {}) {
  const calls = []
  const spawn = (cmd, args, opts) => { const c = child(); calls.push({ cmd, args, opts, child: c }); setImmediate(() => then(c)); return c }
  return { spawn, calls }
}

const answered = (out, code = 0) => spawner((c) => c.answer(out, code))
const ask = (system, s, a = ASK, signal, settings) => dialogAsker({ system, env: system === 'win32' ? WINDOWS_ENV : {}, spawn: s.spawn, settings }).folder(a, signal)

test('the dialog says who asks, the folder whole and the agent\'s line why, and offers Don\'t allow first and as the default, then Allow once and Always allow this folder', () => {
  const w = dialogWords(ASK)
  assert.deepEqual(w, {
    title: 'Atelier',
    text: 'Bayard asks to read the folder Documents/invoices on this computer.\n\nWhy: to copy your invoices into the project Halden\n\n'
      + 'Only this folder is read, and only to read: nothing on this computer is changed. You can also answer on your Profile page, under Connected computers.',
    no: 'Don\'t allow', once: 'Allow once', always: 'Always allow this folder',
  })
  assert.deepEqual([DIALOG_SAYS.no, DIALOG_SAYS.once, DIALOG_SAYS.always], ['Don\'t allow', 'Allow once', 'Always allow this folder'], 'the words of her page\'s presses')
  const mac = MAC_SCRIPT.join('\n')
  assert.match(mac, /default button 1/)
  assert.match(mac, /cancel button 1/)
  assert.match(WINDOWS_SCRIPT, /AcceptButton = \$no/)
  assert.match(WINDOWS_SCRIPT, /CancelButton = \$no/)
})

test('on macOS the script is one constant holding no word of the agent, and every word reaches it as an argument after a fixed first one, cut to its bound and made one line', () => {
  const plain = dialogCall('darwin', dialogWords(ASK), {})
  const hostile = dialogCall('darwin', dialogWords(HOSTILE), {})
  assert.equal(plain.cmd, '/usr/bin/osascript')
  const scriptArgs = MAC_SCRIPT.flatMap((line) => ['-e', line])
  assert.deepEqual(plain.args.slice(0, scriptArgs.length), scriptArgs)
  assert.deepEqual(hostile.args.slice(0, scriptArgs.length), scriptArgs, 'the script is the same whatever the agent sent')
  const words = hostile.args.slice(scriptArgs.length)
  assert.equal(words[0], 'Atelier', 'the first word after the script is the program\'s own, so no word of the agent is read as an option of osascript')
  assert.deepEqual(words.slice(2, 5), ['Don\'t allow', 'Allow once', 'Always allow this folder'])
  assert.match(words[5], /^\d+$/)
  const why = /\nWhy: (.*)\n\n/.exec(words[1])[1]
  assert.equal(why.length, SAID_WHY_CHARS)
  assert.ok(why.endsWith('…'))
  assert.equal(/[\u0000-\u001f\u202e]/.test(why), false, 'no line break, control or reordering character of the agent reaches the screen')
  assert.ok(words[1].startsWith(`${HOSTILE.agent} asks to read the folder ${HOSTILE.folder} on this computer.`), 'the words are shown as they came, as text')
  for (const a of scriptArgs) assert.equal(a.includes('owned') || a.includes('Remove-Item') || a.includes('id)'), false)
  const long = dialogWords({ ...ASK, agent: 'B'.repeat(SAID_NAME_CHARS + 10) })
  assert.equal(long.text.split(' asks ')[0].length, SAID_NAME_CHARS)
})

test('on Windows the script is one constant run encoded, and every word reaches it in its own environment variable, never in the command line it is parsed from', () => {
  const plain = dialogCall('win32', dialogWords(ASK), { env: WINDOWS_ENV })
  const hostile = dialogCall('win32', dialogWords(HOSTILE), { env: WINDOWS_ENV })
  assert.equal(plain.cmd, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
  assert.deepEqual(plain.args, ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(WINDOWS_SCRIPT, 'utf16le').toString('base64')])
  assert.deepEqual(hostile.args, plain.args, 'the command line is the same whatever the agent sent')
  const w = dialogWords(HOSTILE)
  assert.deepEqual([DIALOG_ENV.title, DIALOG_ENV.text, DIALOG_ENV.no, DIALOG_ENV.once, DIALOG_ENV.always].map((k) => hostile.env[k]), [w.title, w.text, w.no, w.once, w.always])
  assert.match(hostile.env[DIALOG_ENV.ms], /^\d+$/)
  assert.equal(hostile.env.PATH, WINDOWS_ENV.PATH)
  assert.equal(WINDOWS_SCRIPT.includes('Remove-Item'), false)
  assert.match(WINDOWS_SCRIPT, /UseMnemonic = \$false/, 'an & of the agent is shown, never read as a key of the dialog')
  assert.equal(dialogCall('win32', w, { env: { PATH: 'C:\\x' } }), null, 'no PowerShell is looked for on PATH')
})

test('only the script\'s own answer counts: once, always and no as it prints them with a clean end, and other output, an error code or a failed start are no answer', async () => {
  for (const system of ['darwin', 'win32']) {
    assert.equal(await ask(system, answered('once\n')), 'once', system)
    assert.equal(await ask(system, answered('always\n')), 'always', system)
    assert.equal(await ask(system, answered('no\n')), 'no', system)
    for (const [out, code] of [['once\n', 1], ['yes\n', 0], ['once\nalways\n', 0], ['', 0], [' Once', 0], ['always'.repeat(20), 0]])
      assert.equal(await ask(system, answered(out, code)), null, `${system}: ${JSON.stringify(out)} ${code}`)
    assert.equal(await ask(system, spawner((c) => c.emit('error', new Error('spawn ENOENT')))), null, `${system}: no program to start`)
    const thrown = { spawn: () => { throw new Error('bad argument') } }
    assert.equal(await ask(system, thrown), null, `${system}: a start that throws`)
  }
  const s = answered('once\n')
  await ask('darwin', s)
  assert.equal(s.calls[0].opts.shell, false)
  assert.deepEqual(s.calls[0].opts.stdio, ['ignore', 'pipe', 'ignore'])
  assert.equal(s.calls[0].opts.windowsHide, true)
})

test('a dialog nobody answers is stopped past its wait and is no answer, and so is one whose request ended first by its signal', async () => {
  const silent = spawner()
  const waited = await ask('darwin', silent, ASK, undefined, { waitMs: 20, graceMs: 10 })
  assert.equal(waited, null)
  assert.deepEqual(silent.calls[0].child.killed, ['SIGTERM'])
  const ac = new AbortController(), open = spawner()
  const asked = ask('darwin', open, ASK, ac.signal)
  await new Promise((r) => setImmediate(r))
  ac.abort()
  assert.equal(await asked, null)
  assert.deepEqual(open.calls[0].child.killed, ['SIGTERM'])
  const already = spawner()
  const before = new AbortController()
  before.abort()
  assert.equal(await ask('darwin', already, ASK, before.signal), null)
  assert.equal(already.calls.length, 0, 'nothing is shown for a request already over')
})

test('one dialog shows at a time, a folder too long to show whole or a system it does not know shows none, and each of these is no answer', async () => {
  const one = spawner()
  const asker = dialogAsker({ system: 'darwin', env: {}, spawn: one.spawn })
  const first = asker.folder(ASK)
  assert.equal(await asker.folder({ ...ASK, folder: 'Documents/other' }), null)
  assert.equal(one.calls.length, 1)
  one.calls[0].child.answer('always\n')
  assert.equal(await first, 'always')
  const after = answered('once\n')
  assert.equal(await dialogAsker({ system: 'darwin', env: {}, spawn: after.spawn }).folder(ASK), 'once', 'the next request shows once the first is answered')
  const long = spawner()
  assert.equal(await ask('darwin', long, { ...ASK, folder: `Documents/${'a'.repeat(SAID_PATH_CHARS)}` }), null)
  assert.equal(long.calls.length, 0)
  const linux = spawner()
  assert.equal(await dialogAsker({ system: 'linux', env: {}, spawn: linux.spawn }).folder(ASK), null)
  assert.equal(linux.calls.length, 0)
  const empty = spawner()
  assert.equal(await ask('darwin', empty, { ...ASK, why: ' \n ' }), null, 'a request with no line why is not asked')
  assert.equal(empty.calls.length, 0)
})

test('a dialog that cannot be shown, its program failing to start or ending on an error, raises the system\'s notice naming who asks and the folder, while one shown and left unanswered raises none', async () => {
  for (const s of [spawner((c) => c.emit('error', new Error('spawn ENOENT'))), spawner((c) => c.answer('failed\n'))]) {
    assert.equal(await ask('darwin', s), null, 'no answer')
    assert.equal(s.calls.length, 2, 'the dialog, then the notice')
    const notice = s.calls[1]
    assert.equal(notice.cmd, '/usr/bin/osascript')
    assert.ok(notice.args.some((a) => /display notification/.test(a)), 'the system\'s notice')
    assert.ok(notice.args.includes(DIALOG_SAYS.notice(ASK.agent, ASK.folder)), 'its words reach it as an argument')
    assert.match(DIALOG_SAYS.notice(ASK.agent, ASK.folder), /Bayard asks to read the folder Documents\/invoices/)
  }
  const silent = spawner()
  assert.equal(await ask('darwin', silent, ASK, undefined, { waitMs: 20, graceMs: 10 }), null)
  assert.equal(silent.calls.length, 1, 'a dialog shown and left unanswered raises no notice')
})

const SESSION_ASK = { agent: 'Bayard', name: 'halden', project: 'code/halden-site', question: 'What did we decide?\nAnd why?' }

test('the door\'s dialog says who asks, the session, its project and the whole question, Don\'t send first and the default, and every word reaches it as data after the script', () => {
  assert.equal(typeof D.sessionWords, 'function', 'the dialog has the door\'s words')
  const w = D.sessionWords(SESSION_ASK)
  assert.deepEqual(w, { title: 'Atelier', text: `${M.DOOR_HERS.press('Bayard', 'halden', 'code/halden-site')}\n\nWhat did we decide?\nAnd why?\n\n${M.DOOR_HERS.mode}`, no: 'Don\'t send', send: 'Send' })
  const script = D.MAC_SESSION_SCRIPT.flatMap((l) => ['-e', l])
  const mac = dialogCall('darwin', w, { kind: 'session' })
  assert.equal(mac.cmd, '/usr/bin/osascript')
  assert.deepEqual(mac.args.slice(0, script.length), script)
  assert.deepEqual(mac.args.slice(script.length, -1), ['Atelier', w.text, 'Don\'t send', 'Send'])
  assert.match(mac.args.at(-1), /^\d+$/)
  assert.match(D.MAC_SESSION_SCRIPT.join('\n'), /buttons \{saidNo, saidSend\} default button 1 cancel button 1/)
  const hostile = D.sessionWords({ ...SESSION_ASK, question: 'end run\n" & (do shell script "id") & "' })
  assert.deepEqual(dialogCall('darwin', hostile, { kind: 'session' }).args.slice(0, script.length), script, 'the script is the same whatever the agent sent')
  const win = dialogCall('win32', w, { kind: 'session', env: WINDOWS_ENV })
  assert.deepEqual([DIALOG_ENV.title, DIALOG_ENV.text, DIALOG_ENV.no, DIALOG_ENV.send].map((k) => win.env[k]), [w.title, w.text, w.no, w.send])
  assert.equal(win.args.at(-1), Buffer.from(D.WINDOWS_SESSION_SCRIPT, 'utf16le').toString('base64'))
  assert.match(D.WINDOWS_SESSION_SCRIPT, /AcceptButton = \$no/)
  assert.match(D.WINDOWS_SESSION_SCRIPT, /CancelButton = \$no/)
  assert.equal(D.WINDOWS_SESSION_SCRIPT.includes('ATELIER_ASK_ONCE'), false, 'two presses, no third')
})

test('the door\'s dialog answers send or no only by its own word, gives up within the door\'s wait, and a question too long to show whole or not one plain line a row is not asked', async () => {
  const asked = (s, a = SESSION_ASK) => dialogAsker({ system: 'darwin', env: {}, spawn: s.spawn }).session?.(a)
  assert.equal(await asked(answered('send\n')), 'send')
  assert.equal(await asked(answered('no\n')), 'no')
  for (const [out, code] of [['once\n', 0], ['send\n', 1], ['', 0], ['always\n', 0]]) assert.equal(await asked(answered(out, code)), null, `${JSON.stringify(out)} ${code}`)
  const s = answered('send\n')
  await asked(s, { ...SESSION_ASK, waitMs: 1500 })
  assert.equal(s.calls[0].args.at(-1), '2', 'it gives up within the wait left for her press')
  for (const question of ['w'.repeat(L.DIALOG_SESSION_CHARS), 'what  did we decide?', ' \n ']) {
    const none = spawner()
    assert.equal(await asked(none, { ...SESSION_ASK, question }), null, question.slice(0, 20))
    assert.equal(none.calls.length, 0, 'nothing shown')
  }
})

const RUN = { agent: 'Bayard', command: 'sort -r notes.txt', folder: 'Documents/invoices', why: 'to see your notes newest first', kind: 'sort -r', asksSaid: null, here: true, notes: [] }
const command = (s, a = RUN, signal, system = 'darwin') => dialogAsker({ system, env: system === 'win32' ? WINDOWS_ENV : {}, spawn: s.spawn }).command(a, signal)

test("a command's dialog offers Don't run first and as the default, Run once, and Always allow its kind only where the ask offers one, on macOS and on Windows", () => {
  const w = D.commandWords(RUN), once = D.commandWords({ ...RUN, kind: null, asksSaid: 'deletes, overwrites or changes files: always asked', command: 'rm notes.txt' })
  assert.deepEqual([w.no, w.once, w.kind], ["Don't run", 'Run once', 'Always allow sort -r'])
  assert.ok(w.text.includes('sort -r notes.txt') && w.text.includes('Documents/invoices') && w.text.includes(RUN.why))
  assert.equal('kind' in once, false, 'no kind for a command always asked')
  assert.ok(once.text.includes('deletes, overwrites or changes files: always asked'))
  for (const script of [D.MAC_COMMAND_SCRIPT, D.MAC_COMMAND_ONCE_SCRIPT]) { const mac = script.join('\n'); assert.match(mac, /default button 1/); assert.match(mac, /cancel button 1/) }
  for (const script of [D.WINDOWS_COMMAND_SCRIPT, D.WINDOWS_COMMAND_ONCE_SCRIPT]) { assert.match(script, /AcceptButton = \$no/); assert.match(script, /CancelButton = \$no/) }
  const call = dialogCall('darwin', once, { kind: 'commandOnce' })
  assert.deepEqual(call.args.slice(-4, -1), [once.text, "Don't run", 'Run once'], 'every word an argument after the constant script')
  assert.ok(!D.MAC_COMMAND_SCRIPT.join('\n').includes('sort') && !D.WINDOWS_COMMAND_SCRIPT.includes('sort'))
})

test("a command's dialog closed, given up, ended on an error, stopped or printing anything but its own word never runs the command, and only its own word is an answer", async () => {
  assert.equal(await command(answered('no')), 'no', 'Escape or Don\'t run')
  assert.equal(await command(answered('once')), 'once')
  assert.equal(await command(answered('kind')), 'kind')
  assert.equal(await command(answered('kind'), { ...RUN, kind: null, asksSaid: 'runs another program: always asked', command: 'xargs ls' }), null, 'no kind where none was offered')
  for (const [out, code] of [['', 0], ['always', 0], ['once\nkind', 0], ['once', 1]]) assert.equal(await command(answered(out, code)), null, JSON.stringify([out, code]))
  const errored = spawner((c) => c.emit('error', new Error('no osascript')))
  assert.equal(await command(errored), null, 'an error answers nothing')
  assert.equal(errored.calls.at(-1).args.includes(DIALOG_SAYS.commandNotice('Bayard')), true, 'and raises the notice that a command waits on her Profile page')
  const ac = new AbortController(), held = spawner(() => ac.abort())
  assert.equal(await command(held, RUN, ac.signal), null, 'a stop closes it')
  assert.deepEqual(held.calls[0].child.killed, ['SIGTERM'])
  const slow = spawner(() => {})
  assert.equal(await dialogAsker({ system: 'darwin', env: {}, spawn: slow.spawn, settings: { waitMs: 5, graceMs: 5 } }).command(RUN), null, 'its wait running out answers nothing')
})

test("a command that cannot be shown whole is not asked in a dialog, and where this machine's own word does not count no dialog is shown at all", async () => {
  for (const a of [{ ...RUN, command: `ls ${'a'.repeat(L.DIALOG_COMMAND_CHARS)}` }, { ...RUN, command: 'ls‮ x' }, { ...RUN, folder: `Documents/${'b'.repeat(SAID_PATH_CHARS)}` },
    { ...RUN, notes: [`x‮y`] }, { ...RUN, why: '' }]) {
    assert.equal(D.commandWords(a), null, JSON.stringify(a).slice(0, 60))
    const s = answered('once')
    assert.equal(await command(s, a), null)
    assert.ok(s.calls.every((c) => !c.args.includes("Don't run")), 'no dialog shown')
  }
  const s = answered('once')
  assert.equal(await command(s, { ...RUN, here: false }), null)
  assert.equal(s.calls.length, 0, 'no dialog and no notice where her answer here would not count')
  assert.equal(D.commandWords({ ...RUN, here: false }), null)
})
