/* atelier connect · what runs as her starts through her own login shell, non-interactive (`<shell> -l -c 'exec "$0"
 * "$@"' <program> <its arguments>`), so the startup files of her shell are read and her PATH, her tools and her logins
 * are hers, as in a terminal she opens: a task's Claude Code session (connect-task.js) and a command at the level
 * `unwalled` (connect-runner.js). A command inside the wall never starts through it: its shell reads none of her files on
 * purpose. Her shell is the one the system records for her (its user database, never a variable), and only one whose
 * login startup is known here; any other, or none, and the program is started directly. `exec` makes the shell become
 * the program, so the pid started is the program's own, and the program's arguments never travel among the shell's.
 *
 * Kept free of packages (node builtins).
 */
import os from 'node:os';
import path from 'node:path';

/* The login shells whose non-interactive login startup is known: zsh's (.zshenv, .zprofile, .zlogin) and bash's (the
 * first of .bash_profile, .bash_login and .profile), as the installer edits them. */
export const LOGIN_SHELLS = Object.freeze(['zsh', 'bash']);
/* What her login shell is told to run: itself made the program, its name and arguments those given after it. */
export const AS_HER = 'exec "$0" "$@"';

/* Her login shell as the system records it (`shell`, a whole path), where it is one of LOGIN_SHELLS, else null. */
export const loginShell = (shell) => (typeof shell === 'string' && path.isAbsolute(shell) && LOGIN_SHELLS.includes(path.basename(shell)) ? shell : null);

/* Her shell as the system records it, or null where it cannot be read. */
export const recordedShell = () => { try { return os.userInfo().shell; } catch { return null; } };

/* How `file` with `args` is started as her: through her login shell `shell` where it is one known (loginShell), else
 * directly with the same arguments. → { file, args, through: 'shell' | 'direct' }. */
export function asHer({ shell, file, args }) {
  const her = loginShell(shell);
  return her ? { file: her, args: Object.freeze(['-l', '-c', AS_HER, file, ...args]), through: 'shell' } : { file, args: Object.freeze([...args]), through: 'direct' };
}
