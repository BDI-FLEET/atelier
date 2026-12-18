// The kept look at the folders given to commands (connect-look.js), on this Mac's own disk and its own file events: a
// file given another name after the look, in either direction, is in the next answer, and no answer is given from a look
// that is not proved current. Every folder is a fixture under the system's temporary folder.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { keptLooks, lookThrough } from '../connect-look.js'

const made = [], kept = []
after(() => { for (const k of kept) k.end(); for (const top of made) fs.rmSync(top, { recursive: true, force: true }) })

/* A given folder with a file at its top and one in a folder below, and a folder outside it with a secret. */
function fixture() {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-look-test-')))
  made.push(top)
  const given = path.join(top, 'up', 'given'), outside = path.join(top, 'outside')
  for (const d of [path.join(given, 'sub', 'deep'), outside]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(given, 'top.txt'), 'mine')
  fs.writeFileSync(path.join(given, 'sub', 'deep', 'notes.txt'), 'mine')
  fs.writeFileSync(path.join(outside, 'secret'), 'a fake key')
  return { top, given, outside }
}
const looksOf = (settings) => { const k = keptLooks({ settings }); kept.push(k); return k }
/* Ready, with a generous wait: the look of a small folder is true long before it. */
const ready = (k, folders) => k.ready(folders, 30_000)

test('a file outside given a new name inside a given folder after the look is closed by that name in the next answer', async () => {
  const f = fixture(), k = looksOf()
  k.keep([f.given])
  assert.deepEqual(await ready(k, [f.given]), { closed: [], left: [] })
  const name = path.join(f.given, 'sub', 'deep', 'key-copy')
  fs.linkSync(path.join(f.outside, 'secret'), name)
  assert.deepEqual(await ready(k, [f.given]), { closed: [name], left: [] })
})

test('a file inside a given folder given a second name outside it after the look is closed in the next answer, in a folder below and at its top', async () => {
  const f = fixture(), k = looksOf()
  k.keep([f.given])
  assert.deepEqual(await ready(k, [f.given]), { closed: [], left: [] })
  const deep = path.join(f.given, 'sub', 'deep', 'notes.txt'), top = path.join(f.given, 'top.txt')
  fs.linkSync(deep, path.join(f.outside, 'z'))
  assert.deepEqual(await ready(k, [f.given]), { closed: [deep], left: [] }, 'no folder inside changed: only the file\'s link count')
  fs.linkSync(top, path.join(f.outside, 'z2'))
  assert.deepEqual(await ready(k, [f.given]), { closed: [deep, top].sort(), left: [] }, 'the system names the folder given itself by its last name')
})

test('a folder above the given one moved away and another tree put in its place, which no event says, is looked through again before the next answer', async () => {
  const f = fixture(), k = looksOf()
  k.keep([f.given])
  assert.deepEqual(await ready(k, [f.given]), { closed: [], left: [] })
  const other = path.join(f.top, 'other', 'given')
  fs.mkdirSync(other, { recursive: true })
  fs.linkSync(path.join(f.outside, 'secret'), path.join(other, 'k'))
  fs.renameSync(path.join(f.top, 'up'), path.join(f.top, 'gone'))
  fs.renameSync(path.join(f.top, 'other'), path.join(f.top, 'up'))
  assert.deepEqual(await ready(k, [f.given]), { closed: [path.join(f.given, 'k')], left: [] })
})

test('no answer comes from a look not proved current: a folder whose look runs, or whose look was made untrue by another watch starting, is left out as still being looked through', async () => {
  const f = fixture(), k = looksOf()
  for (let i = 0; i < 2000; i++) fs.writeFileSync(path.join(f.given, 'sub', `f${i}`), '')
  fs.linkSync(path.join(f.outside, 'secret'), path.join(f.given, 'sub', 'f1999-copy'))
  k.keep([f.given])
  assert.deepEqual(await k.ready([f.given], 0), { closed: [], left: [{ folder: f.given, why: 'looking' }] }, 'its look still running')
  assert.equal((await ready(k, [f.given])).closed.length, 1)
  const second = path.join(f.top, 'second')
  fs.mkdirSync(second)
  k.keep([f.given, second])
  assert.equal(k.trueNow(f.given), false, 'a watch started loses the events of every other watch meanwhile')
  assert.deepEqual(await ready(k, [f.given, second]), { closed: [path.join(f.given, 'sub', 'f1999-copy')], left: [] })
})

test('a folder past its entries, past the files with another name a profile carries, or with such a file whose path the profile cannot name is left out whole, and a link is never followed', async () => {
  const f = fixture(), S = { walkEntries: 100, closedFiles: 10, lookWidth: 4 }
  fs.linkSync(path.join(f.outside, 'secret'), path.join(f.given, 'sub', 'k'))
  fs.symlinkSync(path.join(f.outside, 'secret'), path.join(f.given, 'link-to-secret'))
  assert.deepEqual(await lookThrough(f.given, S), { found: [path.join(f.given, 'sub', 'k')], why: null })
  assert.equal((await lookThrough(f.given, { ...S, walkEntries: 3 })).why, 'large')
  assert.equal((await lookThrough(f.given, { ...S, closedFiles: 0 })).why, 'many')
  fs.linkSync(path.join(f.outside, 'secret'), path.join(f.given, 'scan (1).pdf'))
  const k = looksOf(S)
  k.keep([f.given])
  assert.deepEqual(await ready(k, [f.given]), { closed: [], left: [{ folder: f.given, why: 'name' }] })
})
