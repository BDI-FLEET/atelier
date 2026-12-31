// The package a person's own computer runs atelier from (connect-package.js): every file the verbs that sign it in, connect
// it and work with a host reach, cli.js, and ws carried inside it, so a computer installs it by unpacking it with node's
// own build beside it, no npm and nothing fetched. Unpacked into a folder with nothing around it, its cli.js runs those
// verbs and says of a bare atelier, start and every verb that runs an instance that this copy runs none.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { ROOT, read } from './ours.js'
import { CONNECT_VERBS, CLIENT_VERBS, SUB_FILES, verbFiles, connectFiles, packConnect } from '../connect-package.js'
import { CLI_CONNECT_FILE } from '../cli-package.js'
import { WRAPPER } from '../connect-sshd.js'
import { FIXTURE_HOME } from '../connect-home.js'
import { atelierSync } from './connect-world.js'
import { MAC_STAYS } from './on-windows.js'

const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-connect-package-'))
after(() => fs.rmSync(SCRATCH, { recursive: true, force: true }))

const OF_THE_APP = ['server.js', 'build.js', 'gate.js', 'module-serve.js', 'client.jsx', 'discovery.js']
const CARRIED_VERBS = [...CONNECT_VERBS, ...CLIENT_VERBS]
/* The words that run or build an instance on this computer, each with the file of ours cli.js hands it to. */
const INSTANCE_VERBS = ['add', 'update', 'package', 'publish', 'list']
const INSTANCE_FILES = ['server.js', 'discovery.js', ...INSTANCE_VERBS.map((verb) => `${verb}.js`)]
const NOT_CARRIED = ['esbuild', 'react', 'react-dom', 'tailwindcss', '@tailwindcss/node', '@tailwindcss/oxide']

test("the package holds exactly the files esbuild reaches from every verb it carries and from the session road's wrapper sshd starts, and cli.js, and none of them imports a package", async () => {
  const cli = read('cli.js')
  const verbs = [...cli.matchAll(/\['([a-z][a-z-]*)', '\.\/([a-z-]+\.js)'\]/g)].filter(([, verb]) => CARRIED_VERBS.includes(verb))
  assert.deepEqual(verbs.map(([, verb, file]) => `${verb} ${file}`).sort(), CARRIED_VERBS.filter((verb) => !SUB_FILES[verb]).map((verb) => `${verb} ${verb}.js`).sort(), 'each verb is its own file in cli.js')
  for (const [verb, subs] of Object.entries(SUB_FILES)) for (const f of [`${verb}.js`, ...subs]) assert.ok(cli.includes(`'./${f}'`), `cli.js hands ${verb} to ${f}`)
  const named = [...new Set([...cli.matchAll(/'\.\/([a-z-]+\.js)'/g)].map(([, f]) => f))]
  assert.deepEqual(named.filter((f) => !connectFiles(ROOT).includes(f)).sort(), [...INSTANCE_FILES].sort(), 'every file cli.js hands a word to is carried, but those that run or build an instance')
  const { metafile } = await build({
    entryPoints: [...verbFiles(), path.basename(WRAPPER)], absWorkingDir: ROOT, bundle: true, platform: 'node', format: 'esm', packages: 'external',
    write: false, outdir: SCRATCH, metafile: true, logLevel: 'silent',
  })
  assert.deepEqual(connectFiles(ROOT), ['cli.js', ...Object.keys(metafile.inputs).filter((f) => f !== 'package.json')].sort(), 'the package.json they import is one of the package\'s own')
  const imported = Object.values(metafile.inputs).flatMap((input) => input.imports.filter((i) => i.external && !i.path.startsWith('node:')).map((i) => i.path))
  assert.deepEqual(imported, [], 'no file the package carries imports a package')
})

/* The names the package at `file` holds, as tar lists them: a line each, ended on Windows as Windows ends one. */
const namesIn = (file) => execFileSync('tar', ['-tzf', file], { encoding: 'utf8' }).trim().split(/\r?\n/)

/* A tree of its own to pack, beside the real one: ours copied, and ws's folder copied so a test may change it. */
function treeOf(name) {
  const root = path.join(SCRATCH, name)
  for (const f of [...connectFiles(ROOT), 'package.json', 'LICENSE']) fs.cpSync(path.join(ROOT, f), path.join(root, f))
  fs.cpSync(path.dirname(fileURLToPath(import.meta.resolve('ws/package.json'))), path.join(root, 'node_modules', 'ws'), { recursive: true, dereference: true })
  fs.mkdirSync(path.join(root, 'out'))
  return root
}

