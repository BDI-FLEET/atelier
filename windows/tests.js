/* The repository's own Node tests on this system, as they are: how many pass, and which do not. It fails nothing: what it
 * finds is tests.md, with tests.txt the runner's own words and tests.jsonl one line a test, in the folder of the findings.
 *   node windows/tests.js [a test file …]   (none named: every test/*.test.js) */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { code, folder, run, systemFile, table } from './findings.js';

const RUN_MS = 20 * 60_000, TEST_MS = 3 * 60_000;
const ROOT = path.join(import.meta.dirname, '..'), at = (name) => path.join(folder(), name);
const asked = process.argv.slice(2), files = asked.length ? asked : ['test/*.test.js'];

const words = fs.openSync(at('tests.txt'), 'w');
const child = spawn(process.execPath, ['--test', `--test-timeout=${TEST_MS}`,
  `--test-reporter=${pathToFileURL(path.join(import.meta.dirname, 'test-lines.js')).href}`, `--test-reporter-destination=${at('tests.jsonl')}`,
  '--test-reporter=spec', '--test-reporter-destination=stdout', ...files], { cwd: ROOT, stdio: ['ignore', words, words], windowsHide: true });
let late = false;
const timer = setTimeout(() => {
  late = true;
  if (process.platform === 'win32') run(systemFile('taskkill.exe'), ['/pid', String(child.pid), '/t', '/f']); else child.kill('SIGKILL');
}, RUN_MS);
await new Promise((done) => { child.on('exit', done); child.on('error', done); });
clearTimeout(timer);

const lines = fs.existsSync(at('tests.jsonl')) ? fs.readFileSync(at('tests.jsonl'), 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
const counts = lines.findLast((l) => l.counts)?.counts, tests = lines.filter((l) => !l.counts && l.kind !== 'suite');
/* A test that failed only because one inside it did is told by that one. */
const failed = tests.filter((t) => !t.ok && t.failure !== 'subtestsFailed');
const named = (file) => (file ? path.relative(ROOT, file).replaceAll('\\', '/') : 'no file named');
const byFile = Map.groupBy(failed, (t) => named(t.file));

const said = counts ? `${counts.tests} tests: ${counts.passed} passed, ${counts.failed} failed, ${counts.cancelled} cancelled, ${counts.skipped} skipped.`
  : `The run did not come to its end${late ? ` within ${RUN_MS / 60_000} minutes` : ''}: ${tests.filter((t) => t.ok).length} tests had passed and ${failed.length} failed until then. tests.txt holds what it said.`;
const shown = failed.length ? ['', `Files with a failure: ${byFile.size}.`, '', table(['file', 'test', 'why'], [...byFile].flatMap(([file, those]) => those.map((t) => [file, code(t.name), code(t.why ?? '')])))] : [];
fs.writeFileSync(at('tests.md'), `${[said, ...shown].join('\n')}\n`);
console.log(said);
process.exit(0);
