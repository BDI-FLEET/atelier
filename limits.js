/* atelier · every wait, size and count the CLI, the shell's backend processes and module-serve hold to, named once.
 * The page's own (ws-bridge.js, module-frame.jsx) are named beside what they bound: the browser loads those files one
 * by one, and this one is not served to it. */

/* The host a machine signs in to when none is named: the port the host listens on in development. */
export const DEV_HOST_PORT = 4350;

/* How many bytes go in one piece when data or files move between here and a computer: 256 KiB, in base64 well under the 1 MiB one request into an op carries. */
export const PIECE = 256 * 1024;

/* How many files a push sends or a pull fetches at once: their pieces are round trips, and a computer takes the pieces of different files in any order. */
export const FILES_IN_FLIGHT = 8;

/* How many files one ask names when files compares or places them: 500 entries stay well under one request into an op. */
export const FILES_PER_ASK = 500;

/* How many of the files a computer could not place a refusal names. */
export const MISSING_NAMED = 3;

/* How many times a file that came down broken is fetched: once more from the start, then the pull fails. */
export const FILE_TRIES = 2;

/* The largest JSON body a module's route reads; a larger one is refused 413 and not kept. */
export const MAX_JSON_BODY = 10 * 1024 * 1024;

/* The headers a backend's process and module-serve take: the shell's header (who is calling, as decided) passes node's 16 KiB default for a person in many workspaces. */
export const MAX_HEADER_BYTES = 4 * 1024 * 1024;

/* How long a sandbox waits on the computer's socket for the next line of an answer: a minute; a line that comes starts the wait again. */
export const SOCKET_ANSWER_MS = 60_000;

/* How long an op asked from a sandbox (run, logs, data, files) waits for its next line: fifteen minutes lets a quiet build or a long piece through. */
export const OP_QUIET_MS = 15 * 60_000;

/* The same for an op that follows (logs -f): a day of silence before it lets go. */
export const OP_FOLLOW_MS = 24 * 3_600_000;

/* How long a push asked from a sandbox waits for the computer's next line: the computer gives a push three minutes between two lines of its build. */
export const PUSH_QUIET_MS = 180_000;

/* How often login asks the host whether its code was approved. */
export const LOGIN_ASK_MS = 2000;

/* How long login waits for an approval when the host does not say when its code expires. */
export const LOGIN_CODE_MS = 10 * 60_000;

/* How often install asks the host's catalog where its install stands. */
export const CATALOG_ASK_MS = 2000;

/* How long install follows an install before it says the install still runs: an install is a first push, its build
 * and its start on the computer. */
export const CATALOG_INSTALL_MS = 5 * 60_000;

/* One frame of the spinner while login waits. */
export const SPINNER_MS = 100;

/* How long opening the browser or copying the code may take before login stops trying: the link and the code are on the screen anyway. */
export const OPENER_MS = 2000;

/* Keys typed within this long go to the host in one request, so a paste is one request and typing still feels live. */
export const ATTACH_KEYS_MS = 30;

/* A resize is told to the host once the window has stopped changing for this long. */
export const ATTACH_RESIZE_MS = 80;

/* The lines one notch of the mouse wheel scrolls, as terminals scroll. */
export const WHEEL_LINES = 3;

/* The widest the attach footer is padded to, so a very wide terminal does not get a line of spaces. */
export const FOOTER_COLUMNS = 200;

/* The size taken for a terminal that does not say its own: the classic 80 by 24. */
export const TERMINAL = Object.freeze({ cols: 80, rows: 24 });

/* The narrowest first column of a verb's help, so short flags still line up. */
export const HELP_COLUMN = 18;

/* How long a crashing backend gives its crash report to reach the shell before its process exits. */
export const CRASH_REPORT_MS = 500;

/* How long a stopping backend (in its own process, or in module-serve) gives its last messages to leave before it exits. */
export const STOP_FLUSH_MS = 20;

/* How often the shell pings each backend's process. */
export const BACKEND_PING_MS = 2000;

