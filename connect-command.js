/* atelier connect · where the Atelier app's own atelier command lies, so a command run on this Mac finds that one first
 * (connect-runner.js `first`).
 *
 * The app starts the run of the line itself, not through that command, and does not say where it placed it. The command
 * says it: it names its own whole path in APP_COMMAND_VARIABLE each time it runs, and cli.js keeps that path in atelier's
 * state folder. The line's run takes the path kept, else the first of APP_COMMAND_PLACES, the places the app puts it;
 * either is checked at each read (appCommandAt), so a command removed or replaced since is no longer named.
 *
 *   $XDG_CONFIG_HOME/atelier/app-command, else ~/.config/atelier/app-command
 *
 * Kept free of packages (node builtins, session.js and limits.js).
 */
import fs from 'node:fs';
import path from 'node:path';
import { credentialsDir } from './session.js';
import { APP_COMMAND_VARIABLE, APP_COMMAND_PLACES, APP_COMMAND_MARKER } from './limits.js';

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

/* The folder of the app's command, as last kept or under `home` where the app places it, or null where none is there, or
 * where it could not be one folder of a PATH. */
export function appCommandFolder({ home, uid = process.getuid?.() }) {
  const places = [kept(), ...APP_COMMAND_PLACES.map((place) => path.join(home, place))];
  const at = places.find((place) => appCommandAt(place, uid) !== null && !place.includes(path.delimiter));
  return at === undefined ? null : path.dirname(at);
}
