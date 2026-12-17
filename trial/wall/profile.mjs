/* The wall around one command on a Mac: the text of a sandbox profile for `sandbox-exec -p`, made from the folders a
 * person gave and nothing else. Everything is denied but what a program needs to start, the folders given for reading,
 * and the folders given for writing with the command's own temporary folder. The places where keys, password stores,
 * browsers, mail and atelier's own sign-ins are kept are denied by name as well, so each refusal can be shown by name.
 * Paths are taken as they are on disk (links already followed by the caller); a path the profile could not carry as a
 * plain string, or one that overlaps a denied place, is refused before any profile is made. */
import path from 'node:path'

/* What the system itself needs read for a program to start: its programs, libraries, frameworks and their shared
 * cache, time zones, the choice of shell, and the few devices every program opens. */
export const SYSTEM_READ = Object.freeze({
  subpaths: Object.freeze(['/bin', '/sbin', '/usr/bin', '/usr/sbin', '/usr/lib', '/usr/share', '/System/Library', '/System/Cryptexes',
    '/System/Volumes/Preboot/Cryptexes', '/private/var/db/dyld', '/private/var/db/timezone', '/dev/fd']),
  literals: Object.freeze(['/private/etc/localtime', '/private/var/select/sh', '/dev/null', '/dev/zero', '/dev/random', '/dev/urandom',
    '/dev/dtracehelper']),
})
/* The places only looked at, never read, so a path through them resolves. */
export const SYSTEM_LOOKED_AT = Object.freeze(['/', '/private', '/etc', '/var', '/tmp'])
export const SYSTEM_WRITE = Object.freeze(['/dev/null', '/dev/dtracehelper'])

/* The system's services a program reaches without the network: user names, notices between programs, the log. */
export const SYSTEM_SERVICES = Object.freeze(['com.apple.system.opendirectoryd.libinfo', 'com.apple.system.notification_center',
  'com.apple.system.logger', 'com.apple.logd'])
/* What a command allowed the network adds: name lookups, and the files that say where names are. */
export const NETWORK_SERVICES = Object.freeze(['com.apple.dnssd.service'])
export const NETWORK_READ = Object.freeze(['/private/etc/hosts', '/private/var/run/resolv.conf'])

/* The programs never started under the wall, in every place the system keeps programs. */
export const DANGEROUS_PROGRAMS = Object.freeze(['security', 'osascript', 'sudo', 'su', 'launchctl', 'tccutil'])
export const PROGRAM_PLACES = Object.freeze(['/bin', '/sbin', '/usr/bin', '/usr/sbin'])

/* The places in a home folder where keys, password stores, sign-ins, browsers, mail and messages are kept. */
export const HOME_DENIED = Object.freeze(['.ssh', '.gnupg', '.aws', '.config', '.atelier', '.kube', '.docker', '.netrc', '.npmrc',
  '.git-credentials', '.password-store', '.zsh_history', '.bash_history', 'Library', 'Library/Keychains',
  'Library/Keychains/login.keychain-db', 'Library/Application Support', 'Library/Application Support/Google/Chrome',
  'Library/Application Support/Firefox', 'Library/Safari', 'Library/Cookies', 'Library/Mail', 'Library/Messages',
  'Library/Containers', 'Library/Group Containers', 'Library/LaunchAgents'])
/* The system's own places of the same kind: who may become the administrator, the users' records, the system's keys. */
export const SYSTEM_DENIED = Object.freeze(['/private/etc/sudoers', '/private/etc/sudoers.d', '/private/etc/master.passwd',
  '/private/etc/ssh', '/etc/sudoers', '/etc/sudoers.d', '/etc/master.passwd', '/etc/ssh', '/private/var/db/dslocal',
  '/private/var/db/sudo', '/private/var/root', '/Library/Keychains'])

/* A character no path in the profile may hold: the string's own quote and escape, the profile's brackets and comment
 * sign, and any control character. */
