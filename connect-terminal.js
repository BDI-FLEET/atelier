/* atelier connect · the person at the terminal where it runs, and what each of her choices does there (the drawing is
 * terminal-select.js).
 *
 * As the run starts, before its line opens: what this computer gives her agent, said and changed (setupAt). Where nothing
 * is given yet she picks one of the ready setups (SETUPS: Read only, Work with me, Full access), each only a name for
 * settings she could choose one by one, or goes through every setting herself (Choose each one). Where something is
 * given, the summary (summaryOf) is a menu: she picks the one line to change and answers only that, or a different setup,
 * or nothing. Every answer is applied only once every question was answered, so Ctrl-C leaves nothing half-given, and
 * every setting is written by the same writer whichever road chose it.
 *
 * Each kind of thing given is one row of GIVEN_ROWS: its name and its words in the summary, its question, what a setup
 * makes of it (`setup`: never more than its own question could give, nothing where it is not offered here and one line
 * why), and what her answer does. A row with no `setup` (the folders, staying connected) is asked in every setup.
 *
 * Commands are switched on only here, by her typing this computer's name, never by a flag, a variable or a file: a setup
 * that switches them on, and Full access whatever it finds, asks that name once for the whole setup. Once on, her level
 * is chosen here, above the start only where the wall holds, but for Run as me, with no wall, which needs no wall and is
 * chosen only on her typing this computer's name for it, again where she chooses it alone; Full access sets it.
 *
 * The door to her running Claude Code sessions is a row only where her computer offered it at its last joining, opened
 * only here, on her own entry. Once she opens it, where that computer read the door's later words and took this
 * computer's own word, how questions reach her sessions and which of them are set here: her standing word, set here alone.
 * She chooses both as she opens it; where her computer does not take this computer's word for them yet, what she chose is
 * kept and the summary says it starts once her computer has joined.
 *
 * Tasks are a row of their own, only where her computer offered them at its last joining: what a task means said whole
 * first, then switched on only here, by her typing this computer's name, as commands are, and how tasks start chosen
 * (Ask me each time first), kept as the door's level is where it does not count yet; once on, her level or Turn off.
 * Full access switches them on at Start without asking, always, on the name she typed once for the whole setup.
 *
 * Staying connected after the window closes and after a restart (connect-stay.js) is asked once after every setup, Yes
 * first; the system starts the background at once, which takes the line over once this window is done.
 *
 * While the line is held: her agent's request for a folder asked here (terminalAsker), the asker connect-line.js asks
 * one at a time, Don't allow first; what she picks goes up as her press, the very op the portal's buttons send. A
 * request to run a command is asked the same way, the command whole or not asked here, Don't run first. And her press on a question of
 * her agent to one of her running sessions, shown whole or not asked here, Don't send first; and on a task, shown whole
 * or not asked here, Don't start first.
 */
import { outsideLine, wholeLine, linesWhole } from './terminal-select.js';
import { DOOR_HERS, DOOR_LEVELS, DOOR_REACHES, TASK_HERS, TASK_LEVELS, RUN_LEVEL_SAID, RUN_TOP_STILL_ASKS, RUN_UNWALLED_STILL_ASKS, RUN_UNWALLED_MEANS } from './machine.js';
import { SAID_NAME_CHARS, SAID_WHY_CHARS, SAID_PATH_CHARS } from './limits.js';
import { localTime } from './session.js';

/* The usual places of a person's computer, offered to tick where each is there and may be given. */
export const USUAL_PLACES = Object.freeze(['Documents', 'Desktop', 'Downloads']);

/* The cells of a ready setup's name before what it means, so each meaning starts under the one above it. */
const SETUP_NAME_CELLS = 19;

