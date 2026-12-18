/* atelier connect · a request of her agent asked at the screen of the machine it runs on, in the system's own dialog.
 *
 * An asker is what atelier connect is given to ask her where it runs, beside her page: { folder(ask, signal) } with
 * `ask` = { agent, folder, why } as the machine took it, answering 'once' or 'always' (her press allowed the folder so),
 * 'no' (she pressed Don't allow), or null when nothing was answered here. At a terminal it is the terminal's asker; run by
 * the system in the background it is this one; run with no screen (a pipe, a program) there is none and her page alone
 * answers. Neither 'no' nor null is ever an allow.
 *
 * The dialog's script is one constant that holds no word from elsewhere. Every word it shows reaches it as data: on
 * macOS as osascript's arguments, read by `on run argv`, after a first one of the program's own so none is read as an
 * option; on Windows in environment variables of its own, read by a script handed over encoded, so no command line
 * holds them. The agent's name and its line why are made one line and cut to their bounds (outsideLine); a folder is
 * shown whole or not at all (wholeLine). Don't allow is the first press and the default, as on her page. Only the script's own word for a press,
 * printed alone with a clean end, is an answer: closing it, its wait running out, an error, no screen to show it on, a
 * request ended first, or a second request while one dialog shows answer null. A dialog that could not be shown (its
 * program did not start, or it ended on an error) raises the system's notice on macOS instead, saying who asks for which
 * folder and that her Profile page holds the request, so no request waits unseen.
 *
 * Its second kind, `session(ask, signal?)` with `ask` = { agent, name, project, question, waitMs? }, is her press on a
 * question of her agent to one of her running Claude Code sessions: the same rules, its own constant script, two
 * presses, Don't send first and the default, answering 'send' or 'no', or null; it gives up within `waitMs`, the wait
 * left for her press, and a question it cannot show whole (a line that is not one plain line, or more than
 * DIALOG_SESSION_CHARS with its words around it) is not asked. One that could not be shown answers null and raises no
 * notice.
 *
 * Its third kind, `command(ask, signal?)` with `ask` as connect-run.js askOf gives it = { agent, command, folder, why,
 * kind, asksSaid, here, notes }, is her answer to a command her agent asked to run: the same rules, its own constant
 * scripts, Don't run first and the default, Run once, and Always allow its kind only where the ask offers a kind,
 * answering 'no', 'once' or 'kind', or null. It is asked only where this machine's own word counts (`here`); the command,
 * the folder and every line said of it are shown whole or it is not asked, the command within DIALOG_COMMAND_CHARS. One
 * that could not be shown, or not whole, where her answer here would count, raises the system's notice on macOS, saying a
 * command waits on her Profile page.
 *
 * Its fourth kind, `task(ask, signal?)` with `ask` = { agent, folder, task, here, waitMs? } as connect-task.js gives it, is
 * her press on a task her agent asked to start in a new Claude Code session there: the same rules, its own constant
 * script, Don't start first and the default, Start, answering 'no' or 'start', or null; it gives up within `waitMs`. It is
 * asked only where this machine's own word counts (`here`); who asks, the folder, the whole task and the one warning line
 * are shown, the folder and every line of the task whole, or it is not asked (DIALOG_TASK_CHARS). One that could not be
 * shown, or not whole, where her answer here would count, raises the system's notice on macOS, saying a task waits on her
 * Profile page.
 *
 * The system's own window to choose folders (folderPicker), on macOS alone: osascript by its whole path with one constant
 * script, its one word from the program as an argument, several folders at once, Cancel none; what it prints is only a
 * list of paths, each then checked by the caller as a typed folder is. Where that window cannot be seen (another system,
 * a terminal reached from another computer) or does not open, the picker says why and the caller asks for a typed path.
 */
