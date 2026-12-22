/* atelier · the connect-only package: what a person's own computer needs to be connected, and nothing of the app's own
 * tools. It holds cli.js, every file of ours `atelier login`, `whoami`, `logout`, `connect` with its sub-verbs, `ask`, `tell`, `ssh-proxy`, `ssh` and `ssh-config` reach
 * through their imports, followed at each pack so a file a verb comes to import is carried with it, a package.json of its
 * own, the licence, and ws, the one package those files import beside node's own modules, carried inside it under
 * node_modules by a list of its files the pack checks against its folder: a computer installs it by unpacking it, beside
 * a node of its own, with no npm and nothing fetched.
 *
 * Made from a tree whose dependencies are installed (`node connect-package.js <folder>`, where the image keeps the full
 * package), as CLI_CONNECT_FILE: a gzip tarball under `package/`, as npm packs one, its entries in order and every date
 * the same, so a tree packs to the same bytes each time.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CLI_CONNECT_FILE } from './cli-package.js';

/** The verbs the package carries, each its own file named by it, as cli.js maps it. */
export const CONNECT_VERBS = Object.freeze(['login', 'whoami', 'logout', 'connect', 'ask', 'tell', 'ssh-proxy', 'ssh', 'ssh-config']);
/** The one package the verbs import beside node's own modules. */
const CARRIED = 'ws';
/** Every file of its folder, by its path there, as the package carries it (what node loads of it, its licence, its
 * package.json) or leaves it out (its readme, what a browser loads): a file on neither list stops the pack. */
const CARRIED_FILES = Object.freeze(['LICENSE', 'index.js', 'package.json', 'wrapper.mjs', ...['buffer-util', 'constants', 'event-target', 'extension', 'limiter',
  'permessage-deflate', 'receiver', 'sender', 'stream', 'subprotocol', 'validation', 'websocket-server', 'websocket'].map((f) => `lib/${f}.js`)]);
const LEFT_OUT = Object.freeze(['README.md', 'browser.js']);
const ENTRY = 'cli.js';
const LICENSE = 'LICENSE';
const TOP = 'package';
/* A relative import, static or dynamic, of a file beside the one that names it, or a program it names beside itself to be
 * started on its own (its URL made from import.meta.url), as sshd starts the session road's wrapper. */
