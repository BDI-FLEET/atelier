/* atelier connect · the store of the Atelier app for a Mac, as the run it started asks it (mac-app/KEYCHAIN.md): this
 * computer's three secrets for one host (SECRETS), kept by the app in the Mac's Keychain, over the wire the two share
 * (connect-app.js). Each ask is one line out, answered by one line in with its number:
 *
 *   { state: 'store', id }                           is there a store?            { store: { id, done: true } }
 *   { state: 'store', id, get: <secret> }            the bytes kept, or none      { store: { id, value: <base64> | null } }
 *   { state: 'store', id, put: <secret>, value }     these bytes kept, in base64  { store: { id, done: true } }
 *   { state: 'store', id, forget: <secret> }         nothing kept                 { store: { id, done: true } }
 *
 * { store: { id, why } } where it could not be done, and { store: { id, none: true } } from an app that has no store, as
 * one not signed with a Developer ID. The app adds the host itself, so a run reaches no other host's. An app older than
 * the word answers nothing. The value of an ask or of an answer is in no sentence this file makes.
 */
import { APP_STORE_ASK_MS, APP_STORE_WAIT_MS } from './limits.js';

/* What the store keeps, by the names both sides say: the machine's key for the line, the line's sign-in, the key its state is sealed with. */
export const SECRETS = Object.freeze({ key: 'machine-key', signin: 'line-signin', seal: 'seal.key' });
export const STORE_SAYS = Object.freeze({
  noAnswer: 'the Atelier app did not answer for this Mac\'s Keychain',
  fault: (why) => `this Mac's Keychain did not take it: ${why}`,
});

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * The app's store on `wire`: → { store }, { none: true } where the app says it has none, { fault } with why where it has one
 * that it does not open to this run, or { silent: true } where it says nothing within `askMs`. `store` = { get(secret) → a Buffer or null, put(secret, bytes), forget(secret) }, each a promise
 * that fails with a sentence, never with the bytes, where the app could not do it, did not answer within `waitMs`, in
 * which she may be asked to unlock her keychain, or left.
 */
export async function storeOn(wire, { askMs = APP_STORE_ASK_MS, waitMs = APP_STORE_WAIT_MS } = {}) {
  const open = new Map();
  let last = 0;
  wire.on('store', (said) => { if (isObject(said)) open.get(said.id)?.(said); });
  const ask = (what, ms) => new Promise((done) => {
    const id = ++last, settle = (said) => { clearTimeout(timer); open.delete(id); done(said); };
    const timer = setTimeout(() => settle(null), ms);
    open.set(id, settle);
    wire.closed.then(() => settle(null));
    wire.emit({ state: 'store', id, ...what });
  });
  const there = await ask({}, askMs);
  if (!there) return { silent: true };
  if (typeof there.why === 'string') return { fault: there.why };
  if (there.done !== true) return { none: true };
  const answered = async (what, held) => {
    const said = await ask(what, waitMs);
    if (!said) throw new Error(STORE_SAYS.noAnswer);
    if (!held(said)) throw new Error(STORE_SAYS.fault(typeof said.why === 'string' ? said.why : 'it said nothing more'));
    return said;
  };
  return { store: {
    async get(secret) {
      const { value } = await answered({ get: secret }, (s) => s.value === null || typeof s.value === 'string');
      return value === null ? null : Buffer.from(value, 'base64');
    },
    async put(secret, bytes) { await answered({ put: secret, value: Buffer.from(bytes).toString('base64') }, (s) => s.done === true); },
    async forget(secret) { await answered({ forget: secret }, (s) => s.done === true); },
  } };
}