test('the ws files the package carries are its own list: a file of ws\'s folder on no list, an entry that is not a file, or a listed file missing stops the pack, naming it', () => {
  const whole = treeOf('whole')
  const listed = namesIn(packConnect(whole, path.join(whole, 'out'))).filter((f) => f.startsWith('package/node_modules/ws/'))
  assert.ok(listed.includes('package/node_modules/ws/lib/websocket.js') && !listed.includes('package/node_modules/ws/README.md'), listed.join('\n'))
  const extra = treeOf('extra')
  fs.writeFileSync(path.join(extra, 'node_modules', 'ws', 'lib', 'planted.js'), 'export {}\n')
  assert.throws(() => packConnect(extra, path.join(extra, 'out')), /lib\/planted\.js/, 'a file the list does not name stops the pack')
  const linked = treeOf('linked')
  fs.symlinkSync('index.js', path.join(linked, 'node_modules', 'ws', 'other.js'))
  assert.throws(() => packConnect(linked, path.join(linked, 'out')), /other\.js/, 'an entry that is not a file stops the pack')
  const short = treeOf('short')
  fs.unlinkSync(path.join(short, 'node_modules', 'ws', 'lib', 'sender.js'))
  assert.throws(() => packConnect(short, path.join(short, 'out')), /lib\/sender\.js/, 'a listed file missing stops the pack')
  for (const tree of [extra, linked, short]) assert.deepEqual(fs.readdirSync(path.join(tree, 'out')), [], 'and makes none')
})

test('a file a carried verb reaches that imports a package the package does not carry stops the pack, naming the file and the package, and makes none', () => {
  const importing = treeOf('importing')
  fs.appendFileSync(path.join(importing, 'push.js'), "\nawait import('react')\n")
  assert.throws(() => packConnect(importing, path.join(importing, 'out')), /push\.js, which a verb the package carries reaches, imports react, which the package does not carry/)
  assert.deepEqual(fs.readdirSync(path.join(importing, 'out')), [])
})

test("a word that only looks like an import in a carried file, a quoted list holding 'from' or an import's name in a sentence, packs, and a real import beside it still stops the pack", () => {
  const words = treeOf('words')
  fs.appendFileSync(path.join(words, 'whoami.js'), "\nconst KEYS = ['version', 'from', 'sha256']\n/* an import's name, said in a sentence: 'the one beside it' */\nexport const keysSaid = KEYS\n")
  assert.equal(path.basename(packConnect(words, path.join(words, 'out'))), CLI_CONNECT_FILE)
  fs.appendFileSync(path.join(words, 'whoami.js'), "\nexport { createElement } from 'react'\n")
  fs.rmSync(path.join(words, 'out', CLI_CONNECT_FILE))
  assert.throws(() => packConnect(words, path.join(words, 'out')), /whoami\.js, which a verb the package carries reaches, imports react, which the package does not carry/)
})

/* The files that hold this computer's line and its own key: no verb that works with a host as the person reaches them. */
const LINE_FILES = ['machine-key.js', 'connect-key.js', 'connect-signin.js', 'machine-line.js']

test("no client verb, nor login, whoami or logout, reaches a file of this computer's line or its own key, nor cli.js, through any import, so none holds this computer's own sign-in: each acts with atelier login's, or asks the run that holds the line", async () => {
  for (const verb of [...CLIENT_VERBS, 'login', 'whoami', 'logout']) {
    const { metafile } = await build({
      entryPoints: [`${verb}.js`, ...(SUB_FILES[verb] ?? [])], absWorkingDir: ROOT, bundle: true, platform: 'node', format: 'esm', packages: 'external',
      write: false, outdir: SCRATCH, metafile: true, logLevel: 'silent',
    })
    const reached = Object.keys(metafile.inputs)
    assert.ok(reached.includes(`${verb}.js`), verb)
    assert.deepEqual(reached.filter((f) => LINE_FILES.includes(f) || f === 'cli.js'), [], `atelier ${verb}`)
  }
})

const DEST = path.join(SCRATCH, 'made')
fs.mkdirSync(DEST)
const made = packConnect(ROOT, DEST)
const UNPACKED = path.join(SCRATCH, 'unpacked')
fs.mkdirSync(UNPACKED)
execFileSync('tar', ['-xzf', made, '-C', UNPACKED, '--strip-components', '1'])
const HOME = path.join(SCRATCH, 'home')
fs.mkdirSync(HOME)
const ENV = { PATH: process.env.PATH, HOME, XDG_CONFIG_HOME: path.join(HOME, '.config'), [FIXTURE_HOME]: HOME }
const run = (...args) => atelierSync(args, ENV, { cli: path.join(UNPACKED, 'cli.js'), cwd: HOME })