import { spawn as childSpawn } from 'node:child_process';
import path from 'node:path';
import { outsideLine, wholeLine, linesWhole } from './terminal-select.js';
import { DOOR_HERS, TASK_HERS } from './machine.js';
import { DIALOG_WAIT_MS, DIALOG_GRACE_MS, SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS, DIALOG_ANSWER_BYTES, DIALOG_SESSION_CHARS, DIALOG_COMMAND_CHARS, DIALOG_TASK_CHARS, PICK_WAIT_MS, PICK_ANSWER_BYTES } from './limits.js';

/* The settings a dialog holds to, each named in limits.js. */
export const DIALOG_SETTINGS = Object.freeze({
  waitMs: DIALOG_WAIT_MS, graceMs: DIALOG_GRACE_MS, nameChars: SAID_NAME_CHARS, whyChars: SAID_WHY_CHARS, folderChars: SAID_PATH_CHARS, answerBytes: DIALOG_ANSWER_BYTES,
  sessionChars: DIALOG_SESSION_CHARS, commandChars: DIALOG_COMMAND_CHARS, taskChars: DIALOG_TASK_CHARS,
});

/* What the dialog says: the press words her page's request card says. */
export const DIALOG_SAYS = Object.freeze({
  title: 'Atelier',
  asks: (agent, folder, why) => `${agent} asks to read the folder ${folder} on this computer.\n\nWhy: ${why}\n\n`
    + 'Only this folder is read, and only to read: nothing on this computer is changed. You can also answer on your Profile page, under Connected computers.',
  no: 'Don\'t allow', once: 'Allow once', always: 'Always allow this folder',
  notice: (agent, folder) => `${agent} asks to read the folder ${folder}. Answer on your Profile page, under Connected computers.`,
  session: (agent, name, project, question) => `${DOOR_HERS.press(agent, name, project)}\n\n${question}\n\n${DOOR_HERS.mode}`,
  command: (agent, command, folder, why, lines) => `${agent} asks to run a command on this computer:\n\n${command}\n\n${folder === null ? 'In an empty folder of its own.' : `In ${folder}.`}`
    + `${why ? `\n\nWhy: ${why}` : ''}${lines.map((l) => `\n\n${l}`).join('')}\n\nYou can also answer on your Profile page, under Connected computers.`,
  runNo: 'Don\'t run', runOnce: 'Run once', runKind: (kind) => `Always allow ${kind}`,
  commandNotice: (agent) => `${agent} asks to run a command on this computer. Answer on your Profile page, under Connected computers.`,
  task: (agent, folder, task) => `${TASK_HERS.press(agent, folder)}\n\n${task}\n\n${TASK_HERS.warning}\n\nYou can also answer on your Profile page, under Connected computers.`,
  taskNotice: (agent) => `${agent} asks to start a task on this computer. Answer on your Profile page, under Connected computers.`,
});

/* The systems whose own dialog this file knows. */
export const DIALOG_SYSTEMS = Object.freeze(['darwin', 'win32']);

/* What a dialog's script prints when the dialog could not be shown. */
const FAILED = 'failed';

const OSASCRIPT = '/usr/bin/osascript';

/* macOS: argv is the title, the text, the three presses and the seconds to wait. Don't allow is the cancel button, so
 * Escape presses it; giving up and every other error print nothing. */
export const MAC_SCRIPT = Object.freeze([
  'on run argv',
  'set {theTitle, theText, saidNo, saidOnce, saidAlways, theWait} to argv',
  'try',
  'activate',
  'set pressed to display dialog theText with title theTitle buttons {saidNo, saidOnce, saidAlways} default button 1 cancel button 1 giving up after (theWait as integer) with icon caution',
  'on error number n',
  'if n is -128 then return "no"',
  `return "${FAILED}"`,
  'end try',
  'if gave up of pressed then return ""',
  'if button returned of pressed is saidOnce then return "once"',
  'if button returned of pressed is saidAlways then return "always"',
  'return ""',
  'end run',
]);

/* macOS, her press on a question to a running session: argv is the title, the text, the two presses and the seconds to
 * wait. Don't send is the cancel button, so Escape presses it; giving up and every other error print nothing. */
