/* Probe 4: whether a command sees a variable, and a folder of PATH, added to the account after the program that starts it
 * was started: once with the environment this process holds, once with the account's own built anew
 * (4-fresh-environment.ps1), as the helper would. */
import crypto from 'node:crypto';
import path from 'node:path';
import { askScript, oneLine, probe, run, systemFile, unknown } from '../findings.js';

await probe(4, async () => {
  const mark = crypto.randomBytes(6).toString('hex'), name = `ATELIER_PROBE_${mark.toUpperCase()}`, folder = `C:\\atelier-probe-${mark}`;
  const set = await run(systemFile('setx.exe'), [name, mark]);
  if (set.why) return unknown(`setx could not add a variable: ${set.why}`);
  try {
    const naive = await run(systemFile('cmd.exe'), ['/d', '/c', 'set']);
    if (naive.why) return unknown(`a command started with this process's environment failed: ${naive.why}`);
    const inherited = naive.stdout.split(/\r?\n/).includes(`${name}=${mark}`);
    const fresh = await askScript(path.join(import.meta.dirname, '4-fresh-environment.ps1'), ['-Name', name, '-Folder', folder]);
    const built = fresh.value === mark, raw = { variable: { inherited, built }, folderOfPath: { built: fresh.onPath, pathLength: fresh.pathLength }, builtNames: fresh.names };
    return {
      answer: built && fresh.onPath ? 'yes' : 'no',
      said: `started with the account's environment built anew, a command ${built ? 'sees' : 'does not see'} a variable added after logon and ${fresh.onPath ? 'sees' : 'does not see'} a folder added to PATH; `
        + `started with the environment its starter holds, it ${inherited ? 'sees' : 'does not see'} the variable`,
      raw,
    };
  } finally {
    const removed = await run(systemFile('reg.exe'), ['delete', 'HKCU\\Environment', '/v', name, '/f']);
    if (removed.why) console.log(`the variable was not removed: ${oneLine(removed.why)}`);
  }
});
process.exit(0);
