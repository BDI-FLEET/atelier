/* atelier connect · the program the Atelier app for a Mac runs, brought up to date on her own computer's word.
 *
 * Her computer says, in the first frame of a sealed joining alone (the core's contract/machine.ts ProgramWord), the
 * program's version, the whole address of its package, the package's sha256 and the least version of the app that runs
 * it. Only the run the app started, and only where the app named its own version (APP_SHELL_VARIABLE), acts on it: a
 * word of another shape, or one no sealed joining carried, is never read here (connect-line.js hands this the first frame
 * of a sealed joining alone). The package is fetched from that address only where it is https or the host this computer
 * is connected to, within PROGRAM_PACKAGE_BYTES and PROGRAM_FETCH_MS, every redirect held to the same rule; its bytes'
 * sha256 is compared with the word's before anything of it is read. It is then read as the tarball it is (a gzip of
 * POSIX ustar entries under `package/`): files and folders alone, every name of plain characters with no `..`, no
 * absolute path and no link of any kind, within PROGRAM_UNPACKED_BYTES and PROGRAM_FILES, its package.json naming the
 * version told. It is written into a folder of its own made fresh beside the others, then moved whole into its place:
 *
 *   ~/Library/Application Support/Atelier/programs/<host>/<version>/program/…    the package's files (cli.js among them)
 *   ~/Library/Application Support/Atelier/programs/<host>/<version>/placed.json  { host, version, sha256, tree, shellAtLeast, placedAtMs }
 *
 * `<host>` the host's own folder name (programsHost), every path from the one function programsDir(home,
 * host). `tree` is the digest of the files placed (treeDigest), which the app computes again before it starts that
 * program, so a tree damaged after it was placed is noticed and not started. The record lies beside the tree in a folder
 * of hers, so the digest guards against damage, never against a program running as her, which can write both; it is made
 * of the package's own bytes and told to the app as well, and an app with a store (connect-store.js) keeps it there and
 * holds the tree to that. The app alone picks which program runs, writes the
 * pointer `current` once a placed program joined, and marks a version that did not (`refused.json`, with its package's
 * sha256 and how many times): it is fetched and tried again at a later start of the run, PROGRAM_REFUSED_TRIES times in
 * all, then let be until another version or package is told. Nothing inside the app is ever written.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { APP_STORE_SINCE, PROGRAM_STORE_SINCE, PROGRAM_PACKAGE_BYTES, PROGRAM_UNPACKED_BYTES, PROGRAM_FILES, PROGRAM_FETCH_MS, PROGRAM_REDIRECTS, PROGRAM_REFUSED_TRIES } from './limits.js';

/* Where the programs are kept under a home, one folder for each host. */
export const PROGRAMS_PLACE = Object.freeze(['Library', 'Application Support', 'Atelier', 'programs']);
export const PROGRAM_FOLDER = 'program';
export const PLACED_FILE = 'placed.json';
export const CURRENT_FILE = 'current';
export const REFUSED_FILE = 'refused.json';
/* The start of a folder a package is written into before it is moved into its place. */
const PLACING = '.placing-';
const TOP = 'package/';

const PLAIN_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, NUMBER_LABEL = /^([0-9]+|0x[0-9a-f]*)$/;
const FOUR_NUMBERS = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;

/**
 * A host's own folder name for its programs, as the app's Programs.hostFolder gives it: its name and, where it is not the
 * scheme's own, its port after a dash; null for an address that is not http or https, not plain printable characters
 * with no `%`, whose name as written is not the name this parser reads, is not labels of letters, digits and dashes
 * joined by dots, or ends in a number without being four plain numbers, which the two sides might read differently
 * (both held to mac-app/host-folders.json).
 */
