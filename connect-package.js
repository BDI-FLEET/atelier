/* atelier · the package a person's own computer runs atelier from (the Atelier app carries it unpacked, the host's
 * installers fetch it): every verb that computer uses with a host, and none that runs or builds an instance. It holds
 * cli.js, every file of ours the verbs of CONNECT_VERBS and CLIENT_VERBS reach through their imports, followed at each pack
 * so a file a verb comes to import is carried with it, a package.json of its own, the licence, and ws carried inside it
 * under node_modules by a list of its files the pack checks against its folder, the one package a carried file may import
 * beside node's own modules: a computer installs it by unpacking it, beside a node of its own, with no npm and nothing
 * fetched.
 *
 * Made from a tree whose dependencies are installed (`node connect-package.js <folder>`, where the image keeps the full
 * package), as CLI_CONNECT_FILE: a gzip tarball under `package/`, as npm packs one, its entries in order and every date
 * the same, so a tree packs to the same bytes each time.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire, isBuiltin } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CLI_CONNECT_FILE } from './cli-package.js';

/** The verbs that sign this computer in and connect it, each its own file named by it, as cli.js maps it. */
export const CONNECT_VERBS = Object.freeze(['login', 'whoami', 'logout', 'connect', 'ask', 'tell', 'prompt', 'ssh-proxy', 'ssh', 'ssh-config']);
/** The verbs this computer uses with a host beside those, each its own file named by it, as cli.js maps it. */
export const CLIENT_VERBS = Object.freeze(['computers', 'create', 'remote', 'clone', 'push', 'releases', 'logs', 'ps', 'restart', 'run', 'config', 'data',
  'attach', 'agent', 'agents', 'files', 'artifacts', 'apps', 'memory', 'catalog', 'install']);
/** The files of a verb's sub-verbs that cli.js hands to a file of their own, beside the verb's own. */
export const SUB_FILES = Object.freeze({ agent: Object.freeze(['agent-attach.js', 'agent-manage.js']) });
/** The one package a carried file may import beside node's own modules. */
const CARRIED = 'ws';
/** Every file of its folder, by its path there, as the package carries it (what node loads of it, its licence, its
 * package.json) or leaves it out (its readme, what a browser loads): a file on neither list stops the pack. */
const CARRIED_FILES = Object.freeze(['LICENSE', 'index.js', 'package.json', 'wrapper.mjs', ...['buffer-util', 'constants', 'event-target', 'extension', 'limiter',
  'permessage-deflate', 'receiver', 'sender', 'stream', 'subprotocol', 'validation', 'websocket-server', 'websocket'].map((f) => `lib/${f}.js`)]);
const LEFT_OUT = Object.freeze(['README.md', 'browser.js']);
const ENTRY = 'cli.js';
const MANIFEST = 'package.json';
const LICENSE = 'LICENSE';
const TOP = 'package';
/* A relative import, static or dynamic, of a file beside the one that names it, or a program it names beside itself to be
 * started on its own (its URL made from import.meta.url), as sshd starts the session road's wrapper. */
