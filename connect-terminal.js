/* atelier connect · the person at the terminal where it runs, and what each of her choices does there (the drawing is
 * terminal-select.js).
 *
 * As the run starts, before its line opens: what this computer gives her agent, said and changed (setupAt). Each kind of
 * thing given is one row of GIVEN_ROWS: what it says it gives now, the question that changes it, and what her answer does,
 * applied only once every question was answered, so Ctrl-C leaves nothing half-given. A first run, or one where nothing
 * is given, asks each row's question; a run where something is given says it in a few lines and asks once whether to
 * change it, Enter alone keeping it.
 *
 * While the line is held: her agent's requests for a folder, asked one at a time in the order they came (requestsAt), Don't
 * allow first; her answer goes up as her press, the very op the portal's buttons send, so it has their effect to the
 * letter. Whichever answer reaches her computer first is the answer: a press of hers on the Profile page withdraws the
 * question with one line, and an answer typed after it changes nothing.
 */
import { sizeWords } from './ops.js';

/* The usual places of a person's computer, offered to tick where each is there and may be given. */
export const USUAL_PLACES = Object.freeze(['Documents', 'Desktop', 'Downloads']);

/* What the terminal says while she gives and answers. */
export const TERMINAL_SAYS = Object.freeze({
  heading: 'What this computer gives your agent',
  nothingYet: 'Nothing yet. Your agent reads only what you give it here or on your Profile page, and only to read: nothing on this computer is changed.',
  keep: 'Keep it as it is?',
  keepChoices: Object.freeze(['Keep it as it is', 'Change what this computer gives']),
  folders: 'Folders your agent may read',
  another: 'Another folder…',
  typed: 'Another folder, from your home folder, like Documents/invoices',
  folderGiven: ({ folder, kind }) => `${folder} · ${kind === 'once' ? 'allowed once' : 'always allowed'}`,
  chats: 'Let your agent ask your Claude chats on this computer?',
  chatsWhat: 'It could see the list of your Claude chats here and ask a copy of one a question. Your chats stay on this computer, and the copies use your own Claude.',
  chatsChoices: Object.freeze(['No', 'Yes, until atelier connect ends']),
  chatsOpen: 'Your Claude chats, until atelier connect ends',
  chatsClosed: 'Your Claude chats: closed',
  gives: 'This computer gives your agent:',
  givesNothing: 'Nothing for now. Your agent may still ask you for a folder, here or on your Profile page.',
  request: (agent, folder) => `${agent} asks to read the folder ${folder}`,
  counted: ({ files, bytes, more }) => `${more ? 'more than ' : ''}${files} ${files === 1 ? 'file' : 'files'}, ${sizeWords(bytes)}`,
  answers: Object.freeze(["Don't allow", 'Allow once', 'Always allow this folder']),
  alsoThere: 'You can also answer on your Profile page.',
  answeredThere: (agent, folder) => `${agent}'s request to read ${folder} was answered on your Profile page.`,
  ended: (agent, folder) => `${agent}'s request to read ${folder} ended with no answer: nothing was allowed.`,
  notTaken: (said) => (said ? `Your answer was not taken: ${said}.` : 'Your answer was not taken. You can answer on your Profile page.'),
});

/* Her three answers to a request, in the order they are offered: as the portal's three buttons. */
export const ANSWER_KINDS = Object.freeze(['decline', 'once', 'always']);

const FOLDERS = {
  gives: (g) => g.folders().length > 0,
  lines: (g) => g.folders().map(TERMINAL_SAYS.folderGiven),
  async ask(ui, g, signal, { cwd }) {
    const allowed = g.folders().map((a) => a.folder), offered = [];
    for (const place of [...USUAL_PLACES, cwd]) {
      const f = g.offered(place);
      if (!f.refused && !allowed.includes(f.folder) && !offered.includes(f.folder)) offered.push(f.folder);
    }
    const choices = [...g.folders().map((a) => ({ label: TERMINAL_SAYS.folderGiven(a), ticked: true })), ...offered.map((label) => ({ label, ticked: false }))];
    const ticks = await ui.many({ title: TERMINAL_SAYS.folders, choices: [...choices, { label: TERMINAL_SAYS.another, ticked: false }],
      said: (t) => [TERMINAL_SAYS.folders, choices.filter((_, i) => t[i]).map((c) => c.label).join(', ')].filter(Boolean).join(' · ') }, signal);
    if (ticks === null) return null;
    const add = [];
    for (const place of offered.filter((_, i) => ticks[allowed.length + i])) {
      const f = g.check(place);
      if (f.refused) ui.note(`${f.refused}.`);
      else add.push(f.folder);
    }
    if (ticks.at(-1)) {
      for (;;) {
        const typed = await ui.line({ title: TERMINAL_SAYS.typed }, signal);
        if (typed === null) return null;
        if (!typed) break;
        const f = g.check(typed);
        if (f.refused) { ui.note(`${f.refused}.`); continue; }
        if (!add.includes(f.folder) && !allowed.includes(f.folder)) add.push(f.folder);
        ui.done(f.folder);
      }
    }
    return { take: allowed.filter((_, i) => !ticks[i]), add };
  },
  apply(g, { take, add }) { for (const f of take) g.take(f); for (const f of add) g.give(f); },
};

