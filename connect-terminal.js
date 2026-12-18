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
 * Commands are a row of their own (RUN): switched on only here, by her typing this computer's name, never by a flag, a
 * variable or a file; once on, her level is chosen here, above the start only where the wall holds, allow everything
 * for an hour or always, and Turn off is here too.
 *
 * The door to her running Claude Code sessions is a row of its own after her chats, only where her computer offered it
 * at its last joining, opened only here, on her own entry, and closed here by her No. Once she opens it, where that
 * computer read the door's later words and took this computer's own word, she chooses here how questions reach her
 * sessions (Ask me each time first) and which of them (the ones she marked first), what each higher choice means said
 * before she picks: her standing word, set here alone.
 *
 * Tasks are a row of their own after commands, only where her computer offered them at its last joining: what a task
 * means said whole first, then switched on only here, by her typing this computer's name, as commands are; where that
 * computer took this computer's own word, she then chooses how tasks start (Ask me each time first); once on, her level
 * or Turn off.
 *
 * While the line is held: her agent's request for a folder asked here (terminalAsker), the asker connect-line.js asks
 * one at a time, Don't allow first; what she picks goes up as her press, the very op the portal's buttons send. A
 * request to run a command is asked the same way, the command whole or not asked here, Don't run first. And her press on a question of
 * her agent to one of her running sessions, shown whole or not asked here, Don't send first; and on a task, shown whole
 * or not asked here, Don't start first.
 */
