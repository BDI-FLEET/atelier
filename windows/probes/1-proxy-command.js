/* Probe 1: how the system's ssh.exe splits a ProxyCommand. Each case is one ssh that connects nowhere, its ProxyCommand
 * the recorder (1-recorder.mjs), which writes the words that reached it. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { code, oneLine, probe, run, systemFile, table } from '../findings.js';

const RECORDER = '1-recorder.mjs', HOST = 'probe';
const double = (w) => `"${w}"`, single = (w) => `'${w}'`, bare = (w) => w;
/* One word written in each style, the program and the recorder bare: [the style, the word as written, as meant]. */
const WORDS = [
  ['a word, bare', 'word', 'word'],
  ['a word, double-quoted', '"word"', 'word'],
  ['a word, single-quoted', "'word'", 'word'],
  ['two words, double-quoted', '"two words"', 'two words'],
  ['two words, single-quoted', "'two words'", 'two words'],
  ['a backslash path, bare', 'C:\\one\\two', 'C:\\one\\two'],
  ['a backslash path with a space, double-quoted', '"C:\\a folder\\two"', 'C:\\a folder\\two'],
  ['a backslash path with a space, single-quoted', "'C:\\a folder\\two'", 'C:\\a folder\\two'],
  ['a path ending in a backslash, double-quoted', '"C:\\a folder\\"', 'C:\\a folder\\'],
  ['the same, its last backslash doubled', '"C:\\a folder\\\\"', 'C:\\a folder\\'],
  ['a double quote inside, escaped', '"say \\"hi\\""', 'say "hi"'],
  ['a percent sign, doubled', '"100%%"', '100%'],
];
/* The whole command in each style: [the style, whether its two paths hold a space, how the program is written, how the rest is]. */
const WHOLE = 'every word double-quoted, paths with a space';
const COMMANDS = [
  [WHOLE, true, double, double],
  ['every word double-quoted, paths without a space', false, double, double],
  ['the program bare, the rest double-quoted, paths with a space', true, bare, double],
  ['every word single-quoted, paths with a space', true, single, single],
  ['every word single-quoted, paths without a space', false, single, single],
];
const SENT = ['first', 'two words', 'C:\\a folder\\two', 'last'];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const percent = (w) => w.replaceAll('%', '%%');

