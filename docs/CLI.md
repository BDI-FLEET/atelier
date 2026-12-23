# The CLI and the host: the receiver contract

What `atelier computers` (computers.js), `atelier remote` (remote.js), `atelier create` (create.js), `atelier push` (push.js),
`atelier clone` (clone.js), `atelier releases` (releases.js), `atelier catalog` and `atelier install` (catalog.js, install.js,
with catalog-host.js), `atelier agents` (agents.js) and `atelier agent share`, `unshare`, `rules` and `rm`
(agent-manage.js, with agent-host.js) ask of a host, and (below, *The maintain verbs, the agents and the
files*) `logs` (logs.js), `ps` (ps.js), `restart` (restart.js), `run` (run.js), `config` (config.js), `data` (data.js), `agent`
(agent.js), `files` (files.js), `artifacts adopt` (artifacts.js), `apps adopt` (apps.js) and `memory adopt` (memory.js), each through ops.js. The CLI
is coded against exactly this; the host's receiver (the hook of the host's git) answers it. Every call but the git push carries the
session header the other verbs send, `Authorization: Session <session>`, from `~/.config/atelier/credentials` for that
host. A verb that reads the app from the module folder's remote (`push`, `releases`, the maintain verbs) asks the host the
remote names; every other verb asks the host one rule picks (session.js `resolveHost`): `--host`, else `ATELIER_HOST`,
else the host the module folder's remote `atelier` names, else the host of the one login the machine holds; with logins at
several hosts and none chosen it names them and exits 2 before anything is asked; with none, `http://127.0.0.1:4350`. The
verbs that work only through this computer's line (`ssh`, `ssh-proxy`, `ssh-config`, `ask`, `tell`) take `--host`, else
`ATELIER_HOST`, else the one host whose run of `atelier connect` holds the sealed line now (connect-state.js `lineHost`),
the logins playing no part: several, it names them and exits 2; none, its own sentence that no run holds the line, exit 1.

## The contract

