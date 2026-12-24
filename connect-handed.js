/* atelier connect · a folder a program on this computer hands its words to the run through, the run that holds the sealed
 * line (connect-says.js, connect-prompts.js). It lies under this program's own (session.js credentialsDir), and only this
 * user may enter it: its owner, its mode and that it is no link are checked at every use. `<ref>.ask` holds the words,
 * written whole, which the run takes by renaming it; `<ref>.said` what came of them, which the program reads and removes.
 * A file left unread past `keptMs` is removed by the run.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { credentialsDir } from './session.js';

const REF_BYTES = 16, ASKED = /^([0-9a-f]{32})\.ask$/;

/* A file written whole, readable by this user alone, renamed into place. */
const writeWhole = (file, body) => {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(body), { mode: 0o600 });
  fs.renameSync(tmp, file);
};
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
/* Whether `at` is a folder, no link, its owner this user where the system names one, no one else's rights on it. */
function ownAlone(at) {
  let st;
  try { st = fs.lstatSync(at); } catch { return false; }
  const own = process.getuid === undefined || (st.uid === process.getuid() && (st.mode & 0o077) === 0);
  return st.isDirectory() && !st.isSymbolicLink() && own;
}

/**
 * The folder named by `names`, each inside the one before, under this program's own: → { path() where it lies, make()
 * and folder() that path where only this user may enter it and every folder of `names` above it, else null, made first by
 * make(); for the run, look(handle, keptMs) one look at it, `handle(ref, body)` called for each words taken, and
 * result(ref, body) what came of them; for a program, over(body, how) its words handed }.
 */
export function handedIn(...names) {
  const places = () => names.map((_, i) => path.join(credentialsDir(), ...names.slice(0, i + 1)));
  const at = () => places().at(-1);
  const folder = () => (places().every(ownAlone) ? at() : null);
  const make = () => { try { fs.mkdirSync(at(), { recursive: true, mode: 0o700 }); } catch { return null; } return folder(); };
  return {
    path: at, folder, make,
    look(handle, keptMs) {
      const dir = folder();
      if (!dir) return;
      let files = [];
      try { files = fs.readdirSync(dir); } catch { return; }
      for (const name of files) {
        const file = path.join(dir, name), ref = ASKED.exec(name)?.[1];
        if (ref) {
          const taken = path.join(dir, `${ref}.taken`);
          try { fs.renameSync(file, taken); } catch { continue; }
          const body = readJson(taken);
          fs.rmSync(taken, { force: true });
          handle(ref, body);
          continue;
        }
        try { if (Date.now() - fs.statSync(file).mtimeMs > keptMs) fs.rmSync(file, { force: true }); } catch {}
      }
    },
    result(ref, body) { const dir = folder(); if (dir) { try { writeWhole(path.join(dir, `${ref}.said`), body); } catch {} } },
    /* `body` handed to the run and what came of it waited for, `takeMs` for the run to take it and `waitMs` for the answer,
     * looked for every `lookMs`; where `stands` is given it is asked every `takeMs` whether the run still holds the line, and
     * the wait ends where it does not. → { said } what the run wrote, null where nothing came, or { untaken: true } where
     * no run took it, and then nothing of it is left. */
    async over(body, { takeMs, waitMs, lookMs, now = Date.now, stands = null }) {
      const dir = folder(), ref = crypto.randomBytes(REF_BYTES).toString('hex');
      if (!dir) return { untaken: true };
      const asked = path.join(dir, `${ref}.ask`), said = path.join(dir, `${ref}.said`);
      const pause = () => new Promise((r) => setTimeout(r, lookMs));
      writeWhole(asked, body);
      for (const until = now() + takeMs; fs.existsSync(asked) && now() < until;) await pause();
      if (fs.existsSync(asked)) { try { fs.rmSync(asked); return { untaken: true }; } catch {} }
      let next = now() + takeMs;
      for (const until = now() + waitMs; !fs.existsSync(said) && now() < until; await pause()) {
        if (!stands || now() < next) continue;
        if (!(await stands()) && !fs.existsSync(said)) break;
        next = now() + takeMs;
      }
      const came = readJson(said);
      fs.rmSync(said, { force: true });
      return { said: came };
    },
  };
}
