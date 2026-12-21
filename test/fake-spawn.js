// A stand-in for node's spawn, for the tests of a command run on her machine: nothing is started; each call is kept with
// what it was handed (the program, its arguments, its environment, its folder), and its child ends as the
// test's script says.
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import fs from 'node:fs'
import path from 'node:path'

/* A stand-in for spawn: each call kept as { file, args, options }, its child ended as `script(child, call)` says. */
export function fakeSpawn(script = (child) => { child.end(0) }) {
  const calls = [], groups = []
  const spawn = (file, args, options) => {
    const child = new EventEmitter()
    child.pid = 40_000 + calls.length
    child.stdout = new PassThrough()
    child.stderr = new PassThrough()
    child.end = (code, signal = null) => { if (child.ended) return; child.ended = true; child.emit('exit', code, signal); child.stdout.end(); child.stderr.end(); setImmediate(() => child.emit('close', code, signal)) }
    const temp = typeof options.cwd === 'string' && path.basename(path.dirname(options.cwd)).startsWith('atelier-command-') ? path.dirname(options.cwd) : null
    const call = { file, args, options, child, temp, exists: temp !== null && fs.existsSync(temp) }
    calls.push(call)
    setImmediate(() => script(child, call))
    return child
  }
  return { spawn, calls, groups, killGroup: (pid, signal) => groups.push([pid, signal]) }
}

