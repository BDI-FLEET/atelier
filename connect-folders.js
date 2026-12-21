/* atelier connect · the one way the program on a machine reads a folder: only one she allowed, only to read.
 *
 * A folder is named in its one form (machine.js folderPath): from the home folder, from the root or from a disk. Every
 * read goes through `reach`: the path must lie in an allowed folder by its names; no name of it may begin with a dot (a
 * hidden name is a place no press allows); the allowed folder is resolved to where it really is (`onDisk`) and checked
 * again against the places no press allows, with the real home folder; every name below it is looked at without
 * following it, and a link refuses the whole path; the path resolved must be the path named, inside the allowed folder
 * resolved (a name the disk writes otherwise, in another case or a short or trailing-dot spelling, is refused with the
 * spelling the disk writes, only when that spelling is no place a press never allows), and is checked once more. What a look or a copy lists leaves out a name beginning with a dot, a link (never
 * followed), anything but a plain file or folder, and a file of a kind never copied. A file is opened without following
 * a link and must be the file looked at.
 *
 * A folder is allowed, asked and kept under one name alone, its own: where it really is on the disk, in its one form from
 * the real home folder (ownForm). Given at a terminal by another name (a link's, another case, a second name of the
 * disk) it is given by its own; asked by another name it is refused, the refusal saying its own spelling, or only that
 * it passes through a link, never where a link leads.
 *
 * Where her whole computer is given (`whole`, wholeWalls), `reach` takes any folder or file of this machine, from the
 * home folder, the root or a disk, with no folder allowed: the path is read from where it starts, no place no press
 * allows and no hidden name is a refusal, and a name beginning with a dot is listed and copied. What still holds there:
 * the one form of a name (a second name of the disk, another spelling), a link anywhere below where the path starts
 * (never followed, so none loops or leads elsewhere), a file opened only as the file looked at, a file of a kind never
 * copied left out, the bounds of a look and a copy, and the program's own places (ownPlace), never reached nor listed.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { folderPath, neverAllowed, neverCopied, ownPlace, NEVER_SAID, WHOLE_SAYS, notAFolder } from './machine.js';

export const FOLDER_SAYS = Object.freeze({
  notAllowed: (folder) => `${folder} is not a folder allowed on this machine`,
  notThere: (folder) => `there is no folder ${folder} on this machine`,
  link: (folder) => `${folder} passes through a link, and a link is never followed`,
  outside: (folder) => `${folder} leads outside the folder allowed`,
  notListed: (file) => `${file} is not a file of this copy`,
  tooMany: (folder, most) => `${folder} holds more than ${most} files: ask for a folder inside it`,
  notPlain: (file) => `${file} is not a plain file`,
  unreadable: (folder) => `this machine could not read ${folder}`,
  privacy: (folder) => `Allow atelier in System Settings, Privacy & Security, Files and Folders: macOS keeps ${folder} closed to it on this computer`,
  secondName: (folder) => `${folder} is reached by a second name of this computer's disk, which is never read: ask for the folder by its own name`,
  otherSpelling: (folder, asWritten) => `name it as this computer's disk writes it, ${asWritten}: ${folder} is another spelling of it, which is never read`,
  ownName: (folder, own) => `ask for it by its own name on this computer's disk, ${own}: ${folder} is another name of that folder`,
});

/* Whether a read was refused by the system's privacy, not by the folder itself: on macOS, its Files and Folders settings. */
export const privacyRefused = (e, system) => system === 'darwin' && (e?.code === 'EPERM' || e?.code === 'EACCES');

const DISK_START = /^[A-Za-z]:\//;
const namesIn = (folder) => folder.split('/');

/* Where a folder in its one form is on this machine's disk: the home folder's names from `home`, the others as written. */
export function diskPath(folder, home) {
  if (folder === '~') return home;
  if (folder.startsWith('/') || DISK_START.test(folder)) return path.normalize(folder);
  return path.join(home, ...namesIn(folder));
}

/* The never-allowed check on a path of this disk, read in its one form with the real home folder: why not, said with
 * `form` as it was asked (the path on the disk, the home folder's name or a link's target, is never said), or null. */
