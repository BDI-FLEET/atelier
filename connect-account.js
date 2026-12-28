/* atelier connect · her account through this computer's own sign-in: a call of the atelier command here to the host's API,
 * asked as her with no atelier login, where the Atelier app connected this computer. Each request holds the line sign-in in
 * its header and is signed by this computer's own key (machine-asks.js lineAskSigned; the core's contract/signin.ts
 * LINE_ASK_HEADER). Both are the app's run's alone: the verb asks it at its door (connect-state.js askRun) for each request,
 * naming the method, the path and the body's sha256, and is handed the sign-in and that one signature, never the key.
 *
 * It is there while this computer is paired with the host by the app, the app's run is up, and she has "Use Atelier from the
 * Terminal" switched on; where atelier login is signed in there as another person, the verb is that person's. What the host
 * never does for a computer's connection (money, her saved logins and cards, her approvals, what cannot be undone), a host
 * older than a signed request, and a sign-in that ended go on with atelier login's sign-in where there is one, that request
 * and every one after it, so what one of them started the next ones find; with none, the host's sentence is said.
 *
 * Kept free of packages (node builtins and the files beside it).
 */
import crypto from 'node:crypto';
import { onSession, readCredentials, sessionAt, sessionFor } from './session.js';
import { askRun } from './connect-state.js';
import { herRun } from './connect-verbs.js';
import { LINE_ASK_HEADER, LINE_SIGNIN_ONLY, LINE_SIGNIN_ONLY_OLDER } from './machine-asks.js';

const NOT_SIGNED_IN = 401, NOT_SERVED = 403;
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
/* An answer of this program's own, that the verb is not signed in: nothing was asked of the host. */
const notSignedIn = () => new Response('{}', { status: NOT_SIGNED_IN });

/* Why the host did not take a request on this computer's line, whatever was asked: 'ended', 'older' or 'never'; null where it did. */
async function untaken(res) {
  if (res.status === NOT_SIGNED_IN) return 'ended';
  if (res.status !== NOT_SERVED) return null;
  const said = await res.clone().json().catch(() => null), why = said?.refused ?? said?.error;
  return why === LINE_SIGNIN_ONLY ? 'never' : why === LINE_SIGNIN_ONLY_OLDER ? 'older' : null;
}

/* The session of this computer's line at `host` (session.js fetchHost), `login` atelier login's there, or none. */
function lineSession(host, login) {
  let through = true;
  return { async sent({ method, route, body }, send) {
    if (through) {
      const { pathname, search } = new URL(host + route);
      const own = await askRun(host, { ask: 'sign', method, path: pathname + search, bodySha256: sha256(body ?? '') });
      const res = typeof own?.signed === 'string' ? await send({ ...onSession(own.session), [LINE_ASK_HEADER]: own.signed }) : null;
      const why = res ? await untaken(res) : 'ended';
      if (why === null) return res;
      if (!login) return why === 'never' ? res : notSignedIn();
      through = false;
    }
    return send(onSession(login.session));
  } };
}

/* Whom a verb acts as at `host` from here, { session, person }: this computer's line where it is there, else atelier login;
 * null where neither is, `or` how to have the line. */
export async function accountHere(host) {
  const login = sessionFor(readCredentials(), host), { entry, or } = await herRun(host);
  if (entry?.byApp && entry.verbs?.on === true) return { account: { session: lineSession(host, login), person: { id: entry.person } } };
  return { account: login, or };
}

/* The same, or exit 3; `or`, another way there. */
export async function accountAt(host, fail, or) {
  const here = await accountHere(host);
  return here.account ?? sessionAt(host, fail, or ?? here.or);
}