await probe(1, async () => {
  const { LINE_ALIAS, sshConfig, sshEnv } = await import('../../connect-ssh.js');
  const ssh = systemFile('OpenSSH', 'ssh.exe'), onPath = (await run('where.exe', ['ssh'])).stdout.split(/\r?\n/).filter(Boolean);
  if (!fs.existsSync(ssh)) return { answer: 'no', said: `there is no ssh.exe in the system's OpenSSH folder; on PATH: ${onPath.join(', ') || 'none'}`, raw: { onPath } };
  const version = oneLine((await run(ssh, ['-V'])).stderr);

  const base = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'probe-1-')), spaced = path.join(base, 'a folder');
  fs.mkdirSync(spaced);
  const spacedNode = path.join(spaced, 'node.exe');
  fs.copyFileSync(process.execPath, spacedNode);

  /* What ssh is started with: what the program hands it (connect-ssh.js sshEnv), or the whole environment where that starts nothing. */
  const handed = sshEnv(process.env, 'win32');
  let env = handed, count = 0;
  const placed = (within) => {
    const dir = fs.mkdtempSync(path.join(within, 'case-')), recorder = path.join(dir, 'recorder.mjs');
    fs.copyFileSync(path.join(import.meta.dirname, RECORDER), recorder);
    return { dir, recorder };
  };
  async function started({ dir }, config, host = HOST) {
    const file = path.join(base, `config-${count += 1}`), at = path.join(dir, 'seen.json');
    fs.writeFileSync(file, config);
    const ran = await run(ssh, ['-F', file, '-T', host, 'nothing'], { env });
    const seen = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : null;
    return { words: seen?.words ?? null, commandLine: seen?.commandLine ?? null, ssh: oneLine(ran.stderr) || ran.why };
  }
  const hostConfig = (line) => `Host ${HOST}\n  HostName ${HOST}\n  BatchMode yes\n  ProxyCommand ${line}\n`;

  async function word([style, written, meant]) {
    const place = placed(base);
    const line = [percent(process.execPath), percent(place.recorder), 'first', written, 'last'].join(' ');
    const got = await started(place, hostConfig(line));
    return { style, line, written, whole: same(got.words, ['first', meant, 'last']), ...got };
  }
  async function command([style, withSpace, program, rest]) {
    const place = placed(withSpace ? spaced : base);
    const line = [program(percent(withSpace ? spacedNode : process.execPath)), ...[place.recorder, ...SENT].map((w) => rest(percent(w)))].join(' ');
    const got = await started(place, hostConfig(line));
    return { style, line, written: line, whole: same(got.words, SENT), ...got };
  }
  async function asTheProgramDoes() {
    const place = placed(spaced), meant = [...SENT, 'C:\\a folder\\', '100%'];
    const config = sshConfig({ identity: path.join(base, 'no-key'), knownHosts: path.join(base, 'no-hosts'), proxy: [spacedNode, place.recorder, ...meant] });
    const got = await started(place, config, LINE_ALIAS);
    return { style: 'the config the program writes', line: config, written: config.split('\n').find((l) => l.includes('ProxyCommand')).trim(), whole: same(got.words, meant), ...got };
  }
  /* Whether ssh starts a ProxyCommand at all with `only` as its environment: → { with, started, ssh }. */
  async function startedWith(only) {
    env = only;
    const { words, ssh: told } = await word(WORDS[0]);
    return { with: Object.keys(only), started: words !== null, ssh: told };
  }

  const environments = [await startedWith(handed), await startedWith({ SystemRoot: process.env.SystemRoot })];
  for (const name of Object.keys(handed)) environments.push({ without: name, ...(await startedWith(Object.fromEntries(Object.entries(handed).filter(([n]) => n !== name)))) });
  env = environments[0].started ? handed : process.env;
  const missed = environments.filter((e) => e.without && !e.started).map((e) => e.without);
  const environment = environments[0].started ? `what the program hands it, of which it does not start without ${missed.join(', ') || 'any one, each left out by itself'}`
    : `the whole environment: with what the program hands it (${environments[0].with.join(', ')}) it started nothing`;
  const first = await word(WORDS[0]);
  const words = [first], commands = [];
  for (const w of WORDS.slice(1)) words.push(await word(w));
  for (const c of COMMANDS) commands.push(await command(c));
  const today = await asTheProgramDoes(), all = [...words, ...commands, today];

  const raw = { ssh, version, onPath, environment, environments, words, commands, today };
  const shown = table(['written as', 'in the ProxyCommand', 'the words that arrived', 'whole'],
    all.map((c) => [c.style, code(c.written), c.words ? code(JSON.stringify(c.words)) : `the recorder never started: ${code(c.ssh ?? '')}`, c.whole ? 'yes' : 'no']));
  const about = `${version} at ${ssh}, first on PATH ${onPath[0] ?? 'nothing'}, its environment ${environment}`;
  if (!all.some((c) => c.words)) return { answer: 'unknown', said: `no ProxyCommand started at all: ${first.ssh}; ${about}`, raw, table: shown };
  const whole = commands.find((c) => c.style === WHOLE), quoted = words.find((c) => c.written === "'two words'");
  return {
    answer: whole.whole ? 'yes' : 'no',
    said: `${about}; double-quoted words ${whole.whole ? 'arrive whole' : whole.words ? `arrive as ${JSON.stringify(whole.words)}` : 'never reach the relay'}, `
      + `'two words' in single quotes arrives as ${JSON.stringify(quoted.words?.slice(1, -1) ?? null)}, the config the program writes ${today.whole ? 'works' : 'does not work'}`,
    raw, table: shown,
  };
});
process.exit(0);
