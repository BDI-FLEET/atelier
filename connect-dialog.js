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
 */
import { spawn as childSpawn } from 'node:child_process';
import path from 'node:path';
import { outsideLine, wholeLine, linesWhole } from './terminal-select.js';
import { DOOR_HERS } from './machine.js';
import { DIALOG_WAIT_MS, DIALOG_GRACE_MS, SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS, DIALOG_ANSWER_BYTES, DIALOG_SESSION_CHARS } from './limits.js';

/* The settings a dialog holds to, each named in limits.js. */
export const DIALOG_SETTINGS = Object.freeze({
  waitMs: DIALOG_WAIT_MS, graceMs: DIALOG_GRACE_MS, nameChars: SAID_NAME_CHARS, whyChars: SAID_WHY_CHARS, folderChars: SAID_PATH_CHARS, answerBytes: DIALOG_ANSWER_BYTES,
  sessionChars: DIALOG_SESSION_CHARS,
});

/* What the dialog says: the press words her page's request card says. */
export const DIALOG_SAYS = Object.freeze({
  title: 'Atelier',
  asks: (agent, folder, why) => `${agent} asks to read the folder ${folder} on this computer.\n\nWhy: ${why}\n\n`
    + 'Only this folder is read, and only to read: nothing on this computer is changed. You can also answer on your Profile page, under Connected devices.',
  no: 'Don\'t allow', once: 'Allow once', always: 'Always allow this folder',
  notice: (agent, folder) => `${agent} asks to read the folder ${folder}. Answer on your Profile page, under Connected devices.`,
  session: (agent, name, project, question) => `${DOOR_HERS.press(agent, name, project)}\n\n${question}\n\n${DOOR_HERS.pressMeans}`,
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

/* The environment variables a Windows dialog reads its words from. */
export const DIALOG_ENV = Object.freeze({
  title: 'ATELIER_ASK_TITLE', text: 'ATELIER_ASK_TEXT', no: 'ATELIER_ASK_NO', once: 'ATELIER_ASK_ONCE', always: 'ATELIER_ASK_ALWAYS', send: 'ATELIER_ASK_SEND', ms: 'ATELIER_ASK_MS',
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

/* The two kinds of question a dialog asks: each its scripts and its presses in the order shown, the first the one that
 * allows or sends nothing; a press is the one word its script prints. */
const KINDS = Object.freeze({
  folder: Object.freeze({ mac: MAC_SCRIPT, presses: Object.freeze(['no', 'once', 'always']) }),
  session: Object.freeze({ mac: MAC_SESSION_SCRIPT, presses: Object.freeze(['no', 'send']) }),
});
export const WINDOWS_SCRIPT = windowsForm(KINDS.folder.presses);
export const WINDOWS_SESSION_SCRIPT = windowsForm(KINDS.session.presses);
const WINDOWS = Object.freeze({ folder: WINDOWS_SCRIPT, session: WINDOWS_SESSION_SCRIPT });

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

/* How the system's dialog of `kind` ('folder' or 'session') is run for `words`: → { cmd, args, env } for spawn with no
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

/* The system's notice for `ask` where its dialog could not be shown: macOS's, run and not waited for; none elsewhere. */
function noticed(system, ask, spawn, S) {
  if (system !== 'darwin') return;
  const name = outsideLine(ask.agent, S.nameChars), place = wholeLine(ask.folder, S.folderChars);
  if (!name || !place) return;
  try {
    const c = spawn(OSASCRIPT, [...MAC_NOTICE.flatMap((line) => ['-e', line]), DIALOG_SAYS.title, DIALOG_SAYS.notice(name, place)], { shell: false, stdio: 'ignore', windowsHide: true });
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
 * → 'send' | 'no' | null; one dialog at a time, of either kind.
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
      noticed(o.system, ask, spawn, S);
      return null;
    },
    session: async (ask, signal) => {
      const left = Number.isInteger(ask?.waitMs) && ask.waitMs > 0 ? Math.min(S.waitMs, ask.waitMs) : S.waitMs;
      const answer = await shown('session', sessionWords(ask, S), signal, { ...S, waitMs: left });
      return answer === FAILED ? null : answer;
    },
  };
}