export function programsHost(host) {
  let u;
  try { u = new URL(host); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/^[\x21-\x7e]+$/.test(host) || host.includes('%')) return null;
  const written = host.replace(/^[^:]*:\/\//, '').split(/[/?#]/)[0].replace(/^.*@/, '').replace(/:[0-9]*$/, '').toLowerCase();
  const name = u.hostname;
  if (written !== name || !PLAIN_HOST.test(name)) return null;
  if (NUMBER_LABEL.test(name.split('.').at(-1)) && !FOUR_NUMBERS.test(name)) return null;
  return u.port ? `${name}-${u.port}` : name;
}

/** The folder of `host`'s programs under `home`: the one place every path of a placed program comes from. A host with no
 * folder name (programsHost) has none, and nothing is ever placed for it. */
export function programsDir(home, host) {
  const own = programsHost(host);
  if (!own) throw new Error(`${host} is no address a program is placed for`);
  return path.join(home, ...PROGRAMS_PLACE, own);
}

const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const FILE = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?(\/[A-Za-z0-9._~-]+)+$/;
const WORD_KEYS = Object.freeze(['version', 'from', 'sha256', 'shellAtLeast']);
/* One name of a path inside the package. */
const NAME = /^[A-Za-z0-9._@+-]+$/;

/** A told program word as this machine takes it, the contract's programWordIn: exactly its four keys, each of its shape, else null. */
export function programWordIn(x) {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  if (Object.keys(x).length !== WORD_KEYS.length || !WORD_KEYS.every((k) => typeof x[k] === 'string')) return null;
  return VERSION.test(x.version) && VERSION.test(x.shellAtLeast) && SHA256.test(x.sha256) && FILE.test(x.from)
    ? { version: x.version, from: x.from, sha256: x.sha256, shellAtLeast: x.shellAtLeast } : null;
}

/** Whether version `a` comes before `b`, each three numbers. */
export const olderThan = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return false;
};

/** Whether a package may be fetched from `address`: https, or the very origin of `host`, the host this computer is connected to. */
export function fetchableFrom(address, host) {
  try {
    const u = new URL(address);
    return u.username === '' && u.password === '' && (u.protocol === 'https:' || u.origin === new URL(host).origin);
  } catch { return false; }
}

/** Why an update was not taken, in the words the app shows. */
export const PROGRAM_SAYS = Object.freeze({
  fingerprint: 'its fingerprint did not match',
  address: 'it was to come from an address that is neither https nor your atelier',
  tooBig: 'its package is larger than a program can be',
  notWhole: 'its package could not be read whole',
  entry: (name) => `its package holds ${name}, which is not a plain file or folder inside it`,
  version: 'its package is not the version told',
  fetch: (why) => `it could not be downloaded: ${why}`,
});

/* The package's bytes from `address`, every redirect held to fetchableFrom, within `most` bytes and `ms`: → a Buffer, or throws a sentence. */
export async function fetchPackage(address, host, { most = PROGRAM_PACKAGE_BYTES, ms = PROGRAM_FETCH_MS, redirects = PROGRAM_REDIRECTS, fetcher = fetch } = {}) {
  const signal = AbortSignal.timeout(ms);
  let at = address;
  for (let hop = 0; ; hop++) {
    if (!fetchableFrom(at, host)) throw new Error(PROGRAM_SAYS.address);
    const res = await fetcher(at, { redirect: 'manual', signal }).catch((e) => { throw new Error(PROGRAM_SAYS.fetch(e.name === 'TimeoutError' ? 'it took too long' : 'no answer')); });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      try { await res.body?.cancel(); } catch {}
      if (hop >= redirects) throw new Error(PROGRAM_SAYS.fetch('too many redirects'));
      at = new URL(res.headers.get('location'), at).href;
      continue;
    }
    if (res.status !== 200 || !res.body) { try { await res.body?.cancel(); } catch {} throw new Error(PROGRAM_SAYS.fetch(`the answer was ${res.status}`)); }
    if (Number(res.headers.get('content-length')) > most) { try { await res.body.cancel(); } catch {} throw new Error(PROGRAM_SAYS.tooBig); }
    const parts = [];
    let size = 0;
    try {
      for await (const chunk of res.body) {
        size += chunk.length;
        if (size > most) throw new Error(PROGRAM_SAYS.tooBig);
        parts.push(Buffer.from(chunk));
      }
    } catch (e) {
      if (e.message === PROGRAM_SAYS.tooBig) throw e;
      throw new Error(PROGRAM_SAYS.fetch(e.name === 'TimeoutError' || e.name === 'AbortError' ? 'it took too long' : 'it was cut off'));
    }
    return Buffer.concat(parts);
  }
}