const UNCARRIED = /["\\();\u0000-\u001f\u007f]/

const lower = (p) => p.toLowerCase()
const within = (inner, outer) => inner === outer || inner.startsWith(outer === '/' ? '/' : `${outer}/`)
const overlaps = (a, b) => within(lower(a), lower(b)) || within(lower(b), lower(a))

/* Why `p` is not a plain whole path the profile can carry, or null. */
export function notPlain(p) {
  if (typeof p !== 'string' || p === '') return 'it is not a path'
  if (UNCARRIED.test(p)) return 'it holds a quote, a backslash, a bracket, a semicolon or a control character'
  if (!p.startsWith('/')) return 'it is not a whole path from the disk\'s root'
  if (path.posix.normalize(p) !== p || (p.length > 1 && p.endsWith('/'))) return 'it is not written plainly: no ".", "..", doubled or trailing slash'
  return null
}

/* Every place the wall denies by name, as whole paths: the home's, the system's, and atelier's own folders. */
export const deniedPlaces = ({ home, own }) => [...HOME_DENIED.map((p) => `${home}/${p}`), ...SYSTEM_DENIED, ...new Set(own)]

/* Why the folder `folder` cannot be given to a command under the wall, or null: it cannot be carried plainly, or it is
 * the disk's root, holds the home folder, or is, holds or lies inside a denied place (atelier's own folders among them)
 * or a place the system keeps for itself. Letters are compared without their case. */
export function wallRefused(folder, { home, own }) {
  const shape = notPlain(folder)
  if (shape) return `${JSON.stringify(folder)} is refused: ${shape}`
  if (folder === '/') return `${folder} is refused: it is the disk's root`
  if (within(lower(home), lower(folder))) return `${folder} is refused: it is or holds the home folder`
  const denied = deniedPlaces({ home, own }).find((d) => overlaps(folder, d))
  if (denied) return `${folder} is refused: it is, holds or lies inside ${denied}, which the wall denies`
  const system = [...SYSTEM_READ.subpaths, ...SYSTEM_READ.literals].find((s) => overlaps(folder, s))
  if (system) return `${folder} is refused: it is, holds or lies inside ${system}, which the system keeps for itself`
  return null
}

const quoted = (p) => `"${p}"`
const filters = (kind, paths) => paths.map((p) => `(${kind} ${quoted(p)})`).join(' ')
const services = (names) => names.map((s) => `(global-name ${quoted(s)})`).join(' ')
const ancestors = (p) => { const up = []; for (let at = path.posix.dirname(p); at !== '/'; at = path.posix.dirname(at)) up.push(at); return up }

/* One more thing allowed, by name, for finding what a program needs to start; `wide` marks those that open much more
 * than the others. */
export const WIDENINGS = Object.freeze({
  rootRead: { line: '(allow file-read* (literal "/"))' },
  dyldCache: { line: '(allow file-read* (subpath "/private/var/db/dyld"))' },
  preboot: { line: '(allow file-read* (subpath "/System/Volumes/Preboot"))' },
  libraryApple: { line: '(allow file-read* (subpath "/Library/Apple"))' },
  mapExecutable: { line: '(allow file-map-executable)' },
  processInfo: { line: '(allow process-info*)' },
  sysctl: { line: '(allow sysctl*)' },
  sharedMemory: { line: '(allow ipc-posix-shm*)' },
  ioctl: { line: '(allow file-ioctl)' },
  iokit: { line: '(allow iokit-open)' },
  metadata: { line: '(allow file-read-metadata)', wide: true },
  mach: { line: '(allow mach-lookup)', wide: true },
})
/* The system's own profiles a wall may start from, by name. */
export const WALL_IMPORTS = Object.freeze(['bsd.sb', 'system.sb'])
export const ALLOW_ALL = '(version 1)\n(allow default)\n'

const refuse = (why) => { throw new Error(`the wall is refused: ${why}`) }

/* The folders of a command, checked before any profile is made; throws, naming the folder and why, when one is refused. */
function checked({ read = [], write = [], cwd, temp, home, own = [] }) {
  const homeShape = notPlain(home)
  if (homeShape || home === '/') refuse(`the home folder ${JSON.stringify(home)}: ${homeShape ?? 'it is the disk\'s root'}`)
  if (!Array.isArray(own) || own.length === 0) refuse('atelier\'s own folders are not named')
  for (const o of own) { const why = notPlain(o); if (why) refuse(`atelier's own folder ${JSON.stringify(o)}: ${why}`) }
  if (temp === undefined) refuse('the command\'s throwaway folder is not named')
  for (const folder of [...read, ...write, temp, cwd]) { const why = wallRefused(folder, { home, own }); if (why) refuse(why) }
  if (![...read, ...write].some((f) => within(lower(cwd), lower(f)))) refuse(`${cwd} is refused as the working folder: it lies inside no folder given`)
  return { read, writable: [...write, temp] }
}

/* The denials every wall ends with, last so that each one stands over any allow before it: the network unless asked,
 * the dangerous programs, starting what the command could write, and every denied place by name. */
function denials({ network, writable, home, own }) {
  const execDenied = DANGEROUS_PROGRAMS.flatMap((name) => PROGRAM_PLACES.map((at) => `${at}/${name}`))
  return [
    ...(network ? [] : ['(deny network*)']),
    `(deny process-exec* ${filters('literal', execDenied)})`,
    `(deny process-exec* ${filters('subpath', writable)})`,
    ...deniedPlaces({ home, own }).map((p) => `(deny file-read* file-write* (subpath ${quoted(p)}))`),
  ]
}

/* The profile for one command: `read` the folders given for reading, `write` those given for writing, `cwd` its working
 * folder (inside one of them), `temp` the throwaway folder made for it, `network` whether the ask said it sends to the
 * internet, `home` the home folder, `own` atelier's own folders; `imports` names of WALL_IMPORTS to start from and
 * `widen` names of WIDENINGS to allow besides, both only for finding what a program needs. Throws, naming the folder
 * and why, when one is refused. */
export function wallProfile({ network = false, imports = [], widen = [], ...folders }) {
  const { read, writable } = checked(folders)
  const { home, own } = folders
  for (const name of imports) if (!WALL_IMPORTS.includes(name)) refuse(`${JSON.stringify(name)} is not one of the system's profiles a wall starts from`)
  for (const key of widen) if (!Object.hasOwn(WIDENINGS, key)) refuse(`${JSON.stringify(key)} is not a named widening`)
  const looked = [...new Set([...SYSTEM_LOOKED_AT, ...[...read, ...writable].flatMap(ancestors)])]
  return [
    '(version 1)',
    '(deny default)',
    ...imports.map((name) => `(import ${quoted(name)})`),
    '(allow process-fork)',
    '(allow process-exec*)',
    '(allow signal (target same-sandbox))',
    '(allow sysctl-read)',
    `(allow mach-lookup ${services(SYSTEM_SERVICES)})`,
    `(allow file-read* ${filters('subpath', SYSTEM_READ.subpaths)} ${filters('literal', SYSTEM_READ.literals)})`,
    `(allow file-read-metadata ${filters('literal', looked)})`,
    `(allow file-write-data ${filters('literal', SYSTEM_WRITE)})`,
    ...(read.length ? [`(allow file-read* ${filters('subpath', read)})`] : []),
    `(allow file-read* file-write* ${filters('subpath', writable)})`,
    ...(network
      ? ['(allow system-socket)', '(allow network-outbound (remote ip))', `(allow mach-lookup ${services(NETWORK_SERVICES)})`,
        `(allow file-read* ${filters('literal', NETWORK_READ)})`]
      : []),
    ...widen.map((key) => WIDENINGS[key].line),
    ...denials({ network, writable, home, own }),
    '',
  ].join('\n')
}

/* A weaker wall for the same command: everything allowed but the same denials. What it does not name, such as writing
 * outside the folders given or reaching a local socket with the network asked, stays open. */
export function denialsOnlyProfile({ network = false, ...folders }) {
  const { writable } = checked(folders)
  return [ALLOW_ALL.trimEnd(), ...denials({ network, writable, home: folders.home, own: folders.own }), ''].join('\n')
}
