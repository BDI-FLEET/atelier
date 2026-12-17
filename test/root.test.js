// ATELIER_ROOT names the instance folder explicitly, overriding the PWD-derived
// default — the documented path for managed launchers (launchd/systemd/Docker)
// that may not set PWD. With a deliberately wrong PWD, the resolved root must
// still come from ATELIER_ROOT.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startServer, freePort, awayFromHome } from './helpers.js'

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
    const env = { ...process.env, ...awayFromHome(), PWD: folder, PORT: String(unasked), NODE_ENV: 'development' }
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

describe('the folder a verb runs in', () => {
  // this checkout runs as a linked or global install does: from its own folder, never a node_modules; each instance a
  // folder of its own in an empty one, so the folder above it holds nothing to serve
  const envAt = (dir, extra = {}) => {
    const env = { ...process.env, PWD: dir, HOME: dir, NODE_ENV: 'development', GIT_TERMINAL_PROMPT: '0', ...extra }
    delete env.ATELIER_ROOT
    return env
  }

  /* The server's first line, `Atelier · <mode>  ·  <root>  ·`, from `atelier <args>` run in `dir`; the server stopped by its pid once it said it. */
  async function bannerOf(args, dir) {
    const proc = spawn(process.execPath, [CLI, ...args], { cwd: dir, env: envAt(dir, { PORT: String(await freePort()) }), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    proc.stdout.on('data', (d) => { out += d })
    proc.stderr.on('data', (d) => { out += d })
    try {
      for (const end = Date.now() + 20000; !/Atelier · \w+  ·  .*  ·/.test(out) && proc.exitCode == null && Date.now() < end;) await new Promise((r) => setTimeout(r, 50))
      return out
    } finally {
      if (proc.exitCode == null && proc.signalCode == null) {
        proc.kill('SIGTERM')
        await new Promise((res) => { const t = setTimeout(() => { try { proc.kill('SIGKILL') } catch {} res() }, 2500); proc.once('exit', () => { clearTimeout(t); res() }) })
      }
    }
  }

  test('add, list, package, publish and update take the folder they run in as the instance, not the folder above it', () => {
    const around = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-here-')), folder = path.join(around, 'instance')
    fs.mkdirSync(path.join(folder, '_collections', 'shelf'), { recursive: true })
    try {
      const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: folder, env: envAt(folder), encoding: 'utf8', timeout: 30000 })
      for (const args of [['add', './nothing-here'], ['list'], ['package', 'nothing-here'], ['update']]) {
        const r = run(...args)
        assert.ok(r.stdout.includes(`instance: ${folder}\n`), `${args.join(' ')}: ${r.stdout}${r.stderr}`)
      }
      const p = run('publish', 'shelf')
      assert.match(p.stderr, /_collections\/shelf isn't a git repo/, 'publish found the collection in this folder')
    } finally { fs.rmSync(around, { recursive: true, force: true }) }
  })

  test('a bare atelier and atelier start serve the folder they run in; run in a module folder, the folder that holds it', async () => {
    const around = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-here-')), folder = path.join(around, 'instance')
    fs.mkdirSync(path.join(folder, 'notes'), { recursive: true })
    fs.writeFileSync(path.join(folder, 'notes', 'frontend.jsx'), 'export default function Module() { return null }\n')
    try {
      for (const [args, dir] of [[[], folder], [['start'], folder], [['start'], path.join(folder, 'notes')]]) {
        const out = await bannerOf(args, dir)
        assert.ok(out.includes(`Atelier · host  ·  ${folder}  ·`), `${['atelier', ...args].join(' ')} in ${dir}: ${out}`)
      }
    } finally { fs.rmSync(around, { recursive: true, force: true }) }
  })
})