export const MAC_SESSION_SCRIPT = Object.freeze([
  'on run argv',
  'set {theTitle, theText, saidNo, saidSend, theWait} to argv',
  'try',
  'activate',
  'set pressed to display dialog theText with title theTitle buttons {saidNo, saidSend} default button 1 cancel button 1 giving up after (theWait as integer) with icon caution',
  'on error number n',
  'if n is -128 then return "no"',
  'return ""',
  'end try',
  'if gave up of pressed then return ""',
  'if button returned of pressed is saidSend then return "send"',
  'return ""',
  'end run',
]);

/* macOS, her answer to a command, with and without a kind to allow always: argv is the title, the text, the presses
 * and the seconds to wait. Don't run is the cancel button, so Escape presses it; giving up and every other error print
 * nothing. */
export const MAC_COMMAND_SCRIPT = Object.freeze([
  'on run argv',
  'set {theTitle, theText, saidNo, saidOnce, saidKind, theWait} to argv',
  'try',
  'activate',
  'set pressed to display dialog theText with title theTitle buttons {saidNo, saidOnce, saidKind} default button 1 cancel button 1 giving up after (theWait as integer) with icon caution',
  'on error number n',
  'if n is -128 then return "no"',
  `return "${FAILED}"`,
  'end try',
  'if gave up of pressed then return ""',
  'if button returned of pressed is saidOnce then return "once"',
  'if button returned of pressed is saidKind then return "kind"',
  'return ""',
  'end run',
]);
export const MAC_COMMAND_ONCE_SCRIPT = Object.freeze([
  'on run argv',
  'set {theTitle, theText, saidNo, saidOnce, theWait} to argv',
  'try',
  'activate',
  'set pressed to display dialog theText with title theTitle buttons {saidNo, saidOnce} default button 1 cancel button 1 giving up after (theWait as integer) with icon caution',
  'on error number n',
  'if n is -128 then return "no"',
  `return "${FAILED}"`,
  'end try',
  'if gave up of pressed then return ""',
  'if button returned of pressed is saidOnce then return "once"',
  'return ""',
  'end run',
]);

/* macOS, her press on a task: argv is the title, the text, the two presses and the seconds to wait. Don't start is the
 * cancel button, so Escape presses it; giving up prints nothing, and an error prints that it could not be shown. */
export const MAC_TASK_SCRIPT = Object.freeze([
  'on run argv',
  'set {theTitle, theText, saidNo, saidStart, theWait} to argv',
  'try',
  'activate',
  'set pressed to display dialog theText with title theTitle buttons {saidNo, saidStart} default button 1 cancel button 1 giving up after (theWait as integer) with icon caution',
  'on error number n',
  'if n is -128 then return "no"',
  `return "${FAILED}"`,
  'end try',
  'if gave up of pressed then return ""',
  'if button returned of pressed is saidStart then return "start"',
  'return ""',
  'end run',
]);

/* The environment variables a Windows dialog reads its words from. */
export const DIALOG_ENV = Object.freeze({
  title: 'ATELIER_ASK_TITLE', text: 'ATELIER_ASK_TEXT', no: 'ATELIER_ASK_NO', once: 'ATELIER_ASK_ONCE', always: 'ATELIER_ASK_ALWAYS', send: 'ATELIER_ASK_SEND', kind: 'ATELIER_ASK_KIND', start: 'ATELIER_ASK_START',
  ms: 'ATELIER_ASK_MS',
});

/* Windows: a form of its own, since the system's message box cannot name its buttons, with one button for each of
 * `presses`, the first Don't allow or Don't send: Escape and Enter press it; closing the form, its timer and any error
 * print nothing. Made once from the program's own words, never from a word of the agent's. */
