/* Stands where the relay stands: writes the words it was started with beside itself, then the command line Windows holds for it. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const at = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seen.json');
const seen = { words: process.argv.slice(2), commandLine: null };
fs.writeFileSync(at, JSON.stringify(seen));
if (process.platform === 'win32') {
  try {
    seen.commandLine = execFileSync(path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter 'ProcessId=${process.pid}').CommandLine`],
      { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim();
    fs.writeFileSync(at, JSON.stringify(seen));
  } catch {}
}