const IMPORTED = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.\/[^'"]+)['"]|\bnew URL\(\s*['"](\.\/[^'"]+\.js)['"]\s*,\s*import\.meta\.url\s*\)/g;
/* An import, static or dynamic, of a package or of one of node's own modules by its bare name: a quoted name of a
 * package's form, its scope and its path inside it where it has them, so a quoted word after `from` that is no such name
 * (a list's next item) is none. */
const PACKAGE_IMPORTED = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:\/[A-Za-z0-9._@\/-]*)?)['"]/g;
const packageOf = (name) => name.split('/').slice(0, name.startsWith('@') ? 2 : 1).join('/');

/** The files the verbs the package carries are, each verb's own and its sub-verbs'. */
export const verbFiles = () => [...CONNECT_VERBS, ...CLIENT_VERBS].flatMap((verb) => [`${verb}.js`, ...(SUB_FILES[verb] ?? [])]);

/** Every file of ours in the package, by its name in `root`, sorted: cli.js, the verbs and every file they reach; cli.js
 * named by one of them is carried, never followed, since it names every verb of the app. A file it reaches that imports a
 * package other than node's own and the one carried stops the pack, naming both. A package.json one of them imports is
 * the package's own, made at the pack (manifestOf), and is not among them. */
export function connectFiles(root) {
  const seen = new Set([ENTRY]);
  const follow = (file) => {
    if (seen.has(file) || file === MANIFEST) return;
    const at = path.join(root, file);
    if (!fs.existsSync(at)) throw new Error(`${file} is imported by a verb the package carries, and is not in ${root}`);
    seen.add(file);
    const text = fs.readFileSync(at, 'utf8');
    for (const [, name] of text.matchAll(PACKAGE_IMPORTED)) {
      if (!isBuiltin(name) && packageOf(name) !== CARRIED) throw new Error(`${file}, which a verb the package carries reaches, imports ${packageOf(name)}, which the package does not carry`);
    }
    for (const [, imported, started] of text.matchAll(IMPORTED)) follow(path.posix.normalize(path.posix.join(path.posix.dirname(file), imported ?? started)));
  };
  verbFiles().forEach(follow);
  return [...seen].sort();
}

/* Every entry under `dir` but its folders, by its path from `dir` with forward slashes: a file as its path, anything else
 * (a link, a pipe) stopping the pack by its name. */
const filesUnder = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap((e) => {
  const rel = path.posix.join(at, e.name);
  if (e.isDirectory()) return filesUnder(dir, rel);
  if (!e.isFile()) throw new Error(`${rel} in ${dir} is not a file, so no package is made`);
  return [rel];
});

/* The files of the carried package's folder `dir` the package takes, its lists checked against the folder: a file on
 * neither list, or a listed one missing, stops the pack by its name. */
function carriedFiles(dir) {
  const there = filesUnder(dir);
  const unknown = there.filter((f) => !CARRIED_FILES.includes(f) && !LEFT_OUT.includes(f));
  if (unknown.length) throw new Error(`${unknown.join(', ')} in ${dir} is on no list of the package, so none is made: name it in CARRIED_FILES or LEFT_OUT`);
  const missing = CARRIED_FILES.filter((f) => !there.includes(f));
  if (missing.length) throw new Error(`${missing.join(', ')} is not in ${dir}, so no package is made`);
  return [...CARRIED_FILES].sort();
}

/* The package.json of the package: the tree's name, version, licence and engines, cli.js as `atelier`, ws alone, carried. */
function manifestOf(own, carriedVersion) {
  const { name, version, license, engines, homepage, repository } = own;
  return { name, version, type: 'module', description: 'atelier for your own computer: signed in, connected to your atelier, and every verb it uses with a host.', bin: { atelier: ENTRY },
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
 * The package of the tree at `root`, written into `dest` as CLI_CONNECT_FILE (a file beside it first, then moved into its
 * name, so a reader never meets half of one). → its path. A verb's import that is not in the tree or is a package it does
 * not carry, a tree without ws installed, a ws of another version than the tree's package.json names, or a folder of ws
 * that holds other files than its lists name, makes none and says so.
 */
export function packConnect(root, dest) {
  const own = JSON.parse(fs.readFileSync(path.join(root, MANIFEST), 'utf8'));
  const carriedDir = path.dirname(createRequire(path.join(root, MANIFEST)).resolve(`${CARRIED}/package.json`));
  const carriedVersion = JSON.parse(fs.readFileSync(path.join(carriedDir, 'package.json'), 'utf8')).version;
  if (carriedVersion !== own.dependencies?.[CARRIED]) throw new Error(`${root} has ${CARRIED} ${carriedVersion} installed, its package.json names ${own.dependencies?.[CARRIED]}: install its dependencies first`);
  const entries = [
    ...connectFiles(root).map((f) => [f, fs.readFileSync(path.join(root, f))]),
    [LICENSE, fs.readFileSync(path.join(root, LICENSE))],
    [MANIFEST, Buffer.from(`${JSON.stringify(manifestOf(own, carriedVersion), null, 2)}\n`)],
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
    console.error("usage: node connect-package.js <folder>: the package a person's own computer runs atelier from, made of this tree and written into that folder");
    process.exit(2);
  }
  console.log(packConnect(path.dirname(fileURLToPath(import.meta.url)), dest));
}
