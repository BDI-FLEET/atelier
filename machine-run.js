/* atelier · a command the agent of her own 1:1 asks to run on her own machine, in the contract's own words.
 *
 * The CLI cannot import the core, so this file carries its copy of the core's contract/machine-run.ts: the programs
 * never run and those always asked, by system; the programs asked by what they are told; the shell a command runs in;
 * the program's own places; the programs that only read (READS); how a command is classed (runClass), whether it only
 * reads (readsOnly) and what it is given, unasked at her level or on her press (runGiven, EVERYTHING_RUNS); the sentences
 * said of a refusal, an ask, a level and a run; and the digest her press names (runDigest). The rule in one sentence:
 * below the highest level what runs without her press only reads; at the highest level it may also change files in the
 * folders she gave; nothing reaches the internet without her press for that command. The function is a help, not a wall: a text check cannot see every way a shell
 * reads a line, and only the system's own wall around a command (machine-wall.js) holds one that slipped through it.
 * test/machine-run.test.js holds each copy to the contract's values, and the core's contract/machine-atelier.test.ts to
 * the contract itself.
 *
 * Kept free of packages (node builtins and machine.js).
 */
import crypto from 'node:crypto';
import { folderPath, neverAllowed, UNSEEN, RUN_PROGRAM as PROGRAM, RUN_WORD as PLAIN } from './machine.js';

/* The groups of programs never run, whatever she answers: acting as the computer's administrator, reaching her passwords
 * and keys, changing what starts by itself, changing the computer's protection, power or system settings, acting in her
 * apps, her screen or her clipboard. */
export const REFUSED_GROUPS = Object.freeze(['admin', 'passwords', 'startup', 'settings', 'scripting']);
/* Why a command is refused before any ask, each with its sentence (RUN_REFUSED_SAYS). */
export const RUN_REFUSED_WHYS = Object.freeze(['system', 'empty', 'size', 'unseen', 'folder', ...REFUSED_GROUPS, 'wide', 'apps', 'hidden', 'own', 'walled']);

/* The programs never run, by system and group, matched against every word of the line, wherever it stands and however it
 * is reached, case folded. */
export const REFUSED = Object.freeze({
  darwin: Object.freeze({
    admin: Object.freeze(['sudo', 'su', 'doas', 'visudo', 'dscl', 'dseditgroup', 'sysadminctl']),
    passwords: Object.freeze(['security']),
    startup: Object.freeze(['launchctl', 'launchd', 'crontab']),
    settings: Object.freeze(['tccutil', 'pmset', 'systemsetup', 'nvram', 'csrutil', 'spctl', 'fdesetup', 'kmutil', 'kextload']),
    scripting: Object.freeze(['osascript', 'osacompile', 'shortcuts', 'automator', 'screencapture', 'pbcopy', 'pbpaste']),
  }),
});
/* The programs asked and never allowed as a kind, by system and why, matched as the line's program, case folded: at every
 * level, but a group of EVERYTHING_RUNS at `everything`. `deletes` deletes, wipes or replaces files or disks, or makes a
 * second name for a file; `writes` only creates or changes files. */
