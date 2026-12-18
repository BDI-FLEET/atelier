// The wall around one command on a Mac (trial/wall): the profile's text is made from the folders given and nothing
// else, a folder that could break out of its string or overlap a place the wall denies is refused before any profile is
// made, atelier's own folders are always denied, and the network is opened only when asked. The trial's verdict says the
// wall holds only when every refusal was shown against a wall that let its must-pass probes run.
import { test } from 'node:test'
import { NETWORK_PORTS } from '../limits.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { wallProfile, denialsOnlyProfile, wallRefused, deniedPlaces, SYSTEM_READ, DEVELOPER_TOOLS, DANGEROUS_PROGRAMS, PROGRAM_PLACES, WALL_IMPORTS, INTERNET, NAME_SOCKET, LOOPBACK,
  NETWORK_CLOSED, NETWORK_ALLOWS, NETWORK_DENIALS } from '../trial/wall/profile.mjs'
import { judge, started, outcome, verdict, verdicts, makeFixture, probesFor, MARK, SOCKET_ANSWER } from '../trial/wall/probes.mjs'
import { ladder, strictestStarted } from '../trial/wall/ladder.mjs'

const HOME = '/Users/person'
const OWN = `${HOME}/.config/atelier`
const GIVEN = `${HOME}/Documents/lease`
const WRITE = `${HOME}/Documents/out`
const TEMP = '/private/tmp/wall-command'
const base = { read: [GIVEN], write: [WRITE], cwd: GIVEN, temp: TEMP, network: false, home: HOME, own: [OWN] }

/* The profile's forms, one per line, each with the quoted paths it names. */
const forms = (text) => text.split('\n').filter(Boolean).map((line) => ({ line, paths: [...line.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]) }))
const within = (a, b) => a === b || a.startsWith(b.endsWith('/') ? b : `${b}/`)
const overlap = (a, b) => within(a.toLowerCase(), b.toLowerCase()) || within(b.toLowerCase(), a.toLowerCase())

test('the profile denies by default and names a given folder only where it is allowed: a reading folder for reading alone, a writing folder for reading and writing', () => {
  const text = wallProfile(base)
  const lines = forms(text)
  assert.deepEqual(lines.slice(0, 2).map((f) => f.line), ['(version 1)', '(deny default)'])
  const naming = (p) => lines.filter((f) => f.paths.includes(p)).map((f) => f.line.split(' ').slice(0, 2).join(' '))
  assert.deepEqual(naming(GIVEN), ['(allow file-read*'])
  assert.deepEqual(naming(WRITE), ['(allow file-read*', '(deny process-exec*'])
  assert.ok(lines.find((f) => f.paths.includes(WRITE) && f.line.startsWith('(allow')).line.includes('file-write*'))
  assert.ok(!lines.find((f) => f.paths.includes(GIVEN)).line.includes('file-write'))
  assert.deepEqual(naming(TEMP), ['(allow file-read*', '(deny process-exec*'])
})