const IMPORTED = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.\/[^'"]+)['"]|\bnew URL\(\s*['"](\.\/[^'"]+\.js)['"]\s*,\s*import\.meta\.url\s*\)/g;

/** Every file of ours in the package, by its name in `root`, sorted: cli.js, the verbs and every file they reach; cli.js
 * named by one of them is carried, never followed, since it names every verb of the app. */
export function connectFiles(root) {
  const seen = new Set([ENTRY]);
  const follow = (file) => {
    if (seen.has(file)) return;
    const at = path.join(root, file);
    if (!fs.existsSync(at)) throw new Error(`${file} is imported by a verb atelier connect carries, and is not in ${root}`);
    seen.add(file);
    for (const [, imported, started] of fs.readFileSync(at, 'utf8').matchAll(IMPORTED)) follow(path.posix.normalize(path.posix.join(path.posix.dirname(file), imported ?? started)));
  };
  CONNECT_VERBS.forEach((verb) => follow(`${verb}.js`));
  return [...seen].sort();
}

/* Every entry under `dir` but its folders, by its path from `dir` with forward slashes: a file as its path, anything else
 * (a link, a pipe) stopping the pack by its name. */
const filesUnder = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap((e) => {
  const rel = path.posix.join(at, e.name);
  if (e.isDirectory()) return filesUnder(dir, rel);
  if (!e.isFile()) throw new Error(`${rel} in ${dir} is not a file, so no connect-only package is made`);
  return [rel];
});

/* The files of the carried package's folder `dir` the package takes, its lists checked against the folder: a file on
 * neither list, or a listed one missing, stops the pack by its name. */
function carriedFiles(dir) {
  const there = filesUnder(dir);
  const unknown = there.filter((f) => !CARRIED_FILES.includes(f) && !LEFT_OUT.includes(f));
  if (unknown.length) throw new Error(`${unknown.join(', ')} in ${dir} is on no list of the connect-only package, so none is made: name it in CARRIED_FILES or LEFT_OUT`);
  const missing = CARRIED_FILES.filter((f) => !there.includes(f));
  if (missing.length) throw new Error(`${missing.join(', ')} is not in ${dir}, so no connect-only package is made`);
  return [...CARRIED_FILES].sort();
}

/* The package.json of the package: the tree's name, version, licence and engines, cli.js as `atelier`, ws alone, carried. */
function manifestOf(own, carriedVersion) {
  const { name, version, license, engines, homepage, repository } = own;
  return { name, version, type: 'module', description: 'atelier connect: this computer connected to your atelier, and its sign-in.', bin: { atelier: ENTRY },
    license, engines, homepage, repository, dependencies: { [CARRIED]: carriedVersion }, bundleDependencies: [CARRIED] };
}

/* A tar archive's blocks and the fields of a header (POSIX ustar), in their order and widths. */
const BLOCK = 512;
const FIELDS = [['name', 100], ['mode', 8], ['uid', 8], ['gid', 8], ['size', 12], ['mtime', 12], ['chksum', 8], ['typeflag', 1], ['linkname', 100],
  ['magic', 6], ['version', 2], ['uname', 32], ['gname', 32], ['devmajor', 8], ['devminor', 8], ['prefix', 155]];
/* The date every entry carries, the one npm gives every packed file. */
const PACKED_AT = Date.parse('1985-10-26T08:15:00Z') / 1000;
const FILE_MODE = 0o644;
const octal = (n, width) => `${n.toString(8).padStart(width - 1, '0')}\0`;

/* One entry's header: a file named `name` of `size` bytes. */
function header(name, size) {
  if (Buffer.byteLength(name) >= FIELDS[0][1]) throw new Error(`${name} is too long a name for the package`);
  const values = { name, mode: octal(FILE_MODE, 8), uid: octal(0, 8), gid: octal(0, 8), size: octal(size, 12), mtime: octal(PACKED_AT, 12), chksum: ' '.repeat(8), typeflag: '0', magic: 'ustar\0', version: '00' };
  const block = Buffer.alloc(BLOCK);
  let at = 0;
  const offsets = {};
  for (const [field, width] of FIELDS) { offsets[field] = at; if (values[field] !== undefined) block.write(values[field], at, width, 'utf8'); at += width; }
  const sum = block.reduce((s, b) => s + b, 0);
  block.write(octal(sum, 7) + ' ', offsets.chksum, 8, 'utf8');
  return block;
}

/* The gzip tarball of `entries` ([name, bytes]), each under TOP. */
function tarball(entries) {
  const parts = entries.flatMap(([name, bytes]) => [header(`${TOP}/${name}`, bytes.length), bytes, Buffer.alloc((BLOCK - (bytes.length % BLOCK)) % BLOCK)]);
  return zlib.gzipSync(Buffer.concat([...parts, Buffer.alloc(BLOCK), Buffer.alloc(BLOCK)]), { level: zlib.constants.Z_BEST_COMPRESSION });
}

/**
 * The connect-only package of the tree at `root`, written into `dest` as CLI_CONNECT_FILE (a file beside it first, then
 * moved into its name, so a reader never meets half of one). → its path. A verb's import that is not in the tree, a tree
 * without ws installed, a ws of another version than the tree's package.json names, or a folder of ws that holds other
 * files than its lists name, makes none and says so.
 */
export function packConnect(root, dest) {
  const own = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const carriedDir = path.dirname(createRequire(path.join(root, 'package.json')).resolve(`${CARRIED}/package.json`));
  const carriedVersion = JSON.parse(fs.readFileSync(path.join(carriedDir, 'package.json'), 'utf8')).version;
  if (carriedVersion !== own.dependencies?.[CARRIED]) throw new Error(`${root} has ${CARRIED} ${carriedVersion} installed, its package.json names ${own.dependencies?.[CARRIED]}: install its dependencies first`);
  const entries = [
    ...connectFiles(root).map((f) => [f, fs.readFileSync(path.join(root, f))]),
    [LICENSE, fs.readFileSync(path.join(root, LICENSE))],
    ['package.json', Buffer.from(`${JSON.stringify(manifestOf(own, carriedVersion), null, 2)}\n`)],
    ...carriedFiles(carriedDir).map((f) => [`node_modules/${CARRIED}/${f}`, fs.readFileSync(path.join(carriedDir, f))]),
  ];
  const file = path.join(dest, CLI_CONNECT_FILE), beside = `${file}.${process.pid}`;
  fs.writeFileSync(beside, tarball(entries));
  fs.renameSync(beside, file);
  return file;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dest = process.argv[2];
  if (!dest || !fs.statSync(dest, { throwIfNoEntry: false })?.isDirectory()) {
    console.error('usage: node connect-package.js <folder>: the connect-only package of this tree, written into that folder');
    process.exit(2);
  }
  console.log(packConnect(path.dirname(fileURLToPath(import.meta.url)), dest));
}