const neverOnDisk = (abs, form, { system, home }) => {
  const real = folderPath(abs);
  if (real === null) return FOLDER_SAYS.outside(form);
  const why = neverAllowed(real, system, folderPath(home) ?? undefined);
  return why ? NEVER_SAID[why](form) : null;
};

const lstatOrNull = (p) => { try { return fs.lstatSync(p); } catch { return null; } };

/* macOS's data volume as mounted: every folder of a place it firmlinks (/Users, /Volumes, /private, …) has a second
 * name below it, which the system leaves as written. */
const DATA_VOLUME = '/System/Volumes/Data';
const underDataVolume = (p) => { const l = p.toLowerCase(), d = DATA_VOLUME.toLowerCase(); return l === d || l.startsWith(`${d}/`); };
const sameFile = (a, b) => { try { const x = fs.statSync(a), y = fs.statSync(b); return x.dev === y.dev && x.ino === y.ino; } catch { return false; } };

/**
 * Where a path of this machine's disk really is, in the one spelling every check reads: its links followed and its
 * names as the system itself spells them (fs.realpathSync.native: on macOS realpath(3), which gives each name its own
 * case and the form the disk keeps it in). On macOS a path below DATA_VOLUME is read without it when
 * both name one folder on the disk (the same device and inode), and is no spelling at all otherwise. → { real }, or
 * { why } 'none' when nothing is there, 'second' when it is reached only by a second name.
 */
export function onDisk(p, system) {
  let real;
  try { real = fs.realpathSync.native(p); } catch { return { why: 'none' }; }
  if (system !== 'darwin' || !underDataVolume(real)) return { real };
  const plain = real.slice(DATA_VOLUME.length) || '/';
  if (!sameFile(real, plain)) return { why: 'second' };
  try { return { real: fs.realpathSync.native(plain) }; } catch { return { why: 'none' }; }
}
/* Whether `p` is the folder `root` or inside it, name by name. */
export const insideOf = (root, p) => p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
/* A path in one Unicode form, as folderPath names folders: the disk may keep a name in another form of the same letters. */
const formed = (p) => p.normalize('NFC');

/**
 * Where a path of this disk is, in the one spelling every comparison of places reads, also when its last names are no
 * longer there: the nearest folder of it that is there, read where it really is (`onDisk`), then the names past it as
 * written, the whole in one Unicode form. → that path, or null when it is reached only by a second name or nothing of it
 * is there.
 */
export function placeOnDisk(p, system) {
  const past = [];
  for (let at = p; ; at = path.dirname(at)) {
    const found = onDisk(at, system);
    if (found.real) return formed(path.join(found.real, ...past.reverse()));
    if (found.why === 'second' || path.dirname(at) === at) return null;
    past.push(path.basename(at));
  }
}

/* A path of this disk in the one form a folder has (machine.js folderPath), from the real home folder `home`: `~`, its
 * names below it, or the whole path when it is outside it. */
export function homeForm(abs, home) {
  const rel = path.relative(home, abs);
  if (!rel) return '~';
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return folderPath(abs);
  return folderPath(rel.split(path.sep).join('/'));
}

/* A folder of this machine resolved and checked: its one form as named, never a place no press allows (as written, then
 * resolved with the real home folder), a folder on the disk, and its own name there (homeForm of where it really is).
 * → { folder, own, real } or { refused }. */
function folderHere(named, ctx) {
  const folder = folderPath(named);
  if (folder === null) return { refused: notAFolder(String(named)) };
  const why = neverAllowed(folder, ctx.system, folderPath(ctx.home) ?? undefined);
  if (why) return { refused: NEVER_SAID[why](folder) };
  const at = onDisk(diskPath(folder, ctx.home), ctx.system);
  if (at.why === 'second') return { refused: FOLDER_SAYS.secondName(folder) };
  if (at.why || !fs.statSync(at.real).isDirectory()) return { refused: FOLDER_SAYS.notThere(folder) };
  const again = neverOnDisk(at.real, folder, ctx);
  return again ? { refused: again } : { folder, own: homeForm(formed(at.real), formed(ctx.home)), real: at.real };
}

