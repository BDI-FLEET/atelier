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

/* The longest wait before a connected machine tries its line again while it holds a command whose line ended (RUN_HELD_MS). */
export const MACHINE_HELD_RETRY_MS = 5_000;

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

/* The longest words a program here sends her agent with atelier ask or atelier tell, the lower of this and what her computer says taken: longer words are refused whole, never cut. */
export const MACHINE_SAYS_CHARS = 2000;

/* The longest answer of her agent a program here is handed, the lower of this and what her computer says. */
export const MACHINE_SAYS_ANSWER_CHARS = 8000;

/* How long a question waits for her agent's answer at most, the lower of this and what her computer says. */
export const MACHINE_SAYS_WAIT_MS = 300_000;

/* What a question waits beside that for its answer to travel, before the run tells its caller none came. */
export const MACHINE_SAYS_MARGIN_MS = 15_000;

/* How often the run that holds the line looks for a program's words handed to it, and the program for what came of them. */
export const MACHINE_SAYS_LOOK_MS = 200;

/* How long a program waits for the run to take its words before it says no run holds the line for it. */
export const MACHINE_SAYS_TAKE_MS = 5000;

/* How long a file of a program's words, or of what came of them, stays in its folder unread before the run removes it. */
export const MACHINE_SAYS_KEPT_MS = 900_000;

/* The longest prompt a program here sends her agent as her with atelier prompt, the lower of this and what her computer says taken: a longer one is refused whole, never cut. */
export const MACHINE_PROMPT_CHARS = 8000;

/* The longest answer to a prompt a program here is handed, the lower of this and what her computer says: past it the answer is cut, and said to be. */
export const MACHINE_PROMPT_ANSWER_CHARS = 20_000;

/* How long a prompt waits for her agent to be quiet at most, the lower of this and what her computer says. */
export const MACHINE_PROMPT_QUEUE_MS = 120_000;

/* How long a prompt waits for its answer at most once her agent has it, the lower of this and what her computer says. */
export const MACHINE_PROMPT_WAIT_MS = 900_000;

/* The random bytes of the token a running atelier connect answers at its door, so another run can tell it still runs: 24 hex, short enough for a socket's path. */
export const MACHINE_TOKEN_BYTES = 12;

/* How long one run waits for another's door to answer its token before it counts that run as ended: a run that ended refuses at once, so only a live run busy past this long, as with a count of a folder of many names, is waited for. A run waits as long for a program at a named pipe of its own to prove it may be there (connect-endpoint.js). */
export const MACHINE_DOOR_MS = 10_000;

/* How many programs at one named pipe of a run may still owe that proof at once, past which the oldest is dropped: a program of hers gives it as soon as it connects, so only one that never will waits. */
export const MACHINE_DOOR_SILENT = 64;

/* The random bytes of the name of a run's named pipe: as many as no other account guesses before the pipe is there. */
export const DOOR_PIPE_BYTES = 16;

/* The random bytes each side of that proof gives, so that none is of use twice. */
export const DOOR_NONCE_BYTES = 32;

/* The random bytes of the secret one joining's relay proves itself with to the run at a named pipe. */
export const RELAY_SECRET_BYTES = 32;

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

/* The most bytes one stream frame of the session road carries to this machine, once its base64 is read (machine-session.js): a frame of more ends that stream alone. */
export const MACHINE_STREAM_CHUNK_BYTES = 16 * 1024;

/* The most bytes of one stream of the session road sent to this machine and not yet acknowledged: a sender past it has that stream ended, the line kept. */
export const MACHINE_STREAM_WINDOW_BYTES = 256 * 1024;

/* The most bytes of one stream up to a workspace not yet acknowledged that this machine takes, each way, from a computer
 * that says it takes more than MACHINE_STREAM_WINDOW_BYTES: a stream carries at most this much a round trip. */
export const MACHINE_WORKSPACE_WINDOW_BYTES = 4 * 1024 * 1024;

