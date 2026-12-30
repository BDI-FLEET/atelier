/* atelier connect app · the run the Atelier app for a Mac starts and reads: what it says goes out as one JSON object a
 * line, what the app answers comes in the same way, and nothing is asked at a terminal. The app is the person's side of
 * it: her press on its first page is the word that the browser may open for the sign-in; her press on Connect there is the word that this computer works with her agent as her, where a terminal asks her
 * to type this computer's name; her press on Pause switches commands off, Resume on again, and the end of the app ends
 * the line.
 *
 * Out, each with `at`: { state: 'welcome' } (this computer has no sign-in yet: her press asked before the host is asked for
 * one and the browser opens, said only to an app that names APP_WELCOME_VARIABLE), { state: 'signin', link, code, thisKey, systemKey } (her approval asked on the Activate page, the
 * code and both keys by their fingerprints, as that page shows them), { state: 'approved', person }, { state: 'asks',
 * name, files } (her word on Connect asked, `files` true where it also moves the files of a run before into the Keychain,
 * connect-kept.js), { state: 'held' } (another atelier connect holds this computer's line: her word
 * asked to take it), { state: 'holds', paused, name, agent, joined, prompts? } (what this computer gives now, her agent's name once the line said it,
 * whether her computer is joined now: said anew as it joins and as that ends, the name staying known, and never by a run that is
 * about to go to the program her computer names, and
 * whether a program here may prompt her agent as her, said only by a run that can switch it, which keeps its key in the app's store), { state: 'prompts', refused }
 * (her word for that not taken, and why), { state: 'line', text } (a line the run
 * says), { state: 'did', lines } (the last things done), { state: 'joined' } (a sealed joining's first frame came: her
 * computer and this one are joined), { state: 'update', version, placed | refused | failed | newerShell } (her computer's
 * word of the app's program, connect-program.js: placed and waiting, refused with nothing placed and why, its package not
 * downloaded and why, or needing a newer app),
 * { state: 'swap', version } (the line was let go at a quiet moment for the program placed, which the app starts now),
 * { state: 'busy', now } (whether anything runs or is copied on this computer through the line now, asked by { busy: true }),
 * { state: 'signedOut', told } or { state: 'signedOut', why } (her word to sign this computer out done: its sign-in is
 * forgotten here, `told` whether the host took it too, or why it is still kept; the line then ends),
 * { state: 'kept', said } (what became of files of this computer's secrets, for What your agent did), { state: 'store', … } (the run asks for one of its secrets, or gives one to keep, connect-store.js), { state: 'ended', why }.
 * In: { signin: true }, { connect: true | false }, { takeOver: true | false }, { pause: true }, { resume: true }, { prompts: true | false } (her own word on whether programs here may prompt her
 * agent as her, for connect-prompts.js, kept until she says the other; any other value is dropped), { verbs: true | false } (whether the
 * atelier command is placed for her Terminal, "Use Atelier from the Terminal": said as the run starts and as she installs or
 * removes it, and with it that command goes through this computer's line as her, connect-verbs.js; any other value is
 * dropped, and an app that never says it leaves it off), { lately: true },
 * { busy: true } (asked before the app restarts itself; a program from before 0.35.0 says nothing to it),
 * { logout: true } (her press on Disconnect in an app of 0.33.0: signed out as atelier connect logout does, then ended), { end: true } (the app quit, which ends the
 * line as the wire closed without it does), { store: { id, … } } (the answer to one of those asks), { willSleep: true } and
 * { didWake: true } (macOS says that this Mac is about to sleep, which may be read only once it woke, and that it woke; an app
 * from before 0.36.0 says neither, and the line then tells it by the clock, connect-line.js; any other value is dropped). A line that is no JSON object, or says none of these, is dropped.
 *
 * Since 0.34.0 the app ends the run at Disconnect, whatever version of the program that is, and then starts the program it
 * carries as `atelier connect app logout`, on the same wire: it asks the store, says `signedOut` as above and ends.
 */
import readline from 'node:readline';
import { APP_LINE_BYTES, APP_LATELY_MOST } from './limits.js';

export const APP_IN = Object.freeze(['signin', 'connect', 'takeOver', 'pause', 'resume', 'prompts', 'verbs', 'lately', 'busy', 'logout', 'end', 'store', 'willSleep', 'didWake']);
export const APP_SAYS = Object.freeze({
  noDoor: (host) => `${host} has no door for a computer's own sign-in: the app connects only where it has one`,
  declined: 'not connected: you did not press Connect',
  notTaken: 'not connected: another atelier connect holds this computer, and you left it so',
  notEnded: 'the other atelier connect did not end',
  otherPerson: 'another person is signed in to atelier on this computer',
  keeps: (name, folder) => `The Atelier app keeps this computer's key and sign-in for ${name} in the Mac's Keychain, so only the app connects this computer there: open the Atelier app and press Connect. If you no longer have the app, remove the folder ${folder} and try again.`,
  toApp: (name) => `The Atelier app keeps what this computer gives at ${name}, and it is not connected now: open the Atelier app and press Connect, then try again.`,
});
export { APP_LATELY_MOST };

/* The line's record as the app's run reads it for the app: what this run's own claim wrote (its door's `token`), else
 * null, so her agent's name and the joining a run killed before it left behind are never told as this run's. */
export const ownRun = (running, token) => (typeof token === 'string' && running?.token === token ? running : null);

/* The wire to the app over `input` and `output`: → { emit(object), heard(word) → a promise of that word's next value,
 * on(word, fn), closed (a promise, once the app's end of it closed) }. */
export function appWire(input, output, now = Date.now) {
  const waiting = new Map(), always = new Map();
  let close;
  const closed = new Promise((done) => { close = done; });
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (text) => {
    if (Buffer.byteLength(text) > APP_LINE_BYTES) return;
    let said;
    try { said = JSON.parse(text); } catch { return; }
    if (!said || typeof said !== 'object' || Array.isArray(said)) return;
    for (const word of APP_IN) {
      if (!Object.hasOwn(said, word)) continue;
      always.get(word)?.(said[word]);
      const w = waiting.get(word);
      if (w) { waiting.delete(word); w(said[word]); }
    }
  });
  rl.on('close', close);
  return {
    emit: (o) => output.write(`${JSON.stringify({ at: new Date(now()).toISOString(), ...o })}\n`),
    heard: (word) => new Promise((done) => waiting.set(word, done)),
    on: (word, fn) => always.set(word, fn),
    closed,
  };
}

/* Her word on Connect, asked through the wire unless this computer already gives her agent the whole of it (`gives()`):
 * `give()` is called only once the app said `connect: true`, the value true itself, and never where it said anything
 * else, said nothing, or closed. `pressed`: she pressed it in this run already, so it is not asked again. → true (given, now or before), false (she did not press Connect), or null where
 * `give()` could not give. */
export async function connectWord({ wire, name, gives, give, pressed = false }) {
  if (gives()) return true;
  if (!pressed && !await connectPressed({ wire, name })) return false;
  return give() === true ? true : null;
}
/* Whether she pressed what the state `said` asks, answered by `word`: only the value true itself, never the app's end. */
async function pressedFor(wire, said, word) {
  wire.emit(said);
  return await Promise.race([wire.heard(word), wire.closed]) === true;
}
/* Whether she pressed Connect, asked now with what `more` says of it. */
export const connectPressed = ({ wire, name, ...more }) => pressedFor(wire, { state: 'asks', name, ...more }, 'connect');
/* Whether she pressed on to the sign-in. */
export const signinPressed = ({ wire }) => pressedFor(wire, { state: 'welcome' }, 'signin');
