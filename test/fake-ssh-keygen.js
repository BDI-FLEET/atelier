// A fake `ssh-keygen` for the tests of a machine's own key: a node script by node's own path, never a shell, so an empty
// argument is kept as it is, and never the system's own. Each run is one JSON line in the plan's `record`: its arguments
// and whether its standard input was closed. Asked to make a key at `-f <file>` it refuses a file that is there already,
// as the real one asks before it overwrites, and else writes `<file>` (filler, never a key's shape, mode 0600) and
// `<file>.pub`, one line `ssh-ed25519 <base64> <comment>` of a key made at random, unless the plan says otherwise:
// `pub`, the public line written in its place; `privateMode`, the private file's mode; `fails`, an exit of 1 with nothing
// written; `slow`, no answer until it is stopped.
import fs from 'node:fs'
import path from 'node:path'

/* The fake written into `bin` with `plan`, its plan in `planFile`: → the environment a run finds it by. */
export function fakeKeygen({ bin, planFile, record, plan = {} }) {
  fs.mkdirSync(bin, { recursive: true })
  fs.writeFileSync(planFile, JSON.stringify({ record, ...plan }))
  fs.writeFileSync(path.join(bin, 'ssh-keygen'), `#!${process.execPath}
const fs = require('fs'), crypto = require('crypto')
const plan = JSON.parse(fs.readFileSync(process.env.FAKE_KEYGEN_PLAN, 'utf8'))
const args = process.argv.slice(2)
let closed = false
process.stdin.on('end', () => { closed = true })
process.stdin.on('error', () => { closed = true })
process.stdin.resume()
setTimeout(() => {
  fs.appendFileSync(plan.record, JSON.stringify({ args, stdinClosed: closed }) + '\\n')
  if (plan.slow) { setInterval(() => {}, 1000); return }
  if (plan.fails) { process.stderr.write('could not make it\\n'); process.exit(1) }
  const file = args[args.indexOf('-f') + 1], comment = args[args.indexOf('-C') + 1]
  if (fs.existsSync(file)) { process.stderr.write(file + ' already exists.\\nOverwrite (y/n)? '); process.exit(1) }
  const raw = Buffer.from(crypto.generateKeyPairSync('ed25519').publicKey.export({ format: 'jwk' }).x, 'base64url')
  const str = (b) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length); return Buffer.concat([n, b]) }
  const line = 'ssh-ed25519 ' + Buffer.concat([str(Buffer.from('ssh-ed25519')), str(raw)]).toString('base64') + ' ' + comment
  fs.writeFileSync(file, 'the private half of a fake key\\n', { mode: plan.privateMode ?? 0o600 })
  fs.chmodSync(file, plan.privateMode ?? 0o600)
  fs.writeFileSync(file + '.pub', (plan.pub ?? line) + '\\n', { mode: 0o644 })
  process.exit(0)
}, 50)
`, { mode: 0o755 })
  return { PATH: bin, FAKE_KEYGEN_PLAN: planFile }
}

/* The runs the fake recorded, in order. */
export const runsOf = (record) => (fs.existsSync(record) ? fs.readFileSync(record, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])

/* An ssh string: its length in four bytes, then its bytes. */
const sshString = (b) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length); return Buffer.concat([n, b]) }

/* A public line of an Ed25519 key whose 32 bytes are `raw`, with `comment`: the blob built here, apart from the code. */
export const publicLine = (raw, comment = 'atelier') => `ssh-ed25519 ${Buffer.concat([sshString(Buffer.from('ssh-ed25519')), sshString(raw)]).toString('base64')} ${comment}`