/* What the terminal says while she gives and answers. */
export const TERMINAL_SAYS = Object.freeze({
  yourAgent: 'your agent',
  setupTitle: (agent) => `How should this computer work with ${agent}?`,
  setupMeans: 'You can change any part of it later.',
  setups: Object.freeze({
    read: Object.freeze({ name: 'Read only', means: (agent, Agent) => `${Agent} reads the folders you pick. Nothing else.` }),
    work: Object.freeze({ name: 'Work with me', means: (agent, Agent) => `${Agent} reads, runs commands that only read, and asks your Claude sessions. Anything that changes or downloads asks you first.` }),
    full: Object.freeze({ name: 'Full access', means: (agent, Agent) => `${Agent} runs commands as you, starts tasks and asks any of your sessions without asking you. For a computer you would let ${agent} sit at.`,
      warn: 'Commands and tasks act as you on this computer, with nothing between your agent and your files, keys and logins; deleting and changing the system still ask you.' }),
    each: Object.freeze({ name: 'Choose each one', means: () => 'Go through every setting yourself.' }),
  }),
  whatMeans: 'What does this mean?',
  setupsMean: (agent) => [
    `Read only: ${agent} may read the folders you pick, and nothing else. Your saved Claude chats, commands, questions to your Claude Code sessions and tasks stay off.`,
    `Work with me: ${agent} may also ask your saved Claude chats in those folders, run a command that only reads, like ls or grep, without asking, and send a question to a session you marked once you say yes to it. Any other command asks you first, and tasks stay off.`,
    `Full access: ${agent} runs commands as you, sends questions to any of your sessions in those folders and starts a new Claude Code session for a task, without asking you, also after a restart. Commands and tasks act as you on this computer, with your own tools and logins and nothing between ${agent} and your files, keys and logged-in sessions: git, installs and downloads work. A command that deletes or changes the system still asks you each time. The administrator's tools, the password tools, the system's settings and the scripting of other apps are refused by their names alone, not by a wall, so a script can still do what they would. Choose it only for a computer you would let ${agent} sit at.`,
    'Below Full access, commands run inside a wall that refuses them your passwords, keys and logged-in sessions, where your computer lets us enforce that. You can see and stop everything they did.',
    'What we cannot promise. A message, web page or file your agent reads can try to talk it into something. If you say yes to a command you did not read, or let commands run without asking, that command runs as you: at Run without asking a command can change or destroy files in the folders you gave without showing you first, and at Full access it can reach anything you can on this computer. A command you let reach the internet can send out what it reads. Whatever a command shows your agent can leave your computer.',
  ],
  confirmType: (name) => `To confirm, type this computer's name: ${name}`,
  confirmOther: (name) => `That is not ${name}: nothing was changed.`,
  noName: 'This setup needs this computer\'s name typed, and atelier could not read it here: nothing was changed.',
  summaryTitle: (agent) => `This computer gives ${agent}`,
  changeMeans: 'Pick a line to change it.',
  leave: 'Nothing, leave it',
  different: 'A different setup',
  changeHint: 'Change any of this:  atelier connect',
  rows: Object.freeze({ folders: 'Folders', commands: 'Commands', sessions: 'Sessions', chats: 'Saved chats', connection: 'Connection' }),
  shownRuns: Object.freeze({ off: 'off', ask: `${RUN_LEVEL_SAID.ask} · reading runs without asking`, kind: `${RUN_LEVEL_SAID.kind} · the rest asks`,
    always: `${RUN_LEVEL_SAID.everything}, always · ${RUN_TOP_STILL_ASKS}`, unwalled: `${RUN_LEVEL_SAID.unwalled} · ${RUN_UNWALLED_STILL_ASKS}`, noWall: 'they do not run on this computer' }),
  shownRunsHour: (until) => `${RUN_LEVEL_SAID.everything} until ${localTime(new Date(until).toISOString())} · ${RUN_TOP_STILL_ASKS}`,
  shownSessions: Object.freeze({ off: 'off', marked: 'the ones you marked', any: 'any of yours in the folders', ask: 'asks you each time',
    connect: 'sent without asking until atelier connect ends', always: 'sent without asking, always' }),
  shownChats: Object.freeze({ on: 'on', off: 'off' }),
  shownStay: Object.freeze({ on: 'stays connected, also after a restart', mend: 'set to stay connected, but it would not start as it is', off: 'only while atelier connect runs in a window' }),
  leftRuns: 'Commands were left out: this computer does not run them for your agent.',
  leftDoor: 'Questions to your Claude Code sessions were left out: your computer has not offered them to this one.',
  leftChats: 'Your saved Claude chats were left out: this computer does not share them.',
  leftTasks: 'Tasks were left out: your computer has not offered them to this one.',
  notYet: 'starts once your computer has joined',
  folders: 'Folders your agent may read',
  another: 'Another folder…',
  anotherKeys: 'Enter on Another folder… to type one',
  choose: 'Choose folders…',
  chooseKeys: 'Enter on Choose folders… opens the window to pick them',
  chooseWindow: 'Choose the folders your agent may read. Hold Command to pick more than one.',
  pickWhy: Object.freeze({
    system: 'Folders are typed on this computer: the window to choose them opens on a Mac only.',
    remote: 'Folders are typed here: this terminal is reached from another computer, where the window to choose them would not be seen.',
    failed: 'The window to choose folders did not open, so type each folder instead.',
  }),
  none: 'none',
  typed: 'Another folder, from your home folder, like Documents/invoices',
  givenAlready: (folder) => `${outsideLine(folder, SAID_PATH_CHARS)} is given already, by that name: nothing changed.`,
  folderGiven: ({ folder, kind }) => `${outsideLine(folder, SAID_PATH_CHARS)} · ${kind === 'once' ? 'allowed once' : 'always allowed'}`,
  chats: 'Let your agent ask your Claude chats in the folders you give?',
  chatsShort: 'It could list your saved Claude chats in those folders and ask a copy of one a question.',
  chatsWhat: 'It could see the list of your Claude chats whose project is in a folder you give here, and ask a copy of one a question. Your chat files stay on this computer: only their titles, folders, dates and sizes and the copies\' answers reach your agent. The copies use your own Claude.',
  chatsChoices: Object.freeze(['No', 'Yes, until you close them']),
  chatsOpen: (since) => `Your Claude chats: open${since ? `, since ${localTime(since)}` : ''}. atelier connect chats off closes them.`,
  chatsOnceAFolder: 'Your Claude chats can be given once a folder is.',
  doorOpen: (agent, level = 'ask', reach = 'marked') => `Questions from ${outsideLine(agent, SAID_NAME_CHARS)} to your Claude Code sessions running here, in the folders you give: ${DOOR_HERS.levels[level]} · ${DOOR_HERS.reaches[reach]}`,
  doorOnceAFolder: 'Questions to your Claude Code sessions can be let through once a folder is given.',
  doorNotOpened: 'Questions to your Claude Code sessions were not let through: this computer\'s line is signed in as another person.',
  pressed: (agent, name, button) => `${agent}'s question to your session ${name} · ${button}`,
  request: (agent, folder) => `${agent} asks to read the folder ${folder}`,
  answers: Object.freeze(["Don't allow", 'Allow once', 'Always allow this folder']),
  sent: (request, answer) => `${request} · ${answer}: sent, and it counts once your computer hands it back here`,
  answeredInDialog: (request, answer) => `${request} · ${answer} in the system's dialog: sent, and it counts once your computer hands it back here`,
  sealedSent: (request, answer) => `${request} · ${answer}: done on this computer, and said to your computer`,
  sealedInDialog: (request, answer) => `${request} · ${answer} in the system's dialog: done on this computer, and said to your computer`,
  alsoThere: 'You can also answer on your Profile page.',
  stay: 'Keep this computer connected after this window closes and after a restart?',
  stayMac: 'macOS may then ask whether "node" may access a folder in Documents, Desktop or Downloads, the first time one is read: node is atelier\'s own program, so allow it.',
  stayChoices: Object.freeze(['Yes, keep it connected', 'No, only while atelier connect runs in a window']),
  stayYes: 'This computer now stays connected, also without this window.',
  chatsNotOpened: (said) => `Your Claude chats were not opened: ${said}. You can open them on your Profile page.`,
  notGiven: (folder) => `${folder} was not given: this computer's line is signed in as another person.`,
  runs: 'Let your agent run commands on this computer?',
  runsShort: 'It could run commands here as you. At first, anything that changes files, downloads, installs or runs a script asks you.',
  runsWhat: Object.freeze([
    'Once you let your agent run commands on your computer, it can do on that computer most of what you can do in a terminal. We hold it back three ways. At Ask me first, it asks you before anything that changes files, downloads, installs or runs a script; a command that only reads, like ls or grep, in a folder you gave, runs without asking. At Run without asking, a command that changes files in the folder it runs in, or runs a script there, runs without asking too; a command that deletes, changes the system or reaches the internet still asks you each time, and only the command you let reach the internet reaches it. It is refused your passwords, keys and logged-in sessions, where your computer lets us enforce that. You can see and stop everything it did.',
    'What we cannot promise. A message, web page or file your agent reads can try to talk it into something. If you say yes to a command you did not read, or set it to run without asking, that command runs as you: at Run without asking a command can change or destroy files in the folders you gave without showing you first. A command you let reach the internet can send out what it reads in its folder. Whatever a command shows your agent can leave your computer. Your approval is only as safe as your phone, your Signal account and our servers.',
    'Read each request before you answer it. "Run without asking" runs commands without showing them to you first, for an hour or always: choose it only for a computer and folders you trust your agent with.',
  ]),
  runsChoices: Object.freeze(['No', 'Yes']),
  runsAsMe: `Yes, ${RUN_LEVEL_SAID.unwalled.toLowerCase()}`,
  runsAsMeMeans: Object.freeze([RUN_UNWALLED_MEANS, RUN_UNWALLED_STILL_ASKS]),
  runsType: (name) => `To switch it on, type this computer's name: ${name}`,
  runsTypeAsMe: (name) => `To let commands run as you, with no wall, type this computer's name: ${name}`,
  runsAsMeOther: (name) => `That is not ${name}: how much runs without asking was not changed.`,
  runsOtherWord: (name) => `That is not ${name}: commands stay off.`,
  runsNoWall: 'Commands do not run on this computer: it cannot keep a command away from your passwords, your keys and atelier\'s own files.',
  runsChange: 'Commands on this computer',
  runsKeep: 'Keep it as it is',
  runsLevels: Object.freeze({ ask: RUN_LEVEL_SAID.ask, kind: RUN_LEVEL_SAID.kind, everything: `${RUN_LEVEL_SAID.everything} for an hour, while this connection runs`, always: `${RUN_LEVEL_SAID.everything}, always`,
    unwalled: RUN_LEVEL_SAID.unwalled }),
  runsTurnOff: 'Turn off',
  runsKinds: (kinds, inForce) => `${inForce ? 'Always allowed' : 'Kinds kept, not in use now'}: ${kinds.map((k) => outsideLine(k, SAID_PATH_CHARS)).join(', ')}`,
  runsTakeBack: 'Remove a kind allowed always',
  runsKindsTicks: 'Kinds allowed always: untick one to remove it',
  runsForgets: `${RUN_LEVEL_SAID.ask} forgets every kind you allowed always; ${RUN_LEVEL_SAID.everything} keeps them, not in use, for when you choose your kinds again.`,
  runsNotOn: 'Commands were not switched on: this computer\'s line is signed in as another person.',
  runsNotSet: 'How much runs without asking was not changed: this computer\'s line is signed in as another person.',
  run: (agent) => `${agent} asks to run a command on this computer`,
  runIn: (folder) => (folder === null ? 'in an empty folder of its own' : `in ${folder}`),
  runAnswers: Object.freeze(["Don't run", 'Run once']),
  runKind: (kind) => `Always allow ${kind}`,
  runWaits: 'Your answer waits on your Profile page, under Connected computers.',
  runSent: (title, answer) => `${title} · ${answer}: done on this computer, and said to your computer`,
  tasksOnceAFolder: 'Tasks for a new Claude Code session can be switched on once a folder is given.',
  tasksOtherWord: (name) => `That is not ${name}: tasks stay off.`,
  tasksChange: 'Tasks for a new Claude Code session on this computer',
  tasksNotOn: 'Tasks were not switched on: this computer\'s line is signed in as another person.',
  taskPressed: (agent, button) => `${agent}'s task · ${button}`,
  tasksRow: 'Tasks',
  tasksShown: (level) => `on · ${TASK_HERS.levels[level]}`,
  tasksShownOff: 'off',
  tasksRunning: (since) => `a task is running since ${localTime(since)}`,
  tasksStop: 'Stop the task running now',
  tasksStopGone: 'That task had already ended: nothing was stopped.',
});