import { outsideLine, wholeLine, linesWhole } from './terminal-select.js';
import { DOOR_HERS, DOOR_LEVELS, DOOR_REACHES, TASK_HERS, TASK_LEVELS } from './machine.js';
import { SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS } from './limits.js';
import { localTime } from './session.js';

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
  chatsChoices: Object.freeze(['No', 'Yes, until you close them']),
  chatsOpen: (since) => `Your Claude chats: open${since ? `, since ${localTime(since)}` : ''}. atelier connect chats off closes them.`,
  chatsClosed: 'Your Claude chats: closed until you open them.',
  chatsOnceAFolder: 'Your Claude chats can be given once a folder is.',
  doorOpen: (agent, level = 'ask', reach = 'marked') => `Questions from ${outsideLine(agent, SAID_NAME_CHARS)} to your Claude Code sessions running here, in the folders you give: ${DOOR_HERS.levels[level]} · ${DOOR_HERS.reaches[reach]}${level === 'always' ? '' : ' · open until atelier connect ends'}`,
  doorClosed: 'Questions to your Claude Code sessions: closed until you open them here.',
  doorOnceAFolder: 'Questions to your Claude Code sessions can be let through once a folder is given.',
  doorNotOpened: 'Questions to your Claude Code sessions were not let through: this computer\'s line is signed in as another person.',
  pressed: (agent, name, button) => `${agent}'s question to your session ${name} · ${button}`,
  gives: 'This computer gives your agent:',
  givesNothing: 'No folder is given. Your agent may still ask you for one, here or on your Profile page.',
  request: (agent, folder) => `${agent} asks to read the folder ${folder}`,
  answers: Object.freeze(["Don't allow", 'Allow once', 'Always allow this folder']),
  sent: (request, answer) => `${request} · ${answer}: sent, and it counts once your computer hands it back here`,
  answeredInDialog: (request, answer) => `${request} · ${answer} in the system's dialog: sent, and it counts once your computer hands it back here`,
  sealedSent: (request, answer) => `${request} · ${answer}: done on this computer, and said to your computer`,
  sealedInDialog: (request, answer) => `${request} · ${answer} in the system's dialog: done on this computer, and said to your computer`,
  alsoThere: 'You can also answer on your Profile page.',
  stay: 'Keep this computer connected after this window closes and after a restart?',
  stayMac: 'macOS may then ask whether "node" may access a folder in Documents, Desktop or Downloads, the first time one is read: node is atelier\'s own program, so allow it.',
  stayOffChoices: Object.freeze(['No', 'Yes, keep it connected']),
  stayOnChoices: Object.freeze(['Yes, keep it connected', 'No, only while atelier connect runs in a window']),
  stays: 'This computer stays connected after this window closes and after a restart',
  stayMend: 'This computer is set to stay connected, but it would not start as it is: change what this computer gives and pick Yes to set it up again',
  stayYes: 'This computer now stays connected, also without this window.',
  chatsNotOpened: (said) => `Your Claude chats were not opened: ${said}. You can open them on your Profile page.`,
  notGiven: (folder) => `${folder} was not given: this computer's line is signed in as another person.`,
  runs: 'Let your agent run commands on this computer?',
  runsWhat: Object.freeze([
    'Once you let your agent run commands on your computer, it can do on that computer most of what you can do in a terminal. We hold it back three ways. It asks you first for anything that deletes, sends, installs or runs a script; a command that only reads, like ls or grep, in a folder you gave, runs without asking. It is refused your passwords, keys and logged-in sessions, where your computer lets us enforce that. You can see and stop everything it did.',
    'What we cannot promise. A message, web page or file your agent reads can try to talk it into something. If you say yes to a command you did not read, or set it to run everything without asking, that command runs as you. Whatever a command shows your agent can leave your computer. Your approval is only as safe as your phone, your Signal account and our servers.',
    'Read each request before you answer it. "Allow everything" runs commands without showing them to you first, for an hour or always: choose it only for a computer and folders you trust your agent with.',
  ]),
  runsChoices: Object.freeze(['No', 'Yes']),
  runsType: (name) => `To switch it on, type this computer's name: ${name}`,
  runsOtherWord: (name) => `That is not ${name}: commands stay off.`,
  runsOn: 'Your agent can run commands here as you. A command that only reads runs at once; any other is asked unless you allowed it.',
  runsOff: 'Commands: off.',
  runsLevel: (level, until) => `Commands: on · ${level === 'everything' ? (until === null ? 'Allow everything, always' : `Allow everything until ${localTime(new Date(until).toISOString())}`) : level === 'kind' ? 'Always allow kinds you chose' : 'Ask unless it only reads'}`,
  runsNoWall: 'Commands do not run on this computer: it cannot keep a command away from your passwords, your keys and atelier\'s own files.',
  runsChange: 'Commands on this computer',
  runsKeep: 'Keep it as it is',
  runsLevels: Object.freeze({ ask: 'Ask unless it only reads', kind: 'Always allow kinds you chose', everything: 'Allow everything for an hour, while this connection runs', always: 'Allow everything, always' }),
  runsTurnOff: 'Turn off',
  runsKinds: (kinds, inForce) => `${inForce ? 'Always allowed' : 'Kinds kept, not in use now'}: ${kinds.map((k) => outsideLine(k, SAID_PATH_CHARS)).join(', ')}`,
  runsTakeBack: 'Remove a kind allowed always',
  runsKindsTicks: 'Kinds allowed always: untick one to remove it',
  runsForgets: 'Ask unless it only reads forgets every kind you allowed always; Allow everything keeps them, not in use, for when you choose your kinds again.',
  runsNotOn: 'Commands were not switched on: this computer\'s line is signed in as another person.',
  run: (agent) => `${agent} asks to run a command on this computer`,
  runIn: (folder) => (folder === null ? 'in an empty folder of its own' : `in ${folder}`),
  runAnswers: Object.freeze(["Don't run", 'Run once']),
  runKind: (kind) => `Always allow ${kind}`,
  runWaits: 'Your answer waits on your Profile page, under Connected computers.',
  runSent: (title, answer) => `${title} · ${answer}: done on this computer, and said to your computer`,
  tasksOn: (agent, level) => `Tasks from ${outsideLine(agent, SAID_NAME_CHARS)} for a new Claude Code session here, as you: on · ${TASK_HERS.levels[level]}. atelier connect tasks off switches them off.`,
  tasksOff: 'Tasks for a new Claude Code session: off.',
  tasksOnceAFolder: 'Tasks for a new Claude Code session can be switched on once a folder is given.',
  tasksOtherWord: (name) => `That is not ${name}: tasks stay off.`,
  tasksChange: 'Tasks for a new Claude Code session on this computer',
  tasksNotOn: 'Tasks were not switched on: this computer\'s line is signed in as another person.',
  taskPressed: (agent, button) => `${agent}'s task · ${button}`,
  tasksRow: 'Tasks',
  tasksShown: (level) => `on · ${TASK_HERS.levels[level]}`,
  tasksShownOff: 'off',
});

