/* What the Windows test job found: one folder, named by FINDINGS, in which each probe leaves its line
 * (probe-<n>.txt), what it saw in full (probe-<n>.json) and, where it has one, a table (probe-<n>.md). */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const QUESTIONS = Object.freeze({
  1: 'Does the system\'s ssh.exe start a double-quoted ProxyCommand with each of its words whole?',
  2: 'Does the system\'s ssh.exe go to an agent on a named pipe we choose?',
  3: 'Can another local account read what a pipe made by node says to whoever connects?',
  4: 'Does a command started by a helper see a variable added to the account after logon?',
  5: 'Does closing a job end a grandchild started in it?',
  6: 'Does the grandchild end when the process holding the job is killed hard?',
  7: 'Does the tray show for a standard user, and what does SmartScreen say?',
  8: 'Can another local account learn anything from the pipes of a run of this program, or have the run do anything?',
});
const ANSWERS = ['yes', 'no', 'unknown'];
const PROBE_MS = 8 * 60_000, SENTENCE_CHARS = 600, RUN_BYTES = 16 * 1024 * 1024;

export const folder = () => {
  const dir = process.env.FINDINGS;
  if (!dir) throw new Error('FINDINGS names no folder to write to');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};
export const oneLine = (said) => String(said ?? '').replace(/\s+/g, ' ').trim().slice(0, SENTENCE_CHARS);
export const unknown = (said, raw) => ({ answer: 'unknown', said, raw });

/** Asks probe `n` by `ask`, which resolves to { answer, said, raw?, table? }: prints its one line and keeps the rest. It never throws. */
export async function probe(n, ask) {
  let found, timer;
  try {
    const late = new Promise((done) => { timer = setTimeout(() => done(unknown(`no answer within ${PROBE_MS / 60_000} minutes`)), PROBE_MS); });
    found = process.platform === 'win32' ? await Promise.race([ask(), late]) : unknown(`this probe asks Windows, and this is ${process.platform}`);
    if (!ANSWERS.includes(found.answer)) found = unknown(`the probe answered ${found.answer}`);
  } catch (e) {
    found = unknown(`the probe failed: ${e.message}`, { failed: e.stack });
  }
  clearTimeout(timer);
  const line = `PROBE ${n} ${found.answer} ${oneLine(found.said)}`, at = (kind) => path.join(folder(), `probe-${n}.${kind}`);
  fs.writeFileSync(at('txt'), `${line}\n`);
  if (found.raw !== undefined) fs.writeFileSync(at('json'), `${JSON.stringify(found.raw, null, 2)}\n`);
  if (found.table) fs.writeFileSync(at('md'), `${found.table}\n`);
  console.log(line);
}

/** Runs `file` with `args` to its end, or for `within` ms: → { code, stdout, stderr, why }, never a throw. */
export const run = (file, args, { within = 60_000, ...options } = {}) => new Promise((done) => {
  execFile(file, args, { timeout: within, maxBuffer: RUN_BYTES, windowsHide: true, encoding: 'utf8', ...options }, (e, stdout, stderr) => {
    done({ code: e ? e.code ?? null : 0, stdout, stderr, why: e ? (e.killed ? `it did not end within ${within / 1000} s` : oneLine(stderr) || e.message) : null });
  });
});

export const systemFile = (...parts) => path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', ...parts);

/* Windows PowerShell, the one every Windows has. A PSModulePath set by PowerShell 7 names modules it cannot load. */
export function powershell(args, options = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'psmodulepath'));
  return run(systemFile('WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', ...args], { env, ...options });
}
/** Runs a script of this folder that prints one JSON value: → that value; throws what it said where it printed none. */
export async function askScript(script, args, options) {
  const ran = await powershell(['-File', script, ...args], options);
  try { return JSON.parse(ran.stdout); } catch { throw new Error(`${path.basename(script)} printed no answer: ${ran.why ?? oneLine(ran.stdout)}`); }
}

export const code = (text) => `\`${String(text).replaceAll('|', '\\|').replaceAll('`', "'")}\``;
export const table = (heads, rows) => [heads, heads.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
