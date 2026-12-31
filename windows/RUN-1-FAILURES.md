# The 28 tests that failed in the first run

Read from what the run said and from the code; none of them was run again on Windows. Kinds:

- **a** the program is wrong on Windows
- **b** the test assumes a system like macOS: its paths, its sockets, its tools
- **c** unknown

10 are of kind a, 17 of kind b, 1 of kind c.

Those of kind a have two causes, and neither is in the line this computer holds (`connect-*.js`):

1. `backend-procs.js` has each backend of the shell listen at a file ending in `.sock`. node listens at a named pipe alone on
   Windows, so every backend fails to start with `listen EACCES`.
2. `add.js` (`isPathSpec`) and `discovery.js` (`isPathEntry`) take a word for a path only where it starts with `/`, `~`, `./` or
   `../`. `C:\...` starts with none, so it is read as a name.

| file | test | kind | why |
| --- | --- | --- | --- |
| `test/agents.test.js` | agent new --here makes and shares the agent as without it, then lays out ./<name>/ | b | it lists the files laid out with `/` between their names, and Windows answers `\` |
| `test/agents.test.js` | the definition's body is the prompt file byte for byte | b | the same list |
| `test/agents.test.js` | agent new --here refuses a ./<name> that is a file or a folder that is not empty | b | the same list, in its last step; the refusals before it passed |
| `test/agents.test.js` | agent new --here without --prompt is written wrongly | b | it reads `.claude/agents/reviewer.md` in the sentence, which names the file as Windows does |
| `test/agents.test.js` | when the share at birth is refused the agent stays made and its folder is laid out | b | the same list, or the same path in a sentence |
| `test/backend-error.test.js` | isolation: an unrelated module keeps serving 200 while the other is broken | a | cause 1: the module that is not broken does not start either |
| `test/backend-procs-seam.test.js` | every backend but the configured auth module's runs in a process the shell starts | a | cause 1, in its own words: `listen EACCES` at a `.sock` file |
| `test/channel.test.js` | unpublished local cuts never become the channel | a | cause 2: `atelier add C:\...` |
| `test/channel.test.js` | publish rejection prints the realign recipe | a | cause 2: `atelier add C:\...` |
| `test/cli-package.test.js` | the file a ticket opens is the gzip tarball npm installs | b | it starts `npm`, which on Windows is `npm.cmd` and is not started by that name |
| `test/collections.test.js` | package --data snapshots sqlite databases live-consistently | c | either the runner has no `sqlite3`, which the test does not notice, or `sqlite3` reads the backslashes of the path in `.backup "C:\..."` as escapes, which would be of kind a (`package.js`) |
| `test/collections.test.js` | package finds a path-mounted module (atelier.config.json) | a | cause 2, in `discovery.js` |
| `test/collections.test.js` | add <path> subscribes (full clone) and installs every module | a | cause 2 |
| `test/collections.test.js` | add rejects a repo that is not a collection, and unknown module names | a | cause 2: it is refused, for another reason |
| `test/collections.test.js` | add flags a module the instance already mounts elsewhere | a | cause 2, in both files |
| `test/collections.test.js` | installPath routes modules and chromes to separate folders | a | cause 2 |
| `test/collections.test.js` | forgot --yes: the exact re-run command is printed and WORKS | a | cause 2; its install hint then runs `touch`, which Windows has not |
| `test/connect-background.test.js` | in the background a request is asked in the system's dialog | b | its home folder is named by the short name of the temporary folder (`RUNNER~1`), so the line, which reads the disk's own names, refuses the folder as another name of it; the program's own home is read by its own name |
| `test/connect-background.test.js` | a second request while a dialog shows is asked after it | b | the same |
| `test/connect-background.test.js` | a dialog closed with no answer presses nothing | b | the same |
| `test/connect-background.test.js` | atelier connect with no terminal while the background holds the line | b | it makes a run's door of its own at a `.sock` file: `listen EACCES` |
| `test/connect-background.test.js` | atelier connect signed in as another person than the background's line | b | the same door |
| `test/connect-background.test.js` | the run the system starts writes only to its own log | b | the same door |
| `test/connect-background.test.js` | a background waiting for a run in a window is ended with it by off | b | the same door |
| `test/connect-background.test.js` | who holds the line is read from the run itself | b | the same door |
| `test/connect-background.test.js` | an error nothing caught in the background is written to its log | b | atelier takes a test's fixture only under macOS' temporary folders (`connect-home.js` `TEMPORARY`), so it ended before it wrote a log |
| `test/connect-background.test.js` | a second Ctrl-C while the run ends never skips its end | b | the same fixture |
| `test/connect-background.test.js` | atelier connect stay takes on, off or status | b | the same fixture: it ended 1, before the word was read |

## Why the run did not come to its end

No test was slow: the slowest that ended took under 7 seconds. `connect-background.test.js` never ended: each of its five
tests whose door could not be opened failed with the server of its stand-in host still listening, which keeps node alive. The
runner says what a file did only once the files before it ended, so nothing after it was heard of.
