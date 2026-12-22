// What a signed app's node must do from a file outside the app, as it runs a program placed under Application Support:
// a function run hot enough for V8's compilers, a WebAssembly module compiled and called, a regular expression compiled,
// and a program of the system started as a child. Prints one line and ends 0 where all four held, else 1.
import { spawnSync } from 'node:child_process';

const hot = (n) => { let s = 0; for (let i = 0; i < n; i++) s = (s + i * 31) % 1000003; return s; };
let sum = 0;
for (let k = 0; k < 20000; k++) sum = (sum + hot(200)) % 1000003;
const add = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11]);
const { instance } = await WebAssembly.instantiate(add);
const matched = /^(a+)+b$/.test(`${'a'.repeat(20)}b`);
const child = spawnSync('/bin/echo', ['child'], { encoding: 'utf8' }).stdout?.trim();
const held = sum > 0 && instance.exports.add(2, 3) === 5 && matched && child === 'child';
console.log(held ? `node-check: held, node ${process.version} ${process.arch}` : 'node-check: failed');
process.exit(held ? 0 : 1);