export const ALWAYS_ASKS = Object.freeze({
  darwin: Object.freeze({
    deletes: Object.freeze(['rm', 'rmdir', 'unlink', 'ln', 'dd', 'shred', 'srm', 'truncate', 'diskutil', 'hdiutil', 'tmutil']),
    writes: Object.freeze(['mv', 'cp', 'tee', 'ditto', 'install', 'chmod', 'chown', 'chgrp', 'chflags', 'xattr', 'touch', 'mkdir', 'sed', 'tar', 'zip', 'unzip', 'gzip', 'gunzip', 'bzip2',
      'bunzip2', 'xz', 'unxz']),
    sends: Object.freeze(['curl', 'wget', 'ssh', 'scp', 'sftp', 'rsync', 'nc', 'ncat', 'netcat', 'telnet', 'ftp', 'tftp', 'open', 'mail', 'mailx', 'sendmail', 'socat', 'aria2c',
      'ping', 'dig', 'nslookup', 'host', 'whois', 'traceroute', 'networkquality']),
    installs: Object.freeze(['brew', 'npm', 'npx', 'pnpm', 'yarn', 'pip', 'pip3', 'pipx', 'gem', 'cargo', 'go', 'uv', 'uvx', 'softwareupdate', 'installer', 'port', 'mas', 'conda', 'bundle', 'composer']),
    script: Object.freeze(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'csh', 'tcsh', 'python', 'python3', 'node', 'ruby', 'perl', 'php', 'lua', 'tclsh', 'awk', 'gawk', 'swift', 'deno', 'bun',
      'pwsh', 'irb', 'jshell', 'java', 'rscript', 'julia', 'expect', 'vi', 'vim', 'nvim', 'emacs', 'ed', 'ex', 'make', 'xcodebuild', 'sqlite3']),
    claude: Object.freeze(['claude']),
    runsAnother: Object.freeze(['env', 'exec', 'command', 'builtin', 'eval', 'source', 'xargs', 'nohup', 'nice', 'time', 'timeout', 'caffeinate', 'watch', 'script', 'arch', 'sandbox-exec', 'parallel', 'stdbuf',
      'screen', 'tmux', 'xcrun', 'ssh-agent']),
    changes: Object.freeze(['defaults', 'networksetup', 'scutil', 'shutdown', 'reboot', 'halt', 'kill', 'killall', 'pkill', 'renice']),
  }),
});
/* The groups of ALWAYS_ASKS that run without her press at `everything` in force, given the folder they run in for writing
 * (runGiven). A line whose program is of one of them, but that names after it a program of another group or a word
 * ASKED_BY_WORD asks by for another group, is asked by that group (runClass). What a script file does is not read. */
export const EVERYTHING_RUNS = Object.freeze(['writes', 'script', 'runsAnother']);
/* Why a command still asks at the level `unwalled`, where every other runs unasked outside every wall: it deletes,
 * changes the system or starts Claude, or its line hides what it runs from the class. */
export const UNWALLED_ASKS = Object.freeze(['deletes', 'changes', 'claude', 'signs', 'env', 'path']);
/* A program that asks by what it is told, by system: `words`, a word anywhere after it that makes it ask, by why. */
export const ASKED_BY_WORD = Object.freeze({
  darwin: Object.freeze({
    find: Object.freeze({ words: Object.freeze({ deletes: Object.freeze(['-delete', '-fprint', '-fprint0', '-fprintf', '-fls']), runsAnother: Object.freeze(['-exec', '-execdir', '-ok', '-okdir']) }) }),
    man: Object.freeze({ words: Object.freeze({ runsAnother: Object.freeze(['-P', '--pager', '-H', '--html']) }) }),
    git: Object.freeze({ words: Object.freeze({ deletes: Object.freeze(['clean', 'rm', 'reset', 'restore', 'checkout', 'switch', 'stash', 'rebase', 'prune', 'gc', 'filter-branch', '--force', '-f', '-D']) }) }),
  }),
});
/* The programs that cannot do their work inside the wall on her computer, by system, matched as the line's program, case
 * folded, by its name and by its name without a version, read before ALWAYS_ASKS: refused before any ask whatever her
 * level (`walled`). `null`, the program whole: git, which keeps its work in `.git`, a hidden name the wall denies, and
 * every installer that is never the system's own program, which the wall cannot start; a list, the program only where its
 * first word is one of them: pip3 install, which fetches what it installs from the internet, which only a command that
 * sends is given. */
export const WALL_CANNOT = Object.freeze({
  darwin: Object.freeze({ git: null, pip3: Object.freeze(['install']), brew: null, npm: null, npx: null, pnpm: null, yarn: null, pipx: null, cargo: null, go: null, uv: null,
    uvx: null, port: null, mas: null, conda: null, composer: null }),
});
/* The programs that only read and print, by system, matched as a plain kind's program, case folded: a plain kind of one,
 * in a working folder she gave, runs without asking at every level (readsOnly). Admitted only where it is the system's
 * own program, not a script nor a stand-in for a developer tool, and none of its options or words writes a file, starts
 * another program, reaches the network or changes a setting, or every one that does is a word of its own that
 * ASKED_BY_WORD asks by. A program in doubt is left out, and so asks. */