/* Her three answers to a request, in the order they are offered, as an asker answers them: the portal's three buttons. */
export const ASKER_ANSWERS = Object.freeze(['no', 'once', 'always']);
/* Her two answers to a question to a running session, in the order DOOR_HERS.pressButtons offers them. */
export const PRESS_ANSWERS = Object.freeze(['no', 'send']);
/* Her two answers to a task, in the order TASK_HERS.pressButtons offers them. */
export const TASK_ANSWERS_HERE = Object.freeze(['no', 'start']);
/* Her two answers to an answer she held to read first, in the order DOOR_HERS.releaseButtons offers them. */
export const RELEASE_ANSWERS = Object.freeze(['keep', 'go']);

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
  lines: (g) => (!g.chats ? [] : [g.chats.on() ? TERMINAL_SAYS.chatsOpen(g.chats.since?.()) : TERMINAL_SAYS.chatsClosed]),
  async ask(ui, g, signal, { folders }) {
    if (!g.chats) return false;
    if (!folders.length) { ui.note(g.chats.on() ? TERMINAL_SAYS.chatsOpen(g.chats.since?.()) : TERMINAL_SAYS.chatsOnceAFolder); return false; }
    const yes = await ui.one({ title: TERMINAL_SAYS.chats, lines: [TERMINAL_SAYS.chatsWhat], choices: TERMINAL_SAYS.chatsChoices }, signal);
    return yes === null ? null : yes === 1;
  },
  async apply(g, open) {
    if (!open || g.chats.on()) return [];
    const r = await g.chats.open();
    return r && r.code !== 0 ? [TERMINAL_SAYS.chatsNotOpened(r.said)] : [];
  },
};

/* Commands: off until she types this computer's name here; once on, her level (allow everything for an hour or always),
 * the kinds she allowed always, each one she unticks taken back, or Turn off. Where the wall does not hold
 * they never run: nothing switches them on, and where they were on, Turn off alone is offered. */
const RUN = {
  gives: (g) => !!g.run?.here() && g.run.on(),
  lines: (g) => (!g.run ? [] : !g.run.here() ? [TERMINAL_SAYS.runsNoWall] : g.run.on()
    ? [TERMINAL_SAYS.runsLevel(g.run.level(), g.run.until()), ...(g.run.kinds?.().length ? [TERMINAL_SAYS.runsKinds(g.run.kinds(), g.run.level() === 'kind')] : []), TERMINAL_SAYS.runsOn]
    : [TERMINAL_SAYS.runsOff]),
  async ask(ui, g, signal) {
    if (!g.run || (!g.run.here() && !g.run.on())) return false;
    if (!g.run.on()) {
      const yes = await ui.one({ title: TERMINAL_SAYS.runs, lines: TERMINAL_SAYS.runsWhat, choices: TERMINAL_SAYS.runsChoices }, signal);
      if (yes === null) return null;
      if (yes !== 1) return false;
      const typed = await ui.line({ title: TERMINAL_SAYS.runsType(g.run.name) }, signal);
      if (typed === null) return null;
      if (typed.toLowerCase() !== g.run.name.toLowerCase()) { ui.note(TERMINAL_SAYS.runsOtherWord(g.run.name)); return false; }
      return { on: true };
    }
    const levels = g.run.here() ? Object.keys(TERMINAL_SAYS.runsLevels) : [], kinds = g.run.kinds?.() ?? [];
    const choices = [TERMINAL_SAYS.runsKeep, ...levels.map((l) => TERMINAL_SAYS.runsLevels[l]), ...(kinds.length ? [TERMINAL_SAYS.runsTakeBack] : []), TERMINAL_SAYS.runsTurnOff];
    const pick = await ui.one({ title: TERMINAL_SAYS.runsChange, lines: !g.run.here() ? [TERMINAL_SAYS.runsNoWall] : kinds.length ? [TERMINAL_SAYS.runsForgets] : [], choices }, signal);
    if (pick === null) return null;
    if (choices[pick] === TERMINAL_SAYS.runsTakeBack) {
      const ticks = await ui.many({ title: TERMINAL_SAYS.runsKindsTicks, choices: kinds.map((k) => ({ label: outsideLine(k, SAID_PATH_CHARS), ticked: true })) }, signal);
      return ticks === null ? null : { takeBack: kinds.filter((_, i) => !ticks[i]) };
    }
    return pick === 0 ? false : pick === choices.length - 1 ? { off: true } : { level: levels[pick - 1] };
  },
  apply(g, choice) {
    if (!choice) return [];
    if (choice.on) return g.run.switchOn() ? [] : [TERMINAL_SAYS.runsNotOn];
    if (choice.off) { g.run.off(); return []; }
    if (choice.takeBack) { for (const kind of choice.takeBack) g.run.takeBack(kind); return []; }
    g.run.setLevel(choice.level);
    return [];
  },
};

