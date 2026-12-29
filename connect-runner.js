/* atelier connect · one command run on this Mac, as her (connect-run.js asks it).
 *
 * A command runs only where the contract's runGiven says it runs, at the level `unwalled`: through her own login shell
 * (login-shell.js asHer) with the environment the program holds, which that shell's startup adds to, the line as the last
 * word of the shell of RUN_SHELL, the folder `first`, where one is handed in, put before every other on its PATH once that
 * startup, which orders the PATH anew, ended; in the working folder given or, with none, the empty folder of a throwaway
 * folder made for it alone by its exact name and removed by that name once it ended; its standard input closed, in a process group of
 * its own, ended by that group at its time and at a stop; once its shell ended, whatever it started that still holds its
 * streams has its grace, then the streams are closed and its result said, so no run stays busy; one that did not end when
 * it was killed is let go after a wait where the settings name one (`killWaitMs`), its answer saying that it may still
 * run. Without her environment nothing starts. What it printed, its two streams in the order they came, is read up to a
 * bound and past it as far as a secret reaches, its secrets hidden whole, then cut, so no cut leaves a piece of a secret
 * (machine.js hideSecretsBefore).
 *
 * The program that starts it (`spawn`) and the end of its group (`killGroup`) are handed in, so a test proves what would
 * run without running it.
 */
import { spawn as nodeSpawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RUN_SHELL, hideSecretsBefore } from './machine.js';
import { asHer, recordedShell } from './login-shell.js';
import { RUN_COMMAND_MS, RUN_OUTPUT_CHARS, RUN_OUTPUT_BYTES, RUN_OUTPUT_SECRET_BYTES, RUN_STOP_GRACE_MS } from './limits.js';

/* The settings a run holds to, each named in limits.js; a run's own bounds the lower of these and her computer's. */
export const RUNNER_SETTINGS = Object.freeze({
  runMs: RUN_COMMAND_MS, outputChars: RUN_OUTPUT_CHARS, outputBytes: RUN_OUTPUT_BYTES, secretBytes: RUN_OUTPUT_SECRET_BYTES, stopGraceMs: RUN_STOP_GRACE_MS,
});

/* What the answer of a command that did not end when it was killed says first, before what it printed. */
export const RUNNER_SAYS = Object.freeze({ mayStillRun: 'it did not end when it was told to: it may still run on that computer' });

/* The result of a command stopped before it started. */
export const NEVER_STARTED = Object.freeze({ exit: null, ended: 'stopped', output: '', hidden: 0, cut: false, ms: 0 });

/* What the shell of RUN_SHELL is told to run before a command: the folder given it first on PATH, itself then the command. */
export const FIRST_ON_PATH = 'export PATH="$0${PATH:+:$PATH}"; exec "$@"';

/* The start of a throwaway folder's name, the rest made at random. */
const THROWAWAY = 'atelier-command-';

/* A throwaway folder for one command, made under the system's temporary folder by a name of its own, and `here`, the
 * empty folder a command with no working folder runs in. `remove()` removes it by that exact name. */
export function throwaway(base = os.tmpdir()) {
  const at = fs.realpathSync(fs.mkdtempSync(path.join(base, THROWAWAY)));
  const here = path.join(at, 'here');
  fs.mkdirSync(here, { mode: 0o700 });
  return { at, here, remove: () => fs.rmSync(at, { recursive: true, force: true }) };
}

/* The end of a process group by its leader's pid, as the system's own kill does it: a group already gone is no error. */
export const killGroup = (pid, signal) => { try { process.kill(-pid, signal); } catch {} };

/* How one command starts: through her login shell with `o.env`, the folder `o.first` first on its PATH where there is one.
 * → { file, args, env }; throws where no environment is handed, so nothing starts. */
export function commandStart(o) {
  if (!o.env || typeof o.env !== 'object') throw new Error('a command run as her is handed her environment');
  const line = [...RUN_SHELL.darwin, o.command], shell = o.first ? [...RUN_SHELL.darwin, FIRST_ON_PATH, o.first, ...line] : line;
  const her = asHer({ shell: (o.shell ?? recordedShell)(), file: shell[0], args: shell.slice(1) });
  return { file: her.file, args: [...her.args], env: { ...o.env } };
}

