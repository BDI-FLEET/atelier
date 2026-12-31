// Test helpers — boot the real shell as a child process against a fixture
// workspace, so characterization tests exercise the actual entry point
// (server.js) with zero source changes.
//
// The shell takes the folder it runs in as ROOT (resolveRoot in discovery.js):
// it runs in the fixture, PWD naming it, so modules are discovered there, while
// HOST_DIR (where server.js lives) still serves the shell assets + builtin
// chrome. PORT is a free ephemeral port so tests never collide with a running
// instance (default 1844).
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterFile } from './at-end.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SERVER = path.resolve(HERE, '..', 'server.js')

export function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export { sleep }

// A home and a config folder of this test process's own under the system's temporary folder, made once and removed by
// its exact name as the process ends, so atelier run by a test never reads or writes the home of the person running it.
let ownHome = null
export function awayFromHome() {
  if (!ownHome) {
    ownHome = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-test-home-')))
    const made = ownHome
    process.on('exit', () => fs.rmSync(made, { recursive: true, force: true }))
  }
  return { HOME: ownHome, XDG_CONFIG_HOME: path.join(ownHome, '.config') }
}

export async function startServer(fixtureDir, extraEnv = {}) {
  const port = await freePort()
  const proc = spawn(process.execPath, [SERVER], {
    cwd: fixtureDir,
    env: {
      ...process.env,
      ...awayFromHome(),
      PWD: fixtureDir,
      PORT: String(port),
      NODE_ENV: 'development',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let out = ''
  proc.stdout.on('data', (d) => { out += d })
  proc.stderr.on('data', (d) => { out += d })
  const stop = async () => {
    if (proc.exitCode != null || proc.signalCode != null) return
    proc.kill('SIGTERM')
    await new Promise((res) => {
      const t = setTimeout(() => { try { proc.kill('SIGKILL') } catch {} res() }, 2500)
      proc.once('exit', () => { clearTimeout(t); res() })
    })
  }
  afterFile(stop)
  const base = `http://127.0.0.1:${port}`
  await waitReady(base, proc, () => out)
  return { base, port, proc, output: () => out, stop }
}

// Ready = the listener answers any HTTP status (200 / 401 / 404 all mean "up").
async function waitReady(base, proc, getOut, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (proc.exitCode != null) {
      throw new Error(`server exited early (code ${proc.exitCode})\n--- output ---\n${getOut()}`)
    }
    try {
      await fetch(base + '/', { redirect: 'manual' })
      return
    } catch {
      await sleep(150)
    }
  }
  throw new Error(`server not ready in ${timeoutMs}ms\n--- output ---\n${getOut()}`)
}