/* How many pings in a row a backend's process leaves unanswered before it counts as stuck in a loop and is killed: five, ten seconds at one ping every two. */
export const BACKEND_LOOP_PINGS = 5;

/* How long a backend's process has to tear down before it is killed. */
export const BACKEND_STOP_MS = 2000;

/* The first wait before a backend's process that ended is started again; it doubles with each end. */
export const BACKEND_RESTART_FIRST_MS = 1000;

/* The longest wait before a backend's process is started again. */
export const BACKEND_RESTART_MAX_MS = 30_000;

/* A backend's process that stayed up this long starts its next restart from the first wait again. */
export const BACKEND_STEADY_MS = 60_000;

/* The hex characters of a module's hash in its socket's file name: short, as a socket path is at most about 100 characters. */
export const SOCKET_HASH_CHARS = 10;

/* The port an http address means when it names none: a frame's parent on such an address is reached on it. */
export const HTTP_PORT = 80;

/* The longest icon name a page of the host declares (a lucide name). */
export const PAGE_ICON_CHARS = 40;

/* The characters of a module's teaching page an agent is given: a page, not a manual, as it rides in the agent's context. */
export const TEACHING_CHARS = 16 * 1024;

/* The longest name a module declares: the name in the sidebar and the title. */
export const MODULE_NAME_CHARS = 64;

/* The longest tool name a module declares: an agent's model takes tool names of at most 64 characters. */
export const TOOL_NAME_CHARS = 64;

/* The longest name of an agent of a workspace: well inside the 256 characters Claude Code takes for an agent's name. */
export const AGENT_NAME_CHARS = 32;

/* The longest description written in an agent's definition on this machine (agent new --here): one line that says when
 * to use it, not a second prompt. */
export const AGENT_DESCRIPTION_CHARS = 1024;

/* The longest model written in an agent's definition on this machine: an alias or a full model id. */
export const AGENT_MODEL_CHARS = 128;

/* The longest key of an app's config. */
export const CONFIG_KEY_CHARS = 64;
/* A config key as the manual writes them (CRM_MAIL_HOST): A-Z, digits and _, up to CONFIG_KEY_CHARS. */
export const CONFIG_KEY = new RegExp(`^[A-Z_][A-Z0-9_]{0,${CONFIG_KEY_CHARS - 1}}$`);

/* The longest value of an app's config: the computer refuses a longer one. */
export const CONFIG_VALUE_CHARS = 4096;

/* The longest word for a computer or an app in a remote's path: the host refuses a longer one. */
export const REMOTE_WORD_CHARS = 80;

/* The longest label the host is given for an app made from its name. */
export const APP_LABEL_CHARS = 40;

/* How much of this machine's name goes to the host's record: a hostname is at most 64 characters. */
export const MACHINE_NAME_CHARS = 64;

/* The characters of a commit shown for a release, as git shortens it. */
export const SHORT_SHA_CHARS = 7;

/* An ISO time cut to the minute: the date, the T, the hours and the minutes. */
export const ISO_MINUTE_CHARS = 16;

/* The characters of a session's token shown to name it: enough to tell two apart, never enough to use one. */
export const TOKEN_SHOWN_CHARS = 8;

/* The longest a path is repeated in a connected machine's refusal, as the contract cuts a value to one line: past it, cut with an ellipsis. */
export const MACHINE_SAID_CHARS = 160;

/* The random bytes of the id a connected machine makes for itself once: 32 hex after `mc-`, the long form of the contract's machine id. */
export const MACHINE_ID_BYTES = 16;

/* The longest a folder allowed once stays allowed, whatever its computer says: the computer ends it when the agent answered the message it asked on, and this machine never lets it last longer. */
export const MACHINE_ONCE_MS = 60 * 60_000;

/* The most asks of an agent a connected machine takes in MACHINE_ASKS_WINDOW_MS: a second wall behind its computer's own count, which is lower. */
export const MACHINE_ASKS_PER_HOUR = 20;

