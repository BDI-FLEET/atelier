// What the published shell carries: every file a page loads, followed from the two documents' scripts (client.jsx for
// the shell's page, frame.jsx for a module's frame) the way the document's preload tags follow them, and every file the
// shell names beside itself, is in package.json's files; a file left out answers 404 from an installed shell. And the
// package npm packs, the file a host hands out, carries every file the command reaches and the verbs that ask a host.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { build } from 'esbuild'
import { staticImports } from '../build.js'
import { npmCall } from '../collections.js'
import { ROOT, read } from './ours.js'

const SCRIPTS = [['/assets/client.js', 'client.jsx'], ['/_frame/frame.js', 'frame.jsx']]
const NAMED_BESIDE = /path\.join\((?:HOST_DIR|hostDir),\s*'([^']+)'/g
const ALWAYS_SHIPPED = ['package.json']
const FILES = JSON.parse(read('package.json')).files
const shipped = (rel) => ALWAYS_SHIPPED.includes(rel) || FILES.some((entry) => rel === entry || rel.startsWith(entry + '/'))
// The verbs that ask a host, each by its file: what a copy handed out by a host must carry.
const HOST_VERBS = ['push', 'clone', 'catalog', 'install', 'login', 'files', 'agent', 'attach']
// What a person tries on a real machine before anything is built on it: never in the package.
const TRIALS = 'trial'

test('every file the page imports from client.jsx and frame.jsx, and every file the shell names beside itself, is in package.json files', async () => {
  const loaded = (await Promise.all(SCRIPTS.map(([url, file]) => staticImports(url, path.join(ROOT, file))))).flat().filter((i) => i.file).map((i) => path.relative(ROOT, i.file))
  const named = fs.readdirSync(ROOT).filter((f) => /\.jsx?$/.test(f)).flatMap((f) => [...read(f).matchAll(NAMED_BESIDE)].map((m) => m[1]))
  assert.ok(loaded.includes('host-pages.jsx') && loaded.includes('ws-bridge.js') && named.includes('index.html'))
  assert.deepEqual([...new Set([...loaded, ...named])].filter((f) => !shipped(f)), [])
})

test('the file npm pack makes holds every file cli.js reaches through its imports and the verbs it names, and the host verbs push, clone, catalog, install, login, files, agent and attach, and no trial', async () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-pack-'))
  try {
    const [{ files }] = JSON.parse(execFileSync(...npmCall(['pack', '--dry-run', '--json', '--ignore-scripts', '--cache', scratch]), { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
    const packed = new Set(files.map((f) => f.path))
    const cli = read('cli.js')
    const verbFiles = [...cli.matchAll(/'\.\/([\w-]+\.js)'/g)].map((m) => m[1])
    const { metafile } = await build({
      entryPoints: ['cli.js', ...verbFiles], absWorkingDir: ROOT, bundle: true, platform: 'node', format: 'esm', packages: 'external',
      write: false, outdir: scratch, metafile: true, logLevel: 'silent',
    })
    const reached = Object.keys(metafile.inputs)
    assert.ok(reached.includes('server.js') && reached.includes('cli-package.js') && reached.includes('attach-client.js'))
    assert.deepEqual(reached.filter((f) => !packed.has(f)), [])
    const usage = /const USAGE = `([^`]*)`/.exec(cli)[1]
    assert.deepEqual(HOST_VERBS.filter((verb) => !packed.has(`${verb}.js`) || !usage.includes(`atelier ${verb} `)), [])
    assert.deepEqual([...packed].filter((f) => f.startsWith(`${TRIALS}/`)), [], 'a trial is not shipped')
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
})
