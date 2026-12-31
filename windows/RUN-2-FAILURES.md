# What failed in the second run

106 files, 486 tests passed, 243 failed in 41 files, 107 skipped, and 11 files never ended. Each failure was read from what
the run said and from the code; nothing here was run again on Windows, so what is changed is proven by the next run alone.
Kinds, as on the page of the [first run](RUN-1-FAILURES.md):

- **a** the program is wrong on Windows
- **b** the test assumes a system like macOS
- **c** unknown

47 of the 243 are of kind a, 196 of kind b, none of kind c. What a change uncovers behind a first failure is not known yet:
a test stops at its first wrong answer.

## The causes

| | cause | kind | tests | what was changed |
| --- | --- | --- | --- | --- |
| 1 | a backend of the shell listens at a `.sock` file, which node takes on Windows for a pipe's name and refuses: every backend fails to start | a | 24 | a named pipe there, the shell and the backend proving themselves to each other on it (`backend-procs.js`, `connect-endpoint.js`) |
| 2 | `C:\...` is not seen as a path: by `atelier add`, by the config's mounts, and by the reader of a computed `meta`, which took the module's own file for a package's name | a | 23 | one rule for both systems (`discovery.js` `isPathWord`), and the module's own file told by what it is (`server.js`) |
| 3 | ssh and ssh-keygen are scripts that stand in for them, which Windows starts none of as a program | b | 84 | skipped with that reason |
| 4 | the test's home is named by the short name of the temporary folder (`RUNNER~1`), and the line reads the disk's own names | b | 41 | the home is made by the names the disk keeps (`test/connect-world.js`) |
| 5 | it asks for what is macOS's own: a LaunchAgent, `/usr/bin`, `/bin/bash`, the app's `atelier` command, a script as the browser | b | 19 | skipped with that reason, or the Mac's half of the test left out |
| 6 | it runs what only runs in a sandbox of a person's computer, which is Linux | b | 14 | skipped with that reason |
| 7 | atelier took a test's fixture only under macOS' temporary folders, so it ended before it did anything | b | 11 | on Windows it takes one under the user's own temporary folder too (`connect-home.js`) |
| 8 | it writes a path or an address with `/` where Windows writes `\`, or a disk's letter | b | 8 | the test writes it as the system does |
| 9 | the test's own door is a `.sock` file | b | 6 | a pipe there, with the proof the program asks for |
| 10 | it reads or sets the mode of a file | b | 5 | skipped with that reason, or that step left out |
| 11 | it cuts what `tar` lists at `\n`, and Windows ends a line with `\r\n` | b | 3 | cut at either |
| 12 | it starts `npm`, on Windows a script | b | 2 | it starts npm as the program now does |
| 13 | there is no `sqlite3` on the runner, and the test did not notice | b | 1 | it notices, and is skipped |
| 14 | two Unicode forms of one name are one name on macOS' disk and two on Windows' | b | 1 | skipped with that reason |
| 15 | `login.test.js` starts atelier in a way another test forbids | b | 1 | nothing: it fails on a Mac just the same |

### Faults found on the way, behind cause 2

None of these was reached by the run; each is of kind a, read from the code, and changed:

- `atelier add` and `update` started `npm` by its name, and Windows starts no script so: a module with dependencies was
  installed without them. It is now the npm that lies beside node.
- `atelier add` looked for a tool a module needs, and ran its hint, with `/bin/sh`: every tool read as missing, and no hint ran.
- `atelier package --data` gave `sqlite3` a path with `\`, which it reads as escapes, so the copy went to another name or failed.
- the shell ended its backends by a signal, which on Windows ends a process before its teardown. They are now told to stop.

## Why eleven files never ended

`connect-background`, `connect-program`, `connect-run`, `connect-says`, `connect-sealed`, `connect-terminal`, `connect-verbs`,
`connect-whole`, `connect-workspace`, `push`, `router`. Every test in them ended. What kept node alive is what a failing test
left behind, and there are two such things. The same steps broken on a Mac hang a file in the same way.

- **What it had opened.** The set-up opened a stand-in host, a door or a whole server, then failed at its next step, before the
  `try` whose end closes it. The stand-ins now name what they open to `test/at-end.js`, which closes it as that test
  ends: a server, a line held, a program started. What the tests of a file share is closed with the file.
- **A wait that had failed and went on looking.** A test that waited for words on a screen gave up after five seconds, and the
  looking went on every few milliseconds for ever. The looking now ends with the wait (`test/connect-host.js` `untilSeen`).

With the same steps broken on a Mac, all eleven end.

## Each file

| file | failed | kind | cause | next run |
| --- | --- | --- | --- | --- |
| `test/agents.test.js` | 5 | b | 8 | should pass |
| `test/backend-error.test.js` | 1 | a | 1 | should pass |
| `test/backend-procs-seam.test.js` | 1 | a | 1 | should pass |
| `test/channel.test.js` | 2 | a | 2 | should pass |
| `test/cli-package.test.js` | 1 | b | 12 | should pass |
| `test/collections.test.js` | 7 | a and b | 2 (6), 13 (1) | one is skipped, the rest should pass |
| `test/connect.test.js` | 18 | b | 4 (13), 7 (2), 8 (1), 10 (1), 14 (1) | two are skipped, the rest should pass |
| `test/connect-background.test.js`, never ended | 11 | b | 4 (3), 7 (3), 9 (5) | one is skipped, the rest should pass |
| `test/connect-fixture.test.js` | 3 | b | 5 (1), 7 (1), 15 (1) | one passes, one is skipped, one fails as on a Mac |
| `test/connect-given.test.js` | 1 | b | 8 | should pass |
| `test/connect-guest.test.js` | 11 | b | 3 | skipped |
| `test/connect-key.test.js` | 7 | b | 3 (6), 7 (1) | skipped: the seventh needs the stand-in too |
| `test/connect-package.test.js` | 5 | b | 7 (2), 11 (3) | should pass, the Mac's half of one left out |
| `test/connect-program.test.js`, never ended | 5 | b | 3 (3), 5 (2) | skipped |
| `test/connect-prompts.test.js` | 1 | b | 10 | should pass, a step of it left out |
| `test/connect-run.test.js`, never ended | 32 | b | 3 | skipped |
| `test/connect-says.test.js`, never ended | 4 | b | 3 | skipped |
| `test/connect-sealed.test.js`, never ended | 9 | b | 3 | skipped |
| `test/connect-session.test.js` | 2 | b | 4 (1), 5 (1) | both are skipped: the first runs a command through macOS' shell |
| `test/connect-sshd.test.js` | 1 | b | 5 | skipped |
| `test/connect-stay.test.js` | 12 | b | 5 (11), 10 (1) | seven are skipped, five ask their half for Windows |
| `test/connect-terminal.test.js`, never ended | 25 | b | 4 (22), 5 (1), 7 (1), 10 (1) | two are skipped, the rest should pass |
| `test/connect-verbs.test.js`, never ended | 4 | b | 3 | skipped |
| `test/connect-whole.test.js`, never ended | 6 | b | 3 | skipped |
| `test/connect-window.test.js` | 2 | b | 4 | should pass |
| `test/connect-workspace.test.js`, never ended | 10 | b | 3 (9), 9 (1) | nine are skipped, one should pass |
| `test/crash-isolation.test.js` | 1 | a | 1 | should pass |
| `test/discovery.test.js` | 1 | b | 8 | should pass |
| `test/download-page.test.js` | 1 | b | 5 | skipped |
| `test/frames.test.js` | 5 | a | 1 | should pass |
| `test/hot-reload.test.js` | 2 | a | 1 | should pass |
| `test/http-acl.test.js` | 6 | a | 1 | should pass |
| `test/login.test.js` | 3 | b | 5 (1), 7 (1), 10 (1) | should pass |
| `test/modules-git.test.js` | 6 | a | 2 | should pass |
| `test/old-app.test.js` | 7 | b | 6 | skipped |
| `test/push.test.js`, never ended | 4 | b | 6 | skipped |
| `test/router.test.js`, never ended | 3 | b | 6 | two are skipped, the third asks what Windows has |
| `test/server-basic.test.js` | 6 | a | 1 (5), 2 (1) | should pass |
| `test/shipped.test.js` | 1 | b | 12 | should pass |
| `test/update.test.js` | 8 | a | 2 | should pass |
| `test/ws-acl.test.js` | 3 | a | 1 | should pass |

## What would tell more

- **The 84 of cause 3** say nothing of Windows while they are skipped. They would, were the stand-in a program: a few lines
  compiled on the runner that start node with the script beside them. They also hold the line to macOS (`system: 'darwin'`), which
  each would have to let go of. Until then the line on Windows is asked by `test/windows-line.test.js` alone, with the real `ssh.exe`.
- **A command of an agent** runs on macOS alone today (`machine-run.js` `RUN_SHELL`). A command that names `C:\...` is not seen
  to name a path there, so none may be offered on Windows before that is settled.
- **`server.js` `locateModuleFromStack`** finds a module in an error's lines only by a path that starts with `/`. On Windows
  an error whose lines name files of the disk alone, and no module's bundle, would be taken for the shell's own. No test asks it.
