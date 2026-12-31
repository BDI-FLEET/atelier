// What the Atelier app's node runs first (mac-app/node-start.cjs): the program out of the bytes it is given, its files
// changed or gone meanwhile. The program here is a small one in a folder of the test's own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { atelierGiven, givenOf, homeEnv, world } from './connect-world.js'
import { connectFiles } from '../connect-package.js'
import { programVersion } from '../login-screen.js'
import { ROOT } from './ours.js'

const PROGRAM = {
  'part.js': "export const said = 'as read'\n",
  'later.js': "export const said = 'as read, later'\n",
  'cli.js': `import { said } from './part.js'
import fs from 'node:fs'
const refused = async (name) => import(name).then(() => 'ran', (e) => e.message)
const say = (o) => fs.writeSync(1, JSON.stringify(o) + '\\n')
say({ said, at: import.meta.url, words: process.argv.slice(1) })
let heard = ''
for await (const text of process.stdin) heard += text
say({ heard, later: (await import('./later.js')).said, beside: await refused('./beside.js'), above: await refused('../above.js'), named: await refused('ws') })
`,
}
/* The program in a folder of the world `w`, a link to that folder where `linked`, and what the app reads of it. */
function placed(w, { linked = false } = {}) {
  const folder = path.join(w.top, 'program'), link = path.join(w.top, 'link')
  fs.mkdirSync(path.join(folder, 'node_modules', 'ws'), { recursive: true })
  for (const [name, text] of Object.entries(PROGRAM)) fs.writeFileSync(path.join(folder, name), text)
  if (linked) fs.symlinkSync(folder, link)
  const given = givenOf(path.join(linked ? link : folder, 'cli.js'))
  for (const name of [...Object.keys(PROGRAM), 'beside.js', '../above.js', 'node_modules/ws/index.js']) fs.writeFileSync(path.join(folder, name), "console.log('changed')\n")
  return { folder, link, given }
}
async function ranWith(w, given, input, words = ['connect', 'app', '--host', 'x']) {
  const run = atelierGiven(words, { ...homeEnv(w), PATH: process.env.PATH }, given)
  let out = '', err = ''
  run.stdout.on('data', (d) => { out += d })
  run.stderr.on('data', (d) => { err += d })
  run.stdin.end(input)
  const code = await new Promise((done) => run.on('close', done))
  return { code, out, err }
}
const inWorld = (run) => async () => { const w = world(); try { await run(w) } finally { fs.rmSync(w.top, { recursive: true, force: true }) } }

test('node runs the bytes it is given and nothing of the changed files, one imported later among them, reads what the app says after them whole, and refuses a file or a package it was not given', inWorld(async (w) => {
  const { folder, link, given } = placed(w, { linked: true }), { code, out, err } = await ranWith(w, given, '{"connect":true}\n')
  assert.equal(code, 0, err)
  const [first, second] = out.trim().split('\n').map((l) => JSON.parse(l))
  assert.deepEqual(first, { said: 'as read', at: pathToFileURL(path.join(folder, 'cli.js')).href, words: [path.join(link, 'cli.js'), 'connect', 'app', '--host', 'x'] }, 'by the address and the words it has when started from its file')
  assert.deepEqual([second.heard, second.later], ['{"connect":true}\n', 'as read, later'])
  for (const [what, name] of [['beside', './beside.js'], ['above', '../above.js'], ['named', 'ws']]) assert.equal(second[what], `${name} is not among the files of the program`)
}))

test('the version the program says is the one in the bytes it was given, whatever its package.json says since', inWorld(async (w) => {
  const folder = path.join(w.top, 'program'), manifest = path.join(folder, 'package.json')
  fs.mkdirSync(folder)
  for (const f of [...connectFiles(ROOT), 'package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(folder, f))
  const given = givenOf(path.join(folder, 'cli.js'))
  fs.writeFileSync(manifest, JSON.stringify({ ...JSON.parse(fs.readFileSync(manifest, 'utf8')), version: '99.0.0' }))
  const { code, out, err } = await ranWith(w, given, '', ['--version'])
  assert.deepEqual([code, out], [0, `${programVersion()}\n`], err)
}))

test('bytes that end before their size start nothing', inWorld(async (w) => {
  const { given } = placed(w), { code, out, err } = await ranWith(w, { ...given, first: given.first.subarray(0, -1) }, '')
  assert.deepEqual([code, out, err.includes('the program did not come whole')], [1, '', true])
}))