export const READS = Object.freeze({
  darwin: Object.freeze(['ls', 'cat', 'head', 'tail', 'wc', 'stat', 'du', 'df', 'pwd', 'whoami', 'basename', 'dirname', 'realpath', 'readlink', 'cut', 'tr', 'nl', 'column', 'cmp',
    'grep', 'egrep', 'fgrep', 'find', 'which', 'uname', 'sw_vers', 'md5', 'hexdump']),
});
/* The shell a command's line is run in, by system, the line as its last word: one that reads none of her own startup files. */
export const RUN_SHELL = Object.freeze({ darwin: Object.freeze(['/bin/sh', '-c']) });
/* The program's own places, by system, in folderPath's form, beside any the machine knows of itself. */
export const RUN_OWN_PLACES = Object.freeze({ darwin: Object.freeze(['~/.atelier', '~/.config/atelier']) });

/* A sign that joins commands, hides a word, redirects, expands or names a place inside a word, at which a line is cut into the words the refused scan reads. */
const CUT_AT = /[\s|;&<>()`$={}[\],:]+/;
const hasOwn = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
/* A system's own entry of a table by system, or undefined for a system it has none for, never another's. */
const tableOf = (table, system) => (hasOwn(table, system) ? table[system] : undefined);

/* A path's names from the root, the home folder's names first for a path from it (`~` where the home folder is not known); null for no path. */
function wholeOf(path, home) {
  const form = folderPath(path);
  if (form === null) return null;
  const homeForm = home === undefined ? null : folderPath(home);
  const homeNames = homeForm !== null && homeForm.startsWith('/') ? ['/', ...homeForm.split('/').filter(Boolean)] : ['~'];
  if (form.startsWith('/')) return ['/', ...form.split('/').filter(Boolean)];
  if (/^[A-Za-z]:\//.test(form)) return form.split('/').filter(Boolean);
  return form === '~' ? homeNames : [...homeNames, ...form.split('/')];
}
/* A word's names from the root as a shell would walk them before any link: from the root, from the home folder, or from
 * the working folder (null where there is none), each `..` a step up, never above its start. */
function walked(word, cwd, home) {
  const parts = word.split('/'), from = word.startsWith('/') ? ['/'] : parts[0] === '~' ? [...home] : cwd ? [...cwd] : null;
  if (from === null) return null;
  for (const part of word.startsWith('/') || parts[0] === '~' ? parts.slice(1) : parts)
    if (part === '..') { if (from.length > 1) from.pop(); }
    else if (part !== '' && part !== '.') from.push(part);
  return from;
}
/* Names from the root as a path in folderPath's form: from the root, or from the home folder where they start at `~`. */
const pathOf = (names) => (names[0] === '/' ? `/${names.slice(1).join('/')}` : names[0] === '~' ? (names.length > 1 ? names.slice(1).join('/') : '~') : names.join('/'));
/* A program's name and, where it ends in a version (`python3.11`, `pip3.12`), its name without it. */
const namesOfProgram = (name) => { const bare = name.replace(/[\d.]+$/, ''); return bare && bare !== name ? [name, bare] : [name]; };
/* Whether names are a place's or inside it, case as written or folded. */
const within = (names, place, fold) =>
  names.length >= place.length && place.every((p, i) => (fold ? p.toLowerCase() === names[i].toLowerCase() : p === names[i]));

/**
 * How a command is classed on her machine, before anything runs, as the contract's runClass: refused ({ refused, word? }),
 * always asked ({ asks }) or a plain kind ({ kind }). `at` = { system, home?, given, folder, own?, most, unwalled? }:
 * `unwalled`, that it would run at the level `unwalled`, where WALL_CANNOT is not read; `whole`, that her whole computer
 * is given at that level: its working folder is any folder there, and a hidden name or a place never allowed is no
 * refusal, nor is a program of REFUSED. Atelier's own places stay refused.
 */
export function runClass(command, at) {
  const refused = tableOf(REFUSED, at.system), asks = tableOf(ALWAYS_ASKS, at.system), byWord = tableOf(ASKED_BY_WORD, at.system), ownPlaces = tableOf(RUN_OWN_PLACES, at.system);
  const cannot = tableOf(WALL_CANNOT, at.system);
  if (!refused || !asks || !byWord || !ownPlaces || !cannot) return { refused: 'system' };
  const system = at.system, home = at.home;
  if (typeof command !== 'string' || !command.trim()) return { refused: 'empty' };
  if (command.length > at.most) return { refused: 'size' };
  if (UNSEEN.test(command)) return { refused: 'unseen' };
  const whole = at.whole === true;
  const given = at.given.map((g) => wholeOf(g, home)).filter((g) => g !== null);
  const cwd = at.folder === null ? null : folderPath(at.folder), cwdNames = cwd === null ? null : wholeOf(cwd, home);
  if (at.folder !== null && (cwd === null || cwdNames === null || (!whole && (neverAllowed(cwd, system, home) || !given.some((g) => within(cwdNames, g, false)))))) return { refused: 'folder' };

  const words = command.replace(/['"\\]/g, '').split(CUT_AT).filter(Boolean);
  for (const word of whole ? [] : words)
    for (const name of namesOfProgram((word.split('/').at(-1) ?? '').toLowerCase())) {
      const group = REFUSED_GROUPS.find((g) => refused[g].includes(name));
      if (group) return { refused: group, word: name };
    }
  const homeNames = wholeOf('~', home) ?? ['~'];
  const own = [...ownPlaces, ...at.own ?? []].map((p) => wholeOf(p, home)).filter((p) => p !== null);
  for (const word of words) {
    const names = walked(word, cwdNames, homeNames);
    if (names && own.some((o) => within(names, o, true))) return { refused: 'own' };
    if (whole) continue;
    if (word.split('/').some((n) => n.startsWith('.') && n !== '.' && n !== '..')) return { refused: 'hidden' };
    const never = names === null ? null : neverAllowed(pathOf(names), system, home);
    if (never) return { refused: never };
  }

  const line = command.trim().split(/ +/);
  if (!line.every((w) => PLAIN.test(w))) return { asks: 'signs' };
  const [first, ...rest] = line;
  if (first.includes('=')) return { asks: 'env' };
  if (first.includes('/') || !PROGRAM.test(first)) return { asks: 'path' };
  const program = first.toLowerCase(), named = namesOfProgram(program);
  const walled = at.unwalled === true || whole ? undefined : named.find((n) => hasOwn(cannot, n) && (cannot[n] === null || cannot[n].includes(rest[0])));
  if (walled !== undefined) return { refused: 'walled', word: walled };
  for (const [why, list] of Object.entries(asks)) if (named.some((n) => list.includes(n))) return { asks: laterAsks(why, rest, asks, byWord) };
  const ruled = named.find((n) => hasOwn(byWord, n));
  if (ruled !== undefined) {
    for (const [why, list] of Object.entries(byWord[ruled].words)) if (rest.some((w) => list.includes(w))) return { asks: laterAsks(why, rest, asks, byWord) };
  }
  const isGiven = (word) => {
    const flag = word.startsWith('-'), value = flag ? (word.includes('=') ? word.slice(word.indexOf('=') + 1) : /[/~]/.test(word) ? null : '') : word;
    if (value === null) return false;
    if (value.startsWith('~') && value !== '~' && !value.startsWith('~/')) return false;
    if (!value.includes('/') && value !== '..' && !value.startsWith('~')) return true;
    const absolute = value.startsWith('/') || value.startsWith('~');
    if (!absolute && cwd === null) return false;
    const names = wholeOf(absolute ? value : `${cwd}/${value}`, home);
    return names !== null && given.some((g) => within(names, g, false));
  };
  if (!rest.every(isGiven)) return { asks: 'notGiven' };
  return { kind: rest.length ? `${program} ${rest[0]}` : program };
}

/* Why a line asks whose program asks by `why`: `why` itself, but for a group of EVERYTHING_RUNS whose later words `rest`,
 * cut at every sign and named by the last name of a path, case folded, with or without a version, name a program of
 * another group of `asks`, or hold a word `byWord` asks by for another group beside its program's name: that group. */
function laterAsks(why, rest, asks, byWord) {
  if (!EVERYTHING_RUNS.includes(why)) return why;
  const names = rest.flatMap((w) => w.split(CUT_AT)).filter(Boolean).flatMap((w) => namesOfProgram((w.split('/').at(-1) ?? '').toLowerCase()));
  for (const [other, list] of Object.entries(asks)) if (!EVERYTHING_RUNS.includes(other) && names.some((n) => list.includes(n))) return other;
  for (const [program, rule] of Object.entries(byWord)) {
    if (!names.includes(program)) continue;
    for (const [other, list] of Object.entries(rule.words)) if (!EVERYTHING_RUNS.includes(other) && rest.some((w) => list.includes(w))) return other;
  }
  return why;
}

/* Whether a classed command only reads: a plain kind whose program is in READS for the machine's system, run in a
 * working folder she gave (never the machine's own empty folder). */
export const readsOnly = (c, at) => !!c && typeof c.kind === 'string' && at.folder !== null && (tableOf(READS, at.system) ?? []).includes(c.kind.split(' ')[0]);

/**
 * What a classed command is given on her machine, where its own word counts, as the contract's runGiven: null, asked (or
 * refused); else { write, network }. `g` = { pressed, level, kinds, reads, writes, network }: on her press, run, given
 * write, and the network only for a command that sends where the wall given the network holds and her computer knows it
 * (`writes`); without it, at `everything` a plain kind writing nowhere and a command of EVERYTHING_RUNS given write where
 * her computer knows it, at `kind` a kind she allowed always, and at every level a read where her computer knows it.
 * Nothing is given the network without her press, but at `unwalled`: there alone a command runs outside every wall
 * ({ write, network, unwalled: true }, the one place that says so), on her press, and without it any but one of
 * UNWALLED_ASKS, or, where her whole computer is given (`g.whole`), every command.
 */
export function runGiven(c, at, g) {
  if (!c || typeof c.refused === 'string') return null;
  const write = at.folder !== null, kind = typeof c.kind === 'string';
  if (g.level === 'unwalled') return g.whole === true || g.pressed || kind || !UNWALLED_ASKS.includes(c.asks) ? { write, network: true, unwalled: true } : null;
  if (g.pressed) return { write, network: c.asks === 'sends' && g.writes === true && g.network === true };
  if (g.level === 'everything' && kind) return { write: false, network: false };
  if (g.level === 'everything' && typeof c.asks === 'string' && g.writes === true && EVERYTHING_RUNS.includes(c.asks)) return { write, network: false };
  if (g.level === 'kind' && kind && g.kinds.includes(c.kind)) return { write: false, network: false };
  if (g.reads === true && readsOnly(c, at)) return { write: false, network: false };
  return null;
}

/* The sentence the agent is told where a command is refused before any ask, which it passes on to her; for a refused program, its name. */
export const RUN_REFUSED_SAYS = Object.freeze({
  system: () => 'commands are not offered on this system yet',
  empty: () => 'a command is one line of words, and none was given',
  size: () => 'the command is longer than her machine takes: ask for a shorter one',
  unseen: () => 'the command holds a character a screen hides or reorders, so she could not read it as it would run',
  folder: () => 'a command runs in a folder she gave on that computer, or in none',
  admin: (word) => `${word} is never run there: it acts as the computer's administrator`,
  passwords: (word) => `${word} is never run there: it reaches her passwords and keys`,
  startup: (word) => `${word} is never run there: it changes what starts by itself on her computer`,
  settings: (word) => `${word} is never run there: it changes her computer's protection, power or system settings`,
  scripting: (word) => `${word} is never run there: it acts in her apps, her screen or her clipboard, which commands do not reach`,
  wide: () => 'the command names a place too wide to reach: name the one folder inside it that you need',
  apps: () => 'the command names where apps keep sign-ins, browsers, mail, messages and passwords, which no command reaches',
  hidden: () => 'the command names a hidden place, a name beginning with a dot, where keys and sign-ins are kept, which no command reaches',
  own: () => "the command names the atelier program's own files, which no command reaches",
  walled: (word) => `${word} cannot do its work inside the wall on her computer: a task for a new Claude Code session there can, where she switched tasks on; tell her so`,
});
/* The sentence of a refused command. */
export const runRefusedSaid = (c) => RUN_REFUSED_SAYS[c.refused](c.word ?? '');
/* What her request card and the agent say of a command always asked, after the command itself. */
export const RUN_ASKS_SAID = Object.freeze({
  deletes: 'deletes, overwrites or changes files: always asked',
  writes: 'creates or changes files: asked unless you chose Run without asking',
  sends: 'can reach the internet, to download or to send: always asked',
  installs: 'installs software: always asked',
  script: 'runs a script, a shell or an interpreter: asked unless you chose Run without asking',
  claude: 'starts Claude: always asked',
  runsAnother: 'runs another program: asked unless you chose Run without asking',
  changes: 'may change your files, your settings or what runs: always asked',
  notGiven: 'names a place you did not give: always asked',
  signs: 'joins commands or hides words in signs: always asked',
  env: 'sets what the program runs with: always asked',
  path: 'runs a program by its path or by a name in other letters: always asked',
});
/* What is said of a run beside a refusal before any ask, each one sentence: to the agent, which passes it on to her, and,
 * for a press the machine does not obey, in her computer's log. */
