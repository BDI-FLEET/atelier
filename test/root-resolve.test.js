// Unit tests for resolveRoot — the instance-root resolver. Pure (no server
// spawn), so it can exercise the node_modules branch that an integration test
// can't reach without physically relocating server.js into a node_modules tree.
import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolveRoot } from '../discovery.js'

// Build platform-correct absolute paths so the node_modules marker (path.sep-based) matches.
const abs = (...segs) => path.join(path.sep, ...segs)

describe('resolveRoot', () => {
  test('ATELIER_ROOT wins over PWD and node_modules host dir (and is absolutized)', () => {
    const r = resolveRoot({
      atelierRoot: abs('srv', 'instance'),
      pwd: abs('nonexistent', 'atelier'),
      hostDir: abs('opt', 'app', 'node_modules', '@pa1nd', 'atelier'),
    })
    assert.equal(r, path.resolve(abs('srv', 'instance')))
  })

  test('installed as a dependency → the folder that owns node_modules', () => {
    const instance = abs('Users', 'me', 'my-studio')
    const hostDir = path.join(instance, 'node_modules', '@pa1nd', 'atelier')
    assert.equal(resolveRoot({ pwd: instance, hostDir }), instance)
  })

  test('pnpm nested store → the consumer project, not the store', () => {
    const instance = abs('Users', 'me', 'my-studio')
    const hostDir = path.join(instance, 'node_modules', '.pnpm', '@pa1nd+atelier@0.10.0', 'node_modules', '@pa1nd', 'atelier')
    assert.equal(resolveRoot({ pwd: instance, hostDir }), instance)
  })

  test('legacy subfolder layout → parent of PWD', () => {
    const instance = abs('Users', 'me', 'instance')
    const hostDir = path.join(instance, 'atelier')
    assert.equal(resolveRoot({ pwd: hostDir, hostDir }), path.resolve(instance))
  })

  test('legacy with no PWD → parent of hostDir', () => {
    const instance = abs('Users', 'me', 'instance')
    const hostDir = path.join(instance, 'atelier')
    assert.equal(resolveRoot({ pwd: undefined, hostDir }), path.resolve(instance))
  })
})

describe('resolveRoot: the folder a command runs in', () => {
  // an instance on disk: a module notes/, a workspace $acme/ with a module board/; the shell a checkout elsewhere
  const instance = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-root-'))
  for (const d of [['notes'], ['$acme', 'board']]) {
    fs.mkdirSync(path.join(instance, ...d), { recursive: true })
    fs.writeFileSync(path.join(instance, ...d, 'frontend.jsx'), 'export default function Module() { return null }\n')
  }
  after(() => fs.rmSync(instance, { recursive: true, force: true }))
  const checkout = abs('Users', 'me', 'src', 'atelier')
  const at = (dir) => resolveRoot({ pwd: dir, cwd: dir, hostDir: checkout })

  test('a linked or global install of a checkout: the folder it runs in is the instance', () => {
    assert.equal(at(instance), instance)
  })

  test('run in a module folder, or a workspace or a module in one, the instance is the nearest folder above that is none of them', () => {
    assert.equal(at(path.join(instance, 'notes')), instance)
    assert.equal(at(path.join(instance, '$acme')), instance)
    assert.equal(at(path.join(instance, '$acme', 'board')), instance)
  })

  test('a PWD that names another folder than the one it runs in is not read: the folder it runs in is', () => {
    assert.equal(resolveRoot({ pwd: abs('nonexistent', 'atelier'), cwd: instance, hostDir: checkout }), instance)
  })

  test('installed from the registry globally, run outside that prefix: the folder it runs in, never the prefix', () => {
    assert.equal(resolveRoot({ pwd: instance, cwd: instance, hostDir: abs('usr', 'local', 'lib', 'node_modules', '@pa1nd', 'atelier') }), instance)
  })

  test('installed as a dependency, run in a folder of that project: the project', () => {
    const inside = path.join(instance, 'notes')
    assert.equal(resolveRoot({ pwd: inside, cwd: inside, hostDir: path.join(instance, 'node_modules', '@pa1nd', 'atelier') }), instance)
  })
})