/* Whether a path of this disk passes through a link, each name of it looked at from the root without following it. */
function throughLink(abs) {
  let at = path.parse(abs).root;
  for (const name of abs.slice(at.length).split(path.sep).filter(Boolean)) {
    at = path.join(at, name);
    if (lstatOrNull(at)?.isSymbolicLink()) return true;
  }
  return false;
}

/**
 * A folder of this machine, as an ask names it, resolved and checked by its names alone (folderHere: where each name
 * leads, never what the folder holds, so nothing of it is opened or listed before her answer), and asked by its own name, so her card and what she allows carry that name alone: one named through a link is refused as
 * such, where it leads never said; one named otherwise (another case, a second name of the disk) is refused with its own
 * spelling. `ctx` = { system, home }, `home` the real home folder. → { folder, real }, or { refused, own? }, `own` the
 * folder's own name for her lately line when it is a folder that may be given.
 */
export function askedFolder(asked, ctx) {
  const f = folderHere(asked, ctx);
  if (f.refused || f.own === f.folder) return f.refused ? f : { folder: f.own, real: f.real };
  return { refused: throughLink(diskPath(f.folder, ctx.home)) ? FOLDER_SAYS.link(f.folder) : FOLDER_SAYS.ownName(f.folder, f.own), own: f.own };
}

/* A folder allowed in the name it is kept under: its own name now, or as kept when it is no folder that may be given here
 * now (gone, a place no press allows, or the disk not read), so a row is still found by the name it was kept with. */
export function ownForm(folder, ctx) {
  let f;
  try { f = folderHere(folder, ctx); } catch { return folder; }
  return f.refused ? folder : f.own;
}

/**
 * A folder she gives at a terminal on this machine, as she typed it: named from the home folder when it lies inside it,
 * checked as an ask's folder is (folderHere) and given by its own name, as her agent then names it; unless `open` is
 * false, opened once to be sure it can be read; a folder only offered is not opened, so nothing asks the system for it
 * before she picks it. `ctx` = { system, home }. → { folder, real } or { refused }.
 */
export function givenFolder(typed, ctx, { open = true } = {}) {
  const form = folderPath(typed), home = folderPath(ctx.home);
  if (form === null) return { refused: notAFolder(String(typed)) };
  const named = home && form === home ? '~' : home && form.startsWith(`${home}/`) ? form.slice(home.length + 1) : form;
  const f = folderHere(named, ctx);
  if (f.refused) return f;
  if (open) {
    try { fs.opendirSync(f.real).closeSync(); } catch (e) { return { refused: (privacyRefused(e, ctx.system) ? FOLDER_SAYS.privacy : FOLDER_SAYS.unreadable)(f.own) }; }
  }
  return { folder: f.own, real: f.real };
}

/**
 * The walls of a read where her whole computer is given: `own(abs)`, whether a path of this disk is one of the program's
 * own places or inside one (ownPlace: RUN_OWN_PLACES from the real home folder, and `own`, the whole paths of its own
 * folders where its settings put them), case folded. `ctx` = { system, home }.
 */
export function wholeWalls(ctx, own = []) {
  const home = folderPath(ctx.home) ?? undefined, forms = own.map((p) => folderPath(formed(p))).filter(Boolean);
  return { own: (abs) => { const at = folderPath(formed(abs)); return at !== null && ownPlace(at, ctx.system, home, forms); } };
}

/* Where a path in its one form starts on this machine, and its names past that start: the home folder, the root or a disk. */
function startOf(form) {
  if (form.startsWith('/')) return { at: '/', rel: namesIn(form).filter(Boolean) };
  if (DISK_START.test(form)) { const [disk, ...rest] = namesIn(form); return { at: `${disk}/`, rel: rest.filter(Boolean) }; }
  return { at: '~', rel: form === '~' ? [] : namesIn(form) };
}

/**
 * The one gate of every read: `wanted` (a folder or a file in its one form) inside one of `allowed` (forms of the folders
 * allowed now), or anywhere on this machine where her whole computer is given (`whole`, wholeWalls), as the comment above
 * says. `ctx` = { system, home }. → { root, real, rel, stat, whole } (`rel` its names below the allowed folder or the
 * start, `stat` the lstat of what it names, `whole` the walls given) or { refused }, with `gone` the allowed folder when it
 * is no longer there.
 */
