/* Probe 3: whether a second local account can read what a pipe made by node, as connect-state.js makes its door, says to
 * whoever connects. The secret is made here at random and is kept in no file of the findings. */
import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import { askScript, probe, table, unknown } from '../findings.js';

const SCRIPT_MS = 5 * 60_000, HANG_UP_MS = 2000, HIDDEN = '<the secret>';

await probe(3, async () => {
  const secret = crypto.randomBytes(24).toString('hex'), pipe = `atelier-probe-${crypto.randomBytes(8).toString('hex')}`;
  const server = net.createServer((c) => { c.on('error', () => {}); c.end(secret, () => setTimeout(() => c.destroy(), HANG_UP_MS)); });
  await new Promise((ok, no) => { server.once('error', no).listen(`\\\\.\\pipe\\${pipe}`, ok); });
  const found = await askScript(path.join(import.meta.dirname, '3-other-account.ps1'), ['-Pipes', pipe], { within: SCRIPT_MS });
  server.close();

  const raw = JSON.parse(JSON.stringify(found).replaceAll(secret, HIDDEN)), [own, other] = [found.own, found.other].map((a) => a && { sid: a.sid, ...a.pipes[pipe] }), notes = found.notes.join('; ');
  const access = found.access.map((a) => `${a.who}: ${a.type} ${a.may}`).join('; ') || 'not read';
  const shown = found.access.length ? table(['who', 'allowed or denied', 'what'], found.access.map((a) => [a.who, a.type, a.may])) : undefined;
  const about = `the pipe's access list is ${access}`;
  if (own?.In?.received !== secret) return { ...unknown(`this account itself did not receive the secret, so nothing can be said of another: ${notes || own?.In?.denied || own?.In?.failed || 'no reason said'}; ${about}`, raw), table: shown };
  if (!other?.In || other.sid === own.sid) return { ...unknown(`the pipe was never asked as a second account: ${notes || 'no reason said'}; ${about}`, raw), table: shown };
  const write = other.InOut?.received === secret ? ', and could open it for writing too' : other.InOut?.denied ? ', and was denied opening it for writing' : '';
  if (other.In.received === secret) return { answer: 'yes', said: `a second, ordinary account received the secret, asked by ${found.how}${write}; ${about}`, raw, table: shown };
  if (other.In.denied) return { answer: 'no', said: `a second, ordinary account was denied, asked by ${found.how}: ${other.In.denied}; ${about}`, raw, table: shown };
  return { ...unknown(`the second account neither received the secret nor was denied: ${other.In.failed ?? 'it received something else'}; ${about}`, raw), table: shown };
});
process.exit(0);
