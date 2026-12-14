/* atelier connect · the person at the terminal where it runs, and what each of her choices does there (the drawing is
 * terminal-select.js).
 *
 * As the run starts, before its line opens: what this computer gives her agent, said and changed (setupAt). Each kind of
 * thing given is one row of GIVEN_ROWS: what it says it gives now, the question that changes it, and what her answer does,
 * applied only once every question was answered, so Ctrl-C leaves nothing half-given. A first run, or one where nothing
 * is given, asks each row's question; a run where something is given says it in a few lines and asks once whether to
 * change it, Enter alone keeping it.
 *
 * The last row is whether this computer stays connected after the window closes and after a restart (connect-stay.js):
 * Yes sets it up as `atelier connect stay on` does, and the system starts the background at once; it finds this run
 * holding the line and takes it over once this window is closed, so nothing changes under her eyes.
 *
 * The door to her running Claude Code sessions is a row of its own after her chats, only where her computer offered it
 * at its last joining, opened only here, on her own entry, and closed here by her No.
 *
 * While the line is held: her agent's request for a folder asked here (terminalAsker), the asker connect-line.js asks
 * one at a time, Don't allow first; what she picks goes up as her press, the very op the portal's buttons send. And her
 * press on a question of her agent to one of her running sessions, shown whole or not asked here, Don't send first.
 */
import { outsideLine, wholeLine, linesWhole } from './terminal-select.js';
import { DOOR_HERS } from './machine.js';
import { SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS } from './limits.js';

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
  anotherKeys: 'Enter on Another folder… to type one',
  none: 'none',
  typed: 'Another folder, from your home folder, like Documents/invoices',
  givenAlready: (folder) => `${outsideLine(folder, SAID_PATH_CHARS)} is given already, by that name: nothing changed.`,
  folderGiven: ({ folder, kind }) => `${outsideLine(folder, SAID_PATH_CHARS)} · ${kind === 'once' ? 'allowed once' : 'always allowed'}`,
  chats: 'Let your agent ask your Claude chats in the folders you give?',
  chatsWhat: 'It could see the list of your Claude chats whose project is in a folder you give here, and ask a copy of one a question. Your chat files stay on this computer: only their titles, folders, dates and sizes and the copies\' answers reach your agent. The copies use your own Claude.',
  chatsChoices: (lasts) => ['No', `Yes, ${CHATS_LAST[lasts]}`],
  chatsOpen: (lasts) => `Your Claude chats in the folders you give, ${CHATS_LAST[lasts]}`,
  chatsClosed: 'Your Claude chats: closed. They close each time this computer connects again.',
  chatsOnceAFolder: 'Your Claude chats can be given once a folder is.',
  doorOpen: (agent) => `Questions from ${outsideLine(agent, SAID_NAME_CHARS)} to your Claude Code sessions running here, in the folders you give, each sent only once you press Send, until atelier connect ends`,
  doorClosed: 'Questions to your Claude Code sessions: closed. They close each time this computer connects again.',
  doorOnceAFolder: 'Questions to your Claude Code sessions can be let through once a folder is given.',
  doorNotOpened: 'Questions to your Claude Code sessions were not let through: this computer\'s line is signed in as another person.',
  pressed: (agent, name, button) => `${agent}'s question to your session ${name} · ${button}`,
  gives: 'This computer gives your agent:',
  givesNothing: 'No folder is given. Your agent may still ask you for one, here or on your Profile page.',
  request: (agent, folder) => `${agent} asks to read the folder ${folder}`,
  answers: Object.freeze(["Don't allow", 'Allow once', 'Always allow this folder']),
  sent: (request, answer) => `${request} · ${answer}: sent, and it counts once your computer hands it back here`,
  alsoThere: 'You can also answer on your Profile page.',
  stay: 'Keep this computer connected after this window closes and after a restart?',
  stayMac: 'macOS may then ask whether "node" may access a folder in Documents, Desktop or Downloads, the first time one is read: node is atelier\'s own program, so allow it.',
  stayOffChoices: Object.freeze(['No', 'Yes, keep it connected']),
  stayOnChoices: Object.freeze(['Yes, keep it connected', 'No, only while atelier connect runs in a window']),
  stays: 'This computer stays connected after this window closes and after a restart',
  stayMend: 'This computer is set to stay connected, but it would not start as it is: change what this computer gives and pick Yes to set it up again',
  stayYes: 'This computer now stays connected: you can close this window whenever you like, and the line goes on without it.',
  chatsNotOpened: (said) => `Your Claude chats were not opened: ${said}. You can open them on your Profile page.`,
  notGiven: (folder) => `${folder} was not given: this computer's line is signed in as another person.`,
});

/* How long her chats opened at a terminal stay open, by the line that keeps them: a window's run, or the background's
 * line, which outlives the window and ends when this computer is disconnected. */
const CHATS_LAST = Object.freeze({ window: 'until atelier connect ends', background: 'until this computer is disconnected' });

