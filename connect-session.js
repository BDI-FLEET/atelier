/* atelier connect · the wrapper this Mac's own sshd forces on her computer's key (connect-sshd.js): one command of the
 * session road (machine-session.js; the core's contract/machine-session.ts), started by sshd as
 *
 *   <node> connect-session-start.js <its start's record>      the command her computer asked in SSH_ORIGINAL_COMMAND
 *
 * It runs nothing while she does not give her whole computer on a joining that stands: commands off (RUN_SAYS.off),
 * another level, the run that started this sshd no longer holding the line, its joining apart, or its door not answering
 * its token (RUN_SAYS.notGiven); where the Atelier app keeps what this computer gives (connect-kept.js), that run is asked,
 * since it alone can check it. Then the command as the run frame runs one at that level (connect-run.js): its word read
 * (runOfSessionWord), classed again (runClass, `whole`), a refused one refused; its working folder any folder of this
 * computer; where commands run at once on that joining (its bounds' `atOnce`), its place among them asked of that run and
 * held until it ended (connect-workspace.js runPlace), one past the bound refused as busy; run as her through her login
 * shell (connect-runner.js) within the run's bounds of that joining; its line in the machine's log as every command's;
 * that run ending its place ends its process group as a stop, and so does the session's input closing (her computer ended
 * its ssh), at any time where that joining's computer did not say how long a command goes on without its connection (its
 * bounds' `heldMs`), and where it did only before the command started: past that the run that holds the line ends it, by its
 * place alone, or by being gone. Its answer, the run frame's own (RunRan `by` `level`, or a refusal), is written as one JSON line by the
 * program sshd starts (connect-session-start.js), and where it may outlive its connection first handed to that run over its
 * place, for the line may be gone, or stalled, by then.
 */
import fs from 'node:fs';
import { runOfSessionWord } from './machine-session.js';
import { RUN_SAYS, runClass, runRefusedSaid, folderPath } from './machine.js';
import { runAt, runLine, logLine, readState, answers } from './connect-state.js';
import { askRun } from './connect-state.js';
import { runPlace } from './connect-workspace.js';
import { wholeFolder, ownPlaces, COMMAND_SAYS } from './connect-run.js';
import { runCommand, NEVER_STARTED } from './connect-runner.js';
import { appCommandFolder } from './connect-command.js';
import { recordedShell } from './login-shell.js';
import { credentialsDir } from './session.js';
import { outsideLine } from './terminal-select.js';

const NOT_GIVEN = Object.freeze({ refused: RUN_SAYS.notGiven });
/* The start of what sshd says of the session in the environment it gives (SSH_ORIGINAL_COMMAND, SSH_CLIENT, SSH_CONNECTION): none of it reaches her command. */
const SSH_WORDS = 'SSH_';