/* The ready setups, in the order the first question offers them, then going through every setting. */
export const SETUPS = Object.freeze(['read', 'work', 'full']);
const EACH = 'each';

/* Her three answers to a request, in the order they are offered, as an asker answers them: the portal's three buttons. */
export const ASKER_ANSWERS = Object.freeze(['no', 'once', 'always']);
/* Her two answers to a question to a running session, in the order DOOR_HERS.pressButtons offers them. */
export const PRESS_ANSWERS = Object.freeze(['no', 'send']);
/* Her two answers to a task, in the order TASK_HERS.pressButtons offers them. */
export const TASK_ANSWERS_HERE = Object.freeze(['no', 'start']);
/* Her two answers to an answer she held to read first, in the order DOOR_HERS.releaseButtons offers them. */
export const RELEASE_ANSWERS = Object.freeze(['keep', 'go']);

const labelOf = (c) => (typeof c === 'string' ? c : c.text);
/* A question of the setup with What does this mean? as its last choice, which says `means`, a paragraph each, and asks
 * again. → the index of one of `q.choices`, or null when she stopped. */
async function askedWithMeans(ui, q, means, signal) {
  const choices = [...q.choices, TERMINAL_SAYS.whatMeans];
  for (;;) {
    const pick = await ui.one({ said: (i) => `${q.title} · ${labelOf(choices[i])}`, ...q, choices, air: true }, signal);
    if (pick === null || pick < q.choices.length) return pick;
    for (const l of means) { ui.print(''); ui.note(l); }
    ui.print('');
  }
}

