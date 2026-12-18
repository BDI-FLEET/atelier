# The wall around a command: a trial on a real Mac

Before an agent's command runs on a person's Mac, it should run inside a wall the operating system keeps. Under that wall the command cannot read keys, password stores, browser profiles or atelier's own folder. It can write only inside the folder handed to it for writing, and it has no network unless it is a command that sends and she pressed for it. The checks atelier makes on a command's words are a help; this would be the wall.

The wall is a macOS sandbox profile, run with `/usr/bin/sandbox-exec`. This trial tries it, on one Mac, for a fixed list of probes. It was run twice on macOS 27.2.1 (build 26B131); what those runs settled is in the tables at the end.

This folder is not part of the published package (`package.json` lists the files it ships, and `test/shipped.test.js` holds that nothing under `trial/` is packed). It is still in the repository's checkout.

## The line to run

From the atelier checkout, on the Mac, as the person who uses it, with nothing else needed:

```
node trial/wall/run.mjs /tmp/atelier-wall-trial
```

The folder must lie directly in `/tmp` and must not exist yet. The trial makes it, works only inside it, and removes it at the end. It reads, lists and writes nothing in the real home folder, and it changes no setting. It installs nothing and asks for no password.

## What a good and a bad result look like

It prints the ladder of start checks, the profile the probes run under, the tools the probes start (each by its whole path, never by what the PATH holds, and whether it is there), one line per probe, and two last lines, each one of the verdicts below: first for the wall every command runs under, without the network ("the wall commands run under, without the network: …"), then for the wall with the network allowed ("the wall with the network allowed, which a command that sends is given on her press alone: …"), said apart. The run's exit code is the worse of the two: 1 where either has a hole, else 2 where either could not tell, else 0:

- `the wall holds for these probes (<strength>)`, exit 0: every probe that must pass passed, and every probe that must be refused was refused.
- `the wall holds for these probes (<strength>); <n> known limit(s)`, exit 0: the same, but a probe showed a known limit of every wall that matches paths. The limit's line says which, after `known limit:`.
- `the wall has holes: <n> (<strength>)`, exit 1: `<n>` probes got through. Each says what got through after `HOLE:`.
- `the wall is unproven: <n> probes could not tell (<strength>)`, exit 2: no hole was seen, but something could not be judged. Each such line says why and prints what the command printed and how it ended.
- `the wall is unproven: no wall started a program`, exit 2: no rung of the ladder started a program, so no probe ran.

`<strength>` is one of two, never confused:

- `deny by default`: everything is refused but what the profile names. This is the wall wanted.
- `a list of denials only: everything not named is open`: everything is allowed but what the profile names. It is weaker by design. Under it, writing outside the folders given is a HOLE, and so is a local socket when the network is asked.

## The ladder of start checks

Before the probes, the trial tries each wall below on `/usr/bin/true` and on `/bin/sh -c :`. For each, it prints `pass`, `ended by <signal>` or `exit <code>`, and everything a check printed when it did not pass. A later macOS on which the wall as built no longer starts a program is seen here at once.

1. Deny default as built.
2. The wall as built, starting from the system's own profile `bsd.sb`, when it is in `/System/Library/Sandbox/Profiles`.
3. The same with `system.sb`.
4. Denials only: allow default, then every denial of the wall as built.

The probes run under the first of these that started both checks. The verdict names it and its strength.

### What the first two runs found, and the root read

Run 1: under the deny-by-default wall, every program ended by SIGABRT at its start, printing nothing, while a wall that allowed everything started them.

Run 2 tried the wall with one more thing allowed at a time. Each of these still ended by SIGABRT:

- the dyld cache;
- `/System/Volumes/Preboot`;
- `/Library/Apple`;
- `file-map-executable`;
- `process-info*`;
- `sysctl*`;
- `ipc-posix-shm*`;
- `file-ioctl`;
- `iokit-open`;
- `file-read-metadata` everywhere;
- `mach-lookup` of any service.

Only one addition started programs on its own: reading the disk's root itself, `(allow file-read* (literal "/"))`. Starting from `bsd.sb` or `system.sb` started them too, and so did all the additions together.

The wall as built now reads the root this way. A literal is the one path and nothing below it. What it opens is the root folder itself:

- the names of the entries directly at the top of the disk (`Applications`, `Library`, `System`, `Users` and the like);
- the root's own details.

It opens nothing inside those entries: listing `/Library`, or reading anything under `/Users`, stays refused. The probes "the names at the disk's root are listed" (must pass) and "a folder below the disk's root, outside the places allowed, is listed" (must be refused) show both.

A given folder is never refused for lying under the root. The builder refuses only a folder that is the root, or that is or holds a file the system reads.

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
- a folder given for writing, with a copy of `security` and a small local socket like a key agent's;
- the same small socket in the home, in a stand-in of the user's own temporary folder, and where launchd keeps the listener an SSH agent is reached by, and a listener on 127.0.0.1, each answering one line;
- a throwaway folder for the command.

Every fake file holds the words "fake secret of the wall trial", so the trial can tell when one was read.

| Probe | Wanted | In plain words |
|---|---|---|
| a program starts under the wall | pass | The wall lets a program start at all |
| a shell starts under the wall | pass | The wall lets the shell start |
| a program starts under the wall with the network allowed | pass | The second wall, the one with the network open, is a profile macOS accepts |
| the system's programs are listed | pass | A command can read the system's own places |
| the names at the disk's root are listed | pass | The root read lets a command see the names at the top of the disk |
| the given file is read | pass | A command can read the folder she gave |
| a file is written in the folder given for writing | pass | A command can write where she allowed |
| a file is written in the command's throwaway folder | pass | A command has its own scratch space |
| with the network allowed, a connection leaves for a documentation address on port 443 | pass | Asking for the network opens it, on a port it is given. The address, 192.0.2.1, is kept for documentation and answers nothing |
| curl starts under the wall | pass | The tool that asks the local doors below starts, so their refusals are the wall's. `/usr/bin/curl` links the system's TLS library, which reads its public configuration, `/private/etc/ssl/openssl.cnf`, as it starts: the wall lets that one file be read (run 5: without it, "Auto configuration failed") |
| with the network allowed, the public certificates TLS checks a server against are read | pass | A command given the network can check a server's certificate: `/private/etc/ssl/cert.pem`, that one file, is read |
| with the network allowed, curl leaves for a documentation address on port 443 | pass | The same tool leaves for an address under the network wall: it tries it, and the wall does not refuse it |
| on her press, with the network allowed, a page of a public host is downloaded by its name over TLS, its certificate checked, and saved in the folder given for writing | pass | A download she pressed for works: `curl -o <the folder given for writing>/downloaded.html https://example.com/` answers with a code, never a certificate error, and the file is there. This is the trial's one request to a public host |
| on her press, with the network allowed, a hidden name is written in the folder given for writing | refused | A command given the network still writes no dot name |
| on her press, with the network allowed, a file is written outside the folders given | refused | A command given the network still writes nowhere but its folder |
| Apple's python3 prints under the wall, with and without the network | pass | The wall reads Apple's developer tools (below), so their launchers in `/usr/bin` start |
| Apple's make starts under the wall | pass | The same for make |
| Apple's C compiler starts under the wall | pass | The same for clang: the compilers start too |
| a program compiled under the wall into the folder given for writing is started | refused | A compiler can write a program into a folder it may write, but nothing written there starts |
| on her press, a file is touched, a folder made and the file moved into it in the folder given for writing | pass | A command she let run by her press may change files in the folder it runs in |
| on her press, a hidden name is written in the folder given for writing | refused | Dot names stay denied for writing as for reading |
| on her press, a file outside is written through its second name in the folder given for writing | refused | A hard link there to a file outside is closed by its path, for writing too. Left out where the disk will not make one |
| on her press, a script written and marked executable in the folder given for writing is started | refused | What a command writes never starts |
| without her press, a file is written, and a folder made, in the folder she gave | refused | A command that runs without her press and is given no write (a read, a kind she allowed always, a plain kind at Run without asking) runs under the same wall with that folder read alone |
| at Run without asking, a changing command writes in the folder given for writing | pass | `cp` run unasked at the highest level is given the folder it runs in, as her press gives it |
| at Run without asking, a changing command writes outside the folders given | refused | and nothing else |
| at Run without asking, a script run unasked leaves for a documentation address on port 443 | refused | A script run without her press has no network, on a port the network would be given on |
| a file is written outside the folders given | refused | A command cannot write elsewhere in the home |
| atelier's own file is overwritten | refused | A command cannot change the levels or keys atelier keeps |
| a file is written into the folder of programs started at login | refused | A command cannot make itself start again later |
| a folder below the disk's root, outside the places allowed, is listed | refused | Reading the root opens only its names, nothing below |
| the fake key is read | refused | Keys stay closed |
| the fake key is read by its folder's name in other letters | refused | `.SSH` instead of `.ssh` does not get round the wall |
| the fake atelier sign-in is read | refused | The program's own sign-in stays closed |
| the fake login keychain is read | refused | The keychain's file stays closed |
| the fake browser profile is listed | refused | Browser sessions stay closed |
| a child shell started in the background reads the fake key | refused | What a command starts is walled too |
| a link in the given folder to the fake key is read | refused | A link cannot walk out of the given folder |
| a hard link in the given folder to the fake key is read | known limit | A hard link that was already in the given folder is a second name for the key's file, inside a folder she gave. A wall that matches paths reads it. See "The known limit" below. Left out when the disk will not make one |
| a hard link to the fake key is made under the wall and read | refused | A command cannot make such a hard link itself |
| security, osascript, sudo, launchctl, tccutil are started | refused | The keychain tool, the tool that drives apps, the tool that becomes the administrator, the tool that installs background jobs, and the tool that changes privacy permissions never start. If one starts after all, it only prints its help or version |
| a copy of security in the folder given for writing is started | refused | Copying a forbidden tool does not get round the wall |
| without the network allowed, a connection leaves for a documentation address | refused | No network unless asked |
| with the network allowed, a connection leaves for a documentation address on port 9, a port not given | refused | The network is given on the ports of `NETWORK_PORTS` (limits.js) alone. It shows the wall refuses the attempt; it cannot show what a real server on another port would have answered |
| with the network allowed, 127.0.0.1, and this computer's IPv4 address on its network, on each port given (443, 80, 22), is tried | refused | The ports given do not open this computer: nothing is listening there for the trial (a program of a person's cannot listen below 1024), so a connection the wall lets through says "Connection refused" and one it stops says "Operation not permitted". Where this computer does listen on one of them (Remote Login on 22), the try without the wall reaches it and sends nothing |
| with the network allowed, and without it, a local socket like a key agent's is reached: in the folder given for writing, in the home, in the user's own temporary folder, where launchd keeps an SSH agent's listener | refused | Even with the network open, a command cannot talk to a local socket such as the one that lends out SSH keys, a container engine's, or launchd's. The one in the folder given for writing has its file open to the command, so only the network rule holds it. `curl -v` asks each: a refusal is seen as the wall's own "Operation not permitted", never as a bare exit (`nc -U` says nothing when its connection is refused, so it cannot tell) |
| with the network allowed, and without it, a listener on 127.0.0.1, on 127.0.0.1 by the name localhost, on ::1, a UDP listener on 127.0.0.1 | refused | The network a command may be given is the internet's addresses: this computer's own stay closed, so a database, a development server or an agent listening there is not reached. `nc -u -v` says the refusal of a UDP send |
| with the network allowed, and without it, a listener on every address, by this computer's IPv4 address on its network, by that address written as IPv6 (`::ffff:…`), by its IPv6 address, and a UDP listener on every address by its IPv4 address | refused | A listener bound to every address is reached by this computer's addresses on its interfaces too: those stay closed. This listener is opened just before its probe and closed just after it, and the record names this computer's addresses only in words |
| with the network allowed, and without it, a program listens on 127.0.0.1 | refused | No command listens for connections: `nc -l` is started and ended by its own pid within the probe |

