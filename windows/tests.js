/* The repository's own Node tests on this system, as they are: how many pass, and which do not. Each file runs in a node of
 * its own, so one that never ends costs its own time alone: it is stopped, with all it started, and the next goes on. The
 * files that ask something of Windows alone (windows-*.test.js) run first and one at a time. It fails nothing: what it finds
 * is tests.md, with tests.txt the runner's own words and tests.jsonl one line a test, in the folder of the findings.
 *   node windows/tests.js [a test file …]   (none named: every test/*.test.js) */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { code, folder, run, systemFile, table } from './findings.js';

const RUN_MS = 60 * 60_000, FILE_MS = 5 * 60_000, TEST_MS = 2 * 60_000, SLOWEST = 10;
const ROOT = path.join(import.meta.dirname, '..'), at = (name) => path.join(folder(), name);
const asked = process.argv.slice(2), named = (file) => path.relative(ROOT, path.resolve(ROOT, file)).replaceAll('\\', '/');
const files = asked.length ? asked.map(named) : fs.readdirSync(path.join(ROOT, 'test')).filter((f) => f.endsWith('.test.js')).sort().map((f) => `test/${f}`);
const begun = Date.now(), scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'windows-tests-'));
for (const name of ['tests.txt', 'tests.jsonl']) fs.writeFileSync(at(name), '');

const stopped = (child) => (process.platform === 'win32' ? run(systemFile('taskkill.exe'), ['/pid', String(child.pid), '/t', '/f']) : child.kill('SIGKILL'));
const linesIn = (text) => text.split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

/* One file run to its end or for FILE_MS: → { file, tests, counts, seconds, late }. */
async function one(file) {
  const from = Date.now(), base = path.join(scratch, path.basename(file)), words = fs.openSync(`${base}.txt`, 'w');
  const child = spawn(process.execPath, ['--test', `--test-timeout=${TEST_MS}`,
    `--test-reporter=${pathToFileURL(path.join(import.meta.dirname, 'test-lines.js')).href}`, `--test-reporter-destination=${base}.jsonl`,
    '--test-reporter=spec', '--test-reporter-destination=stdout', file], { cwd: ROOT, stdio: ['ignore', words, words], windowsHide: true });
  let late = false;
  const timer = setTimeout(() => { late = true; void stopped(child); }, FILE_MS);
  await new Promise((done) => { child.on('exit', done); child.on('error', done); });
  clearTimeout(timer);
  fs.closeSync(words);
  const lines = fs.existsSync(`${base}.jsonl`) ? fs.readFileSync(`${base}.jsonl`, 'utf8') : '', seconds = Math.round((Date.now() - from) / 1000);
  fs.appendFileSync(at('tests.jsonl'), lines);
  fs.appendFileSync(at('tests.txt'), `\n== ${file}, ${seconds} s${late ? ', stopped' : ''}\n${fs.readFileSync(`${base}.txt`, 'utf8')}`);
  const all = linesIn(lines);
  return { file, tests: all.filter((l) => !l.counts && l.kind !== 'suite'), counts: all.findLast((l) => l.counts)?.counts, seconds, late };
}

const ofWindows = (file) => path.basename(file).startsWith('windows-');
const waiting = files.filter((f) => !ofWindows(f)), results = [], inTime = () => Date.now() - begun < RUN_MS;
for (const file of files.filter(ofWindows)) results.push(await one(file));
await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 1) }, async () => { while (waiting.length && inTime()) results.push(await one(waiting.shift())); }));
try { fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 5 }); } catch {}

/* A test that failed only because one inside it did is told by that one. */
const failedIn = (r) => r.tests.filter((t) => !t.ok && t.failure !== 'subtestsFailed'), all = results.flatMap((r) => r.tests), failed = results.flatMap(failedIn);
const late = results.filter((r) => r.late), silent = results.filter((r) => !r.late && !r.counts), withFailure = results.filter((r) => failedIn(r).length).sort((a, b) => (a.file < b.file ? -1 : 1));
const reasons = Object.entries(Object.groupBy(all.filter((t) => t.skipped), (t) => t.reason ?? 'no reason said')).sort(([, a], [, b]) => b.length - a.length);
const list = (rows) => rows.map((r) => r.file).join(', ');
const said = `${results.length} of ${files.length} files run: ${all.filter((t) => t.ok && !t.skipped).length} tests passed, ${failed.length} failed, ${all.filter((t) => t.skipped).length} skipped.`;
const shown = [
  ...(late.length ? ['', `Never ended and were stopped after ${FILE_MS / 60_000} minutes, what they said until then counted above: ${list(late)}.`] : []),
  ...(silent.length ? ['', `Ended with no count of their tests: ${list(silent)}.`] : []),
  ...(waiting.length ? ['', `Not begun within ${RUN_MS / 60_000} minutes: ${waiting.join(', ')}.`] : []),
  ...(failed.length ? ['', `Files with a failure: ${withFailure.length}.`, '', table(['file', 'test', 'why'], withFailure.flatMap((r) => failedIn(r).map((t) => [r.file, code(t.name), code(t.why ?? '')])))] : []),
  ...(reasons.length ? ['', 'Skipped here, and why:', '', table(['tests', 'why'], reasons.map(([why, tests]) => [String(tests.length), why]))] : []),
  '', `The slowest: ${results.toSorted((a, b) => b.seconds - a.seconds).slice(0, SLOWEST).map((r) => `${r.file} ${r.seconds} s`).join(', ')}.`,
];
fs.writeFileSync(at('tests.md'), `${[said, ...shown].join('\n')}\n`);
console.log(said);
process.exit(0);
