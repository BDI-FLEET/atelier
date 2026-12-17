/* atelier connect · this machine's home folder and the system's own programs its line starts (ssh, ssh-keygen and the
 * wall's sandbox-exec), each found in this one place.
 *
 * The home is the user's own as the system keeps it (its user record), never HOME. The system's tools are taken on
 * macOS from /usr/bin alone, so a program of the same name earlier on PATH is never started; on another system they are
 * found on PATH.
 *
 * A test runs atelier in a fixture of its own: FIXTURE_HOME names a folder under the system's temporary folders
 * (TEMPORARY, fixed, never read from the environment), outside the user's home, and atelier's own folder (session.js
 * credentialsDir) lies under them too, so a fixture never reaches the sign-ins or the keys of a real run. There the
 * home is that folder, the tools are found only in the folders of PATH that lie under the
 * temporary folder, and the wall is never started, so no command can run. Anywhere else the variable is refused before
 * anything is read: atelier ends saying so.
 *
 * Kept free of packages (node builtins and connect-folders.js).
 */
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { onDisk, insideOf } from './connect-folders.js';
import { credentialsDir } from './session.js';

/* The variable a test names its fixture's home folder in. */
export const FIXTURE_HOME = 'ATELIER_FIXTURE_HOME';
/* The system's temporary folders a fixture may lie under: the shared one and each user's own on a Mac. */
export const TEMPORARY = Object.freeze(['/tmp', '/private/tmp', '/private/var/folders']);
/* Where each system keeps the tools the line starts, where it has one place for them. */
export const SYSTEM_TOOLS = Object.freeze({ darwin: '/usr/bin' });

export const HOME_SAYS = Object.freeze({
  notAFixture: `${FIXTURE_HOME} names no folder of its own under the system's temporary folders, or atelier's own folder lies outside them, so nothing was read: unset it`,
  fixtureWall: 'a fixture starts no wall',
});

const realOf = (p) => { try { return fs.realpathSync.native(p); } catch { return null; } };
/* Where `p` is on the disk though its last names are not there yet: its nearest folder that is, read where it really is, then the rest as written. */
const placeOf = (p) => { const up = path.dirname(p); return realOf(p) ?? (up === p ? p : path.join(placeOf(up), path.basename(p))); };
const temporary = () => [...new Set(TEMPORARY.map(realOf).filter(Boolean))];
const userHome = () => os.userInfo().homedir;

/**
 * The fixture `env` names (FIXTURE_HOME): → null where it names none, { home } where it names a folder that is there,
 * under the system's temporary folder and outside the user's own home, else { why }.
 */
export function fixtureOf(env) {
  const at = env?.[FIXTURE_HOME];
  if (at === undefined || at === '') return null;
  const real = typeof at === 'string' && path.isAbsolute(at) ? realOf(at) : null;
  const own = path.resolve(userHome());
  const under = (p) => !insideOf(own, p) && !insideOf(p, own) && p !== realOf(os.tmpdir()) && temporary().some((t) => p !== t && insideOf(t, p));
  const config = placeOf(path.resolve(credentialsDir()));
  if (!real || !fs.statSync(real).isDirectory() || !under(real) || !under(config)) return { why: HOME_SAYS.notAFixture };
  return { home: real };
}

/* This machine's home folder for `env` on `system`: the fixture's where it names one, else the user's own, where it
 * really is. → { home } or { why }. */
export function homeOf(env, system) {
  const fixture = fixtureOf(env);
  if (fixture) return fixture;
  return { home: onDisk(userHome(), system).real ?? userHome() };
}

/* Whether `file` is a file this user may start. */
const startable = (file) => { try { if (!fs.statSync(file).isFile()) return false; fs.accessSync(file, fs.constants.X_OK); return true; } catch { return false; } };

/* The system's tool named by `names` ({ win32, other }) this line starts, or null where there is none: in SYSTEM_TOOLS
 * on a system that has one place for them, in a fixture only in the folders of PATH under the temporary folder, else
 * the first on PATH. */
export function toolOn(env, system, names) {
  const name = names[system] ?? names.other, fixture = fixtureOf(env);
  if (fixture?.why) return null;
  const dirs = String(env.PATH ?? env.Path ?? '').split(path.delimiter).filter((d) => path.isAbsolute(d));
  const places = fixture ? dirs.filter((d) => { const r = realOf(d); return r && temporary().some((t) => insideOf(t, r)); })
    : SYSTEM_TOOLS[system] ? [SYSTEM_TOOLS[system]] : dirs;
  return places.map((dir) => path.join(dir, name)).find(startable) ?? null;
}

/* What starts the wall's program for `env` (connect-runner.js wallStarts `spawn`): node's own, or in a fixture one that
 * starts nothing and says so as a program that is not there does. */
export function wallSpawnOf(env, spawn) {
  if (!fixtureOf(env)) return spawn;
  return () => {
    const child = new EventEmitter();
    queueMicrotask(() => child.emit('error', new Error(HOME_SAYS.fixtureWall)));
    return child;
  };
}