test('the package is a gzip tarball under package/, with ws inside it and none of the app\'s build tools, its package.json naming ws alone, carried', () => {
  assert.equal(path.basename(made), CLI_CONNECT_FILE)
  const listed = namesIn(made)
  assert.ok(listed.every((f) => f.startsWith('package/')), listed.join('\n'))
  for (const f of connectFiles(ROOT)) assert.ok(listed.includes(`package/${f}`), f)
  assert.ok(listed.includes('package/node_modules/ws/package.json') && listed.includes('package/node_modules/ws/wrapper.mjs') && listed.includes('package/LICENSE'))
  assert.deepEqual(listed.filter((f) => OF_THE_APP.some((a) => f === `package/${a}`) || NOT_CARRIED.some((n) => f.startsWith(`package/node_modules/${n}/`))), [])
  const own = JSON.parse(read('package.json')), pkg = JSON.parse(fs.readFileSync(path.join(UNPACKED, 'package.json'), 'utf8'))
  assert.deepEqual([pkg.name, pkg.version, pkg.type, pkg.bin, pkg.dependencies, pkg.bundleDependencies], [own.name, own.version, 'module', { atelier: 'cli.js' }, { ws: own.dependencies.ws }, ['ws']])
})

test('unpacked into a folder with nothing around it, its cli.js lists every verb it carries and none that runs an instance, and runs whoami and connect status, ws found inside it', () => {
  const help = run('help')
  assert.equal(help.status, 0, help.stderr)
  for (const verb of CARRIED_VERBS) assert.match(help.stdout, new RegExp(`^  atelier ${verb} `, 'm'))
  assert.doesNotMatch(help.stdout, new RegExp(`^ {2}atelier (${INSTANCE_VERBS.join('|')}|<module>) `, 'm'))
  assert.doesNotMatch(help.stdout, /^ {2}atelier {2,}run the instance/m)
  const whoami = run('whoami', '--host', 'https://portal.example')
  assert.equal(whoami.status, 3, whoami.stderr)
  assert.match(whoami.stderr, /not signed in at https:\/\/portal\.example/)
  const status = run('connect', 'status', '--host', 'https://portal.example')
  assert.equal(status.status, 0, status.stderr)
  assert.match(status.stdout, /Not connected: atelier connect is not running here/)
  const line = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(path.join(UNPACKED, 'connect-line.js')).href)}); await import('ws').catch(() => process.exit(9))`], { cwd: UNPACKED, encoding: 'utf8', env: { PATH: process.env.PATH, HOME } })
  assert.equal(line.status, 0, line.stderr)
})

test('unpacked, every verb it carries answers its --help from its own files, and so does each sub-verb cli.js hands to a file of its own', (t) => {
  const subs = { agent: ['attach', 'share', 'unshare', 'rules', 'rm'] }
  for (const words of CARRIED_VERBS.flatMap((verb) => [[verb], ...(subs[verb] ?? []).map((sub) => [verb, sub])])) {
    const r = run(...words, '--help')
    assert.doesNotMatch(r.stderr, /ERR_MODULE_NOT_FOUND|Cannot find/, words.join(' '))
    assert.equal(r.status, 0, `atelier ${words.join(' ')} --help: ${r.stderr}`)
    assert.ok(r.stdout.startsWith(`usage: atelier ${words.join(' ')}`), `atelier ${words.join(' ')} --help: ${r.stdout}`)
  }
  t.diagnostic(`${CARRIED_VERBS.length} verbs carried · ${fs.statSync(made).size} bytes · ${connectFiles(ROOT).length} files of ours`)
})

test('unpacked, a bare atelier, start and every verb that runs or builds an instance are each answered by one sentence that this copy runs no instance here, exit 2, and a word that is no verb by its usage', () => {
  for (const args of [[], ['start'], ...INSTANCE_VERBS.map((verb) => [verb])]) {
    const r = run(...args)
    assert.equal(r.status, 2, `${args} ${r.stderr}`)
    assert.equal(r.stdout, '')
    assert.equal(r.stderr.trim(), `atelier: this copy of atelier works with a host from this computer and runs no instance on it${args.length ? `, so "atelier ${args[0]}" is not in it` : ''}: atelier help lists what it holds`)
  }
  const other = run('notes')
  assert.equal(other.status, 2, other.stderr)
  assert.ok(other.stderr.includes('"notes" is not a verb of this copy of atelier'), other.stderr)
  assert.match(other.stderr, /^ {2}atelier push /m)
})

test('the package is the same bytes when the same tree is packed again', () => {
  const again = path.join(SCRATCH, 'again')
  fs.mkdirSync(again)
  assert.ok(fs.readFileSync(packConnect(ROOT, again)).equals(fs.readFileSync(made)))
})

/* What atelier connect reaches beside its own file: the setup at a terminal, the system's dialog, staying connected, the
 * line and its file, and the folders; an uninstall runs atelier connect stay off from the copy it removes. */
const CONNECT_REACHES = ['connect.js', 'connect-line.js', 'connect-state.js', 'connect-folders.js', 'connect-terminal.js', 'terminal-select.js',
  'connect-dialog.js', 'connect-stay.js', 'connect-window.js', 'machine.js', 'limits.js', 'session.js', 'ops.js']

test('the package carries every file atelier connect reaches, among them the setup at a terminal, the system\'s dialog and staying connected', () => {
  const listed = namesIn(made)
  for (const f of CONNECT_REACHES) {
    assert.ok(connectFiles(ROOT).includes(f), `${f} is reached by the import walk`)
    assert.ok(listed.includes(`package/${f}`), `${f} is in the package`)
  }
})

test('unpacked, its atelier connect off runs in a home of its own, and its staying connected ends and removes what was set up, the system\'s tool a stand-in', async () => {
  const off = run('connect', 'off', '--host', 'https://portal.example')
  assert.equal(off.status, 0, off.stderr)
  assert.match(off.stdout, /atelier connect is not running here/)
  if (MAC_STAYS) return
  const { stayOff, STAY_SAYS } = await import(pathToFileURL(path.join(UNPACKED, 'connect-stay.js')).href)
  const home = path.join(SCRATCH, 'stay-home'), calls = []
  const plist = path.join(home, 'Library', 'LaunchAgents', 'atelier.connect.portal.example.plist')
  fs.mkdirSync(path.dirname(plist), { recursive: true })
  fs.writeFileSync(plist, 'set up before')
  const o = { system: 'darwin', host: 'https://portal.example', home, uid: 501, node: process.execPath, cli: path.join(UNPACKED, 'cli.js'), env: {}, stateDir: path.join(home, 'state') }
  const r = await stayOff(o, { run: async (cmd, args) => { calls.push([cmd, ...args]); return { code: 0, out: '', err: '' } } })
  assert.deepEqual(r, { said: STAY_SAYS.off })
  assert.deepEqual(calls, [['/bin/launchctl', 'bootout', 'gui/501/atelier.connect.portal.example']])
  assert.equal(fs.existsSync(plist), false, 'what was set up is removed')
})

test('the version the welcome line shows is the one package.json names, in this tree and in the package unpacked, and the changelog\'s newest version heading is that version', async () => {
  const own = JSON.parse(read('package.json')).version
  const unpacked = await import(pathToFileURL(path.join(UNPACKED, 'login-screen.js')).href)
  assert.equal(typeof unpacked.programVersion, 'function', 'one reader of the version, carried in the package')
  assert.equal(unpacked.programVersion(), own, 'the package says the version of the tree it was packed from')
  assert.equal(JSON.parse(fs.readFileSync(path.join(UNPACKED, 'package.json'), 'utf8')).version, own)
  assert.match(unpacked.screen({ version: unpacked.programVersion(), host: 'https://portal.example', link: 'https://portal.example/activate', code: 'ABCDE-FGHIJ', opened: false, canCopy: false, art: false }), new RegExp(`Welcome to the atelier · ${own.replaceAll('.', '\\.')}`))
  assert.match(read('login.js'), /programVersion\(\)/, 'atelier login reads it through that reader alone')
  assert.equal(/^## (?!next$)(\S+)$/m.exec(read('CHANGELOG.md'))?.[1], own, 'a change written in the changelog is written under the version it is published as, or under next above it')
})

test('atelier --version prints the version package.json names and nothing else, from the tree and from the package unpacked, whose usage lists it', () => {
  const own = JSON.parse(read('package.json')).version
  const tree = atelierSync(['--version'], ENV, { cwd: HOME })
  assert.deepEqual([tree.status, tree.stdout, tree.stderr], [0, `${own}\n`, ''])
  const copy = run('--version')
  assert.deepEqual([copy.status, copy.stdout, copy.stderr], [0, `${own}\n`, ''])
  assert.match(run('help').stdout, /^ {2}atelier --version /m)
})

test('atelier --verbs prints the verbs its own usage lists, one a line: the package unpacked every verb it carries, help and the two flags and none that runs an instance, the tree every verb', () => {
  const copy = run('--verbs')
  assert.equal(copy.status, 0, copy.stderr)
  assert.deepEqual(copy.stdout.split('\n').filter(Boolean).sort(), [...CARRIED_VERBS, 'help', '--version', '--verbs'].sort())
  const tree = atelierSync(['--verbs'], ENV, { cwd: HOME })
  assert.equal(tree.status, 0, tree.stderr)
  for (const verb of [...CONNECT_VERBS, 'push', 'attach', 'agent', 'files', 'catalog', 'install', 'run', 'logs', 'help', '--version']) assert.match(tree.stdout, new RegExp(`^${verb}$`, 'm'))
})