const CHATS = {
  gives: (g) => !!g.chats?.on(),
  lines: (g) => (!g.chats ? [] : [g.chats.on() ? TERMINAL_SAYS.chatsOpen : TERMINAL_SAYS.chatsClosed]),
  async ask(ui, g, signal) {
    if (!g.chats) return false;
    const yes = await ui.one({ title: TERMINAL_SAYS.chats, lines: [TERMINAL_SAYS.chatsWhat], choices: TERMINAL_SAYS.chatsChoices }, signal);
    return yes === null ? null : yes === 1;
  },
  apply(g, open) { if (open && !g.chats.on()) g.chats.open(); },
};

/* The kinds of thing this computer gives her agent, each a row: `gives(g)` whether it gives something now, `lines(g)`
 * what it gives, a line each, `ask(ui, g, signal, at)` her choice for it, null when she stopped, and `apply(g, choice)`.
 * One more kind is one more row; the setup that reads them does not change. */
export const GIVEN_ROWS = Object.freeze([FOLDERS, CHATS]);

/**
 * The setup at the terminal, as holdLine's `give(g, signal)`: `g` is what the run gives with, { folders() the folders
 * allowed now, check(path) → { folder } or { refused }, offered(path) the same but for opening it, give(folder),
 * take(folder), chats: { on(), open() } or null }.
 * `cwd` is the folder atelier connect was started in, offered beside the usual places. → true once applied, null when
 * she stopped and nothing changed.
 */
export const setupAt = (ui, { cwd, rows = GIVEN_ROWS }) => async (g, signal) => {
  const summary = () => rows.flatMap((r) => r.lines(g));
  ui.print('');
  ui.heading(TERMINAL_SAYS.heading);
  if (rows.some((r) => r.gives(g))) {
    for (const l of summary()) ui.note(l);
    const keep = await ui.one({ title: TERMINAL_SAYS.keep, choices: TERMINAL_SAYS.keepChoices, said: (i) => TERMINAL_SAYS.keepChoices[i] }, signal);
    if (keep === null) return null;
    if (keep === 0) { ui.print(''); return true; }
  } else ui.note(TERMINAL_SAYS.nothingYet);
  const choices = [];
  for (const r of rows) {
    const c = await r.ask(ui, g, signal, { cwd });
    if (c === null || signal?.aborted) return null;
    choices.push(c);
  }
  rows.forEach((r, i) => r.apply(g, choices[i]));
  const given = rows.filter((r) => r.gives(g)).flatMap((r) => r.lines(g));
  ui.print('');
  ui.heading(TERMINAL_SAYS.gives);
  if (given.length) for (const l of given) ui.done(l);
  else ui.note(TERMINAL_SAYS.givesNothing);
  ui.print('');
  return true;
};

/**
 * Her agent's requests asked at the terminal, as holdLine's `asks`: `asked(ask, press)` takes a request ({ id, folder,
 * files, bytes, more, agent, why }) and how to answer it as her press (`press(kind)` → { ok } or { said }), and says
 * whether it will be asked here; `gone(id, why)` says it no longer waits, 'pressed' when her press reached the machine,
 * 'over' when it ended with none; `end()` asks nothing more.
 */
export function requestsAt(ui) {
  const waiting = [];
  let now = null, stopped = false;

  async function next() {
    if (now || stopped || !waiting.length) return;
    const r = now = { ...waiting.shift(), stop: new AbortController() };
    const { agent, folder } = r.ask;
    const pick = await ui.one({ title: TERMINAL_SAYS.request(agent, folder), lines: [TERMINAL_SAYS.counted(r.ask), r.ask.why],
      choices: TERMINAL_SAYS.answers, help: TERMINAL_SAYS.alsoThere }, r.stop.signal);
    if (pick === null && !r.gone) stopped = true;
    if (pick !== null) {
      r.pressing = true;
      const sent = await r.press(ANSWER_KINDS[pick]);
      if (!sent.ok) ui.note(TERMINAL_SAYS.notTaken(sent.said));
    }
    now = null;
    void next();
  }

  return {
    asked(ask, press) {
      if (stopped) return false;
      waiting.push({ ask, press });
      void next();
      return true;
    },
    gone(id, why) {
      const at = waiting.findIndex((w) => w.ask.id === id);
      if (at >= 0) { waiting.splice(at, 1); return; }
      if (now?.ask.id !== id || now.pressing || now.gone) return;
      now.gone = why;
      now.stop.abort();
      ui.note((why === 'pressed' ? TERMINAL_SAYS.answeredThere : TERMINAL_SAYS.ended)(now.ask.agent, now.ask.folder));
    },
    end() { stopped = true; waiting.length = 0; now?.stop.abort(); },
  };
}
