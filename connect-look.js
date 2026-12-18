/* atelier connect · what is kept of the folders given to commands: the files below each that have another name on the
 * disk (a hard link), which a wall that matches paths would read by the name inside the folder, so each is denied by
 * its own path in a command's profile (connect-runner.js, machine-wall.js).
 *
 * Each folder is looked through once as it is given: entries read and the link count of each plain file asked
 * RUN_LOOK_WIDTH at a time, never in one long synchronous turn, so the line answers while it runs; at most
 * RUN_WALK_ENTRIES entries, past them the folder is left out. What is kept is only the files found, in this process's
 * memory alone, never on disk, and it is kept true by the system's file events for the folder (fs.watch, recursive,
 * which macOS serves from FSEvents). Each event makes the look untrue until the path it names was looked at again: a
 * path gone drops what was found at or below it, a plain file has its link count asked, a folder is looked through below
 * it. macOS names a new name made inside the folder for a file outside it by that new name, and a file inside given
 * another name outside by the folder holding it, the folder given itself by its own last name, which looks at that
 * folder's own entries again and at an entry of the same name.
 *
 * Before each command the look is proved current: a file is made in a folder of this process's own, watched by the same
 * stream, and then given a second name outside it; once the system said both, every event made before was handed over,
 * and once each was looked at again the look is true. The command's profile is then made and its process started in the
 * same turn of the event loop (connect-run.js). A look not true within RUN_LOOK_WAIT_MS leaves its folder out of that
 * command, as still being looked through.
 *
 * A look is untrue whole, its folder looked through again from the top: at its start; when the folder's identity on the
 * disk changed (it, or a folder above it, moved and another put in its place, which no event says); when more paths
 * changed than RUN_LOOK_PENDING (a flood, in which the system coalesces and drops events without a word); at a watch
 * error; and whenever any watch of this process starts or ends, since node rebuilds the one stream all of them share and
 * events made meanwhile are lost: so every watch of atelier connect is made here. Events the system dropped are not told
 * to node at all: a whole look again every RUN_LOOK_AGAIN_MS, the look kept true meanwhile, bounds how long such a loss
 * stays unseen.
 *
 * The window: a name made after the proof's second name and before the command's process is under its wall (making one
 * profile and starting one process, a few milliseconds) is not in that command's profile, nor one made while the command
 * runs; the next command's proof sees both.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { notPlain } from './machine-wall.js';
import { RUN_WALK_ENTRIES, RUN_CLOSED_FILES, RUN_LOOK_WIDTH, RUN_LOOK_WAIT_MS, RUN_LOOK_PENDING, RUN_LOOK_AGAIN_MS } from './limits.js';

/* The settings a look holds to, each named in limits.js. */
export const LOOK_SETTINGS = Object.freeze({
  walkEntries: RUN_WALK_ENTRIES, closedFiles: RUN_CLOSED_FILES, lookWidth: RUN_LOOK_WIDTH, lookWaitMs: RUN_LOOK_WAIT_MS,
  lookPending: RUN_LOOK_PENDING, lookAgainMs: RUN_LOOK_AGAIN_MS,
});

/* What a path gone between its listing and its look is: an event names it, so it is looked at again then. */
const GONE = new Set(['ENOENT', 'ENOTDIR']);
const THROWAWAY = 'atelier-look-';
const MARK = 'mark';

const within = (p, top) => p === top || p.startsWith(top + path.sep);
const identity = (p) => { try { const s = fs.lstatSync(p); return s.isDirectory() ? `${s.dev}:${s.ino}` : null; } catch { return null; } };

/**
 * The plain files below `top` that have another name on the disk, a link never followed, `lookWidth` folders read side
 * by side. → { found, why }: `why` null, `large` past `walkEntries` entries, `many` past `closedFiles` found, or
 * `unreadable`, a folder of it that could not be read.
 */