/* The window MACHINE_ASKS_PER_HOUR counts in: an hour. */
export const MACHINE_ASKS_WINDOW_MS = 60 * 60_000;

/* How long an ask waits on a connected machine for her answer before it is dropped, when its computer never said it was over: past its computer's own wait. */
export const MACHINE_ASK_WAIT_MS = 20 * 60_000;

/* How far a connected machine's clock may be behind the kernel's when it reads whether her allowance expired: no more is allowed. */
export const MACHINE_CLOCK_MARGIN_MS = 2 * 60_000;

/* The most names of one folder a look shows at once, whatever its computer asks for: a computer asks for fewer. */
export const MACHINE_PAGE_ENTRIES = 100;

/* The most names of one folder a look or a count reads, whatever its computer asks for: one holding more is said to. */
export const MACHINE_FOLDER_ENTRIES = 10_000;

/* The most files one copy from a connected machine takes: a folder holding more is refused, and a folder inside it can be asked for. */
export const MACHINE_COPY_FILES = 10_000;

/* The first wait before a connected machine opens its line again after it dropped; it doubles with each try. */
export const MACHINE_RETRY_FIRST_MS = 1000;

/* The longest wait before a connected machine tries its line again. */
export const MACHINE_RETRY_MAX_MS = 60_000;

/* How many times a connected machine opens its line again after another line of the same sign-in took its place, each after a wait twice the one before, before it ends: a second run of hers settles, one of a sign-in taken from her does not end hers at once. */
export const MACHINE_REPLACED_TRIES = 5;

/* The least time between two notices that the agent read the same folder of a connected machine. */
export const MACHINE_NOTICE_EVERY_MS = 60_000;

/* How many lines of what was done lately a connected machine reports for its row on her page. */
export const MACHINE_LATELY = 20;

/* How many lines of what was done lately atelier connect status shows. */
export const MACHINE_STATUS_LINES = 10;

/* How large a connected machine's own log grows before it starts a new one, the last kept beside it. */
export const MACHINE_LOG_BYTES = 1_000_000;

/* How often a running atelier connect looks at its file for a folder forgotten or an off from another terminal. */
export const MACHINE_WATCH_MS = 1000;

/* The random bytes of the token a running atelier connect answers at its door, so another run can tell it still runs: 24 hex, short enough for a socket's path. */
export const MACHINE_TOKEN_BYTES = 12;

/* How long one run waits for another's door to answer its token before it counts that run as ended: a run that ended refuses at once, so only a live run busy past this long, as with a count of a folder of many names, is waited for. */
export const MACHINE_DOOR_MS = 10_000;

/* How long a lock on a connected machine's file is held at most before it counts as left behind by a process that ended. */
export const MACHINE_LOCK_STALE_MS = 10_000;

/* How long a process waits before it tries again for a connected machine's file another one holds. */
export const MACHINE_LOCK_TRY_MS = 20;

/* How long ssh-keygen may take to make a machine's own key: an Ed25519 pair is made in well under a second, so one still running past this is stopped and nothing is kept. */
export const MACHINE_KEYGEN_MS = 10_000;

/* The longest public line of a machine's own key that may leave it: its type, the 68 characters of its key in base64 and a short comment fit well inside it. */
export const MACHINE_KEY_LINE_CHARS = 200;

/* How often the machine's ssh asks her computer a sign of life on a sealed line, in seconds: the contract's MACHINE_SSH aliveS, her computer's sshd asking the same of it. */
export const MACHINE_SSH_ALIVE_S = 15;

/* How many signs of life in a row her computer may leave unanswered before the machine's ssh ends the sealed line: the contract's MACHINE_SSH aliveCount. */
export const MACHINE_SSH_ALIVE_COUNT = 3;

/* The longest the machine's ssh waits for its connection and its handshake on a sealed line, in seconds: the contract's MACHINE_SSH connectS. */
export const MACHINE_SSH_CONNECT_S = 30;