/* The door: opened or closed by her answer here; once open, where her computer reads it, her level and her reach chosen
 * here, lowest first, each higher one's meaning said before she picks. → { open, level?, reach? }, or null when she stopped. */
const DOOR = {
  gives: (g) => !!g.door?.on(),
  lines: (g) => (!g.door ? [] : [g.door.on() ? TERMINAL_SAYS.doorOpen(g.door.agent, g.door.level?.(), g.door.reach?.()) : TERMINAL_SAYS.doorClosed]),
  async ask(ui, g, signal, { folders }) {
    if (!g.door) return false;
    if (!folders.length) { ui.note(g.door.on() ? TERMINAL_SAYS.doorOpen(g.door.agent, g.door.level?.(), g.door.reach?.()) : TERMINAL_SAYS.doorOnceAFolder); return { open: g.door.on() }; }
    const yes = await ui.one({ title: DOOR_HERS.setup(g.door.agent), lines: [DOOR_HERS.setupMeans], choices: DOOR_HERS.setupAnswers }, signal);
    if (yes === null) return null;
    if (yes !== 1 || !g.door.reads) return { open: yes === 1 };
    const level = await ui.one({ title: DOOR_HERS.level(g.door.agent), lines: [DOOR_HERS.levelMeans], choices: DOOR_LEVELS.map((l) => DOOR_HERS.levels[l]) }, signal);
    if (level === null) return null;
    const reach = await ui.one({ title: DOOR_HERS.reach(g.door.agent), lines: [DOOR_HERS.anyMeans], choices: DOOR_REACHES.map((r) => DOOR_HERS.reaches[r]) }, signal);
    if (reach === null) return null;
    return { open: true, level: DOOR_LEVELS[level], reach: DOOR_REACHES[reach] };
  },
  apply(g, choice) {
    if (!g.door || !choice) return [];
    if (choice.open !== g.door.on() && !(choice.open ? g.door.open() : g.door.close())) return [TERMINAL_SAYS.doorNotOpened];
    return choice.open && choice.level && !g.door.standing({ level: choice.level, reach: choice.reach }) ? [TERMINAL_SAYS.doorNotOpened] : [];
  },
};

/* Tasks: off until she reads what they mean and types this computer's name here; where her computer took this computer's
 * own word, her level chosen next, lowest first; once on, her level or Turn off. → { on, level? }, { level }, { off }, false
 * or null when she stopped. */
