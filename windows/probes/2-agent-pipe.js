/* Probe 2: whether the system's ssh.exe goes to an agent on a named pipe of our own. The pipe is a listener that holds no
 * key and keeps each request it is sent; the peer is the system's sshd on 127.0.0.1, with a config and a host key made for
 * this probe alone, started as this user and, where that does not get ssh as far as signing in, as the system. */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { code, oneLine, powershell, probe, run, systemFile, table, unknown } from '../findings.js';

const LOOPBACK = '127.0.0.1', PEER_MS = 20_000, FEATURE_MS = 4 * 60_000, LAST_LINES = 3;
/* The agent protocol: the list asked for and an empty one given, everything else refused. */
const LIST = 11, EMPTY_LIST = Buffer.from([0, 0, 0, 5, 12, 0, 0, 0, 0]), REFUSED = Buffer.from([0, 0, 0, 1, 5]);
const SIGNING_IN = /SSH2_MSG_SERVICE_ACCEPT received|Authentications that can continue/;
const SYSTEM = '*S-1-5-18', ADMINISTRATORS = '*S-1-5-32-544';

/* How the pipe's name is given to ssh: [the way, the words added to the command, the line added to the config]. */
const SPELLINGS = [
  ['-o, as it is', (pipe) => ['-o', `IdentityAgent=\\\\.\\pipe\\${pipe}`], () => ''],
  ['config, double-quoted, as the program writes it', () => [], (pipe) => `IdentityAgent "\\\\.\\pipe\\${pipe}"`],
  ['config, double-quoted, each backslash doubled', () => [], (pipe) => `IdentityAgent "\\\\\\\\.\\\\pipe\\\\${pipe}"`],
  ['config, double-quoted, forward slashes', () => [], (pipe) => `IdentityAgent "//./pipe/${pipe}"`],
];

const freePort = () => new Promise((ok, no) => {
  const s = net.createServer().once('error', no).listen(0, LOOPBACK, () => { const { port } = s.address(); s.close(() => ok(port)); });
});
const greets = (port) => new Promise((done) => {
  const c = net.connect(port, LOOPBACK), end = (v) => { c.destroy(); done(v); };
  c.setTimeout(3000, () => end(false));
  c.on('error', () => end(false)).once('data', (d) => end(d.toString('latin1').startsWith('SSH-')));
});
async function standing(port) {
  for (const until = Date.now() + PEER_MS; Date.now() < until; await wait(500)) if (await greets(port)) return true;
  return false;
}

/* A pipe of its own that keeps what it is sent: → { pipe, connections, requests, close() }. */
async function listener() {
  const heard = { pipe: `atelier-probe-${crypto.randomBytes(8).toString('hex')}`, connections: 0, requests: [] };
  const server = net.createServer((c) => {
    heard.connections += 1;
    let held = Buffer.alloc(0);
    c.on('error', () => {});
    c.on('data', (d) => {
      held = Buffer.concat([held, d]);
      while (held.length >= 4 && held.length >= 4 + held.readUInt32BE(0)) {
        const message = held.subarray(4, 4 + held.readUInt32BE(0));
        held = held.subarray(4 + message.length);
        heard.requests.push({ type: message[0] ?? null, firstBytes: message.subarray(0, 48).toString('hex') });
        c.write(message[0] === LIST ? EMPTY_LIST : REFUSED);
      }
    });
  });
  await new Promise((ok, no) => { server.once('error', no).listen(`\\\\.\\pipe\\${heard.pipe}`, ok); });
  return Object.assign(heard, { close: () => server.close() });
}