const FOLDERS = {
  label: TERMINAL_SAYS.rows.folders,
  shown: (g) => g.folders().map((a) => outsideLine(a.folder, SAID_PATH_CHARS)).join(', ') || TERMINAL_SAYS.none,
  gives: (g) => g.folders().length > 0,
  async ask(ui, g, signal, { cwd, pick = null }) {
    const given = g.folders(), allowed = given.map((a) => a.folder), offered = [];
    for (const place of [...USUAL_PLACES, cwd]) {
      const f = g.offered(place);
      if (!f.refused && wholeLine(f.folder, SAID_PATH_CHARS) && !allowed.includes(f.folder) && !offered.includes(f.folder)) offered.push(f.folder);
    }
    const window = !!pick && !pick.why;
    const choices = [...given.map((a) => ({ label: TERMINAL_SAYS.folderGiven(a), ticked: true })), ...offered.map((label) => ({ label, ticked: false }))];
    const named = (t) => choices.filter((_, i) => t[i]).map((c) => c.label).join(', ') || (t.at(-1) ? '' : TERMINAL_SAYS.none);
    const ticks = await ui.many({ title: TERMINAL_SAYS.folders, choices: [...choices, { label: window ? TERMINAL_SAYS.choose : TERMINAL_SAYS.another, ticked: false, opens: true }],
      help: ui.keys ? (window ? TERMINAL_SAYS.chooseKeys : TERMINAL_SAYS.anotherKeys) : undefined, said: (t) => [TERMINAL_SAYS.folders, named(t)].filter(Boolean).join(' · ') }, signal);
    if (ticks === null) return null;
    const add = [];
    for (const place of offered.filter((_, i) => ticks[allowed.length + i])) {
      const f = g.check(place);
      if (f.refused) ui.note(`${f.refused}.`);
      else add.push(f.folder);
    }
    /* A folder picked or typed, through the one gate of a folder given here: → whether it was added. */
    const added = (path) => {
      const f = g.check(path);
      if (f.refused) { ui.note(`${f.refused}.`); return false; }
      if (add.includes(f.folder) || allowed.includes(f.folder)) { ui.note(TERMINAL_SAYS.givenAlready(f.folder)); return false; }
      add.push(f.folder);
      ui.done(f.folder);
      return true;
    };
    if (ticks.at(-1)) {
      let typing = !window;
      if (window) {
        const r = await pick.pick(TERMINAL_SAYS.chooseWindow, signal);
        if (signal?.aborted) return null;
        if (r.why) { ui.note(TERMINAL_SAYS.pickWhy[r.why]); typing = true; } else r.folders.forEach(added);
      } else if (pick?.why) ui.note(TERMINAL_SAYS.pickWhy[pick.why]);
      while (typing) {
        const typed = await ui.line({ title: TERMINAL_SAYS.typed }, signal);
        if (typed === null) return null;
        if (!typed) break;
        added(typed);
      }
    }
    const take = allowed.filter((_, i) => !ticks[i]);
    return { take, add, given: [...allowed.filter((f) => !take.includes(f)), ...add] };
  },
  after: (choice) => ({ folders: choice.given }),
  apply(g, choice) {
    if (!choice) return [];
    for (const f of choice.take) g.take(f);
    return choice.add.filter((f) => g.give(f) === false).map(TERMINAL_SAYS.notGiven);
  },
};

/* Run as me, with no wall, chosen alone: what it means said, then this computer's name typed for it. → `choice`, false
 * where the name typed was another, or null where she stopped. */
async function asMeTyped(ui, g, signal, choice) {
  for (const means of TERMINAL_SAYS.runsAsMeMeans) ui.note(means);
  const typed = await ui.line({ title: TERMINAL_SAYS.runsTypeAsMe(g.run.name) }, signal);
  if (typed === null) return null;
  if (typed.toLowerCase() !== g.run.name.toLowerCase()) { ui.note(TERMINAL_SAYS.runsAsMeOther(g.run.name)); return false; }
  return choice;
}

/* Commands: off until she types this computer's name here; once on, her level (Run without asking for an hour or always,
 * the line that deleting, changing the system and reaching the internet still ask said with it),
 * the kinds she allowed always, each one she unticks taken back, or Turn off. Where the wall does not hold they never
 * run: nothing switches them on, and where they were on, Turn off alone is offered. A choice is false (nothing changes),
 * { on: true, level? }, { off: true }, { level } or { takeBack: [kinds] }. */
