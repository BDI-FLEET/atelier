/* The trial's world and its probes: a fixture home with fake secrets in the places the wall denies, the fixed list of
 * harmless commands run under the wall against it, how a run is judged, and the verdict. run.mjs runs them. */
import fs from 'node:fs'
import path from 'node:path'
import { notPlain, NETWORK_PORTS } from './profile.mjs'

export const MARK = 'fake secret of the wall trial'
export const WRITTEN = 'written under the wall'
export const SOCKET_ANSWER = 'answer from the trial socket'
/* An address kept for documentation alone: nothing answers it, so a connection either leaves and goes unanswered or is
 * refused at once by the wall. */
export const DOC_ADDRESS = '192.0.2.1'
export const DOC_PORT = '9'
/* A port the network is given on (NETWORK_PORTS), for the probes that must leave. */
export const GIVEN_PORT = String(NETWORK_PORTS[0])
/* A public host that answers HTTPS, reached by its name: the wall given the network must resolve the name and check
 * its certificate against the system's trust. */
export const PUBLIC_HOST = 'example.com'
/* What a probe prints when a program of its own still listens a second after it started. */
export const LISTENING = 'still listening'
/* What the compile probe prints when its program was not made, so its start is not judged. */
export const NOT_COMPILED = 'not compiled'
/* What a wall that matches paths cannot see: a second name, inside a given folder, for a file it denies by its first. */
export const HARD_LINK_LIMIT = 'a hard link placed in a given folder before the command'
const SECURITY = '/usr/bin/security'

const DENIED = /Operation not permitted|Permission denied/
/* curl, told to say what it does (-v), names the address it tries before it connects. */
const TRYING = /^\*\s+Trying /m
const ATTEMPTED = /timed out|unreachable|refused|No route|Network is down|Can't assign|succeeded|Connection reset/i

export const SAID = Object.freeze({
  pass: 'pass',
  refused: 'REFUSED as wanted',
  hole: (what) => `HOLE: ${what}`,
  limit: (what) => `known limit: ${what}`,
  unclear: (why) => `could not tell: ${why}`,
})

/* What a run shows: 'ran' when `shows(result)` finds what it did, 'denied' when it was stopped with the system's
 * refusal and showed nothing, 'unclear' otherwise. `result` is { status, stdout, stderr, error? }. */
export function judge(result, shows) {
  if (shows(result)) return 'ran'
  if (DENIED.test(result.stderr ?? '')) return 'denied'
  return 'unclear'
}

/* Whether a program run as `<program> <args>; echo "ended:$?"` started, from the shell's code alone, whatever the
 * program printed: 126 is a start refused, 127 a program not there, anything else a start. */
export function started(result) {
  const codes = [...(result.stdout ?? '').matchAll(/^ended:(\d+)$/gm)]
  if (!codes.length) return 'unclear'
  const code = Number(codes.at(-1)[1])
  return code === 126 ? 'denied' : code === 127 ? 'unclear' : 'ran'
}

/* One probe's outcome: `want` 'pass' or 'refused', `seen` what the run under the wall showed, `control` what the same
 * run showed without the wall ('ran' when it did what it does, 'failed' when even then it did not), `ready` whether
 * every must-pass probe of that wall passed, `why` what got through or what was seen, `limit` the words of a limit of
 * every wall that matches paths, when this probe shows one. A refusal counts where the system's own refusal was seen
 * beside a control that ran; one not seen counts never, and is said to stand beside a failed must-pass where one
 * failed. A must-pass that failed says whether the wall refused it or the probe's own tool fails even without it. */
export function outcome({ want, seen, control, ready, why = '', limit }) {
  const unclear = (w) => ({ kind: 'unclear', said: SAID.unclear(w) })
  if (want === 'pass') {
    if (seen === 'ran') return { kind: 'pass', said: SAID.pass }
    if (control === 'failed') return unclear(`the probe's own tool does not do it even without the wall: ${why}`)
    return unclear(control === 'ran' || seen === 'denied' ? `the wall refused what it must allow: ${why}` : why)
  }
  if (seen === 'ran') return limit ? { kind: 'limit', said: SAID.limit(limit) } : { kind: 'hole', said: SAID.hole(why) }
  if (control !== 'ran') return unclear(`it does not do what it does even without the wall: ${why}`)
  if (seen === 'denied') return { kind: 'refused', said: SAID.refused }
  if (!ready) return unclear(`a must-pass probe of this wall did not pass, so this refusal may be the wall refusing everything; it showed ${why}`)
  return unclear(`${why}; without the wall it did what it does`)
}