/* The most bytes of what the machine's ssh says on its error output that are kept for the one sentence said when a sealed line does not open: ssh says why in a line or two. */
export const MACHINE_SSH_SAID_BYTES = 4096;

/* The largest message the relay of a sealed line sends on its pipe: the door's parts.machines.sizes.messageBytes (256 KiB), which ends a pipe sent a larger one. */
export const PIPE_MESSAGE_BYTES = 256 * 1024;

/* What the relay of a sealed line holds unsent on its pipe before it stops reading what ssh writes, until it drained: the door's parts.machines.sizes.highWaterBytes (1 MiB). */
export const PIPE_HIGH_WATER_BYTES = 1024 * 1024;

/* How often the relay looks whether its pipe drained once it stopped reading: the web socket of node's own client says how much it holds, never when it drained. */
export const PIPE_DRAIN_MS = 20;

/* How long a press made where she is (her answer at the terminal or in the dialog, her chats opened at a terminal) waits for its op to end: past it the machine stops waiting and leaves the request to her page. */
export const MACHINE_PRESS_MS = 60_000;

/* How long a window hands the line to the background where this computer stays connected: the background started, then looked for until it holds the line, connected; past it the window holds the line itself. */
export const MACHINE_HANDOVER_MS = 30_000;

/* How often a run holding the line looks whether it should let the line go to another: a background waiting where this computer stays connected, or a new copy of the program after an update. */
export const MACHINE_YIELD_LOOK_MS = 5000;

/* How long atelier connect off waits for the running one to end before it says it did not. */
export const MACHINE_OFF_WAIT_MS = 10_000;

/* How long a question at a terminal is shown before it takes a key: keys typed before it appeared, or in its first moment, answer nothing. */
export const TERMINAL_SETTLE_MS = 300;

/* The most rows of a terminal words from outside under a question take (an agent's why): past them, cut with an ellipsis. */
export const TERMINAL_QUOTED_ROWS = 6;

/* The most characters of a name from outside (an agent's) shown at a terminal, in a dialog or in a log: past them, cut with an ellipsis. */
export const SAID_NAME_CHARS = 64;

/* The most characters of an agent's line why shown at a terminal, in a dialog or on her page: past them, cut with an ellipsis. */
export const SAID_WHY_CHARS = 300;

/* The most characters of a host's or a computer's sentence shown at a terminal or in a log: past them, cut with an ellipsis. */
export const SAID_HOST_CHARS = 300;

/* The longest folder a question at a terminal or a dialog shows, always whole: a longer one is never asked there and her page alone answers it; in a line said, past it, cut with an ellipsis. */
export const SAID_PATH_CHARS = 300;

/* The most characters of one line atelier connect says where it runs or writes in its log: past them, cut with an ellipsis. */
export const SAID_LINE_CHARS = 1000;

/* The most of her Claude Code chats one page of the list gives, whatever her computer asks for: her computer asks for fewer. */
export const CHATS_PAGE_ENTRIES = 50;

/* The most chat files the list reads, newest first: past them the oldest are not listed. */
export const CHATS_FILES = 5000;

/* How much of a chat's file the list reads from its start, for its working folder and her first words: never the whole transcript. */
export const CHATS_HEAD_BYTES = 64 * 1024;

/* How much of a chat's file the list reads from its end, for the title Claude Code gives a chat renamed after it began. */
export const CHATS_TAIL_BYTES = 64 * 1024;

/* The longest title of a chat in the list, whatever her computer asks for: one line on her page and in the agent's list. */
export const CHATS_TITLE_CHARS = 80;

/* The longest question about a chat the machine takes, whatever her computer asks for. */
export const CHATS_QUESTION_CHARS = 4000;

/* The longest answer that leaves the machine, whatever her computer asks for: an answer is a few lines, never a transcript. */
export const CHATS_ANSWER_CHARS = 12_000;

/* How long a copy of a chat may take to answer before the machine stops it (SIGINT, then SIGTERM): under the wait of her computer for the answer. */
export const CHATS_RUN_MS = 10 * 60_000;