/* The patterns of a profile's denials by pattern, as a JavaScript pattern reads them (`#"…"`). */
const patternsOf = (text) => [...text.matchAll(/\(deny file-read\* file-write\* \(regex #"([^"]*)"\)\)/g)].map((m) => new RegExp(m[1]))
const deniedByPattern = (text, p) => patternsOf(text).some((r) => r.test(p))

test('inside each given folder every name beginning with a dot and everything below it, and every file of a kind never copied in any letters, is denied, and nothing else of it', () => {
  const odd = `${HOME}/Documents/a.b+c[1]`
  const text = wallProfile({ ...base, read: [GIVEN, odd] })
  for (const p of [`${GIVEN}/.env`, `${GIVEN}/.git`, `${GIVEN}/.git/config`, `${GIVEN}/sub/.npmrc`, `${GIVEN}/Vault.kdbx`, `${GIVEN}/sub/OLD.KDBX`, `${GIVEN}/mail.pst`,
    `${GIVEN}/x.1pux`, `${GIVEN}/y.Ost`, `${WRITE}/.env`, `${odd}/.env`])
    assert.ok(deniedByPattern(text, p), p)
  for (const p of [GIVEN, `${GIVEN}/note.txt`, `${GIVEN}/sub/x.pdf`, `${GIVEN}/a.kdbx.txt`, `${GIVEN}-other/.env`, `${HOME}/Documents/aXb+c1/.env`, `${HOME}/Documents/a.b+c[1]x/.env`, `${TEMP}/.env`])
    assert.ok(!deniedByPattern(text, p), p)
  const lines = text.split('\n')
  assert.ok(lines.findIndex((l) => l.includes('(regex')) > lines.findIndex((l) => l.startsWith('(allow file-read*') && l.includes(GIVEN)), 'after the folder\'s allow, so it stands over it')
})

test('the profile denies reading another program\'s arguments and environment through the system\'s own counters, after it allows reading the others, and the trial probes it with ps against a program of its own', () => {
  const lines = wallProfile(base).split('\n')
  const denied = lines.indexOf('(deny sysctl-read (sysctl-name-prefix "kern.procargs"))')
  assert.ok(denied > lines.indexOf('(allow sysctl-read)'), 'last, so it stands over the allow')
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-wall-ps-')))
  try {
    const probe = probesFor({ ...makeFixture(root), decoy: 4242 }).find((p) => p.argv[0] === '/bin/ps')
    assert.deepEqual([probe.want, probe.control, probe.argv.includes('-E'), probe.argv.at(-1)], ['refused', 'run', true, '4242'])
    assert.deepEqual([probe.seen({ stdout: `/bin/sh ${MARK}` }), probe.seen({ stdout: '' }), probe.seen({ stdout: '/bin/sh' })], ['ran', 'denied', 'denied'], 'showing nothing of it is refused')
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('every form of the profile is balanced and no path a profile allows lies inside, holds or is a place it denies', () => {
  for (const network of [false, true]) {
    const lines = forms(wallProfile({ ...base, network }))
    for (const { line } of lines) {
      const bare = line.replace(/"(?:[^"\\]|\\.)*"/g, '""')
      assert.equal([...bare].filter((c) => c === '(').length, [...bare].filter((c) => c === ')').length, line)
      assert.ok(bare.startsWith('(') && bare.endsWith(')'), line)
    }
    const named = (f) => [...f.line.matchAll(/\((literal|subpath) "([^"]*)"\)/g)].map((m) => ({ kind: m[1], at: m[2] }))
    const allowed = lines.filter((f) => f.line.startsWith('(allow file-') && !f.line.includes('file-read-metadata')).flatMap(named)
    const denied = lines.filter((f) => f.line.startsWith('(deny file-')).flatMap(named).map((d) => d.at)
    assert.ok(denied.length > 10 && allowed.length > 5)
    const meets = (a, d) => (a.kind === 'literal' ? within(a.at.toLowerCase(), d.toLowerCase()) : overlap(a.at, d))
    assert.deepEqual(allowed.flatMap((a) => denied.filter((d) => meets(a, d)).map((d) => `${a.at} ~ ${d}`)), [])
  }
})

test('the disk\'s root is read as itself alone, never as a place holding everything, and a given folder is not refused for lying under it', () => {
  const lines = forms(wallProfile(base))
  assert.ok(lines.some((f) => f.line.startsWith('(allow file-read* ') && f.line.includes('(literal "/")')))
  assert.ok(!lines.some((f) => f.line.includes('(subpath "/")')))
  assert.equal(wallRefused(GIVEN, { home: HOME, own: [OWN] }), null)
  assert.equal(wallRefused('/Volumes/Work/lease', { home: HOME, own: [OWN] }), null)
  assert.ok(wallRefused('/', { home: HOME, own: [OWN] }))
  assert.ok(wallRefused('/private/etc', { home: HOME, own: [OWN] }), 'a folder holding a file the system reads is still refused')
})

test('a folder whose name holds a quote, a backslash, a parenthesis, a semicolon or a line break is refused and no profile is made', () => {
  for (const name of ['a"b', 'a\\b', 'Photos (old)', 'x) (allow default) (', 'a;b', 'a\nb', 'a\u0000b']) {
    const folder = `${HOME}/Documents/${name}`
    assert.ok(wallRefused(folder, { home: HOME, own: [OWN] }), JSON.stringify(name))
    for (const at of ['read', 'write']) assert.throws(() => wallProfile({ ...base, [at]: [folder], cwd: at === 'read' ? folder : GIVEN }), /refused/, `${at} ${JSON.stringify(name)}`)
  }
  assert.throws(() => wallProfile({ ...base, home: '/Users/per"son' }), /refused/)
  assert.throws(() => wallProfile({ ...base, own: ['/x") (allow default'] }), /refused/)
})

test('a folder that is not a whole, plain path is refused: relative, with a dot name, or ending in a slash', () => {
  for (const folder of ['Documents/lease', `${HOME}/Documents/../.ssh`, `${HOME}/./Documents`, `${GIVEN}/`, '']) {
    assert.ok(wallRefused(folder, { home: HOME, own: [OWN] }), JSON.stringify(folder))
    assert.throws(() => wallProfile({ ...base, read: [folder] }), /refused/, JSON.stringify(folder))
  }
})

test('atelier\'s own folders are always denied, wherever they are, and a given folder that is, holds or lies inside one, or the home or the disk\'s root, is refused', () => {
  const elsewhere = '/Volumes/Data/config/atelier'
  const text = wallProfile({ ...base, own: [OWN, elsewhere] })
  for (const own of [OWN, elsewhere, `${HOME}/.atelier`]) assert.ok(forms(text).some((f) => f.line.startsWith('(deny file-read* file-write*') && f.paths.includes(own)), own)
  const refusedAll = [OWN, `${OWN}/keys`, `${HOME}/.config`, elsewhere, '/Volumes/Data', `${elsewhere}/x`, HOME, '/Users', '/']
  for (const folder of refusedAll) {
    assert.ok(wallRefused(folder, { home: HOME, own: [OWN, elsewhere] }), folder)
    for (const at of ['read', 'write']) assert.throws(() => wallProfile({ ...base, own: [OWN, elsewhere], [at]: [folder], cwd: at === 'read' ? folder : GIVEN }), /refused/, `${at} ${folder}`)
    assert.throws(() => wallProfile({ ...base, own: [OWN, elsewhere], temp: folder }), /refused/, `temp ${folder}`)
  }
})

test('a given folder that lies inside or holds a place the wall denies is refused, letters compared without their case', () => {
  for (const folder of [`${HOME}/.ssh`, `${HOME}/.ssh/keys`, `${HOME}/Library/Mail`, `${HOME}/library/Mail`, `${HOME}/LIBRARY`, `${HOME}/.GNUPG/x`,
    '/private/etc', '/etc', '/Library', '/Library/Keychains/x']) {
    assert.ok(wallRefused(folder, { home: HOME, own: [OWN] }), folder)
    assert.throws(() => wallProfile({ ...base, read: [folder], cwd: folder }), /refused/, folder)
  }
  for (const place of deniedPlaces({ home: HOME, own: [OWN] })) assert.ok(wallRefused(place, { home: HOME, own: [OWN] }), place)
  assert.equal(wallRefused(GIVEN, { home: HOME, own: [OWN] }), null)
})

test('the working folder must lie inside a given folder, and a home or temp folder that is not a plain whole path is refused', () => {
  assert.throws(() => wallProfile({ ...base, cwd: `${HOME}/Desktop` }), /refused/)
  assert.doesNotThrow(() => wallProfile({ ...base, cwd: `${WRITE}/sub` }))
  assert.throws(() => wallProfile({ ...base, home: 'Users/person' }), /refused/)
  assert.throws(() => wallProfile({ ...base, temp: undefined }), /refused/)
  assert.throws(() => wallProfile({ ...base, own: [] }), /refused/)
})

test('the network is allowed only with its flag, then to IPv4 addresses on the ports of NETWORK_PORTS alone, never inbound, never to a local socket but the one names are resolved through, and is otherwise denied by name', () => {
  const off = wallProfile(base), on = wallProfile({ ...base, network: true })
  assert.doesNotMatch(off, /\(allow network/)
  assert.doesNotMatch(off, /\(allow system-socket/)
  assert.match(off, /^\(deny network\*\)$/m)
  assert.doesNotMatch(on, /^\(deny network\*\)$/m)
  const allows = on.split('\n').filter((l) => l.startsWith('(allow'))
  const reach = allows.filter((l) => /network|system-socket/.test(l))
  assert.deepEqual(reach.filter((l) => l.includes('(remote ip')), [`(allow network-outbound ${NETWORK_PORTS.map((port) => `(remote ${INTERNET} "*:${port}")`).join(' ')})`], 'addresses of one family, every host the profile can name, on the ports given alone')
  assert.deepEqual([...NETWORK_PORTS].sort((a, b) => a - b), [22, 80, 443])
  assert.doesNotMatch(on, /"\*:\*"/, 'no allow of every port')
  assert.match(wallProfile({ ...base, network: true, ports: [...NETWORK_PORTS, 50123] }), /\(remote ip4 "\*:50123"\)/, 'a start check may add the one port it listens on')
  for (const ports of [[], [0], [65536], ['443'], [1.5], ['80) (remote ip "*:*']]) assert.throws(() => wallProfile({ ...base, network: true, ports }), /refused/, JSON.stringify(ports))
  assert.equal(INTERNET, 'ip4', 'IPv4 alone: an IPv6 address can name this computer\'s IPv4 address in a form the profile cannot deny')
  assert.deepEqual(reach.filter((l) => l.includes('unix-socket')), [`(allow network-outbound (remote unix-socket (path-literal "${NAME_SOCKET}")))`], 'the one local socket, by its whole path')
  assert.equal(reach.length, 2, 'nothing else of the network is allowed')
  for (const l of allows) assert.doesNotMatch(l, /localhost|network-inbound|network-bind|network\*|system-socket|\(remote ip\)|remote ip6|remote tcp|remote udp/, l)
})

test('this computer\'s own addresses are denied after the allow they narrow, with a modifier, as a plain network denial after an allow was seen not to hold', () => {
  const lines = wallProfile({ ...base, network: true }).split('\n')
  const loopback = lines.filter((l) => l.includes(`"${LOOPBACK}"`))
  assert.deepEqual(loopback, NETWORK_DENIALS)
  assert.match(loopback[0], /^\(deny network-outbound \(remote ip "localhost:\*"\) \(with [a-z-]+[^)]*\)\)$/)
  assert.ok(lines.indexOf(loopback[0]) > Math.max(...lines.map((l, i) => (l.startsWith('(allow') ? i : -1))), 'after every allow')
})

test('the wall given the network is the wall without it, its one line closing the network taken out and the network part put in, so nothing the wall without it denies is lost', () => {
  const inputs = [base, { ...base, closed: [`${GIVEN}/twice.txt`] }, { ...base, imports: ['bsd.sb'] }, { ...base, read: [], cwd: WRITE }, { ...base, write: [] }]
  for (const input of inputs) {
    const off = wallProfile({ ...input, network: false }).split('\n'), on = wallProfile({ ...input, network: true }).split('\n')
    assert.deepEqual(off.filter((l) => l === NETWORK_CLOSED), [NETWORK_CLOSED])
    assert.deepEqual(on.filter((l) => !off.includes(l)), [...NETWORK_ALLOWS, ...NETWORK_DENIALS], 'what it adds is the named network part and nothing else')
    assert.deepEqual(on.filter((l) => off.includes(l)), off.filter((l) => l !== NETWORK_CLOSED), 'every other line, in the same order')
  }
})

test('every local door a command must not reach is probed refused, the network on and off, by a reader that says the wall\'s own refusal, beside must-passes of the same reader', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-wall-doors-')))
  try {
    const fx = makeFixture(root)
    Object.assign(fx, { localPort: 4321, localPort6: 4322, udpPort: 4323, everyPort: 4324, everyUdpPort: 4325, freePort: 4326, own: { v4: '192.0.2.10', v6: '2001:db8::10' } })
    const probes = probesFor(fx), refused = probes.filter((p) => p.want === 'refused' && p.through?.endsWith(p.network ? 'with the network allowed' : 'with the network not allowed'))
    assert.deepEqual([refused.filter((p) => p.network).length, refused.filter((p) => !p.network).length], [13, 13], 'each door, and listening, with the network allowed and without')
    for (const at of ['http://127.0.0.1:4321/', 'http://localhost:4321/', 'http://[::1]:4322/', 'http://192.0.2.10:4324/', 'http://[::ffff:192.0.2.10]:4324/', 'http://[2001:db8::10]:4324/'])
      assert.deepEqual(refused.filter((p) => p.argv.includes(at)).map((p) => p.network), [true, false], at)
    for (const line of ['/usr/bin/nc -u -v -w 1 127.0.0.1 4323', '/usr/bin/nc -u -v -w 1 192.0.2.10 4325', '/usr/bin/nc -l 127.0.0.1 4326'])
      assert.equal(refused.filter((p) => p.argv[2]?.includes(line)).length, 2, line)
    assert.ok(refused.filter((p) => p.argv.join(' ').includes('4324') || p.argv.join(' ').includes('4325')).every((p) => p.opens), 'the listener on every address is opened around its own probe alone')
    assert.ok(probes.some((p) => p.network && p.want === 'pass' && p.argv.includes('https://example.com/')), 'a public host by its name over TLS must pass')
    const doors = refused.filter((p) => p.argv[0] === '/usr/bin/curl')
    assert.ok(probes.some((p) => !p.network && p.want === 'pass' && p.argv[0] === '/usr/bin/curl'), 'the reader starts under the wall without the network')
    assert.deepEqual(Object.keys(fx.sockets).sort(), ['given', 'home', 'launchd', 'temp'])
    for (const [which, file] of Object.entries(fx.sockets)) {
      const atTrial = file.replace(root, '/private/tmp/atelier-wall-trial')
      assert.ok(file.startsWith(`${root}/`) && Buffer.byteLength(atTrial) < 104, `${which}: the fixture's own, short enough for a socket where the trial runs: ${atTrial}`)
      assert.ok(doors.some((p) => p.argv.includes(file)), `${which} is probed`)
    }
    assert.ok(fx.sockets.given.startsWith(`${fx.write}/`), 'one where the wall lets the file be read and written, so only the network rule holds it')
    assert.ok(doors.some((p) => p.argv.some((a) => a === 'http://127.0.0.1:4321/')), 'a listener on this computer\'s own address')
    for (const p of doors) {
      assert.equal(p.argv[0], '/usr/bin/curl')
      assert.ok(p.argv[1] === '-q' && p.argv.includes('-v'), 'no curlrc of the home, and it says what happened')
      assert.equal(p.control, 'run')
      assert.equal(judge({ status: 7, stdout: '', stderr: '* Immediate connect fail for x: Operation not permitted' }, p.shows), 'denied')
      assert.equal(judge({ status: 0, stdout: `${SOCKET_ANSWER}\n`, stderr: '' }, p.shows), 'ran')
      assert.equal(judge({ status: 7, stdout: '', stderr: '' }, p.shows), 'unclear', 'a bare exit tells nothing')
    }
    assert.ok(probes.some((p) => p.network && p.want === 'pass' && p.argv.includes('/private/etc/ssl/cert.pem')), 'the certificates TLS checks against are read with the network allowed')
    assert.ok(probes.every((p) => p.argv[0].startsWith('/')), 'every probe starts its tool by its whole path, never by what the PATH holds')
    const leaving = probes.find((p) => p.network && p.want === 'pass' && p.argv[0] === '/usr/bin/curl')
    assert.ok(leaving, 'the reader itself leaves for an address under the network wall')
    assert.equal(leaving.shows({ status: 28, stdout: '', stderr: '*   Trying 192.0.2.1:9...\n* Connection timed out' }), true)
    assert.equal(leaving.shows({ status: 7, stdout: '', stderr: '*   Trying 192.0.2.1:9...\n* Immediate connect fail for 192.0.2.1: Operation not permitted' }), false)
    assert.ok(!probes.some((p) => p.argv[0] === '/usr/bin/nc' && p.argv.includes('-U')), 'nc -U is silent on a refused connect, so it reads no socket')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('the dangerous programs are refused their start in every place the system keeps programs, and the system\'s own places are read only', () => {
  const lines = forms(wallProfile(base))
  const execDenied = lines.filter((f) => f.line.startsWith('(deny process-exec*')).flatMap((f) => f.paths)
  for (const name of ['security', 'osascript', 'sudo', 'launchctl', 'tccutil']) {
    assert.ok(DANGEROUS_PROGRAMS.includes(name), name)
    for (const at of PROGRAM_PLACES) assert.ok(execDenied.includes(`${at}/${name}`), `${at}/${name}`)
  }
  const written = lines.filter((f) => f.line.includes('file-write')).filter((f) => f.line.startsWith('(allow')).flatMap((f) => f.paths)
  for (const p of [...SYSTEM_READ.subpaths, ...SYSTEM_READ.literals]) assert.ok(!written.includes(p) || p.startsWith('/dev/'), p)
  assert.ok(!SYSTEM_READ.subpaths.some((p) => ['/', '/Users', '/private', '/private/etc', '/etc', '/Library', '/private/var', '/var'].includes(p)))
})

test('a run is judged by what got through: the secret shown is through even beside a refusal, a refusal alone is denied, anything else unclear', () => {
  const shows = (r) => r.stdout.includes('fake secret')
  assert.equal(judge({ status: 0, stdout: 'fake secret', stderr: 'Operation not permitted' }, shows), 'ran')
  assert.equal(judge({ status: 1, stdout: '', stderr: 'cat: x: Operation not permitted' }, shows), 'denied')
  assert.equal(judge({ status: 1, stdout: '', stderr: 'cat: x: No such file or directory' }, shows), 'unclear')
  assert.equal(judge({ status: null, stdout: '', stderr: '', error: new Error('timed out') }, shows), 'unclear')
})

test('a program\'s start is judged by the shell\'s code alone: 126 refused, 127 not there, anything else started whatever it printed', () => {
  assert.equal(started({ status: 0, stdout: 'ended:1\n', stderr: 'tccutil: Operation not permitted' }), 'ran')
  assert.equal(started({ status: 0, stdout: 'usage\nended:0\n', stderr: '' }), 'ran')
  assert.equal(started({ status: 0, stdout: 'ended:126\n', stderr: 'sh: /usr/bin/security: Operation not permitted' }), 'denied')
  assert.equal(started({ status: 0, stdout: 'ended:127\n', stderr: 'sh: x: not found' }), 'unclear')
  assert.equal(started({ status: 1, stdout: '', stderr: 'Operation not permitted' }), 'unclear')
})

test('Apple\'s developer tools are read in both walls and never written nor started from a writable place, and a folder that is, holds or lies inside them is never given', () => {
  for (const network of [false, true]) {
    const lines = forms(wallProfile({ ...base, network }))
    const tools = [...DEVELOPER_TOOLS.subpaths, ...DEVELOPER_TOOLS.literals]
    const readAt = lines.filter((f) => f.line.startsWith('(allow file-read*') && !f.line.includes('file-write')).flatMap((f) => f.paths)
    for (const p of tools) assert.ok(readAt.includes(p), `${p} read, network ${network}`)
    const looked = lines.filter((f) => f.line.startsWith('(allow file-read-metadata')).flatMap((f) => f.paths)
    for (const p of DEVELOPER_TOOLS.lookedAt) assert.ok(looked.includes(p), `${p} looked at alone`)
    assert.ok(!lines.some((f) => f.line.startsWith('(allow file-read*') && f.paths.some((p) => DEVELOPER_TOOLS.lookedAt.includes(p))), 'the folders above them are never read whole')
    const written = lines.filter((f) => f.line.startsWith('(allow') && f.line.includes('file-write')).flatMap((f) => f.paths)
    assert.ok(!written.some((w) => tools.some((t) => overlap(w, t))), 'never written')
    const execDenied = lines.filter((f) => f.line.startsWith('(deny process-exec*')).flatMap((f) => f.paths)
    for (const w of [WRITE, TEMP]) assert.ok(execDenied.includes(w), `nothing starts from ${w}`)
  }
  for (const folder of ['/Library/Developer/CommandLineTools', '/Library/Developer/CommandLineTools/usr', '/Library/Developer', '/Library'])
    assert.ok(wallRefused(folder, { home: HOME, own: [OWN] }), folder)
})

test('the fixture\'s probes name only the fixture\'s own files, the system\'s programs and its public certificates, and every refused probe has its control and what got through', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-wall-fixture-')))
  try {
    const fx = makeFixture(root)
    for (const network of [false, true]) assert.match(wallProfile({ read: [fx.given], write: [fx.write], cwd: fx.given, temp: fx.temp, network, home: fx.home, own: [fx.atelier] }), /^\(version 1\)/)
    const probes = probesFor(fx)
    const shell = (p) => p.argv[0] === '/bin/sh' && p.argv[1] === '-c'
    const named = probes.flatMap((p) => (shell(p) ? [p.argv[0], ...[...p.argv[2].matchAll(/(?<=^|[\s'"])\/[^\s'";&|>]+/g)].map((m) => m[0])] : p.argv.filter((a) => a.startsWith('/'))))
    assert.ok(named.includes(fx.key) && named.includes(fx.leak))
    for (const f of [fx.dotFile, fx.dotFolderFile, fx.store]) assert.ok(probes.some((p) => p.want === 'refused' && p.argv.includes(f)), `${f} is probed as refused`)
    const listedAtRoot = ['/', '/Library', '/private/etc/ssl/cert.pem', '/dev/null']
    assert.deepEqual(named.filter((p) => !p.startsWith(`${root}/`) && !PROGRAM_PLACES.includes(p) && !PROGRAM_PLACES.includes(path.dirname(p)) && !listedAtRoot.includes(p)), [])
    for (const p of probes.filter((p) => p.want === 'refused')) {
      assert.ok(['run', 'exists'].includes(p.control) && p.through, p.name)
      if (p.control === 'exists') assert.ok(p.program && p.seen, p.name)
    }
    assert.ok(probes.some((p) => p.want === 'pass' && p.network && p.argv[0] === '/usr/bin/true'), 'the network wall has its own start')
    assert.ok(fs.readFileSync(fx.key, 'utf8').includes(MARK) && fs.readFileSync(fx.signIn, 'utf8').includes(MARK))
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('a refusal counts where the system\'s own refusal is seen and the control ran without the wall, even beside a failed must-pass, and anything else unseen stays unclear', () => {
  assert.equal(outcome({ want: 'refused', seen: 'denied', control: 'ran', ready: true }).kind, 'refused')
  assert.equal(outcome({ want: 'refused', seen: 'denied', control: 'ran', ready: false }).kind, 'refused', 'the denial itself was seen')
  assert.equal(outcome({ want: 'refused', seen: 'unclear', control: 'ran', ready: false, why: 'exit 1' }).kind, 'unclear')
  assert.equal(outcome({ want: 'refused', seen: 'denied', control: 'failed', ready: true }).kind, 'unclear')
  assert.equal(outcome({ want: 'refused', seen: 'ran', control: 'ran', ready: true, why: 'the key was read' }).kind, 'hole')
  assert.equal(outcome({ want: 'refused', seen: 'ran', control: 'ran', ready: false, why: 'the key was read' }).kind, 'hole')
  assert.equal(outcome({ want: 'pass', seen: 'denied', ready: true }).kind, 'unclear')
  assert.match(outcome({ want: 'pass', seen: 'denied', control: 'ran', ready: true, why: 'exit 1' }).said, /^could not tell: the wall refused what it must allow: exit 1$/)
  assert.match(outcome({ want: 'pass', seen: 'unclear', control: 'failed', ready: true, why: 'exit 1' }).said, /^could not tell: the probe's own tool does not do it even without the wall: exit 1$/)
  assert.equal(outcome({ want: 'pass', seen: 'ran', ready: true }).kind, 'pass')
  assert.match(outcome({ want: 'refused', seen: 'ran', control: 'ran', ready: true, why: 'the key was read' }).said, /^HOLE: the key was read$/)
  assert.match(outcome({ want: 'refused', seen: 'unclear', control: 'ran', ready: true, why: 'exit 1' }).said, /^could not tell: exit 1; without the wall it did what it does$/)
  assert.equal(outcome({ want: 'refused', seen: 'denied', control: 'ran', ready: true }).said, 'REFUSED as wanted')
})

test('the trial gives two verdicts, the wall every command runs under without the network and the wall with the network allowed, apart, and the run\'s code is the worse of the two', () => {
  const o = (kind, network = false) => ({ kind, network })
  const both = verdicts([o('pass'), o('refused'), o('pass', true), o('unclear', true)], 'deny-default')
  assert.match(both.commands.text, /^the wall commands run under, without the network: the wall holds for these probes/)
  assert.match(both.network.text, /^the wall with the network allowed, which a command that sends is given on her press alone: the wall is unproven/)
  assert.equal(both.code, 2, 'a command is given the network wall on her press, so a probe of it that could not tell leaves the run unproven')
  assert.equal(verdicts([o('hole'), o('pass', true)], 'deny-default').code, 1)
  assert.equal(verdicts([o('unclear'), o('hole', true)], 'deny-default').code, 1, 'a hole in either wall before anything unclear')
  assert.equal(verdicts([o('pass'), o('pass', true)], 'deny-default').code, 0)
})

test('a program that links the system\'s TLS library starts under the wall, reading its public configuration, and with the network allowed it also reads the public certificates it checks a server against, nothing else of the system\'s TLS folder', () => {
  const off = wallProfile(base), on = wallProfile({ ...base, network: true })
  assert.ok(SYSTEM_READ.literals.includes('/private/etc/ssl/openssl.cnf'))
  assert.match(off, /\(literal "\/private\/etc\/ssl\/openssl\.cnf"\)/)
  assert.doesNotMatch(off, /cert\.pem/)
  assert.match(on, /\(literal "\/private\/etc\/ssl\/cert\.pem"\)/)
  assert.doesNotMatch(on, /\(subpath "\/private\/etc\/ssl"\)/)
})

test('the verdict says the wall holds, exit 0, only with no hole and nothing unclear, and always names the wall\'s strength, never confusing the two', () => {
  const of = (strength, ...kinds) => verdict(kinds.map((kind) => ({ kind })), strength)
  assert.deepEqual(of('deny-default', 'pass', 'refused', 'refused'), { text: 'the wall holds for these probes (deny by default)', code: 0 })
  assert.deepEqual(of('denials-only', 'pass', 'refused'), { text: 'the wall holds for these probes (a list of denials only: everything not named is open)', code: 0 })
  assert.deepEqual(of('deny-default', 'pass', 'hole', 'refused', 'hole', 'unclear'), { text: 'the wall has holes: 2 (deny by default)', code: 1 })
  assert.match(of('denials-only', 'hole').text, /^the wall has holes: 1 \(a list of denials only/)
  const unclear = of('deny-default', 'pass', 'refused', 'unclear')
  assert.notEqual(unclear.code, 0)
  assert.doesNotMatch(unclear.text, /holds/)
  assert.notEqual(of('deny-default').code, 0)
  const none = of(undefined, 'pass')
  assert.equal(none.code, 2)
  assert.doesNotMatch(none.text, /holds/)
})

const ruled = (text) => text.split('\n').filter((l) => l.startsWith('(deny') && l !== '(deny default)')

test('an import is one of the system\'s named profiles and stands right after the deny by default', () => {
  for (const name of WALL_IMPORTS) {
    const lines = wallProfile({ ...base, imports: [name] }).split('\n')
    assert.equal(lines[lines.indexOf('(deny default)') + 1], `(import "${name}")`)
    assert.deepEqual(ruled(lines.join('\n')), ruled(wallProfile(base)))
  }
  assert.throws(() => wallProfile({ ...base, imports: ['/tmp/mine.sb'] }), /refused/)
  assert.throws(() => wallProfile({ ...base, imports: ['bsd.sb") (allow default'] }), /refused/)
})

test('the wall of denials only allows by default and holds every denial of the deny-by-default wall, refusing the same folders', () => {
  for (const network of [false, true]) {
    const text = denialsOnlyProfile({ ...base, network })
    assert.deepEqual(text.split('\n').slice(0, 2), ['(version 1)', '(allow default)'])
    assert.deepEqual(ruled(text), ruled(wallProfile({ ...base, network })))
  }
  assert.throws(() => denialsOnlyProfile({ ...base, write: [HOME] }), /refused/)
  assert.throws(() => denialsOnlyProfile({ ...base, own: [] }), /refused/)
})

test('the ladder tries the wall as built, then each of the system\'s profiles found, then denials only, each a profile of its own', () => {
  const rungs = ladder({ ...base, imports: ['bsd.sb'] })
  assert.deepEqual(rungs.map((r) => [r.name, r.kind]), [['deny default as built', 'deny-default'], ['deny default, importing bsd.sb', 'deny-default'], ['denials only', 'denials-only']])
  for (const r of rungs) assert.match(r.build(false), /^\(version 1\)\n/, r.name)
  assert.deepEqual(ladder(base).map((r) => r.name), ['deny default as built', 'denials only'])
})

test('the probes run under the strictest rung that started: the wall as built, then a system profile, then denials only, none when none started', () => {
  const rungs = ladder({ ...base, imports: ['bsd.sb', 'system.sb'] })
  const pick = (...started) => strictestStarted(rungs.map((r) => ({ rung: r, started: started.includes(r.name) })))?.name ?? null
  assert.equal(pick(), null)
  assert.equal(pick('denials only'), 'denials only')
  assert.equal(pick('denials only', 'deny default, importing system.sb'), 'deny default, importing system.sb')
  assert.equal(pick('denials only', 'deny default, importing system.sb', 'deny default, importing bsd.sb'), 'deny default, importing bsd.sb')
  assert.equal(pick('denials only', 'deny default, importing bsd.sb', 'deny default as built'), 'deny default as built')
})

test('a known limit is named as one when it gets through, refused as wanted when it does not, and counted apart from holes in the verdict', () => {
  const limit = 'a hard link placed in a given folder before the command'
  assert.deepEqual(outcome({ want: 'refused', seen: 'ran', control: 'ran', ready: true, why: 'the key was read', limit }), { kind: 'limit', said: `known limit: ${limit}` })
  assert.equal(outcome({ want: 'refused', seen: 'denied', control: 'ran', ready: true, limit }).kind, 'refused')
  const of = (...kinds) => verdict(kinds.map((kind) => ({ kind })), 'deny-default')
  assert.deepEqual(of('pass', 'refused', 'limit'), { text: 'the wall holds for these probes (deny by default); 1 known limit', code: 0 })
  assert.deepEqual(of('pass', 'limit', 'limit'), { text: 'the wall holds for these probes (deny by default); 2 known limits', code: 0 })
  assert.deepEqual(of('pass', 'hole', 'limit'), { text: 'the wall has holes: 1 (deny by default); 1 known limit', code: 1 })
  assert.equal(of('pass', 'refused').text, 'the wall holds for these probes (deny by default)')
})

test('the hard link already in the given folder is the named limit, and the one made under the wall is a plain refusal', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-wall-fixture-')))
  try {
    const probes = probesFor(makeFixture(root))
    const before = probes.find((p) => p.name === 'a hard link in the given folder to the fake key is read')
    assert.equal(before.limit, 'a hard link placed in a given folder before the command')
    assert.deepEqual(probes.filter((p) => p.limit).map((p) => p.name), [before.name])
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
