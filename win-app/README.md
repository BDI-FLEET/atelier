# The Atelier app for Windows, without its window

`atelier-shell.exe` does for the program (`atelier connect app`) what the Mac's app does beside drawing: it starts it, speaks
with it, keeps its secrets, and lets nothing of it outlive the app. It has no window yet.

```
atelier-shell run --host https://atelier.example.com
```

prints each line the program says, one JSON object a line ([connect-app.js](../connect-app.js) lists them), and says to it each
line typed: `{"signin":true}` once it welcomes you, `{"connect":true}` once it asks. What it asks of the store is answered by
the shell and never printed. The end of its input, or Ctrl-C, ends the program: exit 0, or 1 on a fault, 2 for words that are
no use of it.

| file | what it is |
|---|---|
| `main.go` | the command above |
| `run.go` | a run of the program: started, its lines read, the shell's words written, ended |
| `program.go` | the node and the program held to their pins, and what node is started with |
| `environment.go` | the variables the program is given |
| `host.go` | a host's folder name, as `connect-program.js` and the Mac's app give it |
| `store.go` | the three secrets of a host and the answers to what the program asks of them |
| `system.go` | what only the system can do, `system_windows.go` how Windows does it; `system_other.go` stands in for it in the tests on another system, where the shell itself refuses to run |
| `node.pin` | the node a bundle carries, by version and sha256 |
| `bundle.mjs` | lays out the folder the shell runs from |
| `findings.mjs` | the page the Windows runner writes (`.github/workflows/windows-shell.yml`) |

## The bundle

`node win-app/bundle.mjs <atelier-shell.exe> <node.exe> win-app/node.pin <folder>`, in a checkout with its packages installed,
makes a folder of the shell, `node.exe`, `node.pin`, `node-start.cjs` (the Mac's own, as it is), `program/` and `program.pin`.

At each start the shell opens `node.exe` so that nobody can write, rename or remove it, reads it whole, and starts it only
where its sha256 is the one in `node.pin`; it lets it go once the run is over. It reads the program's files once, holds their
digest to `program.pin`, and gives node those bytes on its standard input, so a file changed after the check never runs.
Where anything does not hold, one sentence says so and nothing is started.

The pins lie beside what they pin. They notice a file that was damaged or half replaced, never a program that runs as you,
which can write both. Once the shell is signed, the pins belong inside it, as the Mac's app has them.

## What the program is started with

- The variables `environment.go` names, out of your account's own as Windows builds them anew, `HOME` and `USERPROFILE` as your
  account's record names them, and the app's two words `ATELIER_APP_SHELL` and `ATELIER_APP_WELCOME`. The Mac's app hands on
  all but a list; this one hands on a list alone.
- Three standard files and nothing else open, no window, and the system's own folder as the one it starts in.
- One group (a job object) that Windows makes it in, so there is no moment outside of it. Everything node starts is in it
  too. The shell holds the group's only handle: it closes when the run is over, when the shell ends, and when the shell is
  killed, and Windows then ends whatever is left in it.

To end, the shell says `{"end":true}`, closes the program's input and waits 12 seconds, since the program gives itself 10.

**A browser the program opens for the sign-in is in that group too** where none was open before, and may close with the run.
The window has to open that link itself, outside the group, before anyone uses this.

## The secrets

One file for each host, `%LOCALAPPDATA%\Atelier\secrets\<host's folder name>`, holds the three values by their names, sealed
whole by Windows for your account (`CryptProtectData`) and for that host, and is written whole or not at all. One that does
not open is a fault said in one sentence. It is never used and never written over.

**What it protects against:** another ordinary account of the computer, and someone who reads the disk, a backup or a copy of
the file without your account.

**What it does not protect against:** any other program that runs as you. It can ask Windows to open the file just as the shell
does, and a command your agent runs here is such a program. On a Mac that signs its app the three are given to that app
alone; Windows has nothing like it for an app installed this way. Nor against an administrator of the computer, who can
become you.

Where an administrator resets your Windows password, Windows may no longer open the file: remove it, and approve the
computer again.

## The tests

`go test ./...` in this folder, with a `node` on PATH and the checkout's packages installed. The real program is started in a
home of the test's own, up to its welcome, which it says before it asks any host anything. On Windows more is asked: whether
node can be changed while it is held, which variables arrive, whether a shell killed hard takes everything with it, and
whether the secrets open for this account alone. The last makes a second account and removes it, only where
`ATELIER_THROWAWAY_COMPUTER` is set, so set it on no computer you keep.

## What comes next

- **The tray and the small window**, which take the terminal's place: the pages of the sign-in and Connect, Pause, Disconnect,
  what your agent did. With them one shell at a time, and the words on sleep (`willSleep`, `didWake`) and on `verbs`.
- **A newer program** her host names: on `swap` the run ends, and the next one starts the carried program again. The
  shell has yet to pick, check and try a placed one, as `mac-app/Sources/Programs.swift` does, and `connect-program.js` to
  place it where Windows keeps such files.
- **The installer, the updater, the signature.** None is here. The program's own sentences still name the Mac and its
  Keychain (`connect-store.js`, `connect-kept.js`).

### What the window would be drawn with

| | for | against |
|---|---|---|
| [`github.com/tailscale/walk`](https://github.com/tailscale/walk) | Windows' own controls, so the keyboard and a screen reader find what they know; tray icon, layouts and screen scaling are there; a VPN client with the same shape, a tray and small windows, keeps it up; BSD licence, no C compiler | no numbered versions, and it changes as that client needs; five modules come with it; no dark mode seen in it |
| [`github.com/rodrigocfd/windigo`](https://github.com/rodrigocfd/windigo) | Windows' own controls as well; numbered versions; MIT licence, no C compiler, no other module | one author, and close to the raw system: scaling and layout are more our own work, and its tray calls lie in its unsettled part (`x/`) |
| Our own calls through `golang.org/x/sys` | nothing new to trust; a tray icon with a menu is small | every page, its layout, its scaling and its keys would be ours to write and mend |

**`tailscale/walk`**, pinned to one commit. The risk is in the window's scaling, keys and reading aloud, and it is the one that
has been through those in an app of this kind. A tray and a window drawn with it build here for both processors, at 4 MB. It
has not been run on a Windows computer by us.
