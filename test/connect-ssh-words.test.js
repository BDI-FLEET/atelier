// How the config of ssh is written for each system (connect-ssh.js sshWords, connect-workspace.js). What Windows' ssh.exe
// makes of these words is asked of the real one in windows-line.test.js: here `win32` is simulated, and only the text is read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { sshConfig, sshEnv, sshWords } from '../connect-ssh.js'
import { workspaceSshConfig } from '../connect-workspace.js'
import { toolOn } from '../connect-home.js'

const lineOf = (config, setting) => config.split('\n').find((l) => l.trim().startsWith(`${setting} `)).trim().slice(setting.length + 1)

test('for macOS a word of the ProxyCommand is single-quoted for the shell and a path double-quoted, each percent sign doubled and nothing else changed', () => {
  const { word, place, nowhere } = sshWords('darwin')
  assert.deepEqual([word('/a folder/100%'), place('/a folder/100%'), nowhere], ["'/a folder/100%%'", '"/a folder/100%%"', '/dev/null'])
  assert.deepEqual([word('a\\b'), place('a\\b')], ["'a\\b'", '"a\\b"'])
})

test('simulated win32: a word of the ProxyCommand is double-quoted, the backslashes before a quote or the end doubled and an inner quote escaped, and a path has every backslash doubled', () => {
  const { word, place, nowhere } = sshWords('win32')
  for (const [meant, written] of [['word', '"word"'], ['two words', '"two words"'], ['', '""'], ['100%', '"100%%"'], ['C:\\a folder\\two', '"C:\\a folder\\two"'], ['C:\\a folder\\', '"C:\\a folder\\\\"'],
    ['say "hi"', '"say \\"hi\\""'], ['a\\"b', '"a\\\\\\"b"'], ['\\\\.\\pipe\\x', '"\\\\.\\pipe\\x"']]) assert.equal(word(meant), written)
  assert.deepEqual([place('C:\\a folder\\100%'), place('\\\\.\\pipe\\x'), nowhere], ['"C:\\\\a folder\\\\100%%"', '"\\\\\\\\.\\\\pipe\\\\x"', 'NUL'])
})

test('simulated win32: both configs the program writes are in that form, and the ssh they are for is started with what Windows itself says alone', () => {
  const at = { identity: 'C:\\Users\\ana\\key.pub', agent: '\\\\.\\pipe\\atelier-1', proxy: ['C:\\Program Files\\node.exe', 'C:\\a\\relay.js'], system: 'win32' }
  for (const config of [sshConfig({ ...at, knownHosts: 'C:\\Users\\ana\\known' }), workspaceSshConfig({ ...at, name: 'x', user: 'agent', known: 'C:\\Users\\ana\\known' })]) {
    assert.deepEqual(['ProxyCommand', 'IdentityFile', 'IdentityAgent', 'UserKnownHostsFile', 'GlobalKnownHostsFile'].map((s) => lineOf(config, s)),
      ['"C:\\Program Files\\node.exe" "C:\\a\\relay.js"', '"C:\\\\Users\\\\ana\\\\key.pub"', '"\\\\\\\\.\\\\pipe\\\\atelier-1"', '"C:\\\\Users\\\\ana\\\\known"', 'NUL'])
  }
  const env = { SystemRoot: 'C:\\Windows', ProgramData: 'C:\\ProgramData', PATH: 'C:\\x', SSH_AUTH_SOCK: 'x', USERPROFILE: 'C:\\Users\\ana' }
  assert.deepEqual([sshEnv(env, 'win32'), sshEnv(env, 'darwin')], [{ SystemRoot: 'C:\\Windows', ProgramData: 'C:\\ProgramData' }, {}])
})

test('simulated win32: a program named as the tool on PATH is never the one started, with or without a system root named', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-words-'))
  try {
    fs.writeFileSync(path.join(dir, 'ssh.exe'), '', { mode: 0o755 })
    const names = { win32: 'ssh.exe', other: 'ssh.exe' }
    assert.equal(toolOn({ PATH: dir }, 'another system', names), path.join(dir, 'ssh.exe'), 'it is one PATH would give')
    for (const env of [{ PATH: dir, SystemRoot: 'C:\\no such root' }, { PATH: dir }, { PATH: dir, SystemRoot: 'Windows' }]) assert.equal(toolOn(env, 'win32', names), null)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
