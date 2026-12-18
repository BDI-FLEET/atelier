/* atelier · the wall around one command on a Mac: the text of a sandbox profile for `sandbox-exec -p`, made from the
 * folders a person gave and nothing else, and the rule for the systems it was verified on (trial/wall, its README).
 *
 * Everything is denied but what a program needs to start, Apple's developer tools for reading (DEVELOPER_TOOLS), the
 * folders given for reading, and the folders given for writing with the command's own throwaway folder. The places where keys, password stores, browsers, mail and atelier's
 * own sign-ins are kept are denied by name as well, and so is each file of a given folder that has another name on the
 * disk (`closed`), which a wall that matches paths would otherwise read by the name inside the folder. Inside each
 * given folder every name beginning with a dot, and everything below it, and every file of a kind never copied
 * (machine.js NEVER_COPIED_KINDS, in any letters) are denied by pattern (hiddenIn). Paths are taken as
 * they are on disk (links already followed by the caller); a path the profile could not carry as a plain string, or one
 * that overlaps a denied place, is refused before any profile is made.
 *
 * Kept free of packages (node builtins, machine.js and limits.js); the trial (trial/wall/profile.mjs) reads its profile from here.
 */
import path from 'node:path';
import { NEVER_COPIED_KINDS } from './machine.js';
import { NETWORK_PORTS } from './limits.js';

/* The program that runs a command under a profile, at its one place on a Mac. */
export const SANDBOX = '/usr/bin/sandbox-exec';
/* The macOS the wall was verified on by the trial (trial/wall/README.md): the wall is trusted only on it or a later one. */
export const WALL_VERIFIED_ON = '27.2.1';
/* The macOS versions before WALL_VERIFIED_ON on which the wall without the network was tried by the trial and held
 * (trial/wall/README.md says each run): each alone, never the versions between. The wall given the network is taken
 * on none of them. */
export const WALL_VERIFIED_ALSO = Object.freeze(['27.0.1']);

/* What the system itself needs read for a program to start: its programs, libraries, frameworks and their shared
 * cache, time zones, the choice of shell, the public configuration its TLS library reads as a program linked to it
 * starts, the few devices every program opens, and the disk's root as itself alone (the names of its entries, nothing
 * below them), without which no program starts. */
export const SYSTEM_READ = Object.freeze({
  subpaths: Object.freeze(['/bin', '/sbin', '/usr/bin', '/usr/sbin', '/usr/lib', '/usr/share', '/System/Library', '/System/Cryptexes',
    '/System/Volumes/Preboot/Cryptexes', '/private/var/db/dyld', '/private/var/db/timezone', '/dev/fd']),
  literals: Object.freeze(['/', '/private/etc/localtime', '/private/var/select/sh', '/private/etc/ssl/openssl.cnf', '/dev/null', '/dev/zero', '/dev/random', '/dev/urandom',
    '/dev/dtracehelper']),
});
/* Apple's developer tools, read and never written: the Command Line Tools folder, the link that names the active tools,
 * and the details (never the names inside) of the two folders above them. With them the system's launchers in /usr/bin
 * for those tools start under the wall: python3 and pip3, git, make, and the compilers (clang, cc, c++, swift) among
 * them. Like every program here they write only where a command may write, never start from there, and have the
 * network only where it is given. */
export const DEVELOPER_TOOLS = Object.freeze({
  subpaths: Object.freeze(['/Library/Developer/CommandLineTools']),
  literals: Object.freeze(['/private/var/select/developer_dir']),
  lookedAt: Object.freeze(['/Library', '/Library/Developer']),
});

/* The places only looked at, never read, so a path through them resolves. */
export const SYSTEM_LOOKED_AT = Object.freeze(['/', '/private', '/etc', '/var', '/tmp']);
export const SYSTEM_WRITE = Object.freeze(['/dev/null', '/dev/dtracehelper']);

/* The system's services a program reaches without the network: user names, notices between programs, the log. */
export const SYSTEM_SERVICES = Object.freeze(['com.apple.system.opendirectoryd.libinfo', 'com.apple.system.notification_center',
  'com.apple.system.logger', 'com.apple.logd']);
/* What a command allowed the network adds: the service that checks a server's certificate against the system's trust,
 * the public certificates the system's TLS library opens before it asks that service, and the one local socket the
 * system resolves names through. It reaches the internet's addresses of one family (INTERNET) and nothing that listens
 * on this computer: no other local socket (a key agent's, a container engine's, launchd's listeners), which no allow
 * names, no listening, which no allow names, and none of this computer's own addresses (NETWORK_DENIALS). */
