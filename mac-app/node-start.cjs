// What the app has its node run (Sources/Programs.swift ProgramFiles.start), as node's own `--eval`: the program out of
// the bytes the app read and checked, never out of its files, which any program of hers may change after that check.
// Words: the folder those files lie in, how many bytes come, then the program's own words. On stdin first those bytes, one
// JSON object of every file by its path from that folder, in base64, then what the app says to the program.
// A module keeps the address of its file, so what the program names beside itself, to start it as a process of its own,
// is found as before. It imports its own files and node's modules alone: anything else is refused, never looked for.
const { readSync, realpathSync } = require('node:fs'), { isBuiltin, registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url'), path = require('node:path');

const ENTRY = 'cli.js';
const [folder, size, ...words] = process.argv.slice(1);
const bytes = Buffer.alloc(Number(size));
for (let at = 0; at < bytes.length;) {
  const read = readSync(0, bytes, at, bytes.length - at, null);
  if (read === 0) throw new Error('the program did not come whole');
  at += read;
}
const top = realpathSync(folder), addressOf = (name) => pathToFileURL(path.join(top, name)).href;
const formatOf = (url) => (url.endsWith('.json') ? 'json' : 'module');
const files = new Map(Object.entries(JSON.parse(bytes)).map(([name, text]) => [addressOf(name), Buffer.from(text, 'base64')]));

registerHooks({
  resolve(name, context, next) {
    if (isBuiltin(name)) return next(name, context);
    const url = /^(\.{1,2}\/|file:)/.test(name) ? new URL(name, context.parentURL).href : null;
    if (!files.has(url)) throw new Error(`${name} is not among the files of the program`);
    return { url, format: formatOf(url), importAttributes: context.importAttributes, shortCircuit: true };
  },
  load: (url, context, next) => (files.has(url) ? { format: formatOf(url), source: files.get(url), shortCircuit: true } : next(url, context)),
});
process.argv = [process.argv[0], path.join(folder, ENTRY), ...words];
import(addressOf(ENTRY));
