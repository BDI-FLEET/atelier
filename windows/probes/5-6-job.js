/* Probes 5 and 6: whether a grandchild started in a job ends as the job is closed, and as the process holding it is killed
 * hard (job/main.go). The same three processes with no job come first: where killing the holder ends that grandchild too,
 * something other than the job ends it, and neither probe has an answer. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { oneLine, probe, run, unknown } from '../findings.js';

const ROLES = ['holder', 'parent', 'grandchild'], START_MS = 20_000, END_MS = 10_000, BUILD_MS = 4 * 60_000;

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function gone(pid) {
  for (const until = Date.now() + END_MS; Date.now() < until; await wait(100)) if (!alive(pid)) return true;
  return false;
}

/* The runner's Go: the one on PATH, else the newest it names as GOROOT_<major>_<minor>_<processor>. */
async function goTool() {
  if (!(await run('go', ['version'])).why) return 'go';
  const minor = (name) => Number(name.split('_')[2]);
  const [newest] = Object.keys(process.env).filter((name) => /^GOROOT_1_\d+_X64$/i.test(name)).sort((a, b) => minor(b) - minor(a));
  return newest ? path.join(process.env[newest], 'bin', 'go.exe') : null;
}
async function built() {
  const go = await goTool();
  if (!go) throw new Error('this runner has no Go to build the probe\'s program with');
  const exe = path.join(fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'probe-5-6-')), 'job.exe');
  const made = await run(go, ['build', '-buildvcs=false', '-o', exe, '.'], { cwd: path.join(import.meta.dirname, 'job'), within: BUILD_MS, env: { ...process.env, GOTOOLCHAIN: 'local' } });
  if (made.why) throw new Error(`the probe's program was not built: ${made.why}`);
  return exe;
}

/* The three processes, standing: → { child, pids }. */
async function standing(exe, where) {
  const child = spawn(exe, ['holder', where], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }), pids = {};
  let said = '';
  child.stdin.on('error', () => {});
  child.stderr.on('data', (d) => { said += d; });
  const lines = readline.createInterface({ input: child.stdout });
  await new Promise((ok, no) => {
    const late = setTimeout(() => no(new Error(`the three processes did not all start: ${oneLine(said) || JSON.stringify(pids)}`)), START_MS);
    child.on('error', no);
    lines.on('line', (line) => {
      const [role, pid] = line.trim().split(' ');
      pids[role] = Number(pid);
      if (ROLES.every((r) => pids[r])) { clearTimeout(late); ok(); }
    });
  });
  return { child, pids };
}

/* The three processes, `end` done to the holder: → which of them were gone after it. What is left is ended by its pid. */
async function ended(exe, where, end) {
  const { child, pids } = await standing(exe, where), before = ROLES.every((r) => alive(pids[r]));
  end(child);
  const after = { before };
  after.grandchild = await gone(pids.grandchild);
  for (const role of ['parent', 'holder']) after[role] = !alive(pids[role]);
  for (const role of ROLES) if (alive(pids[role])) try { process.kill(pids[role]); } catch {}
  return after;
}
const killedHard = (child) => child.kill('SIGKILL');
const closed = (child) => child.stdin.write('x');

let ready;
const prepared = () => (ready ??= (async () => { const exe = await built(); return { exe, withoutJob: await ended(exe, 'out', killedHard) }; })());

async function asked(end, how) {
  const { exe, withoutJob } = await prepared();
  if (!withoutJob.before || withoutJob.grandchild || !withoutJob.holder) return unknown('with no job at all, the grandchild did not outlive the holder killed hard, so nothing here tells what a job does', { withoutJob });
  const withJob = await ended(exe, 'in', end), raw = { withoutJob, withJob };
  if (!withJob.before) return unknown('the three processes were not all standing before the job was ended', raw);
  return {
    answer: withJob.grandchild ? 'yes' : 'no',
    said: `${how}, the grandchild is ${withJob.grandchild ? 'gone' : 'still running'} and its parent ${withJob.parent ? 'gone' : 'still running'}; with no job, the grandchild outlived its holder`,
    raw,
  };
}

await probe(5, () => asked(closed, 'the job closed by its holder'));
await probe(6, () => asked(killedHard, 'the holder of the job killed hard'));
process.exit(0);
