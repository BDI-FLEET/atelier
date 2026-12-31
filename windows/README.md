# The Windows test job

A Windows version of the app has to answer a few questions no Mac can: how the system's `ssh.exe` splits a command, who may
read a named pipe, what ends when a job closes. The workflow [`windows.yml`](../.github/workflows/windows.yml) asks them on a
hosted Windows runner and writes the answers down.

It is a set of questions, not a gate. A test that fails and a probe that answers `no` are findings: neither turns the run
red. Red means the job could not set itself up, so there is nothing to read. It publishes nothing and holds no secret, and it
never runs for the branch `hosted`.

## Start it

- Push a commit that touches `windows/`, `test/`, a `connect-*.js` or `backend-*.js` of the program or the workflow, on any
  branch but `hosted`.
- By hand, on GitHub: Actions, `windows`, **Run workflow**, and pick a branch that is not `hosted`. GitHub shows that button
  only once the workflow is on the repository's default branch.
- Again, for a run already there: open it and choose **Re-run all jobs**.

## Read the answers

The run's page shows them under its summary, and the artifact `windows-findings` holds the same as `findings.md`, with what
each part saw in full:

| file | what it is |
| --- | --- |
| `findings.md` | the table of answers, each probe's own table, and the tests that fail on Windows |
| `probe-<n>.txt` | the probe's one line, `PROBE <n> <yes, no or unknown> <one sentence>` |
| `probe-<n>.json` | everything it saw |
| `tests.txt`, `tests.jsonl` | the test runner's own words, and one line for each test |

`yes` and `no` answer the question as the table words it, so neither is good or bad by itself. A `yes` to probe 3 says what
Windows lets any account do with a pipe node makes; a `yes` to probe 8 is a hole in this program. `unknown` means the probe
could not ask, and its sentence says why.

The runner is a Windows Server, and everything on it runs as an administrator. An answer that hangs on an ordinary account or
on Windows 11 still needs a real computer, and so does probe 7, the tray and SmartScreen.

## What asks what

| probe | file in `probes/` | how |
| --- | --- | --- |
| 1 | `1-proxy-command.js` | `ssh.exe` starts a recorder as its ProxyCommand, once for each way of quoting |
| 2 | `2-agent-pipe.js` | `ssh.exe` tries to sign in to the system's own `sshd` on 127.0.0.1, its agent a pipe that holds no key |
| 3 | `3-other-account.js` | a second account, made for the probe and removed after it, reads a pipe made by node |
| 4 | `4-environment.js` | `setx` adds a variable, then one command starts with the old environment and one with it built anew |
| 5, 6 | `5-6-job.js`, `job/` | a small Go program starts a child and a grandchild in a job, which is closed, or its holder killed |
| 8 | `8-own-pipes.js` | the second account of probe 3 asks the pipes a run of this program stands at, and the file its secret lies in |

A probe is run by hand, on a Windows computer, with `FINDINGS` naming a folder to write to:
`node windows/probes/1-proxy-command.js`. Probe 2 may add the system's OpenSSH server and probes 3 and 8 make an account, so run
those three only on a computer you can throw away. `node windows/gather.js` then writes `findings.md`.

## The Node tests

`node windows/tests.js` runs every file of `test/`, each in a node of its own. A file that never ends is stopped after a few
minutes and named, and the others go on. `test/windows-*.test.js` hold what only Windows can answer about this program:
whether its own ssh config starts the relay, whether `ssh.exe` reaches the agent of the key and signs in by it, and whether a
whole line opens. They run first, one at a time, and are skipped on every other system.

[`RUN-1-FAILURES.md`](RUN-1-FAILURES.md) says of each test that failed in the first run whether the program or the test is
wrong on Windows, and [`RUN-2-FAILURES.md`](RUN-2-FAILURES.md) of each file that failed or never ended in the second, with
what was changed since.

A test that stands on something Windows has not (a script started as a program, a file's mode, a LaunchAgent) is skipped
there with its reason, one of those in `test/on-windows.js`; `tests.md` counts the skipped by their reasons.