/* How long a copy stopped with SIGINT has to end before it is sent SIGTERM. */
export const CHATS_STOP_GRACE_MS = 5000;

/* The most turns a copy of a chat takes: with no tool, one answer is one turn. */
export const CHATS_MAX_TURNS = 2;

/* The most bytes a copy's output is read: past them the copy is stopped and its answer refused. */
export const CHATS_OUTPUT_BYTES = 1024 * 1024;

/* How long claude --version may take before the machine says Claude Code did not answer. */
export const CHATS_VERSION_MS = 10_000;

/* The largest chat a question is asked of, by its file's size, whatever her computer asks for: a larger one is refused before anything runs. Above the largest chat seen answering (1.77 GB, in seconds, its copy not saved); a guard against a runaway file, not a measure of what a resume loads. */
export const CHATS_CHAT_BYTES = 5_000_000_000;

/* The oldest Claude Code a copy is asked with: the version that has --permission-prompts none (2.1.259), after --system-prompt-snapshot (2.1.257). */
export const CLAUDE_VERSION_FLOOR = '2.1.259';

/* The most questions about her chats a connected machine takes in MACHINE_ASKS_WINDOW_MS: a second wall behind its computer's own count, each one her own Claude usage. */
export const CHATS_ASKS_PER_HOUR = 60;

/* Whether a copy is asked with --no-session-persistence, so it writes no file at all; a copy's file that appears all the same is removed by its id. */
export const CHATS_NO_SESSION_PERSISTENCE = true;

/* How long a request's dialog on a connected machine's screen waits for her press before it closes as not allowed: well within MACHINE_ASK_WAIT_MS, so her page can still answer after it. */
export const DIALOG_WAIT_MS = 5 * 60_000;

/* How long past DIALOG_WAIT_MS a dialog's program may still run before it is stopped and read as not allowed. */
export const DIALOG_GRACE_MS = 5000;

/* The most bytes of a dialog's answer read: its two words of allowing are far shorter, and anything longer is no answer. */
export const DIALOG_ANSWER_BYTES = 64;

/* How long the system's window to choose folders waits for her before it is closed and read as none chosen. */
export const PICK_WAIT_MS = 10 * 60_000;

/* The most bytes of the folders chosen in the system's window read: past them the answer is read as none chosen. */
export const PICK_ANSWER_BYTES = 64 * 1024;

/* The most characters a dialog asking her press on a question to a running session shows: a question whose words would pass it is not asked in a dialog, and her Profile page holds it. Not measured against what macOS's or Windows's dialog draws whole: a longer question is read on her page. */
export const DIALOG_SESSION_CHARS = 2600;

/* The most characters a dialog asking her press on a task shows: a task whose words would pass it is not asked in a dialog, and her Profile page holds it, as DIALOG_SESSION_CHARS does a question. */
export const DIALOG_TASK_CHARS = 2600;

/* The most of her running Claude Code sessions one list gives, whatever her computer asks for: her computer asks for fewer. */
export const DOOR_PAGE_ENTRIES = 50;

/* The longest question to a running session the machine takes, whatever her computer asks for. */
export const DOOR_QUESTION_CHARS = 4000;

/* The longest answer of a running session that leaves the machine, its secrets hidden first, whatever her computer asks for. */
export const DOOR_ANSWER_CHARS = 12_000;

/* The longest name of a running session in a list, whatever her computer asks for: one line in the agent's list. */
export const DOOR_NAME_CHARS = 80;

/* How long her press on one question to a running session is waited for at the machine, from when it was taken, whatever her computer asks for: with no press of Send nothing is sent. */
export const DOOR_PRESS_WAIT_MS = 15 * 60_000;

/* How long a question she sent may take to be answered before the machine stops the run that carries it and says no answer came, whatever her computer asks for. */
export const DOOR_RUN_MS = 15 * 60_000;

/* How long the run that lists her running sessions may take before it is stopped: it takes no model turn, and was seen to end in tens of milliseconds. */
export const DOOR_LIST_MS = 30_000;