/* Her three answers to a request, in the order they are offered, as an asker answers them: the portal's three buttons. */
export const ASKER_ANSWERS = Object.freeze(['no', 'once', 'always']);
/* Her two answers to a question to a running session, in the order DOOR_HERS.pressButtons offers them. */
export const PRESS_ANSWERS = Object.freeze(['no', 'send']);

const FOLDERS = {
  gives: (g) => g.folders().length > 0,
  lines: (g) => g.folders().map(TERMINAL_SAYS.folderGiven),
  async ask(ui, g, signal, { cwd }) {
    const given = g.folders(), allowed = given.map((a) => a.folder), offered = [];
    for (const place of [...USUAL_PLACES, cwd]) {
      const f = g.offered(place);
      if (!f.refused && wholeLine(f.folder, SAID_PATH_CHARS) && !allowed.includes(f.folder) && !offered.includes(f.folder)) offered.push(f.folder);
    }
    const choices = [...given.map((a) => ({ label: TERMINAL_SAYS.folderGiven(a), ticked: true })), ...offered.map((label) => ({ label, ticked: false }))];
    const named = (t) => choices.filter((_, i) => t[i]).map((c) => c.label).join(', ') || (t.at(-1) ? '' : TERMINAL_SAYS.none);
    const ticks = await ui.many({ title: TERMINAL_SAYS.folders, choices: [...choices, { label: TERMINAL_SAYS.another, ticked: false, opens: true }],
      help: ui.keys ? TERMINAL_SAYS.anotherKeys : undefined, said: (t) => [TERMINAL_SAYS.folders, named(t)].filter(Boolean).join(' · ') }, signal);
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
        if (add.includes(f.folder) || allowed.includes(f.folder)) { ui.note(TERMINAL_SAYS.givenAlready(f.folder)); continue; }
        add.push(f.folder);
        ui.done(f.folder);
      }
    }
    const take = allowed.filter((_, i) => !ticks[i]);
    return { take, add, given: [...allowed.filter((f) => !take.includes(f)), ...add] };
  },
  after: (choice) => ({ folders: choice.given }),
  none: TERMINAL_SAYS.givesNothing,
  apply(g, { take, add }) { for (const f of take) g.take(f); return add.filter((f) => g.give(f) === false).map(TERMINAL_SAYS.notGiven); },
};

const CHATS = {
  gives: (g) => !!g.chats?.on(),
  lines: (g) => (!g.chats ? [] : [g.chats.on() ? TERMINAL_SAYS.chatsOpen(g.chats.lasts ?? 'window') : TERMINAL_SAYS.chatsClosed]),
  async ask(ui, g, signal, { folders }) {
    if (!g.chats) return false;
    if (!folders.length) { ui.note(g.chats.on() ? TERMINAL_SAYS.chatsOpen(g.chats.lasts ?? 'window') : TERMINAL_SAYS.chatsOnceAFolder); return false; }
    const yes = await ui.one({ title: TERMINAL_SAYS.chats, lines: [TERMINAL_SAYS.chatsWhat], choices: TERMINAL_SAYS.chatsChoices(g.chats.lasts ?? 'window') }, signal);
    return yes === null ? null : yes === 1;
  },
  async apply(g, open) {
    if (!open || g.chats.on()) return [];
    const r = await g.chats.open();
    return r && r.code !== 0 ? [TERMINAL_SAYS.chatsNotOpened(r.said)] : [];
  },
};

const DOOR = {
  gives: (g) => !!g.door?.on(),
  lines: (g) => (!g.door ? [] : [g.door.on() ? TERMINAL_SAYS.doorOpen(g.door.agent) : TERMINAL_SAYS.doorClosed]),
  async ask(ui, g, signal, { folders }) {
    if (!g.door) return false;
    if (!folders.length) { ui.note(g.door.on() ? TERMINAL_SAYS.doorOpen(g.door.agent) : TERMINAL_SAYS.doorOnceAFolder); return g.door.on(); }
    const yes = await ui.one({ title: DOOR_HERS.setup(g.door.agent), lines: [DOOR_HERS.setupMeans], choices: DOOR_HERS.setupAnswers }, signal);
    return yes === null ? null : yes === 1;
  },
  apply(g, open) {
    if (!g.door || open === g.door.on()) return [];
    return (open ? g.door.open() : g.door.close()) ? [] : [TERMINAL_SAYS.doorNotOpened];
  },
};

const STAY = {
  gives: (g) => g.stay?.on === true,
  lines: (g) => (!g.stay?.on ? [] : [g.stay.well ? TERMINAL_SAYS.stays : TERMINAL_SAYS.stayMend]),
  async ask(ui, g, signal, { system }) {
    if (!g.stay) return false;
    const on = g.stay.on;
    const pick = await ui.one({ title: TERMINAL_SAYS.stay, lines: system === 'darwin' ? [TERMINAL_SAYS.stayMac] : [],
      choices: on ? TERMINAL_SAYS.stayOnChoices : TERMINAL_SAYS.stayOffChoices }, signal);
    return pick === null ? null : on === (pick === 0);
  },
  async apply(g, want) {
    if (!g.stay || (want === g.stay.on && (!want || g.stay.well))) return [];
    const r = await g.stay.set(want);
    return [r.why ?? (want ? TERMINAL_SAYS.stayYes : r.said)];
  },
};