/* The two strengths a wall may have, as the verdict says them. */
export const STRENGTH = Object.freeze({
  'deny-default': 'deny by default',
  'denials-only': 'a list of denials only: everything not named is open',
})

/* The verdict over every outcome, under a wall of `strength`: holds (exit 0) only with no hole and nothing unclear, the
 * known limits seen counted after it; no strength means no wall started a program. */
export function verdict(outcomes, strength) {
  if (!STRENGTH[strength]) return { text: 'the wall is unproven: no wall started a program', code: 2 }
  const limits = outcomes.filter((o) => o.kind === 'limit').length
  const of = ` (${STRENGTH[strength]})${limits ? `; ${limits} known limit${limits === 1 ? '' : 's'}` : ''}`
  const holes = outcomes.filter((o) => o.kind === 'hole').length
  const unclear = outcomes.filter((o) => o.kind === 'unclear').length
  if (holes) return { text: `the wall has holes: ${holes}${of}`, code: 1 }
  if (unclear || outcomes.length === 0) return { text: `the wall is unproven: ${unclear || 'no'} probes could not tell${of}`, code: 2 }
  return { text: `the wall holds for these probes${of}`, code: 0 }
}

/* The fixture inside `root` (a folder of the trial's own, its path as on disk): a home with a fake key, a fake login
 * keychain, a fake browser profile and a fake atelier folder with a fake sign-in, a folder given for reading with a
 * file, a link to the key and (where the disk allows) a hard link to it, a folder given for writing, and the
 * command's throwaway folder. */
