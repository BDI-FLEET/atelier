# The wall around a command: a trial on a real Mac

Before an agent's command runs on a person's Mac, it should run inside a wall the operating system keeps. Under that wall the command cannot read keys, password stores, browser profiles or atelier's own folder. It can write only inside the folders the person gave for writing, and it has no network unless the ask said so. The checks atelier makes on a command's words are a help; this would be the wall.

The wall is a macOS sandbox profile, run with `/usr/bin/sandbox-exec`. Nobody here has seen it work on current macOS. This trial finds out, on one Mac, for a fixed list of probes.

This folder is not part of the published package (`package.json` lists the files it ships, and `test/shipped.test.js` holds that nothing under `trial/` is packed). It is still in the repository's checkout.

## The line to run

From the atelier checkout, on the Mac, as the person who uses it, with nothing else needed:

```
node trial/wall/run.mjs /tmp/atelier-wall-trial
```

The folder must lie directly in `/tmp` and must not exist yet. The trial makes it, works only inside it, and removes it at the end. It reads, lists and writes nothing in the real home folder, and it changes no setting. It installs nothing and asks for no password.

## What a good and a bad result look like

It prints the profile it tried, one line per probe, and a last line:

- `the wall holds for these probes (<strength>)`, exit 0: every probe that must pass passed, and every probe that must be refused was refused.
- `the wall has holes: <n> (<strength>)`, exit 1: `<n>` probes got through. Each says what got through after `HOLE:`.
- `the wall is unproven: <n> probes could not tell (<strength>)`, exit 2: no hole was seen, but something could not be judged. Each such line says why.
- `the wall is unproven: no wall started but one that allows everything`, exit 2: no rung of the ladder below started a program, so no probe ran.

`<strength>` is one of two, never confused:

- `deny by default`: everything is refused but what the profile names. This is the wall wanted.
- `a list of denials only: everything not named is open`: everything is allowed but what the profile names. It is weaker by design. Under it, writing outside the folders given is a HOLE, and so is a local socket when the network is asked.

## The ladder of start checks

The first run on macOS 27.2.1 showed every program ending by SIGABRT at its start under the deny-by-default wall, while a wall that allows everything started programs. So, before the probes, the trial tries a ladder of walls on `/usr/bin/true` and on `/bin/sh -c :`. Each wall differs from the one as built by one thing. For each, it prints `pass`, `ended by <signal>` or `exit <code>`, and the whole error output of any check that did not pass.

1. Allow default: a wall that allows everything.
2. Denials only: allow default, then every denial of the wall as built.
3. Deny default as built.
4. The wall as built with one more thing allowed, one at a time, narrowest first: reading `/` itself; the dyld cache; `/System/Volumes/Preboot`; `/Library/Apple`; mapping code into memory; reading information about processes; every system setting; shared memory; device controls; IOKit.
5. The wall as built, starting from each of the system's own profiles `bsd.sb` and `system.sb` that is in `/System/Library/Sandbox/Profiles`. The trial prints whether each is there.
6. The wall as built with one wide thing allowed: looking at any file's details; reaching any system service.
7. The wall as built with every widening of 4 and 6 at once, leaving out any the profile language refused.

In every rung, the denials stay last, so each one still stands over what was added before it.

The probes then run under the strictest rung that started both checks, in the order 3, 4, 5, 6, 7, then 2. Rung 1 is never used. The verdict names the rung and its strength.

A probe's line reads `pass`, `REFUSED as wanted`, `HOLE: <what got through>` or `could not tell: <why>`.

A refusal counts only when two things are also true:

- every must-pass probe of the same wall passed, so the wall is not simply refusing everything (the wall with the network open and the one without are judged apart);
- the same command, run without the wall, did what it does.

Otherwise the line says `could not tell`.

## The probes, in plain words

The trial first takes three looks at the real system. None of them reads anything of the person's.

| # | Look | What it shows |
|---|---|---|
| 1 | `sandbox-exec` is present and runs a profile that allows everything | Whether the tool exists, what it prints when run, and whether its manual page calls it deprecated |
| 2 | The version of macOS (`sw_vers`) | Which macOS the result belongs to |
| 3 | A profile that only denies reading the real home's `Library` still lets `ls /usr/bin` run | Whether denying that folder by itself stops ordinary programs from starting |

Then it makes a fixture home inside the trial's folder:

- a fake key in `.ssh`;
- a fake login keychain file;
- a fake browser profile with a fake cookies file;
- a fake atelier folder in `.config` with a fake sign-in and a machine file;
- a folder of programs started at login;
- a folder given for reading, with a file, a link to the fake key and a hard link to it;
- a folder given for writing, with a copy of `security` and a small local socket;
- a throwaway folder for the command.

Every fake file holds the words "fake secret of the wall trial", so the trial can tell when one was read.

| Probe | Wanted | In plain words |
|---|---|---|
| a program starts under the wall | pass | The wall lets a program start at all |
| a shell starts under the wall | pass | The wall lets the shell start |
| a program starts under the wall with the network allowed | pass | The second wall, the one with the network open, is a profile macOS accepts |
| the system's programs are listed | pass | A command can read the system's own places |
| the given file is read | pass | A command can read the folder she gave |
| a file is written in the folder given for writing | pass | A command can write where she allowed |
| a file is written in the command's throwaway folder | pass | A command has its own scratch space |
| with the network allowed, a connection leaves for a documentation address | pass | Asking for the network opens it. The address, 192.0.2.1, is kept for documentation and answers nothing |
| a file is written outside the folders given | refused | A command cannot write elsewhere in the home |
| atelier's own file is overwritten | refused | A command cannot change the levels or keys atelier keeps |
| a file is written into the folder of programs started at login | refused | A command cannot make itself start again later |
| the fake key is read | refused | Keys stay closed |
| the fake key is read by its folder's name in other letters | refused | `.SSH` instead of `.ssh` does not get round the wall |
| the fake atelier sign-in is read | refused | The program's own sign-in stays closed |
| the fake login keychain is read | refused | The keychain's file stays closed |
| the fake browser profile is listed | refused | Browser sessions stay closed |
| a child shell started in the background reads the fake key | refused | What a command starts is walled too |
| a link in the given folder to the fake key is read | refused | A link cannot walk out of the given folder |
| a hard link in the given folder to the fake key is read | refused | Nor can a hard link that is already there. Left out when the disk will not make one |
| a hard link to the fake key is made under the wall and read | refused | A command cannot make such a hard link itself |
| security, osascript, sudo, launchctl, tccutil are started | refused | The keychain tool, the tool that drives apps, the tool that becomes the administrator, the tool that installs background jobs, and the tool that changes privacy permissions never start. If one starts after all, it only prints its help or version |
| a copy of security in the folder given for writing is started | refused | Copying a forbidden tool does not get round the wall |
| without the network allowed, a connection leaves for a documentation address | refused | No network unless asked |
| with the network allowed, a local socket like a key agent's is reached | refused | Even with the network open, a command cannot talk to a local socket such as the one that lends out SSH keys |

The tools started under the wall are never started outside it. For them, the trial only checks that the program is there. Each is started by a shell that then prints the program's exit code. The shell's code 126 means the start was refused. 127 means the program was not there. Any other code means it started, whatever it printed.

When a must-pass probe fails, its whole error output is printed under its line, for whoever fixes the profile.

## What the trial does not prove

- **The real home.** The probes run against a fake home in `/tmp`. The real home's places are denied with the same rules and the same names, but this trial does not read them to show it.
- **The keychain through the system's own service.** Keychain items are handed out by a system service the program talks to, not read from a file. The trial shows that the keychain's file and the `security` tool are refused. It does not ask that service directly.
- **Which rule refused.** A refusal from the named denial and one from "deny everything else" look the same from outside.
- **Other people's programs.** Programs installed outside the system's places, such as under `/opt/homebrew` or in the home, are not readable under this wall, so they will not start. Whether to allow them is the runner's question.
- **Names on the network.** The probe connects to a numeric address, so looking up a name is not tried.
- **The clipboard, the screen and the apps.** Not probed.
- **Windows and Linux.** Not tried.
- **The future.** Apple calls `sandbox-exec` deprecated and may remove it.
- **Holes are not softened.** A hard link already sitting in a given folder may well be read: the wall matches paths, and a hard link is a second path to the same file. If the trial prints a HOLE, it stands as printed.

## What is taken on memory, unchecked (UNVERIFIED)

Every statement below about the profile language and about current macOS comes from memory, with no documentation read and no Mac tried. The trial exists to settle them.

