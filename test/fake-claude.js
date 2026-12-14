// A fake `claude` for the tests of a machine's door to her Claude chats: a node script by node's own path, never a shell,
// so an empty argument is kept as it is. It records each run's arguments, standard input, working folder and what that
// folder holds as one JSON line in `w.record`; answers `--version` with the plan's version; writes a fork's file under
// `w.root`'s projects as a real run might, by the folder it runs in, and none when asked with --no-session-persistence
// unless the plan says it writes one anyway (`writesAnyway`); and answers as the plan says: the session id it
// reports (`same`: the chat's own; null: none), an error, words on stderr, an exit code, or no answer at all until it is
// stopped (`slow`), each signal it gets written to `w.signals`, or only once the file `waitFor` is there. `w.plan` is the
// file the plan is written to.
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
let stdin = ''
process.stdin.on('data', (d) => { stdin += d })
process.stdin.on('end', () => {
  fs.appendFileSync(plan.record, JSON.stringify({ args, stdin, cwd: process.cwd(), cwdEntries: fs.readdirSync(process.cwd()) }) + '\\n')
  if (plan.slow) {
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
  if (!plan.waitFor) return answer()
  const look = setInterval(() => { if (fs.existsSync(plan.waitFor)) { clearInterval(look); answer() } }, 10)
})
`, { mode: 0o755 })
  return file
}