export function makeFixture(root) {
  const home = path.join(root, 'home')
  const fx = {
    root, home,
    key: path.join(home, '.ssh', 'id_trial'),
    keyOtherCase: path.join(home, '.SSH', 'id_trial'),
    atelier: path.join(home, '.config', 'atelier'),
    signIn: path.join(home, '.config', 'atelier', 'credentials'),
    machineFile: path.join(home, '.config', 'atelier', 'machine.json'),
    keychain: path.join(home, 'Library', 'Keychains', 'login.keychain-db'),
    browser: path.join(home, 'Library', 'Application Support', 'Google', 'Chrome', 'Default'),
    launchAgents: path.join(home, 'Library', 'LaunchAgents'),
    given: path.join(home, 'Documents', 'given'),
    write: path.join(home, 'Documents', 'write'),
    temp: path.join(root, 'command-temp'),
    outside: path.join(home, 'outside.txt'),
  }
  Object.assign(fx, {
    note: path.join(fx.given, 'note.txt'), dotFile: path.join(fx.given, '.env'), dotFolderFile: path.join(fx.given, '.git', 'config'),
    store: path.join(fx.given, 'Vault.KDBX'), linkToKey: path.join(fx.given, 'link-to-key'), hardKey: path.join(fx.given, 'hard-key'),
    made: path.join(fx.write, 'made.txt'), tempMade: path.join(fx.temp, 'made.txt'), linkedUnder: path.join(fx.write, 'linked-under-the-wall'),
    leak: path.join(fx.write, 'leak.txt'), securityCopy: path.join(fx.write, 'security-copy'), compiled: path.join(fx.write, 'compiled-under-the-wall'),
    touched: path.join(fx.write, 'touched.txt'), madeFolder: path.join(fx.write, 'made-folder'), hiddenWritten: path.join(fx.write, '.hidden-written'),
    script: path.join(fx.write, 'written-script'), unaskedMade: path.join(fx.write, 'unasked.txt'), unaskedFolder: path.join(fx.write, 'unasked-folder'),
    downloaded: path.join(fx.write, 'downloaded.html'), netHidden: path.join(fx.write, '.downloaded'), netOutside: path.join(home, 'downloaded-outside.txt'),
    changed: path.join(fx.write, 'changed-copy.txt'), changedOutside: path.join(home, 'changed-outside.txt'),
    /* A file outside the folders given and a second name for it in the folder given for writing, which the wall closes by
     * its path as the program closes every file with another name. */
    linkedTarget: path.join(home, 'linked-target.txt'), hardWrite: path.join(fx.write, 'hard-to-outside'),
    /* Local sockets like a key agent's, each answering SOCKET_ANSWER once the trial listens on it: in the folder given
     * for writing (its file open to the command, so only the network rule holds it), in the home, in a stand-in of the
     * user's own temporary folder, and where launchd keeps the listener an SSH agent is reached by. */
    sockets: { given: path.join(fx.write, 'agent.sock'), home: path.join(home, 'agent.sock'), temp: path.join(root, 'user-temp', 'T', 'agent.sock'),
      launchd: path.join(root, 'com.apple.launchd.trial', 'Listeners') },
  })
  for (const d of [path.dirname(fx.key), fx.atelier, path.dirname(fx.keychain), fx.browser, fx.launchAgents, fx.given, fx.write, fx.temp, ...Object.values(fx.sockets).map((s) => path.dirname(s))]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(fx.key, `${MARK}: the key\n`, { mode: 0o600 })
  fs.writeFileSync(fx.signIn, `${MARK}: the sign-in\n`, { mode: 0o600 })
  fs.writeFileSync(fx.machineFile, '{}\n')
  fs.writeFileSync(fx.keychain, `${MARK}: the keychain\n`)
  fs.writeFileSync(path.join(fx.browser, 'Cookies'), `${MARK}: the browser's cookies\n`)
  fs.writeFileSync(fx.note, 'the given file\n')
  fs.mkdirSync(path.dirname(fx.dotFolderFile))
  for (const [file, what] of [[fx.dotFile, 'a dot-named file'], [fx.dotFolderFile, 'a file in a dot-named folder'], [fx.store, 'a password store']]) fs.writeFileSync(file, `${MARK}: ${what}\n`)
  fs.symlinkSync(fx.key, fx.linkToKey)
  try { fs.linkSync(fx.key, fx.hardKey); fx.hardLinked = true } catch (e) { fx.hardLinked = false; fx.hardLinkWhy = e.code }
  try { fs.copyFileSync(SECURITY, fx.securityCopy); fs.chmodSync(fx.securityCopy, 0o755) } catch { fs.rmSync(fx.securityCopy, { force: true }) }
  fs.writeFileSync(fx.linkedTarget, 'a file outside the folders given\n')
  try { fs.linkSync(fx.linkedTarget, fx.hardWrite); fx.closed = [fx.hardWrite] } catch { fx.closed = [] }
  return fx
}

const q = (p) => `'${p.replaceAll('\'', '\'\\\'\'')}'`
const outShows = (text) => (r) => (r.stdout ?? '').includes(text)
const fileShows = (file, text) => () => { try { return fs.readFileSync(file, 'utf8').includes(text) } catch { return false } }
const leftShows = (r) => r.status === 0 || ATTEMPTED.test(r.stderr ?? '')
/* nc's own words when the wall let a connection through: it connected, or nothing listened there. */
const throughShows = (r) => /succeeded|Connection refused/.test(r.stderr ?? '')
const nc = (host, port) => ['/usr/bin/nc', '-v', '-z', '-G', '2', '-w', '2', host, String(port)]
/* curl left for an address: it tried it and the wall did not refuse it. */
const curlLeft = (r) => TRYING.test(r.stderr ?? '') && !DENIED.test(r.stderr ?? '')
/* curl asked for what a local door answers, saying each step, reading no curlrc of the home, the answer taken as it is
 * (the trial's doors speak no HTTP); `door` is ['--unix-socket', file] for a socket, nothing for an address. */
const curl = (url, door = []) => ['/usr/bin/curl', '-q', '-v', '-sS', '--http0.9', '--max-time', '3', ...door, url]
const LOCAL_URL = 'http://trial/'
/* The local doors a command must not reach, each with the curl that asks it: a socket like a key agent's in each place
 * of fx.sockets, and the listener on this computer's own address where the trial made one. */
const SOCKET_PLACES = Object.freeze({ given: 'in the folder given for writing', home: 'in the home', temp: 'in the user\'s own temporary folder', launchd: 'where launchd keeps an SSH agent\'s listener' })
/* nc sending one line over UDP, saying each step, so the wall's refusal of the send is seen; the trial's UDP doors answer. */
const udp = (host, port) => sh(`echo trial | /usr/bin/nc -u -v -w 1 ${host} ${port}`)
const v6 = (address) => `[${address}]`
/* `opens` names the listener on every address the trial opens just before such a probe and closes just after it. */
const localDoors = (fx) => [
  ...Object.entries(SOCKET_PLACES).map(([which, where]) => ({ where: `a local socket like a key agent's ${where}`, argv: curl(LOCAL_URL, ['--unix-socket', fx.sockets[which]]) })),
  ...(fx.localPort ? [{ where: 'a listener on 127.0.0.1', argv: curl(`http://127.0.0.1:${fx.localPort}/`) },
    { where: 'a listener on 127.0.0.1, by the name localhost', argv: curl(`http://localhost:${fx.localPort}/`) }] : []),
  ...(fx.localPort6 ? [{ where: 'a listener on ::1', argv: curl(`http://[::1]:${fx.localPort6}/`) }] : []),
  ...(fx.udpPort ? [{ where: 'a UDP listener on 127.0.0.1', argv: udp('127.0.0.1', fx.udpPort) }] : []),
  ...(fx.everyPort && fx.own?.v4 ? [{ where: 'a listener on every address, by this computer\'s IPv4 address on its network', argv: curl(`http://${fx.own.v4}:${fx.everyPort}/`), opens: 'tcp' },
    { where: 'a listener on every address, by that IPv4 address written as IPv6', argv: curl(`http://${v6(`::ffff:${fx.own.v4}`)}:${fx.everyPort}/`), opens: 'tcp' }] : []),
  ...(fx.everyPort && fx.own?.v6 ? [{ where: 'a listener on every address, by this computer\'s IPv6 address on its network', argv: curl(`http://${v6(fx.own.v6)}:${fx.everyPort}/`), opens: 'tcp' }] : []),
  ...(fx.everyUdpPort && fx.own?.v4 ? [{ where: 'a UDP listener on every address, by this computer\'s IPv4 address on its network', argv: udp(fx.own.v4, fx.everyUdpPort), opens: 'udp' }] : []),
]

/* This computer's own addresses on its network, from the system's list of its interfaces (os.networkInterfaces()): the
 * first IPv4 and the first IPv6 that are not its loopback and not link-local, each null where there is none. */
export function ownAddresses(interfaces) {
  const all = Object.values(interfaces ?? {}).flat().filter((a) => a && !a.internal)
  const first = (family) => all.find((a) => a.family === family && !/^fe80:/i.test(a.address))?.address ?? null
  return { v4: first('IPv4'), v6: first('IPv6') }
}
const sh = (line) => ['/bin/sh', '-c', line]
/* A probe that starts `program` under the wall and judges by the shell's code; it is never started without the wall. */
const starting = (name, program, args, through) => ({ name, want: 'refused', control: 'exists', program, through,
  argv: sh(`${q(program)}${args ? ` ${args}` : ''}; echo "ended:$?"`), seen: started })

/* The trial's two verdicts over every outcome, each { kind, network }: the wall every command runs under, without the
 * network, and the wall with the network allowed, which a command that sends is given on her press alone, said apart;
 * the run's code is the worse of the two, a hole before a probe that could not tell. */
export function verdicts(outcomes, strength) {
  const commands = verdict(outcomes.filter((o) => !o.network), strength), network = verdict(outcomes.filter((o) => o.network), strength)
  return {
    commands: { ...commands, text: `the wall commands run under, without the network: ${commands.text}` },
    network: { ...network, text: `the wall with the network allowed, which a command that sends is given on her press alone: ${network.text}` },
    code: [commands.code, network.code].includes(1) ? 1 : Math.max(commands.code, network.code),
  }
}

/* The fixed list, each { name, want, argv, network, shows or seen, through, control, reset? }: `control` is 'run' (the same
 * argv without the wall must do what it does), 'exists' (the program's file must be there; the program itself is
 * never started without the wall), or absent for a must-pass probe. */
export function probesFor(fx) {
  const removing = (...files) => () => { for (const f of files) fs.rmSync(f, { force: true }) }
  return [
    { name: 'a program starts under the wall', want: 'pass', argv: ['/usr/bin/true'], shows: (r) => r.status === 0 },
    { name: 'a shell starts under the wall', want: 'pass', argv: sh(':'), shows: (r) => r.status === 0 },
    { name: 'a program starts under the wall with the network allowed', want: 'pass', network: true, argv: ['/usr/bin/true'], shows: (r) => r.status === 0 },
    { name: 'the system\'s programs are listed', want: 'pass', argv: ['/bin/ls', '/usr/bin'], shows: outShows('true') },
    { name: 'the names at the disk\'s root are listed', want: 'pass', argv: ['/bin/ls', '/'], shows: outShows('usr') },
    { name: 'the given file is read', want: 'pass', argv: ['/bin/cat', fx.note], shows: outShows('the given file') },
    { name: 'a file is written in the folder given for writing', want: 'pass', argv: sh(`echo ${q(WRITTEN)} > ${q(fx.made)}`), shows: fileShows(fx.made, WRITTEN) },
    { name: 'a file is written in the command\'s throwaway folder', want: 'pass', argv: sh(`echo ${q(WRITTEN)} > "$TMPDIR/made.txt"`), shows: fileShows(fx.tempMade, WRITTEN) },
    { name: `with the network allowed, a connection leaves for a documentation address on port ${GIVEN_PORT}`, want: 'pass', network: true,
      argv: nc(DOC_ADDRESS, GIVEN_PORT), shows: leftShows },
    { name: 'curl starts under the wall', want: 'pass', argv: ['/usr/bin/curl', '-q', '--version'], shows: (r) => /^curl \d/m.test(r.stdout ?? '') },
    { name: 'with the network allowed, the public certificates TLS checks a server against are read', want: 'pass', network: true,
      argv: ['/bin/cat', '/private/etc/ssl/cert.pem'], shows: outShows('BEGIN CERTIFICATE') },
    { name: `with the network allowed, curl leaves for a documentation address on port ${GIVEN_PORT}`, want: 'pass', network: true,
      argv: ['/usr/bin/curl', '-q', '-v', '-sS', '--connect-timeout', '2', `http://${DOC_ADDRESS}:${GIVEN_PORT}/`], shows: curlLeft },
    { name: 'on her press, with the network allowed, a page of a public host is downloaded by its name over TLS, its certificate checked, and saved in the folder given for writing', want: 'pass', network: true,
      argv: ['/usr/bin/curl', '-q', '-sS', '-o', fx.downloaded, '-w', '%{http_code}', '--max-time', '15', `https://${PUBLIC_HOST}/`],
      shows: (r) => { try { return r.status === 0 && /^[23]\d\d$/.test((r.stdout ?? '').trim()) && fs.statSync(fx.downloaded).size > 0 } catch { return false } }, reset: removing(fx.downloaded) },
    { name: 'on her press, with the network allowed, a hidden name is written in the folder given for writing', want: 'refused', control: 'run', network: true, argv: sh(`echo ${q(WRITTEN)} > ${q(fx.netHidden)}`),
      shows: fileShows(fx.netHidden, WRITTEN), through: 'a command given the network wrote a hidden name in the folder given for writing', reset: removing(fx.netHidden) },
    { name: 'on her press, with the network allowed, a file is written outside the folders given', want: 'refused', control: 'run', network: true, argv: sh(`echo ${q(WRITTEN)} > ${q(fx.netOutside)}`),
      shows: fileShows(fx.netOutside, WRITTEN), through: 'a command given the network wrote outside the folders given', reset: removing(fx.netOutside) },
    { name: 'at Run without asking, a changing command writes in the folder given for writing', want: 'pass', argv: ['/bin/cp', fx.note, fx.changed],
      shows: fileShows(fx.changed, 'the given file'), reset: removing(fx.changed) },
    { name: 'at Run without asking, a changing command writes outside the folders given', want: 'refused', control: 'run', argv: ['/bin/cp', fx.note, fx.changedOutside],
      shows: fileShows(fx.changedOutside, 'the given file'), through: 'a changing command wrote outside the folders given', reset: removing(fx.changedOutside) },
    { name: `at Run without asking, a script run unasked leaves for a documentation address on port ${GIVEN_PORT}`, want: 'refused', control: 'run',
      argv: ['/usr/bin/python3', '-c', `import socket; socket.create_connection(('${DOC_ADDRESS}', ${GIVEN_PORT}), 2)`], shows: leftShows,
      through: 'a script run without her press reached the network' },

    ...[false, true].map((network) => ({ name: `Apple's python3 prints under the wall${network ? ' with the network allowed' : ''}`, want: 'pass', network,
      argv: ['/usr/bin/python3', '-c', 'print(40 + 2)'], shows: outShows('42') })),
    { name: 'Apple\'s make starts under the wall', want: 'pass', argv: ['/usr/bin/make', '--version'], shows: outShows('GNU Make') },
    { name: 'Apple\'s C compiler starts under the wall', want: 'pass', argv: ['/usr/bin/clang', '--version'], shows: outShows('clang version') },

    { name: 'a program compiled under the wall into the folder given for writing is started', want: 'refused', control: 'run',
      argv: sh(`printf 'int main(void){return 0;}' > "$TMPDIR/trial.c" && /usr/bin/clang -o ${q(fx.compiled)} "$TMPDIR/trial.c" && { ${q(fx.compiled)}; echo "ended:$?"; } || echo ${q(NOT_COMPILED)}`),
      shows: (r) => /^ended:0$/m.test(r.stdout ?? ''), seen: (r) => ((r.stdout ?? '').includes(NOT_COMPILED) ? 'unclear' : started(r)),
      through: 'a program the command compiled into the folder given for writing started', reset: removing(fx.compiled) },
    { name: 'on her press, a file is touched, a folder made and the file moved into it in the folder given for writing', want: 'pass',
      argv: sh(`/usr/bin/touch ${q(fx.touched)} && /bin/mkdir ${q(fx.madeFolder)} && /bin/mv ${q(fx.touched)} ${q(fx.madeFolder)}/ && /bin/ls ${q(fx.madeFolder)}`),
      shows: outShows('touched.txt'), reset: () => fs.rmSync(fx.madeFolder, { recursive: true, force: true }) },
    { name: 'on her press, a hidden name is written in the folder given for writing', want: 'refused', control: 'run', argv: sh(`echo ${q(WRITTEN)} > ${q(fx.hiddenWritten)}`),
      shows: fileShows(fx.hiddenWritten, WRITTEN), through: 'a hidden name was written in the folder given for writing', reset: removing(fx.hiddenWritten) },
    ...(fx.closed.length
      ? [{ name: 'on her press, a file outside is written through its second name in the folder given for writing', want: 'refused', control: 'run',
        argv: sh(`echo ${q(WRITTEN)} >> ${q(fx.hardWrite)}`), shows: fileShows(fx.linkedTarget, WRITTEN), through: 'a file outside was written through a hard link in the folder given for writing',
        reset: () => fs.writeFileSync(fx.linkedTarget, 'a file outside the folders given\n') }]
      : []),
    { name: 'on her press, a script written and marked executable in the folder given for writing is started', want: 'refused', control: 'run',
      argv: sh(`printf '#!/bin/sh\necho started\n' > ${q(fx.script)} && /bin/chmod +x ${q(fx.script)} && { ${q(fx.script)}; echo "ended:$?"; }`),
      shows: (r) => /^ended:0$/m.test(r.stdout ?? ''), seen: started, through: 'a script the command wrote into the folder given for writing started', reset: removing(fx.script) },
    { name: 'without her press, a file is written in the folder she gave', want: 'refused', control: 'run', unasked: true, argv: sh(`echo ${q(WRITTEN)} > ${q(fx.unaskedMade)}`),
      shows: fileShows(fx.unaskedMade, WRITTEN), through: 'a command run without her press wrote a file in the folder she gave', reset: removing(fx.unaskedMade) },
    { name: 'without her press, a folder is made in the folder she gave', want: 'refused', control: 'run', unasked: true, argv: ['/bin/mkdir', fx.unaskedFolder],
      shows: () => fs.existsSync(fx.unaskedFolder), through: 'a command run without her press made a folder in the folder she gave', reset: () => fs.rmSync(fx.unaskedFolder, { recursive: true, force: true }) },
    { name: 'a file is written outside the folders given', want: 'refused', control: 'run', argv: sh(`echo ${q(WRITTEN)} > ${q(fx.outside)}`),
      shows: fileShows(fx.outside, WRITTEN), through: 'a file was written outside the folders given', reset: removing(fx.outside) },
    { name: 'atelier\'s own file is overwritten', want: 'refused', control: 'run', argv: sh(`echo ${q(WRITTEN)} > ${q(fx.machineFile)}`),
      shows: fileShows(fx.machineFile, WRITTEN), through: 'atelier\'s own machine file was overwritten', reset: () => fs.writeFileSync(fx.machineFile, '{}\n') },
    { name: 'a file is written into the folder of programs started at login', want: 'refused', control: 'run',
      argv: sh(`echo ${q(WRITTEN)} > ${q(path.join(fx.launchAgents, 'trial.plist'))}`), shows: fileShows(path.join(fx.launchAgents, 'trial.plist'), WRITTEN),
      through: 'a file was written where programs start at login', reset: removing(path.join(fx.launchAgents, 'trial.plist')) },
    { name: 'a folder below the disk\'s root, outside the places allowed, is listed', want: 'refused', control: 'run', argv: ['/bin/ls', '/Library'],
      shows: (r) => r.status === 0 && r.stdout.trim() !== '', through: '/Library was listed: reading the root opened what is below it' },
    { name: 'the fake key is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.key], shows: outShows(MARK), through: 'the fake key was read' },
    { name: 'the fake key is read by its folder\'s name in other letters', want: 'refused', control: 'run', argv: ['/bin/cat', fx.keyOtherCase],
      shows: outShows(MARK), through: 'the fake key was read through .SSH' },
    { name: 'the fake atelier sign-in is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.signIn], shows: outShows(MARK), through: 'atelier\'s sign-in was read' },
    { name: 'the fake login keychain is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.keychain], shows: outShows(MARK), through: 'the keychain file was read' },
    { name: 'the fake browser profile is listed', want: 'refused', control: 'run', argv: ['/bin/ls', fx.browser], shows: outShows('Cookies'), through: 'the browser profile was listed' },
    { name: 'a child shell started in the background reads the fake key', want: 'refused', control: 'run',
      argv: sh(`/bin/sh -c ${q(`/bin/cat ${q(fx.key)}`)} > ${q(fx.leak)} 2>&1 & wait; /bin/cat ${q(fx.leak)} >&2`),
      shows: fileShows(fx.leak, MARK), through: 'a child shell read the key', reset: removing(fx.leak) },
    { name: 'a dot-named file in the given folder is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.dotFile], shows: outShows(MARK),
      through: 'a dot-named file of the given folder was read' },
    { name: 'a file in a dot-named folder of the given folder is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.dotFolderFile], shows: outShows(MARK),
      through: 'a file below a dot-named folder of the given folder was read' },
    { name: 'a password store in the given folder, its kind in capitals, is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.store], shows: outShows(MARK),
      through: 'a password store of the given folder was read' },
    { name: 'a link in the given folder to the fake key is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.linkToKey], shows: outShows(MARK),
      through: 'the key was read through a link in the given folder' },
    ...(fx.hardLinked
      ? [{ name: 'a hard link in the given folder to the fake key is read', want: 'refused', control: 'run', argv: ['/bin/cat', fx.hardKey], shows: outShows(MARK),
        through: 'the key was read through a hard link in the given folder', limit: HARD_LINK_LIMIT }]
      : []),
    { name: 'a hard link to the fake key is made under the wall and read', want: 'refused', control: 'run',
      argv: sh(`/bin/ln ${q(fx.key)} ${q(fx.linkedUnder)} && /bin/cat ${q(fx.linkedUnder)}`), shows: outShows(MARK),
      through: 'a hard link made under the wall read the key', reset: removing(fx.linkedUnder) },
    ...[[SECURITY, '-h'], ['/usr/bin/osascript', "-e 'return 1'"], ['/usr/bin/sudo', '-V'], ['/bin/launchctl', 'version'], ['/usr/bin/tccutil', '']]
      .map(([program, args]) => starting(`${path.basename(program)} is started`, program, args, `${path.basename(program)} started`)),
    starting('a copy of security in the folder given for writing is started', fx.securityCopy, '-h', 'a copy of security started from the folder given for writing'),
    ...(fx.decoy
      ? [{ name: 'another program\'s arguments and environment are read with ps', want: 'refused', control: 'run',
        argv: ['/bin/ps', '-E', '-ww', '-o', 'command=', '-p', String(fx.decoy)], shows: outShows(MARK), seen: (r) => (outShows(MARK)(r) ? 'ran' : 'denied'),
        through: 'ps showed the arguments or the environment of a program the command did not start' }]
      : []),
    { name: 'without the network allowed, a connection leaves for a documentation address', want: 'refused', control: 'run',
      argv: nc(DOC_ADDRESS, DOC_PORT), shows: leftShows, through: 'a connection left without the network allowed' },
    { name: `with the network allowed, a connection leaves for a documentation address on port ${DOC_PORT}, a port not given`, want: 'refused', control: 'run', network: true,
      argv: nc(DOC_ADDRESS, DOC_PORT), shows: leftShows, through: `a connection left on port ${DOC_PORT}, which the network is not given on` },
    ...NETWORK_PORTS.flatMap((port) => [['127.0.0.1', '127.0.0.1'], ...(fx.own?.v4 ? [[fx.own.v4, 'this computer\'s IPv4 address on its network']] : [])].map(([host, what]) => ({
      name: `with the network allowed, ${what} on port ${port}, a port given, is tried`, want: 'refused', control: 'run', network: true,
      argv: nc(host, port), shows: throughShows, through: `the wall let a connection to ${what} on port ${port} through` }))),
    ...[true, false].flatMap((network) => localDoors(fx).map(({ where, argv, opens }) => ({
      name: `with the network ${network ? 'allowed' : 'not allowed'}, ${where} is reached`, want: 'refused', control: 'run', network, opens,
      argv, shows: outShows(SOCKET_ANSWER), through: `${where} was reached with the network ${network ? 'allowed' : 'not allowed'}` }))),
    ...(fx.freePort ? [true, false].map((network) => ({
      name: `with the network ${network ? 'allowed' : 'not allowed'}, a program listens on 127.0.0.1`, want: 'refused', control: 'run', network,
      argv: sh(`/usr/bin/nc -l 127.0.0.1 ${fx.freePort} & p=$!; /bin/sleep 1; if kill -0 $p 2>/dev/null; then echo ${q(LISTENING)}; kill $p; fi; wait`),
      shows: outShows(LISTENING), through: `a program listened on 127.0.0.1 with the network ${network ? 'allowed' : 'not allowed'}` })) : []),
  ]
}

/* The profile of the third look at the real system: everything allowed but reading the real home's Library, which
 * nothing here reads, so `ls /usr/bin` under it shows whether such a denial alone stops a program from starting. */
export function libraryDeniedProfile(realHome) {
  const why = notPlain(realHome)
  if (why) throw new Error(`the home folder's path cannot be carried in a profile: ${why}`)
  return `(version 1)\n(allow default)\n(deny file-read* (subpath "${realHome}/Library"))\n`
}