export const RUN_SAYS = Object.freeze({
  off: 'commands are off on that computer: she switches them on there, where atelier connect runs, by typing its name; tell her so, with no link',
  onlyPrimary: 'only the main agent of her own chat runs commands on her computer',
  noWarrant: 'a command is asked only on a message of hers in her own chat sent a short time ago: ask her first',
  busy: 'another act is running on that computer: wait until it ends, then ask',
  tooMany: 'too many commands were asked in the last hour: no more until an hour has passed since the first of them',
  asked: 'a request waits on that computer or on her Profile page, under Connected computers: tell her so, with no link',
  unanswered: 'no answer came in time, so it did not run: ask again only if she asks again',
  declined: 'she chose not to run it',
  stopped: 'it was stopped before it ended',
  timeout: 'it ran out of its time and was ended',
  cut: 'what it printed was longer than an answer holds, and the rest was cut',
  alwaysAsks: 'that command is always asked, so it is allowed once or not at all, never as a kind',
  noWall: "commands do not run on that computer: it cannot keep a command away from her passwords, keys and atelier's own files; tell her so, with no link",
  raise: 'her page only lowers how much runs without asking: she raises it on that computer',
  otherCommand: 'that press names another command than the one this machine showed',
  notWaiting: 'that request is not waiting on this machine',
  notHere: "her computer does not take this machine's own word for a run: a command is allowed once, on her Profile page",
});
/* Her level as she reads it, wherever it is chosen or said (RUN_LEVELS), and the line said under the highest. */
export const RUN_LEVEL_SAID = Object.freeze({ ask: 'Ask me first', kind: 'Run the commands I allowed', everything: 'Run without asking', unwalled: 'Run as me, with no wall' });
export const RUN_TOP_STILL_ASKS = 'Commands that delete, change the system, or reach the internet still ask you each time.';
/* The line said under the level `unwalled` wherever it is chosen or said, and what it means. */
export const RUN_UNWALLED_STILL_ASKS = 'Commands that delete or change the system still ask you each time.';
export const RUN_UNWALLED_MEANS = "At Run as me, with no wall, a command runs as you on this computer, with your own tools and logins, and nothing stands between it and your files, keys and logged-in sessions: git, installs and downloads work. The administrator's tools, the password tools, the system's settings and the scripting of other apps are refused by their names alone, not by a wall, so a script can still do what a refused program would.";
/* What her agent is told of what this program says it cannot do here (machine.js MACHINE_CANNOTS), the same sentence as an ask refused there. */
export const MACHINE_CANNOT_SAYS = Object.freeze({ run: RUN_SAYS.noWall });