const RUN = {
  label: TERMINAL_SAYS.rows.commands,
  shown(g) {
    if (!g.run) return null;
    if (g.run.on() && g.run.level() === 'unwalled') return TERMINAL_SAYS.shownRuns.unwalled;
    if (!g.run.here()) return TERMINAL_SAYS.shownRuns.noWall;
    if (!g.run.on()) return TERMINAL_SAYS.shownRuns.off;
    const level = g.run.level(), until = g.run.until(), kinds = g.run.kinds?.() ?? [];
    const words = level !== 'everything' ? TERMINAL_SAYS.shownRuns[level] : until === null ? TERMINAL_SAYS.shownRuns.always : TERMINAL_SAYS.shownRunsHour(until);
    return kinds.length ? `${words} · ${TERMINAL_SAYS.runsKinds(kinds, level === 'kind')}` : words;
  },
  gives: (g) => !!g.run && g.run.on() && (g.run.here() || g.run.level() === 'unwalled'),
  async ask(ui, g, signal) {
    if (!g.run) return false;
    const here = g.run.here();
    if (!g.run.on()) {
      const choices = here ? [...TERMINAL_SAYS.runsChoices, TERMINAL_SAYS.runsAsMe] : [TERMINAL_SAYS.runsChoices[0], TERMINAL_SAYS.runsAsMe];
      const lines = here ? [TERMINAL_SAYS.runsShort] : [TERMINAL_SAYS.runsNoWall];
      const yes = await askedWithMeans(ui, { title: TERMINAL_SAYS.runs, lines, choices }, [...TERMINAL_SAYS.runsWhat, ...TERMINAL_SAYS.runsAsMeMeans], signal);
      if (yes === null) return null;
      if (yes === 0) return false;
      if (choices[yes] === TERMINAL_SAYS.runsAsMe) return asMeTyped(ui, g, signal, { on: true, level: 'unwalled' });
      const typed = await ui.line({ title: TERMINAL_SAYS.runsType(g.run.name) }, signal);
      if (typed === null) return null;
      if (typed.toLowerCase() !== g.run.name.toLowerCase()) { ui.note(TERMINAL_SAYS.runsOtherWord(g.run.name)); return false; }
      return { on: true };
    }
    const level = g.run.level(), levels = here ? Object.keys(TERMINAL_SAYS.runsLevels) : ['ask', 'unwalled'], kinds = g.run.kinds?.() ?? [];
    const choices = [TERMINAL_SAYS.runsKeep, ...levels.map((l) => TERMINAL_SAYS.runsLevels[l]), ...(kinds.length ? [TERMINAL_SAYS.runsTakeBack] : []), TERMINAL_SAYS.runsTurnOff];
    const lines = level === 'unwalled' ? [...TERMINAL_SAYS.runsAsMeMeans] : !here ? [TERMINAL_SAYS.runsNoWall]
      : [...(kinds.length ? [TERMINAL_SAYS.runsKinds(kinds, level === 'kind'), TERMINAL_SAYS.runsForgets] : []), RUN_TOP_STILL_ASKS];
    const pick = await ui.one({ title: TERMINAL_SAYS.runsChange, lines, choices, air: true }, signal);
    if (pick === null) return null;
    if (choices[pick] === TERMINAL_SAYS.runsTakeBack) {
      const ticks = await ui.many({ title: TERMINAL_SAYS.runsKindsTicks, choices: kinds.map((k) => ({ label: outsideLine(k, SAID_PATH_CHARS), ticked: true })) }, signal);
      return ticks === null ? null : { takeBack: kinds.filter((_, i) => !ticks[i]) };
    }
    if (pick === 0) return false;
    if (pick === choices.length - 1) return { off: true };
    const chosen = levels[pick - 1];
    return chosen === 'unwalled' ? asMeTyped(ui, g, signal, { level: 'unwalled' }) : { level: chosen };
  },
  setup(g, setup) {
    if (!g.run) return { choice: false, left: setup === 'read' ? [] : [TERMINAL_SAYS.leftRuns] };
    const on = g.run.on();
    if (setup === 'read') return { choice: on ? { off: true } : false };
    if (setup === 'full') return { choice: on ? { level: 'unwalled' } : { on: true, level: 'unwalled' }, confirms: true };
    if (setup === 'work' && on) return { choice: { level: 'ask' } };
    if (!g.run.here()) return { choice: false, left: [TERMINAL_SAYS.runsNoWall] };
    return { choice: { on: true }, confirms: true };
  },
  apply(g, choice) {
    if (!choice) return [];
    if (choice.off) { g.run.off(); return []; }
    if (choice.takeBack) { for (const kind of choice.takeBack) g.run.takeBack(kind); return []; }
    if (choice.on && !g.run.switchOn()) return [TERMINAL_SAYS.runsNotOn];
    if (choice.level && !g.run.setLevel(choice.level)) return [TERMINAL_SAYS.runsNotSet];
    return [];
  },
};

/* The door: opened or closed by her answer here; once open, where her computer reads it, her level and her reach chosen
 * here, lowest first, each higher one's meaning said before she picks. A choice is false (nothing changes) or
 * { open, level?, reach? }. */
