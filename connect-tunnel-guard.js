/* atelier connect · what ends the sshd on a private network (connect-sshd.js) where the program that started it was killed
 * hard, so nothing goes on listening beyond this computer:
 *
 *   <node> connect-tunnel-guard.js <sshd> <its settings file> <its pid>
 *
 * Its input is that program's alone, so it ends with that program, however that ended. Then that process is ended with every
 * connection it took, where it still is that sshd on that settings file; one that ended before leaves nothing to do.
 */
import { endOurSshd } from './connect-sshd.js';

const [sshd, conf, pid] = process.argv.slice(2);
process.stdin.on('error', () => {}).once('close', () => endOurSshd(Number(pid), { sshd, conf })).resume();