const TASKS = {
  label: TERMINAL_SAYS.tasksRow,
  shown: (g) => (!g.tasks ? null : g.tasks.on() ? TERMINAL_SAYS.tasksShown(g.tasks.level()) : TERMINAL_SAYS.tasksShownOff),
  /* A setup chosen whole never switches tasks on, since only her typing this computer's name does: a reading one switches them off, the others leave them. */
  setup: (g, kind) => ({ choice: g.tasks?.on() && kind === 'read' ? { off: true } : false }),
  gives: (g) => !!g.tasks?.on(),
  lines: (g) => (!g.tasks ? [] : [g.tasks.on() ? TERMINAL_SAYS.tasksOn(g.tasks.agent, g.tasks.level()) : TERMINAL_SAYS.tasksOff]),
  async ask(ui, g, signal, { folders }) {
    if (!g.tasks) return false;
    const levels = g.tasks.here() ? [...TASK_LEVELS] : [];
    if (!g.tasks.on()) {
      if (!folders.length) { ui.note(TERMINAL_SAYS.tasksOnceAFolder); return false; }
      const yes = await ui.one({ title: TASK_HERS.switch(g.tasks.agent), lines: TASK_HERS.switchMeans, choices: TASK_HERS.switchAnswers }, signal);
      if (yes === null) return null;
      if (yes !== 1) return false;
      const typed = await ui.line({ title: TERMINAL_SAYS.runsType(g.tasks.name) }, signal);
      if (typed === null) return null;
      if (typed.toLowerCase() !== g.tasks.name.toLowerCase()) { ui.note(TERMINAL_SAYS.tasksOtherWord(g.tasks.name)); return false; }
      if (!levels.length) return { on: true };
      const level = await ui.one({ title: TASK_HERS.level(g.tasks.agent), lines: [TASK_HERS.levelMeans], choices: levels.map((l) => TASK_HERS.levels[l]) }, signal);
      return level === null ? null : { on: true, level: levels[level] };
    }
    const choices = [TERMINAL_SAYS.runsKeep, ...levels.map((l) => TASK_HERS.levels[l]), TERMINAL_SAYS.runsTurnOff];
    const pick = await ui.one({ title: TERMINAL_SAYS.tasksChange, lines: levels.length ? [TASK_HERS.levelMeans] : [], choices }, signal);
    if (pick === null) return null;
    return pick === 0 ? false : pick === choices.length - 1 ? { off: true } : { level: levels[pick - 1] };
  },
  apply(g, choice) {
    if (!g.tasks || !choice) return [];
    if (choice.off) { g.tasks.off(); return []; }
    if (choice.on && !g.tasks.switchOn()) return [TERMINAL_SAYS.tasksNotOn];
    return choice.level && !g.tasks.setLevel(choice.level) ? [TERMINAL_SAYS.tasksNotOn] : [];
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
export const GIVEN_ROWS = Object.freeze([FOLDERS, CHATS, DOOR, RUN, TASKS, STAY]);

/**
 * The setup at the terminal, as holdLine's `give(g, signal)`: `g` is what the run gives with, { folders() the folders
 * allowed now, check(path) → { folder } or { refused }, offered(path) the same but for opening it, give(folder),
 * take(folder), chats: { on(), open(), since?() } or null, door: { agent, on(), open(), close() } or null } (connect-line.js
 * givingAt), `since()` when they were last opened or closed. `cwd` is the folder atelier connect was started in, offered
 * beside the usual places; `stay` = { on, well, set(want) → { said } or { why } } where this computer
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

/* The terminal's own question for a request (terminalAsker). */
const terminalQuestion = (ui, sealed) => ({
  async folder(ask, signal) {
    const folder = wholeLine(ask.folder, SAID_PATH_CHARS);
    if (!folder) return null;
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', why = outsideLine(ask.why, SAID_WHY_CHARS);
    const title = TERMINAL_SAYS.request(agent, folder);
    const pick = await ui.one({ title, outside: true, whole: true, pending: true, quoted: why ? [why] : [],
      choices: TERMINAL_SAYS.answers, help: TERMINAL_SAYS.alsoThere, said: (i) => (sealed ? TERMINAL_SAYS.sealedSent : TERMINAL_SAYS.sent)(title, TERMINAL_SAYS.answers[i]) }, signal);
    return pick === null ? null : ASKER_ANSWERS[pick];
  },
  /* Her agent's request to run a command: the command whole on its own, where it runs, the agent's line why as its words,
   * why it is always asked, the files closed to it and the folders not given to it; Don't run first. Where this
   * computer's own word does not count, it is shown and left to her Profile page, nothing asked. → 'no', 'once', 'kind'
   * or null. */
  async run(ask, signal) {
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', why = outsideLine(ask.why, SAID_WHY_CHARS), title = TERMINAL_SAYS.run(agent);
    const folder = ask.folder === null ? null : wholeLine(ask.folder, SAID_PATH_CHARS);
    if (ask.folder !== null && !folder) return null;
    const lines = [TERMINAL_SAYS.runIn(folder), ...(ask.asksSaid ? [ask.asksSaid] : []), ...ask.notes];
    if (!ask.here) {
      for (const l of [title, ask.command, ...(why ? [why] : []), ...lines, TERMINAL_SAYS.runWaits]) ui.note(l);
      return null;
    }
    const choices = [...TERMINAL_SAYS.runAnswers, ...(ask.kind ? [TERMINAL_SAYS.runKind(ask.kind)] : [])], answers = ['no', 'once', 'kind'];
    const pick = await ui.one({ title, quoted: [ask.command, ...(why ? [why] : [])], after: lines, whole: true, wholeQuoted: true, pending: true,
      choices, help: TERMINAL_SAYS.alsoThere, said: (i) => TERMINAL_SAYS.runSent(title, choices[i]) }, signal);
    return pick === null ? null : answers[pick];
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
    const pick = await ui.one({ title: DOOR_HERS.press(agent, name, project), outside: true, whole: true, wholeQuoted: true, quoted: lines, after: [DOOR_HERS.mode],
      choices: buttons, said: (i) => TERMINAL_SAYS.pressed(agent, name, buttons[i]) }, signal);
    return pick === null ? null : PRESS_ANSWERS[pick];
  },

  /* Her press on a task: the agent and the folder, the task whole, each of its lines drawn apart as words from outside, the
   * one warning line, then Don't start first. A folder that cannot be shown whole on one line, or a task that cannot be
   * drawn whole on the screen, is not asked here. → 'no', 'start', or null when nothing was picked here. */
  async task(ask, signal) {
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', folder = wholeLine(ask.folder, SAID_PATH_CHARS), lines = linesWhole(ask.task);
    if (!folder || !lines) return null;
    const buttons = TASK_HERS.pressButtons;
    const pick = await ui.one({ title: TASK_HERS.press(agent, folder), outside: true, whole: true, wholeQuoted: true, quoted: lines, after: [TASK_HERS.warning],
      choices: buttons, said: (i) => TERMINAL_SAYS.taskPressed(agent, buttons[i]) }, signal);
    return pick === null ? null : TASK_ANSWERS_HERE[pick];
  },

  /* Her answer to an answer she held to read first: the session's name, the answer whole, each of its lines drawn apart as
   * words from outside, then Keep it here first. An answer that cannot be drawn whole on the screen is not asked here.
   * → 'keep', 'go', or null when nothing was picked here. */
  async release(ask, signal) {
    const agent = outsideLine(ask.agent, SAID_NAME_CHARS) || '?', name = wholeLine(ask.name, SAID_PATH_CHARS);
    const lines = linesWhole(ask.answer);
    if (!name || !lines) return null;
    const buttons = DOOR_HERS.releaseButtons;
    const pick = await ui.one({ title: DOOR_HERS.release(agent, name), outside: true, whole: true, wholeQuoted: true, quoted: lines, choices: buttons,
      said: (i) => TERMINAL_SAYS.pressed(agent, name, buttons[i]) }, signal);
    return pick === null ? null : RELEASE_ANSWERS[pick];
  },
});

/* Her agent's request asked at the terminal, as connect-line.js's asker: the folder and the agent's line why, drawn
 * apart as words from outside, then her three answers, Don't allow first; nothing of the folder is read before she
 * answers. With `dialog` (connect-dialog.js dialogAsker) it is asked in the system's dialog at once too, so it is seen
 * when this window is not: the first answer is hers, the other question is withdrawn, and an answer in the dialog is
 * said in the window. Her answer is left as sent, and the line says it taken once her word came back and was obeyed (connect-line.js);
 * `sealed`, on the sealed line, where it is done here first and said to her computer as her own word. The agent's name and
 * its why are one bounded line each; a folder that cannot be shown whole, or a question that cannot be drawn whole on
 * the screen, is not asked here. → 'no', 'once', 'always', or null when nothing was picked here. */
export const terminalAsker = (ui, { dialog = null, sealed = false } = {}) => {
  const here = terminalQuestion(ui, sealed);
  if (!dialog) return here;
  return {
    async folder(ask, signal) {
      const asked = [new AbortController(), new AbortController()];
      const stop = () => asked.forEach((c) => c.abort());
      signal?.addEventListener('abort', stop, { once: true });
      try {
        return await new Promise((resolve) => {
          let left = 2;
          [here, dialog].forEach((asker, i) => asker.folder(ask, asked[i].signal).catch(() => null).then((answer) => {
            if (left === 0) return;
            if (!ASKER_ANSWERS.includes(answer)) { left -= 1; if (left === 0) resolve(null); return; }
            left = 0;
            asked[1 - i].abort();
            if (asker === dialog) {
              const folder = wholeLine(ask.folder, SAID_PATH_CHARS);
              if (folder) ui.note((sealed ? TERMINAL_SAYS.sealedInDialog : TERMINAL_SAYS.answeredInDialog)(TERMINAL_SAYS.request(outsideLine(ask.agent, SAID_NAME_CHARS) || '?', folder), TERMINAL_SAYS.answers[ASKER_ANSWERS.indexOf(answer)]));
            }
            resolve(answer);
          }));
        });
      } finally { signal?.removeEventListener('abort', stop); }
    },
    run: here.run,
    session: here.session,
    release: here.release,
    task: here.task,
  };
};