/**
 * One command: `o` = { command, cwd (a whole path on the disk, or null for the throwaway folder's own empty one), env and
 * shell() (her environment and her recorded shell), first (the folder first on its PATH, or null), spawn, killGroup,
 * settings, now }. → { stop(), done }, `done` → { exit, ended, output, hidden, cut, ms } once it ended and its throwaway
 * folder is removed, or { failed } when it could not start, nothing having run.
 */
export function runCommand(o) {
  const S = { ...RUNNER_SETTINGS, ...o.settings }, now = o.now ?? Date.now, spawn = o.spawn ?? nodeSpawn, endGroup = o.killGroup ?? killGroup;
  let stopped = false, stopNow = () => { stopped = true; };
  const done = (async () => {
    const t = throwaway();
    try {
      const cwd = o.cwd ?? t.here;
      let start;
      try { start = commandStart(o); } catch (e) { return { failed: e.message }; }
      if (stopped) return { ...NEVER_STARTED };
      return await new Promise((resolve) => {
        const started = now(), chunks = [];
        let bytes = 0, over = false, timedOut = false, code = null, grace = null, killed = null, drained = null, exited = false, settled = false, child;
        try { child = spawn(start.file, start.args, { cwd, env: start.env, stdio: ['ignore', 'pipe', 'pipe'], detached: true, shell: false }); } catch (e) { resolve({ failed: e.message }); return; }
        const kill = () => { endGroup(child.pid, 'SIGKILL'); if (S.killWaitMs !== undefined && !exited) killed = setTimeout(letGo, S.killWaitMs); };
        const end = () => { endGroup(child.pid, 'SIGTERM'); grace ??= setTimeout(kill, S.stopGraceMs); };
        const timer = setTimeout(() => { timedOut = true; end(); }, S.runMs);
        stopNow = () => { stopped = true; end(); };
        const most = S.outputBytes + S.secretBytes;
        const take = (d) => {
          if (bytes >= most) return;
          const kept = d.subarray(0, most - bytes);
          chunks.push(kept);
          bytes += kept.length;
          over ||= bytes > S.outputBytes;
        };
        const clear = () => { for (const each of [timer, grace, killed, drained]) clearTimeout(each); };
        const settle = (signal, first = '') => {
          if (settled) return;
          settled = true;
          clear();
          const ended = stopped ? 'stopped' : timedOut ? 'timeout' : 'exit', all = Buffer.concat(chunks);
          const bound = over ? all.subarray(0, S.outputBytes).toString('utf8').length : Infinity;
          const { text: printed, hidden } = hideSecretsBefore(all.toString('utf8'), bound), text = first + printed;
          resolve({ exit: ended === 'exit' && signal === null && Number.isInteger(code) ? code : null, ended,
            output: text.length > S.outputChars ? text.slice(0, S.outputChars) : text, hidden, cut: over || text.length > S.outputChars, ms: now() - started });
        };
        const closeStreams = () => { child.stdout?.destroy(); child.stderr?.destroy(); };
        const letGo = () => { closeStreams(); child.unref?.(); settle(null, `${RUNNER_SAYS.mayStillRun}\n`); };
        child.stdout?.on('data', take);
        child.stderr?.on('data', take);
        child.on('exit', (c, signal) => {
          code = c;
          exited = true;
          clearTimeout(killed);
          endGroup(child.pid, 'SIGKILL');
          if (!settled) drained = setTimeout(() => { closeStreams(); settle(signal); }, S.stopGraceMs);
        });
        child.on('error', (e) => { if (settled) return; settled = true; clear(); resolve({ failed: e.message }); });
        child.on('close', (c, signal) => { code ??= c; settle(signal); });
      });
    } finally { try { t.remove(); } catch {} }
  })();
  return { stop: () => stopNow(), done };
}