- `GET /api/computers` (session header) → `{ computers: [{ id, label, kind: 'chat'|'own'|'room'|'project', computer, chat, line, modules }] }` — the person's computers: `alex-sam` (a chat with one other), `alex` (own), `example-co` (shared with a team; `kind` is the host's word for it). `label` is the short name used in remotes; `id` the computer's token, `computer` its id (`computer:<token>`), the one an agent's `computer` in `/api/agents` names; `chat` the chat it serves, for the `own` one the person's own 1:1, which the agent verbs say as `your 1:1`. `company` the company it belongs to and `members` who is in its chat, by which, with `GET /api/companies` (`{ companies: [{ id, … }] }`, those the person is a member of), `atelier computers` marks the rooms that take `atelier ssh`. `modules` the apps it runs that the person may see: a count, or `[{ module, name, label, maintain }]` (`module` the app's id, `name` its shown name, `label` the word `clone` and a remote take, `maintain` whether the person looks after it), which `atelier computers` prints under the computer, one line an app: its label, its name, and `you look after it` when `maintain` is true.
- `GET /api/agents` (session header) → `{ agents: [{ id, name, computer, computerName, exposures: [{ to, name, mode, also, draft }], primary?, rules, version, … }], choices: { chats: [{ id, name }], … } }` — every agent the person has, and `choices.chats` the chats one may be shared with (those the person is in with an agent of their own, never their own 1:1). `primary` marks the person's own 1:1's primary made askable (not the agent `agent primary` names in a workspace). `atelier agents` prints each one's `name`, `primary`, and the `name` of each exposure (where it may be asked from; the one whose `to` is the chat the person's `own` computer serves as `your 1:1`), never its `rules`; the agent verbs name the computer an agent lives on by the `label` of the `/api/computers` row whose `computer` is the agent's (its `computerName` is the computer's token); `atelier agent new --here` reads the `id` of the agent it just made here, by its name (one name per person), as the op does not answer it. `--here` sends the host nothing more than `agent new` does: its `--description` and `--model` are written in the agent's definition on this machine alone (`./<name>/.claude/agents/<name>.md`, the agent as Claude Code defines one), as the host keeps neither.
- `POST /api/agents/<id>/share { to }` (session header) → `201`, `POST /api/agents/<id>/unshare { to }` → `200`: the line `<agent>#ask@<to>` written or crossed out on the person's word, the routes of the Agents page. The CLI sends `to` alone, so a share is on the owner's word (`mode` the host's default, `on my word`) and its connector holds nothing (no `holds`); it never shares where the agent is asked from already, nor unshares where it is not, as a share with no `holds` would cross out what the connector held. `agent new` asks the share for the agent it made, `to` the chat of the `own` computer it lives on (the computer whose `computer` is the agent's); `agent share` and `agent unshare` with no chat the same, a chat by its `choices.chats` name (share) or its exposure's (unshare), or its id. `403 { refused }` the kernel's refusal, said as it is (exit 4).
- `POST /api/agents/<id>/rules { rules }` → `200 { version }` (`400 { refused }` an empty prompt or one past the host's limit), `POST /api/agents/<id>/delete` → `200`, for `agent rules` and `agent rm`; an agent that is not the person's `404`. `<id>` is the agent's id as the list answers it, URL-encoded.
- `POST /api/push/token { computer, module }` (session header) → `201 { token, expires, url }` where `url` is the git remote URL to push to (e.g. `http://127.0.0.1:4350/git/<computer>/<module>.git`); the token is good for one push, one module, five minutes. `403 { error }` when the grant (maintain) is missing — the error names the grant. `401` not signed in. A module the computer does not run is made by its first push: the token is minted for a member of a chat that computer serves, the receiver creates the repository and reads the module's name from the pushed `module.json`, and once live the pusher maintains it and it is in the sidebar of the computer's chat; the CLI does nothing different (`atelier create` → `atelier push`).
- The git push goes to `url` over HTTP with the token as the password (user `atelier`), passed WITHOUT touching the user's git credential store, by a one-off `GIT_ASKPASS` helper (below) that never writes the token to disk or to the shell history. The receiver's hook prints its lines on git's sideband; git shows them as `remote: …`; the CLI passes git's output through unchanged (so `remote: -----> …` appears as the receiver printed it) and maps the result to the exit codes: 0 when git succeeded AND the last remote line is `-----> live: <module> @ <commit>`; 1 otherwise (the receiver refuses by exiting non-zero in the hook, nothing half-done); the CLI adds one final line of its own: `in your sidebar on the portal` on success, or nothing.
- `POST /api/clone/token { computer, module }` (session header) → `201 { token, expires, url }`, the push token's read side for `atelier clone`: the same `url`, read with git's `git-upload-pack` on the token as the password (user `atelier`); the token is good for one app, five minutes, as many requests as a clone or a fetch makes, and the receiver checks the grant again at each. Minted on the same grant as a push token (maintain); `403 { error }` names it, `401` not signed in. No first clone: an app the computer does not run is just missing.
- `GET /_atelier/cli/atelier.tgz` (session header, or the portal's own cookie in a browser) → `200` the host's own copy of this package, packed from the Atelier its computers run: `application/gzip`, saved as `atelier.tgz`, which `npm install -g` installs. `GET /_atelier/cli/version` (the same) → `200 { version, commit }`, that copy's version and the commit it was packed from: two copies can carry one version, never one commit. Both are answered by the shell behind the host, not by a route of the portal, under the shell's own first word `_atelier`, which no workspace, company or app can take (a label never begins with `_`). Not signed in: `401 not signed in`, as every path of the shell's own. One GET more opens the package file with no session: one the host's file opens by its `cliTicket(req)`, a ticket the host made in its address (the portal's install line, `GET /_atelier/cli/atelier.tgz?ticket=<ticket>`, which `npm install -g` fetches as it fetches any tarball address); the same 401 to a ticket the host says no to, and never the version, a HEAD or any other path by a ticket. A host that holds no copy answers both `404 this host holds no copy of the atelier command`. Beside the package file, `GET /_atelier/cli/atelier-connect.tgz` (the same, and by a ticket the same way) → `200` the package a person's own computer runs atelier from (the Atelier app carries it unpacked, the installers fetch it), where the host keeps one: every file the verbs that sign this computer in, connect it and work with a host reach through their imports (`login`, `whoami`, `logout`, `connect`, `ask`, `tell`, `ssh-proxy`, `ssh`, `ssh-config`, and `computers`, `create`, `remote`, `clone`, `push`, `releases`, `logs`, `ps`, `restart`, `run`, `config`, `data`, `attach`, `agent`, `agents`, `files`, `artifacts`, `apps`, `memory`, `catalog`, `install`), `cli.js`, a package.json of its own and `ws` inside it under `node_modules`, so a computer installs it by unpacking it beside a node of its own, with no npm and nothing fetched (`connect-package.js`, run as `node connect-package.js <folder>` in a tree whose dependencies are installed; a carried file that imports any other package stops it). It holds nothing that runs or builds an instance: its `atelier help` and `atelier --verbs` list those verbs alone; a bare `atelier`, `start`, `add`, `update`, `package`, `publish` and `list` each say `atelier: this copy of atelier works with a host from this computer and runs no instance on it` (exit 2), and any other word `"<word>" is not a verb of this copy of atelier` with its usage (exit 2). Its verbs that act as you at a host use `atelier login`'s sign-in, as in any copy: `atelier login --host <url>` once on that computer. A host that keeps none answers it `404 this host holds no copy of the atelier command`.
- `GET /api/releases?computer=&module=` (session header) → `{ releases: [{ commit, at, by, from, live, op?, what? }] }` for `atelier releases` (`from`: the machine or the computer/sandbox it was pushed from), and for the line `atelier push` says before it pushes: the push entry with `live: true` is the commit live now. A push reads it and goes on whatever it answers. An entry with `op` is not a push but a restart, a config change, a data push or a data restore from the host's record: `what` its words (`config 2 keys set`, `data restore <id> (48.0 MB)`), `commit` the one live then.

## What the CLI does with it, and what the receiver must know

**The remote.** `atelier remote <computer>` and `atelier create` write an ordinary git remote on the module's repository:
`<host>/git/<computer>/<module>.git`, `<host>` being the host's URL. A push reads the host, the computer and the module
back from it, asks that host for the token with the session kept for that host, and pushes to the `url` the token
answer gives. `<module>` is the app's label as the host makes it (`appLabel` in repo.js): module.json's `name`, lower case, every run
of other characters a dash, at most 40; the folder's name when module.json has none.

**The refspec.** `+<branch or commit>:refs/heads/main`: what is pushed becomes the receiver's `main`, forced, because
going back is a push of an older commit: `atelier push atelier 81d07e4`. The pre-receive hook sees `<old> <new>
refs/heads/main` and decides; a refused push leaves `main` where it was.

**How the token reaches git (the one picked).** A one-off `GIT_ASKPASS` helper that holds no token: a 0700 script in a 0700 temp folder
that answers `atelier` when git asks for a username and prints `$ATELIER_GIT_TOKEN` when it asks for a password; the
token is in the environment of the git process only, and the folder is deleted when git ends. Next to it,
`-c credential.helper=` empties git's helper list (a system gitconfig may set a system credential helper, and git stores
a password that worked there), and `GIT_TERMINAL_PROMPT=0`. So the token is never in argv (`ps`), a file, the shell history, a
credential store or the output. The push URL carries no user: with `atelier@` in it, git sends an empty password and
never asks the helper.

**So the receiver must challenge.** Git's first request carries no credentials. The receiver answers it with `401` and
`WWW-Authenticate: Basic realm="atelier"`; git then asks the helper and repeats the request with
`Authorization: Basic base64("atelier:<token>")`. A receiver that answers `403` (or a 401 without the header) to the
first request ends the push before git ever asks. Both requests of one push (`info/refs?service=git-receive-pack`, then
`git-receive-pack`) carry the token; "one push" means one receive-pack.

**Refusal bodies.** The CLI prints `error` from a refusal body, and `refused` (what the host's other routes say) when
there is no `error`.

**Before the push, one line.** Once the session is found and before the token is asked for, the CLI prints on stdout
`<module> @ <short commit> → <computer> at <host>`, with ` · live now <short commit>` when the host's record names a live
push. `--dry-run` prints the line and exits 0: no token is asked for and git does not run. Inside a sandbox the line has no
`live now` (there is no session to read the record with).

**The verdict, as built.** Exit 0 when git exits 0 and the last receiver line beginning `----->` reads
`live: <module> @ <hex>`, `<module>` the remote's and `<hex>` a prefix of the commit pushed. Lines after it that do not
begin `----->` are allowed (`remote:        project example-co · runtime awake`), and so is text after the
commit (`live: kb @ 3f9c2ab (was 81d07e4)`). Also exit 0: git says `Everything up-to-date` and the receiver
printed nothing (the commit is `main` already, which only an accepted push makes it). Anything else is 1; when git
succeeded without the live line the CLI says so in one line. `in your sidebar on the portal` is printed on stdout,
unless the receiver printed that line itself.

**The exit codes, every verb:** 0 done · 1 the host refused or the work failed, the host
cannot be reached · 2 written wrongly, no such remote, outside a module folder for a verb that names its remote (`push`,
`releases`, `remote`, `catalog add`, and any verb given `-r`; the maintain verbs given no `-r` exit 1 there, below) · 3 not
signed in at that host (before anything is asked of the host) · 4 signed in, the grant is missing (the host's sentence; `atelier remote` to a computer
not in `/api/computers` says `the grant is missing: maintain on <computer>`, the same for one that does not exist).

**Inside a sandbox.** A program a computer started in a sandbox has `ATELIER_SOCKET` (the computer's
socket) and `ATELIER_SANDBOX` (which sandbox it is) in its environment, and no session and no token. There `atelier push`
asks the computer to push: after the socket's `hello { sandbox, cwd }` (the computer checks that the caller runs in
that sandbox's home or a folder in it, and answers `{ ok, sandbox, computer }`, `computer` its id, `computer:<token>`), one request `push { module, remote, commit }` (the app's label from the remote,
the remote's name, the commit as a full id). The computer reads the commit and the remote's two words from the
checkout the hello named, asks the host for the one-push token on the sandbox's own maintain grant (granted and revoked
apart from any person's), and runs the git push itself with it: the token never reaches the agent, which sees the
remote: lines and nothing else.
The answer streams: one `{ line, id }` per line git printed, as it prints it, then `{ ok: true, code }` (git's exit code),
or `{ refused: '<the host's sentence>', status }` before any git runs. The CLI prints the lines on stderr as git would and
reads the same verdict from them; the exit codes are the host's, from the refusal's status (400 is 2, 401 is 3, 403 is 4,
anything else or no status 1), whatever the sentence says. Nothing of the token is in the CLI's process, its environment or a file in the
sandbox. The receiver records the push as by the sandbox's agent from `<computer>/<sandbox>`, so `atelier releases` shows
`by agent · from k1/main`.

**A new app from inside a sandbox.** The computer reads the remote's two words, `<computer>/<app>`, never its host: it
pushes to the host it was given. The computer word must be its own token, else `from a sandbox, only the apps of this
computer (<token>) for now` (no status: exit 1). An app of that label the computer does not run is a new one: the host
gives the token on the sandbox's own right to make an app on its own computer, which only the primary agent of the chat
the computer serves holds (another sandbox: `only a chat's primary agent pushes`), the label a new app's (lower-case
letters, digits and dashes, at most 40, not the name of a page of the portal); once live, the sandbox maintains the app
and it is in that chat's sidebar. The checkout is a repository under the sandbox's home. So `atelier create` in a
sandbox asks the computer the hello alone, and sets the remote `atelier` to `http://atelier/git/<token>/<app>.git`,
`<token>` the hello's `computer` after `computer:`, the form the computer's own clone writes; its next `atelier push`
makes the app. A hello refused, or a socket that does not answer: the folder is made, no remote is set, and the line
says the computer's sentence (exit 0).

**The clone: a maintainer gets an app's code from the host's git, never its data.** `atelier clone <app> [folder]
[--computer <computer>] [--host <url>]` finds the computer the app runs on in `/api/computers` (the computer whose `modules`
list holds the app's `label`; when two of yours run one, the one you maintain, else `--computer` names it; none: `the
grant is missing: maintain on <app>`, exit 4, the same for an app that is not there and one that is not yours), asks
`POST /api/clone/token` for it and runs `git -c credential.helper= clone -q -o atelier <url> <folder>` (the folder
defaults to the app's label and must not exist, or be empty; checked before anything is asked), the token handed the
way a push hands it: a one-off `GIT_ASKPASS` helper printing `$ATELIER_GIT_TOKEN`, deleted when git ends. Then the
remote `atelier` is set as `atelier remote` sets it (`<host>/git/<computer>/<app>.git`, the host you signed in at), so
`atelier push` from the folder pushes back; a repository without a `.gitignore` gets one with `data/` and
`node_modules/` (left uncommitted). One line: `cloned <app> at <short commit> · remote atelier → <computer>`. The token
is never in argv, the repository's config or the output. Exit codes as above (2 also for a folder that exists, or an
app on two computers with none named). `atelier files pull computer:/apps/<app>` copies the live folder with its
`data/`: the owner's way, never the maintainer's. Inside a sandbox the agent's clone tool clones (the computer holds
the token); `atelier clone` there says so and exits 2.

## The catalog

`atelier catalog` and `atelier catalog add` (catalog.js) and `atelier install` (install.js), with catalog-host.js, read a
host's catalog: the apps the host offers, each installed as the person's own copy, with its own data, onto the computer
of their own 1:1, and the apps people offered to it. A host that keeps a catalog answers these three routes on the
person's session; a host that keeps none answers the read or the offer `404`, and the CLI says `this host has no catalog`
in one line, exit 1, whatever the body says.

- `GET /api/catalog` (session header) → `200 { entries: [{ id, label, name, icon?, description, by, versions: [{ n,
  commit, source, at, note? }] }], installs: [{ module, entry, label, version, commit, computer, state:
  'asked'|'live'|'failed', failure?, why?, at, update?: { version, commit, state: 'asked'|'failed', failure?, why?, at }
  }] }`: the entries the person may install and the installs onto their computers. A failed install, and a failed update
  of a live copy (`update`, the version it was to move the copy to), names what happened by its kind (`failure`, below);
  `why`, the host's own technical sentence, comes only from an older host, which sends no kind. An entry's newest
  version is its highest `n`. Where the person's copy of an entry stands is one install of it (`entry`
  its `id`), as the host's Catalog page reads it: one `live`, else one `asked`, else the last `failed`, the latest by
  `at` of each; none, not installed. Beside them `offers: [{ id, module, label, appName, name, description?, note?,
  commit, at, state: 'waiting'|'accepted'|'declined', why?, entry?, version? }]`, the newest offer of each app the person
  offered, the newest first (absent: none): `module` the app's id, `label` its label and `appName` the name it showed
  people, both as they were when it was offered, `name` who offered it, `commit` the app's commit it offers, `why` the
  operator's sentence for one declined. The CLI names an offer's app by its `label`; an older host sends neither field,
  and the CLI shows the app's id then.
- `POST /api/catalog/offer { computer, app, description?, note?, commit? }` (session header): the app the module
  folder's remote names, by its two words as `GET /api/releases` takes them (`computer` and `app` the remote's computer
  and app), offered to the catalog; `commit` a full commit of the app, absent when none is named (the host keeps the one
  live as it is offered); `description` what the app is for (owed at an app's first offer), `note` what is new. →
  `200 { offer }` with `offer.state` `waiting` (an operator lets it in or declines it), or `200 { offer, entry, version
  }` with `offer.state` `accepted`: in the catalog at once, `entry` as the read shows it, `version.n` its version.
  Refusals in `{ error }`: `400` the body written wrongly; `403` `the grant is missing: maintain on <app>` (an app that is
  not the person's, or not there), or the host's sentence (what the app is for is owed at its first offer; only the person
  who looks after an app offers it); `503` the host's own sentence.
- `POST /api/catalog/install { entry }` (session header), `entry` the entry's `id` → `202 { entry }`: the host installs
  the entry's newest version onto the computer of the person's own 1:1, a computer the CLI never names. The read then
  shows the install `asked`, then `live`, or `failed` with its kind (`why` from an older host).

**The kinds of a failure** are the host's: `build` (the app could not be built on your computer), `backup` (the app's
data could not be backed up first), `pause` (the app could not be paused for the change), `script` (the app's own setup
step failed), `start` (the app did not start on your computer), `cut` (your computer restarted in the middle of it),
`silent` (your computer did not answer in time: the install or the update may still land), `copy` (the app could not be
copied to your computer). The sentences are the CLI's own (catalog-host.js `FAILURE_SAYS`), the same words the host's
Catalog page says; a kind the CLI does not know, or none, is said as one that did not finish, with what holds now.

Refusals of any of them are a sentence (`refused`, or `error`), printed as it is; the exit is the status's, as for every
verb: 400 is 2, 401 is 3, 403 is 4 (the host's sentence: no own 1:1 yet, the catalog cannot be read now, the app cannot
be installed now, the grant is missing, what the app is for is owed, only who looks after an app offers it), anything
else 1 (404 on the install: that app is not in the catalog; 503: the host's machinery did not answer, the install may
have started).

**What the CLI does with it.** `atelier catalog [--host <url>]` prints a block per entry: its label (the word `install`
takes), its name and `by <who>`; the description; the newest version with its day and its note; and where the person's
copy stands: `not installed`, `installing`, `installed (version N)` with `version M available` beside it when the newest
is higher, or a failed install in the page's words: `The install did not finish: <what happened>. Nothing was installed;
you can try again.` (for `silent`: `It may still appear on your computer; if it does not, you can try again.`; no kind
known: `The install did not finish. Nothing was installed; you can try again.`). A failed update of a live copy is said
on its line: `installed (version N) · the update to version M did not finish: <what happened>` (no kind known: `… did
not finish`; for `silent`, `· your copy runs version N unless the update still lands` after it), and `version K
available` beside it when the newest is past M. An older host's `why`, with no kind, is printed as before: `failed:
<why>`, and `the update to version M did not finish: <why>`. Under the entries, when there are any, `your offers`: one line an offer that waits (`waits for an operator`, its short commit and its day) or was declined (`declined: <why>`),
the app by the offer's own label (its id, from an older host that sends none), nothing else asked; one accepted is an entry already. `atelier catalog add [-r remote] [--description <text>] [--note
<text>] [commit]`, in a module folder, the remote (default `atelier`) read as `push` and `releases` read it, the commit
resolved to its full hash in the folder: one line, `<label> is in the catalog at version N · <short commit>`, or
`<app> is offered at <short commit> and waits for an operator · atelier catalog shows where it stands`, exit 0; it
follows nothing. `atelier install <app> [--host <url>]`: `<app>` is an entry's label, or its name
when exactly one entry has that name, case ignored; none or several, exit 1 with the labels it could be, nothing posted.
A copy live already: said in one line, exit 0, nothing posted. An install `asked` already: nothing posted, it is
followed. Else the install is posted and followed: the catalog read again every `CATALOG_ASK_MS` (limits.js) until the
install standing for the entry is another than the one that stood before the post (its `at`) and has settled: `live`,
exit 0 (`<label> is live · version N · in your sidebar on the portal`); `failed`, exit 1, its last line the install's
sentence as `atelier catalog` says it (an older host's: `the install of <label> failed: <why>`). After
`CATALOG_INSTALL_MS` it says the install still runs and that `atelier catalog` shows where it is, exit 1. Both are a
machine's verbs, `catalog add` too: inside a sandbox there is no session, and they say so (exit 1).

No route of a host yet removes an installed copy or moves it to a newer version: the CLI has no verb for either.

**Optional fields the CLI reads.** A computer's `workspaces` (names, or `{ name }`), shown by `atelier remote`
(`main` when absent). A computer's `modules` may be a number or a list: a number is shown as a count, a list app by app.

## The maintain verbs, the agents and the files

Every other verb that names a remote reaches the live app through the host, which checks on each call that the caller
may do it. One shape for all of them, an *op*: the CLI names the app as a push does (the remote's computer and
app), the host checks the grant and sends the op to that computer, and what the computer says comes back as it says it.

**From a machine** (the session header on every call):

- `POST /api/ops { computer, module?, workspace?, op, machine }` → `201 { op, computer }`. `op` is the verb and its
  arguments: `{ verb: 'logs', since?, follow? }`, `{ verb: 'ps' }`, `{ verb: 'restart' }`, `{ verb: 'run', argv, tty? }`,
  `{ verb: 'config', set?: [KEY…], unset?: [KEY…] }` (names only), `{ verb: 'data-pull' }`, `{ verb: 'data-push', confirm }`,
  `{ verb: 'data-backups' }` (nothing goes in; one `{ out }` line a backup the computer holds of the app's data, newest
  first, `<id> · <YYYY-MM-DD HH:MM> UTC · <size> · <what took it>[ · by <who>][ · from <where>] · <how long it stays>`, the id
  first and lower-case letters, digits and dashes; then one `{ line }`, the computer's keeping rule; none held: a `{ line }`
  saying so, then the rule), `{ verb: 'data-restore', id, confirm }` (`id` as the listing says it, `confirm` the app's
  label as for `data-push`: the computer backs up the live data, puts the backup in its place and restarts the app, one
  `{ line }` saying the new backup's id; an id it does not hold, or another word than the label, changes nothing),
  `{ verb: 'files-push' | 'files-pull', path }` (no module: the computer's drive), `{ verb: 'artifacts-adopt', path }` (the
  drive's folder of artifacts moved there, on files write as a push: nothing goes in, one line an artifact comes out,
  `<name> · <n> versions · <link>`, or `… · already · artifact <token>` for one adopted before), `{ verb: 'apps-adopt',
  path }` (the drive's folder of apps moved there, a folder holding a module.json each, on files write as a push: nothing
  goes in, one line an app comes out, `<label> · live @ <commit> · <link>`, `… · already · module <id>` for one mounted
  before, or `… · not mounted: <why>`, then `done · <n> mounted · <n> already · <n> not mounted`), `{ verb: 'memory-adopt', path }` (the drive's folder
  holding what an agent kept between its sessions where it ran before, `memory/`, `rules/` and `skills/`, on files write
  as a push: nothing goes in, one line a kind comes out, `<kind> · <n> placed · <n> joined · <n> beside · <n> already ·
  <n> not adopted`, then `done · <n> placed · <n> already`), `{ verb: 'agents' }`,
  `{ verb: 'agent-new' | 'agent-primary', name }` (a workspace instead of a module: `computer` as `attach` names it,
  the person's own when absent). `machine` names this machine in the host's record (its hostname, or `ATELIER_MACHINE`). `403 { error }` names the
  grant: `the grant is missing: maintain on notes`, `… files write on alex`, `… member of the chat k1/main serves`; the
  same answer for an app that is not yours and one that is not there. `400 { error }` written wrongly, `401` not signed in.
  A host that does not know a verb answers `400 { error: 'not an op: <verb>' }`; a computer older than its host takes
  the op and ends it `{ done, code: 1 }` having said nothing: the CLI says either in one sentence, exit 1.
- `GET /api/ops/<op>/stream` → JSON lines: `{ started }` once the computer took it, then `{ line }` (the computer's own
  words: printed `remote: …` on stderr), `{ out }` (output as it came: a run's, the log's, a listing; printed as it is on
  stdout), `{ alive }` now and then while nothing happens (nothing to do with it: it keeps the answer awake through a
  proxy), and `{ done, code }` at the end; `{ closed }` when the computer went quiet. Closing the stream stops a
  followed log or a run.
- `POST /api/ops/<op>/in` → the computer's answer, after `{ started }`: a run's input `{ keys }` and `{ eof }` (with
  `tty`: `{ size: { cols, rows } }` first, before anything draws, and again on a resize; `{ keys }` raw, as typed; its
  `{ out }` is the bytes of the command's own terminal, escape sequences and all); `config
  set`'s `{ values: { KEY: value } }` (values travel only here, never in the op the host records); `agent new`'s
  `{ prompt }`; bytes in 256 KB pieces, base64: data push `{ put: 'data', at, data }` … `{ end, size, sha256 }`, data pull
  `{ get: 'data', at }` → `{ data, at, size, sha256? }` … `{ end }`; files push `{ have: [{ path, size, sha256 }] }` →
  `{ need: [{ sha256, from }] }` (what the drive lacks, and how much of each it holds from an earlier try),
  `{ put: <sha256>, at, data }` → `{ at }`, `{ place: [{ path, size, sha256 }] }`, `{ end }`; files pull
  `{ list, after? }` → `{ files: [{ path, size, sha256, mtime }], more }`, `{ get: <path>, at }` → `{ data, at, size }`,
  `{ end }`. Up to 1 MB a call. A files push or pull keeps several files in flight (`FILES_IN_FLIGHT`, limits.js): their
  puts or gets go at once, each file's own one after the other, the next asked once the one before it was answered; the
  first refusal starts no more, and once those in flight are answered it is the verb's error (no `{ place }`, no `{ end }`).

**Inside a sandbox** (`ATELIER_SOCKET`, `ATELIER_SANDBOX`), no session: after the hello, one socket request
`op { computer?, module?, workspace?, op, values?, prompt?, into?, from? }`; the computer asks the host on the sandbox's
own maintain grant (as for a push) and does it, streaming `{ line, id }` and `{ out, id }`, then
`{ ok: true, code }`, or `{ refused, status }` before anything ran. What the host's `/in` carries rides the request instead:
`values` (config set), `prompt` (agent new); a data snapshot is a file in the caller's folder (`into` for a pull, `from`
for a push). Only the apps of the sandbox's own computer; a run gets no input there; files, `atelier agents`, `agent new --here` and `agent share`, `unshare`, `rules` and `rm` are a machine's verbs.

**Exit status** for all of them, as for every verb: 0 done · 1 the host refused or the work failed (a run whose command
exited non-zero: its code is printed) · 2 written wrongly, no such remote, `-r` given outside a module folder · 3 not
signed in at that host · 4 the grant is missing (the host's sentence). Without `-r` the maintain verbs take the remote
`atelier` of the module folder they run in, as `push` and `releases` do; outside a module folder they would act on your
own instance, which the CLI does not do: they say so, and how to name an app, and exit 1.

## A person's verbs beside the app

What a person does with these verbs, told here for the README, which keeps one line each in its table of every
command. What each asks of a host is above.

### Getting the command from the host

The host hands out its own copy, the one that matches it: on the portal, Profile › Command line, step 1 is one line to copy, the portal's address in it with a ticket the portal made for one install:

```sh
npm install -g "https://atelier.example/_atelier/cli/atelier.tgz?ticket=…"   # the line as Copy gives it: Node 24 or newer, its dependencies from the npm registry
atelier login --host https://atelier.example                                # the portal's address
```

The ticket opens that one file for one install, for a few minutes, and nothing else; each Copy gives a new one. To update it, do step 1 again. A host that holds no copy says `this host holds no copy of the atelier command`; the command then comes from a checkout of this repository, `npm install` and `npm install -g .` in it.

### Signing in: the page, and with a number in dev

The page names what is asking ("The atelier CLI on a laptop wants to act as you"). The code is single-use and lives ten minutes. In dev you can also sign in with your number: the host sends a code from the agent's number, in a chat where no model answers.

```sh
atelier login +15555550100       # dev: a code is sent to the number; type it at the code: prompt of that same run
atelier whoami                   # acting as Alex · at https://atelier.example
atelier whoami --grants          # and what you may do, in words
atelier logout                   # end the session on the host and forget it here
```

### Attaching to a workspace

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

Both verbs exit as every verb does ([Exit codes](../README.md#exit-codes-and-where-each-line-prints)); their 4 names the line you would need, built from the name you typed: the same answer for a workspace that is not yours and one that does not exist.

### Agents in a workspace

Inside a workspace one may sit in (the same right as `attach`), `atelier agent [computer][/workspace]` lists its agents, the primary first; `agent new <name> --prompt file` makes one beside it, its prompt held by the computer; `agent primary <name>` names who receives the chat. One session runs per workspace: an agent made beside the primary keeps its prompt, and its session does not start.

`agent new <name> --prompt file --here --description "<one line>"` also gives the agent a folder on this machine, `./<name>/`, holding it as Claude Code defines an agent. `.claude/agents/<name>.md` is its definition: front matter with its `name`, the `description` (and the `model`, given `--model`), then the prompt file byte for byte, which is the agent's own system prompt in place of Claude Code's (a `CLAUDE.md` would only add instructions to Claude Code's own). `.claude/settings.json` holds `{ "agent": "<name>" }`, so `claude` started in the folder is that agent, as is `claude --agent <name>` there. `.atelier-agent.json` names the agent (its id as the host lists it, its name, the host, when), readable by you alone, never your session. Claude Code skips a definition without a description, so `--here` needs one: one line, at most 1024 characters; it and the model are written in the folder alone, never sent to the host. A `./<name>` that is a file or a folder that is not empty is refused before anything is made. `atelier agents` lists every agent the fleet holds as yours, one line each: whether it is the primary of your 1:1 (your own agent, once made askable on the Agents page), where it may be asked from, and its folder when you run it inside or beside one. Which agent a workspace runs is that workspace's: `atelier agent`. `agent new --here` and `atelier agents` are not in a sandbox ([Inside a sandbox](../README.md#inside-a-sandbox)).

The agent of your 1:1 knows the agents you make, and may ask them. `agent new` on your own computer (with or without `--here`) shares the agent at once with your own 1:1, the chat that computer serves, as the Agents page shares one: the agent of your 1:1 may ask it, on a message of yours, and its connector (its own sandbox on your computer) holds nothing you did not give it. If that share is refused, the agent stays made, the line says it is not yet askable and `atelier agent share <name>` shares it (exit 1). An agent made on another computer (a room's workspace) is shared with no chat: name one with `agent share`. `atelier agents` says `your 1:1` among where each one may be asked from.

`agent share <name> [<chat>]` and `agent unshare <name> [<chat>]` say who may ask one of your agents: no chat is your own 1:1 (the one its own computer serves); a chat to share with is named as the host offers it, a chat you are in with an agent of its own, by its name or its id; a chat to unshare from is one `atelier agents` lists for it. Shared there already, or not shared there, nothing is asked. `agent rules <name> --prompt file` replaces the prompt the host holds; `agent rm <name>` deletes the agent. The agent is named as `atelier agents` lists it. A folder of it on this machine stays as it is: its definition keeps the prompt it was laid out with. All four are not in a sandbox ([Inside a sandbox](../README.md#inside-a-sandbox)).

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

### Files

`atelier files push <folder> <computer>:/<path>` copies a folder to a computer's drive, `files pull <computer>:/<path> <folder>` back; only what differs moves, several files at once (each file's pieces in order), and an interrupted copy picks up where it stopped; the first refusal stops the copy and is its error. `files sync <folder> <computer>:/<path> --up | --down | --both` keeps them in step; with `--both` a file changed on both sides keeps the newer one and the other beside it, `notes (agent, 7 Oct 08.31).md`. Push needs files write on that computer, pull files read. Nothing is deleted on either side; there is no `--watch` (run sync from a timer).

```
$ atelier files push ./research alex:/research
comparing … 412 files, 1.8 GB to send
done · 412 files · 6 min 12 s
```

### A machine connected to her own computer

`atelier connect` connects the machine it runs on to the computer of the person's own 1:1: where the host has a machines' door, on a line sealed by SSH from the machine to her computer and on a sign-in of its own (below); where it has none, at the portal on `atelier login`'s sign-in, as before. Connecting allows nothing by itself: at a terminal she first says what the machine gives her agent (below), and her agent may ask to read one folder of the machine, which she answers at that terminal or on her Profile page, under Connected computers (allow once, always allow this folder, or don't allow), whichever comes first, never in the chat. With no terminal (a pipe, a service, a program's shell) nothing is asked and nothing typed is read: she answers on her Profile page alone, and the line says so. Only a folder she allowed is read, and only to read: nothing on the machine is changed. It runs in the terminal where she started it, until Ctrl-C or `atelier connect off`, and opens its line again by itself when it drops. It runs on macOS and Windows (the contract has no list of the places no press allows for another system); nothing of it was tried on Windows.

```
$ atelier connect
  2026-12-12 10:01 · The line is open. Your computer joins it once it is awake: it sleeps, or it is starting.
  2026-12-12 10:02 · Connected to Bayard. Nothing is allowed yet.
  2026-12-12 10:14 · Bayard asks to read the folder Documents/invoices. Your answer waits on your Profile page, under Connected computers.   # with no terminal; at one, asked there
  2026-12-12 10:15 · Bayard may read Documents/invoices once, until it has answered you.
  2026-12-12 10:15 · Bayard looked into Documents/invoices.
  2026-12-12 10:16 · Bayard copied from Documents/invoices. Nothing on this machine was changed.
$ atelier connect status          # connected or not, what is allowed, the last ten things done
$ atelier connect again           # only when the system's key changed, typed by you at a terminal: see below
$ atelier connect forget Documents/invoices
$ atelier connect run off         # commands here off at once
$ atelier connect stay on         # this computer connected without a window, each time she logs in: see below
$ atelier connect stay status
$ atelier connect stay off
$ atelier connect key             # this computer's own key and the system's key it took, by their fingerprints: see What it keeps
$ atelier connect key again       # a new one, typed by you at a terminal
$ atelier connect off
$ atelier connect logout          # this computer's own sign-in signed out; atelier login's is untouched
```

**At a terminal** (`connect-terminal.js`, drawn by `terminal-select.js`: node's own terminal, no package). Only when its input and its output are both a terminal. As the run starts, once the system's key is settled and before the line opens, it says what this computer gives her agent and lets her change it, one question a screen. Where nothing is given yet, the first question offers three ready setups and a fourth choice: Read only (the folders she picks, and commands off), Work with me (the folders she picks, and commands left as they are or lowered to their start, at which none runs), Full access (commands run as her, with no wall; its one warning line says commands act as her on this computer, deleting and changing the system still ask), and Choose each one, which goes through every setting; What does this mean? says more and asks again. A setup is only a name for settings she could choose one by one (`SETUPS`, each row's `setup`): it never gives what that row's own question could not, lowers what was higher (Read only turns off what was on, Work with me lowers commands to their start), and where a setting is not offered on this computer (commands, but at Full access) gives the rest and says in one line what was left out and why. Switching commands on, and Full access whatever it finds, asks this computer's name typed once for the whole setup, never twice; another word or Ctrl-C changes nothing. Every setting is written through the same writers as before (the folders' `give` and `take`, `runGiving`'s `switchOn`, `setLevel` and `off`), and only once every question was answered, so Ctrl-C leaves nothing half-given. The folders question is a list to tick with the arrow keys and Space, holding the folders allowed now (ticked), the usual places that are there and may be given (Documents, Desktop, Downloads, and the folder `atelier connect` was started in) and, on macOS, "Choose folders…", which opens the system's own window to choose folders (`connect-dialog.js` `folderPicker`: `/usr/bin/osascript` with one constant script, the window's line its one argument, several folders at once, Cancel none); each folder picked there goes through the same gate as a typed one. Where that window cannot be seen or does not open (another system, a terminal reached from another computer by ssh, osascript failing), the choice is "Another folder…", which says in one sentence why and asks for paths typed from her home folder until Enter alone. A folder given there is checked as a request's folder is (a folder's path, there, never a place no press allows, said from her home folder when it lies inside it) and opened once to be sure it can be read; a refusal says why in one line. It is allowed always, as her "Always allow this folder" allows it, with the same line of `connect.log` and the same report; a folder unticked is removed as her "Remove" removes it. A terminal signed in as another person than the background's line gives nothing to it and says how to mend it: a folder or her commands are given only on the entry of the person signed in now (`changeAs`), while taking one back obeys whoever asks. Staying connected after the window closes and after a restart is asked once after every setup, Yes first (on macOS it says beforehand that the system may then ask whether "node" may access a folder in Documents, Desktop or Downloads the first time one is read, that node is atelier's own program, and to allow it); Yes sets it up as `atelier connect stay on` does, the system starting the background at once. Each question is a title, a sentence of what it means and its choices, a blank line between them; the question for switching commands on says one sentence, and their whole meaning, the warnings among it, is behind What does this mean?, which says it and asks again. A run of lines the machine says as they happen starts after a blank line (`terminal-select.js` `dated`). The Commands line names the kinds she allowed always, and its menu line can remove one. The setup ends with the summary (`summaryOf`, built from the state alone): `This computer gives <agent>`, then Folders, Commands and Connection, each in plain words where it is offered, and `Change any of this:  atelier connect`. Where something is given already, that summary is the first thing a run shows, as a menu: Nothing, leave it (first, so Enter alone keeps everything), each line, and A different setup; a line picked asks only that line's question. `atelier connect` is the one command for all of it: while the background holds the line it shows the summary and writes what she changes to the file the running line watches; while atelier connect in another window holds the line it says so in one line (`This computer is connected already, by atelier connect in another window: what you change here applies there at once.`) and shows the same summary; with no terminal it says the line goes on, as before. `atelier connect again` compares the system's key first and writes nothing doing so: where it is the key kept it says so (`The system's key at <host> is the one this computer kept: …`) and goes on as `atelier connect` does, the background and every folder and sealed setting untouched; where it is another key or the entry is broken, a background holding the line is ended, this window holds the line to ask her to type the host's name as before, and hands the line back to the background once she answered (or starts it again where she did not take the key). Where this computer stays connected a window never holds the line once its setup is done (`connect-window.js`): a setup that switched it on hands the line over before the window opens one, the background takes it, and the window ends with `This computer is connected and stays connected. You can close this window.` (or, while the background's line is not open yet, `This computer stays connected: its line opens by itself once the host answers. You can close this window.`); a window started where it stays connected and nothing holds the line starts the background first and gives through it, as below. What the setup gave is kept for the background, which takes the line with no reconnect between them. Only where the background does not hold the line within `MACHINE_HANDOVER_MS` does the window hold it, saying `The connection without a window has not started yet, so this window keeps this computer connected for now. Leave it open: it hands over by itself once that connection starts.`, or, where the system refused to start it, `Your computer did not start the connection without a window, so this window keeps this computer connected while it is open. To set that connection up again, type atelier connect stay on.`; once a background waits to take the line, the window lets it go at a quiet moment (no request waiting for her, nothing asked or running) and ends as above. Ended by Ctrl-C or closed while it holds the line, it starts the background on its way out and ends with `This window's connection ended, and the connection without a window takes over now: you can close this window.`, or, where the system refused that start, `This window's connection ended, and your computer did not start the connection without a window, so this computer is not connected now. To start it again, type atelier connect stay on.` After an update puts the launcher over another copy of atelier, the background still running the copy before (whose folder the installer removes) lets its line go at a quiet moment and asks macOS to end it and start the job again (`launchctl kickstart -k`), so the job starts the new copy; only where the job starts that very launcher and the new copy starts (`atelier help` ends with 0), once per new copy, and where macOS does not take it the run before holds the line again and its log says to type `atelier connect off`, then `atelier connect`. Each run keeps which copy it runs (`program` in its record). A window of a new copy that finds a background of another copy holding the line, as on the first update after a copy that has none of the above, asks macOS once for that copy to end that run and start the job again (`connect-window.js` `movedToThisCopy`, `kickstart -k`), only where the job is set up as this copy would set it up; it waits for the new background to hold the line, and where it cannot it says the one command that moves it (`atelier connect off`, then `atelier connect`; or `atelier connect stay on` where the job starts another program). A background started while a window holds the line waits in its own run and takes the line once the window ends. `atelier connect off` ends the waiting background with the run, so after it nothing takes the line. No to staying connected, in a terminal run while the background holds the line, ends the background first and then removes it, and that terminal run then holds the line itself.

A terminal `atelier connect` while the background holds the line shows the same summary, writes what she gave to the file the running line watches, so it reads a folder given at once and reports it, ends once that line is connected with `This computer is connected and stays connected. You can close this window.` With no terminal it says the line goes on and starts nothing.

While the line is held, each request of her agent is asked there, one at a time in the order they came: the agent, the folder, the agent's line why, and three choices, Don't allow first and under the cursor, Allow once, Always allow this folder. It is asked in the system's own dialog at the same time, so it is seen when the window is not: her first answer, in either, is the one; the other question is withdrawn, and an answer in the dialog is said in the window (`… · Always allow this folder in the system's dialog: sent, …`). On macOS a dialog that cannot be shown (its program does not start, or ends on an error) raises the system's notice instead, `<agent> asks to read the folder <folder>. Answer on your Profile page, under Connected computers.`, in the window and in the background alike; Windows has no notice. Her answer goes up as her press: the very op her Profile page's button sends (`machine-allow` with its kind, or `machine-forget` with the request, on her own computer, `POST /api/ops` on her session, read to its end without ever ending the run), so the kernel signs it, her computer tells her agent, and the order comes back down and is checked as below, like any press of hers. On the sealed line her answer is no press, since its sign-in can press nothing: the machine does it first (the folder allowed, or the request declined), then says it up the line as its own word (`{ here: { answer: { ask, kind, folderDigest } } }`, `kind` once, always or declined), where her computer's first frame did not say it takes that word (`joined.here`), her answer is not taken and she is told `Your answer was not taken: your computer does not take an answer given on this computer yet. You can answer on your Profile page.` Whichever press reaches her computer first is the answer: a press on her Profile page while the question waits withdraws it with `<agent>'s request to read <folder> was answered on your Profile page.`, a request that ends with no answer with `… ended with no answer: nothing was allowed.`, and an answer typed after her computer took another one changes nothing and says `Your answer was not taken: that request is no longer waiting.` A line printed while a question is open goes above it and the question is drawn whole again under it; Ctrl-C at any question ends the run as it always does, and gives the terminal back with raw mode off and the cursor shown. Colour (one accent, a dim tone for help, a mark for what was chosen) only where the terminal has it and `NO_COLOR` is not set; where keys cannot be read one by one (no raw mode, `TERM=dumb`) the same questions are asked as a number typed, Enter alone the first choice, any other answer asked again. Keys typed in the first `TERMINAL_SETTLE_MS` of a question answer nothing. The wall is a terminal: a program that makes a terminal of its own and presses keys passes it, as it passes `atelier connect again`'s.

**Staying connected** (`connect-stay.js`, macOS and Windows). `atelier connect stay on`, only once signed in, has the system start `<node> <cli.js> connect background --host <host>` each time she logs in, quietly, for her alone and never with an administrator's rights: a LaunchAgent of hers on macOS, a task at her logon on Windows, every path whole. On macOS, where atelier was started through a launcher that names its own whole path in `ATELIER_LAUNCHER` (`LAUNCHER_VARIABLE`), as the installer's `~/.atelier/bin/atelier` does, the LaunchAgent starts `<launcher> connect background --host <host>` alone, so an update that puts the program in a new folder keeps it; the launcher is taken only as a plain file of hers, never a link, that only she may change, in folders only she or the administrator may change, whose text names this very copy's `cli.js` as a whole word of sh; else node and cli.js as before. No file of what a program that never started said is set (launchd's `StandardErrorPath` has no bound). `stay on` also has the system start it now; `stay off` first ends a running background through the file it watches (the word `off` sends), then removes it; `stay status`, and `atelier connect status`, say whether it is on, from the next log in, or set with a program that is gone or with another copy than this one would set up now, and the setup at a terminal says to set it up again. The background run sets up nothing and reads nothing typed; its lines go to a log of its own, `background-<host>.log` in Atelier's state folder, bounded by `STAY_LOG_BYTES`, never to its own output; a missing sign-in is said there; a run in a window holding the line is waited for (`atelier connect runs in a window here: this one takes the line once that one ends.`), the wait kept in the file (`waiting`) so that run's last line and `off` know of it, and every end the line meets is final (exit 0), so the system does not start it again until the next log in. A request is asked there in the system's own dialog (`connect-dialog.js`), Don't allow first and the default, one at a time: a request coming while one shows is asked after it, each closed when her page answers first or the request ends, and a dialog closed with no answer leaves her page the place. Her press in the dialog goes up as her press, as a typed one does. Which run holds the line, or waits for it, is read from the run itself: each run opens a door (a local socket in a folder of its own only its user may enter, made at random under the temporary folder, its token in no name; a named pipe on Windows) answering a random token and gone with the run, and a run kept in the file holds only while its door answers, never by its pid or a time; the line is claimed in one step, so two starts never both hold it. `stay on` over a setup that runs unloads it and loads the new one only once macOS says it is gone; a load that fails sets up again what was there. An error nothing caught in the background is written to its log before it ends.

**A folder the system keeps closed.** On macOS a read the system's privacy refuses (`EPERM` or `EACCES` opening a folder she gave) is said in one sentence, `Allow atelier in System Settings, Privacy & Security, Files and Folders: macOS keeps <folder> closed to it on this computer`, at the terminal, in the background's log and in the answer to her agent's look or copy.

**Full Disk Access in the Atelier app** (`mac-app/Sources/main.swift`). The app's pages are the sign-in, "Connect <Mac> to your agent?", the older program holding the line, the end, what the agent did, and "Let Atelier read every folder". That last page is shown once on its own, as soon as the line holds (after her press on Connect, or at the app's start on a Mac connected already), never over another page, where the check says macOS does not give the app Full Disk Access (its folders' privacy then asks about Desktop, Documents, Downloads and other disks one at a time; after an update of an app without Apple's signature it may ask to switch the access on again); its Open System Settings opens that list, it checks again every two seconds while open and says so once the access is there, and Not now is kept in the app's defaults (`fullDiskAsked`). The check opens for reading, and closes at once, the first of `~/Library/Application Support/com.apple.TCC/TCC.db`, `~/Library/Safari/Bookmarks.plist` and `~/Library/Safari/CloudTabs.db` that is there, which macOS refuses silently without that access; where none is there the answer is unknown: the page is not shown on its own, and opened from the menu it says the access could not be checked. The menu's "Let Atelier read every folder…" opens the same page while the access is not given.

**The program the Atelier app runs** (`connect-program.js`, `mac-app/Sources/Programs.swift`). The run the app starts, `atelier connect app` (`connect-app.js`: one JSON object a line each way, the states it says listed there), says three more for the app's program: `{ state: 'joined' }` once a sealed joining's first frame came, so her computer and this one are joined; `{ state: 'update', version, placed | refused | failed | newerShell }`, her computer's word of the app's program from that frame: placed and waiting, refused with nothing placed and why, its package not downloaded and why (said once a version, fetched again at the next word), or needing a newer app; `{ state: 'swap', version }`, the line let go at a quiet moment for the program placed, which the app starts now.

**What the machine checks itself** (`machine.js`, its copy of the core's `contract/machine.ts`, held to the contract's values by `test/machine.test.js`). Her answer reaches the machine as the kernel's order of the op `machine-allow`, handed down unchanged. It is obeyed only once the machine checked: the kernel's signature, with the kernel's key it kept for this sign-in; that the stamp is an op's and covers this order's id, body and time; that the op is `machine-allow`, once or always; that it was asked by the person this machine is signed in as (the stamp's `who` and `word`, the body's `person`); that it names this machine; that its request is one the machine holds and its digest is that request's folder's (`folderDigest`); that it has not expired, with `MACHINE_CLOCK_MARGIN_MS` for this clock's error and no more; that its id was not obeyed before (kept on disk until then); and that the folder is not one no press allows (`NEVER_ALLOWED`). A `machine-forget` (her "Don't allow", or "Remove") is obeyed as it comes: it only closes.

**The system's key.** The kernel's public key is the wall against a host that lies: whoever could hand the machine another key could forge her answers. So the machine keeps the first key the host gives it (the first `atelier connect` on a computer takes it without a question), and a sign-in or a line that brings another one is not taken by itself: the run stops before anything is read or obeyed, and no line is held, saying `The system's key changed since this computer was connected, so nothing was read here and no answer of yours was obeyed. Whether to take the new key is yours to decide, at a terminal on this computer, with atelier connect again, which asks you to confirm.` (exit 1).

Only a person at a terminal on that computer takes the new key. `atelier connect again` with no terminal on its input or its output (a pipe, a file, a program's shell, CI) takes nothing, changes nothing, exits 1 and says `The system's new key is taken only by a person at a terminal on this computer, so nothing was taken and nothing changed: to take it yourself, open a terminal on this computer and type atelier connect again there.`; no option and no environment variable skips this. At a terminal it asks the host for its key. When that key is the one kept it asks nothing, leaves every folder allowed as it was, says `The system's key at <host> is the one this computer kept: there is nothing to take, and the folders allowed here stay allowed.` and holds the line as `atelier connect` does. When it is another, it first says what is about to happen and asks her to type the host's name as shown (in any letters), read from the terminal:

```
  The system's key at portal.example.com is not the one this computer kept when it was first connected.
  Taking the new key means every folder allowed on this computer is allowed no more, once or always.
  Take it only if you know why the key changed, for example you were told the system was moved.
  To take it, type portal.example.com and press Enter:
```

The host's name, not `y` or Enter or a fixed word: typing it makes her read which host she is about to trust, and a script that presses Enter or answers `yes` does not take a key by accident. Another word, an empty line, Ctrl-C or the end of input takes nothing and changes nothing, says `That is not <host>: …` or `Not confirmed: the new key was not taken and nothing changed on this computer.`, and exits 1. Her host's name typed: the machine keeps the new key, leaves no folder allowed (once or always: an allowance answered under the old key is not carried over), says `This computer is connected again with the system's new key. Nothing is allowed yet.`, and holds the line as `atelier connect` does. The wall is a terminal and a typed word: a program that makes a terminal of its own and types the name passes it, against what it was told.

**What it reads** (`connect-folders.js`). A look and a copy go through one gate: the path lies in an allowed folder by its names; no name below it begins with a dot; the allowed folder is resolved (its links followed) and checked again against the places no press allows with the real home folder of the user (not `$HOME`); every name below it is looked at without following it, and a link refuses the path; the path resolved must still be inside the allowed folder resolved. A look and a copy leave out a name beginning with a dot, a link, anything but a plain file or folder, and a file of a password or mail store's kind (`.kdbx`, `.1pux`, `.pst`, `.ost`); a file is opened without following a link and must be the file looked at; a copy gives bytes only of a file it listed. A folder is allowed, asked and kept under one name, its own: where it really is on the disk, named from the real home folder. Typed at a terminal by a link's name, another case or a second name of the disk, it is given by its own name; asked so, the ask is refused, as passing through a link (where it leads never said) or with its own spelling, so her card, the allowance and what was done lately name it alone; allowances an older run kept under two names are one row as read. A request's folder is checked by its names alone (where each leads, as above), and nothing of it is opened, listed or counted before her answer, so the system's own question for a folder it keeps private comes only once she allowed it; a folder found closed then is said with the sentence below, to her and in the answer to her agent's look or copy. What leaves is checked when it leaves: a copy's list, made across the wait of its hashes, only while its folder is still reached then. Where her whole computer is given (the hello says `run-whole` on the sealed joining a frame came by, read from this computer's own sealed record alone), a look and a copy take any folder or file of it, from the home folder, the root or a disk, with no folder allowed: no place no press allows and no hidden name refuses it, and a name beginning with a dot is listed and copied; the program's own places (`ownPlace`: `~/.atelier`, `~/.config/atelier` and its own config folder wherever it is) are never reached nor listed, refused in `WHOLE_SAYS.own`; a link, a second name of the disk, another spelling, a store's kind and every bound still hold. A folder ask there is refused in `WHOLE_SAYS.ask`, and nothing of it is asked at the terminal, in a dialog or on her Profile page.

**Its own limits** (limits.js): allowed once lasts until the computer says the request is over, and never longer than `MACHINE_ONCE_MS`; nothing allowed once outlives the run that obeyed it. `MACHINE_ASKS_PER_HOUR` asks within `MACHINE_ASKS_WINDOW_MS`, a second wall behind the computer's own count (past it the asks are refused, and she is told once); a request waits at most `MACHINE_ASK_WAIT_MS`; a look shows at most `MACHINE_PAGE_ENTRIES` names of `MACHINE_FOLDER_ENTRIES` read, whatever the computer asks for; a copy takes at most `MACHINE_COPY_FILES` files.

**Commands on this computer** (`connect-run.js`, `connect-runner.js`, macOS only). A command runs only as her, at Run as me, with no wall (`unwalled`): set only at a terminal here on her typing this computer's name for it (Full access sets it with its one typed name; chosen alone it asks the name again), or by Connect in the Atelier app, which gives her whole computer (`whole`); kept sealed always until she changes it there, lowers it on her Profile page, turns commands off, or another person or another key of the system's takes this computer (`connect-state.js`), so an edit of the file never sets it. It is in force wherever this computer's own word counts and her computer's first frame says it knows the level (`joined.run.unwalled`); while it is in force the hello says `run-unwalled`, and only then is a command asked of this computer. Elsewhere it is held as Ask me first, at which nothing runs: the hello says `run` alone, her agent is told that commands are not given there (`RUN_SAYS.notGiven`), every ask, press and answer that would run one is refused in that sentence, and her Profile says so in one sentence. At it a command runs as her: through her own login shell (`login-shell.js`), with the environment the program holds, in the folder she gave it runs in (resolved through the one gate), any folder where her whole computer is given, or a throwaway folder's empty one removed by its exact name, in a process group of its own, ended at its time, at a stop, and when the joining it was asked on ends; what it printed is hidden of its secrets whole before it is cut. A command that deletes, changes the system, starts Claude or hides what it runs (`UNWALLED_ASKS`) still asks, but where her whole computer is given, and a refused program stays refused by its name alone; nothing else stands between a command and her files. The kinds she allowed always are kept sealed beside her level, at most `RUN_KINDS_MOST`, each at most `RUN_KIND_CHARS` characters (`limits.js`): a press or an answer that would keep one more, or a longer one, is refused and nothing runs; the start (Ask me first), set here or on her Profile page, forgets every one, as turning commands off does; her Profile page takes one back by its digest (`machine-run-level` with `kindDigest`, obeyed as it comes since it only closes), and the setup at the terminal lists them, each one she unticks taken back. `atelier connect run off` and Turn off on her Profile page switch commands off at once. A result made after its joining ended is said at the terminal and kept in the log, never sent on another joining. The contract's `runGiven`, copied in `machine-run.js`, is the one place that says whether a command runs, and `commandStart` (`connect-runner.js`) starts it, refusing to start one without her environment.

**What it keeps**, beside its sign-ins in `~/.config/atelier/` (mode 0600): `line-signins`, its own sign-in per host (below); `machine.json`, per host its id (`mc-` and 32 hex, made once at random), the kernel's key for this sign-in, the person it was allowed by, on the sealed line the computer it joined first and that computer's last key (`computer`, forgotten when another person signs in or the system's key changes), the folders allowed (a new person signed in starts with none), the ids of orders obeyed until they expire, her commands, and while it runs the token and the door it answers at and whether it is connected. The kernel's key, the door's path, her computer, the orders seen and her commands are sealed together with `seal.key` beside it: an entry whose seal does not check reads as none of them and as broken, so no key is taken by itself until she takes it at a terminal (`atelier connect again`); an entry kept before any seal is taken as it is and sealed at its next write; an entry an earlier version sealed with fields this one keeps nothing in still checks, those fields dropped at its next write. The seal stops a rewrite by something that does not also make it; a program running as her can read `seal.key` too, a command run as her among them. Each time the machine takes the system's key it says its fingerprint, to compare with her approve page; `connect.log`, one line for each thing done (asked, allowed, declined, removed, looked, copied, refused, and a command's line), only the lines of a did the contract knows reported, moved aside past `MACHINE_LOG_BYTES`. `status`, `off` and `forget` read and write that file, under a lock, so a folder forgotten in one terminal is read no more by the running one at once; `off` asks the running one to end through it (never a signal). A line another of the same sign-in replaced is said and opened again after a growing wait, at most `MACHINE_REPLACED_TRIES` times, before the run ends.

**Its own key** (`connect-key.js`; what the host is handed, `machine-key.js`). For each host the machine can keep a key of its own: an Ed25519 pair made once by the system's own `ssh-keygen`, on macOS `/usr/bin/ssh-keygen` alone whatever comes first on `PATH`, as its `ssh` is `/usr/bin/ssh` (`connect-home.js`; elsewhere found on `PATH` by its name) (`-t ed25519`, no passphrase, the comment `atelier`, which names neither her nor the machine, nothing it could ask ever answered, stopped past `MACHINE_KEYGEN_MS`), kept beside the sign-in in `machine-key/<host>/` (`key` and `key.pub`). It is made in a folder of its own beside that one, its public line checked, then moved into place in one step, so it is kept whole or not at all and two runs making it at once keep one. Each folder is 0700 and the private half 0600, checked each time it is read: a key another user could read, or any key while the folder of keys is open, is not used, nothing of it is sent, and it is never replaced by itself; `atelier connect key again` closes the folder and makes a new one. It is never under `~/.ssh`, never handed to an agent, nothing of her own SSH settings is read or written, and the private half is never read by atelier at all. Its public half leaves only as the one line of `key.pub`, checked by shape first, in the activation `atelier connect` asks for a sign-in of its own, and its fingerprint is said as `ssh-keygen -lf` prints it, for her to compare with the one the Activate page shows: the line's shape, the fingerprint's and that activation's body are written in `machine-key.js` alone. It is made the first time `atelier connect` asks for its own sign-in at a host that has a machines' door; a host with none never sees it, and there `atelier connect` makes no key and runs no `ssh-keygen`. `atelier connect key` shows the key kept and its fingerprint, or that none is kept, and makes none. With no `ssh-keygen`, nothing is made and one sentence says what to do: on macOS put `/usr/bin` back on `PATH`, on Windows switch on OpenSSH Client in Settings, under System, Optional features. `atelier connect key again` makes a new one in place of the one kept only as `atelier connect again` takes the system's key: at a terminal, once she typed the host's name, after it said that her computer then asks her to approve this computer again; with no terminal, another word or no key kept it makes nothing, and a new key that could not be made leaves the one kept. On Windows a file's mode says nothing of who may read it: the key is kept in her own profile, as her sign-in is, and no mode is checked.

**Where the Atelier app keeps them** (`connect-kept.js`, `connect-store.js`; [mac-app/KEYCHAIN.md](../mac-app/KEYCHAIN.md)). The run started by an app signed with a Developer ID keeps the key, the line's sign-in and the key its state is sealed with in the Mac's Keychain, through the app, and, once the files there from before are moved in, on her press on Connect, no file of them; files found later are left unused and said. Its entry then lies in `app/<host>/machine.json`, apart from `machine.json`. ssh is given `IdentityAgent`, the run's own agent (`connect-agent.js`), and `IdentityFile` naming the public half `app/<host>/key.pub`, in place of what the config below shows, and its ProxyCommand is `'<node>' '<connect-pipe.js>' '--through' '<a socket of the run's>'`. `status`, `key`, `forget`, `run off`, `off` and `logout` at a terminal ask that run; `atelier connect`, `again`, `stay on` and `key again` say that the app connects this computer. Everywhere else, and with any other app, all is in files as written here.

**Two sign-ins.** `atelier login` and `atelier connect` each hold a sign-in of their own at a host, in two files: `credentials` for login, `line-signins` for connect (`connect-signin.js`), each one entry per host, mode 0600 in a folder of mode 0700. `atelier connect` asks its own the first time at a host with a door, in a window, whatever login holds: its activation is `{ machine, line: true, key }` (`machine-key.js` `lineActivation`), the machine's name and its own key's public line. The start's answer carries the system's key (core `ActivationStarted` `kernelKey`); before any browser opens the terminal says the link, the code and, under it, each on its own line as the Activate page labels them, `This computer's key: SHA256:…` and `The system's key: SHA256:…`, then `Approve only if your page shows the same two keys.`, and only then opens the page. A start with no system's key (an older host) is refused, saying the host must be updated; one with a key not in its form, or the portal's refusal while it cannot read the key, is said and nothing more is asked, no browser opened, nothing kept. Once she approved, the system's key she compared is the one kept (`keptCompared`): the line's first ask of the key must be served that same key, else it ends as for a changed key. The page names it as a program that connects this computer to her agent and nothing else. The sign-in answered is kept only when its held secret has the line's mark (`line-`); one of another kind, as an older host would mint, is signed out at once and never kept: `<host> answered with a sign-in that acts as you, not one for this computer's connection alone: it was signed out at once and nothing was kept. The host may run an older version.` It is used for the door's bell, report and pipe and for the two things such a sign-in may ask the portal, the kernel's key and its own sign-out; login's is never sent to the door, and connect's is never used for push, attach, files or any other verb, which keep login's unchanged. The background, which the system starts with nobody there, asks none: it says `This computer has no sign-in of its own at <host> yet: a person approves it, so type atelier connect in a terminal on this computer.` in its log and ends quietly (exit 0), as every end only she can mend does. `atelier connect logout` signs it out: a running line held on it is ended first (as `off` does), the host is told with that sign-in (`POST /api/logout`), it is forgotten here, and login's stays as it was. A sign-in the door or the portal refuses (401), as when the machine is disconnected on her Profile page, ends the run with `This computer's own sign-in at <host> ended, as when it is disconnected on your Profile page, so its line was closed: type atelier connect in a terminal on this computer to approve it again.` and is forgotten here, so the next run at a terminal asks a new one.

**Which road.** Where the machine holds its own sign-in for the host, or held one there since its last `atelier connect logout` (`sealed` in `machine.json`, kept when its sign-in is refused and forgotten), it takes the machines' door and nothing else, and asks nothing of the host's road before it holds a sign-in again. A machine once sealed never falls back to the older road: to take it there again, type atelier connect logout, then atelier connect. Meanwhile a door that does not answer for now (404, or nothing) is tried again by itself, said once (`The machines' door at <host> does not answer now, so this computer is not connected: the line is opened again by itself.`). Where it holds none, it asks the host's door once, `POST <door>/line` (the path kept from the system's last answer, else `/machines`) with no sign-in and an empty body (`connect-line.js` `roadAt`), so no sign-in of hers goes where no door may be: an answer carrying the door's own mark, exactly `{ "refused": "<sentence>", "door": true }` (`machine-line.js` `isDoorRefusal`), is a door; anything else at that path (an older host's pages, which answer `not signed in` in plain words, a portal's own refusal `{ refused }` without the mark, as where the tunnel has no route to a door yet, or 404) is the older road, at the portal on login's sign-in, exactly as before, asked again at the next run; no answer, or the host's own failure (5xx), says nothing, and it is asked again after `MACHINE_RETRY_FIRST_MS`, doubling up to `MACHINE_RETRY_MAX_MS`, said once (`The host at <host> does not answer now: this computer asks it again by itself.`). The door's path is the one the system names beside its kernel's key (`GET /api/machine/key` → `{ key, door }`, read in one place, `machine-line.js` `doorPathOf`), kept with that key in `machine.json` (`door`) and asked at again by the next run's road, so a copy's door at a path of its own (`/staging/machines`) is reached; where the answer names none, as an older core's does, `/machines`, the system's own (the core's `parts.machines.path`).

A window that takes the door while the background still holds the older road (a computer that stays connected, updated) ends that background as `off` does and starts it again, so it takes the sealed line on the new sign-in. At the terminal an answer on the sealed line is drawn `… · Always allow this folder: done on this computer, and said to your computer`.

**The sealed line** (core `contract/machine-line.ts`; `machine-line.js`, `connect-ssh.js`, `connect-pipe.js`). The bell: `POST <door>/line { machine, name }` with `Authorization: Session <its own sign-in>`, JSON lines down: `{ computer: 'apart' }`, `{ computer: 'joined', joining, vouch }`, `{ alive: true }`, `{ closed }` last (`another line of this sign-in opened` ends the run, as on the older road). Its report goes to `POST <door>/report`, the kernel's key comes from the portal as before (`GET /api/machine/key`, on its own sign-in). On `joined` the machine first checks the vouch (`checkVouch`), each refusal said in one line and the joining left apart, nothing of it read: the kernel's signature with the key it kept (`the vouch for your computer's key does not check with the system's key this computer kept`); that the stamp covers those words, that id, no parent and no marks (`the vouch's stamp is for other words than the ones it came with`); that its kind is `vouch`, never an op's (`what came with the joining is not the system's vouch for your computer's key`; and a vouch handed down as an order is refused there as any stamp for another order is); that it is aimed at the person it is signed in as (`… aimed at someone other than the person this computer is signed in as`); that it has not expired, within `MACHINE_CLOCK_MARGIN_MS` (`the vouch for your computer's key has expired`); that it is a computer's own word, its who, from and word the same (`the vouch is not a computer's own word`); that its words are `machine-line-host ssh-ed25519 <key>` and nothing else (`the vouch names no key of your computer`). Each is said as `Your computer was not joined to this one and nothing was read here: <why>.` Then her computer: the first computer that vouches is pinned (`computer` in `machine.json`); the same computer with a new key, vouched, is taken, written in `connect.log` and said once (`Your computer's key changed and the system vouched for the new one, as when your computer is rebuilt: this computer took it.`); another computer of hers is taken only once she typed the host's name at this run's terminal, after `Your computer at <host> is not the one this computer was first joined to. Joining it means every folder allowed on this computer is allowed no more, once or always. Join it only if you know why, for example you were told your computer was moved.`, and then nothing is left allowed; with no terminal it stays apart and says once `Your computer at <host> is not the one this computer was first joined to, so it was not joined and nothing was read here: to join it, type atelier connect in a terminal on this computer, which asks you.` Only then is a folder of that joining's own written under `line/<host>/` in atelier's state folder, mode 0700, holding `known_hosts`, one line `atelier-line ssh-ed25519 <the vouched key>`, and `config`, and the system's own `ssh`, found on `PATH` by its name, is started as `ssh -F <config> -T atelier-line <the machine's id>` (`mc-` and 32 hex, the one word her computer takes the machine by, which runs nothing) with no environment of hers (no agent's socket, no askpass) and this config, every path quoted and every `%` doubled:

  ```
  Host atelier-line
    HostName atelier-line
    User machine
    ProxyCommand '<node>' '<connect-pipe.js>' '<line-signins>' '<host>' '<the door's path>' '<joining>'
    IdentityFile "<machine-key/<host>/key>"
    IdentitiesOnly yes
    IdentityAgent none
    AddKeysToAgent no
    PubkeyAuthentication yes
    PreferredAuthentications publickey
    PasswordAuthentication no
    KbdInteractiveAuthentication no
    HostbasedAuthentication no
    GSSAPIAuthentication no
    BatchMode yes
    UserKnownHostsFile "<that joining's known_hosts>"
    GlobalKnownHostsFile /dev/null
    StrictHostKeyChecking yes
    HostKeyAlias atelier-line
    HostKeyAlgorithms ssh-ed25519
    CheckHostIP no
    UpdateHostKeys no
    VerifyHostKeyDNS no
    ForwardAgent no
    ForwardX11 no
    ClearAllForwardings yes
    Tunnel no
    RequestTTY no
    EscapeChar none
    PermitLocalCommand no
    ControlMaster no
    ControlPath none
    ServerAliveInterval 15
    ServerAliveCountMax 3
    ConnectTimeout 30
    LogLevel ERROR
  ```

  The beat is the contract's `MACHINE_SSH` (`MACHINE_SSH_ALIVE_S`, `MACHINE_SSH_ALIVE_COUNT`, `MACHINE_SSH_CONNECT_S`). With `-F`, ssh reads neither `~/.ssh/config` nor `/etc/ssh/ssh_config`, and nothing under `~/.ssh` is read or written. The ProxyCommand is the relay, `connect-pipe.js`, run by the very node atelier runs on: it dials `GET <door>/pipe` as a web socket (`wss` for an https host), the joining in `x-atelier-joining` and its own sign-in in `Authorization`, read from `line-signins` and never from its arguments, and copies ssh's bytes both ways as binary messages of at most `PIPE_MESSAGE_BYTES`; past `PIPE_HIGH_WATER_BYTES` unsent it stops reading ssh and looks again every `PIPE_DRAIN_MS`, as node's own client says how much it holds but never when it drained; what comes down is bounded by SSH's own window. A text message from the door ends it. It is node's own web socket client, no package; a node with none says `this node (<version>) has no web socket client of its own, so the sealed line cannot be dialled: install node 24 or newer` and the joining ends. ssh refuses any host key but the vouched one. Inside the session today's frames ride unchanged, one JSON object a line each way: down each frame of the list below, up each answer with its `n`, and her own word. Her own word (`here`), the commands' frames (`run`, `runWord`, `runStop`) and the door's (`running`, `doorAsk`, `doorWait`) ride a sealed joining alone (the contract's `SEALED_ONLY`): one that comes on the older road is refused with the contract's `NOT_SEALED` sentence and nothing is run. The joining ends on `apart`, on the next `joined`, when the bell drops and when the run ends: its ssh is stopped and its folder removed. An ssh that ended on an error is said once with its own first line (`The sealed line to your computer ended: Host key verification failed. It is opened again at the next joining.`). With no `ssh` on `PATH` nothing is joined and one sentence says what to do, as for `ssh-keygen`. Nothing of the sealed line was tried on Windows.

**The session road** (core `contract/machine-session.ts`; `machine-session.js`, `connect-sshd.js`, `connect-session.js`, `connect-streams.js`). Where her computer's first frame carries its own end (`joined.ssh`: its key for this machine and its bounds) and she gives her whole computer here (Connect in the Atelier app, `run-whole`), the machine starts macOS's own `/usr/sbin/sshd` as her and answers `run-ssh` with its end (`hello.ssh`: its sshd's host key, the account sshd takes the session as, its bounds `MACHINE_STREAM_CHUNK_BYTES`, `MACHINE_STREAM_WINDOW_BYTES`, `MACHINE_STREAMS`); a command of her agent then comes as her computer's own SSH session into this sshd instead of a `run` frame. sshd listens on `127.0.0.1` alone, on a port picked here, only while that joining stands and her whole computer is given: Pause, Turn off, the joining's end and the line's end each end it, every session closed first. Its files are in `session/` of atelier's state folder (0700, every folder above it checked as StrictModes asks before it starts): `host` and `host.pub`, its host key made once by the system's `ssh-keygen`; `sshd.conf`, its settings (no terminal, no forwarding of any kind, no agent, no subsystem so no sftp, no password, her account alone, `StrictModes yes`); `authorized`, the computer's key from that joining's first frame alone, `restrict` and forced to `connect-session.js`; `run.json`, what that command holds to. The two keys are pinned for that joining alone, from its first frame and the hello: the sealed line has proved both ends already. Nothing listens outside this computer: each session is a stream of frames on the sealed joining (`{ stream, open }` from her computer, `{ stream, data }` in base64, `{ stream, ack }`, `{ stream, close, refused? }`), one connection to the loopback port each, a slow side holding the other back; a stream past its bounds is closed alone and the line goes on. The wrapper runs nothing while her whole computer is not given on a joining that stands (the run frames' own sentences, `RUN_SAYS.off` and `RUN_SAYS.notGiven`); else it classes the command again, runs it as her through her login shell within the joining's bounds, from the environment sshd gives it (sshd's own `SSH_*` words left out) where the run frame's command starts from the connect program's, writes its line in `connect.log`, ends its process group when the session's input closes, and answers with the run frame's own answer, one JSON line. A computer that carries no end, or a machine that does not say `run-ssh`, keeps the run frames. Nothing of the session road was tried on Windows.

**The older road's wire**, as the portal speaks it (core `services/portal/machines.ts`), every call with login's session header, for a host with no machines' door:

- `GET /api/machine/key` → `200 { key }`: the kernel's public key (PEM, SPKI, Ed25519), asked once for each sign-in; the first key is kept as the host gives it.
- `POST /api/machine/line { machine, name }` → `200`, JSON lines down while the line is open: `{ computer: 'apart' }` at once and whenever the line is not joined to her computer, `{ computer: 'joined' }` once it is (the portal joins it, by the op `machine-join`, only while her computer is awake for another reason, so the line neither wakes it nor keeps it awake), `{ down }` each frame of the computer passed on unread (`MachineDown` of the contract: `{ n, joined }`, `{ n, ask }`, `{ n, word }`, `{ n, over }`, `{ n, look, after? }`, `{ n, copy, list | get, at | end }`, `{ n, given: {} }`; a new joining numbers its frames from 1 again and starts with `joined`, answered `hello` again), `{ alive }`, which is nothing to do, and `{ closed }` last, with why. The machine never asks for a joining itself. `{ closed: 'another line of this sign-in opened' }` ends this run (exit 1) and the line is not opened again, so two runs signed in as the same person never knock each other off in turn. `401`: the session ended, and the machine stops (exit 3), saying to sign in again; `400` and `403` (not her own computer): it stops with the host's sentence (exit 1); `404`: a host that does not take a connected machine (exit 1); anything else, or the line dropping, is tried again after `MACHINE_RETRY_FIRST_MS`, doubling up to `MACHINE_RETRY_MAX_MS`.
- `POST /api/machine/up` with each answer, the frame's `n` and one of `{ hello: { name, system } }`, `{ ok: true }`, `{ refused }`, `FilesListed` for a look, `PullListed` and `PulledPiece` for a copy, `{ gives: { allowed } }` for what it gives now (each folder allowed now and how) → `200 { ok }`; `409` while the line is not joined, which the machine leaves.
- `POST /api/machine/report` with `MachineReport` (`machine`, `name`, `system`, `allowed`, `asks`, each `{ id, folder, agent, why, at }` with no `files`, `bytes` or `more`, since nothing of a folder is read before her answer, and `lately`), on the line's opening and whenever it changes → `200 { ok }`; `409` with no line open. Her page draws the machine's row and its request cards from this alone.

### A program on this computer asks her agent

`atelier ask "<question>"` and `atelier tell "<words>"` (`connect-says.js`, its copy of the core's `contract/machine-says.ts` held to the contract's values by `test/connect-says.test.js`) let any program run as her on this computer reach her own agent up the sealed line: `ask` prints the agent's answer, `tell` hands it a result and waits only for whether it was told. What goes up is words from her computer, never her instruction: her computer tells them to the agent as a line of the core's own, `machine-said`, on no message of hers, and the agent answers with its tool `machine_answer`; what it writes in her chat never comes here. Acting for her on those words (a message to a person, a change, a command) waits for a message of hers in her own chat.

```
$ atelier ask "is the invoice run done?"
yes, it ran at nine and sent four invoices
$ atelier tell "the backup finished: 312 files"
$ atelier ask "anything new?"
atelier ask: Bayard is not at hand now: nothing was told, ask again later
```

It works only while a run of `atelier connect` holds the sealed line for the person this computer is signed in as, and her agent is given this computer at Run as me (Connect in the Atelier app, or the level typed at a terminal): the verb checks that before it hands anything, and the run checks it again for every call. Else one sentence on stderr, nothing on stdout, exit 1. The answer is printed on stdout and nothing else, words alone, every character a screen hides made a space; a refusal on stderr. Her agent is told only while its session runs and is quiet with nobody at its keys: a session asleep or busy is never started or typed into, and the program is told at once that her agent is not at hand; nothing waits anywhere. One question at a time from this computer; at most the words' bound (`MACHINE_SAYS_CHARS`, the lower of it and her computer's) and her computer's bound an hour; an answer is waited for at most `MACHINE_SAYS_WAIT_MS` (the lower of it and her computer's) and `MACHINE_SAYS_MARGIN_MS`. Each call is one line of `connect.log` (`agent-asked`, `agent-told`, `agent-refused` with why, and how many characters), never the words, and never on her Profile page's list of what was done.

**How the verb reaches the run** is the file it watches, as the other verbs do: under `credentialsDir()`, a folder `says/` that only this user may enter (a folder, no link, her own, no rights for anyone else, checked at every use), `<ref>.ask` written whole (`{ kind, words }`, mode 0600), which the run takes by renaming it, and `<ref>.said` (`{ said }`, `{ told: true }` or `{ away }`) which the verb reads and removes; words not taken within `MACHINE_SAYS_TAKE_MS` are taken back and the verb says no run holds the line. A file left unread past `MACHINE_SAYS_KEPT_MS` is removed by the run.

**On the line** (sealed joinings alone): her computer's first frame says its bounds, `joined.says` `{ wordsChars, answerChars, answerWaitMs }`, and only then, while her agent is given this computer, does the hello say `says` after `run-whole`; to a computer that said none, nothing is ever sent. Up, unasked and with no `n`: `{ says: { ref, kind: 'ask' | 'tell', words } }`. Down: `{ n, heard: { ref, said } | { ref, told: true } | { ref, away } }`, answered `{ n, ok: true }`.

### A shell in her own computer

`atelier ssh` opens a shell in the workspace of her own 1:1, or runs one command there (`atelier ssh -- ls -la`), its output and exit code hers; `atelier ssh-config` prints the same as a block for `~/.ssh/config`, so `ssh my.atelier` does it too, and writes nothing (`connect-workspace.js`). Both work only while a run of `atelier connect` holds the sealed line for the person this computer is signed in as, and her computer told the door of its workspace on it: the system's ssh goes through a stream up that line (`atelier ssh-proxy`), signs in with this computer's own line key alone, and takes the one host key her computer told, never asking. With that block the system's own `scp`, `sftp` and `rsync` copy files to and from the workspace where her computer serves them (`scp my.atelier:notes.md .`). There is no forwarding of any kind.

A computer asleep is woken first: the run that holds the line asks the machines' door (`POST <door>/wake`, on this computer's own sign-in, for the one computer its bell is held for), one line on stderr says `atelier: waking your computer: this goes on once it is up`, and the session opens as the computer is joined; not joined within the time the door names, or not woken, one sentence says so and the exit code is 1. The door takes a bounded number of wakes an hour from one computer. It works while paused, and never once disconnected. The agent's session is neither needed nor started: the shell is a space of its own beside it, with the same files. A program left running in it ends when the shell does. While bytes go either way on the shell, her computer stays awake; a shell with none for as long as her computer allows is closed there. The first shell after a wake waits for Storage to be there before it opens, for as long as her computer gives Storage to show itself. With an atelier older than the wake, a computer asleep is said not joined, as before. `ssh` waits up to `ConnectTimeout` for all of it, so a block `atelier ssh-config` printed before this version, with `ConnectTimeout 30`, gives up on a computer asleep while it still wakes: print the block again, or try a second time.

Say it plainly: the far end of this session runs as the workspace's own user, the same user as her agent. What she types and sees there can be read and changed by programs in that workspace. Never forward an SSH agent, or anything else, into it, and put the `atelier ssh-config` block first in `~/.ssh/config`, above any `Host *`, so nothing there adds forwarding to it.

Where the Atelier app keeps this computer's key in the Keychain, the block names the key's public half and the run's agent, and its ProxyCommand says `--agent`. A block printed before that is refused in one sentence: `the lines this ssh reads (~/.ssh/config) name this computer's key another way than it is kept now: type atelier ssh-config and put what it prints in their place`.

```
$ atelier ssh
$ atelier ssh -- 'cd files && ls'
$ atelier ssh-config >> ~/.ssh/config.atelier   # then put it first in ~/.ssh/config
```

### A shell in a room's computer

`atelier ssh <room>` does the same in the workspace of a room's computer, the room named by the label `atelier computers` prints for it; a command to run there goes after `--`, and `ssh-proxy` and `ssh-config` take the same word (`Host <room>.atelier`, for `scp`, `sftp` and `rsync` too). It opens for a member of that room who is a member of the company its computer belongs to, and only through the Mac's own run of `atelier connect`. `atelier computers` marks which take it, her own with `atelier ssh` and such a room with `atelier ssh <room>`: a room she sees only as an admin of its company, or one of a company she is not a member of, is not marked and opens nothing.

Say it plainly: the far end runs as that room's agent's user, and other members' agents work there. What she types and sees there can be read and changed by them. Never forward anything into it.

**One way** (`connect-guest.js`; core `contract/machine-line.ts` `GuestBellAsk`, `contract/machine.ts` `GuestJoined`). Such a shell goes over a guest line, a second line the run rings for that one computer beside her own: `POST <door>/guest { machine, computer }` on this computer's own sign-in, `computer` the label, answered as the bell is (`apart`, `joined` with its joining and vouch, `alive`, `closed` with why). Its vouch is checked as her own computer's, but only one of the kind `vouch-member` is taken, which her own line never takes, and never one for her own computer. Of what comes down it, the machine reads the first frame, `{ n, joined: { workspace: { chunkBytes, windowBytes, streams, key, user }, graceMs? } }`, answered `{ n, hello: { can: ['workspace'], on: [] } }`, and the frames of the streams it opened itself. Everything else, a run, a press, an ask, a look, a copy, words, or a stream that computer opens, is refused, one line in `connect.log` each: nothing is started, read, asked or shown. Past `MACHINE_GUEST_REFUSED` of them, or at a frame longer than `MACHINE_GUEST_FRAME_BYTES`, the line ends. The room is told nothing of what this Mac gives her own agent, and this Mac's own sshd is never started for it.

The line opens with the first shell. A computer not joined within `MACHINE_GUEST_WAKE_AFTER_MS` is asked awake (`POST <door>/wake { computer }`), one line on stderr says `atelier: waking <room>'s computer: this goes on once it is up`, and the line waits as long as the door says that may take; the door takes a bounded number of wakes an hour of one room's computer from all its members together, and past it the line still waits its own time (`MACHINE_GUEST_JOIN_MS`) for a computer that may be awake and only slow. Before the shell or the command starts, one line on stderr says where she is: `atelier: you are entering <room>'s computer, which the room's other members share`. Shells and copies to the same room share the line, at most `MACHINE_GUEST_LINES` rooms' computers are reached at once, and it is let go once none was open for `MACHINE_GUEST_GRACE_MS`, or the shorter `graceMs` its computer named, and with the run (Disconnect, quit): a room's computer has few places for all its members. Pause leaves it, as it leaves `atelier ssh`. Where nothing opened, one sentence says why and the exit code is 1; a door older than this answers `404`, said as `a shell in a room's computer needs a newer Atelier on the server`.

Each room's computer is kept apart from her own: `guests` in the host's entry by its id, with its line's key, the label it was entered by in `guestLabels`, and its workspace's key in `guest/<host>/<computer>/known_hosts`. A computer that comes back with another key is taken on the kernel's vouch and is a line of `connect.log` (`guest-key`). A label that leads to another computer than before, as it may when a room is made or renamed, opens nothing the first time (`guest-other` in the log): `atelier ssh` and `atelier ssh-config` say on stderr that `<room> now leads to another room's computer than before`, exit code 1, and the same command typed again takes the new one. A block printed for the computer before refuses the new one by its host key until it is printed again.

```
$ atelier ssh holidays
$ atelier ssh holidays -- 'ls files'
$ atelier ssh-config holidays   # then scp holidays.atelier:notes.md .
```
