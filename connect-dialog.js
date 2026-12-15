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
 */
import { spawn as childSpawn } from 'node:child_process';
import path from 'node:path';
import { outsideLine, wholeLine } from './terminal-select.js';
import { DIALOG_WAIT_MS, DIALOG_GRACE_MS, SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS, DIALOG_ANSWER_BYTES } from './limits.js';

/* The settings a dialog holds to, each named in limits.js. */
export const DIALOG_SETTINGS = Object.freeze({
  waitMs: DIALOG_WAIT_MS, graceMs: DIALOG_GRACE_MS, nameChars: SAID_NAME_CHARS, whyChars: SAID_WHY_CHARS, folderChars: SAID_PATH_CHARS, answerBytes: DIALOG_ANSWER_BYTES,
});

/* What the dialog says: the press words her page's request card says. */
export const DIALOG_SAYS = Object.freeze({
  title: 'Atelier',
  asks: (agent, folder, why) => `${agent} asks to read the folder ${folder} on this computer.\n\nWhy: ${why}\n\n`
    + 'Only this folder is read, and only to read: nothing on this computer is changed. You can also answer on your Profile page, under Connected devices.',
  no: 'Don\'t allow', once: 'Allow once', always: 'Always allow this folder',
  notice: (agent, folder) => `${agent} asks to read the folder ${folder}. Answer on your Profile page, under Connected devices.`,
});

/* The systems whose own dialog this file knows. */
export const DIALOG_SYSTEMS = Object.freeze(['darwin', 'win32']);

/* The answers a dialog's script prints, each alone on its line. */
const ANSWERS = new Set(['once', 'always', 'no']);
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

/* The environment variables a Windows dialog reads its words from. */
export const DIALOG_ENV = Object.freeze({
  title: 'ATELIER_ASK_TITLE', text: 'ATELIER_ASK_TEXT', no: 'ATELIER_ASK_NO', once: 'ATELIER_ASK_ONCE', always: 'ATELIER_ASK_ALWAYS', ms: 'ATELIER_ASK_MS',
});

/* Windows: a form of its own, since the system's message box cannot name its buttons. Escape and Enter press Don't allow;
 * closing it, its timer and any error print nothing. */
export const WINDOWS_SCRIPT = `$ErrorActionPreference = 'Stop'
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
  $no = New-Object System.Windows.Forms.Button
  $no.Text = $env:${DIALOG_ENV.no}
  $no.Tag = 'no'
  $once = New-Object System.Windows.Forms.Button
  $once.Text = $env:${DIALOG_ENV.once}
  $once.Tag = 'once'
  $always = New-Object System.Windows.Forms.Button
  $always.Text = $env:${DIALOG_ENV.always}
  $always.Tag = 'always'
  foreach ($b in @($no, $once, $always)) { $b.UseMnemonic = $false; $b.AutoSize = $true; $b.Add_Click($press); $row.Controls.Add($b) }
  $box.Controls.Add($row)
  $f.Controls.Add($box)
  $f.AcceptButton = $no
  $f.CancelButton = $no
  $t = New-Object System.Windows.Forms.Timer
  $t.Interval = [int]$env:${DIALOG_ENV.ms}
  $t.Add_Tick({ $t.Stop(); $f.Tag = ''; $f.Close() })
  $f.Add_Shown({ $f.Activate(); $no.Focus(); $t.Start() })
  [void]$f.ShowDialog()
  [Console]::Out.Write([string]$f.Tag)
} catch {
  [Console]::Out.Write('${FAILED}')
}
`;

/* The words a dialog shows for `ask`, or null when it is not to be asked here: a folder that cannot be shown whole on
 * one line (terminal-select.js wholeLine), or no agent, folder or line why to show. */
export function dialogWords({ agent, folder, why } = {}, settings = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  const name = outsideLine(agent, S.nameChars), place = wholeLine(folder, S.folderChars), because = outsideLine(why, S.whyChars);
  if (!name || !place || !because) return null;
  return { title: DIALOG_SAYS.title, text: DIALOG_SAYS.asks(name, place, because), no: DIALOG_SAYS.no, once: DIALOG_SAYS.once, always: DIALOG_SAYS.always };
}

/* How the system's dialog is run for `words`: → { cmd, args, env } for spawn with no shell, or null on a system this
 * file does not know, or a Windows that does not say where it is (no PowerShell is looked for on PATH). */
export function dialogCall(system, words, { env = {}, settings = {} } = {}) {
  const S = { ...DIALOG_SETTINGS, ...settings };
  if (system === 'darwin') {
    return { cmd: OSASCRIPT, args: [...MAC_SCRIPT.flatMap((line) => ['-e', line]), words.title, words.text, words.no, words.once, words.always, String(Math.ceil(S.waitMs / 1000))], env };
  }
  if (system === 'win32') {
    if (!path.win32.isAbsolute(env.SystemRoot ?? '')) return null;
    const cmd = path.win32.join(env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const args = ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(WINDOWS_SCRIPT, 'utf16le').toString('base64')];
    const own = { title: words.title, text: words.text, no: words.no, once: words.once, always: words.always, ms: String(S.waitMs) };
    return { cmd, args, env: { ...env, ...Object.fromEntries(Object.entries(DIALOG_ENV).map(([k, name]) => [name, own[k]])) } };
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

/* One dialog run as a child of this process and read: its own word for a press, FAILED when it could not be shown, or
 * null. */
function shownOnce(call, signal, spawn, S) {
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
      end(code === 0 && sig === null && (ANSWERS.has(said) || said === FAILED) ? said : sig === null && code !== 0 ? FAILED : null);
    });
  });
}

/**
 * The asker of the system's own dialog: `o` = { system, env, spawn?, settings? }, `env` the environment the dialog runs
 * in, `spawn` node's own unless given. `folder(ask, signal?)` → 'once' | 'always' | 'no' | null, one dialog at a time.
 */
export function dialogAsker(o) {
  const S = { ...DIALOG_SETTINGS, ...o.settings }, spawn = o.spawn ?? childSpawn;
  let showing = false;
  return {
    async folder(ask, signal) {
      if (showing || signal?.aborted || !DIALOG_SYSTEMS.includes(o.system)) return null;
      const words = dialogWords(ask, S);
      const call = words && dialogCall(o.system, words, { env: o.env, settings: S });
      if (!call) return null;
      showing = true;
      let answer;
      try { answer = await shownOnce(call, signal, spawn, S); } finally { showing = false; }
      if (answer !== FAILED) return answer;
      noticed(o.system, ask, spawn, S);
      return null;
    },
  };
}