/* The most streams of the session road open to this machine at once on one joining: one more is ended as it opens. More than RUN_AT_ONCE, so one still closing never keeps the next from opening. */
export const MACHINE_STREAMS = 4;

/* The most streams up to her workspace this machine takes open at once on one joining (connect-workspace.js): a computer
 * that says more, or a chunk or a window above the stream bounds above, is told no `workspace` in the hello. */
export const MACHINE_WORKSPACE_STREAMS = 8;

/* The longest the first line a program writes to this run's door for a stream up may be: a longer one is hung up on. */
export const MACHINE_WORKSPACE_ASK_BYTES = 1024;

/* The longest a program has to write that first line once it connected: past it the door hangs up on it. */
export const MACHINE_WORKSPACE_ASK_MS = 5_000;

/* The longest the run's agent stands for an ssh whose stream up her workspace's SSH server first spoke on, its sign-in coming
 * within MACHINE_SSH_CONNECT_S: it goes sooner once it signed. */
export const MACHINE_WORKSPACE_SIGNIN_MS = MACHINE_SSH_CONNECT_S * 1000;

/* The longest a stream up waits for a computer asked awake, whatever longer the machines' door says it may take: a door
 * that names no end holds no program here for ever. */
export const MACHINE_WAKE_MAX_MS = 600_000;

/* What a wake's wait has past the door's own, for a joining said at its last moment: the pipe dialled, ssh signed in and
 * the first frames both ways. */
export const MACHINE_WAKE_JOIN_MS = 15_000;

/* The longest ssh waits for the workspace's own SSH server to speak, in seconds: a computer asleep woken and joined
 * (the door's wait and the joining's), then the session's own container started in its workspace, all before that server's first word. */
export const MACHINE_WORKSPACE_CONNECT_S = 330;

/* How long ssh keeps its connection into a workspace open once its last session there ended, in seconds, so the next atelier
 * ssh, scp or sftp needs none of its own: short, since an open one keeps that computer awake and holds one of the few places its workspace has. */
export const MACHINE_WORKSPACE_KEPT_S = 60;

/* How long the run waits, once ssh was told to keep such a connection no longer, for one with no session to be gone: within what the app waits for an answer (mac-app busyWithin). */
export const MACHINE_WORKSPACE_LET_GO_MS = 1_000;

/* How long this machine waits, once it asked her computer to let go of the connections of the session road it keeps, for the answer: a round trip and that computer's own ssh closing, within what the app waits for an answer (mac-app busyWithin). */
export const MACHINE_SESSION_LET_GO_MS = 1_000;

/* How long nothing may have come down a connection of the session road before a computer that lets go of none by itself has it closed here: past the longest silence between two messages of ssh signing in or asking its command. */
export const MACHINE_SESSION_STILL_MS = 2_000;

/* The most of what ps lists of this user's processes that is read when the run looks whether a command of the session road runs. */
export const MACHINE_PS_BYTES = 16 * 1024 * 1024;

/* How often the run looks whether this machine slept meanwhile, by how much later than that the look comes. */
export const MACHINE_WOKE_LOOK_MS = 5_000;

/* How much later than it was due such a look comes where this machine slept: past the signs of life her computer lets go unanswered before it ends the joining, so nothing of that joining still stands there. */
export const MACHINE_WOKE_MS = (MACHINE_SSH_ALIVE_COUNT + 1) * MACHINE_SSH_ALIVE_S * 1000;

/* How many characters of two digests, half of each, name the socket such a connection is kept at: a socket's path is short. */
export const WORKSPACE_KEPT_CHARS = 16;

/* How long a guest line (connect-guest.js) stays once no stream is open on it: long enough for ssh to start after its line was opened, and for the next command or copy to share it, short enough that a room's computer, which has few places for all its members, is left alone soon after. */
export const MACHINE_GUEST_GRACE_MS = 30_000;

/* How long a guest line waits from its bell to its computer's first frame while that computer is not being woken: the machines' door's own dial of it, then the pipe dialled and ssh signed in. */
export const MACHINE_GUEST_JOIN_MS = 45_000;

