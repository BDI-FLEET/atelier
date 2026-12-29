# The Mac's secrets in the Keychain

An app signed with a Developer ID keeps three secrets of its program in her login keychain, and once they are moved in no
file of them is left. Any other app, and the program run without the app, keeps them in files as before.

What it is for: someone who reads the disk or a backup finds none of the three, and copying a file no longer copies them. It
is not a wall against a program that runs as her: what such a program can still do is below.

## What is kept where, under `~/.config/atelier/` (folders 0700, files 0600)

| what | with the store | without it |
|---|---|---|
| this Mac's Ed25519 key for the line | `machine-key` in the item (its 32-byte seed); the public half in `app/<host>/key.pub` | `machine-key/<host>/key` |
| the line's own sign-in | `line-signin` in the item, with the host it is for | its entry in `line-signins` |
| the key the state is sealed with | `seal.key` in the item; what it seals in `app/<host>/machine.json` | `seal.key`, sealing `machine.json` |
| the digest of each program placed | `programs` in the item, the app's own, never given to the program | `placed.json` beside the program |
| whether the app updates itself | `app-update` in the item, the app's own, never given to the program | nowhere: such an app has no updater |
| the CLI's sign-ins | the file `credentials` | the same |
| the host key of the app's own sshd | the file `session/host` | the same |
| the host key the vouch named | the file `line/<host>/…/known_hosts`, public | the same |

