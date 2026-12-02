// ATELIER_ROOT names the instance folder explicitly, overriding the PWD-derived
// default — the documented path for managed launchers (launchd/systemd/Docker)
// that may not set PWD. With a deliberately wrong PWD, the resolved root must
// still come from ATELIER_ROOT.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startServer, freePort } from './helpers.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE = path.join(HERE, 'fixtures', 'ws-settings')
const CLI = path.resolve(HERE, '..', 'cli.js')
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

describe('ATELIER_ROOT', () => {
  test('overrides a wrong PWD-derived root', async () => {
    // PWD points somewhere with no instance; only ATELIER_ROOT names the real
    // folder. If ATELIER_ROOT weren't honored, ROOT would resolve from PWD and
    // the startup banner would print the wrong path.
    const server = await startServer(FIXTURE, { PWD: '/nonexistent/elsewhere', ATELIER_ROOT: FIXTURE })
    try {
      // The startup banner prints `Atelier · <mode> · <root> · env=<env>`.
      assert.match(server.output(), new RegExp(escapeRe(FIXTURE)), 'banner shows ROOT resolved from ATELIER_ROOT')
    } finally {
      await server.stop()
    }
  })
})

describe('atelier <module>', () => {
  test('runs that module of the folder it is run in, the folder that holds it being the instance, on the --port it is given', async () => {
    // a folder holding todo/ and nothing else, as a shell gives it: PWD is the folder; the shell's own code lives elsewhere
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-standalone-'))
    fs.mkdirSync(path.join(folder, 'todo'))
    fs.writeFileSync(path.join(folder, 'todo', 'frontend.jsx'), 'export default function Module() { return null }\n')
    const port = await freePort()
    let unasked = await freePort()
    while (unasked === port) unasked = await freePort()
    const env = { ...process.env, PWD: folder, PORT: String(unasked), NODE_ENV: 'development' }
    delete env.ATELIER_ROOT
    const proc = spawn(process.execPath, [CLI, 'todo', '--port', String(port)], { cwd: folder, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    proc.stdout.on('data', (d) => { out += d })
    proc.stderr.on('data', (d) => { out += d })
    try {
      const listening = `http://localhost:${port}`
      for (const end = Date.now() + 20000; !out.includes(listening) && proc.exitCode == null && Date.now() < end;) await new Promise((r) => setTimeout(r, 100))
      assert.ok(!out.includes('not found'), out)
      assert.ok(out.includes(`Atelier · standalone  ·  ${fs.realpathSync(folder)}  ·`), out)
      assert.ok(out.includes(listening), out)
    } finally {
      if (proc.exitCode == null && proc.signalCode == null) {
        proc.kill('SIGTERM')
        await new Promise((res) => { const t = setTimeout(() => { try { proc.kill('SIGKILL') } catch {} res() }, 2500); proc.once('exit', () => { clearTimeout(t); res() }) })
      }
      fs.rmSync(folder, { recursive: true, force: true })
    }
  })
})