export function reach(wanted, allowed, ctx, whole = null) {
  const form = folderPath(wanted);
  if (form === null) return { refused: notAFolder(String(wanted)) };
  const never = (p) => (whole ? null : neverAllowed(p, ctx.system, folderPath(ctx.home) ?? undefined));
  const names = namesIn(form);
  const at = whole ? startOf(form).at : allowed.find((a) => { const an = namesIn(a); return an.length <= names.length && an.every((n, i) => n === names[i]); });
  if (at === undefined) return { refused: FOLDER_SAYS.notAllowed(form) };
  const rel = whole ? startOf(form).rel : names.slice(namesIn(at).length);
  const why = never(form);
  if (why) return { refused: NEVER_SAID[why](form) };
  const rooted = onDisk(diskPath(at, ctx.home), ctx.system), root = rooted.real;
  if (rooted.why === 'second') return { refused: FOLDER_SAYS.secondName(form) };
  if (!root || !fs.statSync(root).isDirectory()) return { refused: FOLDER_SAYS.notThere(at), ...(whole ? {} : { gone: at }) };
  const rootNever = whole ? null : neverOnDisk(root, form, ctx);
  if (rootNever) return { refused: rootNever };
  let here = root, stat = fs.lstatSync(root);
  for (const name of rel) {
    here = path.join(here, name);
    stat = lstatOrNull(here);
    if (!stat) return { refused: FOLDER_SAYS.notThere(form) };
    if (stat.isSymbolicLink()) return { refused: FOLDER_SAYS.link(form) };
  }
  if (whole?.own(here)) return { refused: WHOLE_SAYS.own(form) };
  const real = onDisk(here, ctx.system).real;
  if (real && formed(real) !== formed(here)) {
    const written = insideOf(formed(root), formed(real)) ? path.relative(root, real).split(path.sep) : null;
    const named = written?.length === rel.length ? folderPath([at === '/' ? '' : at, ...written].join('/')) : null;
    if (named !== null && !never(named)) return { refused: FOLDER_SAYS.otherSpelling(form, named) };
  }
  if (!real || formed(real) !== formed(here) || !insideOf(formed(root), formed(real))) return { refused: FOLDER_SAYS.outside(form) };
  if (whole?.own(real)) return { refused: WHOLE_SAYS.own(form) };
  const again = whole ? null : neverOnDisk(real, form, ctx);
  if (again) return { refused: again };
  return { root, real, rel, stat, whole };
}

/* A name a look or a copy shows, `at` the folder it is in: never a link nor anything but a plain file or folder, never a
 * file of a kind never copied; never one beginning with a dot, but where her whole computer is given (`whole`), where
 * none of the program's own places is shown instead. */
const shownEntry = (e, at, whole) => !e.isSymbolicLink() && (e.isDirectory() || (e.isFile() && !neverCopied(e.name)))
  && (whole ? !whole.own(path.join(at, e.name)) : !e.name.startsWith('.'));

/* The names of a folder, read one by one, at most `most`: → { entries (Dirents shown), more }. */
function namesOf(dir, most, whole) {
  const d = fs.opendirSync(dir), entries = [];
  let read = 0, more = false;
  try {
    for (let e = d.readSync(); e; e = d.readSync()) {
      if (read >= most) { more = true; break; }
      read++;
      if (shownEntry(e, dir, whole)) entries.push(e);
    }
  } finally { d.closeSync(); }
  return { entries, more };
}

/* A look into a folder: its names as a folder of Storage lists them (FilesListed), folders first, each kind newest
 * first, at most `pageEntries` from `after`, of at most `folderEntries` read; `whole` the walls of reach's answer. */
