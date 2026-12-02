#!/usr/bin/env node
/* atelier config — the app's settings and secrets: a mail host, an API key.
 * The backend receives them as environment variables. Without arguments it
 * lists the keys, each with when it was set and by whom. Values are never
 * shown, not to anyone, not even to who set them. set and unset change keys,
 * restart the backend so it sees them, and leave an entry in releases.
 *
 *   atelier config [set KEY=value… | set KEY | unset KEY…] [-r remote]
 *
 *   remote: 2 keys set · notes restarted
 *   CRM_MAIL_HOST   set 7 Oct 09:41 by Alex
 *
 * The op names the keys; the values go into it once it runs (on a laptop
 * POST /api/ops/<id>/in { values }), never in the op the host records. The
 * computer keeps them for the app (never in git, never in the app's home);
 * the host's record keeps the names only. Inside a sandbox, an agent's hand,
 * `set` is refused here before any op: a value never passes through an agent.
 *
 * `set KEY` alone takes its one value from your input, never the command line
 * (value-in.js): piped in, one trailing newline dropped; typed at a terminal,
 * nothing shown. An empty value is refused. A word of `set` is never printed
 * back unless it is a key.
 */
import { failer, whereOf, runOp, exitOf, inSandbox, INTERRUPTED } from './ops.js';
import { readArgs, helpOf, REMOTE } from './args.js';
import { CONFIG_KEY, CONFIG_VALUE_CHARS } from './limits.js';
import { valueOf } from './value-in.js';

/** Why a sandbox's `set` goes nowhere: the same sentence the computer answers an agent's hand with. */
export const VALUES_ON_THE_PORTAL = 'a secret\'s value is set on the portal by the person who looks after the app, never typed to an agent';

const SPEC = {
  usage: 'atelier config [set KEY=value… | set KEY | unset KEY…] [-r remote]',
  words: [['KEY', `A-Z, digits and _ (CRM_MAIL_HOST); a value at most ${CONFIG_VALUE_CHARS} characters`],
    ['set KEY', 'one key, its value read from your input: piped in, or typed with nothing shown']],
  options: [REMOTE],
  most: Infinity,
};
const USAGE = helpOf(SPEC);
const fail = failer('config');
const { opts, words: args } = readArgs(process.argv.slice(2), SPEC, fail);
let set = [], unset = [], fromInput = null;
const values = {};
if (args[0] === 'set') {
  const said = args.slice(1);
  if (!said.length) fail(`set what? KEY=value, or KEY alone with its value on your input\n\n${USAGE}`);
  if (said.length === 1 && !said[0].includes('=')) {
    // the one key whose value comes from the input; a word that is no key may be a value pasted there: never said back
    if (!CONFIG_KEY.test(said[0])) fail(`set takes KEY=value, or KEY alone with its value on your input: that word is no KEY\n\n${USAGE}`);
    fromInput = said[0];
    set.push(fromInput);
  } else for (const a of said) {
    const i = a.indexOf('=');
    if (i < 0) fail(`one key at a time reads its value from your input; beside others, each is KEY=value\n\n${USAGE}`);
    const k = a.slice(0, i);
    if (!CONFIG_KEY.test(k)) fail(`${i > 0 ? `"${k}"` : 'a word with nothing before its ='} is not KEY=value\n\n${USAGE}`);
    values[k] = a.slice(i + 1);
    if (!set.includes(k)) set.push(k);
  }
} else if (args[0] === 'unset') {
  if (args.length < 2) fail(`unset what? KEY\n\n${USAGE}`);
  for (const k of args.slice(1)) { if (!CONFIG_KEY.test(k)) fail(`"${k}" is not a KEY\n\n${USAGE}`); if (!unset.includes(k)) unset.push(k); }
} else if (args.length) fail(`unknown: ${args[0]}\n\n${USAGE}`);
if (set.length && inSandbox()) fail(VALUES_ON_THE_PORTAL, 1);
const where = whereOf(opts.remote ?? null, fail, 'config');
if (fromInput) {
  const value = await valueOf(fromInput);
  if (value === null) process.exit(INTERRUPTED);
  if (!value) fail(`${fromInput}: an empty value; nothing is set`);
  values[fromInput] = value;
}
const code = await runOp('config', where, { verb: 'config', ...(set.length ? { set } : {}), ...(unset.length ? { unset } : {}) }, {
  during: set.length ? (into) => into({ values }) : undefined,
});
process.exit(exitOf(code));
