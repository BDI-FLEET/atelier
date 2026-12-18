// A fake `claude` for the tests of a machine's door to her Claude chats: a node script by node's own path, never a shell,
// so an empty argument is kept as it is. It records each run's arguments, standard input, working folder and what that
// folder holds as one JSON line in `w.record`; answers `--version` with the plan's version; writes a fork's file under
// `w.root`'s projects as a real run might, by the folder it runs in, and none when asked with --no-session-persistence
// unless the plan says it writes one anyway (`writesAnyway`); and answers as the plan says: the session id it
// reports (`same`: the chat's own; null: none), an error, words on stderr, an exit code, or no answer at all until it is
// stopped (`slow`), each signal it gets written to `w.signals`, or only once the file `waitFor` is there. `w.plan` is the
// file the plan is written to. Two more runs, for the door to her running sessions, in the shapes the door's adapter
// reads (connect-door-claude.js): `claude agents --json`, answered with the plan's `agents` rows (or the next of
// `agentsSeq`, one a run, the last kept); and the run that carries one message, which reads its prompt as one stream-json
// line, records it, then prints the plan's `stream`, each step one event line: `send` (a SendMessage to the session the
// prompt names with the text between its marks, or the `to` and `message` given), `notice` (Claude Code's words as a
// user event), `replay` (the prompt itself replayed), `peer` (a message from another session, its pid and body), `end`
// (the run's result, then its exit); it stays until its standard input closes, writing `closed` or each signal to
// `w.signals`.
import fs from 'node:fs'
import path from 'node:path'

/* The session id a fake run reports when the plan names none. */
export const FORK_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'