const windowsForm = (presses) => `$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $f = New-Object System.Windows.Forms.Form
  $f.Text = $env:${DIALOG_ENV.title}
  $f.Tag = ''
  $f.TopMost = $true
  $f.StartPosition = 'CenterScreen'
  $f.FormBorderStyle = 'FixedDialog'
  $f.MaximizeBox = $false
  $f.MinimizeBox = $false
  $f.AutoSize = $true
  $f.AutoSizeMode = 'GrowAndShrink'
  $box = New-Object System.Windows.Forms.FlowLayoutPanel
  $box.FlowDirection = 'TopDown'
  $box.AutoSize = $true
  $box.Padding = New-Object System.Windows.Forms.Padding(12)
  $words = New-Object System.Windows.Forms.Label
  $words.Text = $env:${DIALOG_ENV.text}
  $words.UseMnemonic = $false
  $words.AutoSize = $true
  $words.MaximumSize = New-Object System.Drawing.Size(480, 0)
  $box.Controls.Add($words)
  $row = New-Object System.Windows.Forms.FlowLayoutPanel
  $row.AutoSize = $true
  $press = { $f.Tag = $this.Tag; $f.Close() }
${presses.map((p) => `  $${p} = New-Object System.Windows.Forms.Button
  $${p}.Text = $env:${DIALOG_ENV[p]}
  $${p}.Tag = '${p}'
`).join('')}  foreach ($b in @(${presses.map((p) => `$${p}`).join(', ')})) { $b.UseMnemonic = $false; $b.AutoSize = $true; $b.Add_Click($press); $row.Controls.Add($b) }
  $box.Controls.Add($row)
  $f.Controls.Add($box)
  $f.AcceptButton = $${presses[0]}
  $f.CancelButton = $${presses[0]}
  $t = New-Object System.Windows.Forms.Timer
  $t.Interval = [int]$env:${DIALOG_ENV.ms}
  $t.Add_Tick({ $t.Stop(); $f.Tag = ''; $f.Close() })
  $f.Add_Shown({ $f.Activate(); $${presses[0]}.Focus(); $t.Start() })
  [void]$f.ShowDialog()
  [Console]::Out.Write([string]$f.Tag)
} catch {
  [Console]::Out.Write('${FAILED}')
}
`;

/* The kinds of question a dialog asks: each its scripts and its presses in the order shown, the first the one that
 * allows, sends or runs nothing; a press is the one word its script prints. */
const KINDS = Object.freeze({
  folder: Object.freeze({ mac: MAC_SCRIPT, presses: Object.freeze(['no', 'once', 'always']) }),
  session: Object.freeze({ mac: MAC_SESSION_SCRIPT, presses: Object.freeze(['no', 'send']) }),
  command: Object.freeze({ mac: MAC_COMMAND_SCRIPT, presses: Object.freeze(['no', 'once', 'kind']) }),
  commandOnce: Object.freeze({ mac: MAC_COMMAND_ONCE_SCRIPT, presses: Object.freeze(['no', 'once']) }),
  task: Object.freeze({ mac: MAC_TASK_SCRIPT, presses: Object.freeze(['no', 'start']) }),
});
export const WINDOWS_SCRIPT = windowsForm(KINDS.folder.presses);
export const WINDOWS_SESSION_SCRIPT = windowsForm(KINDS.session.presses);
export const WINDOWS_COMMAND_SCRIPT = windowsForm(KINDS.command.presses);
export const WINDOWS_COMMAND_ONCE_SCRIPT = windowsForm(KINDS.commandOnce.presses);
export const WINDOWS_TASK_SCRIPT = windowsForm(KINDS.task.presses);
const WINDOWS = Object.freeze({ folder: WINDOWS_SCRIPT, session: WINDOWS_SESSION_SCRIPT, command: WINDOWS_COMMAND_SCRIPT, commandOnce: WINDOWS_COMMAND_ONCE_SCRIPT, task: WINDOWS_TASK_SCRIPT });

/* The words a dialog shows for `ask`, or null when it is not to be asked here: a folder that cannot be shown whole on
 * one line (terminal-select.js wholeLine), or no agent, folder or line why to show. */
