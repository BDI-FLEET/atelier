/* atelier connect · the program this Mac's own sshd forces on her computer's key (connect-sshd.js WRAPPER):
 *
 *   <node> connect-session-start.js <its start's record>
 *
 * The wrapper (connect-session.js) loaded and run once for the command her computer asked, with node's own modules alone
 * before it, so its last output is always one answer in the run frame's words: the wrapper's own, or a refusal where
 * anything failed, its files not loading, its run throwing, an error nobody caught. A failure once the wrapper loaded is
 * in the machine's log; one before it, on its error output, which her computer reads and never says.
 */
const NOT_LOADED = Object.freeze({ refused: "this computer's program for commands over the session could not load, so nothing ran" });

const env = { ...process.env }, runFile = process.argv[2] ?? '';
let answered = false, failed = (e) => { process.stderr.write(`${e?.stack ?? e}\n`); return NOT_LOADED; };
const answer = (a) => { if (answered) return; answered = true; process.stdout.write(`${JSON.stringify(a)}\n`, () => process.exit(0)); };
const fault = (e) => answer(failed(e));
process.on('uncaughtException', fault);
process.on('unhandledRejection', fault);
try {
  const wrapper = await import('./connect-session.js');
  failed = (e) => wrapper.sessionFailed(runFile, e);
  answer(await wrapper.sessionAnswer({ runFile, env, input: process.stdin }));
} catch (e) { fault(e); }