export const sha256Of = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

const BLOCK = 512;
const field = (block, at, width) => { const b = block.subarray(at, at + width), end = b.indexOf(0); return b.subarray(0, end === -1 ? width : end).toString('latin1'); };
const octal = (text) => { const t = text.trim(); return /^[0-7]{1,12}$/.test(t) ? parseInt(t, 8) : NaN; };

/**
 * The files of a package `gz`, a gzip of ustar entries under `package/`: → [{ name, bytes }] by their names under it.
 * Throws a sentence for anything else: more than `unpacked` bytes or `files` files, a header whose checksum is wrong, an
 * entry that is not a plain file or folder (a link of either kind, a device, an extended header), a name outside
 * `package/`, absolute, with an empty part, `.` or `..`, or a character beyond plain ones, a name twice.
 */
export function filesOf(gz, { unpacked = PROGRAM_UNPACKED_BYTES, files = PROGRAM_FILES } = {}) {
  let tar;
  try { tar = zlib.gunzipSync(gz, { maxOutputLength: unpacked }); } catch (e) { throw new Error(e?.code === 'ERR_BUFFER_TOO_LARGE' || e instanceof RangeError ? PROGRAM_SAYS.tooBig : PROGRAM_SAYS.notWhole); }
  const out = [], seen = new Set();
  for (let at = 0; ; ) {
    if (at + BLOCK > tar.length) throw new Error(PROGRAM_SAYS.notWhole);
    const block = tar.subarray(at, at + BLOCK);
    if (block.every((b) => b === 0)) break;
    const sum = octal(field(block, 148, 8)), counted = block.reduce((s, b, i) => s + (i >= 148 && i < 156 ? 32 : b), 0);
    if (sum !== counted) throw new Error(PROGRAM_SAYS.notWhole);
    const prefix = field(block, 345, 155), name = prefix ? `${prefix}/${field(block, 0, 100)}` : field(block, 0, 100);
    const type = String.fromCharCode(block[156]), size = octal(field(block, 124, 12));
    if (!Number.isSafeInteger(size)) throw new Error(PROGRAM_SAYS.notWhole);
    const isFile = type === '0' || type === '\0', isFolder = type === '5';
    const shown = JSON.stringify(name.slice(0, 120));
    if (!isFile && !isFolder) throw new Error(PROGRAM_SAYS.entry(shown));
    if (!name.startsWith(TOP)) throw new Error(PROGRAM_SAYS.entry(shown));
    const inner = isFolder && name.endsWith('/') ? name.slice(TOP.length, -1) : name.slice(TOP.length);
    if (isFolder && inner === '') { at += BLOCK; continue; }
    if (!inner.split('/').every((part) => NAME.test(part) && part !== '.' && part !== '..')) throw new Error(PROGRAM_SAYS.entry(shown));
    if (seen.has(inner)) throw new Error(PROGRAM_SAYS.entry(shown));
    seen.add(inner);
    const start = at + BLOCK, end = start + size;
    if (end > tar.length) throw new Error(PROGRAM_SAYS.notWhole);
    if (isFile) out.push({ name: inner, bytes: tar.subarray(start, end) });
    if (out.length > files) throw new Error(PROGRAM_SAYS.tooBig);
    at = start + Math.ceil(size / BLOCK) * BLOCK;
  }
  return out;
}

/* Every plain file under `dir` by its path from it with `/`, or null where anything there is neither a file nor a folder. */
function filesUnder(dir, at = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) {
    const rel = at ? `${at}/${e.name}` : e.name;
    if (e.isDirectory()) { const inner = filesUnder(dir, rel); if (inner === null) return null; out.push(...inner); }
    else if (e.isFile()) out.push(rel);
    else return null;
  }
  return out;
}