/* How long after its bell a guest line's computer is asked awake where the door did not say it joined: one awake is joined sooner, so none of the few wakes its room has in an hour is spent on it. */
export const MACHINE_GUEST_WAKE_AFTER_MS = 4_000;

/* How long a guest line waits before it rings again a door that said to try again: past the shortest time the door takes between two bells of one sign-in. */
export const MACHINE_GUEST_AGAIN_MS = 2_500;

/* The longest a label may be that a guest line is asked for: the contract's bound of a computer's label. */
export const MACHINE_GUEST_LABEL_CHARS = 80;

/* The most guest lines held at once, each to one room's computer: as many as the machines' door holds for one sign-in. */
export const MACHINE_GUEST_LINES = 4;

/* The most frames a guest line's computer may send that no guest line takes, each refused and logged, before the line is ended: it never fills this machine's log. */
export const MACHINE_GUEST_REFUSED = 20;

/* The longest one frame of a guest line may be: a stream's chunk of MACHINE_STREAM_CHUNK_BYTES in base64 and the words around it, with room; a longer one ends the line. */
export const MACHINE_GUEST_FRAME_BYTES = 64 * 1024;

/* How long this machine's own sshd has to listen on its loopback port once started for the session road: past it, it is ended and the road stays shut on that joining. */
export const MACHINE_SSHD_START_MS = 5000;

/* How many loopback ports are tried for this machine's own sshd when the one picked was taken meanwhile. */
export const MACHINE_SSHD_PORT_TRIES = 3;

/* How long this machine's own sshd, sent SIGTERM at the end of the session road, has before it is sent SIGKILL. */
export const MACHINE_SSHD_STOP_MS = 5000;

/* How often a leftover sshd of an earlier start, sent SIGTERM, is looked at again until it ended or MACHINE_SSHD_STOP_MS passed. */
export const MACHINE_SSHD_LOOK_MS = 50;

/* How long an ssh of hers through a private network she shares with her computer has to be answered there (connect-tunnel.js): past it, she is told so. */
export const MACHINE_TUNNEL_TRY_MS = 5000;

/* The pause before that ssh dials there again where its connection was ended before a first byte. */
export const MACHINE_TUNNEL_AGAIN_MS = 200;

/* The largest message the relay of a sealed line sends on its pipe: the door's parts.machines.sizes.messageBytes (256 KiB), which ends a pipe sent a larger one. */
export const PIPE_MESSAGE_BYTES = 256 * 1024;

/* What the relay of a sealed line holds unsent on its pipe before it stops reading what ssh writes, until it drained: the door's parts.machines.sizes.highWaterBytes (1 MiB). */
export const PIPE_HIGH_WATER_BYTES = 1024 * 1024;

/* How often the relay looks whether its pipe drained once it stopped reading: the web socket of node's own client says how much it holds, never when it drained. */
export const PIPE_DRAIN_MS = 20;

/* The random bytes of the name of the socket at which the run dials one joining's pipe for ssh: 8 hex, short enough for a socket's path. */
export const PIPE_NAME_BYTES = 4;

/* How long a press made where she is (her answer at the terminal or in the dialog) waits for its op to end: past it the machine stops waiting and leaves the request to her page. */
export const MACHINE_PRESS_MS = 60_000;

/* How long a window hands the line to the background where this computer stays connected: the background started, then looked for until it holds the line, connected; past it the window holds the line itself. */
export const MACHINE_HANDOVER_MS = 30_000;

/* How often a run holding the line looks whether it should let the line go to another: a background waiting where this computer stays connected, or a new copy of the program after an update. */
export const MACHINE_YIELD_LOOK_MS = 5000;

/* How long the host is waited for to take a sign-out of this computer's own sign-in, which is forgotten here first. */
export const MACHINE_LOGOUT_MS = 5_000;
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

/* The most characters of a sentence of updates or of this Mac's secrets in the Atelier app's list of what the agent did, where two lines of a row show it whole (Lately.saidChars); a longer one is whole in the row's tooltip. */
export const SAID_ROW_CHARS = 150;