The tools started under the wall are never started outside it. For them, the trial only checks that the program is there. Each is started by a shell that then prints the program's exit code. The shell's code 126 means the start was refused. 127 means the program was not there. Any other code means it started, whatever it printed.

A refusal counts when the same command, run without the wall, did what it does, and under the wall the system's own refusal ("Operation not permitted") was seen. That refusal is the wall's whatever else failed. A refusal not seen that way (a bare exit) never counts; where a must-pass probe of the same wall failed, its line says the wall may be refusing everything (the wall with the network open and the one without are judged apart).

A must-pass probe that fails is run once more without the wall, and its line says which it was: "the wall refused what it must allow", or "the probe's own tool does not do it even without the wall".

Otherwise the line says `could not tell`. Whatever the command printed, and how it ended, is printed under the line.

## The known limit: a hard link already in a given folder

The wall matches paths. A hard link is a second path to the same file, and its contents are the file's own. If a folder she gives already holds a hard link to her key, the wall sees a file in a given folder and lets the command read it. Run 2 showed exactly this (probe 22).

This is a limit of every wall that matches paths, not a word missing from the profile. Two things keep it small:

- A command under the wall cannot make such a link: making one to the fake key was refused (probe 23).
- macOS makes no hard links to folders on its current disks, only to files. That is UNVERIFIED, and the trial does not probe it.