export function dialogWords({ agent, folder, why } = {}, settings = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  const name = outsideLine(agent, S.nameChars), place = wholeLine(folder, S.folderChars), because = outsideLine(why, S.whyChars);
  if (!name || !place || !because) return null;
  return { title: DIALOG_SAYS.title, text: DIALOG_SAYS.asks(name, place, because), no: DIALOG_SAYS.no, once: DIALOG_SAYS.once, always: DIALOG_SAYS.always };
}

/* The words a dialog shows for her press on a question to a running session, or null when it is not to be asked here:
 * no agent, name or project to show whole, a line of the question that is not one plain line, or more words than
 * `sessionChars` in all. */
export function sessionWords({ agent, name, project, question } = {}, settings = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  const by = outsideLine(agent, S.nameChars), who = wholeLine(name, S.folderChars), place = wholeLine(project, S.folderChars), lines = linesWhole(question);
  if (!by || !who || !place || !lines) return null;
  const text = DIALOG_SAYS.session(by, who, place, lines.join('\n'));
  return text.length > S.sessionChars ? null : { title: DIALOG_SAYS.title, text, no: DOOR_HERS.pressButtons[0], send: DOOR_HERS.pressButtons[1] };
}

/* The words a dialog shows for her answer to a command her agent asked, or null when it is not to be asked here: where
 * this machine's own word does not count, or no agent, command or line why to show, a command that is not one plain line
 * of at most `commandChars`, or a folder, a kind or a line said of it that cannot be shown whole on one line. */
export function commandWords({ agent, command, folder, why, kind, asksSaid, here, notes } = {}, settings = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  if (here !== true) return null;
  const by = outsideLine(agent, S.nameChars), line = wholeLine(command, S.commandChars), because = outsideLine(why, S.whyChars);
  const place = folder === null ? null : wholeLine(folder, S.folderChars), allow = kind === null || kind === undefined ? null : wholeLine(kind, S.commandChars);
  const said = [...(asksSaid ? [asksSaid] : []), ...(Array.isArray(notes) ? notes : [])], lines = said.map((l) => wholeLine(l, S.commandChars));
  if (!by || !line || !because || (folder !== null && !place) || (kind != null && !allow) || lines.some((l) => !l)) return null;
  return { title: DIALOG_SAYS.title, text: DIALOG_SAYS.command(by, line, place, because, lines), no: DIALOG_SAYS.runNo, once: DIALOG_SAYS.runOnce, ...(allow ? { kind: DIALOG_SAYS.runKind(allow) } : {}) };
}

/* The words a dialog shows for her press on a task, or null when it is not to be asked here: where this machine's own
 * word does not count, no agent or folder to show whole, a line of the task that is not one plain line, or more words
 * than `taskChars` in all. */
export function taskWords({ agent, folder, task, here } = {}, settings = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  if (here !== true) return null;
  const by = outsideLine(agent, S.nameChars), place = wholeLine(folder, S.folderChars), lines = linesWhole(task);
  if (!by || !place || !lines) return null;
  const text = DIALOG_SAYS.task(by, place, lines.join('\n'));
  return text.length > S.taskChars ? null : { title: DIALOG_SAYS.title, text, no: TASK_HERS.pressButtons[0], start: TASK_HERS.pressButtons[1] };
}

/* How the system's dialog of `kind` ('folder', 'session', 'command', 'commandOnce' or 'task') is run for `words`: → { cmd, args, env } for spawn with no
 * shell, or null on a system this file does not know, or a Windows that does not say where it is (no PowerShell is
 * looked for on PATH). */
export function dialogCall(system, words, { env = {}, settings = {}, kind = 'folder' } = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings }, k = KINDS[kind];
  if (system === 'darwin') {
    return { cmd: OSASCRIPT, args: [...k.mac.flatMap((line) => ['-e', line]), words.title, words.text, ...k.presses.map((p) => words[p]), String(Math.ceil(S.waitMs / 1000))], env };
  }
  if (system === 'win32') {
    if (!path.win32.isAbsolute(env.SystemRoot ?? '')) return null;
    const cmd = path.win32.join(env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const args = ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(WINDOWS[kind], 'utf16le').toString('base64')];
    const own = { title: words.title, text: words.text, ms: String(S.waitMs), ...Object.fromEntries(k.presses.map((p) => [p, words[p]])) };
    return { cmd, args, env: { ...env, ...Object.fromEntries(Object.entries(own).map(([key, value]) => [DIALOG_ENV[key], value])) } };
  }
  return null;
}