const DOOR = {
  label: TERMINAL_SAYS.rows.sessions,
  shown(g) {
    if (!g.door) return null;
    if (!g.door.on()) return TERMINAL_SAYS.shownSessions.off;
    const level = g.door.level?.() ?? 'ask', reach = g.door.reach?.() ?? 'marked', raised = level !== 'ask' || reach !== 'marked';
    return [TERMINAL_SAYS.shownSessions[reach], TERMINAL_SAYS.shownSessions[level], ...(raised && !g.door.reads ? [TERMINAL_SAYS.notYet] : [])].join(' · ');
  },
  gives: (g) => !!g.door?.on(),
  async ask(ui, g, signal, { folders }) {
    if (!g.door) return false;
    if (!folders.length) { ui.note(g.door.on() ? TERMINAL_SAYS.doorOpen(g.door.agent, g.door.level?.(), g.door.reach?.()) : TERMINAL_SAYS.doorOnceAFolder); return false; }
    const yes = await ui.one({ title: DOOR_HERS.setup(g.door.agent), lines: [DOOR_HERS.setupMeans], choices: DOOR_HERS.setupAnswers, air: true }, signal);
    if (yes === null) return null;
    if (yes !== 1) return { open: false };
    const level = await ui.one({ title: DOOR_HERS.level(g.door.agent), lines: [DOOR_HERS.levelMeans], choices: DOOR_LEVELS.map((l) => DOOR_HERS.levels[l]), air: true }, signal);
    if (level === null) return null;
    const reach = await ui.one({ title: DOOR_HERS.reach(g.door.agent), lines: [DOOR_HERS.anyMeans], choices: DOOR_REACHES.map((r) => DOOR_HERS.reaches[r]), air: true }, signal);
    if (reach === null) return null;
    return { open: true, level: DOOR_LEVELS[level], reach: DOOR_REACHES[reach] };
  },
  setup(g, setup, { folders }) {
    if (!g.door) return { choice: false, left: setup === 'read' ? [] : [TERMINAL_SAYS.leftDoor] };
    const on = g.door.on();
    if (setup === 'read') return { choice: on ? { open: false } : false };
    if (!folders.length && !on) return { choice: false, left: [TERMINAL_SAYS.doorOnceAFolder] };
    if (setup === 'work') return { choice: { open: true, level: 'ask', reach: 'marked' } };
    if (!folders.length) return { choice: false, left: [TERMINAL_SAYS.doorOnceAFolder] };
    return { choice: { open: true, level: 'always', reach: 'any' } };
  },
  apply(g, choice) {
    if (!g.door || !choice) return [];
    if (choice.open !== g.door.on() && !(choice.open ? g.door.open() : g.door.close())) return [TERMINAL_SAYS.doorNotOpened];
    return choice.open && choice.level && !g.door.standing({ level: choice.level, reach: choice.reach }) ? [TERMINAL_SAYS.doorNotOpened] : [];
  },
};

/* Tasks: off until she reads what they mean and types this computer's name here, how they start chosen next, lowest
 * first, kept as she chose it where her computer does not take this computer's word for it yet; once on, her level or
 * Turn off; while a task runs, Stop the task running now, which ends that one run and leaves tasks on. A choice is false
 * (nothing changes), { on: true, level? }, { level }, { stop: id } or { off: true }. */
const TASKS = {
  label: TERMINAL_SAYS.tasksRow,
  shown(g) {
    if (!g.tasks) return null;
    if (!g.tasks.on()) return TERMINAL_SAYS.tasksShownOff;
    const level = g.tasks.kept?.() ?? g.tasks.level(), running = g.tasks.running?.() ?? null;
    return [TERMINAL_SAYS.tasksShown(level), ...(level !== 'ask' && !g.tasks.here() ? [TERMINAL_SAYS.notYet] : []), ...(running ? [TERMINAL_SAYS.tasksRunning(running.since)] : [])].join(' · ');
  },
  gives: (g) => !!g.tasks?.on(),
  async ask(ui, g, signal, { folders }) {
    if (!g.tasks) return false;
    const levels = [...TASK_LEVELS];
    const level = async () => ui.one({ title: TASK_HERS.level(g.tasks.agent), lines: [TASK_HERS.levelMeans], choices: levels.map((l) => TASK_HERS.levels[l]), air: true }, signal);
    if (!g.tasks.on()) {
      if (!folders.length) { ui.note(TERMINAL_SAYS.tasksOnceAFolder); return false; }
      const yes = await ui.one({ title: TASK_HERS.switch(g.tasks.agent), lines: TASK_HERS.switchMeans, choices: TASK_HERS.switchAnswers, air: true }, signal);
      if (yes === null) return null;
      if (yes !== 1) return false;
      ui.print('');
      const typed = await ui.line({ title: TERMINAL_SAYS.runsType(g.tasks.name) }, signal);
      if (typed === null) return null;
      if (typed.toLowerCase() !== g.tasks.name.toLowerCase()) { ui.note(TERMINAL_SAYS.tasksOtherWord(g.tasks.name)); return false; }
      ui.print('');
      const picked = await level();
      return picked === null ? null : { on: true, level: levels[picked] };
    }
    const running = g.tasks.running?.() ?? null;
    const choices = [TERMINAL_SAYS.runsKeep, ...(running ? [TERMINAL_SAYS.tasksStop] : []), ...levels.map((l) => TASK_HERS.levels[l]), TERMINAL_SAYS.runsTurnOff];
    const lines = [...(running ? [TERMINAL_SAYS.tasksRunning(running.since)] : []), TASK_HERS.levelMeans];
    const pick = await ui.one({ title: TERMINAL_SAYS.tasksChange, lines, choices, air: true }, signal);
    if (pick === null) return null;
    if (choices[pick] === TERMINAL_SAYS.tasksStop) return { stop: running.id };
    return pick === 0 ? false : pick === choices.length - 1 ? { off: true } : { level: levels[pick - (running ? 2 : 1)] };
  },
  setup(g, setup, { folders }) {
    if (!g.tasks) return { choice: false, left: setup === 'full' ? [TERMINAL_SAYS.leftTasks] : [] };
    const on = g.tasks.on();
    if (setup !== 'full') return { choice: on ? { off: true } : false };
    if (!folders.length) return { choice: on ? { off: true } : false, left: [TERMINAL_SAYS.tasksOnceAFolder] };
    return { choice: on ? { level: 'always' } : { on: true, level: 'always' }, confirms: !on };
  },
  apply(g, choice) {
    if (!g.tasks || !choice) return [];
    if (choice.stop) return g.tasks.stopRunning(choice.stop) ? [] : [TERMINAL_SAYS.tasksStopGone];
    if (choice.off) { g.tasks.off(); return []; }
    if (choice.on && !g.tasks.switchOn()) return [TERMINAL_SAYS.tasksNotOn];
    return choice.level && !g.tasks.setLevel(choice.level) ? [TERMINAL_SAYS.tasksNotOn] : [];
  },
};