export const NETWORK_SERVICES = Object.freeze(['com.apple.TrustEvaluationAgent']);
export const NETWORK_READ = Object.freeze(['/private/etc/ssl/cert.pem']);
export const NAME_SOCKET = '/private/var/run/mDNSResponder';
/* IPv4 alone: over IPv6 this computer's own IPv4 address can be named as an IPv4-mapped address, which LOOPBACK does
 * not match and a profile cannot name. */
export const INTERNET = 'ip4';
/* Every host, as a profile names it before a port: it names no other host but `localhost`. */
export const EVERY_HOST = '*';
/* Every address of this computer, every port, as a profile names them: 127.0.0.1, ::1 and the addresses of its
 * interfaces (trial/wall/README.md says which were seen). */
export const LOOPBACK = 'localhost:*';
/* The modifier a network denial written after the allow it narrows carries: on the verified macOS such a denial with no
 * modifier was not applied, and with one it held (trial/wall/README.md). */
export const HELD = '(with no-report)';
/* The line that closes the network in the wall without it; the wall given the network has the network part in its place. */
export const NETWORK_CLOSED = '(deny network*)';

/* The system's counters that hand out another program's arguments and environment (what `ps -E` reads), denied though
 * the system's other counters are read. */
export const PROCESS_WORDS = 'kern.procargs';

/* The programs never started under the wall, in every place the system keeps programs. */
export const DANGEROUS_PROGRAMS = Object.freeze(['security', 'osascript', 'sudo', 'su', 'launchctl', 'tccutil']);
export const PROGRAM_PLACES = Object.freeze(['/bin', '/sbin', '/usr/bin', '/usr/sbin']);

/* The places in a home folder where keys, password stores, sign-ins, browsers, mail and messages are kept. */
export const HOME_DENIED = Object.freeze(['.ssh', '.gnupg', '.aws', '.config', '.atelier', '.kube', '.docker', '.netrc', '.npmrc',
  '.git-credentials', '.password-store', '.zsh_history', '.bash_history', 'Library', 'Library/Keychains',
  'Library/Keychains/login.keychain-db', 'Library/Application Support', 'Library/Application Support/Google/Chrome',
  'Library/Application Support/Firefox', 'Library/Safari', 'Library/Cookies', 'Library/Mail', 'Library/Messages',
  'Library/Containers', 'Library/Group Containers', 'Library/LaunchAgents']);
/* The system's own places of the same kind: who may become the administrator, the users' records, the system's keys. */
export const SYSTEM_DENIED = Object.freeze(['/private/etc/sudoers', '/private/etc/sudoers.d', '/private/etc/master.passwd',
  '/private/etc/ssh', '/etc/sudoers', '/etc/sudoers.d', '/etc/master.passwd', '/etc/ssh', '/private/var/db/dslocal',
  '/private/var/db/sudo', '/private/var/root', '/Library/Keychains']);

/* A character no path in the profile may hold: the string's own quote and escape, the profile's brackets and comment
 * sign, and any control character. */