export function look(dir, { after = 0, pageEntries, folderEntries, whole = null }) {
  const { entries, more } = namesOf(dir, folderEntries, whole);
  const listed = entries.map((e) => {
    const st = fs.lstatSync(path.join(dir, e.name));
    return { name: e.name, ...(e.isDirectory() ? { folder: true } : {}), bytes: e.isDirectory() ? 0 : st.size, at: new Date(st.mtimeMs).toISOString(), ms: st.mtimeMs };
  }).sort((a, b) => (a.folder ? 0 : 1) - (b.folder ? 0 : 1) || b.ms - a.ms);
  const from = Number.isInteger(after) && after > 0 ? after : 0;
  return { entries: listed.slice(from, from + pageEntries).map(({ ms, ...e }) => e), of: listed.length, more };
}

/* A file's sha256, read in pieces. */
const shaOf = (file) => new Promise((ok, no) => {
  const h = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('error', no).on('end', () => ok(h.digest('hex')));
});

/* The plain files a copy takes, each by its path from what was reached (`/` between names), its bytes, when it changed
 * (ms) and its sha256; one file alone when a file was reached (`file`); refused past `most` files. */
export async function copyList(reached, form, most) {
  if (reached.stat.isFile()) {
    if (neverCopied(path.basename(reached.real))) return { refused: FOLDER_SAYS.notPlain(form) };
    return { files: [{ path: path.basename(reached.real), size: reached.stat.size, mtime: reached.stat.mtimeMs, sha256: await shaOf(reached.real) }], file: true };
  }
  if (!reached.stat.isDirectory()) return { refused: FOLDER_SAYS.notPlain(form) };
  const found = [];
  for (const queue = [reached.real]; queue.length;) {
    const at = queue.shift(), d = fs.opendirSync(at);
    try {
      for (let e = d.readSync(); e; e = d.readSync()) {
        if (!shownEntry(e, at, reached.whole)) continue;
        const p = path.join(at, e.name);
        if (e.isDirectory()) { queue.push(p); continue; }
        if (found.length >= most) return { refused: FOLDER_SAYS.tooMany(form, most) };
        found.push(p);
      }
    } finally { d.closeSync(); }
  }
  const files = [];
  for (const p of found.sort()) {
    const st = fs.lstatSync(p);
    files.push({ path: path.relative(reached.real, p).split(path.sep).join('/'), size: st.size, mtime: st.mtimeMs, sha256: await shaOf(p) });
  }
  return { files };
}

const NO_FOLLOW = fs.constants.O_NOFOLLOW ?? 0;

/* A piece of one file a copy listed, at most `piece` bytes from `at`: every name of it below what was reached looked at
 * without following it, the file opened without following a link and held to be the file looked at; a name beginning
 * with a dot only where her whole computer is given, and there never in the program's own places. → { data, at, size }
 * or { refused }. */
export function pieceOf(reached, file, at, piece) {
  const names = file.split('/'), whole = reached.whole;
  if (names.some((n) => !n || n === '.' || n === '..' || (!whole && n.startsWith('.'))) || neverCopied(names.at(-1))) return { refused: FOLDER_SAYS.notListed(file) };
  let p = reached.real, st = reached.stat;
  if (reached.stat.isFile()) {
    if (file !== path.basename(reached.real)) return { refused: FOLDER_SAYS.notListed(file) };
  } else {
    for (const name of names) {
      p = path.join(p, name);
      st = lstatOrNull(p);
      if (!st) return { refused: FOLDER_SAYS.notListed(file) };
      if (st.isSymbolicLink()) return { refused: FOLDER_SAYS.link(file) };
    }
  }
  if (whole?.own(p)) return { refused: FOLDER_SAYS.notListed(file) };
  if (!st.isFile()) return { refused: FOLDER_SAYS.notPlain(file) };
  const fd = fs.openSync(p, fs.constants.O_RDONLY | NO_FOLLOW);
  try {
    const held = fs.fstatSync(fd);
    if (held.ino !== st.ino || held.dev !== st.dev || !held.isFile()) return { refused: FOLDER_SAYS.notPlain(file) };
    const from = Number.isInteger(at) && at > 0 ? Math.min(at, held.size) : 0;
    const buf = Buffer.alloc(Math.min(piece, held.size - from));
    const got = buf.length ? fs.readSync(fd, buf, 0, buf.length, from) : 0;
    return { data: buf.subarray(0, got).toString('base64'), at: from, size: held.size };
  } finally { fs.closeSync(fd); }
}