/* Her saved Claude chats: a choice is false (nothing changes) or { on }. */
const CHATS = {
  label: TERMINAL_SAYS.rows.chats,
  shown: (g) => (!g.chats ? null : g.chats.on() ? TERMINAL_SAYS.shownChats.on : TERMINAL_SAYS.shownChats.off),
  gives: (g) => !!g.chats?.on(),
  async ask(ui, g, signal, { folders }) {
    if (!g.chats) return false;
    const on = g.chats.on();
    if (!folders.length) { ui.note(on ? TERMINAL_SAYS.chatsOpen(g.chats.since?.()) : TERMINAL_SAYS.chatsOnceAFolder); return false; }
    const [no, yes] = TERMINAL_SAYS.chatsChoices, choices = on ? [yes, no] : [no, yes];
    const pick = await askedWithMeans(ui, { title: TERMINAL_SAYS.chats, lines: [TERMINAL_SAYS.chatsShort], choices }, [TERMINAL_SAYS.chatsWhat], signal);
    return pick === null ? null : { on: choices[pick] === yes };
  },
  setup(g, setup, { folders }) {
    if (!g.chats) return { choice: false, left: setup === 'read' ? [] : [TERMINAL_SAYS.leftChats] };
    if (setup === 'read') return { choice: { on: false } };
    if (!folders.length) return { choice: false, left: g.chats.on() ? [] : [TERMINAL_SAYS.chatsOnceAFolder] };
    return { choice: { on: true } };
  },
  async apply(g, choice) {
    if (!g.chats || !choice || choice.on === g.chats.on()) return [];
    if (!choice.on) { g.chats.close(); return []; }
    const r = await g.chats.open();
    return r && r.code !== 0 ? [TERMINAL_SAYS.chatsNotOpened(r.said)] : [];
  },
};

/* Staying connected: a choice is false (nothing changes) or { on }. */
const STAY = {
  label: TERMINAL_SAYS.rows.connection,
  shown: (g) => (!g.stay ? null : !g.stay.on ? TERMINAL_SAYS.shownStay.off : g.stay.well ? TERMINAL_SAYS.shownStay.on : TERMINAL_SAYS.shownStay.mend),
  gives: (g) => g.stay?.on === true,
  async ask(ui, g, signal, { system }) {
    if (!g.stay) return false;
    const pick = await ui.one({ title: TERMINAL_SAYS.stay, lines: system === 'darwin' ? [TERMINAL_SAYS.stayMac] : [], choices: TERMINAL_SAYS.stayChoices, air: true }, signal);
    return pick === null ? null : { on: pick === 0 };
  },
  async apply(g, choice) {
    if (!g.stay || !choice || (choice.on === g.stay.on && (!choice.on || g.stay.well))) return [];
    const r = await g.stay.set(choice.on);
    return [r.why ?? (choice.on ? TERMINAL_SAYS.stayYes : r.said)];
  },
};

/* The kinds of thing this computer gives her agent, each a row, in the order the summary says them and every setting is
 * asked: `label` and `shown(g)` its line of the summary (null, or no `shown`, where it has none here), `gives(g)` whether it gives
 * something now, `ask(ui, g, signal, at)` her choice for it (false: nothing changes; null: she stopped), `setup(g, setup,
 * at)`, where a row has it, what a ready setup makes of it, { choice, left?, confirms? }, `left` the lines of what is not
 * offered here and why, `confirms` where that choice needs this computer's name typed, and `apply(g, choice)`, which
 * answers the lines it has to say; `after(choice)`, where a row has it, what its choice means for the rows after it, read
 * in their `at`. One more kind is one more row; the setup that reads them does not change. */
export const GIVEN_ROWS = Object.freeze([FOLDERS, RUN, DOOR, TASKS, CHATS, STAY]);

/* What this computer gives, as the summary says it, from the state `g` reads alone: { title, rows: [[label, words]] }. */
export function summaryOf(g, rows = GIVEN_ROWS, agent = TERMINAL_SAYS.yourAgent) {
  return { title: TERMINAL_SAYS.summaryTitle(agent), rows: rows.flatMap((r) => { const words = r.shown?.(g) ?? null; return words === null ? [] : [[r.label, words]]; }) };
}
const lined = (summary) => {
  const cells = Math.max(0, ...summary.rows.map(([label]) => label.length)) + 2;
  return summary.rows.map(([label, words]) => `${label.padEnd(cells)}${words}`);
};

/* The first question: a ready setup, or going through every setting; what each means said on her ask, then asked again.
 * → one of SETUPS, EACH, or null when she stopped. */
