/* atelier · a request this computer asks at the portal for its person, signed by its own key, in the core's contract's own
 * words (contract/signin.ts LINE_ASK_HEADER, lineAskDigest, LINE_SIGNIN_ONLY).
 *
 * The CLI cannot import the core, so this file carries its copy; the core's contract/machine-atelier.test.ts holds it to
 * the contract itself. Nothing of the key or of the sign-in is read here: whoever holds them hands them in.
 *
 * Kept free of packages (node builtins).
 */
import crypto from 'node:crypto';

/* What the portal answers a line sign-in that asks what it is not served; and what one answers that is older than a signed
 * request, or a record's or an operator's door of that time. */
export const LINE_SIGNIN_ONLY = "this computer's connection cannot do this: money, your saved logins and cards, your approvals and what cannot be undone are done in your browser; anything else through the Atelier app on this computer, or with atelier login";
export const LINE_SIGNIN_ONLY_OLDER = 'this sign-in only connects this computer to your agent: sign in with atelier login for anything else';
/* The header of a request at the portal that this machine signed for its person, beside its line sign-in: `<time in ms>.<nonce>.<signature>`. */
export const LINE_ASK_HEADER = 'x-atelier-signed';
const LINE_NONCE_BYTES = 16;
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
/* What is signed of a request: the line sign-in's session as the kernel names it, the method, the path with its query, the
 * body's sha256 in hex, the time and the nonce: the contract's lineAskDigest. */
export const lineAskDigest = (held, { method, path, bodySha256 }, { at, nonce }) => sha256(['line-ask', `session:${sha256(held)}`, method, path, bodySha256, at, nonce].join('\n'));
/* LINE_ASK_HEADER's value for a request on the line sign-in `held`, signed now by `sign`, this machine's own key. */
export function lineAskSigned(held, request, sign, at = Date.now()) {
  const nonce = crypto.randomBytes(LINE_NONCE_BYTES).toString('base64url');
  return `${at}.${nonce}.${sign(Buffer.from(lineAskDigest(held, request, { at, nonce }))).toString('base64url')}`;
}