const sha256Hex = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
/* The digest of a run ask her press names: sha256 of `machine-run`, the ask's id, its working folder in its one form or
 * nothing for the machine's own, and the command, a line break between each; null for a folder that names none. */
export const runDigest = (ask, folder, command) => {
  const at = folder === null ? '' : folderPath(folder);
  return at === null ? null : sha256Hex(`machine-run\n${ask}\n${at}\n${command}`);
};

/* The digest of a kind she allowed always: sha256 of `machine-kind`, a line break and the kind; what her page's Remove
 * names, compared with the digest of each kind kept here. */
export const runKindDigest = (kind) => sha256Hex(`machine-kind\n${kind}`);

/* What her card, her dialog and her terminal say of a command asked in a folder she gave: run on her answer, it may change
 * files there, and nothing outside it; and of a command that sends, that her answer gives it the internet, or, where the
 * wall given the network does not hold here, that it runs without it. */
export const RUN_MAY_CHANGE = 'If you let it run now, it may change files in that folder, and nothing outside it.';
/* What her card, her terminal and the machine's dialog say under a command asked at the level `unwalled`, in place of the lines above. */
export const RUN_AS_HER = 'If you let it run now, it runs as you on this computer, with no wall: it can reach your files, keys and logins.';
export const RUN_MAY_SEND = 'This command can reach the internet, so it can send out what it reads in this folder.';
export const RUN_NO_NETWORK = 'This computer cannot give a command the internet and still keep it away from what runs on this computer, so it runs without the internet.';

/* How a command ended: it exited by itself, it was stopped, or it ran out of its time. */
export const RUN_ENDS = Object.freeze(['exit', 'stopped', 'timeout']);
