/* atelier connect · the machine's own ssh for one joining of its sealed line (core contract/machine-line.ts): the
 * system's ssh, found where its ssh-keygen is (connect-home.js toolOn), started as
 *
 *   ssh -F <config> -T atelier-line <the machine's id>
 *
 * with a config file and a known-hosts file of its own, written for that joining alone in a folder of its own under
 * atelier's state folder (line/<host>/), each readable by its user alone and removed when the joining ends:
 *
 *   known_hosts   one line, `atelier-line <the host key the vouch named>`, so ssh takes that key and no other
 *   config        the one Host it connects to, every setting below, nothing read from ~/.ssh, /etc/ssh or an agent
 *
 * The config (sshConfig): this computer's own key alone (IdentityFile, IdentitiesOnly, IdentityAgent none, no other way
 * to sign in; where the Atelier app keeps the key, IdentityFile names its public half and IdentityAgent the run's own
 * agent, connect-agent.js), its own known-hosts file and no other (GlobalKnownHostsFile to nowhere, StrictHostKeyChecking yes, the
 * key's alias and its one algorithm, nothing learned or written back), BatchMode, no forwarding of any kind, no
 * terminal, no escape character, no command of its own, ssh's signs of life as MACHINE_SSH says,
 * and as its ProxyCommand the relay of this joining's pipe (connect-pipe.js), run by this very node, handed the file of
 * this computer's sign-in or, where the app keeps that, the socket at which the run dials the pipe itself. ssh runs with no
 * environment of hers, so no agent's socket nor askpass reaches it. Paths go in quoted, `%` doubled so ssh expands
 * none, each as the ssh of this system reads it (sshWords), and a path ssh cannot be given whole is refused. Its one remote word is the machine's id (MACHINE_ID), which her
 * computer takes the machine by; it runs nothing of it.
 *
 * Inside the session the frames ride one JSON object a line each way (machine-line.js frameLine).
 *
 * Where `control` names a socket, in the run's own door folder, that ssh keeps its connection open to more sessions there
 * (ControlMaster), and `lane(word)` is one of them: `ssh -F <lane> -T atelier-line <word>` over that socket, with a config that
 * can make no connection of its own, so a lane rides this joining or nothing. The socket is a way into her computer as this
 * one: it is named to no other program. Windows' ssh has none, and no lane.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { credentialsDir } from './session.js';
import { stayName } from './connect-stay.js';
import { keyPlace } from './connect-key.js';
import { toolOn } from './connect-home.js';
import { lineSigninsPath } from './connect-signin.js';
import { RELAY } from './connect-pipe.js';
import { LINE_USER, MACHINE_SSH, frameLine } from './machine-line.js';
import { MACHINE_ID } from './machine.js';
import { outsideLine } from './terminal-select.js';
import { MACHINE_SSH_SAID_BYTES, SAID_HOST_CHARS } from './limits.js';

/* The name ssh knows her computer by, in the config and the known-hosts file alike. */
export const LINE_ALIAS = 'atelier-line';
const SSH = Object.freeze({ win32: 'ssh.exe', other: 'ssh' });

export const SSH_SAYS = Object.freeze({
  noRelay: 'the way to your computer\'s door could not be opened on this computer, so the sealed line was not opened.',
  noSsh: (system) => (system === 'win32'
    ? 'This computer has no ssh, the system\'s own tool its sealed line runs on, so it was not joined: switch on OpenSSH Client in Settings, under System, Optional features.'
    : 'This computer has no ssh in /usr/bin, where macOS keeps the system\'s own tool its sealed line runs on, so it was not joined.'),
  notAMachine: 'this computer\'s id is not one atelier makes, so the sealed line was not opened.',
  unsafe: (place) => `atelier's folder ${place} holds a character ssh cannot be given, so the sealed line was not opened.`,
  ended: (said) => `The sealed line to your computer ended${said ? `: ${said.replace(/\.+$/, '')}` : ''}. It is opened again at the next joining.`,
});

/* The folder of a host's joinings. */
export const linePlace = (host) => path.join(credentialsDir(), 'line', stayName(host));

