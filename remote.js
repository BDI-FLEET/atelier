#!/usr/bin/env node
/* atelier remote — points this module at an app in an existing computer you
 * may maintain. The app's name is the folder's. The remote is called atelier
 * unless --name says otherwise, which is how a second environment is added. It
 * is a plain git remote; git remote remove undoes it.
 *
 *   atelier remote <computer> [--name <remote>] [--host <url>]
 *
 *   remote → alex-sam · workspaces: main
 *
 * Inside a module folder (a git repository with a module.json). The computer
 * is one from `atelier computers`, or `own` for your own; the remote's URL is the receiver's,
 * <host>/git/<computer>/<module>.git, and the app's name is module.json's
 * name as the host labels it, else the folder's. Nothing is pushed.
 *
 * Exit 0 done · 1 the host cannot be reached or refused · 2 written wrongly
 * or outside a module folder · 3 not signed in on that host · 4 the computer is
 * not one you hold a grant on.
 */
import { grantMissing } from './session.js';
import { DEFAULT_REMOTE, NOT_A_MODULE_FOLDER, moduleHere, remoteUrl, setRemote } from './repo.js';
import { failer, hostOf } from './ops.js';
import { readArgs, helpOf, HOST, OWN } from './args.js';
import { listingAt, nameOne } from './own-computer.js';

const NAME = /^[A-Za-z0-9_.-]+$/;
const SPEC = {
  usage: 'atelier remote <computer> [--name <remote>] [--host <url>]',
  words: [['<computer>', 'one of atelier computers, or own for your own; always named, as it changes where a push goes']],
  options: [
    { flag: '--name', value: 'remote', help: `the remote's name (default: ${DEFAULT_REMOTE}); a second name is a second environment`, check: (n) => NAME.test(n) || `"${n}" isn't a remote's name` },
    HOST,
  ],
  most: 1,
};
const fail = failer('remote');

const { opts, words: [named] } = readArgs(process.argv.slice(2), SPEC, fail);
const name = opts.name ?? DEFAULT_REMOTE;
if (!named) fail(`which computer? name one, or ${OWN} for your own · atelier computers lists them\n\n${helpOf(SPEC)}`);
if (!NAME.test(named)) fail(`"${named}" isn't a computer's name\n\n${helpOf(SPEC)}`);

const mod = moduleHere();
if (!mod) fail(NOT_A_MODULE_FOLDER);

const host = hostOf(opts.host, fail);
const { computers, own } = await listingAt(host, fail);
if (named === OWN && !own) fail(nameOne(host, 'atelier remote <computer>'));
const found = named === OWN ? own : computers.find((c) => c.label === named);
// the same answer for a computer that is not yours and one that does not exist
if (!found) fail(grantMissing(named), 4);
const computer = found.label;

setRemote(mod.dir, name, remoteUrl(host, computer, mod.name), fail);
const ws = Array.isArray(found.workspaces) && found.workspaces.length ? found.workspaces.map((w) => w?.name ?? w).join(', ') : 'main';
console.log(`remote${name === DEFAULT_REMOTE ? '' : ` "${name}"`} → ${computer} · workspaces: ${ws}`);
