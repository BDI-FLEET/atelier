<!-- Hero banner. Animated SVG (SMIL) — renders and animates on GitHub via <img>.
     Hosted in github.com/pA1nD/pa1nd-media (not in this repo) to keep it lean. -->
<p align="center">
  <img src="https://raw.githubusercontent.com/pA1nD/pa1nd-media/main/atelier/banner-painter-animated.svg" alt="Atelier: a luminous painter creating agent helpers in a starlit seaside studio" width="100%" />
</p>
<!-- Static fallback if GitHub ever fails to animate the SVG:
<p align="center">
  <img src="https://raw.githubusercontent.com/pA1nD/pa1nd-media/main/atelier/banner-painter.jpg" alt="Atelier: a luminous painter creating agent helpers in a starlit seaside studio" width="100%" />
</p>
-->


<h3 align="center">Become the creator.</h3>

<p align="center">
  A framework for agent-driven development. You command the agents that build;<br>
  the shell turns each folder into a live, multi-tenant app — and stays the only boundary you trust.
</p>

---

Atelier is an **app shell + module runner**. Point your agent at a folder — a `frontend.jsx` and/or a `backend.js` — and it becomes a routed, hot-reloading, real-time module. The shell handles routing, bundling, a shared real-time WebSocket, workspaces, and (optional) auth, so a module stays a file or two of React and a handful of route handlers.

```
my-studio/
  node_modules/@pa1nd/atelier     the shell (or a checkout at ./atelier/)
  notes/              →  /global/notes       a module (a folder with a frontend.jsx)
  $acme/board/        →  /acme/board         a workspace module
```

The whole shell is **one package**, and your modules ship **zero dependencies of their own** — no React, no bundler, no WebSocket client to vendor. It ships **zero pixels and zero assumptions**: no default theme, no dev/prod notion. An instance is a folder you run.

> **Platform.** Atelier runs anywhere Node 24+ does — there is no OS-specific install layer (you run it; your process manager / PaaS / reverse proxy is your concern).

## Start here

Three kinds of reader, each with the sections it needs:

- **You run your own Atelier** (an instance: a folder of modules served on this machine): [Running your own Atelier](#running-your-own-atelier) and [Write a module](#write-a-module), then [docs/README.md](docs/README.md).
- **You, a person or an agent, put an app on a host someone else runs** (a host: a server that runs Atelier apps for other people, each on a computer of its own): [A first session on a host](#a-first-session-on-a-host), then [Write a module](#write-a-module), [Signing in to a host](#signing-in-to-a-host), [Deploying](#deploying), [Looking after a live app](#looking-after-a-live-app) and [The catalog](#the-catalog). [Every command](#every-command) lists every verb; [Exit codes and where each line prints](#exit-codes-and-where-each-line-prints) says how to read what a verb answers.
- **You are an agent inside a computer on a host** (your programs run with `ATELIER_SOCKET` and `ATELIER_SANDBOX` set): [Inside a sandbox](#inside-a-sandbox) first, then the last column of [Every command](#every-command).

The words this README uses, each for one thing:

- A **module** is a folder Atelier runs: a `frontend.jsx` and/or a `backend.js`, and optionally a `module.json`.
- An **app** is a module that lives on a host: the same folder, kept in a git repository with a `module.json` at its top (its *module folder*), pushed to a computer. The verbs that act on one app (`push`, `releases`, `ps`, `logs`, …) run in its module folder.
- An app's **name** is the one people see: module.json's `name` (`Reading List`), else its folder's. Its **label** is the host's word for it, made from the name: lower case, every run of other characters a dash, at most 40 (`reading-list`). The label is what a remote, `clone`, `install` and the agent's tools take.
- A **computer** is where a host runs apps: one serves each chat (yours with someone, a team's, your own). A computer's **name** is the short word the host gives it (`alex`, `alex-sam`): what `atelier computers` prints first, and what `remote`, `attach`, `agent`, `files` and `clone --computer` take; the word `own` names your own there. The host also knows each computer by a token (`k1`), which a sandbox's remote and the host's record (`from k1/main`) show.
- **Your 1:1** is the chat between you and your own agent on the host. **Your own computer** is the computer that serves it (`your own` in `atelier computers`): a verb given no computer acts there ([Computers](#computers)), `create` points a new app there, `install` puts a catalog app there, and an agent made there is shared with your 1:1.
- To **look after** an app is to hold its maintain grant: `push`, every verb on a live app, and `atelier clone` on a machine need it, and `atelier computers` marks each app you look after. Inside a sandbox the clone tool also takes an app the chat has without looking after it ([Inside a sandbox](#inside-a-sandbox)).
- A **machine** is a laptop or a server where someone signed in with `atelier login`, which holds a session for that host, or a Mac connected with the Atelier app, which needs none ([docs/CLI.md](docs/CLI.md#your-account-through-this-macs-own-sign-in)). A **sandbox** is where a computer runs an agent's programs: it holds no session, and the verbs that work there ask the computer instead.
- What a verb does inside a sandbox is one of four words, the last column of [Every command](#every-command):
  - **yes**: it works there; where it asks a host, it asks the computer, on the sandbox's own grant.
  - **machine only**: it is of use on a machine alone. In a sandbox one that needs a session asks nothing and says `inside a sandbox there is no login: a person runs this on a machine signed in at the host` (exit 3).
  - **not in a sandbox**: the CLI refuses it there at once, before anything is asked, in one sentence (exit 1; `clone` exits 2). What to do instead: [Inside a sandbox](#inside-a-sandbox).
  - **local**: it asks no host (an instance you run, your collections), and runs the same in a sandbox as on a machine.
- Two addresses, two programs: `http://localhost:1844` is where an instance you run serves (`--port` or `PORT` changes it); `http://127.0.0.1:4350` is where the CLI looks for a host when none was chosen, a host run in development on this machine.

## A first session on a host

**What you need:** Node 24 or newer, git, and `tar` (the `data` verbs use it); the host's address (below, `https://atelier.example`); and an account on its portal, the host's web page where a person signs in. An agent with no browser needs a person who has that account to approve its sign-in (step 2).

**1 · Get the command.** `atelier` is the command this package installs. The host hands out its own copy, the one that matches it: on its portal, Profile › Command line, step 1 is one line to copy into your terminal, the host's address in it with a ticket the portal made for that one install:

```sh
npm install -g "https://atelier.example/_atelier/cli/atelier.tgz?ticket=…"   # the line as Copy gives it; puts atelier on your PATH, its dependencies from the npm registry
atelier help                                                                # every verb this copy knows
```

The ticket works for one install, for a few minutes; each Copy gives a new one. To update it, do step 1 again. A host that holds no copy says `this host holds no copy of the atelier command` ([Getting the command from the host](docs/CLI.md#getting-the-command-from-the-host)); then from a checkout of this repository, whose address comes from whoever gave you this README:

```sh
npm install              # in the checkout
npm install -g .         # puts atelier on your PATH; or run node <checkout>/cli.js <verb> without it
```

The package on npm, `@pa1nd/atelier`, installs the same command, but whether its published copy carries the host verbs is not established here. Any copy's `atelier help` lists the verbs it has; the host verbs (`push`, `clone`, `catalog`, …) must be among them.

**2 · Sign in at the host.** Name the host the first time; which host each verb acts on after that is one rule, [Signing in to a host](#signing-in-to-a-host):

```
$ atelier login --host https://atelier.example --no-browser
Welcome to the atelier · 0.22.0

This signs this terminal in to your atelier at https://atelier.example: open the link below in a browser where you are signed in, and approve it.

The link
https://atelier.example/activate?code=DOJ83-KKIUQ
Code DOJ83-KKIUQ

waiting … signed in as Alex
```

An agent with no browser gives the link to a person signed in at the portal; once they approve it there, the waiting command ends `signed in as <them>` and this terminal acts as them, with their grants. The code is single-use and lives ten minutes. Without `--no-browser` it opens the link in this machine's browser ([Signing in to a host](#signing-in-to-a-host)). A bare `atelier login` on a machine neither paired with a host nor signed in anywhere does not reach your host: it goes to `http://127.0.0.1:4350` and, with nothing there, says `the host at http://127.0.0.1:4350 cannot be reached: no host was chosen, and nothing answers at the default · choose one: --host <url>, or ATELIER_HOST=<url> for every call` (exit 1).

**3 · Who you are, and where an app can go.**

```
$ atelier whoami

  acting as Alex · at https://atelier.example

$ atelier computers

  alex-sam     your chat with Sam · 2 modules
               tally          Tally · you look after it
               cake-list      Cake List
  alex         your own · 1 module
               notes          Notes · you look after it
  example-co   shared with your team

```

Each line starts with a computer's name; the words after it are the host's. Under it, each app on it you may see: its label, its name, and `you look after it` where you do.

**4 · Make the app.**

```
$ atelier create reading-list
app folder reading-list/ made · remote atelier → alex at https://atelier.example · nothing is on alex yet: cd reading-list && atelier push makes it live
```

`reading-list/` holds a `module.json` (`{ "name": "reading-list" }`), a `frontend.jsx`, a `backend.js` with one route (`/ping`), a `.gitignore` for `data/` and `node_modules/`, and a git repository with one commit. Nothing is made on the host yet. Without a name, `create` takes the folder it runs in, the app named as its module.json names it, else after the folder. Not signed in, the folder is made all the same and the line says so (`app folder reading-list/ made · not signed in at <host> · atelier login, then atelier remote <computer>`, exit 0). In a sandbox: [Inside a sandbox](#inside-a-sandbox).

**5 · Try it on this machine.** Two ways, the same server:

```
$ atelier reading-list --port 4400              # from the folder that holds reading-list/: that app alone

  Atelier · standalone  ·  /Users/alex/apps  ·  env=development
    • global/reading-list
  + mounted global/reading-list backend · pid 7700
  http://localhost:4400

$ cd reading-list && atelier start --port 4400  # inside the app's folder: every module of the folder that holds it
```

Either way the app is at `http://reading-list.localhost:4400/global/reading-list`, alone in its frame, and its routes under `http://localhost:4400/api/global/reading-list/`: `/ping` answers `{"ok":true,"from":"global/reading-list"}`. `http://localhost:4400` itself shows the "add a chrome" screen: no chrome module is in that folder. Saving a file rebuilds and reloads it. It runs until it is stopped (Ctrl-C, or its process ended), so a program that needs the terminal back starts it in the background. Without `--port` it serves on 1844.

**6 · Commit, then push.** `push` sends the commit `HEAD` names, never the files as they are on disk: a change not committed is not in it.

```
$ cd reading-list
$ $EDITOR frontend.jsx                         # a change, not committed yet
$ atelier push --dry-run
reading-list @ 5a1f3c8 → alex at https://atelier.example
$ git add . && git commit -q -m "a list of what to read"
$ atelier push --dry-run
reading-list @ 9c04e1f → alex at https://atelier.example
$ atelier push
reading-list @ 9c04e1f → alex at https://atelier.example
remote: -----> reading-list: building 9c04e1f
remote: -----> runtime started
remote: -----> live: reading-list @ 9c04e1f
To https://atelier.example/git/alex/reading-list.git
 * [new branch]      main -> main
in your sidebar on the portal
```

The first `--dry-run` names `5a1f3c8`, the commit `create` made: the edit is not in it until it is committed. The first line says where it goes; once something is live there it says that too: `reading-list @ 3e7b2a0 → alex at https://atelier.example · live now 9c04e1f`. The `remote:` lines are the host's own words as it builds and starts the app; the `To …` line and the one under it are git's. When `push` exits 0: [Exit codes](#exit-codes-and-where-each-line-prints).

**Where it is now.** In the portal's sidebar, under the chat its computer serves (for `alex`, your 1:1): neither the CLI nor the host's answer gives an address for the app's page, so the sidebar is the only place to open it. A page that compiles but breaks in the browser is still live: open it from the sidebar, and `atelier logs` shows what the backend said.

**7 · See it live.** In the app's folder, after a change committed and pushed the same way (`3e7b2a0`):

```
$ atelier ps
reading-list · live 3e7b2a0 · awake since 2 Dec 10:20 (12 min) · pid 4242
last request: 10:31 GET /api/global/reading-list/ping 200 3ms · config: 0 keys
$ atelier releases

  3e7b2a0 · 2026-12-02 10:20 · by Alex · from a laptop · live
  9c04e1f · 2026-12-02 10:05 · by Alex · from a laptop

```

(`ps` prints the computer's words; `releases` lists the pushes newest first, with the restarts, config changes, data pushes and data restores between them.)

**8 · Go back.** A push of an older commit:

```
$ atelier push atelier 9c04e1f
reading-list @ 9c04e1f → alex at https://atelier.example · live now 3e7b2a0
remote: -----> reading-list: building 9c04e1f
remote: -----> runtime started
remote: -----> live: reading-list @ 9c04e1f
To https://atelier.example/git/alex/reading-list.git
 + 3e7b2a0...9c04e1f 9c04e1f5b2d0c8a7e6f4a3b2c1d0e9f8a7b6c5d4 -> main (forced update)
in your sidebar on the portal
```

Going back moves the code only; the app's `data/` on the computer stays as it is. Your folder has not moved: its `HEAD` is still `3e7b2a0`, so a plain `atelier push` puts `3e7b2a0` back. Next, one of: fix it in a new commit and push that; `git revert --no-edit 3e7b2a0` and push, which undoes it in a commit of its own; or `git reset --hard 9c04e1f`, which makes your branch what is live and drops `3e7b2a0` from it. Then settings and secrets with `config`, the app's data with `data pull` and `data push` ([Looking after a live app](#looking-after-a-live-app)).

## Write a module

Scaffold one — paste this next to `atelier/` (or anywhere your config path-mounts):

```bash
mkdir -p hello && cat > hello/frontend.jsx <<'EOF'
export const meta = { name: 'Hello', icon: 'sparkles' }   // icon: any lucide name
export default function Module() {
  return <div className="p-8 text-xl">hello from a module</div>
}
EOF
```

Reload: it is served at `http://hello.localhost:1844/global/hello`, alone in its frame, and in the rail of a chrome once the instance has one (until then the page shows the "add a chrome" screen). A folder with a `frontend.jsx` is the whole requirement. Add a `backend.js` for an API:

```js
// hello/backend.js — routes mount at /api/<workspace>/hello
export default {
  mountRoutes(router, ctx) {
    router.get('/ping', (req, res) => res.json({ ok: true, from: ctx.qualifiedId }))
  },
}
```

**React in a page.** React and ReactDOM are the page's globals, never imports: take what you need from them, and import nothing by a bare name but `@atelier/kit`.

```jsx
const { useState } = React
export default function Module() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>clicked {n}</button>
}
```

A page file that starts `import { useState } from 'react'` does not build. The build says, for that file:

```
line 1 imports "react", which a module's page cannot resolve: React is there as window.React · write const { useState } = React
```

A local instance prints it (`! build failed for /modules/global/<module>/frontend.js: …`) and answers the file `500` with it, so the frame shows `global/<module> · failed to load` with the browser's error; `atelier package` and `atelier update` refuse the cut; a push of it to a host is refused at the build (a `remote:` line says `build failed:` with the sentence, exit 1) and what was live stays. If a live app's page ever does not compile when its process starts, the process says the sentence (`atelier logs` shows it) and serves no page, while its API keeps answering. Any other package (`import { format } from 'date-fns'`): copy what you need into the module's folder and import it by a relative path.

Each backend runs in a process of its own and each module in a frame on its own origin; module.json declares it; `ctx.caller` says who calls. All of it, with `ctx`, the real-time WebSocket, hot reload, the chrome and `@atelier/kit`: [docs/MODULES.md](docs/MODULES.md).

## Signing in to a host

Without `--no-browser`, `atelier login --host <url>` opens the portal's /activate page in this machine's browser with the code in the link, and its sentence says `approve it in the browser that just opened`, with the link under `Browser didn't open? Use the link below (c to copy)`; you approve it there, where you are signed in (or sign in first), and the waiting command ends `signed in as <you>`. A terminal also draws a horse in block characters and a spinner; `--plain`, and any output that is no terminal, prints the words alone (what that prints: [A first session on a host](#a-first-session-on-a-host), step 2). Ctrl-C stops waiting (exit 130). `atelier whoami --grants` says what you may do, in words; `atelier logout` ends the session on the host and forgets it here. The page's words and the sign-in with a number in development: [docs/CLI.md](docs/CLI.md#signing-in-the-page-and-with-a-number-in-dev).

**Which host a verb acts on.**

1. A verb run on an app, `push`, `releases`, `catalog add` and the verbs on a live app (`logs`, `ps`, `restart`, `run`, `config`, `data`), acts on the host its remote's address names (the remote `atelier`, or the one named). These take no `--host`, and `ATELIER_HOST` does not change it: to act on another host, point the remote there. Inside a sandbox the computer pushes to its own host, whatever the address says ([Inside a sandbox](#inside-a-sandbox)).
2. Every other verb that asks a host takes `--host <url>` for that call;
3. else `ATELIER_HOST`;
4. else the host the remote `atelier` of the module folder you run it in names;
5. else the host this computer is paired with, the one you approved it at with the Atelier app or `atelier connect`, whatever logins it holds, also while the app is paused or not open, until you press Disconnect or run `atelier connect logout`; `whoami` then says `paired with this computer`;
6. else the host of the one login this machine holds: after `atelier login --host <url>`, every verb that is not run on an app acts there without being told;
7. paired with several hosts, or paired with none and signed in at several, it names them and asks you to choose (exit 2), before anything is asked;
8. neither paired nor signed in, it is `http://127.0.0.1:4350`, a host run in development on this machine, not one you named.

The verbs that work only through this computer's line, `ssh`, `ssh-proxy`, `ssh-config`, `ask`, `tell` and `prompt`, take `--host` and `ATELIER_HOST` the same way; else the one host whose `atelier connect` holds this computer's line now, the logins of `atelier login` playing no part; with several it names them and asks you to choose (exit 2), with none it says no `atelier connect` holds the line (exit 1). `ssh-config` writes the host it took into the block it prints.

`create` and `clone` write the host they used into the remote they set, so `push` in that folder goes there by rule 1. The session is kept in `~/.config/atelier/credentials`, one entry per host, readable by you alone, and is never printed. Signing in says who you are and grants nothing: what you may do is the grants `whoami --grants` lists.

## Computers

`atelier computers` lists the computers you hold a grant on and, under each, its apps you may see (what it prints: [A first session on a host](#a-first-session-on-a-host), step 3); it is the list to pick from for a remote and for `clone`.

**Which computer a verb acts on.** The one named, else your own, always: with one computer or with twenty a verb does the same, and it never asks. So `atelier attach`, `atelier agent attach`, `atelier agent`, `agent new` and `agent primary`, `atelier clone <app>`, and `files` and the adopt verbs with nothing before the colon (`:/research`) act on your own computer; the word `own` names it wherever a computer's name is taken (`atelier attach own`, `own:/research`, `atelier remote own`), also for a room that happens to be called that. In a module folder the remote names the computer: `push` and every verb on a live app act there, and so do `attach` and `agent attach` given no name. `remote` alone always needs its computer named, since it changes where the next push goes. With no computer of your own, a verb given no name says so and how to name one (exit 2).

A program asks for its person's own computer by name, or reads the whole list:

```
$ atelier computers --own
alex
$ atelier computers --json
{
  "host": "https://atelier.example",
  "computers": [
    {
      "name": "alex",
      "id": "k1",
      "own": true,
      "kind": "own",
      "line": "your own",
      "ssh": true,
      "modules": 1,
      "apps": [
        {
          "label": "notes",
          "name": "Notes",
          "maintain": true
        }
      ]
    }
  ]
}
```

`own` is true on that one computer alone, `ssh` says whether `atelier ssh` opens a shell there, `modules` counts the apps, `apps` names them where the host does, and `maintain` says whether you look after one. With no computer of your own `--own` prints nothing on stdout and exits 1. `--own --json` is the same document with that computer alone.

```
$ atelier remote alex-sam
remote → alex-sam · workspaces: main
```

`atelier remote <computer>` points this module folder at an app on that computer, by the app's label. The remote is called `atelier` unless `--name` says otherwise, which is how a second environment is added. It is a plain git remote, `<host>/git/<computer>/<label>.git`: `git remote -v` shows where an app lives, `git remote remove` undoes it. Nothing is pushed.

## Deploying

An app gets to its computer by `atelier push`, a git push whose answer is printed in your terminal; `atelier create` makes the app's folder and points it at your own computer, and the app is made on the host by its first push ([A first session on a host](#a-first-session-on-a-host), steps 4 and 6).

`push [remote] [commit]` takes the remote as a plain argument, as git push does, and uses the remote named `atelier` when none is given; the commit is HEAD unless named. It pushes a commit, never your working files: commit a change before you push it. Before anything goes it prints one line: the app and the commit, the computer and the host, and `· live now <commit>` when the host's record says what is live there. `--dry-run` prints that line and stops (exit 0): nothing is asked of the host but its record, nothing is pushed. The host gives the CLI a token for this one push, this one app, five minutes; git pushes with it, and the host builds the commit, backs up the data, runs the release script and switches before it accepts. The build checks that `module.json` parses, that `backend.js` parses and finds its relative imports, and that the page and every file it imports compile ([React in a page](#write-a-module) included); a build that fails refuses the push. The release script is the one shell command module.json's `release` names, run on the computer in the new code against the live `data/` (a migration, say); when it fails, the data is put back from the backup and what was live stays. Everything the host prints reaches your terminal as it happens, each line marked `remote:`. A refused push never touched the running app. Going back is a push of an older commit ([A first session on a host](#a-first-session-on-a-host), step 8); what each exit means: [Exit codes](#exit-codes-and-where-each-line-prints).

**A push carries the app's code, never its data.** What the app stored while people used it lives in its `data/` folder, which `create` and `clone` keep out of the repository, so a new version runs over the data the app already has on its computer and going back to an older commit leaves that data as it is. Data moves only when you say so, with `data pull` and `data push` ([The live data, down and up](#looking-after-a-live-app)). What an app needs in order to start (a template, a list of categories) is part of its code, in a folder of another name: a file kept in `data/` is not there on anyone else's computer.

No folder name is reserved for that. A folder committed with the code goes with every push, but for two that never do: `data/`, the app's data, and `node_modules/`; the `.gitignore` that `create` and `clone` write keeps both out of the repository. A backend reads the folder by a path relative to its own `backend.js`, which holds on a laptop and on a host's computer alike (`seed/` here is only an example):

```js
// backend.js
import fs from 'node:fs'
const categories = JSON.parse(fs.readFileSync(new URL('./seed/categories.json', import.meta.url), 'utf8'))
```

The app's data is one folder by three names: `data/` in the module folder (where `data pull` puts it), `ctx.dataDir` in the backend, and `ATELIER_DATA` for a command `atelier run` starts beside the app. A backend that wants the starter content in its data copies it into `ctx.dataDir` when that holds nothing yet. Name the folder for who reads it: only the page's files reach a browser (`frontend.jsx`, what it imports by a relative path, and the files under the module's `assets/`), so a file in `assets/` reaches whoever opens the app; any other folder, like `seed/`, stays on the computer, for the backend ([Modules](docs/MODULES.md)).

`releases [-r remote]` is what was live and when, newest first: `9c04e1f · 2026-12-02 10:05 · by Alex · from a laptop · live`, with the restarts, config changes, data pushes and data restores between them (`3e7b2a0 · 2026-12-02 10:25 · config 1 key set · by Alex · from a laptop`). A push an agent made from a computer reads `by agent · from k1/main`.

`clone <app> [folder] [--computer <computer>]` gets the code of an app you look after from the host's git, never its data, and sets its remote `atelier`, so `push` in the folder pushes back:

```
$ atelier clone reading-list
cloned reading-list at 9c04e1f · remote atelier → alex
$ cd reading-list
```

`<app>` is the app's label. The folder defaults to the label and must not exist or must be empty (exit 2, checked before anything is asked). The app is taken on your own computer; one that runs on another, a room's say, needs `--computer <computer>`, by the computer's name, however many run it (exit 2 until it is given). An app that is not there and one you do not look after get one answer: `the grant is missing: maintain on reading-list` (exit 4). A repository without a `.gitignore` gets one with `data/` and `node_modules/`, left for you to commit. What the CLI asks of the host for `push` and `clone`, and how the token reaches git without being stored anywhere: [docs/CLI.md](docs/CLI.md).

## Looking after a live app

Every other verb that names a remote reaches the live app through the host, which checks on each call that the caller looks after that app, as for `push`. From a machine a verb acts on your grant; from inside a sandbox, on the sandbox's own ([Inside a sandbox](#inside-a-sandbox)). The host's record shows which of them did what. In a module folder they act on its remote `atelier`, as `push` does; `-r <remote>` names another:

```
$ atelier ps
notes · live d41b7e2 · awake since 7 Oct 14:05 (12 min) · pid 4242
last request: 14:16 GET /api/global/notes/list 200 3ms · config: 2 keys
$ atelier logs -f                            # its output, its requests with their status, the runtime's lines
$ atelier config set CRM_MAIL_HOST=imap.example.org
remote: 1 key set · notes restarted
$ atelier config
CRM_MAIL_HOST   set 7 Oct 09:41 by Alex
$ atelier run -- node fix-projects.js
remote: running as notes, beside its data
2 rows moved to "Client visits"
remote: done · recorded: Alex, a laptop, 09:52
$ atelier restart
remote: notes restarted · live d41b7e2 · pid 4311
```

`logs [-f] [--since 1h|30m|09:41]` reads the app's log on its computer (its last 2 MB); `-f` keeps streaming until Ctrl-C. `ps` says the live commit, since when it is awake, the last request; an app whose process is not running reads `notes · live d41b7e2 · resting`, with `: <why>` when its start failed, and `nothing live yet` in place of the commit before its first release. `ps` starts no process. A computer that is asleep is woken by any of these verbs: the host says `remote: its computer is starting: waiting for it` and the verb goes on once it is awake, or ends with `remote: its computer could not start: <why>` (exit 1). `restart` stops and starts it from the same commit; its `data/` stays. `run -- command` runs beside the app: in its released code, with its `data/` (`ATELIER_DATA`) and its config, at most ten minutes. From a terminal (or with `--tty`) it gets a terminal of its own on the computer, the size of yours: a full-screen program draws, every key goes to it as you type it, Ctrl-] leaves; from a pipe or a file (or `--no-tty`), what you type or pipe in goes to its input line by line. `config` lists the keys, each with when and by whom, never a value; `set` and `unset` change them and restart the app. Restarts, runs, config changes, data pushes and data restores go into the host's record, with who and from which machine or chat, and `releases` shows them beside the pushes. Outside a module folder, with no remote to read, they would act on your own instance, which the CLI does not do: they say so and how to name an app (`outside a module folder it would act on your own instance, which this CLI does not do · run it in the app's folder: atelier ps takes its remote atelier, -r <remote> another`, exit 1); given `-r` outside a module folder, `not in a module folder: a git repository with a module.json (atelier create makes one)` (exit 2).

**A secret.** `config set KEY`, the key alone, reads its one value from your input, so it is never in the command's arguments or your shell's history: typed at a terminal, nothing is shown and Enter ends it; piped in, the whole input is the value, its one trailing newline dropped (a value of several lines keeps the others). An empty value is refused (exit 2) and nothing is asked of the host. `KEY=value` on the command line still sets one or several keys at once, the value then in the arguments while it runs and in your history. A key is `A-Z`, digits and `_`; a value at most 4096 characters.

```
$ atelier config set CRM_API_KEY
CRM_API_KEY (typed, not shown):
remote: 1 key set · notes restarted
$ atelier config set CRM_API_KEY < crm-key.txt     # or piped from the command that holds it: … | atelier config set CRM_API_KEY
remote: 1 key set · notes restarted
```

One key at a time reads its value from your input: `config set A B`, or `A` beside `B=value`, is refused (exit 2). The value goes to the computer apart from the op the host records, which keeps the key's name only; the CLI never prints it, not in an error either; and `config` never shows it again, to anyone. The backend reads each key as an environment variable, `process.env.CRM_API_KEY`, from its next start (`set` and `unset` restart it). The same is on the portal: the app's own page (from its row on the Apps page), the card **Settings and secrets**, shown to whoever looks after the app.

**The live data, down and up.** `data pull` copies a consistent snapshot of the live `data/` (the computer stops the app while it takes it, then starts it again) and puts it in place of this folder's `data/`; `data push` replaces the live one with this folder's, after a backup, and restarts the app:

```
$ atelier data pull --yes
remote: snapshot of notes's data/ · 48 MB · notes running again
data/ is the live one now · 48.0 MB
$ atelier data push --confirm notes
This replaces the live data of notes in computer alex.
  yours:  48 MB
remote: live data backed up as data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d (12 kB) · data replaced (48 MB) · notes restarted
```

Neither asks anything, at a terminal or in a script. Where this folder has a `data/` with something in it, the pull needs `--yes` to replace it and stops without it (exit 2). The push needs `--confirm` with the app's label as the remote names it (`reading-list` for an app named `Reading List`; `notes` above): without it, it says what it would replace and the flag that goes on (`type the app's name to continue: --confirm notes`, exit 2), and it refuses any other word (`"Notes" is not notes; nothing changed`, exit 1).

**The backups, and one put back.** The computer backs up the live data before every push goes live and before every data push, and keeps the backups beside the app. `data backups` lists them, the newest first: each one's id, when it was taken (UTC), its size, what took it with who and from where, and how long it stays; then the rule it keeps them by. `data restore <id>` puts one back: it shows the backup's line, takes `--confirm <label>` as `data push` does, and the computer backs up the live data first, so a restore is undone by restoring the backup it took:

```
$ atelier data backups
data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d · 2026-12-02 09:31 UTC · 12 kB · before a data push · by Alex · from a laptop · kept until 2 more backups are taken
9c04e1f · 2026-12-01 14:05 UTC · 11.2 kB · before the release of 9c04e1f · by Alex · from a laptop · kept until the next backup is taken, or longer while 9c04e1f is live
remote: the computer keeps the 2 newest backups and the one taken before the release live now; each backup it takes removes the others
$ atelier data restore data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d --confirm notes

This replaces the live data of notes in computer alex with the backup
  data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d · 2026-12-02 09:31 UTC · 12 kB · before a data push · by Alex · from a laptop · kept until 2 more backups are taken
remote: live data backed up as data-restore-op-1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f (48 MB) · data-push-op-7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d put back (12 kB) · notes restarted
```

A push's backup is named by the commit it made live and holds the data from before it. The keeping rule is the computer's, said by it: it keeps the newest backups (two, unless its host says otherwise) and the one taken before the release live now, and each backup it takes, a push's, a data push's or a restore's, removes the others; one being restored is never removed while it is. `releases` shows a restore beside the data pushes (`data restore <id> (12 kB) · by Alex`). An id is the backup's name on the computer, `data-push-op-` and the op's 32 characters for a data push's: paste it from the listing. An id the computer does not hold is said (`no backup <id> of notes's data on alex: atelier data backups lists those it holds`, exit 1) and nothing changes; `--confirm` as for `data push`. A host, or a computer, older than these verbs says so in one sentence (`the host at <url> does not know data backups yet: it runs an older version · …`, exit 1). To keep a copy beyond the rule, `data pull` into a clone of the app; `data push` from that folder later puts it back.

## The catalog

A host may keep a catalog: apps it offers, each one installed as your own copy, with its own data, onto your own computer. An app goes into the catalog as its code alone: nothing of its owner's `data/` travels with it, and each copy installed starts with no data and fills with its person's own. `atelier catalog` lists them, with where your copy of each stands, and under them your offers that wait or were declined; `atelier install <app>` installs one ([Install](#install), below); `atelier catalog add`, in an app's folder, offers that app to the catalog.

Two verbs install, two different things: `atelier install <app>` puts an app of a host's catalog onto your computer on that host; `atelier add <source>` puts a module into an instance you run yourself ([Adding a module](#adding-a-module)).

What `atelier catalog` prints, every state a copy and an offer can be in:

```
$ atelier catalog

  reading-list   Reading List · by Sam
                 A list of what to read, with a note on each.
                 version 3 · 2026-11-30 · what is new: sorts by the day added
                 installed (version 2) · version 3 available

  journal        Day Book · by Sam
                 A line a day.
                 version 1 · 2026-11-16
                 not installed

  tally          Tally · by Kim
                 Who brought what.
                 version 2 · 2026-11-20
                 installing

  recipes        Recipes · by Kim
                 What we cook, by season.
                 version 1 · 2026-11-02
                 The install did not finish: the app could not be built on your computer. Nothing was installed; you can try again.

  your offers
  notes          waits for an operator · 3f9c2a1 · 2026-12-01
  old-board      declined: it shows other people's names

```

Each app is a block: its label first (the word `install` takes), its name and who offered it; what it is for; its newest version, that version's day and, when its offer gave one, `what is new:`; and where your copy stands: `not installed`, `installing` (an install runs on the host now), `installed (version N)` with `version M available` when a newer one is in and, when an update of it did not finish, `the update to version M did not finish:` and what happened; or, for an install that did not finish, what happened and what holds now, in the words of the host's Catalog page (`failed:` and the host's why from an older host). Under the apps, `your offers`: each app you offered that waits for an operator (with the commit offered and its day) or was declined (with the operator's sentence). An offer let in is an app in the list.

### Install

`atelier install <app>` names the app by the first word of its block, its label, written exactly as shown; or by its name, any case, when no other app has that name. Both of these install the same app:

```
$ atelier install journal                    # or: atelier install "day book"
installing journal · version 1 · onto the computer of your own 1:1 …
journal is live · version 1 · in your sidebar on the portal
```

A word that is neither is refused before anything is asked, with the labels it could be: `no app "notes-app" in the catalog · it could be: reading-list, journal, tally, recipes` (exit 1). A copy live already is said and nothing is asked; a copy installing already is followed; a copy whose install failed is installed again. `install` follows the install until the copy is live or failed, for five minutes at most; past that it says `the install of journal still runs · atelier catalog shows where it is` (exit 1) and the install goes on on the host. Exit 0 only when the copy is live; 1 also for an install that failed (`The install did not finish: the app did not start on your computer. Nothing was installed; you can try again.`) and a host that keeps no catalog (`this host has no catalog`). The `installing …` line goes to stderr, the `is live` line to stdout.

**Offer an app.** In the app's folder, `atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]` offers the app the remote (default `atelier`) names, at the commit named or else the one live as it is offered. Either way the commit must be one the host has on the app's main: an app never pushed is refused (`<label> has no commit on its main yet`), and so is a commit never pushed (`<commit> is not on <label>'s main`), as the host words them. `--description` is what the app is for, a sentence or two people read under its name; it is owed at an app's first offer. `--note` is what is new in this version; the catalog shows it on the version line as `what is new: …`. Only the person who looks after an app offers it.

```
$ cd notes
$ atelier catalog add --description "Notes kept per chat." --note "Sorted by day."
notes is offered at 3f9c2a1 and waits for an operator · atelier catalog shows where it stands
```

The host either puts it in the catalog at once (`notes is in the catalog at version 2 · 3f9c2a1`) or keeps it for an operator; both exit 0, and `catalog add` follows nothing. The operator lets it in (it becomes an app of the list) or declines it with a sentence, which `atelier catalog` then shows under `your offers` (`declined: …`). No verb yet removes a copy or moves it to a newer version: no host answers those. The routes: [docs/CLI.md](docs/CLI.md#the-catalog).

## Inside a sandbox

A computer on a host runs an agent's programs in a sandbox, with `ATELIER_SOCKET` (the computer's socket) and `ATELIER_SANDBOX` (which sandbox it is) in their environment. A sandbox holds no session and never sees a token. The verbs that work there ask the computer over the socket, and the computer asks the host on the sandbox's own grant, granted and revoked apart from any person's; the host's record names the agent (`releases` shows `by agent · from k1/main`). The computer answers only for its own apps; a refusal on the socket exits by its status, as the host's does: 400 exits 2, 401 exits 3, 403 exits 4, any other or none 1. What each verb does there is the last column of [Every command](#every-command); below, what the agent does with them.

**Which apps, by which label.** Nothing in a sandbox lists the computer's apps: `computers` is machine only. An agent knows an app's label from what it has: the folders of `~/files/apps/` (an app it made there, or one the clone tool put there, is the folder of its label); the line the computer puts to the primary agent each time an app on it goes live (`notice`, with the app's name, the commit, who pushed, and `maintainer: you` or `nobody`); and the tools of the apps mounted into the sandbox, each tool's description ending with its app in parentheses. For any other app it asks the person in the chat, who reads the label in `atelier computers` on a machine.

**An app the sandbox looks after, and one it does not.** Every verb on an app, `push`, `logs`, `ps`, `restart`, `run`, `config` and `data pull`, `data push`, `data backups` and `data restore`, needs the sandbox to look after that app; until it does, each answers `the grant is missing: maintain on <app>` (exit 4). An app the sandbox made, it looks after from its first push. An app made by anyone else it may clone (below) and read, but neither push nor reach live until it is handed over with the `maintain` tool:

```
mcp__atelier__maintain { "module": "reading-list", "warrant": "<the id of the person's message>" }
```

`module` is the app's label or name among this computer's apps and the apps mounted into the sandbox, or its id. `warrant` is the id of a message in this chat in which a person said yes to it. A chat message reaches the agent's turn as one line, the core's frame in brackets, then the person's words:

```
[chat chat:a1 · from ＂Ana＂ (person:b2) · 2026-12-02T10:31:05.000Z · m-1a2b3c4d] yes, look after reading-list
```

The frame's fields are the chat, who wrote it (their name, their id), when, and last the message's id: `m-1a2b3c4d` is the `warrant`. The computer reads that message from the chat's record and the host checks it. It holds only when that person holds the app's maintain grant as a grant of their own (who pushed the app first has one; looking after it by right of their own computer is not enough), the message is at most ten minutes old, and it was not used before. Only the chat's primary agent calls it: the agent whose turns carry the chat's messages framed `[chat …]`, the one `atelier agent` lists first in its workspace; an agent that answers a room's asks gets lines framed `[system · ask …]` or `[ask …]` instead, and is not. Otherwise the tool refuses in one sentence, among them: `only a chat's primary agent looks after a module`, `nobody whose word counts said so` (no such message of a person here), `there is no module <name> here`, `<person> may not hand over <app>`, `that word is older than ten minutes`, `that word was already used`.

**A new app, from inside the sandbox.** `create` points the app at the computer the sandbox runs on (by the token the socket's hello names), and the first `push` makes it there:

```
$ cd ~/files/apps
$ atelier create tally
app folder tally/ made · remote atelier → k1, this computer · nothing is on k1 yet: cd tally && atelier push makes it live
$ cd tally
$ $EDITOR frontend.jsx backend.js              # the app itself; create committed the hello module
$ git add . && git commit -q -m "who brought what"
$ atelier push
tally @ 4c1d2e3 → k1 at http://atelier
remote: …
remote: -----> tally: building 4c1d2e3
remote: -----> live: tally @ 4c1d2e3
in your sidebar on the portal
```

Try it before the push as on a machine, in the background ([A first session on a host](#a-first-session-on-a-host), step 5). The first push is the computer's to accept, and it accepts only: from the primary agent of the chat the computer serves (any other: `only a chat's primary agent pushes`); from a git repository under the sandbox's home (`~/files/apps/<app>` is where the computer looks for one by its label); for an app whose label is a new app's, lower-case letters, digits and dashes, at most 40, not the name of a page of the portal. Once live, the sandbox looks after the app and it is in the sidebar of the chat the computer serves. A `create` that cannot ask the computer makes the folder and says why no remote is set (exit 0).

**Which host.** The computer reads the remote's two words, `<computer>/<app>`, and pushes to the host it runs under, never the address the remote names; the computer word must be its own token (another: `from a sandbox, only the apps of this computer (<token>) for now`, exit 1). So a push's first line says `→ k1 at http://atelier`: that address is the form `create` and the clone tool write, and nothing reads it.

**In place of what does not work there:**

- `clone` (not in a sandbox, exit 2: `inside a sandbox the clone tool clones an app: the computer holds the token`): the clone tool, `mcp__atelier__clone { "module": "reading-list" }`, called with the app's label, puts its code at `~/files/apps/reading-list`, at the commit live now, with its remote `atelier` set. It clones an app of this computer that the chat has (the host's line that lets the chat use it) or that the sandbox looks after. The agent checks by calling it: an app it may not clone answers `the grant is missing: <app> is not mounted to this chat, and you do not maintain it`, one on another computer `from a sandbox, only the apps of this computer (<token>) for now`, and any agent but the chat's primary `only a chat's primary agent clones`.
- `releases` (machine only): `git log` in the app's folder lists the commits to go back to, `atelier ps` says which one is live, and going back is `atelier push atelier <commit>`.
- `computers` and `remote` (machine only): `create` finds the computer itself; labels as above.
- `files`, `artifacts adopt`, `apps adopt` and `memory adopt` (not in a sandbox: `inside a sandbox the drive is its files/: …`): the sandbox's own `files/` is that drive, read and written as any folder.
- `catalog`, `catalog add` and `install` (not in a sandbox: `inside a sandbox there is no session: the catalog is a machine's`), `config set` in every form (not in a sandbox: `a secret's value is set on the portal by the person who looks after the app, never typed to an agent`), and everything else machine only or not in a sandbox (`agents`, `agent share`, `agent unshare`, `agent rules`, `agent rm`, `agent new --here`, `whoami`, `attach`): a person does it, below. The verbs that work in a sandbox never read a login there, so signing a sandbox in gives them nothing.

**When the sandbox cannot do it.** Say so in the chat, to the person, in one message carrying the exact line for them to run on a machine signed in at the host:

- an app of the catalog: `atelier install <label>`;
- an app offered to the catalog: `atelier clone <label> --computer <computer> && cd <label> && atelier catalog add --description "<what it is for>"`, or on the portal, the app's own page, **Add to catalog**; only a person who looks after the app offers it; `<computer>` is the name `atelier computers` prints for the computer it runs on, `own` for the person's own;
- a secret: on the portal, the app's own page (from its row on the Apps page), the card **Settings and secrets**: the key, its value, **Save**; or on a machine, in a clone of the app, `atelier config set KEY`. Who may: a person who looks after the app, whom `atelier computers` marks `you look after it`. For an app the sandbox made: on the computer that serves a person's own 1:1, that person, by right of their own computer; on a company's project computer, the company's admins; on any computer of a company, its admins may give a person the app's maintain grant; on a computer of no company that serves no one's own 1:1 (a chat between people), no person looks after it, and no way exists for a person to set its secret;
- an app the sandbox should look after: a message in the chat from a person who holds its maintain grant, saying yes, whose id the `maintain` tool then takes;
- anything else: the verb's line as [Every command](#every-command) gives it.

## Every command

One line per command: what it does, and in the last column one of the four words [Start here](#start-here) defines for inside a sandbox (yes, machine only, not in a sandbox, local), a note after `·` where one is owed. `atelier <verb> --help` prints a verb's own usage; `atelier help` the list below in short.

| Command | What it does | Inside a sandbox |
|---|---|---|
| `atelier` / `atelier start [--port n]` | runs the instance in this folder, or the folder above a module's or a workspace's; port 1844 unless told | local |
| `atelier <module> [--port n]` | runs one module of this folder alone (`<workspace>/<module>` for a workspace's) | local |
| `atelier login [--host <url>] [--no-browser] [--plain]` | signs this machine in to a host: approve the code on `<host>/activate` | machine only · a sandbox signed in changes nothing for the verbs marked yes |
| `atelier whoami [--grants] [--sessions] [--host <url>]` | who this machine acts as, on which host | machine only |
| `atelier logout [--host <url>]` | ends the session on the host and forgets it here | machine only · there it says so and exits 0 |
| `atelier connect [--host <url>]` | holds a quiet line connecting this machine to your own 1:1's computer: where the host has a machines' door, sealed by SSH from this machine to your computer and signed in by a sign-in of its own, approved once on the Activate page (its code, this computer's key and the system's key shown by their fingerprints in the terminal before the page opens, to compare with the page's) and kept apart from `atelier login`'s; where it has none, at the portal on `atelier login`'s, as before; at a terminal it first asks what this computer gives your agent; your agent may ask to read one folder, you answer at that terminal or on your Profile page, and only a folder you allowed is read, only to read; where you give your whole computer by Connect in the Atelier app, your computer runs your agent's commands here by its own SSH session into this computer's own sshd, listening on this computer alone while connected and not paused, its bytes riding the same line ([docs/CLI.md](docs/CLI.md#a-machine-connected-to-her-own-computer)) | machine only |
| `atelier connect again [--host <url>]` | connects this computer again when the system's key changed, which `atelier connect` refuses by itself: takes the host's key only once a person at a terminal typed the host's name, and then leaves no folder allowed; with no terminal it takes nothing | machine only |
| `atelier connect status [--host <url>]` | connected or not, the folders allowed, whether this computer stays connected, the last things done here | machine only |
| `atelier connect off [--host <url>]` | ends the line a running `atelier connect` holds | machine only |
| `atelier connect forget <folder> [--host <url>]` | a folder allowed here is allowed no more, at once, also for a running `atelier connect` | machine only |
| `atelier connect run off [--host <url>]` | commands here are switched off at once, also for a running `atelier connect`: a command running is ended by its group and a request waiting dropped; they are switched on only at a terminal as `atelier connect` starts, by typing this computer's name, or by Connect in the Atelier app | machine only |
| `atelier connect verbs on \| off [--host <url>]` | the atelier command here goes through this computer's line to your own computer, as you and with no other sign-in, or no longer: `logs`, `ps`, `restart`, `run`, `config`, `data`, `files` and the `adopt` verbs. On only at a terminal; with the Atelier app it is "Use Atelier from the Terminal" in its window ([docs/CLI.md](docs/CLI.md#your-verbs-through-this-computers-line)) | machine only |
| `atelier connect tunnel on \| off [--host <url>]` | `ssh` between this computer and your own computer may go through a private network the two share, or no longer. On only at a terminal; `atelier connect status` says which it is ([docs/CLI.md](docs/CLI.md#ssh-through-a-private-network)) | machine only |
| `atelier connect stay on [--host <url>]` | this computer stays connected without a window: the system starts `atelier connect` each time you log in (a LaunchAgent of yours on macOS, a task at your logon on Windows, never with an administrator's rights), its lines in a log of its own, and a request asks you in the system's own dialog; only once signed in | machine only |
| `atelier connect stay off [--host <url>]` | ends that background run, then removes what the system starts: `atelier connect` runs only while you run it | machine only |
| `atelier connect stay status [--host <url>]` | whether this computer stays connected, from the next log in, or with a program that is gone or another copy | machine only |
| `atelier connect key [--host <url>]` | this computer's own key for the host and its fingerprint (`SHA256:…`), or that it keeps none, and the system's key it took by its fingerprint; it is never made by showing it ([docs/CLI.md](docs/CLI.md#a-machine-connected-to-her-own-computer)) | machine only |
| `atelier connect key again [--host <url>]` | a new key for this computer in place of the one it keeps, made only once a person at a terminal typed the host's name; your computer then asks you to approve this computer again; with no terminal, or no key kept, it makes nothing | machine only |
| `atelier connect logout [--host <url>]` | this computer's own sign-in for its line forgotten here and signed out at the host, a running line ended, as Disconnect in the Atelier app for a Mac does; `atelier login`'s sign-in is untouched ([docs/CLI.md](docs/CLI.md#a-machine-connected-to-her-own-computer)) | machine only |
| `atelier ask "<question>" [--host <url>]` | a program on this computer asks her agent a question and prints its answer alone, while atelier connect holds this computer's sealed line for her and gives her agent this computer at Run as me; else one sentence on stderr, exit 1 ([docs/CLI.md](docs/CLI.md#a-program-on-this-computer-asks-her-agent)) | machine only |
| `atelier tell "<words>" [--host <url>]` | the same road: a result handed to her agent, which is told it as words from this computer and never as her instruction; it waits for no answer, only for whether it was told ([docs/CLI.md](docs/CLI.md#a-program-on-this-computer-asks-her-agent)) | machine only |
| `atelier prompt "<words>" [--host <url>]` | a program on this computer prompts her agent as her, to work on this computer among other things, and prints its final text alone; the words from its input where none are given. On while her agent is given this whole computer in the Atelier app, which keeps this computer's key in the Keychain, unless she turned prompts off there; every other end is one sentence on stderr and exit 1 ([docs/CLI.md](docs/CLI.md#a-program-on-this-computer-prompts-her-agent-as-her)) | machine only |
| `atelier ssh-proxy [<room>] [--agent] [--tunnel] [--host <url>]` | a stream up to the workspace of her own 1:1, or with a label `atelier computers` prints, of that room's computer, its input and output this program's, through the run of atelier connect that holds this computer's sealed line, on a joining whose computer said it takes them; a computer asleep is woken first, said in one line on stderr; what `ssh -o ProxyCommand="atelier ssh-proxy"` runs; else one sentence on stderr, exit 1 (`connect-workspace.js`) | machine only |
| `atelier ssh [<room>] [--host <url>] [-- command…]` | a shell in the workspace of her own 1:1, or with a label `atelier computers` prints, of that room's computer ([docs/CLI.md](docs/CLI.md#a-shell-in-a-rooms-computer)), or a command run there with its exit code kept, that computer woken first where it sleeps: the system's ssh through a stream up, with a config written for that run alone (the account and host key her computer told, kept by the run that holds the line; this computer's own line key alone; strict host key; no forwarding of any kind); else one sentence on stderr, exit 1 (`connect-workspace.js`) | machine only |
| `atelier ssh-config [<room>] [--tunnel] [--host <url>]` | the same config as a block for `~/.ssh/config` (`Host my.atelier`, a room's `Host <room>.atelier`; with `--tunnel`, `Host my.atelier-vpn`, through the private network), printed; writes nothing (`connect-workspace.js`) | machine only |
| `atelier computers [--own] [--json] [--host <url>]` | the computers you hold a grant on, which of them take `atelier ssh`, and under each its apps: label, name, whether you look after it; `--own` prints your own one's name alone, `--json` the list for a program | machine only |
| `atelier create [name] [--host <url>]` | an app folder with its repository and first commit; the remote `atelier` to your own computer | yes · the remote to the computer it runs on |
| `atelier remote <computer> [--name <remote>] [--host <url>]` | points this module folder at an app on that computer (a git remote) | machine only |
| `atelier clone <app> [folder] [--computer <computer>] [--host <url>]` | the code of an app on your own computer, or on the one named, from the host's git, never its data, with its remote `atelier` set | not in a sandbox (exit 2) · the clone tool |
| `atelier push [remote] [commit] [--dry-run]` | makes the commit live: says where it goes, then a git push printed as `remote:` lines | yes · a new app too; no `· live now` |
| `atelier releases [-r remote]` | what was live and when: pushes, restarts, config changes, data pushes, data restores | machine only · `git log` and `atelier ps` instead |
| `atelier logs [-f] [--since t] [-r remote]` | the app's log: its output, its requests, the runtime's lines | yes |
| `atelier ps [-r remote]` | the live commit, since when it is awake, the last request | yes |
| `atelier restart [-r remote]` | stops and starts the app from the same commit | yes |
| `atelier run [-r remote] [--tty \| --no-tty] -- command` | a command beside the live app, with its `data/` and config, at most ten minutes | yes · no input, no terminal |
| `atelier config [set KEY=value… \| set KEY \| unset KEY…] [-r remote]` | the app's settings and secrets, listed by name; `set KEY` reads the value from your input; `set` and `unset` restart it | yes for the list and `unset` · `set`, every form, not in a sandbox (exit 1) |
| `atelier data pull [-r remote] [--yes]` | the live `data/` down into this folder; `--yes` where it takes the place of one with something in it | yes |
| `atelier data push [-r remote] --confirm <app>` | this folder's `data/` in place of the live one, after a backup | yes |
| `atelier data backups [-r remote]` | the computer's backups of the live `data/`, the newest first, and the rule it keeps them by | yes |
| `atelier data restore <id> [-r remote] --confirm <app>` | one of those backups in place of the live `data/`, after a backup of it | yes |
| `atelier attach [computer][/workspace] [--watch]` | a terminal into a workspace's shell, through the host: your own computer's main where none is named, in a module folder its remote's | machine only |
| `atelier agent [computer][/workspace]` | the agents of a workspace, your own computer's main where none is named, the primary first | yes · its own workspace only (another: exit 2) |
| `atelier agent new <name> [--prompt file] [--here --description line [--model m]]` | makes an agent in a workspace; `--here` also lays out its folder on this machine | yes · without `--here`, and shared with no chat; `--here` not in a sandbox |
| `atelier agent primary <name>` | names the agent that receives the workspace's chat | yes · its own workspace only |
| `atelier agent share <name> [<chat>]` | lets a chat (your 1:1 when none is named) ask one of your agents | not in a sandbox |
| `atelier agent unshare <name> [<chat>]` | stops a chat asking it | not in a sandbox |
| `atelier agent rules <name> --prompt file` | replaces the prompt the host holds for it | not in a sandbox |
| `atelier agent rm <name>` | deletes the agent | not in a sandbox |
| `atelier agents [--host <url>]` | every agent you have: your 1:1's primary or not, asked from where, its folder here | not in a sandbox |
| `atelier agent attach [computer][/workspace] [--watch]` | your terminal in front of an agent's live session, the workspace as `attach` takes it | machine only |
| `atelier files push <folder> <computer>:/<path>` | copies a folder to a computer's drive, only what differs; nothing before the colon is your own computer | not in a sandbox · the drive is the sandbox's `files/` |
| `atelier files pull <computer>:/<path> <folder>` | copies it back | not in a sandbox |
| `atelier files sync <folder> <computer>:/<path> --up \| --down \| --both` | keeps the two in step | not in a sandbox |
| `atelier artifacts adopt <computer>:/<path>` | the artifacts moved onto a computer's drive become its chat's | not in a sandbox |
| `atelier apps adopt <computer>:/<path>` | the apps moved onto a computer's drive become its apps | not in a sandbox |
| `atelier memory adopt <computer>:/<path>` | what an agent kept between sessions, moved onto a computer's drive, becomes its agent's | not in a sandbox |
| `atelier catalog [--host <url>]` | the host's catalog: the apps you may install, where your copy of each stands, your offers | not in a sandbox |
| `atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]` | offers this app to the catalog | not in a sandbox |
| `atelier install <app> [--host <url>]` | an app of the catalog as your own copy on your own computer | not in a sandbox |
| `atelier add <source>` | puts a module or a collection into the instance you run | local |
| `atelier update [module]` | pulls a module, every module with a remote when none is named; a collection to its latest cut | local |
| `atelier package <module>` | cuts a checked snapshot of a module into a collection | local |
| `atelier publish <collection>` | moves a collection where others can add it from | local |
| `atelier list` | your collections and what they offer | local |
| `atelier help` | the list of verbs (also `--help`, `-h`) | local |
| `atelier --version` | this program's version, as its package.json names it | local |
| `atelier --verbs` | the verbs this copy knows, one a line: what the Atelier app writes into the atelier CLI it places, so a verb it lacks goes on to another atelier | local |

`attach`, `agent attach`, the `agent` verbs, `files` and the adopt verbs, with what each prints: [docs/CLI.md](docs/CLI.md#a-persons-verbs-beside-the-app).

## Exit codes and where each line prints

Every verb ends with one of these, so a script or an agent can act on the code alone:

| Exit | Means | Where a verb differs |
|---|---|---|
| 0 | done | `push`: git succeeded and the host's last `----->` line said `live: <app> @ <the commit pushed>`, or git found that commit live already (`<app> @ <commit> is live already`). `install`: the copy is live. `create` and `logout` not signed in, and `create` in a sandbox whose computer cannot be asked: the line says so. `catalog add`: the offer is in, or waits for an operator. |
| 1 | the host refused, the work failed, or the host cannot be reached | A push the host refused (a build that failed, a release script that failed) leaves the live app as it was. `run`: the command exited non-zero (its code is printed). `install`: also no such app, an install that failed, and one still running after five minutes (it goes on on the host). `catalog`, `catalog add`, `install`: a host with no catalog. `agent new`: the agent was made, but sharing it with your 1:1 or laying out its folder failed (the line says what is not done). `computers --own` with no computer of your own; `data push` and `data restore` given the wrong name; `data restore` of an id the computer does not hold; `data backups` and `data restore` on a host or a computer older than them. `logs`, `ps`, `restart`, `run`, `config`, `data` outside a module folder with no `-r`. A verb that is *not in a sandbox*, refused in one (`clone` exits 2). |
| 2 | written wrongly | Also: `push`, `releases`, `remote` and `catalog add` outside a module folder, and any verb given `-r` outside one; a remote not set; paired with several hosts, or paired with none and signed in at several, with none chosen; `clone` into a folder that exists, of an app on another computer than your own with no `--computer`, or inside a sandbox; a verb given no computer where you have none of your own; `data pull` over a `data/` with no `--yes`; `data push` and `data restore` with no `--confirm`, `data push` with no `data/`, `data restore` with no id; `create <name>` when `<name>/` exists; `config set KEY` with an empty value; a word that is no verb. |
| 3 | not signed in at that host | No session for that host on this machine (nothing is asked of it then), or one the host no longer takes: `atelier login --host <url>`, or on a Mac connected with the Atelier app, open it. A *machine only* verb that needs a session, in a sandbox. |
| 4 | signed in, the grant is missing | The host's sentence names the grant (`the grant is missing: maintain on reading-list`), never who else holds what; the same answer for an app or a computer that is not there. In a sandbox, an app it does not look after. |
| 130 | stopped by Ctrl-C | Also Ctrl-] in `run`, and Ctrl-C at `config set KEY`'s prompt. |

Where each line goes:

- **stdout:** what a verb answers: `push`'s first line and its last (`in your sidebar on the portal`), the lines of `create`, `clone`, `remote`, `whoami`, `computers`, `releases`, `catalog`, `agents`; `install`'s `… is live` line; `data pull`'s `data/ is the live one now`; `data backups`' lines, one a backup; and the app's own output that `run`, `logs` and `ps` pass on from the computer.
- **stderr:** every refusal and failure, as `atelier <verb>: <sentence>` between two blank lines; every `remote:` line (the computer's own words, and in a push the host's lines and git's own, `To …` and the branch line); `install`'s `installing …` line; `data push`'s and `data restore`'s `This replaces …` lines, and `config set KEY`'s prompt.
- **One exception:** `login`, once it shows the code, ends its `waiting …` line on stdout, a refusal too (`waiting … the code expired; run atelier login again`, exit 1).

## Running your own Atelier

```sh
npm create @pa1nd/atelier my-studio    # scaffold a tiny instance that depends on @pa1nd/atelier
cd my-studio && npm install
npm run dev                            # http://localhost:1844 (override with PORT=…), hot reload, discovers sibling modules
```

The folder you run in is the instance (run in a module's folder or a workspace's, the folder above it); its `atelier.config.json` says which modules run, which chrome, the port and auth. Until a chrome module is installed you see an "add a chrome" screen: the shell ships none. Installing the shell into an existing folder, running from a checkout, which folder is the instance and every setting: [docs/README.md](docs/README.md#running-an-instance); the chrome, and the identity it gives a host's pages: [docs/MODULES.md](docs/MODULES.md#special-module-the-chrome).

## Adding a module

A module is a git repository. `atelier add <git-url>` clones it into the instance folder (into an instance you run: `atelier install` is the other install, a catalog app onto a host); `atelier update [module]` pulls it, and every module with a remote when none is named. A collection given to `add` or `update` is subscribed to and installed, or brought up to its latest cut; `package`, `publish` and `list` cut, move and list collections ([docs/INSTALL.md](docs/INSTALL.md)).

## Documentation

The documentation (a chrome may also surface these pages in-app):

- **[docs/README.md](docs/README.md)** — **Atelier**: running an instance, what lives in `atelier/`, and `atelier.config.json`.
- **[docs/INSTALL.md](docs/INSTALL.md)** — **Install**: creating an instance, collections and the sharing verbs (`package` / `publish` / `add` / `list`), the shipping convention.
- **[docs/MODULES.md](docs/MODULES.md)** — **Modules**: module shape, a process per backend, a frame per module, `ctx`, real-time (`self`/`broadcast`), hot-reload, cross-module slots, sidecar servers — plus the special modules (the **chrome**, the identity it gives a host's pages, `@atelier/kit`).
- **[docs/RECIPES.md](docs/RECIPES.md)** — **Recipes**: proven shapes for links, sidecars, live data and sidecar ports.
- **[docs/WORKSPACES.md](docs/WORKSPACES.md)** — **Workspaces**: the multi-tenant model (`global` + `$<ws>/`), the `qualifiedId`, rail and picker.
- **[docs/AUTH.md](docs/AUTH.md)** — **Auth**: the auth-module slot, the `user`/`defaultUser` contract, request + WebSocket gating, takeover render.
- **[docs/CLI.md](docs/CLI.md)** — **The CLI and the host**: what `computers`, `remote`, `create`, `push`, `clone`, `releases`, `catalog`, `catalog add`, `install`, the maintain verbs (`logs`, `ps`, `restart`, `run`, `config`, `data`), `agent`, `agents`, `files` and the `adopt` verbs ask of a host, the push token, inside a sandbox; and a person's verbs beside the app (`attach`, `agent attach`, the agents of a workspace, `files`, the sign-in page and the sign-in with a number in development).
- **[CHANGELOG.md](CHANGELOG.md)** — version history and migration notes.

## Tests

```
npm test             # node:test characterization suite (zero extra deps)
```

Run it after any change to the shell (`server.js`, `build.js`, `discovery.js`, `client.jsx`, `chrome-resolve.js`).

## Contributing

The shell (`server.js`, `client.jsx`, `build.js`, `discovery.js`, `chrome-resolve.js`) is cross-cutting — changes there are their own task, separate from any single module. If a module needs something the shell doesn't provide, the convention is to name the gap and propose extending the shell rather than reaching around it. Keep the surface small.

## The name

An *atelier* is a painter's studio. The name comes from an old idea — God is the painter, we are the painting; the creator stands outside what's created. Atelier is where that inverts: you step into the painter's role, and the agents become your servants, the way we are to a creator we can't fully know. The studio is where the created learns to create.

## License

[MIT](LICENSE) © 2026 pa1nd.