/* The peer as this user: → { stop() }. */
function asThisUser({ sshd, config, log }) {
  const child = spawn(sshd, ['-D', '-f', config, '-E', log], { stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  return { stop: async () => { child.kill(); } };
}
/* The peer as the system, by a task run once: → { stop() }. */
async function asTheSystem({ dir, sshd, config, log, pidFile }) {
  const task = `atelier-probe-${crypto.randomBytes(4).toString('hex')}`, script = path.join(dir, 'sshd.cmd'), tasks = systemFile('schtasks.exe');
  fs.writeFileSync(script, `@"${sshd}" -D -f "${config}" -E "${log}"\r\n`);
  const made = await run(tasks, ['/create', '/tn', task, '/ru', 'SYSTEM', '/sc', 'once', '/st', '23:59', '/tr', script, '/f']);
  const begun = made.why ? made : await run(tasks, ['/run', '/tn', task]);
  return {
    why: begun.why,
    stop: async () => {
      const pid = fs.existsSync(pidFile) ? fs.readFileSync(pidFile, 'utf8').trim() : '';
      if (/^\d+$/.test(pid)) await run(systemFile('taskkill.exe'), ['/pid', pid, '/t', '/f']);
      await run(tasks, ['/end', '/tn', task]);
      await run(tasks, ['/delete', '/tn', task, '/f']);
    },
  };
}

await probe(2, async () => {
  const ssh = systemFile('OpenSSH', 'ssh.exe'), keygen = systemFile('OpenSSH', 'ssh-keygen.exe'), sshd = systemFile('OpenSSH', 'sshd.exe');
  for (const tool of [ssh, keygen]) if (!fs.existsSync(tool)) return unknown(`the system has no ${path.basename(tool)}`);
  let feature = 'there already';
  if (!fs.existsSync(sshd)) {
    const added = await powershell(['-Command', 'Get-WindowsCapability -Online -Name OpenSSH.Server* | Add-WindowsCapability -Online | Out-Null'], { within: FEATURE_MS });
    feature = `added now${added.why ? `: ${added.why}` : ''}`;
    if (!fs.existsSync(sshd)) return unknown(`this runner has no sshd.exe to stand as the peer, and it could not be added: ${added.why ?? 'no reason said'}`);
  }

  const dir = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'probe-2-'));
  const slashes = (p) => p.replaceAll('\\', '/'), at = (name) => path.join(dir, name);
  const made = await run(keygen, ['-q', '-t', 'ed25519', '-N', '', '-f', at('host_key')]);
  if (made.why) return unknown(`the peer's host key could not be made: ${made.why}`);
  /* sshd refuses a host key others may read, whichever of the two users it runs as. */
  await run(systemFile('icacls.exe'), [at('host_key'), '/reset']);
  await run(systemFile('icacls.exe'), [at('host_key'), '/inheritance:r', '/grant', `${SYSTEM}:F`, '/grant', `${ADMINISTRATORS}:F`]);
  await run(systemFile('icacls.exe'), [at('host_key'), '/setowner', ADMINISTRATORS]);

  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== 'SSH_AUTH_SOCK')), tries = [];
  async function asked(port, [way, words, line]) {
    const heard = await listener(), config = at(`config-${crypto.randomBytes(4).toString('hex')}`);
    fs.writeFileSync(config, ['Host probe', `HostName ${LOOPBACK}`, `Port ${port}`, `User ${os.userInfo().username}`, 'IdentityFile none', 'BatchMode yes',
      'PreferredAuthentications publickey', 'StrictHostKeyChecking no', 'UserKnownHostsFile NUL', 'GlobalKnownHostsFile NUL', 'ConnectTimeout 20', line(heard.pipe), ''].join('\n'));
    const ran = await run(ssh, ['-F', config, '-vvv', ...words(heard.pipe), '-T', 'probe', 'exit'], { env, within: 45_000 });
    heard.close();
    return { way, connections: heard.connections, requests: heard.requests, signingIn: SIGNING_IN.test(ran.stderr), said: ran.stderr, ended: ran.why };
  }

  for (const [as, start] of [['this user', asThisUser], ['the system', asTheSystem]]) {
    const port = await freePort(), name = as.replace(' ', '-'), config = at(`sshd-${name}`), log = at(`sshd-${name}.log`), pidFile = at(`sshd-${name}.pid`);
    fs.writeFileSync(config, [`Port ${port}`, `ListenAddress ${LOOPBACK}`, `HostKey "${slashes(at('host_key'))}"`, `PidFile "${slashes(pidFile)}"`,
      'PubkeyAuthentication yes', 'PasswordAuthentication no', 'AuthorizedKeysFile none', 'LogLevel DEBUG3', ''].join('\n'));
    const peer = await start({ dir, sshd, config, log, pidFile }), stood = await standing(port), spellings = [];
    if (stood) for (const s of SPELLINGS) spellings.push(await asked(port, s));
    await peer.stop();
    await wait(500);
    let logged = null;
    try { logged = fs.readFileSync(log, 'utf8'); } catch {}
    tries.push({ as, stood, why: peer.why ?? null, spellings, log: logged });
    if (spellings.some((s) => s.connections || s.signingIn)) break;
  }

  const last = tries.at(-1), reached = last.spellings.filter((s) => s.connections), raw = { feature, tries };
  const shown = last.stood ? table(['the pipe named by', 'connected', 'the first request', 'ssh got as far as signing in'],
    last.spellings.map((s) => [s.way, s.connections ? 'yes' : 'no', s.requests[0] ? code(`type ${s.requests[0].type}: ${s.requests[0].firstBytes}`) : 'none', s.signingIn ? 'yes' : 'no'])) : undefined;
  const about = `the peer was the system's sshd (${feature}) run as ${last.as}`;
  if (reached.length) {
    const missed = last.spellings.filter((s) => !s.connections && s.signingIn).map((s) => s.way);
    return { answer: 'yes', said: `it connected with the pipe named by ${reached.map((s) => s.way).join('; ')}${missed.length ? `, and did not by ${missed.join('; ')}` : ''}; ${about}`, raw, table: shown };
  }
  if (last.spellings.length && last.spellings.every((s) => s.signingIn)) return { answer: 'no', said: `it got as far as signing in and never connected to the pipe, in any of ${SPELLINGS.length} spellings; ${about}`, raw, table: shown };
  const why = last.stood ? oneLine(last.spellings.find((s) => !s.signingIn).said.trim().split('\n').slice(-LAST_LINES).join(' ')) : `no sshd answered on ${LOOPBACK} as this user or as the system`;
  return { ...unknown(`ssh never got as far as signing in: ${why}`, raw), table: shown };
});
process.exit(0);