/* macOS's notice: argv is the title and the text. */
export const MAC_NOTICE = Object.freeze(['on run argv', 'display notification (item 2 of argv) with title (item 1 of argv)', 'end run']);

/* The system's notice of `text` where a dialog could not be shown: macOS's, run and not waited for; none elsewhere. */
function noticed(system, text, spawn) {
  if (system !== 'darwin' || !text) return;
  try {
    const c = spawn(OSASCRIPT, [...MAC_NOTICE.flatMap((line) => ['-e', line]), DIALOG_SAYS.title, text], { shell: false, stdio: 'ignore', windowsHide: true });
    c.on?.('error', () => {});
  } catch {}
}

/* One dialog run as a child of this process and read: its own word for a press, one of `answers`, FAILED when it could
 * not be shown, or null. */
function shownOnce(call, signal, spawn, S, answers) {
  return new Promise((resolve) => {
    let child, out = '', done = false, timer = null;
    const end = (answer) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve(answer);
    };
    const stop = () => { try { child?.kill('SIGTERM'); } catch {} end(null); };
    try {
      child = spawn(call.cmd, call.args, { env: call.env, shell: false, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    } catch { return end(FAILED); }
    signal?.addEventListener('abort', stop, { once: true });
    timer = setTimeout(stop, S.waitMs + S.graceMs);
    child.on('error', () => end(FAILED));
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (d) => { out += d; if (Buffer.byteLength(out) > S.answerBytes) stop(); });
    child.on('close', (code, sig) => {
      const said = out.replace(/\r?\n$/, '');
      end(code === 0 && sig === null && (answers.includes(said) || said === FAILED) ? said : sig === null && code !== 0 ? FAILED : null);
    });
  });
}

/**
 * The asker of the system's own dialog: `o` = { system, env, spawn?, settings? }, `env` the environment the dialog runs
 * in, `spawn` node's own unless given. `folder(ask, signal?)` → 'once' | 'always' | 'no' | null; `session(ask, signal?)`
 * → 'send' | 'no' | null; `command(ask, signal?)` → 'once' | 'kind' | 'no' | null; `task(ask, signal?)` → 'start' | 'no' |
 * null; one dialog at a time, of any kind.
 */
export function dialogAsker(o) {
  const S = { ...DIALOG_SETTINGS, ...o.settings }, spawn = o.spawn ?? childSpawn;
  let showing = false;
  async function shown(kind, words, signal, settings) {
    if (showing || signal?.aborted || !DIALOG_SYSTEMS.includes(o.system)) return null;
    const call = words && dialogCall(o.system, words, { env: o.env, settings, kind });
    if (!call) return null;
    showing = true;
    try { return await shownOnce(call, signal, spawn, settings, KINDS[kind].presses); } finally { showing = false; }
  }
  return {
    folder: async (ask, signal) => {
      const answer = await shown('folder', dialogWords(ask, S), signal, S);
      if (answer !== FAILED) return answer;
      const name = outsideLine(ask?.agent, S.nameChars), place = wholeLine(ask?.folder, S.folderChars);
      noticed(o.system, name && place ? DIALOG_SAYS.notice(name, place) : null, spawn);
      return null;
    },
    command: async (ask, signal) => {
      const words = commandWords(ask, S);
      const answer = words ? await shown(words.kind ? 'command' : 'commandOnce', words, signal, S) : ask?.here === true && !signal?.aborted ? FAILED : null;
      if (answer !== FAILED) return answer;
      const name = outsideLine(ask?.agent, S.nameChars);
      noticed(o.system, name ? DIALOG_SAYS.commandNotice(name) : null, spawn);
      return null;
    },
    task: async (ask, signal) => {
      const left = Number.isInteger(ask?.waitMs) && ask.waitMs > 0 ? Math.min(S.waitMs, ask.waitMs) : S.waitMs;
      const words = taskWords(ask, S);
      const answer = words ? await shown('task', words, signal, { ...S, waitMs: left }) : ask?.here === true && !signal?.aborted ? FAILED : null;
      if (answer !== FAILED) return answer;
      const name = outsideLine(ask?.agent, S.nameChars);
      noticed(o.system, name ? DIALOG_SAYS.taskNotice(name) : null, spawn);
      return null;
    },
    session: async (ask, signal) => {
      const left = Number.isInteger(ask?.waitMs) && ask.waitMs > 0 ? Math.min(S.waitMs, ask.waitMs) : S.waitMs;
      const answer = await shown('session', sessionWords(ask, S), signal, { ...S, waitMs: left });
      return answer === FAILED ? null : answer;
    },
  };
}