const UNSAFE = /["'\r\n\0]/;
const LINE_END = 0x0a;
/* What ssh is written so that it expands none of it. */
const unexpanded = (text) => String(text).replaceAll('%', '%%');
const WORDS = Object.freeze({
  other: Object.freeze({ word: (w) => `'${unexpanded(w)}'`, place: (p) => `"${unexpanded(p)}"`, nowhere: '/dev/null' }),
  win32: Object.freeze({ word: (w) => `"${unexpanded(w).replace(/(\\*)("|$)/g, (_, slashes, quote) => slashes + slashes + (quote && '\\"'))}"`,
    place: (p) => `"${unexpanded(p).replaceAll('\\', '\\\\')}"`, nowhere: 'NUL' }),
});
/**
 * How the config of the ssh of `system` is written: → { word(w) a word of the ProxyCommand, place(p) a path in any other
 * setting, nowhere the system's empty file }. ssh hands a ProxyCommand to a shell, which reads single quotes; Windows' ssh
 * starts it with none, and the program started reads its own words out of double quotes, a backslash its own but before a
 * quote. Windows' ssh reads two backslashes of a path as one.
 */
export const sshWords = (system) => WORDS[system] ?? WORDS.other;

/**
 * The config of one joining: `identity` this computer's private key, or its public one with `agent`, the socket of the
 * agent that signs with the key, `knownHosts` its own file, `proxy` the words of the
 * relay's command, `control` the socket its connection is shared at (none: not shared),
 * `master` whether this ssh is the one that makes that connection, `system` whose ssh reads it. → its text.
 */
export function sshConfig({ identity, agent, knownHosts, proxy, control = null, master = true, system = process.platform }) {
  const { word, place, nowhere } = sshWords(system);
  return [
    `Host ${LINE_ALIAS}`,
    `  HostName ${LINE_ALIAS}`,
    `  User ${LINE_USER}`,
    `  ProxyCommand ${proxy.map(word).join(' ')}`,
    `  IdentityFile ${place(identity)}`,
    '  IdentitiesOnly yes',
    `  IdentityAgent ${agent ? place(agent) : 'none'}`,
    '  AddKeysToAgent no',
    '  PubkeyAuthentication yes',
    '  PreferredAuthentications publickey',
    '  PasswordAuthentication no',
    '  KbdInteractiveAuthentication no',
    '  HostbasedAuthentication no',
    '  GSSAPIAuthentication no',
    '  BatchMode yes',
    `  UserKnownHostsFile ${place(knownHosts)}`,
    `  GlobalKnownHostsFile ${nowhere}`,
    '  StrictHostKeyChecking yes',
    `  HostKeyAlias ${LINE_ALIAS}`,
    '  HostKeyAlgorithms ssh-ed25519',
    '  CheckHostIP no',
    '  UpdateHostKeys no',
    '  VerifyHostKeyDNS no',
    '  ForwardAgent no',
    '  ForwardX11 no',
    '  ClearAllForwardings yes',
    '  Tunnel no',
    '  RequestTTY no',
    '  EscapeChar none',
    '  PermitLocalCommand no',
    `  ControlMaster ${control && master ? 'yes' : 'no'}`,
    `  ControlPath ${control ? place(control) : 'none'}`,
    `  ServerAliveInterval ${MACHINE_SSH.aliveS}`,
    `  ServerAliveCountMax ${MACHINE_SSH.aliveCount}`,
    `  ConnectTimeout ${MACHINE_SSH.connectS}`,
    '  LogLevel ERROR',
    '',
  ].join('\n');
}

/* ssh's own arguments: its config, no terminal, the one host, and the one word her computer reads: the machine's id, or a lane's (machine-session.js laneWord). */
export const sshArgs = (config, word) => ['-F', config, '-T', LINE_ALIAS, word];
/* The ProxyCommand of a lane, which connects nowhere. */
const NO_ROAD = Object.freeze(['false']);

/* The lines of `input` as they come, until one is longer than `most` bytes, where the reading ends and `input` with it. */
async function* linesWithin(input, most) {
  let held = Buffer.alloc(0);
  for await (const chunk of input) {
    held = Buffer.concat([held, chunk]);
    for (let nl = held.indexOf(LINE_END); nl >= 0 && nl <= most; nl = held.indexOf(LINE_END)) {
      yield held.subarray(0, nl).toString('utf8');
      held = held.subarray(nl + 1);
    }
    if (held.length > most) return;
  }
}

/* What Windows itself says to every program of every account, and its ssh does not start without. */
const WINDOWS_SAYS = Object.freeze(['SystemRoot', 'windir', 'SystemDrive', 'ProgramData', 'ComSpec', 'PATHEXT']);
/* The environment ssh runs with: none of hers, only what the system needs to start a program. */
export const sshEnv = (env, system) => (system === 'win32' ? Object.fromEntries(WINDOWS_SAYS.filter((name) => env[name] !== undefined).map((name) => [name, env[name]])) : {});

/**
 * The joining `joining` of `host`'s door at `door` opened for the machine `machine` (its id), sealed by ssh against `hostKey` alone (the vouched key in its
 * one form): `env` the environment ssh is found in, `system` the platform, `node` the node the relay runs on, `own` what
 * stands for the key's file and the sign-in's where the app keeps them ({ identity, agent, relay }: the key's public half,
 * the agent's socket, the relay's words), `frameBytes` the longest one frame may be, a longer one ending the frames (none said: no bound), `control` the socket its lanes go over (none: no lane). → { why }
 * when it was not started, else { frames, send(obj), end(), ended, lane(word) }: each frame of her computer as it comes, an answer
 * or her word sent up, the joining ended (ssh stopped, its files removed), and a promise of { code, said } once ssh ended;
 * `lane(word)` starts one lane, → its ssh, its input and output the lane's, which the caller ends; null where there is none.
 */
export function sealedJoining({ host, door, joining, machine, hostKey, env, system, node = process.execPath, own = null, frameBytes = Infinity, control = null }) {
  if (typeof machine !== 'string' || !MACHINE_ID.test(machine)) return { why: SSH_SAYS.notAMachine };
  const ssh = toolOn(env, system, SSH);
  if (!ssh) return { why: SSH_SAYS.noSsh(system) };
  const identity = own?.identity ?? keyPlace(host).file, relay = own?.relay ?? [lineSigninsPath(), host, door, joining], base = linePlace(host);
  for (const place of [identity, own?.agent ?? '', base, node, RELAY, control ?? '', ...relay]) if (UNSAFE.test(place)) return { why: SSH_SAYS.unsafe(place) };
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  const dir = fs.mkdtempSync(path.join(base, 'jn-'));
  const knownHosts = path.join(dir, 'known_hosts'), config = path.join(dir, 'config'), laneConfig = path.join(dir, 'lane');
  fs.writeFileSync(knownHosts, `${LINE_ALIAS} ${hostKey}\n`, { mode: 0o600 });
  const set = { identity, agent: own?.agent, knownHosts, control, system };
  fs.writeFileSync(config, sshConfig({ ...set, proxy: [node, RELAY, ...relay] }), { mode: 0o600 });
  if (control) fs.writeFileSync(laneConfig, sshConfig({ ...set, proxy: NO_ROAD, master: false }), { mode: 0o600 });
  const child = spawn(ssh, sshArgs(config, machine), { env: sshEnv(env, system), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  let said = '';
  child.stderr.on('data', (d) => { if (said.length < MACHINE_SSH_SAID_BYTES) said += d.toString('utf8').slice(0, MACHINE_SSH_SAID_BYTES - said.length); });
  child.stdin.on('error', () => {});
  const gone = () => fs.rmSync(dir, { recursive: true, force: true });
  const ended = new Promise((done) => {
    child.on('error', () => { gone(); done({ code: 1, said: null }); });
    child.on('close', (code) => { gone(); done({ code, said: outsideLine(said.split('\n').find((l) => l.trim()) ?? '', SAID_HOST_CHARS) || null }); });
  });
  async function* frames() {
    for await (const line of Number.isFinite(frameBytes) ? linesWithin(child.stdout, frameBytes) : readline.createInterface({ input: child.stdout, crlfDelay: Infinity })) {
      let f = null;
      try { f = JSON.parse(line); } catch {}
      if (f && typeof f === 'object' && !Array.isArray(f)) yield f;
    }
  }
  return {
    frames: frames(),
    send: (obj) => { if (child.stdin.writable) child.stdin.write(frameLine(obj)); },
    end: () => { child.stdin.end(); if (child.exitCode === null && child.signalCode === null) child.kill(); return ended; },
    ended,
    lane: control ? (word) => spawn(ssh, sshArgs(laneConfig, word), { env: sshEnv(env, system), stdio: ['pipe', 'pipe', 'ignore'] }) : null,
  };
}
