// The files of the hosted CLI, the backend processes, frames, the host switch and its pages and module-serve, by name,
// for the measures that read them.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { getJsx } from '../build.js'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const FILES = [
  'agent-attach.js', 'agent-folder.js', 'agent-host.js', 'agent-manage.js', 'agent.js', 'agents.js', 'args.js', 'attach-client.js', 'attach-terminal.js', 'attach.js', 'backend-host.js', 'backend-imports.js', 'backend-procs.js',
  'catalog-host.js', 'catalog.js', 'cli-package.js', 'clone.js', 'computers.js', 'config.js', 'connect.js', 'connect-chats.js', 'connect-dialog.js', 'connect-door.js', 'connect-task.js', 'connect-task-claude.js', 'connect-folders.js', 'connect-home.js', 'connect-key.js', 'connect-line.js', 'connect-package.js', 'connect-pipe.js', 'connect-run.js', 'connect-runner.js', 'connect-look.js', 'connect-signin.js', 'connect-ssh.js', 'connect-state.js', 'connect-stay.js', 'connect-terminal.js', 'connect-window.js', 'create.js', 'data.js', 'files.js', 'frame.jsx', 'frames.js',
  'host-pages.jsx', 'hosted.js', 'install.js', 'page-at.js', 'page-drawn.js', 'login-screen.js', 'login.js', 'logout.js', 'logs.js', 'machine.js', 'machine-key.js', 'machine-line.js', 'machine-run.js', 'machine-wall.js', 'module-frame.jsx',
  'module-json.js', 'module-serve.js', 'modules-git.js', 'ops.js', 'ps.js', 'push.js', 'releases.js', 'remote.js',
  'repo.js', 'restart.js', 'router.js', 'run.js', 'sandbox.js', 'session.js', 'terminal-select.js', 'user-modules.js', 'value-in.js', 'whoami.js', 'ws-bridge.js',
]

/* Where the waits, sizes and counts of those files live: the one file of ours the measures over FILES leave out. */
export const LIMITS = 'limits.js'

export const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8')

/* A file of ours as the browser gets it (transformed by getJsx, as the shell transforms its own files), imported as a module:
 * its relative imports point at the files beside it, which a module from a data: address could not find by itself. */
export const served = async (f) => {
  const code = (await getJsx(path.join(ROOT, f))).content.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => a + pathToFileURL(path.join(ROOT, spec)).href + z)
  return import(`data:text/javascript,${encodeURIComponent(code)}`)
}

/* A file's lines of code, numbered from 1: comment lines left out. */
export const codeLines = (f) => read(f).split('\n').map((line, i) => ({ line, at: i + 1 })).filter(({ line }) => !/^\s*(?:\/\/|\/\*|\*)/.test(line))