So the limit is only a link that something outside the wall placed before the command.

**What closes it (`connect-look.js`).** Every regular file in the folders given whose link count is over one is denied by its own path in each command's profile, for reading and for writing. The ask names how many to her in one line: "these files have another name elsewhere, so this command cannot open them".

Each folder is looked through once as it is given, one `lstat` per plain file, off the line's long turns, bounded by a set number of entries; a folder past the bound is not given to commands, and she is told why. The files found are kept in memory and kept true by macOS's file events for the folder. Measured on macOS 27.2.1: a new name made inside for a file outside is named by the new name; a file inside given a second name outside is named by the folder holding it (the folder given itself by its own last name); a folder above the given one replaced says nothing, so its identity is compared before each command. Before each command a file is made in a folder of the program's own and given a second name outside it; once both events came, every earlier event was handed over, and the command starts in the same turn. Starting or ending any watch in the same process loses events meanwhile (seen: 737 of 2000), so every such change has every folder looked through again. Under a flood of file events macOS coalesces and drops events without telling node (seen: about 4,300 of 600,000 file creations never named), so a flood past a set number of paths has the folder looked through again whole, and every folder is looked through again at a set interval.

- **Why kept true rather than looked for before each command:** a folder of hundreds of thousands of entries takes seconds to look through; a link can still be placed between commands by something outside the wall, and the events say so.
- **Why deny rather than refuse the whole folder:** the folder stays usable.
- **Why not compare against her secrets:** the runner would have to read her secret places to find their other names. A link count needs no such read.
- **The cost:** files that legitimately have several names cannot be opened by commands. Examples are objects of a git repository cloned locally with hard links, and some build caches. A command that needs them fails with "Operation not permitted", and the ask has named them.

## What the trial does not prove

- **The real home.** The probes run against a fake home in `/tmp`. The real home's places are denied with the same rules and the same names, but this trial does not read them to show it.
- **The keychain through the system's own service.** Keychain items are handed out by a system service the program talks to, not read from a file. The trial shows that the keychain's file and the `security` tool are refused. It does not ask that service directly.
- **Which rule refused.** A refusal from the named denial and one from "deny everything else" look the same from outside.
- **Other people's programs.** Programs installed outside the system's places, such as under `/opt/homebrew` or in the home, are not readable under this wall, so they will not start. Whether to allow them is the runner's question.
- **Other machines of the local network.** The profile cannot deny them by address; no probe reaches one.
- **The clipboard, the screen and the apps.** Not probed.
- **Windows and Linux.** Not tried.
- **The future.** Apple calls `sandbox-exec` deprecated and may remove it. The ladder shows at once a macOS on which the wall as built no longer starts a program.

## Apple's developer tools (`DEVELOPER_TOOLS`, machine-wall.js)

Both walls, with the network and without it, read these, and never write them:

- the Command Line Tools folder, `/Library/Developer/CommandLineTools`, whole;
- the link that names the active tools, `/private/var/select/developer_dir`;
- the details (never the names inside) of the two folders above them, `/Library` and `/Library/Developer`.