/* Its start's record (connect-sshd.js startSshd), or null where there is none whole. */
export function sessionRecord(file) {
  let r;
  try { r = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
  const isText = (v) => typeof v === 'string' && v !== '';
  return r && typeof r === 'object' && ['config', 'host', 'person', 'token', 'home', 'system'].every((k) => isText(r[k])) && r.bounds && typeof r.bounds === 'object' ? r : null;
}

/* Why nothing runs now, or null: her whole computer given on a joining that stands, held by the run that started this sshd. */
async function notGiven(rec) {
  const r = readState()[rec.host]?.byApp ? await askRun(rec.host, { ask: 'given' }) ?? {} : runAt(rec.host, rec.person);
  if (r.on === undefined) return NOT_GIVEN;
  if (!r.on) return { refused: RUN_SAYS.off };
  if (r.level !== 'unwalled' || !r.whole) return NOT_GIVEN;
  const line = readState()[rec.host]?.running;
  if (line?.token !== rec.token || line.joined !== true || !(await answers(line))) return NOT_GIVEN;
  return null;
}

/**
 * One command of the session road: `runFile` its start's record, `word` what her computer asked, `env` the environment
 * sshd gave it, which her command starts from with sshd's own words of the session left out, `input` the session's input, `shell()` her shell as the system records it, `spawn` and `killGroup` (a
 * test's stand-ins). → its answer, the run frame's own.
 */
export async function sessionRun({ runFile, word, env, input, shell = recordedShell, spawn, killGroup, now = Date.now }) {
  const rec = sessionRecord(runFile);
  if (!rec) return NOT_GIVEN;
  const at = () => new Date(now()).toISOString(), record = (line) => runLine(rec.host, line, at());
  const off = await notGiven(rec);
  if (off) { if (off.refused === RUN_SAYS.off) record({ did: 'run-refused', folder: null, command: runOfSessionWord(word)?.command, why: off.refused }); return off; }
  const asked = runOfSessionWord(word);
  if (!asked) return { refused: COMMAND_SAYS.notAnAsk };
  const S = rec.bounds;
  if (!outsideLine(asked.why, S.whyChars)) return { refused: COMMAND_SAYS.noWhy };
  const ctx = { system: rec.system, home: rec.home };
  const folder = asked.folder === null ? null : folderPath(asked.folder) ?? asked.folder;
  const c = runClass(asked.command, { system: rec.system, home: folderPath(rec.home) ?? undefined, given: [], folder, own: ownPlaces(credentialsDir()).map((p) => folderPath(p)).filter(Boolean), most: S.commandChars, whole: true });
  if (c.refused) { record({ did: 'run-refused', folder: null, command: asked.command, why: runRefusedSaid(c) }); return { refused: runRefusedSaid(c), why: c.refused }; }
  const p = folder === null ? { cwd: null } : wholeFolder(folder, ctx);
  if (p.refused) { record({ did: 'run-refused', folder, command: asked.command, why: p.refused }); return { refused: p.refused }; }
  let run = null, stopped = false;
  const stop = () => { stopped = true; run?.stop(); };
  const held = S.atOnce !== undefined && S.heldMs !== undefined, cut = () => { if (!held || !run) stop(); };
  input.once('end', cut);
  input.once('close', cut);
  input.resume();
  const place = S.atOnce === undefined ? { over: () => {} } : await runPlace(rec.host, asked.id, stop) ?? NOT_GIVEN;
  if (place.refused) return { refused: place.refused };
  const over = async (answer) => { await place.over(held ? answer : undefined); return answer; };
  if (stopped) { record({ did: 'run-stopped', folder, command: asked.command, by: 'level', exit: null, ended: 'stopped', ms: 0 }); return over({ ran: { ...NEVER_STARTED, by: 'level' } }); }
  const hers = Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith(SSH_WORDS)));
  run = runCommand({ command: asked.command, cwd: p.cwd, env: hers, shell, first: appCommandFolder({ home: rec.home }), spawn, killGroup, settings: S, now });
  const r = await run.done.catch((e) => ({ failed: e.message }));
  input.off('end', cut);
  input.off('close', cut);
  if (r.failed) { record({ did: 'run-refused', folder, command: asked.command, why: COMMAND_SAYS.failed }); return over({ refused: COMMAND_SAYS.failed }); }
  record({ did: r.ended === 'stopped' ? 'run-stopped' : 'ran', folder, command: asked.command, by: 'level', exit: r.exit, ended: r.ended, ms: r.ms });
  return over({ ran: { ...r, by: 'level' } });
}

/* A command of the session road that failed past its refusals (`e`), its reason in the machine's log where its start's
 * record names the host: → the refusal answered. */
export function sessionFailed(runFile, e) {
  const rec = sessionRecord(runFile);
  if (rec) try { logLine(rec.host, 'session', null, new Date().toISOString(), e?.message ?? String(e)); } catch {}
  return { refused: COMMAND_SAYS.failed };
}

/* The answer to the one command sshd started the wrapper for (connect-session-start.js): `runFile` its start's record,
 * `env` sshd's environment, `input` the session's input; atelier's state folder the record's. */
export async function sessionAnswer({ runFile, env, input }) {
  const rec = sessionRecord(runFile);
  if (rec) process.env.XDG_CONFIG_HOME = rec.config;
  return sessionRun({ runFile, word: env.SSH_ORIGINAL_COMMAND, env, input }).catch((e) => sessionFailed(runFile, e));
}