/* How long a question she sent, or her standing word sent, is held for a session read busy before it is given up, whatever her computer asks for: the one act at a time on this machine waits that long with it. */
export const DOOR_IDLE_WAIT_MS = 30 * 60_000;

/* How often the list is read again while a question waits for its session to be idle: each read is one run of the list, no model turn. */
export const DOOR_IDLE_EVERY_MS = 15_000;

/* The oldest a message of hers may be, by this clock, for her standing word to send a question resting on it without asking her, whatever her computer asks for: an older one shows her the card. */
export const DOOR_WARRANT_MS = 30 * 60_000;


/* The turns the run that carries a question is bound to, as seen working (it took one): a lower bound is untried with the real program. */
export const DOOR_HELPER_MAX_TURNS = 4;


/* The bytes of randomness in the name of the folder a run of the door is in (the name Claude Code lists that run by) and in the marks around the text a question carries. */
export const DOOR_MARK_BYTES = 8;

/* The longest task the machine takes, whatever her computer asks for. */
export const TASK_CHARS = 8000;

/* The longest answer of a task's session that leaves the machine, its secrets hidden first, whatever her computer asks for: past it the answer is cut and said cut. */
export const TASK_ANSWER_CHARS = 16_000;

/* How long her press on one task is waited for at the machine, from when it was taken, whatever her computer asks for: with no press of Start nothing starts. */
export const TASK_PRESS_WAIT_MS = 15 * 60_000;

/* The longest the session started for one task runs before the machine ends it by its pid, whatever her computer asks for. */
export const TASK_RUN_MS = 60 * 60_000;

/* The most ends of tasks kept on this machine for one host until each is handed up to its computer: the oldest goes first. */
export const TASK_ENDS_KEPT = 16;

/* How long the end of a task is kept on this machine for its computer to ask it again, past the run that held it, its sleep or a restart: older is removed unasked. */
export const TASK_END_KEPT_MS = 7 * 24 * 60 * 60_000;

/* The oldest a message of hers may be, by this clock, for her standing word to start a task resting on it without asking her, whatever her computer asks for: an older one shows her the card. */
export const TASK_WARRANT_MS = 30 * 60_000;

/* The turns the session started for one task is bound to: a guard against a session that never ends by itself, well above what a task of a few steps takes; untried with the real program. */
export const TASK_MAX_TURNS = 150;

/* The most bytes the log of a machine that stays connected holds before it is moved aside and a new one starts. */
export const STAY_LOG_BYTES = 1_000_000;

/* The variable a launcher that starts this program names its own whole path in, as the installer's launcher does: the
 * program a machine stays connected with on macOS when connect-stay.js takes it, a name that an update keeps. */
export const LAUNCHER_VARIABLE = 'ATELIER_LAUNCHER';

/* The fewest seconds between two starts macOS makes of a machine that stays connected, after a crash of its program. */
export const STAY_THROTTLE_S = 60;

/* How long staying on waits for macOS to have unloaded a LaunchAgent that runs before it loads the new one. */
export const STAY_UNLOAD_MS = 30_000;

/* How often staying on looks whether macOS has unloaded that LaunchAgent. */
export const STAY_LOOK_MS = 200;

/* How long a call to the system's own tool that sets up or reads a machine that stays connected may take. */
export const STAY_SYSTEM_MS = 30_000;

/* How long a run ask waits on a connected machine for her answer before it is dropped, when its computer never said it was over: past its computer's own wait. */
export const RUN_ASK_WAIT_MS = 20 * 60_000;

/* The longest one command runs on a connected machine, whatever her computer asks for, before its process group is ended: her computer asks for less. */
export const RUN_COMMAND_MS = 10 * 60_000;

/* How long a command's process group, sent SIGTERM at its end, has before it is sent SIGKILL. */
export const RUN_STOP_GRACE_MS = 5000;