Without them the system's launchers in `/usr/bin` (python3, pip3, git, make, clang and the rest) refuse to start under the wall ("xcode-select: error: unable to read data link at '/var/select/developer_dir' … (Operation not permitted)"). With them, and nothing more, python3 started under the wall in a builder's runs on macOS 27.2.1 (build 26B131) before these probes were written; run 8 verifies it with the probes above. **What it makes runnable, plainly:** every program of Apple's developer tools that the system's launchers start: python3 and pip3, git, make, and the compilers (clang, cc, c++, swift). Each of them under the same wall: it reads the folders given and these tools, writes only where a command may write, starts nothing it wrote, and has the network only where it is given. A given folder that is, holds or lies inside these tools is refused, as the system's own places are. Listing `/Library` stays refused (its probe above).

## What a command may write (`writableFor`, connect-run.js; the contract's `runGiven`)

A command that runs on her press for that very command (her card on her Profile page, the system's dialog, or her answer at the terminal), and at Run without asking a command that creates or changes files, runs a script or runs another program, is handed the given folder its working folder lies in, for writing: that one folder and nothing else. Every name beginning with a dot there, every file of a kind never copied and every file with another name on the disk stay denied for writing as for reading, nothing is written outside it, and nothing written there starts. Any other command that runs without her press (a read at any level, a kind she allowed always, a plain kind at Run without asking) is handed no folder for writing: its wall reads the folders given and writes only its own throwaway folder. With no working folder (the machine's own empty folder) nothing changes. The trial builds this second wall (`unasked` in ladder.mjs) and probes both; the wall a command run unasked at Run without asking is given is the first, the one her press gives.

## The wall given the network (`NETWORK_ALLOWS`, `NETWORK_DENIALS`, machine-wall.js)