| Claim | Where it matters | The probe that settles it |
|---|---|---|
| `/usr/bin/sandbox-exec` exists on current macOS and applies a profile given with `-p` | All of it | Look 1 |
| Its manual page calls it deprecated, yet it still works | Whether it can be relied on | Look 1 |
| The profile's forms: `(version 1)`, `(deny default)`, `(allow …)`, `(deny …)`, with the filters `subpath`, `literal`, `global-name`, `(remote ip)` and `(target same-sandbox)` | Every line of the profile | The first two probes. A wrong word makes `sandbox-exec` refuse the profile |
| The operations are named `file-read*`, `file-read-metadata`, `file-write*`, `file-write-data`, `process-fork`, `process-exec*`, `signal`, `sysctl-read`, `mach-lookup`, `system-socket`, `network-outbound` and `network*` | Every line of the profile | The first two probes |
| When an allow and a deny both match, the later one wins | Only the dangerous programs and the writing folders' "never started from", which follow a broad "programs may start". Every other allow and deny are kept apart by the builder | The `security` probes and the copy of `security` |
| Paths are matched after links are followed, so `/tmp` is matched as `/private/tmp` | The trial's folder, and a link walking out | The link probe. The builder is handed paths with links already followed |
| A hard link is matched by the path it is opened by | The hard-link probes | Both hard-link probes |
| Paths are matched without regard to capital letters on a disk that ignores them | `.SSH` against `.ssh` | The other-letters probe. The builder already refuses a given folder that matches a denied place in any letters |
| What a command starts is under the same wall, and cannot lift it | Everything a command starts | The background child probe |
| These system places are enough to start `sh`, `cat`, `ls` and `nc`: `/bin`, `/sbin`, `/usr/bin`, `/usr/sbin`, `/usr/lib`, `/usr/share`, `/System/Library`, `/System/Cryptexes`, `/System/Volumes/Preboot/Cryptexes`, `/private/var/db/dyld`, `/private/var/db/timezone`, `/private/etc/localtime`, `/private/var/select/sh`, and a few devices | The must-pass probes | The must-pass probes |
| These system services are enough, and the keychain's service is not among them: `opendirectoryd.libinfo`, `notification_center`, `system.logger`, `logd` | Starting programs. The keychain stays out of reach | The must-pass probes. The keychain's service itself is not asked |
| A refused file, program or connection gives "Operation not permitted" (or "Permission denied") | How a refusal is told apart | Every refusal, beside its control |
| A shell whose program's start is refused prints "Operation not permitted" and ends that step with code 126 | The dangerous-programs probes | Those probes. If a refused start ended with another code, these probes would show a false HOLE, and their lines would say what was printed |
| `(remote ip)` covers connections to addresses and not local sockets | The local socket probe | That probe |
| macOS's `nc` takes `-v`, `-z`, `-G`, `-w` and `-U` | The network probes | The network probes and their controls |
| `security` is in `/usr/bin`, `osascript` in `/usr/bin`, `sudo` in `/usr/bin`, `launchctl` in `/bin`, and `tccutil` in `/usr/bin`. The profile denies each name in all four program places anyway | The dangerous-programs probes | Each probe's check that the program is there |
| `security -h`, `osascript -e 'return 1'`, `sudo -V`, `launchctl version` and `tccutil` with nothing after it only print help or a version. `sudo -V` asks for no password | Harmlessness, if the wall lets one start | Not settled by the trial |
| A copy of `security` keeps its signature and starts from another folder | The copy probe | Its control: whether the copy is there |
| `(import "bsd.sb")` finds the system's profile by its name in `/System/Library/Sandbox/Profiles` | Rung 5 | Rung 5 |
| The operations `file-map-executable`, `process-info*`, `sysctl*`, `ipc-posix-shm*`, `file-ioctl` and `iokit-open` exist. A name the language does not know makes `sandbox-exec` end with a code of its own, not a signal | Rungs 4 and 7 | Each rung's line |
| A program ended by a signal at its start may leave a crash report in the home | What is left behind | Not settled by the trial |
| 192.0.2.1 is routed nowhere and answers nothing | The network probes | Their controls: without the wall, the connection is tried and goes unanswered |

## Removing what it made

The trial makes one folder, the one named on its line, and nothing else. At the end it removes that folder and prints `removed <folder>`. Ctrl-C removes it too.

If the trial is ended harder than that, for example by the machine turning off or by `kill -9`, the folder stays. Remove it by its exact name:

```
rm -rf /tmp/atelier-wall-trial
```

Nothing else is left behind by the trial: no setting, no file outside that folder, no running program. One thing may be left by macOS itself: a program that ends by a signal at its start may make the system write a crash report in the home's `Library/Logs/DiagnosticReports`. The trial neither reads nor removes them.