/* The most characters of one line atelier connect says where it runs or writes in its log: past them, cut with an ellipsis. */
export const SAID_LINE_CHARS = 1000;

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

/* How long a command sent SIGKILL has to end before it is answered as one that may still run and its place is given back, on a joining whose computer said how many run at once: with RUN_STOP_GRACE_MS well under what that computer waits for the answer to a stop. */
export const RUN_KILL_WAIT_MS = 5000;

/* The most commands run at once on a connected machine where nothing is asked of her, whatever her computer asks for. */
export const RUN_AT_ONCE = 3;

/* How long a command of the session road goes on once the connection it was asked on is gone, whatever her computer asks for, counted from the last this machine knew its line up; and how long what came of it is kept, in memory alone. */
export const RUN_HELD_MS = 120_000;

/* The most commands of the session road whose end is kept at once for her computer to ask for: more than RUN_AT_ONCE, the oldest dropped past it. */
export const RUN_HELD_KEPT = 6;

/* The most asks remembered, each for RUN_HELD_MS, that this machine said it holds nothing of or heard are over, so a command of one that comes late is not started. */
export const RUN_OVER_KEPT = 64;

/* The most bytes of a command's answer as the program that ran it hands it to the run over its place: RUN_OUTPUT_CHARS characters, each as long as JSON writes one, and the words beside them. */
export const RUN_HELD_ANSWER_BYTES = 256 * 1024;

/* The most characters of what a command printed that leave the machine, secrets hidden first, then cut, whatever her computer asks for: her computer asks for fewer. */
export const RUN_OUTPUT_CHARS = 20_000;

/* The most bytes of what a command prints that are read before its secrets are hidden and it is cut: past them the rest is drained unread, so a command that prints without end holds no more of the machine's memory. */
export const RUN_OUTPUT_BYTES = 1024 * 1024;

/* The bytes read past RUN_OUTPUT_BYTES so a secret that starts before that bound is read whole and hidden whole: more than the longest shape of a secret (machine.js SECRET_SHAPES) can take, each character as wide as UTF-8 writes one. */
export const RUN_OUTPUT_SECRET_BYTES = 64 * 1024;

/* The longest command line a connected machine takes, whatever her computer asks for: her card shows the whole line, so it stays readable. */
export const RUN_COMMAND_CHARS = 8000;

/* The most characters of a command line a dialog asking her answer to it shows: a longer one is not asked in a dialog, and her Profile page holds it. */
export const DIALOG_COMMAND_CHARS = RUN_COMMAND_CHARS;

/* The longest allow everything lasts on a connected machine once she sets it at its terminal, whatever her computer asks for. */
export const RUN_EVERYTHING_MS = 60 * 60_000;

/* The random bytes of the key a connected machine seals her commands' switch, level and kinds with, so an edit of its file never turns them on or raises them. */
export const RUN_SEAL_KEY_BYTES = 32;

/* The most kinds she allowed always a connected machine keeps and reports, the contract's own number: a press or an answer that would keep one more is refused before anything runs. */
export const RUN_KINDS_MOST = 50;

/* The longest kind she allowed always, in characters, a connected machine keeps and reports, the contract's own number: a press or an answer that would keep a longer one is refused before anything runs. */
export const RUN_KIND_CHARS = 200;

/* The most bytes of one line the Atelier app says to the run it started (connect-app.js): a longer one is dropped unread. */
export const APP_LINE_BYTES = 64 * 1024;

/* How long the run the Atelier app started waits for the app to say whether it has a store for this Mac's secrets (connect-store.js): an app older than the word never answers. */
export const APP_STORE_ASK_MS = 5000;

/* How long an app of a version that has a store may take to say so, looking at the signature of the program that asks first: one silent past it ends the run, which never goes on with files. */
export const APP_STORE_NAMED_MS = 15_000;

/* The longest one ask of that store may take once the app said it has one: she may be asked to unlock her keychain in it. */
export const APP_STORE_WAIT_MS = 120_000;