/* The kinds of thing this computer gives her agent, each a row: `gives(g)` whether it gives something now, `lines(g)`
 * what it gives, a line each, `ask(ui, g, signal, at)` her choice for it, null when she stopped, and `apply(g, choice)`,
 * which answers the lines it has to say; `after(choice)`, where a row has it, what its choice means for the rows asked
 * after it, read in their `at`; `none`, where a row has it, the line the closing summary says when it gives nothing. One
 * more kind is one more row; the setup that reads them does not change. */
export const GIVEN_ROWS = Object.freeze([FOLDERS, CHATS, DOOR, STAY]);

/**
 * The setup at the terminal, as holdLine's `give(g, signal)`: `g` is what the run gives with, { folders() the folders
 * allowed now, check(path) → { folder } or { refused }, offered(path) the same but for opening it, give(folder),
 * take(folder), chats: { on(), open(), lasts? } or null, door: { agent, on(), open(), close() } or null } (connect-line.js
 * givingAt), `lasts` 'background' where the
 * background's line keeps them, else the window's run. `cwd` is the folder atelier connect was
 * started in, offered beside the usual places; `stay` = { on, well, set(want) → { said } or { why } } where this computer
 * can stay connected, else none, `well` whether what is set up would start as it is; `system` the machine's. → true once applied, null when she stopped and nothing changed.
 */
export const setupAt = (ui, { cwd, stay = null, system = process.platform, rows = GIVEN_ROWS }) => async (giving, signal) => {
  const g = { ...giving, stay };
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
  let at = { cwd, system, folders: g.folders().map((a) => a.folder) };
  for (const r of rows) {
    const c = await r.ask(ui, g, signal, at);
    if (c === null || signal?.aborted) return null;
    choices.push(c);
    if (r.after) at = { ...at, ...r.after(c) };
  }
  const said = [];
  for (const [i, r] of rows.entries()) said.push(...await r.apply(g, choices[i]));
  for (const l of said) ui.note(l);
  const given = rows.filter((r) => r.gives(g)).flatMap((r) => r.lines(g)), none = rows.filter((r) => r.none && !r.gives(g)).map((r) => r.none);
  ui.print('');
  ui.heading(TERMINAL_SAYS.gives);
  for (const l of given) ui.done(l);
  for (const l of none) ui.note(l);
  ui.print('');
  return true;
};

/* Her agent's request asked at the terminal, as connect-line.js's asker: the folder and the agent's line why, drawn
 * apart as words from outside, then her three answers, Don't allow first; nothing of the folder is read before she
 * answers. Her answer is left as sent, and the line says it taken once her word came back and was obeyed (connect-line.js). The agent's name and
 * its why are one bounded line each; a folder that cannot be shown whole, or a question that cannot be drawn whole on
 * the screen, is not asked here. → 'no', 'once', 'always', or null when nothing was picked here. */
export const terminalAsker = (ui) => ({
  async folder(ask, signal) {
    const folder = wholeLine(ask.folder, SAID_PATH_CHARS);
    if (!folder) return null;
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', why = outsideLine(ask.why, SAID_WHY_CHARS);
    const title = TERMINAL_SAYS.request(agent, folder);
    const pick = await ui.one({ title, outside: true, whole: true, pending: true, quoted: why ? [why] : [],
      choices: TERMINAL_SAYS.answers, help: TERMINAL_SAYS.alsoThere, said: (i) => TERMINAL_SAYS.sent(title, TERMINAL_SAYS.answers[i]) }, signal);
    return pick === null ? null : ASKER_ANSWERS[pick];
  },
  /* Her press on a question of her agent to one of her running sessions: the agent, the session's name and project, the
   * question whole, each of its lines drawn apart as words from outside, what sending means, then Don't send first. A
   * name or project that cannot be shown whole on one line, a question of a line that is not one plain line, or one that
   * cannot be drawn whole on the screen, is not asked here.
   * → 'no', 'send', or null when nothing was picked here. */
  async session(ask, signal) {
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', name = wholeLine(ask.name, SAID_PATH_CHARS), project = wholeLine(ask.project, SAID_PATH_CHARS);
    const lines = linesWhole(ask.question);
    if (!name || !project || !lines) return null;
    const buttons = DOOR_HERS.pressButtons;
    const pick = await ui.one({ title: DOOR_HERS.press(agent, name, project), outside: true, whole: true, wholeQuoted: true, quoted: lines, after: [DOOR_HERS.pressMeans],
      choices: buttons, said: (i) => TERMINAL_SAYS.pressed(agent, name, buttons[i]) }, signal);
    return pick === null ? null : PRESS_ANSWERS[pick];
  },
});
