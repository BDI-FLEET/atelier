/* atelier · the computer a verb acts on: the one named, else the person's own, the computer of their own 1:1, the same
 * whether they have one or twenty and never a question. `own` names it wherever a computer's name is taken, so a program
 * needs no name of anyone's; a room called `own` is named by the host's own name for its computer.
 *
 * The host says which it is in GET /api/computers: `kind: 'own'` a computer whose chat the person alone is in, `direct` the
 * person whose own 1:1 that chat is. Someone alone in another chat too has several of the kind: the one whose `direct` is
 * them is theirs, and where the host says it of none, the first it lists.
 */
import { askHost, hostAnswer, sessionAt, COMPUTERS_PATH } from './session.js';
import { herLine, keepOwnName } from './connect-verbs.js';
import { OWN } from './args.js';

/* The person's own among the `computers` the host lists, or null. */
export function ownAmong(computers, person) {
  const own = computers.filter((c) => c.kind === 'own');
  return own.find((c) => c.direct === person?.id) ?? own[0] ?? null;
}

/* The person's computers at `host`, each with its label, and which is their own, its name kept for her line
 * (connect-verbs.js): { session, person, computers, own }. */
export async function listingAt(host, fail, answer) {
  const { session, person } = sessionAt(host, fail, answer?.or);
  const listed = hostAnswer(await askHost(host, 'GET', COMPUTERS_PATH, { session }), host, fail, answer);
  const computers = (Array.isArray(listed.computers) ? listed.computers : []).filter((c) => c && typeof c.label === 'string' && c.label);
  const own = ownAmong(computers, person);
  keepOwnName(host, person?.id, own?.label ?? null);
  return { session, person, computers, own };
}

export const noOwnAt = (host) => `no computer of your own at ${host}`;
/* What a verb given no computer says where the person has none of their own; `how` names one. */
export const nameOne = (host, how) => `${noOwnAt(host)}: name one, ${how} · atelier computers lists them`;

/* The name of the computer a verb acts on: `word` as typed, the person's own where it is `own` or none; that name as last
 * known, or `own` itself, where the op `verb` goes there through this computer's own line, which needs no sign-in to ask. */
export async function computerNamed(word, host, fail, how, verb) {
  if (word && word !== OWN) return word;
  const line = verb ? await herLine(host, { computer: OWN }, verb) : {};
  if (line.work) return line.name ?? OWN;
  const { own } = await listingAt(host, fail, { or: line.or });
  if (!own) fail(nameOne(host, how));
  return own.label;
}

/* The drive side of files and the adopt verbs, and its line in their help. */
export const DRIVE = '<computer>:/<path>';
export const DRIVE_WORD = ['<computer>', 'one of atelier computers; own, or nothing before the colon, is your own; <path> inside its files/'];

/* A drive side as typed: { computer, path }, `computer` empty where none is named, `path` inside the drive. */
export function driveOf(word, fail, usage) {
  const drive = /^([A-Za-z0-9_.-]*):(\/.*)?$/.exec(word);
  if (!drive) fail(`"${word}" is not computer:/path\n\n${usage}`);
  const path = (drive[2] || '/').replace(/^\/+/, '');
  if (path.split('/').includes('..')) fail('the path stays inside the drive');
  return { computer: drive[1], path };
}