/* The digest of `files`, [path, the file's bytes read by it], as treeDigest makes it. */
function digestOf(files) {
  const h = crypto.createHash('sha256');
  for (const [rel, bytes] of files.toSorted(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) h.update(`${rel}\0${sha256Of(bytes())}\n`);
  return h.digest('hex');
}

/**
 * The digest of the tree at `dir`: the sha256 of one line `<path>\0<the file's sha256>\n` for each of its files, in the
 * order of their paths' bytes, folders counted by the files in them; null where it holds anything but files and folders.
 * The app computes the same before it starts a placed program (main.swift Programs.treeDigest).
 */
export function treeDigest(dir) {
  let files;
  try { files = filesUnder(dir); } catch { return null; }
  return files === null ? null : digestOf(files.map((rel) => [rel, () => fs.readFileSync(path.join(dir, rel))]));
}

const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

/** A placed version of `host` under `home` as the app takes it: its record where it is of this host, of `sha256`, and its tree the one recorded; else null. */
export function placedAt(home, host, version, sha256) {
  if (!VERSION.test(version) || !programsHost(host)) return null;
  const dir = path.join(programsDir(home, host), version), placed = readJson(path.join(dir, PLACED_FILE));
  if (!placed || placed.host !== programsHost(host) || placed.version !== version || (sha256 && placed.sha256 !== sha256)) return null;
  return placed.tree === treeDigest(path.join(dir, PROGRAM_FOLDER)) ? placed : null;
}

/**
 * The package `bytes` of `word` placed for `host` under `home`: read (filesOf), written into a fresh folder beside the
 * others, its record written, then moved whole into `<version>`, any folder there before taken away. → the record, or
 * throws a sentence with nothing left behind.
 */
export function placeProgram({ home, host, word, bytes, now = Date.now }) {
  const files = filesOf(bytes);
  const manifest = files.find((f) => f.name === 'package.json');
  let version = null;
  try { version = JSON.parse(manifest.bytes.toString('utf8')).version; } catch {}
  if (version !== word.version || !files.some((f) => f.name === 'cli.js')) throw new Error(PROGRAM_SAYS.version);
  const base = programsDir(home, host);
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  const placing = fs.mkdtempSync(path.join(base, PLACING));
  try {
    const into = path.join(placing, PROGRAM_FOLDER);
    fs.mkdirSync(into, { mode: 0o755 });
    for (const f of files) {
      const at = path.join(into, ...f.name.split('/'));
      fs.mkdirSync(path.dirname(at), { recursive: true, mode: 0o755 });
      fs.writeFileSync(at, f.bytes, { flag: 'wx', mode: 0o644 });
    }
    const placed = { host: programsHost(host), version: word.version, sha256: word.sha256, tree: digestOf(files.map((f) => [f.name, () => f.bytes])), shellAtLeast: word.shellAtLeast, placedAtMs: now() };
    fs.writeFileSync(path.join(placing, PLACED_FILE), `${JSON.stringify(placed)}\n`, { flag: 'wx', mode: 0o644 });
    const dest = path.join(base, word.version);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(placing, dest);
    return placed;
  } catch (e) {
    fs.rmSync(placing, { recursive: true, force: true });
    throw e;
  }
}

/**
 * The app's mark of a version told that did not join (`refused.json`): { version, sha256, tries }, the sha256 of its
 * package as placed ('' where none was readable), how many times it did not join so far; null where there is none.
 */
export function refusalOf(home, host) {
  const r = programsHost(host) ? readJson(path.join(programsDir(home, host), REFUSED_FILE)) : null;
  if (typeof r?.version !== 'string') return null;
  return { version: r.version, sha256: typeof r.sha256 === 'string' ? r.sha256 : '', tries: Number.isInteger(r.tries) && r.tries > 0 ? r.tries : PROGRAM_REFUSED_TRIES };
}
/* Whether the mark `r` is of the package `version`, `sha256`: a mark with no sha256 is of every package of its version. */
const markOf = (r, version, sha256) => r !== null && r.version === version && (r.sha256 === '' || r.sha256 === sha256);
const sameMark = (a, b) => a !== null && b !== null && a.version === b.version && a.sha256 === b.sha256 && a.tries === b.tries;

/* The first version of the program an app of version `shell` that has a store still starts: PROGRAM_STORE_SINCE from that
 * version of the app on, the first that knows the store under the one before, so a release taken back there is followed. */
const storeFloor = (shell) => (olderThan(shell, PROGRAM_STORE_SINCE) ? APP_STORE_SINCE : PROGRAM_STORE_SINCE);

/**
 * The run's side of an update, for the run the app started: `told(word)` with the word of each sealed joining's first
 * frame, `ready()` the version placed and waiting to be started, or null. `own` this program's version, `shell` the
 * app's (null where the app did not name it: then nothing is ever placed), `emit(o)` each outcome for the app:
 * { version, placed: true, tree } (the digest of its files, told where it was placed now), { version, refused: why } with nothing placed, { version, failed: why } once a version in
 * this run where its package could not be downloaded (fetched again at the next word), { version, newerShell: true }. A version told
 * that is this program's, or one refused in this run, is let be. One the app marked as refused (refusalOf) is let be
 * where it was refused PROGRAM_REFUSED_TRIES times, or where the mark was written while this run held the line; a mark
 * this run started with and fewer tries is tried again, at this later start. Any other version or package told clears
 * the mark. An older version is taken as a newer one is, as when a release goes back to the one before, and one placed and
 * whole already without fetching it. Where the app has a store (`digests`: it keeps the digests itself) one is always
 * fetched, since only a package fetched now vouches for a digest, and one that app starts no more (storeFloor) is no update.
 */
export function programUpdates({ home, host, own, shell, emit, fetcher, digests = false }) {
  let ready = null, readySha = null, busy = false;
  const refusedHere = new Set(), toldNewer = new Set(), failedSaid = new Set(), startedWith = refusalOf(home, host);
  /* Whether the app's mark holds the package `version`, `sha256` back in this run. */
  const heldBack = (version, sha256) => {
    const r = refusalOf(home, host);
    return markOf(r, version, sha256) && (r.tries >= PROGRAM_REFUSED_TRIES || !sameMark(r, startedWith));
  };
  async function told(said) {
    const w = programWordIn(said);
    if (!w || !shell || busy || !programsHost(host) || (digests && olderThan(w.version, storeFloor(shell)))) return;
    const mark = refusalOf(home, host);
    if (mark !== null && !markOf(mark, w.version, w.sha256)) fs.rmSync(path.join(programsDir(home, host), REFUSED_FILE), { force: true });
    if (w.version === own || heldBack(w.version, w.sha256)) return;
    if (olderThan(shell, w.shellAtLeast)) {
      if (!toldNewer.has(w.version)) { toldNewer.add(w.version); emit({ version: w.version, newerShell: true }); }
      return;
    }
    if (refusedHere.has(`${w.version} ${w.sha256}`)) return;
    if (ready === w.version && readySha === w.sha256) return;
    if (!digests && placedAt(home, host, w.version, w.sha256)) { ready = w.version; readySha = w.sha256; emit({ version: w.version, placed: true }); return; }
    busy = true;
    try {
      const refuse = (why) => { refusedHere.add(`${w.version} ${w.sha256}`); emit({ version: w.version, refused: why }); };
      if (!fetchableFrom(w.from, host)) return refuse(PROGRAM_SAYS.address);
      let bytes;
      try { bytes = await fetchPackage(w.from, host, { fetcher }); } catch (e) {
        if (e.message === PROGRAM_SAYS.address || e.message === PROGRAM_SAYS.tooBig) return refuse(e.message);
        if (!failedSaid.has(w.version)) { failedSaid.add(w.version); emit({ version: w.version, failed: e.message }); }
        return;
      }
      if (sha256Of(bytes) !== w.sha256) return refuse(PROGRAM_SAYS.fingerprint);
      let tree;
      try { ({ tree } = placeProgram({ home, host, word: w, bytes })); } catch (e) { return refuse(e.message); }
      ready = w.version;
      readySha = w.sha256;
      emit({ version: w.version, placed: true, tree });
    } finally { busy = false; }
  }
  /* The version placed, unless the app's mark holds it back: one it wrote while this run held the line holds it back too. */
  return { told, ready: () => (ready !== null && !heldBack(ready, readySha) ? ready : null) };
}