/* macOS, the window to choose folders: argv is the line it shows. Cancel prints nothing; an error prints FAILED; else each
 * folder chosen as a whole path, one a line. */
export const MAC_PICK_SCRIPT = Object.freeze([
  'on run argv',
  'try',
  'activate',
  'set picked to choose folder with prompt (item 1 of argv) default location (path to home folder) with multiple selections allowed',
  'on error number n',
  'if n is -128 then return ""',
  `return "${FAILED}"`,
  'end try',
  'set out to ""',
  'repeat with f in picked',
  'set out to out & (POSIX path of f) & linefeed',
  'end repeat',
  'return out',
  'end run',
]);

/* The variables of a terminal reached from another computer, where a window opened here is not seen. */
const REMOTE = Object.freeze(['SSH_CONNECTION', 'SSH_CLIENT', 'SSH_TTY']);

/**
 * The system's own window to choose folders: `o` = { system, env, spawn?, settings? }. `why` is null where the window can
 * open, else 'system' (not macOS) or 'remote' (a terminal reached from another computer). `pick(prompt, signal?)` →
 * { folders } (whole paths, none where she cancelled), or { why: 'failed' } where the window did not open or did not
 * answer as it does.
 */
export function folderPicker(o) {
  const spawn = o.spawn ?? childSpawn, waitMs = o.settings?.waitMs ?? PICK_WAIT_MS, answerBytes = o.settings?.answerBytes ?? PICK_ANSWER_BYTES;
  const why = o.system !== 'darwin' ? 'system' : REMOTE.some((k) => o.env?.[k]) ? 'remote' : null;
  return {
    why,
    pick: (prompt, signal) => new Promise((resolve) => {
      if (why || signal?.aborted) { resolve({ why: why ?? 'failed' }); return; }
      let child, out = '', done = false, timer = null;
      const end = (r) => { if (done) return; done = true; clearTimeout(timer); signal?.removeEventListener('abort', stop); resolve(r); };
      const stop = () => { try { child?.kill('SIGTERM'); } catch {} end({ folders: [] }); };
      try {
        child = spawn(OSASCRIPT, [...MAC_PICK_SCRIPT.flatMap((line) => ['-e', line]), prompt], { env: o.env, shell: false, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch { end({ why: 'failed' }); return; }
      signal?.addEventListener('abort', stop, { once: true });
      timer = setTimeout(stop, waitMs);
      child.on('error', () => end({ why: 'failed' }));
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (d) => { out += d; if (Buffer.byteLength(out) > answerBytes) { try { child.kill('SIGTERM'); } catch {} end({ why: 'failed' }); } });
      child.on('close', (code, sig) => {
        const said = out.replace(/\n$/, '');
        if (code !== 0 || sig !== null || said === FAILED) { end({ why: 'failed' }); return; }
        end({ folders: said ? said.split('\n').filter((p) => p.startsWith('/')) : [] });
      });
    }),
  };
}
