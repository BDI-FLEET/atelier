#!/usr/bin/env node
/* Atelier bin — dispatches the verbs (USAGE lists them); anything else is the server: `atelier` (host mode),
 * `atelier <id>` / `atelier <ws>/<id>` (standalone: a module of the folder it is run in, that folder the instance).
 *
 * The verbs are reserved words for standalone mode: a module literally named `add` can still be run with
 * `node server.js add`. A word that is no verb and no module folder here prints the usage and exits 2.
 *
 * A copy without the server, the package a person's own computer runs (connect-package.js), lists the verbs whose files
 * it holds; a bare `atelier`, `start`, and a verb whose file it lacks are each answered by one sentence, that this copy
 * runs no instance here, and any other word by one that it is no verb of this copy, with its usage.
 */
import fs from 'node:fs';
import { APP_COMMAND_VARIABLE } from './limits.js';
const VERBS = new Map([
  ['add', './add.js'],
  ['update', './update.js'],
  ['package', './package.js'],
  ['publish', './publish.js'],
  ['list', './list.js'],
  ['login', './login.js'],
  ['whoami', './whoami.js'],
  ['logout', './logout.js'],
  ['attach', './attach.js'],
  ['create', './create.js'],
  ['remote', './remote.js'],
  ['clone', './clone.js'],
  ['computers', './computers.js'],
  ['catalog', './catalog.js'],
  ['install', './install.js'],
  ['push', './push.js'],
  ['releases', './releases.js'],
  ['logs', './logs.js'],
  ['ps', './ps.js'],
  ['restart', './restart.js'],
  ['run', './run.js'],
  ['config', './config.js'],
  ['data', './data.js'],
  ['files', './files.js'],
  ['artifacts', './artifacts.js'],
  ['apps', './apps.js'],
  ['memory', './memory.js'],
  ['agents', './agents.js'],
  ['connect', './connect.js'],
  ['ask', './ask.js'],
  ['tell', './tell.js'],
  ['prompt', './prompt.js'],
  ['ssh-proxy', './ssh-proxy.js'],
  ['ssh', './ssh.js'],
  ['ssh-config', './ssh-config.js'],
]);
// `atelier agent attach` is its own client; share, unshare, rules and rm are agent-manage.js; `agent`, `agent new`,
// `agent primary` are agent.js
const ATTACH = './agent-attach.js';
const AGENT = new Map([['attach', ATTACH], ...['share', 'unshare', 'rules', 'rm'].map((sub) => [sub, './agent-manage.js'])]);
// The usage: one line per verb (`atelier help`, `--help`, `-h`, and a word that is no verb)
const USAGE = `usage: atelier <verb> [args]
  atelier                       run the instance in this folder (atelier start [--port n] the same)
  atelier <module> [--port n]   one module of this folder, standalone (<workspace>/<module> for a workspace's)
  atelier login                 sign in to a host: approve the code on <host>/activate (--host <url>)
  atelier whoami                who this machine acts as, on which host (--sessions, --grants)
  atelier logout                sign out of a host
  atelier connect               this machine connected to your own 1:1's computer, on a sign-in of its own where the host has a machines' door: at a terminal it asks what it gives first; your agent may ask to read a folder, you answer there or on your Profile page
  atelier connect again         when the system's key changed: typed by you at a terminal, it asks you to confirm, then nothing is left allowed
  atelier connect status|off    connected or not, what is allowed, whether it stays connected, the last things done · off: the line ends
  atelier connect forget <folder>   a folder allowed here is allowed no more
  atelier connect run off       commands here switched off at once, a command running ended
  atelier connect verbs on      atelier here goes through this computer's line to your own computer, as you (off: no longer)
  atelier connect tunnel on     ssh between this computer and your own may go through a private network the two share (off: no longer)
  atelier connect stay on|off|status   this computer connected without a window each time you log in (macOS, Windows), no longer, or whether it is
  atelier connect key [again]  this computer's own key and the system's key it took, by their fingerprints · again: a new one, typed by you at a terminal, and your computer asks you to approve this computer again
  atelier connect logout        this computer's own sign-in signed out and its line closed; atelier login's is untouched
  atelier ask "<question>"      a program here asks your agent a question and prints its answer, while atelier connect holds this computer's line and gives it at Run as me
  atelier tell "<words>"        a program here hands your agent a result, the same way, and waits for no answer
  atelier prompt "<words>"      a program here prompts your agent as you, to work on this computer among other things, and prints its final text; the words on its input where none are given; only while your agent is given this whole computer in the Atelier app, unless you turned prompts off there
  atelier ssh-proxy [room]      a stream to your own 1:1's computer, or to the computer of a room you are in by its label (atelier computers), its input and output this program's, while atelier connect holds this computer's line: what ssh -o ProxyCommand="atelier ssh-proxy" runs
  atelier ssh [room] [-- command…]   a shell in your own 1:1's computer, or in a room's, or a command run there, its exit code kept: the system's ssh through that stream, while atelier connect holds this computer's line
  atelier ssh-config [room]     the block for ~/.ssh/config that lets ssh my.atelier, or ssh <room>.atelier, do the same; prints it, writes nothing (--tunnel: ssh my.atelier-vpn, through that private network)
  atelier computers             the computers you hold a grant on, which take atelier ssh, and each one's apps by the label clone takes (--own: your own one's name alone; --json: for a program); a verb given no computer takes your own, and own names it anywhere
  atelier create [name]         an app folder with its repository; the remote atelier to your own computer, in a sandbox to its computer (the push makes the app)
  atelier remote <computer>     point this module at a computer (--name <remote>: a second environment)
  atelier clone <app> [folder]  an app you may push, on your own computer (--computer: on another): its code from the host's git, never its data; the remote atelier set
  atelier push [remote] [commit]  make the app live: says where it goes, then a git push whose answer is printed as remote: lines (--dry-run: where, nothing pushed)
  atelier releases [-r remote]  what was live and when: pushes, restarts, config changes, data pushes and restores
  atelier logs [-f] [--since t] [-r remote]   the app's log: its output, its requests, the runtime's lines
  atelier ps [-r remote]        the live commit, awake or resting since when, the last request
  atelier restart [-r remote]   stop and start the app from the same commit (recorded)
  atelier run [-r remote] -- cmd   a command beside the live app, in its code, with its data/ and config (recorded)
  atelier config [set K=v… | set K | unset K…] [-r remote]   the app's settings and secrets; set K reads the value from your input; values never shown
  atelier data pull | push [-r remote]   the live data/ down into this folder (--yes over one that is there), or this folder's up (--confirm <app>, recorded)
  atelier data backups | restore <id> [-r remote]   the computer's backups of the live data/, or one put back in its place (--confirm <app>, recorded)
  atelier attach [c][/w]        a terminal into a workspace, your own computer's main when none is named: its shell, through the host (--watch: see only)
  atelier agent [c][/w]         the agents in a workspace; agent new <name> [--prompt file] [--here --description line]; agent primary <name>
  atelier agent share|unshare <name> [<chat>]   who may ask one of your agents: your 1:1 when no chat is named
  atelier agent rules <name> --prompt file   its prompt replaced · agent rm <name>: it is deleted
  atelier agents                every agent you have: your 1:1's primary or not, asked from where, its folder here
  atelier agent attach [c][/w]  your terminal in front of an agent's live session, you type into it (--watch: see only)
  atelier files push | pull | sync   a folder to and from a computer's drive: computer:/path (sync --up|--down|--both)
  atelier artifacts adopt <c>:/path   the artifacts moved onto a computer's drive become its chat's
  atelier apps adopt <c>:/path  the apps moved onto a computer's drive become its apps, pushed as its agent would
  atelier memory adopt <c>:/path  what an agent kept between sessions, moved onto a computer's drive, becomes its agent's
  atelier catalog               the host's catalog: the apps you may install, and where your own copy of each stands
  atelier catalog add [-r remote]   offer this app to the catalog (--description, --note): in at once, or waits for an operator
  atelier install <app>         an app of the catalog as your own copy on your own 1:1's computer, followed until live
  atelier add <git-url>         clone a module's repository into this instance
  atelier update [module]       pull it; every module with a remote when none is named
  atelier package <module>      cut a checked snapshot of a module into a collection
  atelier publish <collection>  move a collection somewhere others can add it from
  atelier list                  your collections and what they offer
  atelier --version             this program's version
  atelier --verbs               the verbs this copy knows, one a line
  atelier help                  this`;