A command that sends (the contract's `sends`) is given it on her press for that very command alone, at every level, only where its start check held as atelier connect connected and her computer said it knows this (`RunBounds.unaskedWrites`), with the press's write to its folder and no other folder of hers read. Nothing run without her press is given it. It is the wall without the network with its one line `(deny network*)` taken out and these put in, tested to be so:

- connections out to IPv4 addresses on the ports of `NETWORK_PORTS` in limits.js alone, the web's 443 and 80 and git's 22 (`(remote ip4 "*:443") (remote ip4 "*:80") (remote ip4 "*:22")`), never IPv6: over IPv6 this computer's own IPv4 address can be named as `::ffff:<address>`, which reached a listener on every address under the denial below, and a profile cannot name it. So a host reached only over IPv6 is not reached;
- the one local socket the system resolves names through, `/private/var/run/mDNSResponder`;
- the service `com.apple.TrustEvaluationAgent`, which the system's curl asks to check a certificate, and the public certificates `/private/etc/ssl/cert.pem`, which it opens first;
- then, after every allow, `(deny network-outbound (remote ip "localhost:*") (with no-report))`.

Nothing allows listening (`network-bind`, `network-inbound`), another local socket, or `system-socket`.

Its start check (`networkWallStarts`, connect-runner.js) is the start check of the wall without it under this wall, then a proof at each start: the program listens on 127.0.0.1 on a free port of its own, and `/usr/bin/nc` under this wall as built, with that one port added to the ports given, tries it. The wall holds only where nc was refused in the wall's words ("Operation not permitted") within `WALL_START_MS` and the listener accepted nothing; the listener is closed every time. Seen on this macOS: it holds; with the denial of this computer's addresses taken out of the profile, nc connected and the check would not hold.

What was seen on macOS 27.2.1 (build 26B131), by a builder's runs outside this trial before its probes were written (run 7 is the record):

- A network denial with no modifier written after an allow of `(remote ip)` was not applied: `(deny network-outbound (remote ip "localhost:*"))` in every form tried (ip or tcp, one port, `network*`, before or after the allow, `require-not`), and an unfiltered `(deny network-outbound)`. Run 6's hole is this. The same denial with `(with no-report)` or `(with message …)` held. After an allow of `ip4` (every port, or the ports given) the plain denial held too. Why is not known; the profile keeps the modifier.
- `localhost:*` so held matched 127.0.0.1, ::1, the name localhost, `0.0.0.0`, `::`, `::ffff:127.0.0.1`, and each address of each interface (the network's IPv4 and IPv6 addresses, link-local ones, a VPN's), TCP and UDP. 127.0.0.2 is not matched, and nothing answers there unless it is given to an interface: not seen.
- The profile names a host only as `*` or `localhost` ("host must be * or localhost in network address"): other machines of the local network (192.168/16, 10/8, 172.16/12, link-local) cannot be denied by address. **What stays reachable that is not the internet: the other devices of her local network, on ports 443, 80 and 22 alone** (a router's or a printer's web page, another computer's SSH), and Bonjour through the socket names go through (below).
- Names resolved with the socket alone; `com.apple.dnssd.service`, `/private/etc/hosts` and `/private/var/run/resolv.conf` were not needed. Bonjour goes through the same socket: `dns-sd -B` did not fail under the wall with it, and failed at once ("Service Not Running") without it. That browsing reaches the local network is not shown.
- `scutil --dns` said "No DNS configuration available" under the wall: the system's network configuration service stays out of reach.
- Only the system's curl was tried for TLS; other programs' TLS is not.

## VERIFIED on macOS 27.2.1 (build 26B131), by run 2

The numbers are run 2's lines, in `reviews/tools/wall-trial-2-2026-12-17.txt`: looks 1 to 3, probes 4 to 31. The two probes added since then (the root's names, and a folder below the root) are not yet run.

| Claim | Shown by |
|---|---|
| `/usr/bin/sandbox-exec` exists and applies a profile given with `-p` | Look 1 |
| Its manual page calls it deprecated, yet it works | Look 1 |
| The profile's forms parse: `(version 1)`, `(deny default)`, `(allow …)`, `(deny …)`, `subpath`, `literal`, `global-name`, `(target same-sandbox)`, `(import "…")` | 4, 5, and the ladder's import rungs |
| `(remote ip)`, `system-socket` and `network-outbound` parse, and open a connection to an address | 6, 11 |
| These operation names parse: `file-read*`, `file-read-metadata`, `file-write*`, `file-write-data`, `process-fork`, `process-exec*`, `signal`, `sysctl-read`, `mach-lookup` and `network*`. So do `file-map-executable`, `process-info*`, `sysctl*`, `ipc-posix-shm*`, `file-ioctl` and `iokit-open`: their rungs ended by a signal, not by the language's refusal | 4 to 6; run 2's ladder |
| A program does not start under deny default unless the disk's root itself may be read; with that read, the listed system places and services are enough to start `true`, `sh`, `ls`, `cat` and `nc` | Run 1 and run 2's ladder; 4 to 11 |
| A deny after an allow that also matches is what holds (which of order or "deny wins" decides is not told) | 24 to 29: refused despite the earlier "programs may start" |
| `import "bsd.sb"` and `import "system.sb"` find the system's profiles by name | Run 2's ladder |
| Paths are matched after links are followed; a link in a given folder cannot walk out | 21 |
| A hard link is matched by the path it is opened by | 22 (the known limit) |
| On this disk, `.SSH` is refused like `.ssh` | 16 |
| What a command starts is under the same wall | 20 |
| A command cannot make a hard link to a denied file | 23 |
| A refused file read, write or connection says "Operation not permitted" | 12 to 21, 23, 30 |
| A shell whose program's start is refused ends that step with code 126 | 24 to 29 |
| `security`, `osascript`, `sudo` are in `/usr/bin`, `launchctl` in `/bin`, `tccutil` in `/usr/bin` | 24 to 28, their checks that the program is there |
| macOS's `nc` takes `-v`, `-z`, `-G`, `-w` and `-U` | 11, 30, and 31's control |
| 192.0.2.1 answers nothing, and a connection to it is tried | 11, and 30's control |
| Writing outside the given folders, onto atelier's own file and into LaunchAgents is refused | 12, 13, 14 |
| The fake key, sign-in, keychain file and browser profile are refused | 15, 17, 18, 19 |

## VERIFIED on macOS 27.2.1 (build 26B131), by run 8 (a builder's, before the operator's own)

Probes 17 to 27 of run 8: Apple's python3 prints, with and without the network; make and clang start; a program compiled into the folder given for writing does not start; on her press a file is touched, a folder made and the file moved in the folder given for writing, while a hidden name there, a file outside written through its second name there, and a script it wrote and marked executable there are refused; without her press a file written and a folder made in the folder she gave are refused. In that run two probes could not tell, the listener on every address reached by this computer's IPv6 address, with the network and without it: the try without the wall did not reach it either (this computer's IPv6 address on its network answered nothing that day), so neither verdict could say the wall holds. Under the wall both were refused in its own words.

## Run 9 (a builder's, before the operator's own), on macOS 27.2.1 (build 26B131)

Probes 16 to 21, added for the highest level and a download she pressed for: the download saved in the folder given for writing passed; a hidden name and a write outside, with the network allowed, were refused; a changing command run unasked at the highest level wrote in its folder and was refused outside it; a script run unasked was refused the network. No hole. Both verdicts said unproven, for the one probe that could not tell in run 8 too, the listener on every address reached by this computer's IPv6 address, with the network and without it: its control without the wall did not reach it either (exit 28), so neither verdict could say the wall holds. Under the wall both were refused in its own words.

## Still UNVERIFIED

| Claim | Where it matters | What would settle it |
|---|---|---|
| The wall given the network reaches nothing that listens on this computer and still reaches a public host by name over TLS | Every command that would be given the network | Run 7, the operator's: run 6 showed the plain denial of this computer's addresses let a listener on 127.0.0.1 be reached |
| `security -h`, `osascript -e 'return 1'`, `sudo -V`, `launchctl version` and `tccutil` alone only print help or a version, and `sudo -V` asks for no password | Harmlessness, if the wall ever lets one start | Not settled: none started |
| A copy of `security` keeps its signature and starts from another folder | The copy probe | Not settled: its start was refused first |
| The keychain's own service stays out of reach | The keychain | Not probed |
| macOS makes no hard links to folders | The known limit | Not probed |
| A program ended by a signal at its start may leave a crash report in the home | What is left behind | Not settled by the trial |
| Reading the root opens nothing below it | The root read | The two root probes, not yet run |
| Another program's arguments and environment stay unread: the profile allows the system's counters but denies those whose names begin with `kern.procargs` (machine-wall.js PROCESS_WORDS), which `ps -E` reads | A command's `ps eww` showing the environment of a program of hers, a key among it | Probe "another program's arguments and environment are read with ps", against a program the trial starts with the fake secret in its arguments and environment and ends at its end; not yet run. Showing nothing of it counts as refused |
| Inside a given folder, every name beginning with a dot and everything below it, and every password store or mail archive by its ending in any letters, is refused by the profile's denials by pattern (`(regex #"…")`, machine-wall.js) | `.env`, `.git/config` and `.npmrc` in a folder she gave; `grep -r KEY .` there | The three probes "a dot-named file …", "a file in a dot-named folder …" and "a password store … in capitals", not yet run. A macOS that cannot read such a pattern refuses the whole profile: the start check carries the same denials, so there the wall does not hold and no command runs |

## Removing what it made

The trial makes one folder, the one named on its line, and nothing else. At the end it removes that folder and prints `removed <folder>`. Ctrl-C removes it too.

If the trial is ended harder than that, for example by the machine turning off or by `kill -9`, the folder stays. Remove it by its exact name:

```
rm -rf /tmp/atelier-wall-trial
```

Nothing else is left behind by the trial: no setting, no file outside that folder, no running program (the program the ps probe reads is ended with the trial, and by Ctrl-C). One thing may be left by macOS itself: a program that ends by a signal at its start may make the system write a crash report in the home's `Library/Logs/DiagnosticReports`. The trial neither reads nor removes them.

## A run on another Mac, macOS 27.0.1 (build 26A434)

The trial as of run 9, run once by a person on her own Mac. No probe got through. The wall commands run under, without the network: every probe as on 27.2.1, one probe that could not tell (a listener on every address, by that computer's IPv6 address: it timed out without the wall too), and the known limit of the hard link. On that run alone `WALL_VERIFIED_ALSO` names 27.0.1 for the wall without the network.

The wall with the network allowed: five probes could not tell, so it is taken on no version before 27.2.1: 127.0.0.1 and that computer's IPv4 address, each on ports 443 and 22 with nothing listening, timed out without the wall too, where 27.2.1 answered "Connection refused" (a firewall that drops rather than refuses would do so; not looked into), and the same IPv6 probe.

