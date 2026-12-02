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

- **You run your own Atelier** (an instance: a folder of modules served on this machine): [Quickstart](#quickstart), [Write a module](#write-a-module), [Each module apart](#each-module-apart-a-process-a-frame-a-declaration), [Adding a module](#adding-a-module), then [docs/README.md](docs/README.md).
- **You, a person or an agent, put an app on a host someone else runs** (a host: a server that runs Atelier apps for other people, each on a computer of its own): [A first session on a host](#a-first-session-on-a-host), then [Write a module](#write-a-module), [Signing in to a host](#signing-in-to-a-host), [Deploying](#deploying), [Looking after a live app](#looking-after-a-live-app), [Agents in a workspace](#agents-in-a-workspace) and [The catalog](#the-catalog). [Every command](#every-command) lists every verb; [Exit codes and where each line prints](#exit-codes-and-where-each-line-prints) says how to read what a verb answers.
- **You are an agent inside a computer on a host** (your programs run with `ATELIER_SOCKET` and `ATELIER_SANDBOX` set): [Inside a sandbox](#inside-a-sandbox) first, then the last column of [Every command](#every-command).

The words this README uses for them:

- A **module** is a folder Atelier runs: a `frontend.jsx` and/or a `backend.js`, and optionally a `module.json`.
- An **app** is a module that lives on a host: the same folder, kept in a git repository with a `module.json` at its top (a *module folder*), pushed to a computer. The verbs that act on one app (`push`, `releases`, `ps`, `logs`, …) run in its module folder.
- A **machine** is a laptop or a server where someone signed in with `atelier login`: it holds a session for that host. A **sandbox** is where a computer on a host runs an agent's programs: it holds no session, and the verbs that work there ask the computer instead.
- Two words say what a verb does in a sandbox, and each means one thing:
  - **machine only**: the verb needs a session, which a sandbox does not hold: there it asks nothing and answers `not signed in at <host> · atelier login` (exit 3).
  - **not in a sandbox**: the CLI refuses the verb in a sandbox at once, before anything is asked, in one sentence (exit 1; `clone` exits 2); what to do instead is in [Inside a sandbox](#inside-a-sandbox).
- Two addresses, two programs: `http://localhost:1844` is where an instance you run serves (`atelier start`, `atelier <module>`; `--port` or `PORT` changes it); `http://127.0.0.1:4350` is where the CLI looks for a host when none was chosen, a host run in development on this machine.

## A first session on a host

**What you need:** Node 24 or newer, git, and `tar` (the `data` verbs use it); the host's address (below, `https://atelier.example`); and an account on its portal, the host's web page where a person signs in. An agent with no browser needs a person who has that account to approve its sign-in (step 2).

**1 · Get the command.** `atelier` is the command this package installs. From a checkout of this repository:

```sh
npm install              # in the checkout
npm install -g .         # puts atelier on your PATH; or run node <checkout>/cli.js <verb> without it
atelier help             # every verb this copy knows
```

The package on npm, `@pa1nd/atelier`, installs the same command, but whether its published copy carries the host verbs is not established here: a checkout is the sure way. Any copy's `atelier help` lists the verbs it has; the host verbs (`push`, `clone`, `catalog`, …) must be among them.

**2 · Sign in at the host.** Name the host the first time; after that, while it is the only host this machine is signed in at, every verb acts there without being told (the rule: [Signing in to a host](#signing-in-to-a-host)):

```
$ atelier login --host https://atelier.example --no-browser
Welcome to the atelier · 0.22.0

This signs this terminal in to your atelier at https://atelier.example: open the link below in a browser where you are signed in, and approve it.

The link
https://atelier.example/activate?code=DOJ83-KKIUQ
Code DOJ83-KKIUQ

waiting … signed in as Alex
```

That is what a program reading the output gets; a terminal also draws a picture and a spinner ([Signing in to a host](#signing-in-to-a-host)).

Without `--no-browser` it opens the link in this machine's browser. An agent with no browser gives the link to a person signed in at the portal; once they approve it there, the waiting command ends `signed in as <them>` and this terminal acts as them, with their grants. The code is single-use and lives ten minutes. A bare `atelier login` on a machine signed in nowhere does not reach your host: it goes to `http://127.0.0.1:4350` and, with nothing there, says `the host at http://127.0.0.1:4350 cannot be reached: no host was chosen, and nothing answers at the default · choose one: --host <url>, or ATELIER_HOST=<url> for every call` (exit 1).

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

Each computer's name is the word `remote`, `attach` and `files` take; the words after it are the host's. Under it, each app on it you may see: its label (the word `clone` takes), the name people see, and `you look after it` where you hold the maintain grant (the one `push`, `clone` and the maintain verbs need). Your own computer (`your own` in the list, here `alex`) is where `create` points a new app and where `install` puts a catalog app.

**4 · Make the app.**

```
$ atelier create reading-list
app folder reading-list/ made · remote atelier → alex at https://atelier.example · nothing is on alex yet: cd reading-list && atelier push makes it live
```

`reading-list/` holds a `module.json` (`{ "name": "reading-list" }`), a `frontend.jsx`, a `backend.js` with one route (`/ping`), a `.gitignore` for `data/` and `node_modules/`, and a git repository with one commit. Nothing is made on the host yet.

**5 · Run it on this machine.** From the folder that holds `reading-list/`, not inside it:

```
$ atelier reading-list --port 4400

  Atelier · standalone  ·  /Users/alex/apps  ·  env=development
    • global/reading-list
  + mounted global/reading-list backend · pid 7700
  http://localhost:4400

```

`http://reading-list.localhost:4400/global/reading-list` shows the app alone, in its frame; its route answers at `http://localhost:4400/api/global/reading-list/ping` with `{"ok":true,"from":"global/reading-list"}`. `http://localhost:4400` itself shows the "add a chrome" screen: no chrome module is in this folder ([Quickstart](#quickstart)). Saving a file rebuilds and reloads it; Ctrl-C stops it. Without `--port` it serves on 1844.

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

The first `--dry-run` names `5a1f3c8`, the commit `create` made: the edit is not in it until it is committed. The first line says where it goes; once something is live there it says that too: `reading-list @ 3e7b2a0 → alex at https://atelier.example · live now 9c04e1f`. The `remote:` lines are the host's own words as it builds and starts the app; the `To …` line and the one under it are git's. Exit 0 means the host's last `----->` line said `live: reading-list @ <this commit>`.

**Where it is now.** In the portal's sidebar, under the chat its computer serves (for `alex`, your own 1:1): neither the CLI nor the host's answer gives an address for the app's page, so the sidebar is the only place to open it. What exit 0 proves: the host built the commit (`module.json` parses, `backend.js` parses and finds its relative imports, the page and every file it imports compile, [React in a page](#write-a-module) included) and started it. A page that does not compile is refused at the build: a `remote:` line says `build failed:` and why, exit 1, and what was live stays live. A page that compiles but breaks in the browser still exits 0: open it from the sidebar, and `atelier logs` shows what the backend said.

**7 · See it live.** In the app's folder, after a change committed and pushed the same way (`3e7b2a0`):

```
$ atelier ps
reading-list · live 3e7b2a0 · awake since 2 Dec 10:20 (12 min) · pid 4242
last request: 10:31 GET /api/global/reading-list/ping 200 3ms · config: 0 keys
$ atelier releases

  3e7b2a0 · 2026-12-02 10:20 · by Alex · from a laptop · live
  9c04e1f · 2026-12-02 10:05 · by Alex · from a laptop

```

(`ps` prints the computer's words; `releases` lists the pushes newest first, with the restarts, config changes and data pushes between them.)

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

Going back moves the code only; the app's `data/` on the computer stays as it is ([Deploying](#deploying)). Your folder has not moved: its `HEAD` is still `3e7b2a0`, so a plain `atelier push` puts `3e7b2a0` back. Next, one of: fix it in a new commit and push that; `git revert --no-edit 3e7b2a0` and push, which undoes it in a commit of its own; or `git reset --hard 9c04e1f`, which makes your branch what is live and drops `3e7b2a0` from it. Then settings and secrets with `config`, the app's data with `data pull` and `data push` ([Looking after a live app](#looking-after-a-live-app)).

## Quickstart

```sh
npm create @pa1nd/atelier my-studio    # scaffold a tiny instance that depends on @pa1nd/atelier
cd my-studio && npm install
npm run dev                            # http://localhost:1844 (override with PORT=…), hot reload, discovers sibling modules
```

Or add the shell to an existing folder — `npm install @pa1nd/atelier`, then `npx atelier`: the folder that owns `node_modules` is the instance. Install modules with `npx atelier add <source>` — a collection's git repo on GitHub, any git url, a served collection on your network, or a local folder/bundle ([docs](docs/INSTALL.md)). (Working from a checkout of this repo instead? The subfolder layout still works: the instance is the folder *containing* `atelier/`; run `npm install && npm run dev` inside `atelier/`.)

The folder you run in **is** the instance; run in a module's folder or a workspace's (`$<name>/`), the instance is the folder above it, so `atelier start` in an app's folder serves the folder that holds the app. Its [`atelier.config.json`](docs/README.md#configuration--discovery) is the source of truth (which modules run, which chrome, port, auth, …); environment variables override it at startup. Want a second instance? Run a second folder — or the same folder with different startup config (e.g. a different `PORT` and `auth`).

You'll see an "add a chrome" screen until you install a chrome module — the shell ships no chrome and has no built-in theme. Write or install one (a global-workspace folder exporting `meta = { isChrome: true, hidden: true }` and a `chrome` function) and point your config's `defaultChrome` at it. See [Modules → the chrome](docs/MODULES.md#special-module-the-chrome).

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

Reload — it appears in the rail. A folder with a `frontend.jsx` is the whole requirement. Add a `backend.js` for an API:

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

The full contract — `ctx`, the real-time WebSocket, `ctx.module(id)` slots, hot-reload teardown, the chrome slot, `@atelier/kit`, workspaces, and `atelier.config.json` — is in the [documentation](#documentation).

## Each module apart: a process, a frame, a declaration

`atelier start` (or a bare `atelier`) runs the instance in this folder (run in a module's folder, the folder above it). For each module it starts the backend as its own node process, builds the frontend, and serves the chrome, which shows every module in a frame on its own origin. Saving a file rebuilds and reloads that module alone. A module that crashes or loops takes down its own process and nothing else.

- **A process per backend.** Every `backend.js` runs in its own node process. A crash or a loop ends that process: one line in the log, the module's lane answers 500 with the error, a fresh process after 1 s, 2 s, 4 s … at most 30 s. The others keep running. Modules share no memory.
- **A frame on its own origin.** Every module is shown in an iframe on `http://<id>.localhost:<port>`, where the shell serves that module and nothing of itself. The module cannot read the page, the sidebar or another module. A small bridge carries the route, the title, the theme, ⌘K, Esc and "dim for a modal".
- **module.json.** The module's declaration: `name`, `icon`, `group`, `color`, `primary`, `release`, `agent`. Unknown keys are ignored and reported. Without one, a module runs on its frontend's `meta`.
- **ctx.caller.** Who is calling, as verified before the request reached the module; `null` on an ungated instance.
- **Hosted.** The `hosted` setting names a file a host gives: who the person is (`person(req)`), where the sidebar comes from (`sidebar(req, person)`), and the trust in its `X-Atelier-Caller` header. Without it, a plain instance.

Details: [Modules](docs/MODULES.md), [settings](docs/README.md#settings).

## The identity

Under a host, the shell wears one identity: a midnight ground, paper text, a Garamond voice, gold for the one thing that is alive. It has one owner, the chrome: `bdi-chrome` in the collection `BDI-FLEET/atelier-modules`, whose `styles.css` writes the faces over its own `fonts/`, the colours, and light and dark. The shell writes no face and no colour of its own; it serves the chrome's stylesheet and, for every `url(fonts/<file>)` in it, the font: to the page at `/modules/<chrome>/fonts/<file>` (to anyone for the sign-in page), and to a module's frame at `/_frame/fonts/<file>` (kept a year: a file's name carries its version).

The names the pages refer to are a contract between the pages and the chrome:

- **Faces.** `--font-sans`, `--font-serif`, `--font-mono`.
- **Tokens.** `--ink`, `--panel`, `--sheet`, `--paper`, `--muted`, `--caps`, `--live`, `--live-bright`, `--line`, `--edge`.
- **The chrome's colours.** `--color-zinc-50` to `--color-zinc-950`, and `--color-lime-400` and `--color-lime-500`, both `--live`.

## Signing in to a host

The CLI can sign you in to a host — a server that runs Atelier apps for other people, each on a computer of its own — through its portal, the host's web page where a person signs in. What `atelier login --host <url> --no-browser` prints is in [A first session on a host](#a-first-session-on-a-host), step 2. Without `--no-browser` the CLI opens the portal's /activate page in this machine's browser with the code in the link, and its sentence says `approve it in the browser that just opened`, with the link under `Browser didn't open? Use the link below (c to copy)`; you approve it there, where you are signed in (or sign in first), and the waiting command ends `signed in as <you>`. A terminal also draws a horse in block characters and a spinner; `--plain`, and any output that is no terminal, prints the words alone. Ctrl-C stops waiting (exit 130).

The page names what is asking ("The atelier CLI on a laptop wants to act as you"). The code is single-use and lives ten minutes. In dev you can also sign in with your number: the host sends a code from the agent's number, in a chat where no model answers.

```sh
atelier login +15555550100       # dev: a code is sent to the number; type it at the code: prompt of that same run
atelier whoami                   # acting as Alex · at https://atelier.example
atelier whoami --grants          # and what you may do, in words
atelier logout                   # end the session on the host and forget it here
```

**Which host a verb acts on.**

1. A verb that acts on one app, `push`, `releases`, `catalog add` and the maintain verbs (`logs`, `ps`, `restart`, `run`, `config`, `data`), acts on the host its remote's address names (the remote `atelier`, or the one named). These take no `--host`, and `ATELIER_HOST` does not change it: to act on another host, point the remote there. Inside a sandbox the computer pushes to its own host, whatever the address says ([Inside a sandbox](#inside-a-sandbox)).
2. Every other verb that asks a host takes `--host <url>` for that call;
3. else `ATELIER_HOST`;
4. else the host the remote `atelier` of the module folder you run it in names;
5. else the host of the one login this machine holds: after `atelier login --host <url>`, every verb acts there without being told;
6. signed in at several hosts with none of these choosing one, it names them and asks you to choose (exit 2), before anything is asked;
7. signed in nowhere, it is `http://127.0.0.1:4350`, a host run in development on this machine, not one you named.

`create` and `clone` write the host they used into the remote they set, so `push` in that folder goes there by rule 1. The session is kept in `~/.config/atelier/credentials`, one entry per host, readable by you alone, and is never printed. Signing in says who you are and grants nothing: what you may do is the grants `whoami --grants` lists.

## Attaching to a workspace

`atelier attach` opens a terminal into a workspace on a computer, through the host, with your login: the workspace's shell, kept by the computer whether anyone is attached or not. You never have a user on that machine; what you can reach from it is what the workspace can reach.

```sh
atelier attach                   # the remote computer's main
atelier attach k1                # a bare name is a computer: k1/main
atelier attach /pair             # a leading slash: a workspace on the remote
atelier attach k1/main --watch   # the full path always works; --watch: see the screen, your keys are not sent
```

The remote is the one `atelier remote <computer>` set on the module folder you are in (its git remote `atelier`, on the host you are talking to). Outside a module folder, with one computer, that one; with several, the CLI does not pick: it names them and asks you to name one or set the remote. A computer is named by the word `atelier computers` prints, or by the host's own name for it (`k1`).

```
attached · k1/main · also here: Sam
~ $ git -C repos/billing-api status
[Sam] ~ $ npm test -- invoice
…
detached · the workspace keeps running · handover written
```

The host checks that you may sit in that workspace — you are a member of the chat it serves — (or watch it). Several people may be attached at once: everyone sees the same screen and may type, every line typed is on the host's record with its author, and a line someone else started typing shows their name in front of it. `Ctrl-]` detaches; the shell and everything in it stay, and the next attach finds them. The last one out of the workspace (its shell or its agent's session) leaves a handover for the primary agent (else: "others still here"). `exit` (or `Ctrl-D`) ends the shell itself: you are detached, and the next attach starts a new one.

`atelier agent attach` puts your terminal in front of one agent instead of the shell: its live session, kept open by the computer whether anyone is attached.

```sh
atelier agent attach                   # the remote computer's main: you type into its session
atelier agent attach k1/main --watch   # see the screen; your keys are not sent
```

```
attached · k1/main · also here: nobody · typing to the agent
…
detached · the workspace keeps running · handover written
```

Talk and attach are one right: you type into the agent's session, as into the shell (ask it why it said what it said). The agent types the chat's messages into the same input, so your keys go through it: while it types one, your keys wait a moment; while you type (a key in the last 3 seconds), it waits for you, and it never clears what you typed. What the agent says to your line stays on its screen; it is never a reply in the chat. Every line is on the host's record with its author, and a line someone else typed shows their name. `--watch`: the screen only. The footer, `Ctrl-]` and the handover are as for `attach`.

Both verbs exit as every verb does ([Exit codes](#exit-codes-and-where-each-line-prints)); their 4 names the line you would need, built from the name you typed: the same answer for a workspace that is not yours and one that does not exist.

## Computers

Behind a host an app lives on a computer: the one behind every chat, a team's, and your own. `atelier computers` lists the computers you hold a grant on, and under each the apps on it you may see, by label and name, marked where you look after one (what it prints: [A first session on a host](#a-first-session-on-a-host), step 3); it is the list to pick from for a remote and for `clone`. Your own computer, the one the host marks as yours alone (`kind: own` in its answer, `your own` in the list), is the computer of your own 1:1: `atelier create` points a new app at it, and `atelier install` puts a catalog app on it.

```
$ atelier remote alex-sam
remote → alex-sam · workspaces: main
```

`atelier remote <computer>` points this module at an app on that computer. The app's name is module.json's `name` (lower case, dashes), else the folder's. The remote is called `atelier` unless `--name` says otherwise, which is how a second environment is added. It is a plain git remote, `<host>/git/<computer>/<module>.git`: `git remote -v` shows where an app lives, `git remote remove` undoes it. Nothing is pushed.

## The catalog

A host may keep a catalog: apps it offers, each one installed as your own copy, with its own data, onto your own computer (the computer of your own 1:1: [Computers](#computers)). An app goes into the catalog as its code alone: nothing of its owner's `data/` travels with it, and each copy installed starts with no data and fills with its person's own. `atelier catalog` lists them, with where your copy of each stands, and under them your offers that wait or were declined; `atelier install <app>` installs one and follows it until it is live; `atelier catalog add`, in an app's folder, offers that app to the catalog.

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
                 failed: the build failed

  your offers
  notes          waits for an operator · 3f9c2a1 · 2026-12-01
  old-board      declined: it shows other people's names

```

Each app is a block: its label first (the word `install` takes), its name and who offered it; what it is for; its newest version, that version's day and, when its offer gave one, `what is new:`; and where your copy stands: `not installed`, `installing` (an install runs on the host now), `installed (version N)` with `version M available` when a newer one is in, or `failed:` and the host's why. Under the apps, `your offers`: each app you offered that waits for an operator (with the commit offered and its day) or was declined (with the operator's sentence). An offer let in is an app in the list.

**Install.** `atelier install <app>` names the app by the first word of its block, its label, written exactly as shown; or by its name, any case, when no other app has that name. Both of these install the same app:

```
$ atelier install journal                    # or: atelier install "day book"
installing journal · version 1 · onto the computer of your own 1:1 …
journal is live · version 1 · in your sidebar on the portal
```

A word that is neither is refused before anything is asked, with the labels it could be: `no app "notes-app" in the catalog · it could be: reading-list, journal, tally, recipes` (exit 1). A copy live already is said and nothing is asked; a copy installing already is followed; a copy whose install failed is installed again. `install` follows the install for five minutes at most; past that it says `the install of journal still runs · atelier catalog shows where it is` (exit 1) and the install goes on on the host. Exit 0 only when the copy is live; 1 also for an install that failed (`the install of journal failed: <why>`) and a host that keeps no catalog (`this host has no catalog`). The `installing …` line goes to stderr, the `is live` line to stdout.

**Offer an app.** In the app's folder, `atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]` offers the app the remote (default `atelier`) names, at the commit named or else the one live as it is offered. `--description` is what the app is for, a sentence or two people read under its name; it is owed at an app's first offer. `--note` is what is new in this version; the catalog shows it on the version line as `what is new: …`. Only the person who looks after an app offers it.

```
$ cd notes
$ atelier catalog add --description "Notes kept per chat." --note "Sorted by day."
notes is offered at 3f9c2a1 and waits for an operator · atelier catalog shows where it stands
```

The host either puts it in the catalog at once (`notes is in the catalog at version 2 · 3f9c2a1`) or keeps it for an operator; both exit 0, and `catalog add` follows nothing. The operator lets it in (it becomes an app of the list) or declines it with a sentence, which `atelier catalog` then shows under `your offers` (`declined: …`). No verb yet removes a copy or moves it to a newer version: no host answers those. The routes: [docs/CLI.md](docs/CLI.md#the-catalog).

## Deploying

An app gets to its computer by `atelier push`, which is a git push whose answer is printed in your terminal. The first time, `atelier create` makes the module and points it at your own computer; the whole first session, with what each command prints, is [A first session on a host](#a-first-session-on-a-host).

`create [name]` makes the folder `name/` (or, without a name, takes this folder, the app named as its module.json names it, else after the folder, as `atelier remote` names it) with a module.json, the hello module, a `.gitignore` for `data/` and `node_modules/`, a repository and its first commit. Signed in, it sets the remote `atelier` to your own computer; not signed in, it says so (`app folder reading-list/ made · not signed in at <host> · atelier login, then atelier remote <computer>`, exit 0) and the folder is made all the same. Inside a sandbox it sets the remote to the computer the sandbox runs on ([Inside a sandbox](#inside-a-sandbox)). Nothing is made on the host: the app is made there by its first push.

`push [remote] [commit]` takes the remote as a plain argument, as git push does, and uses the remote named `atelier` when none is given; the commit is HEAD unless named. It pushes a commit, never your working files: commit a change before you push it. Before anything goes it prints one line: the app and the commit, the computer and the host, and `· live now <commit>` when the host's record says what is live there. `--dry-run` prints that line and stops (exit 0): nothing is asked of the host but its record, nothing is pushed. The host gives the CLI a token for this one push, this one module, five minutes; git pushes with it, and the host builds, backs up the data, runs the release script and switches before it accepts. Everything it prints reaches your terminal as it happens, each line marked `remote:`. A refused push never touched the running app. Going back is a push of an older commit: `atelier push atelier 81d07e4`. A commit live already: `reading-list @ 9c04e1f is live already` (exit 0).

**A push carries the app's code, never its data.** What the app stored while people used it lives in its `data/` folder, which `create` and `clone` keep out of the repository, so a new version runs over the data the app already has on its computer and going back to an older commit leaves that data as it is. Data moves only when you say so: `atelier data pull` copies the live `data/` down into this folder, `atelier data push` replaces the live one with this folder's ([Looking after a live app](#looking-after-a-live-app)). What an app needs in order to start (a template, a list of categories) is part of its code, in a folder of another name: a file kept in `data/` is not there on anyone else's computer.

No folder name is reserved for that. A folder committed with the code goes with every push, but for two that never do: `data/`, the app's data, and `node_modules/`; the `.gitignore` that `create` and `clone` write keeps both out of the repository. A backend reads the folder by a path relative to its own `backend.js`, which holds on a laptop and on a host's computer alike (`seed/` here is only an example):

```js
// backend.js
import fs from 'node:fs'
const categories = JSON.parse(fs.readFileSync(new URL('./seed/categories.json', import.meta.url), 'utf8'))
```

The app's data is one folder by three names: `data/` in the module folder (where `data pull` puts it), `ctx.dataDir` in the backend, and `ATELIER_DATA` for a command `atelier run` starts beside the app. A backend that wants the starter content in its data copies it into `ctx.dataDir` when that holds nothing yet. Name the folder for who reads it: only the page's files reach a browser (`frontend.jsx`, what it imports by a relative path, and the files under the module's `assets/`), so a file in `assets/` reaches whoever opens the app; any other folder, like `seed/`, stays on the computer, for the backend ([Modules](docs/MODULES.md)).

`releases [-r remote]` is what was live and when, newest first: `9c04e1f · 2026-10-06 14:05 · by Alex · from a laptop · live`, with the restarts, config changes and data pushes between them (`9c04e1f · 2026-10-07 14:20 · config 2 keys set · by Alex · from a laptop`). A push an agent made from a computer reads `by agent · from k1/main`.

`clone <app> [folder] [--computer <label>]` gets the code of an app you may push (your maintain grant, the one `push` needs) from the host's git, never its data, and sets its remote `atelier`, so `push` in the folder pushes back:

```
$ atelier clone reading-list
cloned reading-list at 9c04e1f · remote atelier → alex-sam
$ cd reading-list
```

`<app>` is the app's label: its module.json `name`, lower case, every run of other characters a dash (`Reading List` is `reading-list`). The folder defaults to the label and must not exist or must be empty (exit 2, checked before anything is asked). When two of your computers run an app of that name, the one you maintain is taken, else `--computer <label>` names it (exit 2 until it does). An app that is not there and one you may not maintain get one answer: `the grant is missing: maintain on reading-list` (exit 4). A repository without a `.gitignore` gets one with `data/` and `node_modules/`, left for you to commit. What the CLI asks of the host for `push` and `clone`, and how the token reaches git without being stored anywhere: [docs/CLI.md](docs/CLI.md).

## Looking after a live app

Every other verb that names a remote reaches the live app through the host, which checks on each call that the caller may do it: your maintain grant on that app, the same one `push` needs. From a machine a verb acts on your grant; from inside a sandbox, an agent's, on the sandbox's own grant, and only some verbs work there ([Inside a sandbox](#inside-a-sandbox)). The host's record shows which of them did what. In a module folder they act on its remote `atelier`, as `push` does; `-r <remote>` names another:

```
$ atelier ps
notes · live 9c04e1f · awake since 7 Oct 14:05 (12 min) · pid 4242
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
remote: notes restarted · live 9c04e1f · pid 4311
$ atelier data push
This replaces the live data of notes in computer alex.
  yours:  48 MB
Type the app's name to continue: notes
remote: live data backed up (12 kB) · data replaced (48 MB) · notes restarted
```

`logs [-f] [--since 1h|30m|09:41]` reads the app's log on its computer (its last 2 MB); `-f` keeps streaming until Ctrl-C. `ps` says the live commit, since when it is awake, the last request. `restart` stops and starts it from the same commit; its `data/` stays. `run -- command` runs beside the app: in its released code, with its `data/` (`ATELIER_DATA`) and its config, at most ten minutes. From a terminal (or with `--tty`) it gets a terminal of its own on the computer, the size of yours: a full-screen program draws, every key goes to it as you type it, Ctrl-] leaves; from a pipe or a file (or `--no-tty`), what you type or pipe in goes to its input line by line. `config` lists the keys, each with when and by whom, never a value; `set` and `unset` change them and restart the app. `data pull` copies a consistent snapshot of the live `data/` into this folder (asking before it replaces one; `--yes`), `data push` replaces the live one after a backup (`--confirm <app>` types the name for a script). Restarts, runs, config changes and data pushes go into the host's record, with who and from which machine or chat, and `releases` shows the restarts, config changes and data pushes beside the pushes. Outside a module folder, with no remote to read, they would act on your own instance, which the CLI does not do: they say so and how to name an app (`outside a module folder it would act on your own instance, which this CLI does not do · run it in the app's folder: atelier ps takes its remote atelier, -r <remote> another`, exit 1); given `-r` outside a module folder, `not in a module folder: a git repository with a module.json (atelier create makes one)` (exit 2).

**A secret.** `config set KEY`, the key alone, reads its one value from your input, so it is never in the command's arguments or your shell's history: typed at a terminal, nothing is shown and Enter ends it; piped in, the whole input is the value, its one trailing newline dropped (a value of several lines keeps the others). An empty value is refused (exit 2) and nothing is asked of the host. `KEY=value` on the command line still sets one or several keys at once, the value then in the arguments while it runs and in your history. A key is `A-Z`, digits and `_`; a value at most 4096 characters.

```
$ atelier config set CRM_API_KEY
CRM_API_KEY (typed, not shown):
remote: 1 key set · notes restarted
$ atelier config set CRM_API_KEY < crm-key.txt     # or piped from the command that holds it: … | atelier config set CRM_API_KEY
remote: 1 key set · notes restarted
```

One key at a time reads its value from your input: `config set A B`, or `A` beside `B=value`, is refused (exit 2). The value goes to the computer apart from the op the host records, which keeps the key's name only; the CLI never prints it, not in an error either; and `config` never shows it again, to anyone. The backend reads each key as an environment variable, `process.env.CRM_API_KEY`, from its next start (`set` and `unset` restart it). Inside a sandbox `config set` is refused in every form: `a secret's value is set on the portal by the person who looks after the app, never typed to an agent` (exit 1).

**The live data, down and up.** `data pull` copies a consistent snapshot of the live `data/` (the computer stops the app while it takes it, then starts it again) and puts it in place of this folder's `data/`:

```
$ atelier data pull
This replaces your local data/ (12.0 kB) with the live one. Continue? [y/N] y
remote: snapshot of notes's data/ · 48 MB · notes running again
data/ is the live one now · 48.0 MB
```

The question comes only when this folder has a `data/` with something in it; `--yes` answers it, and with no terminal and no `--yes` the pull stops (exit 2); `n` changes nothing (exit 1). `data push` shows what it replaces, asks for the app's name (`--confirm <app>` gives it for a script; with no terminal and no `--confirm` it stops, exit 2), backs up the live data on the computer, replaces it and restarts the app, as in the example above. That backup is the computer's, beside each push's own: it is kept until two newer backups take its place (every push and every data push makes one), and no verb lists it or puts it back, because the computer has no such op yet (not possible yet). To keep a copy you can put back yourself, `data pull` into a clone of the app first; `data push` from that folder later restores it.

## Agents in a workspace

Inside a workspace one may sit in (the same right as `attach`), `atelier agent [computer][/workspace]` lists its agents, the primary first; `agent new <name> --prompt file` makes one beside it, its prompt held by the computer; `agent primary <name>` names who receives the chat. One session runs per workspace: an agent made beside the primary keeps its prompt, and its session does not start.

`agent new <name> --prompt file --here --description "<one line>"` also gives the agent a folder on this machine, `./<name>/`, holding it as Claude Code defines an agent. `.claude/agents/<name>.md` is its definition: front matter with its `name`, the `description` (and the `model`, given `--model`), then the prompt file byte for byte, which is the agent's own system prompt in place of Claude Code's (a `CLAUDE.md` would only add instructions to Claude Code's own). `.claude/settings.json` holds `{ "agent": "<name>" }`, so `claude` started in the folder is that agent, as is `claude --agent <name>` there. `.atelier-agent.json` names the agent (its id as the host lists it, its name, the host, when), readable by you alone, never your session. Claude Code skips a definition without a description, so `--here` needs one: one line, at most 1024 characters; it and the model are written in the folder alone, never sent to the host. A `./<name>` that is a file or a folder that is not empty is refused before anything is made. `atelier agents` lists every agent the fleet holds as yours, one line each: whether it is the primary of your 1:1 (your own agent, once made askable on the Agents page), where it may be asked from, and its folder when you run it inside or beside one. Which agent a workspace runs is that workspace's: `atelier agent`. `agent new --here` and `atelier agents` are not in a sandbox ([Inside a sandbox](#inside-a-sandbox)).

The agent of your 1:1 knows the agents you make, and may ask them. `agent new` on your own computer (with or without `--here`) shares the agent at once with your own 1:1, the chat that computer serves, as the Agents page shares one: the agent of your 1:1 may ask it, on a message of yours, and its connector (its own sandbox on your computer) holds nothing you did not give it. If that share is refused, the agent stays made, the line says it is not yet askable and `atelier agent share <name>` shares it (exit 1). An agent made on another computer (a room's workspace) is shared with no chat: name one with `agent share`. `atelier agents` says `your 1:1` among where each one may be asked from.

`agent share <name> [<chat>]` and `agent unshare <name> [<chat>]` say who may ask one of your agents: no chat is your own 1:1 (the one its own computer serves); a chat to share with is named as the host offers it, a chat you are in with an agent of its own, by its name or its id; a chat to unshare from is one `atelier agents` lists for it. Shared there already, or not shared there, nothing is asked. `agent rules <name> --prompt file` replaces the prompt the host holds; `agent rm <name>` deletes the agent. The agent is named as `atelier agents` lists it. A folder of it on this machine stays as it is: its definition keeps the prompt it was laid out with. All four are not in a sandbox ([Inside a sandbox](#inside-a-sandbox)).

```
$ atelier agent new reviewer --prompt reviewer.md --here --description "Reads pull requests and says what breaks"
remote: agent alex/main/reviewer · made · held by the fleet · it answers the chat once `agent primary reviewer` names it
agent reviewer · shared with your 1:1: your agent there may ask it
folder ./reviewer/ · .claude/agents/reviewer.md defines it · start it: cd reviewer && claude · or there: claude --agent reviewer
$ atelier agent share reviewer Tesis
agent reviewer · shared with Tesis: the agent there may ask it, on a message of yours
$ atelier agents
  Alex's Bayard   primary of your 1:1 · asked from nowhere
  reviewer        asked from your 1:1, Tesis · folder ./reviewer/
```

## Files

`atelier files push <folder> <computer>:/<path>` copies a folder to a computer's drive, `files pull <computer>:/<path> <folder>` back; only what differs moves, several files at once (each file's pieces in order), and an interrupted copy picks up where it stopped; the first refusal stops the copy and is its error. `files sync <folder> <computer>:/<path> --up | --down | --both` keeps them in step; with `--both` a file changed on both sides keeps the newer one and the other beside it, `notes (agent, 7 Oct 08.31).md`. Push needs files write on that computer, pull files read. Nothing is deleted on either side; there is no `--watch` (run sync from a timer).

```
$ atelier files push ./research alex:/research
comparing … 412 files, 1.8 GB to send
done · 412 files · 6 min 12 s
```

## Adding a module

A module is a git repository. `atelier add <git-url>` clones it into the instance folder (into an instance you run: `atelier install` is the other install, a catalog app onto a host); `atelier update [module]` pulls it, and every module with a remote when none is named. A collection given to `add` or `update` is subscribed to and installed, or brought up to its latest cut; `package`, `publish` and `list` cut, move and list collections ([docs/INSTALL.md](docs/INSTALL.md)).

## Every command

One line per command: what it does, and whether it works inside a sandbox, in the two words [Start here](#start-here) defines, *machine only* (exit 3) and *not in a sandbox* (exit 1), with what to do instead in [Inside a sandbox](#inside-a-sandbox). `atelier <verb> --help` prints a verb's own usage; `atelier help` the list below in short.

| Command | What it does | Inside a sandbox |
|---|---|---|
| `atelier` / `atelier start [--port n]` | runs the instance in this folder, or the folder above a module's or a workspace's ([Quickstart](#quickstart)); port 1844 unless told | not a host verb |
| `atelier <module> [--port n]` | runs one module of this folder alone (`<workspace>/<module>` for a workspace's) | not a host verb |
| `atelier login [--host <url>] [--no-browser] [--plain]` | signs this machine in to a host: approve the code on `<host>/activate` | not for a sandbox: the verbs that work there never read a login |
| `atelier whoami [--grants] [--sessions] [--host <url>]` | who this machine acts as, on which host | machine only (exit 3) |
| `atelier logout [--host <url>]` | ends the session on the host and forgets it here | machine only, but says `not signed in at <host>` and exits 0 |
| `atelier computers [--host <url>]` | the computers you hold a grant on, and under each its apps: label, name, whether you look after it | machine only (exit 3) |
| `atelier create [name] [--host <url>]` | an app folder with its repository and first commit; the remote `atelier` to your own computer | yes: the remote `atelier` to the computer it runs on, whose push makes the app |
| `atelier remote <computer> [--name <remote>] [--host <url>]` | points this module folder at an app on that computer (a git remote) | machine only (exit 3) |
| `atelier clone <app> [folder] [--computer <label>] [--host <url>]` | an app's code from the host's git, never its data, with its remote `atelier` set | not in a sandbox (exit 2): the clone tool, `mcp__atelier__clone` |
| `atelier push [remote] [commit] [--dry-run]` | makes the commit live: says where it goes, then a git push printed as `remote:` lines | yes, through the computer, on the sandbox's grant, a new app too; no `· live now` |
| `atelier releases [-r remote]` | what was live and when: pushes, restarts, config changes, data pushes | machine only (exit 3): `git log` and `atelier ps` instead |
| `atelier logs [-f] [--since t] [-r remote]` | the app's log: its output, its requests, the runtime's lines | yes, through the computer |
| `atelier ps [-r remote]` | the live commit, since when it is awake, the last request | yes, through the computer |
| `atelier restart [-r remote]` | stops and starts the app from the same commit | yes, through the computer |
| `atelier run [-r remote] [--tty \| --no-tty] -- command` | a command beside the live app, with its `data/` and config, at most ten minutes | yes, through the computer; no input, no terminal |
| `atelier config [set KEY=value… \| set KEY \| unset KEY…] [-r remote]` | the app's settings and secrets, listed by name; `set KEY` reads the value from your input; `set` and `unset` restart it | list and `unset` yes; `set`, every form, not in a sandbox (exit 1): a person sets a value on the portal |
| `atelier data pull [-r remote] [--yes]` | the live `data/` down into this folder, in place of its own | yes, through the computer |
| `atelier data push [-r remote] [--confirm <app>]` | this folder's `data/` in place of the live one, after a backup | yes, through the computer (`--confirm` with no terminal) |
| `atelier attach [computer][/workspace] [--watch]` | a terminal into a workspace's shell, through the host | machine only (exit 3) |
| `atelier agent [computer][/workspace]` | the agents of a workspace, the primary first | yes, its own workspace only (a target: exit 2) |
| `atelier agent new <name> [--prompt file] [--here --description line [--model m]]` | makes an agent in a workspace; `--here` also lays out its folder on this machine | yes without `--here`, not shared with anybody's 1:1; `--here` not in a sandbox (exit 1) |
| `atelier agent primary <name>` | names the agent that receives the workspace's chat | yes, its own workspace only |
| `atelier agent share <name> [<chat>]` | lets a chat (your own 1:1 when none is named) ask one of your agents | not in a sandbox (exit 1) |
| `atelier agent unshare <name> [<chat>]` | stops a chat asking it | not in a sandbox (exit 1) |
| `atelier agent rules <name> --prompt file` | replaces the prompt the host holds for it | not in a sandbox (exit 1) |
| `atelier agent rm <name>` | deletes the agent | not in a sandbox (exit 1) |
| `atelier agents [--host <url>]` | every agent you have: your 1:1's primary or not, asked from where, its folder here | not in a sandbox (exit 1) |
| `atelier agent attach [computer][/workspace] [--watch]` | your terminal in front of an agent's live session | machine only (exit 3) |
| `atelier files push <folder> <computer>:/<path>` | copies a folder to a computer's drive, only what differs | not in a sandbox (exit 1): the drive is the sandbox's `files/` |
| `atelier files pull <computer>:/<path> <folder>` | copies it back | not in a sandbox (exit 1) |
| `atelier files sync <folder> <computer>:/<path> --up \| --down \| --both` | keeps the two in step | not in a sandbox (exit 1) |
| `atelier artifacts adopt <computer>:/<path>` | the artifacts moved onto a computer's drive become its chat's | not in a sandbox (exit 1) |
| `atelier apps adopt <computer>:/<path>` | the apps moved onto a computer's drive become its apps | not in a sandbox (exit 1) |
| `atelier memory adopt <computer>:/<path>` | what an agent kept between sessions, moved onto a computer's drive, becomes its agent's | not in a sandbox (exit 1) |
| `atelier catalog [--host <url>]` | the host's catalog: the apps you may install, where your copy of each stands, your offers | not in a sandbox (exit 1): a person on a machine |
| `atelier catalog add [-r remote] [--description <text>] [--note <text>] [commit]` | offers this app to the catalog | not in a sandbox (exit 1): a person on a machine |
| `atelier install <app> [--host <url>]` | an app of the catalog as your own copy on your own computer, followed until live | not in a sandbox (exit 1): a person on a machine |
| `atelier add <source>` | puts a module or a collection into the instance you run | not a host verb |
| `atelier update [module]` | pulls a module, every module with a remote when none is named; a collection to its latest cut | not a host verb |
| `atelier package <module>` | cuts a checked snapshot of a module into a collection | not a host verb |
| `atelier publish <collection>` | moves a collection where others can add it from | not a host verb |
| `atelier list` | your collections and what they offer | not a host verb |
| `atelier help` | the list of verbs (also `--help`, `-h`) | yes |

## Inside a sandbox

A computer on a host runs an agent's programs in a sandbox, with `ATELIER_SOCKET` (the computer's socket) and `ATELIER_SANDBOX` (which sandbox it is) in their environment. A sandbox holds no session and never sees a token. The verbs that work there ask the computer over the socket, and the computer asks the host on the sandbox's own maintain grant, granted and revoked apart from any person's; the host's record names the agent (`releases` shows `by agent · from k1/main`). So an agent in a sandbox and a person on a machine do not hold the same rights or reach the same verbs:

- **Through the computer, on the sandbox's grant:** `push` (its first line has no `· live now`: there is no session to read the record with; the `remote:` lines and the exit codes are as on a machine); `logs`, `ps`, `restart`; `run` (the command gets no input and no terminal); `config` and `config unset`; `data pull` and `data push` (the snapshot passes as a file in your folder); `agent`, `agent new <name>` and `agent primary <name>` on the workspace the sandbox is in (naming another is refused, exit 2), and `agent new` there shares the agent with no chat. The computer answers them only for the apps it runs itself ([docs/CLI.md](docs/CLI.md#the-maintain-verbs-the-agents-and-the-files)). A refusal on the socket exits by its status, as the host's does.
- **Which host.** The computer reads the remote's two words, `<computer>/<app>`, and pushes to the host it runs under, never the address the remote names; the computer word must be its own (another: `from a sandbox, only the apps of this computer (<token>) for now`, exit 1). So a push's first line says `→ k1 at http://atelier`: that address is the form `create` and the clone tool write, and nothing reads it.
- **Machine only:** `whoami`, `computers`, `remote`, `releases`, `attach` and `agent attach` answer `not signed in at <host> · atelier login` (exit 3); `logout` says `not signed in at <host>` (exit 0). The verbs that work in a sandbox never read a login there, so signing a sandbox in gives them nothing. In place of `releases`: `git log` in the app's folder lists the commits to go back to, `atelier ps` says which one is live, and going back is `atelier push atelier <commit>`. In place of `computers` and `remote`: `create` finds the computer itself.
- **Not in a sandbox, refused at once with nothing asked, and what instead:**
  - `clone` (exit 2: `inside a sandbox the clone tool clones an app: the computer holds the token`): the agent's clone tool, `mcp__atelier__clone`, called with the app's label, `{ "module": "reading-list" }`, puts the app's code at `~/files/apps/reading-list`, at the commit live now, with its remote `atelier` set. It clones an app of this computer that is in the chat's sidebar, or one the sandbox looks after, and only the chat's primary agent calls it. To push it after, the sandbox must look after the app: the `maintain` tool, `mcp__atelier__maintain`, on the word of a person's message in the chat.
  - `catalog`, `catalog add` and `install` (exit 1: `inside a sandbox there is no session: the catalog is a machine's`): a person signed in on a machine does these.
  - `files`, `artifacts adopt`, `apps adopt` and `memory adopt` (exit 1: `inside a sandbox the drive is its files/: …`): the sandbox's own `files/` is that drive, read and written as any folder.
  - `agents`, `agent share`, `agent unshare`, `agent rules`, `agent rm` and `agent new --here` (exit 1): a person signed in on a machine does these.
  - `config set`, every form (exit 1: `a secret's value is set on the portal by the person who looks after the app, never typed to an agent`): that person sets it on the portal.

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

To try it before the push, `atelier start --port 4410` in the app's folder serves the folder that holds it, so the app is at `http://tally.localhost:4410/global/tally` and its routes under `http://127.0.0.1:4410/api/global/tally/`; it runs until it is stopped (Ctrl-C, or its process ended), so an agent starts it in the background and stops it after. The first push is the computer's to accept, and it accepts only: from the primary agent of the chat the computer serves (any other: `only a chat's primary agent pushes`); from a git repository under the sandbox's home (`~/files/apps/<app>` is where the computer looks for one by its name); for an app whose label is a new app's, lower-case letters, digits and dashes, at most 40, not the name of a page of the portal. Once live, the sandbox looks after the app and it is in the sidebar of the chat the computer serves. A `create` that cannot ask the computer makes the folder and says why no remote is set (exit 0).

## Exit codes and where each line prints

Every verb ends with one of these, so a script or an agent can act on the code alone:

| Exit | Means | Where a verb differs |
|---|---|---|
| 0 | done | `push`: the host's last `----->` line said `live: <app> @ <the commit pushed>`, or that commit was live already. `install`: the copy is live. `create` and `logout` not signed in, and `create` in a sandbox whose computer cannot be asked: 0, the line says so. `catalog add`: the offer is in, or waits for an operator. |
| 1 | the host refused, the work failed, or the host cannot be reached | A push the host refused leaves the live app as it was. `run`: the command exited non-zero (its code is printed). `install`: also no such app, an install that failed, and one still running after five minutes (it goes on on the host). `catalog`, `catalog add`, `install`: a host with no catalog. `agent new`: the agent was made, but sharing it with your 1:1 or laying out its folder failed (the line says what is not done). `data pull` answered no; `data push` given the wrong name. `logs`, `ps`, `restart`, `run`, `config`, `data` outside a module folder with no `-r`. A verb that is *not in a sandbox*, refused in one (`clone` exits 2). |
| 2 | written wrongly | Also: `push`, `releases`, `remote` and `catalog add` outside a module folder, and any verb given `-r` outside one; a remote not set; signed in at several hosts with none chosen; `clone` into a folder that exists, of an app two of your computers run, or inside a sandbox; `data pull` over a `data/` with no terminal and no `--yes`; `data push` with no terminal and no `--confirm`, or with no `data/`; `create <name>` when `<name>/` exists; a word that is no verb. |
| 3 | not signed in at that host | No session for that host on this machine (nothing is asked of it then), or one the host no longer takes: `atelier login --host <url>`. A *machine only* verb in a sandbox. |
| 4 | signed in, the grant is missing | The host's sentence names the grant (`the grant is missing: maintain on reading-list`), never who else holds what; the same answer for an app or a computer that is not there. |
| 130 | stopped by Ctrl-C | Also Ctrl-] in `run`. |

Where each line goes:

- **stdout:** what a verb answers: `push`'s first line and its last (`in your sidebar on the portal`), the lines of `create`, `clone`, `remote`, `whoami`, `computers`, `releases`, `catalog`, `agents`; `install`'s `… is live` line; `data pull`'s `data/ is the live one now`; and the app's own output that `run`, `logs` and `ps` pass on from the computer.
- **stderr:** every refusal and failure, as `atelier <verb>: <sentence>` between two blank lines; every `remote:` line (the computer's own words, and in a push the host's lines and git's own, `To …` and the branch line); `install`'s `installing …` line; `data push`'s `This replaces …` lines and both `data` questions.
- **One exception:** `login`, once it shows the code, ends its `waiting …` line on stdout, a refusal too (`waiting … the code expired; run atelier login again`, exit 1).

## Documentation

The documentation (a chrome may also surface these pages in-app):

- **[docs/README.md](docs/README.md)** — **Atelier**: running an instance, what lives in `atelier/`, and `atelier.config.json`.
- **[docs/INSTALL.md](docs/INSTALL.md)** — **Install**: creating an instance, collections and the sharing verbs (`package` / `publish` / `add` / `list`), the shipping convention.
- **[docs/MODULES.md](docs/MODULES.md)** — **Modules**: module shape, `ctx`, real-time (`self`/`broadcast`), hot-reload, cross-module slots, sidecar servers — plus the special modules (the **chrome** + `@atelier/kit`).
- **[docs/RECIPES.md](docs/RECIPES.md)** — **Recipes**: proven shapes for links, sidecars, live data and sidecar ports.
- **[docs/WORKSPACES.md](docs/WORKSPACES.md)** — **Workspaces**: the multi-tenant model (`global` + `$<ws>/`), the `qualifiedId`, rail and picker.
- **[docs/AUTH.md](docs/AUTH.md)** — **Auth**: the auth-module slot, the `user`/`defaultUser` contract, request + WebSocket gating, takeover render.
- **[docs/CLI.md](docs/CLI.md)** — **The CLI and the host**: what `computers`, `remote`, `create`, `push`, `clone`, `releases`, `catalog`, `catalog add`, `install`, the maintain verbs (`logs`, `ps`, `restart`, `run`, `config`, `data`), `agent`, `agents`, `files` and the `adopt` verbs ask of a host, the push token, inside a sandbox.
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