export function lookThrough(top, { walkEntries, closedFiles, lookWidth }) {
  return new Promise((resolve) => {
    const found = [], stack = [top];
    let seen = 0, why = null, active = 0;
    const pump = () => {
      while (!why && active < lookWidth && stack.length) {
        active++;
        one(stack.pop()).catch(() => { why ??= 'unreadable'; }).then(() => { active--; pump(); });
      }
      if (active === 0 && (why || !stack.length)) resolve({ found: why ? [] : found, why });
    };
    async function one(at) {
      let list;
      try { list = await fs.promises.readdir(at, { withFileTypes: true }); } catch (e) { if (at === top || !GONE.has(e.code)) why ??= 'unreadable'; return; }
      seen += list.length;
      if (seen > walkEntries) { why ??= 'large'; return; }
      const files = [];
      for (const e of list) {
        if (e.isDirectory()) stack.push(path.join(at, e.name));
        else if (e.isFile()) files.push(path.join(at, e.name));
      }
      pump();
      for (const p of files) {
        if (why) return;
        let st;
        try { st = await fs.promises.lstat(p); } catch (e) { if (!GONE.has(e.code)) why ??= 'unreadable'; continue; }
        if (st.nlink > 1 && found.push(p) > closedFiles) why ??= 'many';
      }
    }
    pump();
  });
}

/**
 * The looks of one run of the line, `settings` over LOOK_SETTINGS, `watch` node's fs.watch. → { keep(folders), ready(folders),
 * trueNow(folder), end() }: `keep` the whole paths on the disk of the folders given now, a look started for each new one
 * and dropped for each no longer given; `ready` → { closed, left } once each folder's look was proved current, `closed`
 * the files to deny by path, `left` each folder left out with why: `looking`, its look not true in time, or as
 * lookThrough says, or `name`, a file found whose path the profile cannot carry, or `many`, past `closedFiles` in all.
 */
