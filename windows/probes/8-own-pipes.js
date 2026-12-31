/* Probe 8: what a second local account gets of the pipes a run of this program stands at: its door, its door for streams,
 * the relay's and the agent of the key. Each is made here by the program's own code, its state in a folder of this account's
 * own profile, and asked as probe 3 asks its pipe, and more: written to where that is let, made a second time by its name,
 * and the file the run's secret lies in read. No secret of it is in the findings. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { askScript, code, probe, table, unknown } from '../findings.js';

const SCRIPT_MS = 7 * 60_000, HIDDEN = '<a secret>', NOWHERE = 'http://127.0.0.1:9';
const nameOf = (at) => at.split('\\').at(-1);

await probe(8, async () => {
  const home = fs.mkdtempSync(path.join(os.homedir(), '.atelier-probe-'));
  process.env.XDG_CONFIG_HOME = home;
  const { answers, askRun, changeEntry, openDoor, statePath } = await import('../../connect-state.js');
  const { workspaceAt } = await import('../../connect-workspace.js');
  const { keyAgent, keyOfSeed } = await import('../../connect-agent.js');
  const { relayHere } = await import('../../connect-pipe.js');

  const door = await openDoor(), key = keyOfSeed(crypto.randomBytes(32), 'atelier'), did = { asked: 0, signed: 0, dialled: 0 };
  const work = workspaceAt({ token: door.token, folder: door.folder, asked: async () => { did.asked += 1; return { heard: true }; } });
  const agent = keyAgent({ own: () => { did.signed += 1; return key; }, folder: door.folder, link: null });
  const relay = await relayHere({ folder: door.folder, secrets: path.join(home, 'line'), host: NOWHERE, door: '/', joining: 'none', session: 'none', error: () => { did.dialled += 1; } });
  await work.start();
  await agent.hold();
  changeEntry(NOWHERE, (e) => { e.running = { token: door.token, door: door.door, work: work.path }; });
  const [, relayAt, relayKept] = relay.words, secrets = [door.token, fs.readFileSync(relayKept, 'utf8')];
  const pipes = { 'the run\'s door': door.door, 'its door for streams': work.path, 'the relay': relayAt, 'the key\'s agent': agent.at };
  const alive = async () => (await answers({ token: door.token, door: door.door })) && (await askRun(NOWHERE, { ask: 'given' }))?.heard === true;

  const before = await alive(), asked = did.asked;
  const found = await askScript(path.join(import.meta.dirname, '3-other-account.ps1'), ['-Pipes', Object.values(pipes).map(nameOf).join(','), '-Kept', statePath()], { within: SCRIPT_MS });
  const doneFor = { ...did, asked: did.asked - asked }, after = await alive();
  relay.end();
  work.end();
  await agent.end();
  door.close();
  try { fs.rmSync(home, { recursive: true, force: true }); } catch {}

  const { own, other, notes } = found, raw = { before, after, doneFor, ...JSON.parse(secrets.reduce((text, s) => text.replaceAll(s, HIDDEN), JSON.stringify(found))) };
  const told = (r) => (!r ? 'not asked' : r.denied ? 'denied' : r.failed ? `failed: ${r.failed}` : r.made ? 'made' : r.received === '' ? `opened, heard nothing${r.hungUp ? ' and was hung up on' : ''}` : `heard ${r.received.length} characters`);
  const rows = Object.entries(pipes).map(([what, at]) => ({ what, ...other?.pipes?.[nameOf(at)] }));
  const shown = table(['the pipe', 'opened to read', 'opened to read and write', 'made again by its name'], rows.map((r) => [r.what, ...[r.In, r.InOut, r.Make].map((x) => code(told(x)))]));
  const why = notes.join('; ') || 'no reason said', about = `asked by ${found.how}; the file of the run's secret: ${other?.kept?.read ? 'read' : told(other?.kept)}`;
  if (!before || !after) return { ...unknown(`a program of this account itself did not reach the run ${before ? 'after' : 'before'} the second account asked: ${why}`, raw), table: shown };
  if (!own?.kept?.read || !other?.kept || other.sid === own.sid) return { ...unknown(`the pipes were never asked as a second account: ${why}`, raw), table: shown };
  const named = Object.values(pipes).filter((at) => secrets.some((s) => at.includes(s))).length, acted = Object.values(doneFor).some((n) => n > 0);
  const opened = rows.filter((r) => r.In?.received || r.InOut?.received !== undefined || r.Make?.made).map((r) => r.what);
  if (opened.length || named || acted || other.kept.read) return { answer: 'yes', said: `${opened.join(', ') || 'no pipe'} gave something, ${named} names hold a secret, done for it: ${JSON.stringify(doneFor)}; ${about}`, raw, table: shown };
  const unsure = rows.filter((r) => [r.In, r.InOut, r.Make].some((x) => !x || x.failed)).map((r) => r.what);
  if (unsure.length || !other.kept.denied) return { ...unknown(`something was neither denied nor silent: ${unsure.join(', ') || 'the file'}; ${about}`, raw), table: shown };
  return { answer: 'no', said: `a second, ordinary account could open each pipe to read at most, heard nothing, had nothing done, and could make none of them again; ${about}`, raw, table: shown };
});
process.exit(0);