The CLI's `credentials` is `atelier login`'s, which a Mac with the app does not need: `atelier` at a terminal acts on her
account by this Mac's own sign-in, each request signed by the app's run
([docs/CLI.md](../docs/CLI.md#your-account-through-this-macs-own-sign-in)). Where she typed `atelier login` the file stays,
for what a Mac's connection never does and for a host older than that. The sshd's host key only answers on
127.0.0.1.

## The item

One generic password for each host: service `cloud.atelier.connect.2`, account the host's folder name, holding every value by
its name (`Sources/Store.swift`), so whoever puts another item in its place puts away what was kept, and gets none of it.
The name is the item's alone: the app and its node are signed, and known, as `cloud.atelier.connect` and
`cloud.atelier.connect.node`.

- It lies in the login keychain, opened by its path under the home her account's record names. `HOME`, the default keychain
  and the list of keychains searched have no say: any program of hers changes those. Where it cannot be opened the app
  connects nothing and says so.
- It is the file-based keychain, which needs no entitlement, where the data-protection keychain needs an application
  identifier and a provisioning profile. iCloud does not carry it and it gives nothing while locked, but it is a file: a
  backup or a move to another Mac carries it, sealed with her login password.
- An item gives itself without asking to the program that made it alone, known by its designated requirement: the
  identifier and the team, the same for every version signed so. Any other program, the `security` command too, makes
  macOS ask her password; one "Always Allow" to such a question opens the item to that program for good.
- At every read, and before every write, its access list must name one program and the read must succeed with macOS kept
  from asking anything, which it does only for this app. Else the item is not used nor written into, and one sentence says
  so. That stops an item open to others, or made for another program, from being read or filled. **It does not stop one
  another program made for this app alone**: its access list is the same.
- The app opens it only where it was built for a team (`build.sh` takes it from the identity), its own signature is that
  team's Developer ID for this identifier, every file and all code in it is as it was signed, its node is the one that team
  signed, and the process that asks runs that node. It then runs only the program it carries or one whose digest it kept,
  for the host it was built for: what her defaults or the environment name in their place is ignored. One no longer as
  it was signed connects nothing. An app installed alone, its node and program beside it, has no store: nothing vouches
  for those two.

**The item of 0.32.4.** An app signed by the team reads the items of the name it was built with, for good, and the app of
0.32.4, whose item is `cloud.atelier.connect`, starts its program from files that can be changed after it checked them. So
this app keeps its own under another name, which that one never looks for, and at the first ask of a start, before anything
is read or written, moves over what lies under the old one:

| found | what happens |
|---|---|
| the old item alone | its three secrets are written into a new item in one step and read back, then the old one is taken away; she is asked nothing |
| both, as a move cut short or the app of 0.32.4 run again leaves them | the new one is used as it is, the old one taken away |
| the old one, and a keychain that is locked, or takes nothing | nothing is changed, the run ends in one sentence, and the next ask does it |
| the old one open to other programs, or made for another | the same, the sentence naming it; beside a new one it is only taken away |
| the old one with none of the three | it is only taken away |

The digests of the programs placed are never moved: a program of hers can have the app of 0.32.4 keep the digest of a tree of
its own. So this app starts with the program it carries, and one placed before is placed anew before it runs. The app of
0.32.4 put back finds no item and has her approve this Mac again, and so does this one on coming back after it, since the
state then goes with the other's seal. A fault found in what stands between the item and the code that runs takes one more
name.

**The bytes checked are the bytes that run.** Any program of hers can change a file between a check of it and node's reading
of it, so the app does not start node on a path. It reads every file of the program once into memory (`ProgramFiles` in
`Sources/Programs.swift`), holds the digest of those bytes to the one it kept of a placed program, or to the one of the
program it carries, built into the app's own program by `build.sh`, and hands node those bytes over the pipe only the two
share. What node runs first is built in too (`node-start.cjs`): it takes every file the run imports, at its start or later,
from those bytes, and refuses one that is not among them. The version of the program that the app shows her, and that the
run tells its updates by, is read from them too. Bytes of another digest start nothing, in one sentence. Node itself is
started held before its first instruction, let go once the code the system loaded for it is found to be the one the team
signed, and ended where it is not: a program put in its place is ended before the app lets it run. Any program of hers may
let it go before the app does, though (below). The run imports its own files and node's modules alone. What it starts as
processes of their own (ssh's relay, the session road's wrapper) node reads from the disk, and those are handed none of the
three secrets.

## The two sides

The program asks over the wire it shares with the app, one JSON object a line, and is answered by number
(`connect-store.js`). Only the run the app started has that wire, and the app adds the host itself.

    out  { state: 'store', id }                                          in  { store: { id, done: true } }
    out  { state: 'store', id, get: <name> }                             in  { store: { id, value: <base64> | null } }
    out  { state: 'store', id, put: <name>, value: <base64> }            in  { store: { id, done: true } }
    out  { state: 'store', id, forget: <name> }                          in  { store: { id, done: true } }

`{ id, why }` where it could not be done, `{ id, none: true }` where the app has no store. An app older than 0.32.4 is never
asked. One of 0.32.4 or later that does not answer, or cannot open its store, ends the run in one sentence, whatever is in
it; so does, once `app/<host>` lies there, an app that has no store or is older. Nothing is then removed or made. Else the
run keeps its files.

**The program goes back to 0.32.5 and no further.** Her host takes a release back by naming the version before it, and the
app follows, older than the program it carries or not, and starts that one from then on, until her host names another or she
installs an app that carries a newer one. This app, where it has a store, never fetches, places or starts one from before
0.32.5, whatever is named or lies placed: that of 0.32.4 moves files into the store, and joins with them, without her press,
and one before it finds nothing of what the store holds and has her approve this Mac again. Named one of those, the app goes
on with the program it runs, and nothing is said. To go below it she installs the older app, and approves this Mac again.
The app of 0.32.4 follows its host back to 0.32.4, whichever program it runs, and an app with no store to any version.

**Moved in once** (`connect-kept.js`), only where the store holds nothing of this host, and only on her press on Connect:
any program of hers could have written such files, so none is read into the store, changed or used at the host before it. So
after an update from a version that kept files, the key and the sign-in wait on the disk in plain form until she presses,
and for good where she never does. The page says what the press does, and it is the one word asked: the key and the sign-in
she approved go on. It says too that she sees it once, right after such an update, and that at any other time another
program wrote the files: on a Mac whose secrets were moved in before, only planted files, or a move cut short, bring it up.
Without her press the run ends, the files stay, and the next start asks again. Once those files joined this Mac, one line in
What your agent did names the agent and the person, so files of another's are seen for what they are. After her press each
secret is put, read back and compared, and only when all are is any file removed. It is not overwritten first: APFS writes
elsewhere, so that would leave the old bytes as they are. A step that fails leaves every file and says one line in What your
agent did; the next start asks and tries again. Another host's entry in `machine.json` keeps `seal.key` there for itself,
and this host's is sealed with a key of its own.

**Files found later** never take the place of what the store holds. They are left as they are, and one line in What your
agent did says so: a key in `machine-key/<host>`, the host's entry in `line-signins`, or its entry in `machine.json`. Where
no older `atelier` ran on this Mac, another program wrote them. An app from before 0.32.4 leaves such files: after
installing one she approves this Mac again, since that version finds no key and no sign-in, and on coming forward again the
store's own are used, or one more approval asked where the host ended that sign-in. The files the older one made stay, a
live sign-in in them, until she removes them.

**A move cut short** once the store holds all three is finished at the next start, on her press on Connect again: the files
hold the very key the store does, but who kept a copy of that key file from before the move could write any state beside it,
her commands switched on and another system's key among it. The new state is written first, the files go last.

**The state and its seal** belong together: where one is there without the other, or the state is not sealed with it, both
are begun anew and the sign-in is let go, so she approves this Mac again, and one line in What your agent did says why.

**The key** is held in the run's memory and offered to ssh by an agent of the run's own (`connect-agent.js`): it lists the
one key and signs an ssh sign-in by it, and refuses every other request and any other bytes. Its socket (0600, in a folder
0700, `agent/key.sock` in the run's door folder) stands only while an ssh of the line may sign in: from before a joining's
ssh starts until her computer's first frame, and for each `atelier ssh` until its stream ends or 30 seconds passed. ssh is
given `IdentityAgent`, `IdentitiesOnly yes` and `IdentityFile` naming the public half, the only way ssh takes an agent's
one key. `app/<host>/agent` points to the socket for as long, so the lines `atelier ssh-config` prints stay true; lines
printed before are refused at the run's door in one sentence.

**The sign-in** is handed to no process of the line's: the run dials the pipe itself, and ssh's ProxyCommand only carries bytes
to a socket that takes one connection. To the `atelier` command at a terminal the run gives it with each request that command
has signed (`{ ask: 'sign' }` at the run's door, by its token), only while "Use Atelier from the Terminal" is on. Alone it
opens nothing of her account: it can take this Mac's place at the machines' door until the run rings again, never join her
computer, which asks the key, and sign this Mac out.

**What the key signs** beside an ssh sign-in: the digest of one request at her host, made by the run itself of the method, the
path, the body's digest, the time and a nonce, and never bytes a program hands it (`machine-asks.js` `lineAskSigned`).

**Other processes of the program** (a terminal's `atelier connect status`, `forget`, `run off`, `off`, `logout`, `key`,
`atelier ask`, `atelier prompt`, the session road's wrapper) cannot read the seal, so they ask the run at its door with its token. What would
connect without the app says that the app connects this Mac.

**What each act forgets**, as with files: Pause and quitting nothing of the secrets; Disconnect in the app, `atelier connect
logout`, and a sign-in ended on her Profile page, the sign-in alone. No prompt (`atelier prompt`) goes up after any of them, and her own word on prompts stays as it was.
Disconnect is that logout, done by the program the app carries once the run is ended, whatever version the run was of: the
sign-in is taken out of the Keychain first, then the host is told with it, so a host that does not answer leaves none here
either, and the app says so. Where that program could not start or gave no word, the app takes the sign-in out itself.

**Node** starts without any `NODE_…` variable, `OPENSSL_CONF`, `OPENSSL_MODULES`, `SSL_CERT_FILE` or `SSL_CERT_DIR` of the
environment, and with `--disable-sigusr1` where it knows it (the pinned 24.24.0 does). A run that has the store
starts with `HOME` as her account's record names it and without `XDG_CONFIG_HOME`, so its files lie beside the store they
belong to; files kept elsewhere by such a variable are not looked for.

## What a process of the same user can still do

- Use what it read before the move: while the item lay under the name the app of 0.32.4 knows, a program of hers could read
  the three secrets through a copy of that app. Only approving this Mac again, with the item removed first, makes them
  worthless.
- **Perhaps, run a program at node's place with the wire.** Let one write inside the app between the check of its files and
  the start of node, and a program lies at `Contents/Resources/node` that is not node. It is started held, but any process of
  hers can let it go, as the app itself does (`SIGCONT`). Were that to come before the app looks at the code it runs, the
  program could leave behind a process that holds the wire, become the real node, and pass every look after; that process
  could then ask for the three secrets. Whether the moment is long enough to be met is not known, either way: it takes a
  signed app to try.
- **Put an item made for this app alone in the place of hers, with a state of its own**, under this name or, hers removed, the
  one of 0.32.4: the next start takes them for hers.
  It reads none of her secrets, but her Mac may join another person's computer and give it the whole Mac, with nothing asked
  of her; the app shows another agent's name. macOS lets any program of hers remove an item.
- Remove the item and `app/<host>`, and write files of its own: nothing is joined with them by itself, but the page then asks
  her as after an update from a version that kept files, and her press on Connect takes them. Files alone, beside what the
  store holds, are not taken. The same with a copy of the key file from before the move, where it removes `app/<host>` alone.
- Remove the item, or the state: she is asked to approve this Mac again.
- Put back an earlier copy of `app/<host>/machine.json`: its seal still checks, so a Pause since then is undone, and
  prompts are on again where that copy did not say that she turned them off.
- Ask the agent to sign an ssh sign-in in the moments its socket stands, and open such a moment itself, since it can read
  the run's token and ask for a stream as `atelier ssh` does. The agent protocol names no connection, so the agent cannot
  tell whose sign-in it signs. The key is not copied.
- Take the one connection of a joining's pipe before ssh does, and with the agent sign in as this Mac on it.
- Use what the program offers at a terminal: a shell in her own computer, a question to her agent, commands switched off, the
  sign-in signed out.
- **While your agent is given this whole Mac, speak to it as you**, with `atelier prompt`, unless you turned prompts off: any
  program of yours, one your agent left running here among them. The agent may act on it as on a message of yours for
  this Mac, and the program reads the answer; what still waits for your word in the chat, and what only the agent itself
  holds back from, is in [docs/CLI.md](../docs/CLI.md#a-program-on-this-computer-prompts-her-agent-as-her). It can also read or change the words and the answer of another
  program's prompt as they pass through their folder, and take lines out of the log, or put lines in. Once you turned
  them off in the app, none of it can turn them on by a verb, a file or a variable; a program let to click for you in other
  apps could press what you can press. None goes up while Atelier is paused, disconnected or quit.
- Move where the run makes its door and its agent's socket, through `TMPDIR` in the environment the app is started with.
- **Once "Use Atelier from the Terminal" is switched on, act as you on your account**, with the `atelier` command or at the
  run's door as it does: your computers, your rooms' and your apps on them, your companies; read logs, run a command, push a
  version, copy or replace data and files. A command your agent runs here is such a program. Never money, your saved logins
  and cards, your approvals (a request your agent made of this Mac among them) or what cannot be undone, like deleting a
  company: her host refuses those to a Mac's connection. It has the run sign each request and never has the key, so it stops
  with the run. Remove, or Disconnect, ends it; Pause does not.
- Use her terminal's own sign-in (`credentials`), a file as before, where she typed `atelier login`: that one is her whole
  account.

What it should not do: attach to the app or its node and read their memory, which the hardened runtime refuses without
`get-task-allow`, and neither carries it. What was on the disk before may stay in older snapshots and backups: removing the
item, and approving this Mac again, makes a new key and a new sign-in, and those worthless once the old sign-in is ended on
her Profile page.

## The update key

It is not a secret of this Mac's app but of whoever makes the releases: it signs the list that names the newest Atelier
(`README.md`, The list of versions). The app holds public halves alone (`update.keys`, built in by `build.sh`).

- **Where it lives.** In the Secure Enclave of the Mac that makes the releases, made there by `mac-app/update.sh new`; it
  never leaves the chip and is in no keychain. What lies in `~/Library/Application Support/Atelier release/update-key`
  (0600) is the chip's own sealed handle of it, of no use on another Mac. Every signature waits for a finger or the Mac's
  password. The tool is compiled from the sources at each run and holds no entitlement.
- **The spare** is a key in a plain file, on a stick or paper, made by `mac-app/update.sh spare <file>`, for the day that Mac
  is gone. Whoever has the file signs with it, asked nothing: it lies on no computer.
- **One curve.** The enclave makes P-256 keys only, so both are P-256 and a signature is checked one way. The list names its
  key by an id made of the key's own digest, and `update.keys` says of each whether it is the enclave's or the spare.
- **Taking one back.** A key's line removed from `update.keys` is believed by no app built from then on. The apps already
  out believe it until they are replaced.

**What someone holding the GitHub account alone can do**, without either key: not have an installed app update to a build of
theirs, nor to an older one of ours, since a list needs a signature and a newer version. They can take the list away or put
back one signed before, and so hold updates back. They can put another file where a person downloads the app by hand: there
Apple's check at the first opening is what remains, and it accepts any developer's notarized app, not ours alone. And they can
change this repository: what is built from it is what gets signed, so a release is built only from a commit that was read,
`update.keys` in it too.

**What a program running as her on that Mac can do**: ask for a signature, with a sentence of its own in macOS's question, and
have it if she answers. So she answers one only while `release.sh`, or `update.sh new`, waits for it. It can remove the
handle: the key is then gone, and the spare is what remains.

## What the updater keeps and writes

The app alone keeps one value more in its item, `app-update`, which the program can neither read nor write: whether she
switched updating off; which newer app waits beside this one or was put in place of the one before it, by its version, its
folder and the digest its signature gives it; how often a version was tried; and which one was put back, and when. A value that says nothing it knows is taken
for off. A program running as her can remove the item, as before: updating is then on, as it begins, and what waited is let go.

It writes in one place more, `.Atelier-update` beside the app, a folder that is hers alone: the zip of a newer app, that app
unpacked, and, once the two are exchanged, the one before. The folder goes once the newer one has joined, or the one before is
back; an app dragged to
the Trash before that leaves it behind. The app itself it replaces whole, never a file in it, and never with more than her own
rights. What a program running as her can still do: change the newer app where it waits, which is then not put in place, since
its signature is looked at again before and after; change the one before where it is kept, which is then not put back; quit and open Atelier, which puts in place sooner what would be anyway; or,
where macOS lets it, replace the app by another itself, as it could before. It cannot have an app put in place that the key
did not name and Atelier's developer did not sign, nor an older one.

## Not built

- An agent that signs only for her own computer's ssh server: ssh's newer form of a sign-in names the server's key, and it
  could be held to that.
- Windows' and Linux's stores, which would answer the same words.
- A key in the Secure Enclave, signed for by the app: it never leaves the chip, so even the app could not give it away. The
  chip makes P-256 keys only, so the line's key type changes in the contract and on her computer.