const UNCARRIED = /["\\();\u0000-\u001f\u007f]/;

const lower = (p) => p.toLowerCase();
const within = (inner, outer) => inner === outer || inner.startsWith(outer === '/' ? '/' : `${outer}/`);
const overlaps = (a, b) => within(lower(a), lower(b)) || within(lower(b), lower(a));

/* Why `p` is not a plain whole path the profile can carry, or null. */
export function notPlain(p) {
  if (typeof p !== 'string' || p === '') return 'it is not a path';
  if (UNCARRIED.test(p)) return 'it holds a quote, a backslash, a bracket, a semicolon or a control character';
  if (!p.startsWith('/')) return 'it is not a whole path from the disk\'s root';
  if (path.posix.normalize(p) !== p || (p.length > 1 && p.endsWith('/'))) return 'it is not written plainly: no ".", "..", doubled or trailing slash';
  return null;
}

/* Every place the wall denies by name, as whole paths: the home's, the system's, and atelier's own folders. */
export const deniedPlaces = ({ home, own }) => [...HOME_DENIED.map((p) => `${home}/${p}`), ...SYSTEM_DENIED, ...new Set(own)];

/* Why the folder `folder` cannot be given to a command under the wall, or null: it cannot be carried plainly, or it is
 * the disk's root, holds the home folder, or is, holds or lies inside a denied place (atelier's own folders among them)
 * or a place the system keeps for itself. Letters are compared without their case. */
export function wallRefused(folder, { home, own }) {
  const shape = notPlain(folder);
  if (shape) return `${JSON.stringify(folder)} is refused: ${shape}`;
  if (folder === '/') return `${folder} is refused: it is the disk's root`;
  if (within(lower(home), lower(folder))) return `${folder} is refused: it is or holds the home folder`;
  const denied = deniedPlaces({ home, own }).find((d) => overlaps(folder, d));
  if (denied) return `${folder} is refused: it is, holds or lies inside ${denied}, which the wall denies`;
  const system = [...SYSTEM_READ.subpaths, ...DEVELOPER_TOOLS.subpaths].filter((s) => overlaps(folder, s))
    .concat([...SYSTEM_READ.literals, ...DEVELOPER_TOOLS.literals].filter((s) => within(lower(s), lower(folder))))[0];
  if (system) return `${folder} is refused: it is, holds or lies inside ${system}, which the system keeps for itself`;
  return null;
}

const quoted = (p) => `"${p}"`;
const filters = (kind, paths) => paths.map((p) => `(${kind} ${quoted(p)})`).join(' ');
const services = (names) => names.map((s) => `(global-name ${quoted(s)})`).join(' ');
const ancestors = (p) => { const up = []; for (let at = path.posix.dirname(p); at !== '/'; at = path.posix.dirname(at)) up.push(at); return up; };

const isPort = (p) => Number.isInteger(p) && p > 0 && p < 2 ** 16;
/* The lines the wall given the network adds to the wall without it: its allows, after every other allow, every host on
 * the ports `ports` alone (NETWORK_PORTS, limits.js), and its denials, where the wall without it closes the network
 * (NETWORK_CLOSED). Throws when a port is not one. */
export function networkAllows(ports = NETWORK_PORTS) {
  if (!Array.isArray(ports) || ports.length === 0 || !ports.every(isPort)) refuse(`the ports ${JSON.stringify(ports)} are not ports`);
  return [`(allow network-outbound ${ports.map((port) => `(remote ${INTERNET} ${quoted(`${EVERY_HOST}:${port}`)})`).join(' ')})`,
    `(allow network-outbound (remote unix-socket (path-literal ${quoted(NAME_SOCKET)})))`, `(allow mach-lookup ${services(NETWORK_SERVICES)})`,
    `(allow file-read* ${filters('literal', NETWORK_READ)})`];
}
export const NETWORK_DENIALS = Object.freeze([`(deny network-outbound (remote ip ${quoted(LOOPBACK)}) ${HELD})`]);

/* The system's own profiles a wall may start from, by name. */
export const WALL_IMPORTS = Object.freeze(['bsd.sb', 'system.sb']);
export const ALLOW_ALL = '(version 1)\n(allow default)\n';

const refuse = (why) => { throw new Error(`the wall is refused: ${why}`); };
export const NETWORK_ALLOWS = Object.freeze(networkAllows());

/* The folders of a command, checked before any profile is made; throws, naming the folder and why, when one is refused.
 * The working folder lies inside a folder given or inside the command's throwaway folder; each file closed is a plain
 * whole path inside a folder given. */
function checked({ read = [], write = [], cwd, temp, home, own = [], closed = [] }) {
  const homeShape = notPlain(home);
  if (homeShape || home === '/') refuse(`the home folder ${JSON.stringify(home)}: ${homeShape ?? 'it is the disk\'s root'}`);
  if (!Array.isArray(own) || own.length === 0) refuse('atelier\'s own folders are not named');
  for (const o of own) { const why = notPlain(o); if (why) refuse(`atelier's own folder ${JSON.stringify(o)}: ${why}`); }
  if (temp === undefined) refuse('the command\'s throwaway folder is not named');
  for (const folder of [...read, ...write, temp, cwd]) { const why = wallRefused(folder, { home, own }); if (why) refuse(why); }
  if (![...read, ...write, temp].some((f) => within(lower(cwd), lower(f)))) refuse(`${cwd} is refused as the working folder: it lies inside no folder given`);
  for (const file of closed) {
    const why = notPlain(file);
    if (why) refuse(`the file ${JSON.stringify(file)} cannot be closed by its name: ${why}`);
    if (![...read, ...write].some((f) => within(lower(file), lower(f)) && file !== f)) refuse(`the file ${file} lies inside no folder given`);
  }
  return { read, writable: [...write, temp], closed };
}

/* A whole path as a pattern of the profile that matches it alone: each sign a pattern reads apart written as itself. */
const asPattern = (p) => p.replace(/[.*+?^${}|[\]]/g, '\\$&');
/* A name's ending as a pattern in any letters. */
const anyCase = (word) => [...word].map((c) => (c.toLowerCase() !== c.toUpperCase() ? `[${c.toLowerCase()}${c.toUpperCase()}]` : asPattern(c))).join('');
/* The denials by pattern inside the given folder `folder`: every name beginning with a dot and everything below it, and
 * every file of a kind never copied. */
const hiddenIn = (folder) => [
  `^${asPattern(folder)}/(.*/)?\\.[^/]*(/.*)?$`,
  `^${asPattern(folder)}/(.*/)?[^/]*(${NEVER_COPIED_KINDS.map(anyCase).join('|')})$`,
].map((pattern) => `(deny file-read* file-write* (regex #"${pattern}"))`);

/* The denials every wall ends with, last so that each one stands over any allow before it: the network unless asked,
 * and with it asked this computer's own addresses, another program's arguments and environment, the dangerous
 * programs, starting what the command could write, every denied place by name, the dot-names and kinds never copied
 * inside each given folder, and every file closed. */
function denials({ network, writable, given, home, own, closed }) {
  const execDenied = DANGEROUS_PROGRAMS.flatMap((name) => PROGRAM_PLACES.map((at) => `${at}/${name}`));
  return [
    ...(network ? NETWORK_DENIALS : [NETWORK_CLOSED]),
    `(deny sysctl-read (sysctl-name-prefix ${quoted(PROCESS_WORDS)}))`,
    `(deny process-exec* ${filters('literal', execDenied)})`,
    `(deny process-exec* ${filters('subpath', writable)})`,
    ...deniedPlaces({ home, own }).map((p) => `(deny file-read* file-write* (subpath ${quoted(p)}))`),
    ...given.flatMap(hiddenIn),
    ...closed.map((p) => `(deny file-read* file-write* (literal ${quoted(p)}))`),
  ];
}

/* The profile for one command: `read` the folders given for reading, `write` those given for writing, `cwd` its working
 * folder (inside one of them or inside `temp`), `temp` the throwaway folder made for it, `network` whether the ask said
 * it sends to the internet, `home` the home folder, `own` atelier's own folders, `closed` the files of the folders given
 * that have another name on the disk, each denied by its own path; `imports` names of WALL_IMPORTS to start from, to see
 * whether a later macOS still starts a program under the wall as built; `ports` the ports a command given the network
 * connects out to, NETWORK_PORTS unless a check adds one. Throws, naming the folder and why, when one is refused. */
export function wallProfile({ network = false, imports = [], ports = NETWORK_PORTS, ...folders }) {
  const { read, writable, closed } = checked(folders);
  const { home, own } = folders;
  for (const name of imports) if (!WALL_IMPORTS.includes(name)) refuse(`${JSON.stringify(name)} is not one of the system's profiles a wall starts from`);
  const looked = [...new Set([...SYSTEM_LOOKED_AT, ...DEVELOPER_TOOLS.lookedAt, ...[...read, ...writable].flatMap(ancestors)])];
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
    `(allow file-read* ${filters('subpath', DEVELOPER_TOOLS.subpaths)} ${filters('literal', DEVELOPER_TOOLS.literals)})`,
    `(allow file-read-metadata ${filters('literal', looked)})`,
    `(allow file-write-data ${filters('literal', SYSTEM_WRITE)})`,
    ...(read.length ? [`(allow file-read* ${filters('subpath', read)})`] : []),
    `(allow file-read* file-write* ${filters('subpath', writable)})`,
    ...(network ? networkAllows(ports) : []),
    ...denials({ network, writable, given: [...read, ...(folders.write ?? [])], home, own, closed }),
    '',
  ].join('\n');
}

/* A weaker wall for the same command: everything allowed but the same denials. What it does not name, such as writing
 * outside the folders given or reaching a local socket with the network asked, stays open. */
export function denialsOnlyProfile({ network = false, ...folders }) {
  const { writable, closed } = checked(folders);
  return [ALLOW_ALL.trimEnd(), ...denials({ network, writable, given: [...(folders.read ?? []), ...(folders.write ?? [])], home: folders.home, own: folders.own, closed }), ''].join('\n');
}

/* Whether the macOS version `version` (as its product version names it, `27.2.1`) is the one the wall was verified on or
 * a later one, compared number by number, a missing number read as 0, or one of `also`, each named whole; false for
 * anything that is not such a version. */
export function verifiedOn(version, floor = WALL_VERIFIED_ON, also = []) {
  if (typeof version !== 'string' || !/^\d+(?:\.\d+)*$/.test(version)) return false;
  if (also.includes(version)) return true;
  const a = version.split('.').map(Number), b = floor.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}
