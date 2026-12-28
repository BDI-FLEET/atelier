// The CLI run at a terminal of its own, made by the system's script, with nobody typing: what a verb that asks a person
// would show, for the tests that no verb does.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { ROOT } from './ours.js'

const SCRIPT = '/usr/bin/script', TYPESCRIPT = '/dev/null', TYPED_BY_NOBODY_MS = 20_000
export const NO_TERMINAL = process.platform === 'darwin' ? false : `no ${SCRIPT} as macOS has it here`

/* `atelier <args>` at a terminal: → { code, out }, `out` everything it showed, its lines ended by \n. A run that waits for
 * someone to type is ended, with no code. */
export function atTerminal(args, { cwd, env }) {
  return new Promise((resolve) => {
    const p = spawn(SCRIPT, ['-q', TYPESCRIPT, process.execPath, path.join(ROOT, 'cli.js'), ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], timeout: TYPED_BY_NOBODY_MS })
    let out = ''
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d })
    p.on('close', (code) => resolve({ code, out: out.replaceAll('\r\n', '\n') }))
  })
}
