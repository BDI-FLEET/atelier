#!/usr/bin/env node
/* atelier apps adopt — the apps moved onto a computer's drive become that computer's apps: each folder holding a
 * module.json pushed and released as the chat's own agent would push it, a second run says `already`, and an app that
 * cannot be says why (`not mounted: <why>`). The drive side is written computer:/path: the folder that holds them, a
 * folder an app.
 *
 *   atelier apps adopt <computer>:/<path>
 *
 *   remote: notes · live @ <commit> · <link>
 *   remote: done · 1 mounted · 0 already · 0 not mounted
 *
 * Through the host with your session (ops.js), on files write on that computer, as files push. A machine's verb.
 */
import { failer, hostOf, runOp, exitOf, inSandbox } from './ops.js';
import { computerNamed, driveOf, DRIVE, DRIVE_WORD } from './own-computer.js';
import { readArgs, helpOf, HOST } from './args.js';

const SPEC = { usage: 'atelier apps adopt <computer>:/<path>', words: [DRIVE_WORD], options: [HOST], most: 1 };
const USAGE = helpOf(SPEC);
const fail = failer('apps');
const argv = process.argv.slice(2);
const sub = argv[0] === 'adopt' ? argv.shift() : null;
const named = argv[0]?.startsWith('-') ? undefined : argv[0];
const which = () => fail(`apps ${named ?? 'what'}? adopt\n\n${USAGE}`);
if (!sub && named) which();
const { opts, words } = readArgs(argv, { ...SPEC, sub }, fail);
if (!sub) which();
if (inSandbox()) fail('inside a sandbox the drive is its files/: apps adopt is a machine\'s', 1);
if (words.length !== 1) fail(`adopt takes <computer>:/<path>\n\n${USAGE}`);
const drive = driveOf(words[0], fail, USAGE), host = hostOf(opts.host, fail);
const computer = await computerNamed(drive.computer, host, fail, DRIVE, 'apps-adopt');
process.exit(exitOf(await runOp('apps', { host, computer }, { verb: 'apps-adopt', path: drive.path })));
