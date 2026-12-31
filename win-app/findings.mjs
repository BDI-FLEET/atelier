// usage: node win-app/findings.mjs <what go test -json printed> <the page to write>
// Writes a page of what each test asked and saw (shell_test.go asks, saw), and adds it to the job's summary.
import fs from 'node:fs';
import os from 'node:os';

const [printed, page] = process.argv.slice(2), tests = new Map();
for (const line of fs.existsSync(printed) ? fs.readFileSync(printed, 'utf8').split('\n') : []) {
  let e;
  try { e = JSON.parse(line); } catch { continue; }
  if (!e.Test) continue;
  if (!tests.has(e.Test)) tests.set(e.Test, { said: '', result: 'did not end' });
  const test = tests.get(e.Test);
  if (e.Action === 'output') test.said += e.Output;
  if (['pass', 'fail', 'skip'].includes(e.Action)) test.result = { pass: 'yes', fail: 'NO', skip: 'not asked' }[e.Action];
}
const cell = (text) => text.replace(/\s+/g, ' ').trim().replaceAll('|', '\\|');
const rows = [...tests].map(([name, { said, result }]) => {
  const lines = said.split('\n').filter((l) => !/^(=== |--- )/.test(l)).map((l) => l.replace(/^\s*\w+_test\.go:\d+: /, ''));
  const asked = lines.find((l) => l.startsWith('ASKED '))?.slice(6) ?? name;
  return `| ${cell(asked)} | ${result} | ${cell(lines.filter((l) => l && !l.startsWith('ASKED ')).map((l) => l.replace(/^SAW /, '')).join('; '))} |`;
});
const image = [process.env.ImageOS, process.env.ImageVersion].filter(Boolean).join(' ');
const text = ['# What the Windows shell did', '',
  `On ${os.version()} ${os.release()}, ${os.arch()}${image ? `, the runner image ${image}` : ''}, with node ${process.versions.node}, as an administrator of a Windows Server, not as a person on Windows 11.`, '',
  ...(rows.length ? ['| asked | answer | what was seen |', '| --- | --- | --- |', ...rows] : ['No test left a word: the log of their step says why.']), '',
  ...(process.env.ABOUT_BUILD ? [process.env.ABOUT_BUILD, ''] : [])].join('\n');
fs.writeFileSync(page, text);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
console.log(text);