/* The fake written into `w.bin`, with `plan` over its defaults: → its path. */
export function fakeClaude(w, plan = {}) {
  fs.writeFileSync(w.plan, JSON.stringify({ version: '2.1.300', sid: FORK_ID, result: 'We decided to launch on Friday.', writeFork: true, root: w.root, record: w.record, signals: w.signals, ...plan }))
  const file = path.join(w.bin, 'claude')
  fs.writeFileSync(file, `#!${process.execPath}
const fs = require('fs'), path = require('path')
const plan = JSON.parse(fs.readFileSync(process.env.FAKE_CLAUDE_PLAN, 'utf8'))
const args = process.argv.slice(2)
if (args[0] === '--version') { fs.appendFileSync(plan.record, JSON.stringify({ version: true }) + '\\n'); console.log(plan.version + ' (Claude Code)'); process.exit(0) }
if (args[0] === 'agents' && args[1] === '--json') {
  const before = fs.existsSync(plan.record) ? fs.readFileSync(plan.record, 'utf8').trim().split('\\n').filter((l) => l && JSON.parse(l).agents).length : 0
  fs.appendFileSync(plan.record, JSON.stringify({ agents: true, args, cwd: process.cwd() }) + '\\n')
  const rows = plan.agentsSeq ? plan.agentsSeq[Math.min(before, plan.agentsSeq.length - 1)] : plan.agents ?? []
  process.stdout.write(JSON.stringify(rows))
  process.exit(0)
}
if (args.includes('--input-format') && args[args.indexOf('--input-format') + 1] === 'stream-json') {
  let got = '', started = false
  const say = (e) => process.stdout.write(JSON.stringify(e) + '\\n')
  process.on('SIGTERM', () => { fs.appendFileSync(plan.signals, 'SIGTERM\\n'); process.exit(143) })
  process.stdin.on('end', () => { fs.appendFileSync(plan.signals, 'closed\\n'); process.exit(0) })
  process.stdin.on('data', (d) => {
    got += d
    if (started || !got.includes('\\n')) return
    started = true
    const line = got.slice(0, got.indexOf('\\n')), prompt = JSON.parse(line).message.content
    fs.appendFileSync(plan.record, JSON.stringify({ sender: true, args, line, cwd: process.cwd(), cwdEntries: fs.readdirSync(process.cwd()) }) + '\\n')
    const mark = /^BEGIN (\\S+)$/m.exec(prompt)[1], text = prompt.slice(prompt.indexOf('BEGIN ' + mark + '\\n') + mark.length + 7, prompt.lastIndexOf('\\nEND ' + mark))
    const name = JSON.parse(/to the session named ("(?:[^"\\\\]|\\\\.)*")/.exec(prompt)[1])
    for (const step of plan.stream ?? []) {
      if (step.send) say({ type: 'assistant', message: { content: [{ type: 'tool_use', name: step.send.tool ?? 'SendMessage', input: { to: step.send.to ?? name, message: step.send.message ?? text, content: (step.send.message ?? text).slice(0, 20) } }] } })
      if (step.notice) say({ type: 'user', message: { content: [{ type: 'tool_result', content: step.notice }] } })
      if (step.replay) say({ type: 'user', message: { content: prompt } })
      if (step.peer) say({ type: 'user', isSynthetic: true, origin: { kind: 'peer', from: 'uds:/tmp/x.sock', verifiedPeerPid: step.peer.pid, name: step.peer.name ?? name, body: step.peer.body } })
      if (step.end) { say({ type: 'result', subtype: 'success', is_error: false }); process.exit(0) }
    }
  })
  return
}
let stdin = ''
process.stdin.on('data', (d) => { stdin += d })
process.stdin.on('end', () => {
  fs.appendFileSync(plan.record, JSON.stringify({ args, stdin, cwd: process.cwd(), cwdEntries: fs.readdirSync(process.cwd()) }) + '\\n')
  const said = (o, code) => { process.stdout.write(JSON.stringify({ type: 'result', total_cost_usd: 0, ...o })); process.exit(code ?? 0) }
  if (stdin.trim() === '/list-agents' && (plan.list !== undefined || plan.lists)) {
    const before = fs.readFileSync(plan.record, 'utf8').trim().split('\\n').filter((l) => JSON.parse(l).stdin === stdin).length - 1
    const list = plan.lists ? plan.lists[Math.min(before, plan.lists.length - 1)] : plan.list
    return said({ subtype: 'success', is_error: false, num_turns: plan.listTurns ?? 0, result: list })
  }
  const sends = args[args.indexOf('--tools') + 1] === 'SendMessage'
  if (plan.slow || (sends && plan.sendSlow)) {
    process.on('SIGINT', () => fs.appendFileSync(plan.signals, 'SIGINT\\n'))
    process.on('SIGTERM', () => { fs.appendFileSync(plan.signals, 'SIGTERM\\n'); process.exit(143) })
    setInterval(() => {}, 1000)
    return
  }
  const answer = () => {
    const sid = plan.sid === 'same' ? args[args.indexOf('--resume') + 1] : plan.sid
    if (plan.writeFork && sid && (!args.includes('--no-session-persistence') || plan.writesAnyway)) {
      const dir = path.join(plan.root, 'projects', fs.realpathSync(process.cwd()).replace(/[^A-Za-z0-9]/g, '-'))
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, sid + '.jsonl'), JSON.stringify({ type: 'user', cwd: process.cwd(), message: { content: stdin } }) + '\\n')
    }
    if (plan.stderr) process.stderr.write(plan.stderr)
    process.stdout.write(JSON.stringify({ type: 'result', subtype: plan.subtype ?? 'success', is_error: !!plan.isError, result: plan.result, ...(sid ? { session_id: sid } : {}) }))
    process.exit(plan.code ?? 0)
  }
  if (sends) return said({ subtype: plan.sendSubtype ?? 'success', is_error: !!plan.sendError, num_turns: 1, result: plan.reply ?? '' }, plan.sendCode)
  if (!plan.waitFor) return answer()
  const look = setInterval(() => { if (fs.existsSync(plan.waitFor)) { clearInterval(look); answer() } }, 10)
})
`, { mode: 0o755 })
  return file
}
