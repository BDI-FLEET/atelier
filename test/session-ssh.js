// The computer's side of the session road for the tests that run a real command over this Mac's own sshd: the system's ssh
// with the computer's own options, and the machine's one answer read from what it wrote.
import os from 'node:os'
import { spawn } from 'node:child_process'

/* The computer's ssh to the loopback port: its own options, the port in place of its relay, its input a pipe held open
 * until ssh ended, the test's process left free meanwhile so the run's door answers; `signal` cuts it off as a line that
 * is gone does. → { code, stdout, stderr }. */
export function sessionSsh({ port, key, known, word, signal }) {
  const options = [
    'IdentitiesOnly=yes', 'IdentityAgent=none', 'AddKeysToAgent=no', 'BatchMode=yes', 'PubkeyAuthentication=yes', 'PreferredAuthentications=publickey',
    'PasswordAuthentication=no', 'KbdInteractiveAuthentication=no', 'HostbasedAuthentication=no', 'GSSAPIAuthentication=no',
    `UserKnownHostsFile=${known}`, 'GlobalKnownHostsFile=/dev/null', 'StrictHostKeyChecking=yes', 'HostKeyAlias=atelier-session', 'HostKeyAlgorithms=ssh-ed25519',
    'CheckHostIP=no', 'UpdateHostKeys=no', 'VerifyHostKeyDNS=no', 'ForwardAgent=no', 'ForwardX11=no', 'ClearAllForwardings=yes', 'Tunnel=no', 'RequestTTY=no',
    'EscapeChar=none', 'PermitLocalCommand=no', 'ControlMaster=no', 'ControlPath=none', 'ConnectTimeout=10', 'LogLevel=ERROR',
  ]
  const args = ['-F', '/dev/null', '-T', '-i', key, ...options.flatMap((o) => ['-o', o]), '-l', os.userInfo().username, '-p', String(port), '127.0.0.1', word]
  return new Promise((done) => {
    const c = spawn('/usr/bin/ssh', args, { env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    c.stdout.on('data', (d) => { stdout += d })
    c.stderr.on('data', (d) => { stderr += d })
    c.stdin.on('error', () => {})
    const t = setTimeout(() => c.kill(), 60_000)
    signal?.addEventListener('abort', () => c.kill('SIGKILL'), { once: true })
    c.once('close', (code) => { clearTimeout(t); done({ code, stdout, stderr }) })
  })
}

/* The machine's answer in what an ssh wrote (`r`, sessionSsh's), its last line; { noAnswer } where it wrote none. */
export function answerOf(r) {
  try { return JSON.parse(r.stdout.split('\n').filter((l) => l.trim() !== '').at(-1)) } catch { return { noAnswer: r } }
}