/**
 * A word that is no verb is a module of this folder only when a module folder of that name is here (`<id>/`, or
 * `$<workspace>/<id>/` for `<workspace>/<id>`, holding a frontend.jsx, a backend.js or a module.json): the standalone
 * mode. Anything else is a mistyped verb: the usage, exit 2.
 */
async function isModuleHere(word) {
  const path = await import('node:path'), { isModuleDir } = await import('./discovery.js');
  if (!/^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)?$/.test(word)) return false;
  const [a, b] = word.split('/');
  const dirs = b ? [path.join(process.cwd(), `$${a}`, b), path.join(process.cwd(), a, b)] : [path.join(process.cwd(), a)];
  return dirs.some(isModuleDir);
}
/* Whether this copy holds a file of its own. */
const here = (file) => fs.existsSync(new URL(file, import.meta.url));
const SERVER = './server.js';
/* What a copy without the server says of a bare `atelier`, `start` or a verb whose file it lacks. */
const noInstance = (word) => `atelier: this copy of atelier works with a host from this computer and runs no instance on it${word === undefined ? '' : `, so "atelier ${word}" is not in it`}: atelier help lists what it holds`;
const OWN = ['help', '--version', '--verbs'];
const wordOfLine = (line) => /^ {2}atelier(?: ([a-z-][a-z-]*))?/.exec(line)?.[1];
/* The file a line of the usage needs: its verb's, agent.js for the agent's, the server's for the instance's and a module's; none for help and the flags. */
function fileOfLine(line) {
  const word = wordOfLine(line);
  return OWN.includes(word) ? null : word === 'agent' ? './agent.js' : VERBS.get(word) ?? SERVER;
}
/* The usage of this copy: the lines whose files it holds. */
const usageHere = () => USAGE.split('\n').filter((line, i) => { const file = fileOfLine(line); return i === 0 || file === null || here(file); }).join('\n');
/* The verbs of this copy, each once: the first word of each line of its usage. */
const verbsHere = () => [...new Set(usageHere().split('\n').slice(1).map(wordOfLine).filter(Boolean))];
if (process.env[APP_COMMAND_VARIABLE]) (await import('./connect-command.js')).keepAppCommand();
const word = process.argv[2];
const verb = VERBS.get(word);
const needs = word === undefined || word === 'start' ? SERVER : word === 'agent' ? AGENT.get(process.argv[3]) ?? './agent.js' : verb ?? SERVER;
if (word === '--version') {
  console.log((await import('./login-screen.js')).programVersion());
  process.exit(0);
} else if (word === '--verbs') {
  console.log(verbsHere().join('\n'));
  process.exit(0);
} else if (word === 'help' || word === '--help' || word === '-h') {
  console.log(usageHere());
  process.exit(0);
} else if (!here(needs)) {
  const known = word === undefined || word === 'start' || word === 'agent' || VERBS.has(word);
  console.error(known ? `\n${noInstance(word)}\n` : `\natelier: "${word}" is not a verb of this copy of atelier\n\n${usageHere()}\n`);
  process.exit(2);
} else if (word !== undefined && word !== 'start' && word !== 'agent' && !verb && !(await isModuleHere(word))) {
  console.error(`\natelier: "${word}" is not a verb${/^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)?$/.test(word) ? ', nor a module folder here' : ''}\n\n${USAGE}\n`);
  process.exit(2);
}
/* `--port n` after the word, as PORT for the server; any other word after it is refused (exit 2). */
function takePort(said) {
  const rest = process.argv.slice(3);
  const i = rest.indexOf('--port');
  if (i >= 0) {
    const n = Number(rest[i + 1]);
    if (!Number.isInteger(n) || n <= 0 || n > 65535) { console.error(`\natelier ${said}: --port takes a port number\n`); process.exit(2); }
    process.env.PORT = String(n);
    rest.splice(i, 2);
  }
  if (rest.length) { console.error(`\natelier ${said}: unknown ${rest.join(' ')} · atelier ${said} [--port n]\n`); process.exit(2); }
}
if (word === 'start') {
  // `atelier start [--port n]`: the instance in this folder. Same server as a bare `atelier`.
  takePort('start');
  process.argv.splice(2);
  await import('./server.js');
} else if (process.argv[2] === 'agent') {
  const sub = AGENT.get(process.argv[3]);
  if (sub === ATTACH) { process.argv.splice(2, 2); await import(sub); }   // agent attach reads its args from argv[2…]
  else if (sub) { process.argv.splice(2, 1); await import(sub); }   // agent share|unshare|rules|rm reads its sub-verb from argv[2]
  else { process.argv.splice(2, 1); await import('./agent.js'); }   // agent [target], agent new, agent primary
} else if (verb) {
  process.argv.splice(2, 1);   // the verb reads its args from argv[2…]
  await import(verb);
} else if (word !== undefined) {
  // `atelier <module> [--port n]`: the module was found in this folder, so this folder is the instance the server looks in
  takePort(word);
  process.argv.splice(3);
  process.env.ATELIER_ROOT ||= process.cwd();
  await import('./server.js');
} else {
  await import('./server.js');
}
