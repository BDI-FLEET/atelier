/* atelier connect · where the Atelier app's own atelier command lies, so a command run on this Mac finds that one first
 * (connect-runner.js `first`).
 *
 * The app starts the run of the line itself, not through that command, so the command says it: it names its own whole
 * path in APP_COMMAND_VARIABLE each time it runs, cli.js keeps that path in atelier's state folder, and the line's run
 * reads it there. What is kept is checked again at each read, so a command removed or replaced since is no longer named.
 *
 *   $XDG_CONFIG_HOME/atelier/app-command, else ~/.config/atelier/app-command
 *
 * Kept free of packages (node builtins, session.js and limits.js).
 */
import fs from 'node:fs';
import path from 'node:path';
import { credentialsDir } from './session.js';
import { APP_COMMAND_VARIABLE, APP_COMMAND_MARKER } from './limits.js';

const keptIn = () => path.join(credentialsDir(), 'app-command');

/* `at` where it is the app's command: a whole path to a plain file, never a link, owned by `uid`, which no one else may
 * change, holding the app's marker line; else null. */
function appCommandAt(at, uid) {
  if (typeof at !== 'string' || !path.isAbsolute(at) || !Number.isInteger(uid)) return null;
  try {
    const st = fs.lstatSync(at);
    if (!st.isFile() || st.uid !== uid || (st.mode & 0o022) !== 0) return null;
    return fs.readFileSync(at, 'utf8').split('\n').includes(APP_COMMAND_MARKER) ? at : null;
  } catch { return null; }
}

/* The app's command this run was started through, as it names itself in `env`, or null. */
export const appCommandOf = ({ env, uid }) => appCommandAt(env?.[APP_COMMAND_VARIABLE], uid);

const kept = () => { try { return fs.readFileSync(keptIn(), 'utf8'); } catch { return null; } };

/* The app's command this run was started through kept for the runs of the line; a verb goes on where it cannot be. */
export function keepAppCommand({ env = process.env, uid = process.getuid?.() } = {}) {
  const at = appCommandOf({ env, uid });
  if (at === null || at === kept()) return;
  try {
    fs.mkdirSync(credentialsDir(), { recursive: true, mode: 0o700 });
    fs.writeFileSync(keptIn(), at, { mode: 0o600 });
  } catch {}
}

/* The folder of the app's command as last kept, or null where none is known, or where it could not be one folder of a PATH. */
export function appCommandFolder({ uid = process.getuid?.() } = {}) {
  const at = appCommandAt(kept(), uid);
  return at === null || at.includes(path.delimiter) ? null : path.dirname(at);
}
