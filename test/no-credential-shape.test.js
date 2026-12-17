// No file of this repository holds a literal with the shape of a real credential: it is public, its checkout is baked
// into the computers' image, and that image's build searches every layer for these shapes. Every file the package
// ships and every file of the tests is read; a test that needs such a sample builds it at run time (secret-samples.js).
// The shapes are the image's own, each written here in pieces so this file does not hold one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, read } from './ours.js'

const shape = (...pieces) => new RegExp(pieces.join(''))
const IMAGE_SHAPES = [
  shape('sk-', 'ant-[a-z]{3}[0-9]{2}-[A-Za-z0-9_-]{80,}'),
  shape('\\b(g', 'h[pousr]_[A-Za-z0-9]{36}|git', 'hub_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59})\\b'),
  shape('\\bn', 'pm_[A-Za-z0-9]{36}\\b'),
  shape('\\bAK', 'IA[0-9A-Z]{16}\\b'),
  shape('\\bxo', 'x[abprs]-[0-9]{10,}-[0-9A-Za-z-]{10,}'),
  shape('\\bS', '[UAO][A-Z2-7]{56}\\b'),
  shape('-----BEGIN [A-Z ]*PRIVATE ', 'KEY-----\\r?\\n[A-Za-z0-9+/=]{60,}'),
]

/* Every file under `dir`, its path from ROOT. */
const filesUnder = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []))

test('no file the package ships, no file of its tests and no file of its trials holds a literal with the shape of a real credential', () => {
  const shipped = [...JSON.parse(read('package.json')).files, 'package.json', 'README.md']
    .flatMap((entry) => (fs.statSync(path.join(ROOT, entry)).isDirectory() ? filesUnder(entry) : [entry]))
  const files = [...new Set([...shipped, ...filesUnder('test'), ...filesUnder('trial')])]
  assert.ok(files.includes('machine.js') && files.includes(path.join('test', 'machine.test.js')) && files.includes(path.join('docs', 'CLI.md')))
  assert.ok(files.includes(path.join('trial', 'wall', 'probes.mjs')))
  const found = files.flatMap((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), 'latin1')
    return IMAGE_SHAPES.filter((s) => s.test(text)).map((s) => `${f}: ${s.source.slice(0, 12)}…`)
  })
  assert.deepEqual(found, [])
})
