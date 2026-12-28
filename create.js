#!/usr/bin/env node
/* atelier create — makes an app folder here (or takes this folder), named as
 * the folder's module.json names it, else after the folder, unless you give a
 * name, and sets its atelier remote to your own computer. Nothing is made on
 * the host: the app is made there by its first push (docs/CLI.md).
 * If the folder is not a git repository yet, it becomes one, with data/ and
 * node_modules/ ignored. Nothing is pushed.
 *
 *   atelier create [name] [--host <url>]
 *
 *   app folder reading-list/ made · remote atelier → alex at http://127.0.0.1:4350 · nothing is on alex yet: cd reading-list && atelier push makes it live
 *
 * With a name: a new folder <name>/ holding the hello module (module.json,
 * frontend.jsx, backend.js), a .gitignore, a repository and its first commit
 * "atelier create <name>". Without one: this folder, its app named as every
 * verb that finds the module here names it (repo.js appOf); what it
 * lacks is added (module.json; the hello module only when it has neither a
 * frontend.jsx nor a backend.js; .gitignore) and committed, those files alone,
 * so a push carries them; a repository with history keeps it.
 *
 * The remote atelier points at your own computer (the one `atelier computers`
 * calls "your own"): <host>/git/<computer>/<name>.git. Creating works offline:
 * not signed in, the folder is made and the line says how to point it later.
 *
 * Inside a sandbox there is no session: the remote points at the computer the
 * sandbox runs on, by the token its hello names, in the form the computer
 * reads (http://atelier/git/<token>/<name>.git: its two words, never its
 * host); the computer's push then makes the app (docs/CLI.md). A computer
 * that cannot be asked: the folder is made, and the line says why the remote
 * is not set, never to sign in.
 *
 * Exit 0 done · 1 git or the host failed · 2 written wrongly, or <name>/
 * exists already.
 */
import fs from 'node:fs';
import path from 'node:path';
import { askHost, unreachable, notSignedIn, COMPUTERS_PATH } from './session.js';
import { accountHere } from './connect-account.js';
import { DEFAULT_REMOTE, GITIGNORE, SANDBOX_REMOTE_HOST, appOf, git, remoteUrl, setRemote } from './repo.js';
import { inSandbox, computerHere } from './sandbox.js';
import { failer, hostOf } from './ops.js';
import { ownAmong, noOwnAt } from './own-computer.js';
import { MODULE_JSON, BACKEND_FILE, FRONTEND_FILE } from './module-json.js';
import { readArgs, helpOf, HOST } from './args.js';

const SPEC = {
  usage: 'atelier create [name] [--host <url>]',
  words: [['name', 'a new folder with that name (default: this folder, named after it)']],
  options: [HOST],
  most: 1,
};
const fail = failer('create');

const { opts, words: [given = null] } = readArgs(process.argv.slice(2), SPEC, fail);
if (given !== null && !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(given)) fail(`"${given}" isn't a folder name: letters, digits, - _ .\n\n${helpOf(SPEC)}`);

// the host first: a machine signed in at several, none chosen, is refused before anything is made
const host = hostOf(opts.host, fail);
const dir = given ? path.resolve(given) : process.cwd();
const { name, label } = appOf(dir);
if (!label) fail(`"${name}" leaves no name for the app: give one, atelier create <name>`);
if (given) {
  if (fs.existsSync(dir)) fail(`${given}/ exists already`);
  fs.mkdirSync(dir);
}

const added = [];
const write = (file, text) => { fs.writeFileSync(path.join(dir, file), text); added.push(file); };
const put = (file, text) => { if (!fs.existsSync(path.join(dir, file))) write(file, text); };
put(MODULE_JSON, JSON.stringify({ name }, null, 2) + '\n');
if (!fs.existsSync(path.join(dir, FRONTEND_FILE)) && !fs.existsSync(path.join(dir, BACKEND_FILE))) {
  write(FRONTEND_FILE, `export default function Module() {
  return <div className="p-8 text-xl">hello from ${name}</div>
}
`);
  write(BACKEND_FILE, `// routes mount at /api/<workspace>/${path.basename(dir)}
export default {
  mountRoutes(router, ctx) {
    router.get('/ping', (req, res) => res.json({ ok: true, from: ctx.qualifiedId }))
  },
}
`);
}
put('.gitignore', GITIGNORE);

// a repository of its own (never the one of a folder around it) with a first commit; the author is yours when git
// knows you, else "atelier"
const top = git(dir, ['rev-parse', '--show-toplevel']);
if (top.code !== 0 || fs.realpathSync(top.out) !== fs.realpathSync(dir)) {
  if (git(dir, ['init', '-q', '-b', 'main']).code !== 0) fail('git init failed', 1);
}
// a repository with history keeps it: only the files create added are committed, nothing of yours
const who = git(dir, ['config', 'user.email']).out ? [] : ['-c', 'user.name=atelier', '-c', 'user.email=atelier@localhost'];
const fresh = git(dir, ['rev-parse', '--verify', '-q', 'HEAD']).code !== 0;
const paths = fresh ? ['.'] : added;
if (paths.length) {
  if (git(dir, ['add', '--', ...paths]).code !== 0) fail('git add failed', 1);
  const c = git(dir, [...who, 'commit', '-q', '-m', `atelier create ${name}`, ...(fresh ? [] : ['--', ...paths])]);
  if (c.code !== 0) fail(`git commit failed: ${c.err}`, 1);
}

// what was made, then the remote atelier, to your own computer, when signed in; the next command is the push
const made = given ? `app folder ${given}/ made` : `this folder is the app ${name}`;
const next = (computer) => `nothing is on ${computer} yet: ${given ? `cd ${given} && ` : ''}atelier push makes it live`;
if (inSandbox()) {
  const here = await computerHere();
  if (here.token) {
    setRemote(dir, DEFAULT_REMOTE, remoteUrl(SANDBOX_REMOTE_HOST, here.token, label), fail);
    console.log(`${made} · remote ${DEFAULT_REMOTE} → ${here.token}, this computer · ${next(here.token)}`);
    process.exit(0);
  }
  console.log(`${made} · the remote ${DEFAULT_REMOTE} is not set: ${here.refused}`);
  process.exit(0);
}
const { account: entry } = await accountHere(host);
const later = `${made} · ${notSignedIn(host)}, then atelier remote <computer>`;
if (!entry) { console.log(later); process.exit(0); }
const r = await askHost(host, 'GET', COMPUTERS_PATH, { session: entry.session });
if (r.status === 401) { console.log(later); process.exit(0); }
if (r.status === 0) { console.log(`${made} · ${unreachable(host)} · atelier remote <computer> later`); process.exit(0); }
const own = r.status === 200 && Array.isArray(r.body.computers) ? ownAmong(r.body.computers.filter((c) => c && c.label), entry.person) : null;
if (!own) { console.log(`${made} · ${noOwnAt(host)}: atelier remote <computer>`); process.exit(0); }
setRemote(dir, DEFAULT_REMOTE, remoteUrl(host, own.label, label), fail);
console.log(`${made} · remote ${DEFAULT_REMOTE} → ${own.label} at ${host} · ${next(own.label)}`);