/* The most characters of what a command printed that leave the machine, secrets hidden first, then cut, whatever her computer asks for: her computer asks for fewer. */
export const RUN_OUTPUT_CHARS = 20_000;

/* The most bytes of what a command prints that are read before its secrets are hidden and it is cut: past them the rest is drained unread, so a command that prints without end holds no more of the machine's memory. */
export const RUN_OUTPUT_BYTES = 1024 * 1024;

/* The bytes read past RUN_OUTPUT_BYTES so a secret that starts before that bound is read whole and hidden whole: more than the longest shape of a secret (machine.js SECRET_SHAPES) can take, each character as wide as UTF-8 writes one. */
export const RUN_OUTPUT_SECRET_BYTES = 64 * 1024;

/* The longest command line a connected machine takes, whatever her computer asks for: her card shows the whole line, so it stays readable. */
export const RUN_COMMAND_CHARS = 1000;

/* The most characters of a command line a dialog asking her answer to it shows: a longer one is not asked in a dialog, and her Profile page holds it. */
export const DIALOG_COMMAND_CHARS = RUN_COMMAND_CHARS;

/* The longest allow everything lasts on a connected machine once she sets it at its terminal, whatever her computer asks for. */
export const RUN_EVERYTHING_MS = 60 * 60_000;

/* The most entries of one given folder looked through for files with another name on the disk, once as it is given and again on its changes (connect-look.js), one lstat each: a folder holding more is not given to commands, since the look would take too long and too much of the computer. A folder of about 650,000 entries is looked through in a few seconds. */
export const RUN_WALK_ENTRIES = 5_000_000;

/* How many folders of a given folder are read side by side while it is looked through, their files' link counts asked one by one each. */
export const RUN_LOOK_WIDTH = 16;

/* How long a command waits for the look at its folders to be proved current before a folder not yet true is left out of it, as still being looked through. */
export const RUN_LOOK_WAIT_MS = 5000;

/* The most paths of one given folder changed and not yet looked at again: past them the folder is looked through again whole, since in such a flood the system coalesces and drops events. */
export const RUN_LOOK_PENDING = 10_000;

/* How often each given folder is looked through again whole while its look stays true, so an event the system dropped without a word stays unseen no longer than this. */
export const RUN_LOOK_AGAIN_MS = 10 * 60_000;

/* The most files with another name one command's wall denies one by one, each a line of the profile its argument carries: a folder holding more is not given to that command. */
export const RUN_CLOSED_FILES = 500;

/* How long the wall's start check, one run of /usr/bin/true under the profile as built, may take before the wall is said not to start; the wall given the network has as long again for its check that a walled program reaches no listener on this computer. */
export const WALL_START_MS = 10_000;

/* The ports a command given the network may connect out to: the web's (443, 80) and git's over ssh (22), and no other, so the other devices of her local network, which the wall cannot deny by address, are reached on these alone. */
export const NETWORK_PORTS = Object.freeze([443, 80, 22]);

/* How long, in seconds, the check of the wall given the network lets nc wait to connect to its listener and then for an answer: a refusal by the wall comes at once, and both waits end well inside WALL_START_MS. */
export const NETWORK_CHECK_SECONDS = 2;

/* The random bytes of the key a connected machine seals her commands' switch, level and kinds with, so an edit of its file never turns them on or raises them. */
export const RUN_SEAL_KEY_BYTES = 32;

/* The most kinds she allowed always a connected machine keeps and reports, the contract's own number: a press or an answer that would keep one more is refused before anything runs. */
export const RUN_KINDS_MOST = 50;

/* The longest kind she allowed always, in characters, a connected machine keeps and reports, the contract's own number: a press or an answer that would keep a longer one is refused before anything runs. */
export const RUN_KIND_CHARS = 200;

/* The most bytes of one line the Atelier app says to the run it started (connect-app.js): a longer one is dropped unread. */
export const APP_LINE_BYTES = 4096;

/* The last things done that the run tells the Atelier app when it asks. */
export const APP_LATELY_MOST = 30;
