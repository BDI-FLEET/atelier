/* Gathers what the tests and the probes left in the folder of the findings into findings.md there, and into the job's summary. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { QUESTIONS, folder, table } from './findings.js';

const NOT_ON_A_RUNNER = Object.freeze({ 7: 'cannot be answered on a hosted runner, which has no person\'s desktop and no downloaded, signed installer: it needs a real Windows computer' });
const LINE = /^PROBE \d+ (yes|no|unknown) (.*)$/;
const kept = (name) => { try { return fs.readFileSync(path.join(folder(), name), 'utf8').trim(); } catch { return null; } };

const probes = Object.entries(QUESTIONS).map(([n, question]) => {
  if (NOT_ON_A_RUNNER[n]) return { n, question, answer: 'unknown', said: NOT_ON_A_RUNNER[n] };
  const [, answer, said] = LINE.exec(kept(`probe-${n}.txt`) ?? '') ?? [null, 'unknown', 'the probe left no line: the log of its step says why'];
  return { n, question, answer, said, more: kept(`probe-${n}.md`) };
});
const image = [process.env.ImageOS, process.env.ImageVersion].filter(Boolean).join(' ');
const text = [
  '# What Windows answered', '',
  `On ${os.version()} ${os.release()}, ${os.arch()}${image ? `, the runner image ${image}` : ''}, with node ${process.versions.node}. Everything here ran as an administrator of a Windows Server, not as a person on Windows 11.`, '',
  table(['probe', 'question', 'answer', 'what was seen'], probes.map((p) => [p.n, p.question, p.answer, p.said.replaceAll('|', '\\|')])), '',
  ...probes.filter((p) => p.more).flatMap((p) => [`## Probe ${p.n} in full`, '', p.more, '']),
  '## The Node tests on Windows, as they are', '',
  kept('tests.md') ?? 'The tests left no summary: the log of their step says why.', '',
].join('\n');

fs.writeFileSync(path.join(folder(), 'findings.md'), text);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
for (const p of probes) console.log(`PROBE ${p.n} ${p.answer} ${p.said}`);
