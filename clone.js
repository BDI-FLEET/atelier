#!/usr/bin/env node
/* atelier clone — a maintainer gets an app's code from the host's git, never
 * its data.
 *
 *   atelier clone <app> [folder] [--computer <computer>] [--host <url>]
 *
 *   cloned reading-list at 9c04e1f · remote atelier → alex-sam
 *
 * For a signed-in person who may push the app (the maintain grant, the same
 * right a push needs, read instead of written). `atelier files pull
 * computer:/apps/<app>` copies the live folder with its data/ inside: the
 * owner's way, wrong for a maintainer. This one reads the app's repository,
 * what was pushed, and nothing else.
 *
 * 1 · the computer the app runs on: your own, or the one --computer names, by
 *     its name in `atelier computers`. An app that runs on another of yours
 *     needs it named, however many run one; none of yours runs it: the grant
 *     is missing, the same answer for an app that is not there and one that is
 *     not yours;
 * 2 · the host mints a clone token for that app
 *     (POST /api/clone/token { computer, module }, your session), answering
 *     the address of the host's git; the host checks the maintain grant there
 *     and again at each request of the clone;
 * 3 · git clones there with the token, the way push hands it (repo.js
 *     gitWithToken): never in argv, a file that outlives git, the
 *     repository's config or the output;
 * 4 · the remote is called atelier and points at that computer, as `atelier
 *     remote` sets it (<host>/git/<computer>/<app>.git), so `atelier push`
 *     from the folder pushes back; a repository without a .gitignore gets one
 *     with data/ and node_modules/, as `atelier create` writes it (left for
 *     you to commit).
 *
 * Inside a sandbox there is no session: the agent's clone tool clones, the
 * computer holding the token.
 *
 * Exit 0 cloned · 1 the host cannot be reached, or git failed · 2 written
 * wrongly, the folder exists, or the app runs on another of yours and none is
 * named · 3 not signed in at that host · 4 the grant is missing (the host's
 * sentence names it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { grantMissing } from './session.js';
import { inSandbox } from './sandbox.js';
import { DEFAULT_REMOTE, GITIGNORE, git, gitToken, gitWithToken, remoteUrl, setRemote } from './repo.js';
import { failer, hostOf } from './ops.js';
import { readArgs, helpOf, HOST, OWN } from './args.js';
import { listingAt } from './own-computer.js';
import { REMOTE_WORD_CHARS, SHORT_SHA_CHARS } from './limits.js';

const LABEL = new RegExp(`^[A-Za-z0-9_.-]{1,${REMOTE_WORD_CHARS}}$`);
const SPEC = {
  usage: 'atelier clone <app> [folder] [--computer <computer>] [--host <url>]',
  words: [['<app>', 'an app you may push (atelier computers lists them)'], ['folder', "where its code goes (default: the app's name)"]],
  options: [
    { flag: '--computer', value: 'computer', help: 'the computer it runs on, by the name atelier computers gives it (default: your own)', check: (c) => LABEL.test(c) || `"${c}" isn't a computer's name` },
    HOST,
  ],
  most: 2,
};
const fail = failer('clone');

const { opts, words: [app, folder = app] } = readArgs(process.argv.slice(2), SPEC, fail);
if (!app) fail(`which app? atelier computers lists them\n\n${helpOf(SPEC)}`);
if (!LABEL.test(app)) fail(`"${app}" isn't an app's name\n\n${helpOf(SPEC)}`);
if (inSandbox()) fail('inside a sandbox the clone tool clones an app: the computer holds the token');

// the folder first: nothing is asked of the host for a clone that cannot land
const dir = path.resolve(folder);
if (fs.existsSync(dir) && !(fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0)) fail(`${folder}/ exists already`);

const host = hostOf(opts.host, fail);

// 1 · the computer the app runs on: the one named, else the person's own
const missing = grantMissing(app);
const { session, computers, own } = await listingAt(host, fail, { missing });
const runs = (c) => Array.isArray(c?.modules) && c.modules.some((m) => m && m.label === app);
const { computer: named = OWN } = opts;
const found = named === OWN ? own : computers.find((c) => c.label === named);
if (!runs(found)) {
  if (named === OWN && computers.some(runs)) fail(`${app} is not on your own computer: name the one it runs on, atelier clone ${app} --computer <computer> · atelier computers lists them`);
  // the same answer for an app that is not there and one that is not yours
  fail(missing, 4);
}
const computer = found.label;

// 2 · a token for this clone; 3 · git clones with it
const { url, token } = await gitToken('clone', host, session, { computer, module: app }, fail, missing);
// git's own words, through unchanged (the host's refusal arrives as its sentence)
const code = await gitWithToken('clone', url, token, { flags: ['-q', '-o', DEFAULT_REMOTE], after: [dir] }, fail);
if (code !== 0) fail(`git could not clone ${app}`, 1);

// 4 · the remote atelier as `atelier remote` sets it: the host you signed in at, the computer, the app
setRemote(dir, DEFAULT_REMOTE, remoteUrl(host, computer, app), fail);
if (!fs.existsSync(path.join(dir, '.gitignore'))) fs.writeFileSync(path.join(dir, '.gitignore'), GITIGNORE);
const short = git(dir, ['rev-parse', `--short=${SHORT_SHA_CHARS}`, 'HEAD']).out || 'no commit yet';
console.log(`cloned ${app} at ${short} · remote ${DEFAULT_REMOTE} → ${computer}`);
