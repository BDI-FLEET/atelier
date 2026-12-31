// usage: node win-app/bundle.mjs <the shell> <the node it starts> <that node's pins> <a folder that is not there yet>
// Lays out what the shell finds beside itself: the node, its pins, what that node runs first (mac-app/node-start.cjs, as it
// is), the program (connect-package.js) and the pins of those two (program.go).
import fs from 'node:fs';
import path from 'node:path';
import { packConnect } from '../connect-package.js';
import { filesOf, sha256Of, treeDigest } from '../connect-program.js';

const [shell, node, pins, out] = process.argv.slice(2);
if (!out) { console.error('usage: node win-app/bundle.mjs <the shell> <the node it starts> <that node\'s pins> <a folder that is not there yet>'); process.exit(2); }
const root = path.dirname(import.meta.dirname), end = path.extname(shell), at = (...names) => path.join(out, ...names);

fs.mkdirSync(out);
fs.copyFileSync(shell, at(`atelier-shell${end}`));
fs.copyFileSync(node, at(`node${end}`));
fs.copyFileSync(pins, at('node.pin'));
fs.copyFileSync(path.join(root, 'mac-app', 'node-start.cjs'), at('node-start.cjs'));
const packed = packConnect(root, out);
for (const { name, bytes } of filesOf(fs.readFileSync(packed))) {
  fs.mkdirSync(path.dirname(at('program', name)), { recursive: true });
  fs.writeFileSync(at('program', name), bytes);
}
fs.rmSync(packed);
fs.writeFileSync(at('program.pin'), `start=${sha256Of(fs.readFileSync(at('node-start.cjs')))}\nprogram=${treeDigest(at('program'))}\n`);
