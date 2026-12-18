/* atelier connect · a task's one adapter to Claude Code's own shapes: how the session that does one task is started and
 * how what it printed is read. It asks of Claude Code only what this program already asks of it elsewhere and saw work
 * on her machine (connect-chats.js, connect-door-claude.js): `-p`, the prompt on its standard input, its result as one
 * JSON object, its turns bounded. A later Claude Code that prints otherwise changes this file alone, and a shape it does
 * not know reads as no answer, never as a guess.
 *
 * The session: `claude -p` in the task's folder, nothing more among its arguments. No permission mode, so it works in
 * her own Claude Code's default for that folder and never in one the program chose; no tool, server, settings or prompt
 * of the program's, so it has hers; and nothing that keeps it from being saved, so it is saved in her history as any
 * session of hers. Naming a session from its command line was seen only for one she opens herself (`--name`), never for
 * a run with -p: it is left unnamed, and the first line of its prompt says where it came from.
 *
 * Through her login shell. The session is started by her own login shell, non-interactive (`<shell> -l -c 'exec "$0"
 * "$@"' <claude> <its arguments>`), so the startup files of her shell are read and her PATH and her tools are hers, as in
 * a terminal she opens: a task exists to use her own tools, and a run started by the system in the background holds a
 * bare environment. This is the opposite of a command's shell (connect-run.js), which reads none of her files on purpose:
 * a command runs inside the wall, a task runs as her. Her shell is the one the system records for her (its user
 * database, never a variable), and only one this file knows the login startup of; any other, or none, and `claude` is
 * started directly. `exec` makes the shell become `claude`, so the pid started is the session's own. The arguments of
 * `claude` itself are the same either way; the task never travels among the shell's arguments.
 *
 * Its result: { type: 'result', subtype, is_error, result, session_id }, the one shape connect-chats.js reads too: an
 * answer is `result` where `is_error` is false and the subtype `success`; a run out of its turns or its budget has none;
 * anything else is a failure, said in the program's words for what Claude Code said (connect-chats.js claudeFailure). */
import path from 'node:path';
import { CHAT_SESSION_ID } from './machine.js';

/* The arguments a task's session is started with, `turns` its bound: never a permission mode, a tool, a server, settings
 * or anything that would keep it unsaved. */
export const taskArgs = (turns) => Object.freeze(['-p', '--output-format', 'json', '--max-turns', String(turns)]);

/* Whether `args` are a task's and nothing else: exactly taskArgs(turns), so no flag ever widens what the session may do. */
export const taskWalled = (args, turns) => Array.isArray(args) && JSON.stringify(args) === JSON.stringify(taskArgs(turns));

/* The login shells whose non-interactive login startup is known: zsh's (.zshenv, .zprofile, .zlogin) and bash's (the
 * first of .bash_profile, .bash_login and .profile), as the installer edits them. */
export const LOGIN_SHELLS = Object.freeze(['zsh', 'bash']);
/* What her login shell is told to run: itself made `claude`, its name and arguments those given after it. */
export const AS_HER = 'exec "$0" "$@"';

/* Her login shell as the system records it (`shell`, a whole path), where it is one of LOGIN_SHELLS, else null. */
export const loginShell = (shell) => (typeof shell === 'string' && path.isAbsolute(shell) && LOGIN_SHELLS.includes(path.basename(shell)) ? shell : null);

/* How a task's session is started: through her login shell `shell` where it is one known (loginShell), else `claude`
 * directly; `args` the session's own (taskArgs). → { file, args, through: 'shell' | 'direct' }. */
export function startOf({ shell, claude, args }) {
  const her = loginShell(shell);
  return her ? { file: her, args: Object.freeze(['-l', '-c', AS_HER, claude, ...args]), through: 'shell' } : { file: claude, args: Object.freeze([...args]), through: 'direct' };
}

/* The subtypes of a run that ended by itself with no answer: out of its turns, or of its budget. */
const RAN_OUT = new Set(['error_max_turns', 'error_max_budget_usd']);

/* What a task's run printed (`out`), its result the last line that is a JSON object, since her shell's startup files may
 * print before it: → { session, answer } for an answer; { session, none: true } for a run that ended with none; { session,
 * failed: words } where Claude Code said it could not, its own words for the caller to say in the program's; `session`
 * the id it saved the session under, or null. */
export function resultOf(out) {
  let j = null;
  for (const line of String(out).trim().split('\n').reverse()) {
    try { const v = JSON.parse(line); if (v && typeof v === 'object' && !Array.isArray(v)) { j = v; break; } } catch {}
  }
  const session = typeof j?.session_id === 'string' && CHAT_SESSION_ID.test(j.session_id) ? j.session_id : null;
  if (j && j.is_error === false && j.subtype === 'success' && typeof j.result === 'string') return j.result.trim() ? { session, answer: j.result } : { session, none: true };
  if (RAN_OUT.has(j?.subtype)) return { session, none: true };
  return { session, failed: typeof j?.result === 'string' ? j.result : '' };
}
