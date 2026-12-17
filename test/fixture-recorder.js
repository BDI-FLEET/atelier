// Loaded into atelier before it starts by a test (node --import): every path its file calls name and every program it
// starts, one JSON line each { kind: 'fs' | 'start', what } in the file ATELIER_TEST_RECORD names. It changes nothing of
// what those calls do.
import fs from 'node:fs'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'

const record = process.env.ATELIER_TEST_RECORD, append = fs.appendFileSync
let noting = false
const note = (kind, what) => {
  if (noting || !(typeof what === 'string' || what instanceof URL || Buffer.isBuffer(what))) return
  noting = true
  try { append(record, JSON.stringify({ kind, what: String(what) }) + '\n') } finally { noting = false }
}

const wrap = (owner, name, kind) => {
  const real = owner[name]
  if (typeof real !== 'function') return
  const wrapped = function (first, ...rest) { note(kind, first); return real.call(this, first, ...rest) }
  for (const key of Object.keys(real)) wrapped[key] = real[key]
  owner[name] = wrapped
}

const NAMED = ['existsSync', 'statSync', 'lstatSync', 'readFileSync', 'writeFileSync', 'appendFileSync', 'readdirSync', 'opendirSync', 'mkdirSync', 'mkdtempSync',
  'realpathSync', 'accessSync', 'openSync', 'rmSync', 'rmdirSync', 'renameSync', 'unlinkSync', 'chmodSync', 'copyFileSync', 'readlinkSync', 'symlinkSync', 'linkSync',
  'watchFile', 'watch', 'createReadStream', 'createWriteStream', 'stat', 'lstat', 'readFile', 'writeFile', 'readdir', 'opendir', 'mkdir', 'access', 'realpath', 'open', 'rm']
const nativeRealpath = fs.realpathSync.native
for (const name of NAMED) wrap(fs, name, 'fs')
fs.realpathSync.native = function (p, ...rest) { note('fs', p); return nativeRealpath.call(this, p, ...rest) }
for (const name of ['readFile', 'writeFile', 'appendFile', 'stat', 'lstat', 'readdir', 'opendir', 'mkdir', 'access', 'realpath', 'open', 'rm', 'rename', 'unlink', 'chmod', 'copyFile'])
  wrap(fs.promises, name, 'fs')
for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']) wrap(childProcess, name, 'start')
syncBuiltinESMExports()