export function keptLooks({ settings = {}, watch = fs.watch, now = Date.now } = {}) {
  const S = { ...LOOK_SETTINGS, ...settings };
  const looks = new Map(), said = new Map(), idle = new Set();
  const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), THROWAWAY)));
  const marks = path.join(own, 'in'), outside = path.join(own, 'out');
  for (const d of [marks, outside]) fs.mkdirSync(d, { mode: 0o700 });
  let ended = false;
  const markWatch = watch(marks, { recursive: true }, (type, name) => { const r = said.get(String(name)); if (r) { said.delete(String(name)); r(true); } });
  markWatch.on('error', () => rebuilt());
  const again = setInterval(() => { for (const l of looks.values()) void refresh(l); }, S.lookAgainMs);
  again.unref?.();

  /* The system's word that `name` changed in this process's own folder, or false at `until`. */
  const heard = (name, until) => new Promise((resolve) => {
    const t = setTimeout(() => { if (said.get(name) === done) { said.delete(name); resolve(false); } }, Math.max(0, until - now()));
    const done = (v) => { clearTimeout(t); resolve(v); };
    said.set(name, done);
  });

  /* Every event made before it was handed over: a file made, then given a second name outside, each said, in order. */
  async function proof(until) {
    const name = crypto.randomUUID(), dir = path.join(marks, name), file = path.join(dir, MARK);
    try {
      const made = heard(`${name}/${MARK}`, until);
      fs.mkdirSync(dir);
      fs.writeFileSync(file, '', { flag: 'wx' });
      if (!(await made)) return false;
      const linked = heard(name, until);
      fs.linkSync(file, path.join(outside, name));
      if (!(await linked)) return false;
      await new Promise((r) => setImmediate(r));
      return true;
    } catch { return false; } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(path.join(outside, name), { force: true });
    }
  }

  const trueNow = (l) => !!l && l.live && !l.whole && !l.busy && !l.rootAgain && l.pending.size === 0;
  const settle = () => { for (const r of [...idle]) r(); };

  /* A watch of this process started or ended: every look untrue whole, and walked once the rebuilt stream is said live. */
  function rebuilt() {
    if (ended) return;
    watch(marks, { recursive: true }, () => {}).close();
    for (const l of looks.values()) { l.whole = true; l.live = false; }
    const at = now() + S.lookWaitMs;
    void proof(at).then((ok) => {
      if (ended) return;
      if (!ok) { rebuilt(); return; }
      for (const l of looks.values()) { l.live = true; void work(l); }
    });
  }

  function start(root) {
    const l = { root, name: path.basename(root), id: identity(root), found: new Set(), pending: new Set(), during: null,
      whole: true, live: false, busy: false, rootAgain: false, refreshing: false, why: null, watcher: null };
    l.watcher = watch(root, { recursive: true }, (type, name) => changed(l, name));
    l.watcher.on('error', () => { if (looks.get(root) !== l) return; l.watcher.close(); l.watcher = watch(root, { recursive: true }, (type, name) => changed(l, name)); rebuilt(); });
    return l;
  }

  function changed(l, name) {
    if (looks.get(l.root) !== l) return;
    if (name == null) l.whole = true;
    else {
      if (String(name) === l.name) l.rootAgain = true;
      const p = path.join(l.root, String(name));
      l.pending.add(p);
      l.during?.add(p);
      if (l.pending.size > S.lookPending) l.whole = true;
    }
    void work(l);
  }

  /* One path looked at again: what was found at or below it dropped, then it looked at as it is now. */
  async function lookAgain(l, p) {
    for (const f of l.found) if (within(f, p)) l.found.delete(f);
    let st;
    try { st = await fs.promises.lstat(p); } catch (e) { if (!GONE.has(e.code)) l.whole = true; return; }
    if (st.isFile()) { if (st.nlink > 1) l.found.add(p); }
    else if (st.isDirectory()) {
      const r = await lookThrough(p, S);
      if (r.why) l.whole = true;
      else for (const f of r.found) l.found.add(f);
    }
    if (l.found.size > S.closedFiles) l.why = 'many';
  }

  /* The folder's own entries looked at again, none below them. */
  async function rootAgain(l) {
    let list;
    try { list = await fs.promises.readdir(l.root, { withFileTypes: true }); } catch { l.whole = true; return; }
    for (const e of list) if (e.isFile()) l.pending.add(path.join(l.root, e.name));
  }

  async function work(l) {
    if (l.busy || !l.live) return;
    l.busy = true;
    try {
      while (!ended && looks.get(l.root) === l && l.live) {
        if (l.whole) {
          l.whole = false; l.rootAgain = false; l.pending.clear(); l.id = identity(l.root);
          const r = await lookThrough(l.root, S);
          l.found = new Set(r.found); l.why = r.why;
        } else if (l.rootAgain) { l.rootAgain = false; await rootAgain(l); }
        else if (l.pending.size) { const [p] = l.pending; l.pending.delete(p); await lookAgain(l, p); }
        else break;
      }
    } finally { l.busy = false; settle(); }
  }

  /* A whole look again while the look stays true: the paths changed meanwhile are looked at again after it. */
  async function refresh(l) {
    if (l.refreshing || !trueNow(l)) return;
    l.refreshing = true; l.during = new Set();
    try {
      const r = await lookThrough(l.root, S);
      if (looks.get(l.root) !== l || l.whole || !l.live) return;
      l.found = new Set(r.found); l.why = r.why;
      for (const p of l.during) l.pending.add(p);
    } finally { l.refreshing = false; l.during = null; void work(l); }
  }

  /* Until every look of `folders` is true, or `until`. */
  async function untilTrue(folders, until) {
    for (;;) {
      if (folders.every((f) => trueNow(looks.get(f)))) return true;
      if (now() >= until) return false;
      await new Promise((resolve) => {
        const t = setTimeout(done, Math.max(0, until - now()));
        function done() { clearTimeout(t); idle.delete(done); resolve(); }
        idle.add(done);
      });
    }
  }

  return {
    keep(folders) {
      if (ended) return;
      const want = new Set(folders);
      let change = false;
      for (const [root, l] of looks) if (!want.has(root)) { l.watcher.close(); looks.delete(root); change = true; }
      for (const root of want) if (!looks.has(root)) { looks.set(root, start(root)); change = true; }
      if (change) rebuilt();
    },
    async ready(folders, waitMs = S.lookWaitMs) {
      const until = now() + waitMs;
      for (const f of folders) {
        const l = looks.get(f);
        if (l && identity(f) !== l.id) { l.whole = true; void work(l); }
      }
      const proved = !ended && await proof(until) && await untilTrue(folders, until);
      const closed = [], left = [];
      for (const folder of folders) {
        const l = looks.get(folder);
        if (!proved || !trueNow(l)) { left.push({ folder, why: 'looking' }); continue; }
        const found = [...l.found].sort();
        const why = l.why ?? (found.some((p) => notPlain(p)) ? 'name' : closed.length + found.length > S.closedFiles ? 'many' : null);
        if (why) left.push({ folder, why });
        else closed.push(...found);
      }
      return { closed, left };
    },
    trueNow: (folder) => trueNow(looks.get(folder)),
    end() {
      if (ended) return;
      ended = true;
      clearInterval(again);
      for (const l of looks.values()) l.watcher.close();
      looks.clear();
      markWatch.close();
      settle();
      for (const r of said.values()) r(false);
      fs.rmSync(own, { recursive: true, force: true });
    },
  };
}