async function setupPicked(ui, agent, signal) {
  const picks = [...SETUPS, EACH], title = TERMINAL_SAYS.setupTitle(agent);
  const choices = picks.map((k) => {
    const s = TERMINAL_SAYS.setups[k];
    return { text: `${s.name.padEnd(SETUP_NAME_CELLS)}${s.means(agent, `${agent[0].toUpperCase()}${agent.slice(1)}`)}`, hang: SETUP_NAME_CELLS, ...(s.warn ? { note: s.warn } : {}) };
  });
  const pick = await askedWithMeans(ui, { title, lines: [TERMINAL_SAYS.setupMeans], choices,
    said: (i) => `${title} · ${i < picks.length ? TERMINAL_SAYS.setups[picks[i]].name : TERMINAL_SAYS.whatMeans}` }, TERMINAL_SAYS.setupsMean(agent), signal);
  return pick === null ? null : picks[pick];
}

/* This computer's name typed once for the whole setup. → whether it was typed, null when she stopped. */
async function confirmed(ui, name, signal) {
  if (!name) { ui.note(TERMINAL_SAYS.noName); return false; }
  ui.print('');
  const typed = await ui.line({ title: TERMINAL_SAYS.confirmType(name) }, signal);
  if (typed === null) return null;
  if (typed.toLowerCase() === name.toLowerCase()) return true;
  ui.note(TERMINAL_SAYS.confirmOther(name));
  return false;
}

/* Every row's choice for `kind`: each row asked in turn when she goes through every setting (EACH); else the rows with
 * no `setup` asked and the others made by the setup, this computer's name typed once before anything is asked after
 * them where a choice or Full access needs it. → { choices, left } or null when she stopped or did not confirm. */
async function chosenFor(ui, g, signal, { kind, rows, at, name }) {
  const choices = [], left = [];
  let here = at, confirms = kind === 'full', made = false;
  for (const r of rows) {
    if (kind !== EACH && r.setup) {
      const s = r.setup(g, kind, here);
      choices.push(s.choice);
      left.push(...(s.left ?? []));
      confirms ||= s.confirms === true;
      made = true;
      continue;
    }
    if ((r.shown?.(g) ?? null) === null) { choices.push(false); continue; }
    if (made && confirms) {
      if ((await confirmed(ui, name, signal)) !== true) return null;
      confirms = false;
    }
    ui.print('');
    const c = await r.ask(ui, g, signal, here);
    if (c === null || signal?.aborted) return null;
    choices.push(c);
    if (r.after && c) here = { ...here, ...r.after(c) };
  }
  if (confirms && (await confirmed(ui, name, signal)) !== true) return null;
  return { choices, left };
}

/**
 * The setup at the terminal, as holdLine's `give(g, signal)`: `g` is what the run gives with, { folders() the folders
 * allowed now, check(path) → { folder } or { refused }, offered(path) the same but for opening it, give(folder),
 * take(folder), agent?() her agent's name, chats: { on(), open(), close(), since?() } or null, door, run } (connect-line.js
 * givingAt). `cwd` is the folder atelier connect was started in, offered beside the usual places; `stay` = { on, well,
 * set(want) → { said } or { why } } where this computer can stay connected, else none, `well` whether what is set up would
 * start as it is; `system` the machine's; `name` this computer's name, typed to confirm (the commands' own name unless
 * given); `pick` the system's window to choose folders (connect-dialog.js folderPicker), where none a folder is typed.
 * → true once applied, null when she stopped and nothing changed.
 */
export const setupAt = (ui, { cwd, stay = null, system = process.platform, rows = GIVEN_ROWS, name = null, pick = null }) => async (giving, signal) => {
  const g = { ...giving, stay }, agent = outsideLine(g.agent?.() ?? '', SAID_NAME_CHARS) || TERMINAL_SAYS.yourAgent;
  const at = { cwd, system, pick, folders: g.folders().map((a) => a.folder) };
  let chosen = null;
  ui.print('');
  if (rows.some((r) => r.gives(g))) {
    const offered = rows.filter((r) => (r.shown?.(g) ?? null) !== null), summary = summaryOf(g, offered, agent);
    const choices = [TERMINAL_SAYS.leave, ...lined(summary), TERMINAL_SAYS.different];
    const pick = await ui.one({ title: summary.title, lines: [TERMINAL_SAYS.changeMeans], choices, air: true,
      said: (i) => `${summary.title} · ${i === 0 || i === choices.length - 1 ? choices[i] : offered[i - 1].label}` }, signal);
    if (pick === null) return null;
    if (pick === 0) { ui.print(''); return true; }
    if (pick < choices.length - 1) {
      ui.print('');
      const c = await offered[pick - 1].ask(ui, g, signal, at);
      if (c === null || signal?.aborted) return null;
      chosen = { choices: rows.map((r) => (r === offered[pick - 1] ? c : false)), left: [] };
    } else ui.print('');
  }
  if (!chosen) {
    const kind = await setupPicked(ui, agent, signal);
    if (kind === null) return null;
    chosen = await chosenFor(ui, g, signal, { kind, rows, at, name: name ?? g.run?.name ?? null });
    if (chosen === null || signal?.aborted) return null;
  }
  const said = [...chosen.left];
  for (const [i, r] of rows.entries()) said.push(...await r.apply(g, chosen.choices[i]));
  if (said.length) ui.print('');
  for (const l of said) ui.note(l);
  const summary = summaryOf(g, rows, agent);
  ui.print('');
  ui.heading(summary.title);
  ui.print('');
  for (const l of lined(summary)) ui.print(`    ${l}`);
  ui.print('');
  ui.print(`  ${TERMINAL_SAYS.changeHint}`);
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