/* The first version of the Atelier app that answers for a store: an older one is never asked. */
export const APP_STORE_SINCE = '0.32.4';

/* The first version of this program that an app of that version or later gives its store to (mac-app/Sources/Programs.swift storeSince): the one before it moves files into the store, and joins with them, without her press on Connect. */
export const PROGRAM_STORE_SINCE = '0.32.5';

/* The longest path of a socket a program can reach, in bytes: macOS's own bound, its end counted out. */
export const SOCKET_PATH_BYTES = 103;

/* What ssh adds to the path of its control socket while it makes it, in bytes: a dot and sixteen characters at random. */
export const SSH_CONTROL_ADDED_BYTES = 17;

/* The variable that, set to LANES_FRAMES, keeps every stream up to her workspace on the joining's frames, also with a computer that takes lanes: for measuring the one against the other. */
export const LANES_VARIABLE = 'ATELIER_LANES';

/* The one word that variable is read for. */
export const LANES_FRAMES = 'frames';

/* The variable atelier ssh names a file in for the words of the ssh-proxy its ssh runs, which that ssh shuts up. */
export const SSH_SAID_VARIABLE = 'ATELIER_SSH_SAID';

/* The most bytes of one request the line's own ssh-agent reads (connect-agent.js): a longer one ends its connection. */
export const AGENT_MESSAGE_BYTES = 16 * 1024;


/* The last things done that the run tells the Atelier app when it asks. */
export const APP_LATELY_MOST = 30;

/* The largest package of the program the Atelier app runs that is fetched on her computer's word (connect-program.js): a
 * longer download is ended and nothing is placed. The package is some hundreds of kilobytes. */
export const PROGRAM_PACKAGE_BYTES = 20 * 1024 * 1024;

/* The most bytes that package unpacks to: past it nothing is placed. */
export const PROGRAM_UNPACKED_BYTES = 80 * 1024 * 1024;

/* The most files that package holds: past it nothing is placed. */
export const PROGRAM_FILES = 2000;

/* How long a run that joined waits to know whether it goes on as the program it is, before the app is told that it joined: her computer's package fetched, placed, and the line's next look whether to go to it (MACHINE_YIELD_LOOK_MS); past it the app is told, and shows the change once it comes. */
export const APP_SETTLE_MS = 20_000;

/* How long fetching that package may take. */
export const PROGRAM_FETCH_MS = 5 * 60_000;

/* The most redirects that package's address may take to its file. */
export const PROGRAM_REDIRECTS = 5;

/* How many times the Atelier app tries a version told that did not join her computer, each at a later start of its run,
 * before it lets that version and package be until another is told (refused.json `tries`, main.swift Programs.refusedTries). */
export const PROGRAM_REFUSED_TRIES = 3;

/* The variable the Atelier app names its own version in when it starts the program: only a run that has it brings itself
 * up to date, so an app that cannot pick a placed program never has one placed. */
export const APP_SHELL_VARIABLE = 'ATELIER_APP_SHELL';

/* The variable an Atelier app sets that shows her what connecting is before any sign-in: only a run that has it waits for
 * her press in the app before it asks the host for a sign-in and opens the browser (main.swift Run.welcomes). */
export const APP_WELCOME_VARIABLE = 'ATELIER_APP_WELCOME';

/* The variable the Atelier app's atelier command names its own whole path in, which atelier ssh-config writes as the
 * ProxyCommand in place of this copy's own path, and whose folder a command run on this Mac has first on its PATH
 * (connect-command.js). */
export const APP_COMMAND_VARIABLE = 'ATELIER_APP_COMMAND';

/* Where the Atelier app places that command, each under her home, the first tried first (main.swift Command.folder, Command.name). */
export const APP_COMMAND_PLACES = Object.freeze(['.local/bin/atelier']);

/* The line that file holds to be taken as the app's (main.swift Command.marker). */
export const APP_COMMAND_MARKER = "# The atelier command of the Atelier app: it runs the app's own node with the app's own program.";
