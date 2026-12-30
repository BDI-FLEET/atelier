# Changelog

Still pre-1.0 — anything in the shell surface (URLs, ctx shape, config schema) can move between minor versions until 1.0. The pace will slow as real users land, but for now: assume any 0.x bump may break a module that hardcoded an internal.

## 0.38.0

**Private network (test).** Where your Mac and your own computer share a private network you switched on yourself, `ssh` between them may go through it in place of the line, once you type `atelier connect tunnel on` at a terminal: `atelier ssh-config --tunnel` for your own shell, and your agent's commands to an `sshd` that listens at this Mac's own address in that network, for your computer alone, only while your agent is given this whole Mac. Pause, Disconnect, quitting, `atelier connect tunnel off`, the network going and the end of the line itself each end it with every connection it took; a command that ran on one goes on only where 0.37.0 says it does, and Pause, Turn off, Disconnect and quitting end it at once. Nothing is left listening where the program was killed. It is off unless your computer names such a network, and never leads to a room ([docs/CLI.md](./docs/CLI.md#ssh-through-a-private-network)).

## 0.37.0

**A command your agent runs on this Mac survives a short break of the line.** Until now it ended the moment the connection did, as when your Wi-Fi dropped for ten seconds. Now it goes on here for at most two minutes without a line, and once your computer is back it is told what came of it, once. What a command printed waits meanwhile in this program's memory alone, never on the disk. Pause, Turn off, Disconnect and quitting end every command at once, also while the line is gone, and drop what waits; a Mac that slept longer ends them as it wakes; and only the very computer that asked a command can have what came of it. It needs a computer that knows this too; with any other a command ends with its line, as before.

## 0.36.1

**Commands your agent runs at once on this Mac start together, over one connection.** Your computer keeps a connection for your agent's commands, and until now it carried one at a time: each further command at the same moment first opened a connection of its own, a few seconds on a slow road. Now one connection carries as many commands as may run here at once, three. Each is still checked by itself on this Mac before it runs, one that fails or is stopped ends no other, and Pause, Turn off, Disconnect and quitting end them all at once. It needs a computer that knows this too; with any other everything goes on as before.

## 0.36.0

**A connection your computer keeps for your agent's commands is no longer taken for a command at work.** Your computer can keep the connection of one command for the next one, so the next starts sooner. Until now the Mac counted it as something running: a new version of its program, a change of what you gave your agent and "Restart Atelier to update" waited for it. Now only a command that runs makes them wait. For the rest the Mac asks your computer to let go of the connections no command is on, and goes on once they ended; with a computer that does not know that ask it closes them itself, never while a command runs. Pause, Turn off, Disconnect and quitting end everything at once, as before.

**After a sleep of a minute or more the Mac connects again at once** instead of waiting to find out that its connection is gone: the app tells its program when the Mac is about to sleep and when it woke, and with an app that does not say so yet the program sees it by the clock. A command that was running when the Mac went to sleep for that long is ended, as it was before. A shorter sleep, as a lid closed and opened again, changes nothing: the connection stays as it is, and a command on it goes on where the connection lasted.

**`connect.log` says the parts of each such connection**, under `session`: a `lane` started, answered and connected, and a `let-go` asked, answered and closed, by id and in milliseconds.

**The Atelier app opens when you log in to your Mac, and connects by itself.** It switches this on once, the first time this version is connected, and says so in "What your agent did". "Open at Login" in its menu shows what macOS says and switches it off or on again; once you switched it off, there or in System Settings, it stays off. Only the Atelier in an Applications folder does this.

**A newer Atelier that waits is there after a restart of the Mac too.** In an app that updates itself, "Restart Atelier to update" in the menu and the window puts it in place at once, as 0.35.0 says; quitting does so as well, and so does the next start, which logging in to the Mac now is.

## 0.35.1

**A command your agent runs on this Mac finds the Atelier app's own `atelier` first.** With another `atelier` installed on the Mac, an `atelier tell` or `atelier ask` inside such a command could reach that other one, which answered that it does not know the verb. Now the folder of the command the app installed comes first on the `PATH` of what your agent runs, the rest of the `PATH` as it was.

## 0.35.0

**On a Mac connected to your atelier with the Atelier app, `atelier` in the Terminal works as you, with no `atelier login`.** What you can do on your atelier's pages you can ask here: your computers and your rooms', your apps (`push`, `clone`, `releases`, `logs`, `run`, `config`, `data`, `files`), the catalog and `install`, sharing an agent ([docs/CLI.md](./docs/CLI.md#your-account-through-this-macs-own-sign-in)). It is on only where you switched on "Use Atelier from the Terminal" in the Atelier app, which installs that command; Remove there ends it, and so does Disconnect. If you had installed it before this version, it is on from now on, with nothing to approve again: press Remove if you do not want it. On Linux, on a server and on a computer without the app, `atelier login` stays the way.

**What it never does, whoever asks:** move money, see or use your saved logins and cards, approve anything or make a sign-in for you, or do what cannot be undone, like deleting a company or an agent. You do those in your browser. `atelier agent` and `agent new` are not among what it does yet either: they still need `atelier login`.

**What that means:** any program that runs as you on this Mac can use it, a command your agent runs here among them where you gave it your whole Mac. What it runs on a computer and what it pushes is in your record as yours, from this Mac by its name. Copying the Mac's sign-in is not enough to act as you: each request is signed by a key that stays in the Atelier app, and your atelier takes each signature once, within two minutes.

**What goes to your own computer goes through the connection the Mac already holds**: `logs`, `ps`, `restart`, `run`, `config`, `data`, `files`, `artifacts adopt`, `apps adopt` and `memory adopt` print and exit as before ([docs/CLI.md](./docs/CLI.md#your-verbs-through-this-computers-line)). Without the app, `atelier connect verbs on` at a terminal switches that part on, for your own computer alone, and `atelier connect verbs off` ends it.

**It needs a host that knows this.** With an older one, with the switch off or with Atelier not open, nothing changes: `atelier` uses the sign-in `atelier login` made, or says how to make one, and that opening Atelier is another way.

**A verb wakes your computer** where it sleeps, says so in one line and goes on once it is up, as `atelier ssh` does.

**The Atelier app for a Mac updates itself.** Once connected, or some minutes after it was opened and could not connect, and then once a day, it looks for a signed list of versions on this repository's latest release, believes it only by a key it was built with, and fetches the newer Atelier it names. That one has to be signed by Atelier's developer and checked by Apple, and never older. The menu and the window say that it will be installed when you quit; quit, and it is there the next time you open Atelier, or press "Restart Atelier to update", which opens it again at once and tells you first where something is running on this Mac. The one before is kept until the newer one has connected: one that does not start, or does not connect in two minutes in which your atelier answers, is put back for it, and tried again another day, three times at most. "Update Atelier automatically" in the window is the switch; off, you are still told. It works where Atelier lies in your Applications folder and you may replace it there. An app built with no key does none of this, as every version before this one: this is the last you put in place by hand, once it is released with the key ([mac-app/README.md](./mac-app/README.md#how-a-newer-one-is-put-in-place)).

**A shell, a copy and a command each travel as an ssh session of their own** on the one connection the Mac already holds, where your computer takes them so: `atelier ssh`, `scp` and `sftp` into your workspace, a verb of the `atelier` command, and a command your agent runs on this Mac, which the Mac opens itself once your computer asked for it. Nothing reaches into the Mac, no forwarding is switched on, and Pause, what you gave your agent here and the bound on commands at once are as they were. With an older computer, or on Windows, everything goes as before.

**`atelier ssh`, `scp` and `sftp` keep their connection for a minute**, so the next one starts at once. A connection that is only being kept is not work in hand: Pause closes it at once, and it holds back neither a restart nor an update. The helper that signs with this computer's key goes as soon as it gave the one signature a sign-in needs.

## 0.34.0

**A program on your Mac can ask your agent to work on this Mac, as you.** `atelier prompt "<words>"` hands your agent a prompt and prints its final text alone; nothing of it goes into a chat ([docs/CLI.md](./docs/CLI.md#a-program-on-this-computer-prompts-her-agent-as-her)). It is on by default while your agent is given this whole Mac by Connect in the Atelier app, and off otherwise: any program running as you can then use it. You can turn it off under "Programs on this Mac" in the Atelier window, and it stays off, also after an update, until you turn it on again there. Your agent treats it as your message for this Mac. A message to anyone, your logins and cards, your other computers, publishing and anything that cannot be undone still wait for your word in the chat; an email or a purchase your agent could make by itself is held back by your agent alone. While Atelier is paused, disconnected or quit no program can use it. It needs an Atelier app that keeps this Mac's key in your Keychain, and a computer that takes prompts: an older one is said to be so. `atelier connect status` says whether it is on, and whether by default or by your choice.

**Your agent can run up to three commands at once on this Mac.** Only where your whole Mac is given by Connect in the Atelier app, so nothing is asked of you, and only with a computer that says it knows this: with any other, one at a time as before. Stopping one command ends that one alone; Turn off, Pause and Disconnect end them all. A command that does not end even when it is killed no longer keeps your agent waiting: the answer says that it may still run. "What your agent did" shows a line for each command, as before.

**Copies and downloads through `atelier ssh` are faster when your computer is far away.** How much could be on its way at once held every `scp`, `rsync`, `sftp` or command's output to under a megabyte per second across an ocean; now it is eight times as much, both ways, also into a room's computer, so your own connection is the limit again. It needs a server that says it takes this: with an older one the speed stays as it was, and nothing else changes.

**After Disconnect the window has its Connect button at once.** It came only once the connection had ended, some seconds after the window already said to press it. Pressed before that, it connects as soon as the connection has ended.

**Disconnect signs this Mac out also where your atelier runs an older program.** The Atelier app runs the version of its program your atelier names. Where that was one from before 0.33.0, Disconnect ended the connection and forgot the sign-in on this Mac, but your atelier was never told: the window said to sign this Mac out on your Profile page too, and until you did, that sign-in stayed there. Now the app does it with its own program, whatever version held the connection. If you pressed Disconnect in 0.33.0 and the window said so, look at your Profile page and sign out what you no longer use.

**The app no longer shows this Mac connected, not connected and connected again as it starts.** That happened where it went from its own program to the one your atelier names. It now says "Connecting…" until it runs the one it stays with.

**"What your agent did" says "Updated to" only where the program got newer.** Where your atelier asks for an older one than the app came with, the line now says "Program · Using 0.32.5, as your atelier asks".

**The Local Network row no longer goes on saying "Allowed" after you switched it off in System Settings.** When you open the Atelier window or come back to it, the row says that this is what macOS last said, with "Check again" beside it; before macOS 27.2 it looks again by itself once macOS has answered since Atelier was opened. From macOS 27.2 on it does not, since you can take Atelier off macOS's list there, and looking would then bring macOS's question without your press. "Check again" now always checks: where macOS had answered since Atelier was opened, it used to open System Settings instead.

**The question before you press Connect says one thing more**: your agent can work on this Mac at any time, also when you have not just written to it.

**A command that names no computer acts on your own, whether you have one or twenty.** `atelier attach`, `atelier agent attach`, `atelier agent`, `agent new`, `agent primary` and `atelier clone <app>` now always take the computer of your own 1:1 where you name none, and no command asks you to pick one any more. Before, `attach` and `agent attach` took your one computer and, once you had several, stopped and asked which. In an app's folder `attach` and `agent attach` still go to the computer its remote names ([docs/CLI.md](./docs/CLI.md#which-computer-a-verb-acts-on)).

**`own` names your own computer** wherever a computer's name is taken: `atelier attach own`, `atelier remote own`, `atelier files push ./research own:/research` (or just `:/research`), `atelier ssh own`. For a program, `atelier computers --own` prints its name and nothing else, and `atelier computers --json` prints the whole list, with `own` true on that one.

**On a Mac connected to your atelier, a command acts there, with one login or five.** Before, once you were signed in at several hosts, every command stopped and asked for `--host`, though the Mac was connected to one of them. Now it takes the host you approved this Mac at, in the Atelier app or with `atelier connect`, also while Atelier is paused or not open, until you press Disconnect or run `atelier connect logout`; `atelier whoami` says `paired with this computer`. `--host`, `ATELIER_HOST` and an app's remote still come first. Not signed in there, a command says so, and `atelier login` signs in at that host. Approved at several, a command names them and asks you to choose ([docs/CLI.md](./docs/CLI.md)).

**No command stops to ask you something on its way any more**, so it does the same at a terminal as in a script. `atelier data pull` over a `data/` that is there needs `--yes`; `atelier data push` and `data restore` need `--confirm <app>`, and say so with what they would replace; `atelier update` leaves a module you edited alone and says to use `--merge` or `--overwrite`; `atelier package` takes the chrome a module pins along unless you give `--no-chrome`; `atelier publish` prints the two lines that realign a mirror instead of offering to run them. Scripts that already gave these flags work as before.

**What to change in a script:** `atelier clone <app>` of an app that is not on your own computer needs `--computer <computer>`, where before it was found by itself as long as one of your computers alone ran it, or you looked after it on one alone; the command says so and exits 2. With no computer of your own, `attach` and the `agent` commands need one named, where before they took the only one you had.

## 0.33.0

**The Atelier app for a Mac says what it is before it opens the browser, and shows in one list what macOS needs you to allow.** On a Mac not connected yet the app opens a page of its own first; your browser opens only once you press "Continue in your browser". After you signed in and pressed Connect, the same window shows a checklist: Full Disk Access, Accessibility, Screen & System Audio Recording, Automation, Local Network (from macOS 15 on) and, last, using Atelier from the Terminal, each with a line saying what it is for. "Set up" goes through them one after another, "Skip" leaves one out, and a row says by itself once macOS gave it. macOS is asked about a row only after you pressed a button of the list. Where macOS reopens the app in between, the list comes back at the next row, which waits for your press; Screen Recording shows once Atelier is reopened, and its row has a button for that. The window comes forward without taking the keyboard from what you are doing. The last page says which agent this Mac is connected to, by its name, says so only while your agent's computer is connected, gives three messages to try, and shows where Atelier is in the menu bar. The app works with what it has: looking into folders and copying need Full Disk Access alone, the others are for commands your agent runs that click, take a picture of the screen, use another app or reach a device on your network. macOS asks once more for each further app your agent uses, like Music or Mail, in a window on this Mac's screen, and the command waits for your answer: the list and the last page say so. "Open Atelier…" in the menu, or opening Atelier again, brings you back at any time: see below. An app already connected shows the list once after this update, but not for the Local Network alone. It comes with the app: download it again to have it.

**Atelier has a window of its own.** "Open Atelier…" is the first line of the menu, and opening Atelier again from the Finder, Launchpad or Spotlight shows the same window. It says whether this Mac is connected, to which agent and as whom, with Pause and Disconnect; what macOS allows, each with its button, also what you skipped; what your agent did today; and whether you can use Atelier from the Terminal, with Install and Remove. One press on Install is enough: it asks a new Terminal window's own shell what it finds, writes its one line only into the file where that helps, `~/.zprofile` or `~/.zshrc`, and takes it out again where it does not; where no line helps, it writes none and says what you can do. Remove takes out every line an earlier version added too. It takes the place of "Let Atelier read every folder…", "Install the atelier CLI…" and "Remove Atelier from the Terminal" in the menu. Opening it asks macOS nothing, and closing it leaves Atelier running. When a newer Atelier is needed, the menu and the top of the window say so, with a button that opens your atelier in the browser and how to put the new one in place.

**Disconnect now also signs this Mac out.** It asks you once more, then ends the connection and forgets this Mac's sign-in, here and on your Profile page. To connect again you approve this Mac in the browser, as the first time. What macOS allowed and the atelier command stay. Pause is the way to stop for now and come back with one press. Before, Disconnect kept the sign-in. Where your atelier cannot be reached the sign-in is forgotten on this Mac all the same, and the window says to sign it out on your Profile page too; `atelier connect logout` says so as well.

**The Atelier app for a Mac comes as a disk image.** Open it and drag Atelier onto Applications. Each release holds one for a Mac with an Apple chip and one for a Mac with an Intel chip, signed and checked by Apple as the app in it is; the zips stay beside them under the names they had.

**macOS now asks you when your agent first needs the microphone, the camera, Bluetooth, your contacts, calendar, reminders or photos.** It refused them without a word before. Atelier itself never asks for them: the question comes on this Mac's screen when a command of your agent reaches for one, and your answer counts for every command of your agent. The window shows what you answered. Your location stays closed.

## 0.32.5

**Three ways a program running as you could get past the Keychain in the Atelier app for a Mac are closed.** Download the app again to have all three: an update your computer places brings the first alone.
Files an earlier version kept this Mac's key and sign-in in are used only once you press Connect: the page says that it found them, that the press moves them into your Keychain, and that you see it once, right after updating from such a version. At any other time press "Not now": another program wrote those files. What you approved in the browser stays approved, and once those files connected this Mac, "What your agent did" names the agent and the person they connected it to. Until you press, they stay on the disk as they are and nothing is connected. Before, the app took such files by itself, also where another program had written them.
The app reads its program once, checks those bytes, and gives node these very bytes to run, where it used to start node on files that could be changed after the check. An update it placed is started the same way, and the version the app shows is the one in those bytes. Node is started held, and let go once its own code is checked. Anything changed starts nothing, and one sentence says so.
This Mac's secrets move into a new item in your Keychain that the app of 0.32.4 does not look for, since a copy of that app could be used to read them. It happens once, at the first start, and asks you nothing; the old item is taken away. An update placed before is fetched again before it runs. If you go back to the app of 0.32.4 you approve this Mac again, and once more when you come forward. This app no longer follows your computer back to the program of 0.32.4, which would take files without your press: it goes back to 0.32.5 at the lowest.
What a program running as you can still do is in [mac-app/KEYCHAIN.md](./mac-app/KEYCHAIN.md#what-a-process-of-the-same-user-can-still-do).
`atelier ssh <room>` opens a shell in the computer of a room you are in, or runs one command there after `--`, the room named as `atelier computers` prints it; that list now says which computers take it. `atelier ssh-config <room>` prints the block for `ssh <room>.atelier`, for `scp`, `sftp` and `rsync` too ([docs/CLI.md](./docs/CLI.md#a-shell-in-a-rooms-computer)). A room's computer asleep is woken first, a few times an hour for all its members together. It is one way: that computer can open, run, read, copy and ask nothing on your Mac. The far end runs as that room's agent's user, and other members' agents work there, so nothing is ever forwarded into it, and one line says whose computer you are entering each time. Where a room's name leads to another computer than the one you entered by it before, nothing opens the first time and one sentence says so; the same command typed again enters it. It needs an Atelier on the server that knows it; an older one is said to be so.
A word straight after `atelier ssh` is now a room: a command goes after `--`, as its usage always said.

## 0.32.4

**The Atelier app for a Mac keeps this Mac's secrets in your Keychain.** The key this Mac connects with, its sign-in for that connection and the key its settings are sealed with are no longer files on the disk: the app, signed with a Developer ID, keeps them in your login keychain, in one item that macOS gives to Atelier without asking and to no other program unless you allow it. What was in files is moved in once, at the first start, and the files are removed only once every copy was read back; this update asks you to approve nothing again. Going back to an older version does: it finds no key, so you approve this Mac again, and the files it makes are left where they are, unused, when you come forward. ssh signs in through a small agent of the app's program that stands only while a connection signs in. This keeps the three out of a copied file and a read disk, not from every program that runs as you: such a program can still use the connection while it is open, as `atelier ssh` does, and one that changes the app's program in the moment it starts can still read them ([mac-app/KEYCHAIN.md](./mac-app/KEYCHAIN.md#what-a-process-of-the-same-user-can-still-do) says what is open).
Lines you put in `~/.ssh/config` with `atelier ssh-config` before this name a key file that is gone: `ssh my.atelier` says so in one sentence, and `atelier ssh-config` prints the new ones. At a terminal beside the app, `atelier connect`, `again`, `stay on` and `key again` say that the app connects this Mac; the other verbs work as before.
The app starts its program without node's own switches from the environment (every `NODE_…` variable among them) and with node's inspector closed to a signal, and keeps the fingerprint of each update it placed in the Keychain, so an update changed afterwards is not started, even with its record changed beside it.
A release that went wrong is taken back by your computer naming the version before it: the app goes back to that one and stays on it until another is named or you install a newer app. An app that uses the Keychain never goes back below 0.32.4, since an older program would find no key there and ask you to approve this Mac again. In "What your agent did on this Mac", sentences about updates and this Mac's secrets are short and whole in their row.
A signed app that finds one of its files or its signature changed, or cannot open your login keychain, connects nothing and says so. An app not signed with a Developer ID, one installed with its program beside it rather than inside, and `atelier connect` without the app keep files as before.
`atelier ssh` wakes your own computer where it sleeps, says so in one line and goes on once it is there; the block `atelier ssh-config` prints sets `ServerAliveInterval 0`, so a shell you forgot does not keep your computer awake.

## 0.32.3

The atelier CLI the Atelier app places holds every verb your computer uses with a host, not only the connecting ones: `atelier computers`, `create`, `remote`, `clone`, `push`, `releases`, `logs`, `ps`, `restart`, `run`, `config`, `data`, `attach`, `agent`, `agents`, `files`, the adopt verbs, `catalog` and `install`, signed in once by `atelier login --host <url>`, with nothing else installed ([docs/CLI.md](./docs/CLI.md#getting-the-command-from-the-host)). The package the host hands its installers is the same one. A bare `atelier`, `start` and the verbs that run or build an instance here (`add`, `update`, `package`, `publish`, `list`) say in one sentence that this copy runs no instance.
An app already installed gets it by its own update, nothing to download: once the update has connected, the atelier CLI keeps these verbs for itself, so where a full atelier is installed elsewhere on your PATH, `atelier push` and the other verbs above run from the app's program, signed in by the same `atelier login`, and a bare `atelier`, `start` and the instance verbs still go to that one.
The Atelier app for a Mac is signed with a Developer ID and checked by Apple, so macOS opens it without the warning about an unknown developer. To macOS it is another app than the one signed for a single build before it, so it asks for Full Disk Access once more.

## 0.32.2

**The Atelier app for a Mac brings its own program up to date, and your own computer vouches for every update.** Your computer says, inside the sealed connection only it and this Mac hold, which version of the program to run, where its package is and the package's fingerprint. The app's run fetches it (from an https address or your atelier only, within a size and a time), keeps it only when its fingerprint matches, and unpacks only plain files inside it. It is kept outside the app, in `~/Library/Application Support/Atelier/programs/<your atelier>/<version>/`, one folder for each atelier, so the app itself never changes and macOS asks nothing again. The swap happens only while nothing runs: no command, no `atelier ssh` session, no stream. Otherwise it waits, or comes at the app's next start. The app checks the program's files against the fingerprint it recorded before it starts it, which notices damage but not another program running as you, gives a new one two minutes to connect, and otherwise goes back to the one before; it tries that version again at a later start, three times in all, before it lets it be until another is told. A kept program gives way to the app's own program where the app carries a newer one, and where it did not connect on three starts in a row, said in "What your agent did": a Mac never needs a folder removed by hand. It follows a release rolled back too. "What your agent did" says "Updated to <version>", "An update was refused: its fingerprint did not match" or "An update did not connect: back to <version>". The menu names the app's and the program's versions, and where an update needs a newer app it says "A new version of Atelier is ready: download it from your Profile page".
The atelier CLI and the lines `atelier ssh-config` prints run the program the app picked, through a small pointer the app writes, and the app's own program when there is none; the verbs the atelier CLI keeps for itself, before it hands the others to another atelier on your PATH, are that program's, written in again whenever the app starts or keeps an update.

## 0.32.1

The Atelier app for a Mac offers to install the atelier CLI, so a terminal and a program on this Mac can type `atelier ssh` and `atelier ask`: it says first the one file it places in `~/.local/bin` and the one line it may add to `~/.zprofile`, and its menu removes both again. `atelier --version` prints the version.
Where `~/.local/bin/atelier` is a file that is not the app's, the app says so and offers "Replace it": the file is first moved, as it is, to `~/.local/bin/atelier.before-atelier-app` (numbered where that name is taken), and Remove the atelier CLI puts it back.
The app asks a new terminal window's own shell too: where `~/.zshrc` (or an existing `~/.bashrc`) puts another atelier first, the same marked line goes at its end, shown before Install, and an install a window does not find first is offered again with that one line; Remove takes it out.
The atelier CLI the app places keeps the verbs it does not have: `atelier push`, a bare `atelier` and any other verb the full atelier CLI installed elsewhere on your PATH knows still go to that one; `atelier --verbs` prints the verbs a copy knows, and the app writes them in at Install and again when it is updated.
The app carries the brand's mark, four rounded squares, as its icon, on its pages and in the menu bar.
The menu's first line reads "Connected to" your agent's name, with your name under it.
`atelier ssh`, `ssh-proxy`, `ssh-config`, `ask` and `tell` with no `--host` go to the host whose `atelier connect` holds this computer's line now, instead of asking you to choose among the hosts `atelier login` signed in at; `ssh-config` writes that host into the block it prints.
While paused, the menu says what is true: your agent cannot run anything on this Mac, your own `atelier ssh` still works, and Disconnect closes both.

## 0.32.0

**A plain ssh from this Mac into your own computer.** While this Mac is connected, `atelier ssh` opens a shell in the workspace of your own computer, and `atelier ssh -- <command>` runs one command there and gives its output and its exit code. `atelier ssh-config` prints the lines for `~/.ssh/config`, so that `ssh my.atelier` works from any program on this Mac. It travels inside the connection this Mac already holds; the computer's SSH server is checked against the key the computer told this Mac, so ssh never asks whether to trust it. A shell and commands only in this version: no scp, no sftp, no forwarding. Nothing of it wakes or disturbs your agent's session.

## 0.31.2

Your Profile page says what you gave on a Mac as soon as you press Connect, also while your agent's computer is asleep.

## 0.31.1

**Commands over the SSH session run on a Mac connected by the app.** The app's program now carries the small program macOS's sshd starts for each command, so a command the agent sends over the session runs and its output comes back, and whatever goes wrong there is answered as a refusal rather than left without an answer.

**The app asks once for Full Disk Access.** As soon as this Mac is connected, where macOS does not give Atelier Full Disk Access, the Atelier app for a Mac shows one page, once, that says why and opens System Settings at that list: with it given, macOS no longer asks about Desktop, Documents, Downloads and other disks one folder at a time (after an update it may ask to switch it on again). "Not now" is kept and the page is not shown again on its own; the menu offers it while the access is not given.

**Connect, Pause and Turn off reach your agent's computer at once:** on a Mac never connected before, pressing Connect now gives the agent the whole Mac from the first moment (before, the agent was refused every command), and Connect, Pause, Resume, Turn off or a changed level while connected are told to the agent's computer straight away, by starting the connection again quietly once nothing is running on it. The app shows nothing of this.

## 0.31.0

**Any folder, nothing asked, for a Mac connected by the app.** Where the whole Mac is given, the agent looks into and copies from any folder of it directly, as it already runs commands there. A folder is never asked of the person: no dialog, no line at the terminal, no card on their page. Only atelier's own files stay closed, and a link is still never followed.

**The Mac reaches its agent: `atelier ask` and `atelier tell`.** Any program or terminal on a connected Mac sends the person's agent a question and prints its answer, or tells it something and returns at once. It works only while the Mac is connected and given to the agent, and is bounded in length and by the hour.

**The agent's computer opens its own SSH session into the Mac.** Where the whole Mac is given, the Mac starts macOS's own sshd as the person, reachable from inside the Mac alone, open to one key made on the agent's computer and bound to one program, with no terminal and no forwarding. Commands then travel by that session, inside the connection the Mac already holds. It ends at Pause, at Turn off and at Disconnect. A computer that cannot open such a session keeps the earlier way.

**Removed: the wall.** A command on a connected Mac starts one way only, as the person, through their own login shell. The sandbox profile, the terminal's "what it cannot do" look and the levels below "Run as me" no longer run anything.

**Longer commands.** A command may be 8000 characters long.

## 0.30.0

**The Atelier app for a Mac, a first version** (`mac-app/`): a menu-bar app that is the person's side of the connection. It opens the sign-in, asks once "Connect this Mac to your agent?", shows what the agent did, and has Pause and Disconnect. It carries this program and starts it itself (`atelier connect app`), so a person needs no terminal and no Claude Code. Built for one Mac with `mac-app/build.sh`; an app for other people still needs a developer signature and a node carried inside it.

**The whole Mac, nothing asked, for a Mac connected by the app.** Her press on Connect in the app gives her agent the whole computer as her: any folder, every command, no wall, none asked and none refused by its name. Only atelier's own files stay closed to a command. It is set by that press alone, never by a frame or the Profile page, and holds only where her computer knows it. A Mac connected at a terminal keeps its levels as they were.

**Removed: questions to your saved Claude chats, questions to your running Claude Code sessions, and tasks for a new Claude Code session.** Your agent works on a connected Mac itself, by commands; nothing on the Mac needs Claude Code. `atelier connect chats off` and `tasks off` are gone with them. A Mac connected by an earlier version keeps its record whole: what it kept of these is read once and dropped.

**The app is published by this repository** (`.github/workflows/app.yml`): the app alone for an installer, and, where the repository names its host, the whole app for a Mac with Apple's chip and for one with Intel's, each with its sha256.

## 0.29.0

**Full access now runs commands as you, with no wall.** At the new level "Run as me, with no wall" a command runs through your own login shell with your own tools and logins, so git, installs and downloads work as commands, on any Mac, whether or not the wall can be proven there. A command that deletes or changes the system still asks you each time, and so does a line with quotes, pipes or redirects, whose program cannot be read from its words. The administrator's tools, the password tools, the system's settings and the scripting of other apps stay refused by name. The level is set only at this computer's terminal, by typing its name; your Profile page can lower it and never raise it. Choose it only for a computer you would let your agent sit at. A Mac set to Full access before this version keeps "Run without asking" until you run `atelier connect` and pick Full access again.

**Longer runs and longer words.** A command may run ten minutes, a question to a session fifteen, a task an hour; questions, tasks and answers may be longer; a request waits fifteen minutes for your press. A task or question too long for a dialog is read on your Profile page.

**A task has a dialog of its own** on this computer, one task can be stopped from the terminal's menu, and what came of a task is kept across sleep and handed over at the next connection.

**The wall without the network is also taken as verified on macOS 27.0.1,** where its trial was run.

## 0.28.0

**Your own choices at this computer count wherever it is connected the sealed way,** also on a Mac where commands cannot run: questions sent without asking, any of your sessions, and tasks started without asking no longer fall back to a press on your Profile page there.

**The levels for commands have plain names:** Ask me first, Run the commands I allowed, Run without asking. At Run without asking, a command that creates or changes files, or runs a script, runs in the folder you gave without asking; a command that deletes, changes the system or reaches the internet still asks you each time. A command that downloads or sends asks, and on your press it is given the internet for that one run. Installers and git cannot work inside the wall: they are refused at once, and your agent can give a task to a new Claude Code session.

**One question or task for each message of yours.** Sending without asking now rests on a ticket the system stamps once for each message you write to your agent, within ten minutes of it.

## 0.27.0

**One setup, three ways.** `atelier connect` now starts with three ready setups (Read only, Work with me, Full access) or "Choose each one", shows a short summary of what this computer gives, and lets you change one line at a time. Folders are picked in the system's own window on macOS. `atelier connect` is never a dead end: where a connection already runs it says so and opens the same menu. After an update, a connection running the older program is moved to the new one.

**Your agent may give a task to a new Claude Code session on this Mac.** Off until you switch it on here by typing this computer's name. The session works as you, with your own tools and logins, outside the wall around commands, so it can change anything you can: switch it on only where you would let your agent sit at this computer. Each task waits for your press unless you say otherwise here.

**Questions to your sessions stay open until you close them,** and the setup asks at once how they are sent and to which sessions.

**Commands.** A command you approved may change files in the folder it runs in, and nothing outside it; what runs without asking can only read. The kinds you allowed always are listed and can be taken back one by one, and choosing Ask forgets them. Programs that cannot work inside the wall (git, pip3 install) say so before anything is asked. The wall reads Apple's developer tools, so python3 can start.

## 0.26.0

**Less asking, where you chose it.** A command that only reads and prints (like `ls`, `cat` or `grep`) in a folder you gave runs without asking; anything that changes, sends, installs or runs a script still asks. "Allow everything" can now be kept always, chosen at a terminal on this computer. A command that needs your answer while atelier runs in the background now shows a dialog on this Mac, with "Don't run" as its default.

**Questions to your Claude Code sessions without a press, if you say so here.** Where your computer offers the door, you choose at a terminal how your agent's questions reach your sessions: ask each time, without asking until atelier connect ends, or always; and whether only the sessions you marked or any session in the folders you gave. Without asking, a question is sent only when it rests on a recent message of yours in your own chat with your agent. A question for a session that is working waits until it is idle. Your Profile page can lower these and never raise them.

**The wall that would give a command the network is built and checked on this Mac at each start; no command is given the network yet.**

## 0.25.1

- A folder with hundreds of thousands of files is given to commands: this computer looks through it once as you give it, keeps that look true as the folder changes, and a command there starts without a wait. While the first look runs, a command there is told to ask again in a moment.
- An update keeps what this computer kept: the seal of a connection made by 0.24.0 still checks, so `atelier connect` no longer says the system's key changed after an update. A connection made or updated with 0.25.0 is confirmed once more with `atelier connect again`.

## 0.25.0

**Your agent may ask a question of a Claude Code session you have open on this Mac, where your computer offers it, and only once you press Send.** Where your computer offers the door to your running sessions (for now its copy of the system alone), you open it as `atelier connect` starts, and you mark each session you are willing to have asked by typing `/rename door-<a name>` in it; no other session is ever listed to your agent or sent to. Your agent's question waits on your Profile page as a card with the whole text the session would receive, the session's name and folder, whether it is idle, and the plain sentence that atelier cannot see the session's permission mode; `Don't send` comes first, and there is no Send always. Your press is signed by your computer's kernel and checked on this Mac against the exact text and the exact session (its id, process and start), so a session closed and opened again under the same name is not the one you pressed. A session working when you press Send gets nothing. The question goes into that session's own window, where you see it arrive, carried by one short run of Claude Code whose every message is read as it goes: a second message or another recipient ends it, nothing of it is passed on, and the door closes until you open it here again. The answer is the session's own message, its secrets hidden, and goes to your agent as a line in your chat; nothing is typed anywhere without your press. Each question spends one short run of your Claude usage and one turn of that session.

## 0.24.0

**Your agent may run a command on this Mac, once you switch commands on here, and only where the wall around a command holds.** As `atelier connect` starts it checks, once, that macOS can hold a command inside a wall (`sandbox-exec`, on the macOS the wall was verified on or a later one, one start check of `/usr/bin/true` under it). Where it holds, the setup at a terminal offers to switch commands on, only by typing this computer's name; every command your agent asks is classed first (some never run, some are always asked, the rest are plain kinds), asked of you at the terminal and on your Profile page unless your level lets it run, and runs under the wall alone, with a bare environment, from a throwaway folder, in a process group of its own ended at its time; your press is obeyed only once this computer checked the kernel's signature on it itself. `atelier connect run off` and Turn off on your Profile page switch them off at once ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**Where the wall does not hold, this computer says so instead of staying silent.** Its hello says it cannot run commands, so your agent is told before it asks that commands do not run on this computer and why, every ask and every press that would run one is refused in that same sentence, your Profile page says it in one line where the commands row would be, and the setup offers no switch (Turn off alone, where they were on). `atelier connect run off` works whether or not the wall holds.

## 0.23.0

**Where this computer stays connected, a window never holds the line once its setup is done.** A setup that switches staying connected on hands the line to the connection without a window (started, then looked for until it holds the line) with what it gave, your chats among it, and the window ends with `This computer is connected and stays connected. You can close this window.`; a window started where it stays connected and nothing holds the line starts that connection first and gives through it. Only where it does not come in time does the window hold the line, saying so, and closed or ended with Ctrl-C it starts that connection on its way out ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**A request in a window is asked in the system's dialog too**, so it is seen when the window is not: your first answer, in either, counts, and the other question is withdrawn. On macOS a dialog that cannot be shown raises the system's notice instead.

**Your Claude chats stay open as you gave them**, across reconnects and restarts, until you close them (`atelier connect chats off`, or your switch on your Profile page). The setup says `Yes, until you close them`, and a later run says since when they are open and how to close them, or that they are closed until you open them.

**The version the welcome line shows is package.json's, read in one place**, in the whole package and the connect-only one alike, and it is raised with every publish.

## 0.22.0

**A connect-only package for a computer that has nothing installed.** `node connect-package.js <folder>` writes `atelier-connect.tgz`: `cli.js`, every file `atelier login`, `whoami`, `logout` and `connect` reach through their imports (followed at each pack), a package.json of its own and `ws` carried inside it, so a computer installs it by unpacking it beside a node of its own, with no npm and nothing fetched. A host whose copy folder holds it hands it out at `/_atelier/cli/atelier-connect.tgz` as it hands out the package file, to a person signed in and to a GET its `cliTicket(req)` opens. A copy that holds only some files lists only the verbs it holds, and any other word is `not in this copy of atelier` (exit 2) ([docs/CLI.md](./docs/CLI.md#getting-the-command-from-the-host)).

**`atelier connect stay on` keeps this computer connected without a window.** Only once signed in, it has the system start `atelier connect background` each time you log in (a LaunchAgent of yours on macOS, a task at your logon on Windows, never with an administrator's rights), its lines in a log of its own; `stay off` ends it and removes it, `stay status` and `atelier connect status` say whether it is on. The setup at a terminal asks it last, No first, and on macOS says the system may then ask whether "node", atelier's own program, may access a folder in Documents, Desktop or Downloads the first time one is read. In the background a request is asked in the system's own dialog, one at a time, and your press there goes up as your press. A terminal run while the background holds the line gives what you chose to that line and ends. Which run holds the line is read from the run itself, never from a pid or a clock, and two starts cannot both hold it. Words from your agent, its computer or the host reach your terminal and the background's log as one bounded line, set apart from the question's own rows; a folder is asked at the terminal or in the dialog only when it can be shown whole. Every folder check reads where a path really is, so macOS's second spelling of a folder through `/System/Volumes/Data` is checked as the folder it is. On macOS a folder the system's privacy keeps closed is said in one sentence naming System Settings, Privacy & Security, Files and Folders ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**`atelier connect` at a terminal asks you what this computer gives, and asks your agent's requests there.** As it starts, it says what your agent may read here and lets you change it, as an installer asks: folders ticked with the arrow keys and Space (those allowed now, the usual places that are there, the folder you started it in, and another typed from your home folder), each checked as a request's folder is and given as "Always allow this folder" gives it, and one question for your Claude chats for this run, No first. Nothing is given until every question is answered; a second run says what is given and asks once whether to change it, Enter keeping it. While it runs, each request of your agent is asked there, Don't allow first, and your answer goes up as your press, the very op your Profile page's button sends, so it has the same effect; whichever press reaches your computer first is the answer, and the other place's question goes. With no terminal nothing is asked and nothing typed is read. Node's own terminal, no new package ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**`atelier connect` lets your agent ask your Claude chats, once you switch them on.** On your Profile page, "Your Claude chats on this computer" opens them for the run of `atelier connect`: your agent may list your Claude Code chats in the folders you gave this machine, and only those, even when a chat is named by its id (each one's project, title, when it changed and its size, read by plain code from the start and the end of its file, never the transcript; never a chat in a hidden folder, in apps' data, or made with `-p`) and ask one of them a question. A question is answered by a one-time copy of that chat (`claude -p --resume <id> --fork-session`), never the chat itself, with no tool and no MCP server, nothing that would prompt, from an empty folder of the program's own, within `CHATS_MAX_TURNS` and its own time, never a budget (Claude Code counts the resumed chat's whole past cost against one) (SIGINT, then SIGTERM); the question goes in on standard input, never among the arguments. The copy is asked not to save itself (`--no-session-persistence`); a file of it that appears all the same is removed by the id it reported, and when that id is not new nothing is removed and no answer is given. The answer leaves with its secrets hidden and counted, cut to its bound. The machine checks your switch itself as it checks an allowance; `atelier connect chats off` closes them at once, and they close when `atelier connect` ends; `atelier connect status` says whether they are open. A chat larger than `CHATS_CHAT_BYTES` (or your computer's lower bound) is refused before anything runs, none of your usage spent. It needs Claude Code 2.1.259 or newer, installed and signed in; it uses your own Claude usage; macOS only for now ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**`atelier connect` tells your computer what it gives when asked.** The frame `given` is answered with the folders allowed now and how, and whether your Claude chats are open, read fresh each time, so your agent sees what you gave here, also at a terminal while the line was held, and asks only for a folder not given ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**`atelier connect` connects this machine to your own 1:1's computer.** It holds a quiet line to the host as you, signed in, and opens it again by itself; it says once `Connected to <agent>. Nothing is allowed yet.` Your agent may ask to read one folder; the machine checks it by its names alone, reads nothing of it before your answer, and reports it to your Profile page, where you answer. It obeys your allowance only once it checked it itself (the kernel's signature with the key it kept, you as the one who asked, this machine, the request it holds and its folder's digest, the time within its clock's margin, an order never obeyed before, a folder no press can allow), reads only a folder you allowed and only to read (no hidden name, no link, no password or mail store, every path resolved and still inside the folder), and holds its own limits behind its computer's: allowed once never lasts past `MACHINE_ONCE_MS`, and at most `MACHINE_ASKS_PER_HOUR` asks an hour. A system's key other than the one it kept stops it before anything is read, until `atelier connect again` on that machine takes the new key and leaves nothing allowed. `atelier connect status`, `off` and `forget <folder>`. It keeps its own log. Folders only: no command runs ([docs/CLI.md](./docs/CLI.md#a-machine-connected-to-her-own-computer)).

**A host's install line opens its copy of the command by a ticket.** The host's file may export `cliTicket(req)`: the shell asks it, before its gate, for a GET of `/_atelier/cli/atelier.tgz` alone, and `true` serves that GET the package file with no session, as to a person signed in, so one line installs the command straight from the host, `npm install -g "https://<host>/_atelier/cli/atelier.tgz?ticket=<ticket>"` (the address in double quotes, so a shell hands npm its `?` as it is), the ticket the host made and counts. Anything else is the gate's as before: a no, a throw (one line that names nothing of the request), a HEAD, the version and every other path get `401 not signed in` without a session. A host file that exports none changes nothing. Under `observe`, a request is tracked by its path alone: the slow-request log and `/_atelier/inflight` no longer hold a query, where a ticket may ride ([docs/CLI.md](./docs/CLI.md#getting-the-command-from-the-host)).

**A host hands out its own copy of the command.** The setting `cliPackage` (env `ATELIER_CLI_PACKAGE`) names a folder holding `atelier.tgz`, what `npm pack` makes of this package, beside `version.json`, `{ "version", "commit" }`. The shell hands a person signed in the file at `/_atelier/cli/atelier.tgz` (streamed, `application/gzip`, saved as `atelier.tgz`) and the copy's version and commit at `/_atelier/cli/version`: under a host, signed in by the portal's cookie or by the CLI's `Authorization: Session …`, as the host's `person(req)` decides; on an instance, the `auth` module's user that is no guest. The first word is the shell's own `_atelier`, which no workspace or app name can take (they begin with a letter or a digit). Nobody, a guest, and everyone on an ungated instance get `401 not signed in`, never the file. Unset, or a folder without both files: both paths answer `404 this host holds no copy of the atelier command`, and the shell runs as before. A person installs it with the host's one line (above); the README's first step says that way first, a checkout second ([docs/CLI.md](./docs/CLI.md#getting-the-command-from-the-host)).

**A page's import that resolves nowhere does not build.** A module's page resolves by name only `@atelier/kit` (React and ReactDOM are the page's globals), yet a `frontend.jsx` beginning `import { useEffect, useState } from 'react'` compiled, went live and failed in the browser (`Failed to resolve module specifier "react"`), and the manual said `react` resolves. `build.js` now refuses such an import in a page file, read by esbuild's parser (an import's words in a string or a comment are none): `line 1 imports "react", which a module's page cannot resolve: React is there as window.React · write const { useEffect, useState } = React`; for another package, to copy what is needed into the module's folder. A local instance answers that file with the error; the build gate of `atelier package` and `atelier update` refuses it, naming the file, for a page's files only (a backend's helpers and a chrome may import packages); a module served on a host's computer (`module-serve.js`) says the file at its start and does not serve it, its backend staying up. The manual says one thing.

**`atelier <module>` runs the module of the folder it is run in.** The bin found the module in the folder you ran it in, but the server then looked for it one folder up (the subfolder layout's rule, the parent of `PWD`, applies whenever the shell is a checkout rather than a dependency) and answered `Module 'todo' not found. No modules discovered in <the folder above>`. Standalone, that folder is now the instance (`ATELIER_ROOT` still wins), and `--port n` is taken as `atelier start` takes it; any other word after the module is refused (exit 2).

**One convention for the default remote.** `ps`, `logs`, `restart`, `run`, `config` and `data` take the remote `atelier` of the module folder they run in when no `-r` is given, as `push` and `releases` always did. Outside a module folder they still refuse to act on your own instance, now saying how to name an app: `outside a module folder it would act on your own instance, which this CLI does not do · run it in the app's folder: atelier ps takes its remote atelier, -r <remote> another` (exit 1).

**A push says where it goes before it goes.** `atelier push` prints one line before the git push: `reading-list @ 9c04e1f → alex at <host> · live now 81d07e4` (the live commit from the host's record, `GET /api/releases`, when it says one). `atelier push --dry-run` prints the line and exits 0, pushing nothing and asking for no token. No question is asked: an agent runs it as a person does.

**The host is remembered.** Every verb that needs a host and is given none (`--host`, `ATELIER_HOST`, or the remote `atelier` of the module folder it runs in) acts on the host of the one login this machine holds, so `atelier login --host <url>` is the last time the host is named. Signed in at several hosts and none chosen, a verb says `signed in at <a> and <b>, and no host was chosen · choose one: --host <url>, or ATELIER_HOST=<url> for every call` and exits 2 before anything is asked or made; signed in nowhere, the default `http://127.0.0.1:4350` as before. One rule (session.js `resolveHost`) for every verb.

**Modules can bring their own sidebar.** A module may now export `Sidebar` next to its default export; the shell hands it to the chrome (`loadedModules[qid].Sidebar`), which can render it in place of its rail while the module is active — the chrome keeps its own header row, so there is always a way back. The shell reads the export from the module's source and ships `hasSidebar: true` on its module entry, so a chrome can mark the module on first paint — nothing for the author to declare. Additive: modules without the export, and chromes that ignore it, behave exactly as before. See [Module sidebar](./docs/MODULES.md#module-sidebar--export-function-sidebar).

**Bundled chromes stopped raising false "missing key" warnings — and real ones surface.** The JSX runtime shim that bundled chromes compile through passed children inside `props` instead of as `createElement` arguments. React's key check keys off the latter, so (a) static children raised false warnings whenever a library re-passed them as an array (Headless UI does — every multi-child dropdown item, listbox option, field and dialog in a Headless-based chrome warned), and (b) genuinely unkeyed `list.map(…)` children in chrome code were never checked. The shim now hands children over the way React's own runtime does.

**A shell change can no longer leave browsers on a stale bundle.** Built assets' ETags were keyed on the module's own sources only, so after a shell upgrade or a change to its build inputs, a restarted server shipped new bytes under the old ETag and browsers kept their cached copy (a `304`). Built assets now carry a fingerprint of the shell's build inputs (JSX shims, `build.js`, the installed esbuild / Tailwind / React) in their ETag: a shell change is one fresh download, then 304s as before.

**Dependencies.** Tailwind 4.2.4 → 4.3.3 (`tailwindcss`, `@tailwindcss/node`, `@tailwindcss/oxide`; output is flattened rather than nested CSS, rendered styles unchanged). esbuild 0.28.0 → 0.28.2 (closes a low advisory in its Windows `serve` mode, unused here) and source-map-js 1.2.1 → 1.2.2 via the lockfile (a high-rated DoS on malicious source maps, reachable only through Tailwind reading the instance's own CSS). `npm audit` is clean.

**With hot reload off, built assets keep.** A deployed instance's files do not change while it runs, so the shell addresses every built asset by a tag of everything it is built from (the build inputs, the shell's sources, the modules' folders, the host's pages): the document's scripts, the chrome's stylesheet, the import map and every relative import inside a built asset carry `?v=<tag>`, the chrome's bundle and a host page's import too (the bootstrap's `assetTag`), and an asset asked with the tag answers `Cache-Control: immutable`. A new deploy is a new tag. With hot reload on nothing changes: `no-cache` + ETag, an edit shows at once.

**A frame keeps its runtime and names it up front.** With hot reload off a module's frame document addresses its runtime (`/_frame/react.js`, `react-dom.js`, `frame.js`, `ws-bridge.js`, the chrome's `styles.css` and `kit.js`) and the module's own code by the asset tag, so the browser keeps them across opens, and names the modules among them with `<link rel="modulepreload">`, so a first open fetches them in one wave; a runtime file asked with the tag answers `immutable` and its relative imports carry the tag, as the shell's own assets do. The frame's bootstrap carries `assetTag` (null with hot reload on, where nothing changes).

**The document names every page's imports up front.** A host page's document names the page the address names first and then every other page of the host's, each with its static imports, each once, so a tab clicked in the document finds its code kept instead of fetching it on the click; a module's address and an unknown one name every page's too; nobody's document the sign-in page's alone, as before.

**The document names its imports up front.** The shell's own modules, the chrome's bundle and, at a host page's address, that page's bundle with its static imports (relative ones beside it, `@atelier/kit` through the import map, transitively, each once) are `<link rel="modulepreload">` in the document's head, so the browser fetches them all in one wave after the document instead of discovering one import level per round trip; at a module's address or an unknown one the shell's and the chrome's alone, on nobody's document the sign-in page's. With hot reload off every address carries the asset tag. The page an address names is one rule for the server and the browser (`page-at.js`).

**A host hands a page an answer up front.** The host's file may export `handed(req, person)`; what it returns rides in the document of a person as `window.__ATELIER__.handed` (null when it throws, and a host that exports none hands nothing; nobody's document carries none), so a page can draw from what the host already fetched for the document instead of asking the same question again.

**In this shell the module sidebar is a flag, not yet a component.** Modules run in frames (below), so the page imports no module bundle: a module's entry carries `hasSidebar`, and handing its `Sidebar` to the chrome over the frame's channel is open.

**A process per backend.** Every `backend.js` runs as its own node process, started by the shell, which forwards the module's `/api/<ws>/<id>/…` to it over a private socket and carries its `ctx.broadcast` onto its topic. The contract a backend writes against is the same. A crash (an uncaught throw, `process.exit()`, out of memory) or a loop (five of the shell's pings in a row unanswered, one every 2 s) ends that process only: one log line, the module's lane answers 500 with the error and the overlay shows it, a fresh process after 1 s, 2 s, 4 s … 30 s at most, back to 1 s after a minute up. A save starts a new process: if it loads, the old one tears down and the new one mounts; if not, the old one keeps serving. `ctx.module(id)` slots live inside the module's own process: nothing is shared between modules, nothing is kept across a save. The configured `auth` module stays in the shell's process: it is the shell's gate.

**Every module in a frame on its own origin. Platform change.** The chrome's content area holds an iframe on `http://<id>.localhost:<port>` (a workspace module: `<id>.<workspace>.localhost`; `frameDomain` for a machine reached by name). There the shell serves that module and nothing of itself: the frame page, React and the frame's runtime, the chrome's stylesheet over this module's classes and its kit, the module's files and API, a channel with its topic only; everything else is 404, and only this instance's page may embed it. The bridge (`postMessage`, exact origins both ways) gives the frame its route, deep link, title, theme and "dim for a modal", and takes ⌘K and Esc pressed inside it to the page; the frame gives its route and title. Inside the frame a module has `self`, `subscribe`, `useRoute` and `window.__atelier.deepLink()`. A module cannot reach the page, and `TopBarCenter` slots and `meta.eager` do not run in the page. A chrome reads `active.title` when it wants the frame's title; `loadedModules` is empty.

**module.json.** A module may carry its declaration: `name`, `icon`, `group`, `color`, `primary`, `release`, `agent`. `name`, `icon`, `group`, `color` and `primary` win over the frontend's `meta`; `release` and `agent` are read and kept for a host. Unknown keys and wrong values are ignored and reported. Without the file a module runs on its `meta`.

**`ctx.caller`.** On every request, who is calling as verified before it reached the module: `{ person, name }` from the `auth` module's user, `null` on an ungated instance, or, hosted, the host's `X-Atelier-Caller`. Nothing else about the person is handed in.

**The host switch: `hosted`.** A file the host names (config `hosted`, env `ATELIER_HOSTED`). With it the shell trusts `X-Atelier-Caller` (base64url JSON) and takes, when the file exports them, who the person is from `person(req)` and the sidebar from `sidebar(req, person)` (`{ id, name, icon, origin }` entries; `origin` is where the frame lives). `person()` may return `logout`, which becomes `user.logout`, so the chrome's account menu shows Sign out. Without the file nothing changes, and the header is stripped and ignored.

**The host's own pages.** The `hosted` file may export `pages`, a map of paths to `{ title, file, icon?, sidebar?, workspaces? }`, plus `signIn`. Pages are the host's, apps are frames: each page is the host's React component (written like a module frontend, `@atelier/kit` from the chrome), shown by the shell in the chrome's content area, never in a frame. A page lives in a workspace: `/<ws>/<path>` is the page in that workspace (Home at `/<ws>/`), in every workspace of the person's unless `workspaces` says the global one alone (`'global'`) or the others (`'others'`); the page gets `workspace` among its props and the chrome is told it; a bare `/<path>` of an older link is replaced by the page in the global workspace. Every page not marked `sidebar: false` is a sidebar entry of the workspaces that list it, in the host's order, before the modules: the client hands it to the chrome among `modules` and among its workspace's `modules` (so a workspace with pages is in the picker) as an item whose `qid` is `<ws>/<path>` (Home's `<ws>/`), primary only when the page says `primary: true` (the chrome puts a primary item before every other and sorts the rest by name, so one page, Home, leads the rail), and `navigate()` takes it to its address. A `sidebar()` entry `{ workspace, name? }` with no `id` declares that workspace, listed with no modules. When `person()` says nobody, `signIn` is shown at the asked path in the chrome kit's `AuthLayout` (401, the chrome's stylesheet and kit public for it) and signing in reloads that path. It touches no module.

**A module that runs elsewhere, framed here.** Under a host, a `sidebar()` entry whose `origin` is a frame host of this instance (`notes.localhost:<port>`) and that names no module found in the folder is a remote module: on its origin the shell serves the frame's part (the frame page with the entry's name as its title, React, `/_frame/frame.js`, the chrome's stylesheet and kit, the real-time channel with its topic) to a person whose sidebar holds it, and answers 404 for the module's own paths (`/api/<ws>/<id>/…`, `/modules/<ws>/<id>/…`), which the host answers before they reach the shell. Its frame's stylesheet is built over the chrome's classes only. An entry with an origin may be listed in any workspace, and in several, an entry in each: its frame lives at its origin's global address, `<origin>/<global>/<id>`, the app alone in the global workspace there (the frame page, its channel and its own paths are the global workspace's on that origin, whichever workspace lists it), while the page's address and the routes its frame reports stay `/<ws>/<id>` of the workspace that lists it; a module found here keeps its frame at its own qid. Nothing changes for an instance without a host, or for a module found here.

**One module, headless: `module-serve.js`** (internal, not a verb). `node module-serve.js <dir> --id <id> --socket <path> [--data <dir>]` runs one module as one process, the way a host's computer runs a module in a sandbox: its `mountRoutes(router, ctx)` with the same router, on one unix socket; `ctx.caller` from `X-Atelier-Caller`, which only the socket's owner can set, with `via`, the mount a person came through (`{ kind: 'person' }` or `{ kind: 'chat', chat, name }`); a crash ends the process. Only the frontend leaves the sandbox, under `/modules/<ws>/<id>/`: `frontend.jsx` built once by build.js, the module's files it imports by a relative path, and the files under its `assets/` folder; never `backend.js` or a backend's own files. A body of the kinds any page may send another origin without asking (`text/plain`, a form, multipart) is refused `415` before any route runs, and `req.json()` reads a body only when it says `content-type: application/json`. Each API request is logged with its status and time. The frame document, React, the kit and the real-time channel are the host's.

**Tools: the calls an agent gets.** A module declares its tools in `module.json` (`"agent": { "tools": ["add_note"], "teaching": "AGENT.md" }`, names in lower case, digits and underscores) and implements them in `backend.js` as a second export, `tools(ctx)` → `{ <name>: { description, input, run(args) } }` (`input` a JSON Schema; `run` returns any JSON value). `run` reads the calling agent in `ctx.caller`, `{ persona, name, sandbox, chat, word? }`: `word` is `{ person, name }`, the author of the chat message the agent made the call for, as the host proved it (that chat, recent); absent, the agent named nobody, and the app decides what that person may do. `module-serve.js` serves the tools on its socket to the computer that runs the module: `GET /api/<ws>/<id>/tools` (the tools and the teaching page) and `POST /api/<ws>/<id>/tools/<name>` (one call; a caller without `sandbox` is refused 403). A name declared and not implemented, or the other way round, is reported and not served. A local instance reads the declaration and does nothing with it. docs/MODULES.md, *Tools: the calls an agent gets*.

**`atelier start [--port n]`** runs the instance in this folder, the same server as a bare `atelier`.

**`atelier help`, and an unknown verb.** `atelier help`, `atelier --help` and `atelier -h` print the usage, one line per verb. A word that is no verb prints the usage and exits 2, unless a module folder of that name is in this folder: then it is that module, standalone.

**`atelier add <git-url>` clones a module's repository; `atelier update [module]` pulls it** (every module with a remote when none is named; a pull that is not a fast-forward changes nothing). A source that is a collection, and a collection's name, go on to the collection form; `package`, `publish` and `list` cut, move and list collections.

**Signing in to a host: `atelier login`, `atelier whoami`, `atelier logout`.** `atelier login` asks the host for a code for this machine (named by its hostname), opens `<host>/activate?code=<code>` in the browser and waits: `Welcome to the atelier · <version>`, a small night scene in block characters, one sentence, the link, the code, then `waiting … signed in as <name>` once the person approves on the portal, the host's web page where they are signed in. `c` copies the link; `--no-browser` opens nothing; `--plain`, and any output that is no terminal, prints the words only. The code lives ten minutes and is asked about every 2 s; an expired or used code exits 1 with one sentence. `atelier login <number>`, the dev path, has the host send a code to the number and reads it at a `code:` prompt (or `--code`). The session is kept in `~/.config/atelier/credentials`, one entry per host (`session`, `expires`, `person`, and `network`/`number` for the next login), the file 0600 in a 0700 directory, the session never printed. Which host: `--host` for one call, else `ATELIER_HOST`, else the module folder's remote, else the one login this machine holds, else `http://127.0.0.1:4350` (above). `whoami` prints `acting as <name> · at <host>`; `--grants` adds what you may do, in words, `--sessions` every machine signed in as you. `logout` ends the session on the host and forgets it here. Exit 0 done, 1 refused or failed (the host cannot be reached, a wrong code), 2 written wrongly, 3 not signed in on that host.

**`atelier attach` and `atelier agent attach`: a terminal into a workspace.** `atelier attach [computer][/workspace] [--watch]` puts you in the workspace's shell, kept by the computer beside the agent's session; `atelier agent attach` puts you in front of the agent's live session instead. Both ask the host (`POST /api/attach { target, mode, onto }`, `onto` `shell` or `agent`), which checks that you may sit in that workspace (a member of the chat it serves) or watch it. The terminal goes into raw mode on the alternate screen; the screen is drawn as the host streams it (`GET /api/attach/<id>/screen`, one JSON frame per line) with a one-line footer, `attached · k1/main · also here: <the others' names, or nobody>`; every key is sent (`POST /api/attach/<id>/keys`, batched every 30 ms) unless `--watch`. The size follows your terminal, the wheel and Shift-PageUp/PageDown scroll your own view, and a line someone else started typing shows their name, `[Sam] ~ $ npm test`. On the agent's session your keys go through its harness, which types the chat's messages into the same input; Ctrl-C, Ctrl-D, Ctrl-Z and Ctrl-\ never reach it. `Ctrl-]` detaches and gives the terminal back as it was: `detached · the workspace keeps running · handover written` for the last one out (a handover for the primary agent), else `… · others still here`; `exit` or `Ctrl-D` in the shell ends it, says `detached · the shell exited · the workspace keeps running` and exits 0. The target: nothing is the remote computer's main, `k1` a computer's main, `/pair` a workspace on the remote, `k1/pair` always; outside a module folder with several computers the CLI names them and does not pick. A screen the host closes (a revoked session) exits 1 with its sentence; exit 4's sentence names the grant you would need, the same answer for a workspace that is not yours and one that does not exist. Both verbs are one client (`attach-client.js`).

**`atelier create [name]`, `atelier remote <computer> [--name remote]`, `atelier computers`.** `create` makes a module folder (module.json, the hello module, `.gitignore` for `data/` and `node_modules/`, a repository, the first commit `atelier create <name>`; without a name, this folder) and, signed in, sets the remote `atelier` to your own computer: `app folder reading-list/ made · remote atelier → alex at <host> · nothing is on alex yet: cd reading-list && atelier push makes it live` (without a name, `this folder is the app <name> · …`); nothing is made on the host before the push; offline it still makes the folder and says how to point it later. `remote` sets (or moves) a plain git remote, `<host>/git/<computer>/<module>.git`, to an app on a computer you hold a grant on: `remote → alex-sam · workspaces: main`. `computers` lists them: `alex-sam     your chat with Sam · 2 modules`.

**`atelier push [remote] [commit]`: a git push whose answer is printed in your terminal.** In a module folder: the remote is a plain argument, `atelier` when none is given; the commit is HEAD unless named, and becomes the receiver's `main` (forced: going back is a push of an older commit). From a laptop the host mints a token for one push, one module, five minutes (`POST /api/push/token`), and git pushes to the URL it answers with, user `atelier`, the token as the password, handed through a one-off `GIT_ASKPASS` helper that holds no token, with git's credential helpers emptied and terminal prompts off: never in argv, a file, a credential store or the output. Inside a sandbox there is no session and no token: the CLI asks the computer's socket `push { module, remote, commit }`, and the computer runs the git push from the sandbox's checkout with a token only it holds, streaming git's lines back. Either way git's output passes through, the receiver's lines as `remote: …`; exit 0 when git succeeded and the receiver's last `----->` line is `live: <module> @ <the commit>` (then `in your sidebar on the portal`), 1 otherwise, 2 outside a module folder or no such remote, 3 not signed in at the remote's host, 4 the grant is missing (the host's sentence). The contract is in `docs/CLI.md`.

**`atelier releases [-r remote]`.** What was live and when, newest first, with who and from where (`9c04e1f · 2026-10-06 14:05 · by Alex · from a laptop · live`), and the restarts, config changes and data pushes between the pushes (`op`, `what`).

**`atelier clone <app> [folder]`.** A maintainer gets an app's code from the host's git, never its data: the app is found among `atelier computers` (`--computer` names one when two of yours run it), the host mints a clone token on the maintain grant (`POST /api/clone/token`), and git clones with it the way a push hands its token. The remote `atelier` points at that computer, so `atelier push` from the folder pushes back; a repository without a `.gitignore` gets one for `data/` and `node_modules/`. One line: `cloned <app> at <commit> · remote atelier → <computer>`. Inside a sandbox the agent's clone tool clones instead, and `atelier clone` says so.

**The maintain verbs: `logs`, `ps`, `restart`, `run`, `config`, `data pull | push`, with `-r remote`.** Every verb that names a remote reaches the live app through the host, which checks your maintain grant on each call: from a laptop over the host's API (`POST /api/ops`, its stream, its `/in`), from inside a sandbox over the socket's `op`; the same exit codes as `push`. `logs [-f] [--since]` the app's log (its output, its requests with status, the runtime's lines); `ps` the live commit, awake since when, the last request; `restart` the same commit, `data/` kept; `run -- cmd` beside the app in its released code with its `data/` (`ATELIER_DATA`) and config, at most ten minutes, from a terminal with a terminal of its own the size of yours (`--tty`, `--no-tty`), from a pipe its input line by line; `config [set K=v… | unset K…]` keys with when and by whom, never a value, set and unset restart the app; `data pull` a consistent snapshot into this folder's `data/` (asked first, or `--yes`), `data push` after the app's name is typed (`--confirm <app>`). Without `-r` they take the module folder's remote `atelier` (below).

**`atelier agent [computer][/workspace]`, `agent new <name> [--prompt file]`, `agent primary <name>`.** The agents in a workspace one may sit in, the primary first; a new one's prompt is held by the computer; `agent primary` names who receives the chat. One session runs per workspace: an agent made beside the primary keeps its prompt, and its session does not start.

**`atelier files push | pull | sync`.** A folder to and from a computer's drive, `computer:/path`; only what differs moves (hashed by content), in 256 KB pieces, and an interrupted copy picks up where it stopped. `sync --up | --down | --both`; with `--both` the newer wins and the other is kept beside it on both sides. Nothing is deleted; there is no `--watch`.

## 0.21.0

**Text assets ship gzipped.** Every JavaScript, CSS and JSON asset over 1 KiB — the client bundle, React, the chrome's bundle and stylesheet, every module frontend — is compressed when the browser accepts gzip, with `Vary: Accept-Encoding` and an exact `Content-Length`. Measured on a real instance: a cold page load of 2.1 MB is 525 KB on the wire, four times less — on a 2 Mbit/s link, 9 seconds become 2. Repeat loads were already 304s (0.19.0) and stay that way: a matching ETag answers before any compression. Fonts and images pass through untouched; they are compressed already.

## 0.20.0

**A cut now honors the module's own `.gitignore`.** `atelier package` copied everything a fixed denylist didn't catch, then force-staged it — so a module's ignored build output (`native/.build/`, caches, compiled binaries) shipped in cuts (observed: a cut carrying 1,363 build files). When the working tree is a git repo, the packager now keeps exactly what the repo would: tracked files plus untracked files not excluded by in-tree `.gitignore` rules (global excludes are ignored, so cuts stay machine-independent; an ignored-but-tracked file still ships — tracking it means you meant it). `--data` remains the explicit override: `data/` ships when asked even if the module ignores it. Modules not under git cut unfiltered, exactly as before.

**The packager report counts the cut.** Each cut line now prints its file count and the delta vs. the previous cut (`✓ kanban 1.2.0 · 49 files (+2)`) — a snapshot that suddenly balloons announces itself instead of slipping into the collection.

## 0.19.1

**`update` stopped mistaking lockfiles for your edits.** The staged `npm install` that `add`/`update` run rewrites `package-lock.json` (normalization differs across npm versions), so an installed module could differ from its cut without anyone editing anything — and every later `update` stopped to ask about "local edits" in a file no human touched. `package-lock.json` is now machine-owned in the three-way merge: it can never register as a local edit or a conflict, while a landing still carries the published cut's lockfile.

## 0.19.0

**A page load stopped fetching the whole instance.** The client used to import **every** mounted module's frontend on every page load — on a large instance that's ~80+ requests to view one page. Bundles now load lazily: the chrome plus the module being viewed, everything else on first visit (and it stays loaded for the SPA session). The one contract change: a module whose frontend must be live on *every* page — it exports a `TopBarCenter` topbar slot, or runs a global listener at import — must declare **`eager: true` in its meta**; without the flag its bundle is never fetched, so its slot never renders. Hot reload is unaffected (never-loaded modules skip the re-import and get fresh code on first visit).

**Repeat loads stopped re-downloading megabytes.** Assets carried no caching headers at all — every page load re-sent the full client bundle, React, the chrome bundle, and the stylesheet (~14 MB in development on a real instance). Every built asset now carries an mtime-keyed `ETag` with `Cache-Control: no-cache` (revalidate every time): unchanged assets answer `304` with zero body, an edited file's new mtime is a new ETag so fresh bytes ship immediately — hot-reload freshness is untouched, the wire cost of a repeat load collapses to a few KB.

**Client errors stopped vanishing into tabs.** On `observe` instances every page installs a small reporter: uncaught errors, unhandled rejections, and `console.error` calls (React dev warnings never throw — this lane is where they live; first occurrence per distinct message per page, so a warning repeated every render can't eat the budget) POST to `/_atelier/client-errors` (throttled to 10/min per page so an error loop can't become a request storm) and the shell fans them out as `{type: 'client-error', error }` frames on the shell WS topic — stored nowhere in the shell, collected by whatever diagnostics module listens. Delivery follows the `backend-error` precedent: ACL-gated by the page's module, so a stack never reaches a client that can't see that module. Off (the default) → no listener installed, endpoint 404s.

**`byRoute` — traffic attributed per module.** Next to `total`, the observe layer's `/_atelier/inflight` now carries requests-since-boot bucketed by who each request was for (`api/<ws>/<id>`, `modules/<ws>/<id>`, `assets`, `_atelier`, `other`), sorted busiest-first and bounded (past 300 buckets new ones fold into `other`). Differenced per tick it answers "which module is producing the traffic". Flag-gated with the rest of the observe layer; zero cost when off.

## 0.18.0

**The CSS build no longer walks your disk.** Tailwind's native scanner was handed `{base, pattern}` sources whose patterns escaped the base (path-mounted modules) — to resolve them it walked the whole common-ancestor directory tree **synchronously on the main thread**, freezing every request for seconds (minutes, cold) on every `styles.css` rebuild and driving unbounded allocations. The shell now reads the scan sources itself (async) and feeds their contents to the scanner directly — a rebuild over hundreds of source files is ~250 ms — and concurrent `styles.css` requests share one build instead of stacking rebuilds. Also more correct: only declared module sources feed class extraction, so stray files outside the instance can no longer leak utility classes into the chrome's CSS.

**Request observability is now opt-in — and counts.** 0.17.0 shipped the observe layer always-on; it's now behind `"observe"` in `atelier.config.json` (env `ATELIER_OBSERVE`), **default off** — a normal instance runs none of it: no per-request tracking, no log writes, and `/_atelier/inflight` 404s exactly like pre-0.17.0 shells. When on, the snapshot now also carries `total`, a monotonic requests-since-boot counter — difference it on an interval for a real requests-per-time series with zero extra polling. Documented in [Debugging a live instance](./docs/README.md#debugging-a-live-instance--observe).

**Sidecars can follow the instance's exposure.** The resolved `host` is now published to modules as `ctx.host` and `process.env.HOST` — a module's own listener that binds it is never more exposed than the instance itself: loopback by default, wider only when the operator deliberately widened the whole instance.

**New: [Recipes](./docs/RECIPES.md).** Proven shapes for module authors, each traced to a real incident: links that work from wherever the reader is (request-derived bases for served `skill.md` files), live data without polling (watch + diff + broadcast, and what legitimately stays a poll), sidecars that follow the instance's exposure, and frontends reaching a sidecar port.

**Auth guidance, stated honestly.** [Auth](./docs/AUTH.md) now leads with the pre-1.0 recommendation: terminate authentication *outside* atelier for now — keep the instance on a trusted network (loopback, a controlled LAN, a mesh VPN) or behind an identity-aware proxy — and run the auth slot behind that wall as the identity layer (e.g. mapping the proxy's authenticated-user header to `user.workspaces`), not as the perimeter. Temporary posture; the slot graduates as it hardens.

## 0.17.0

**`host` — an instance can now be reachable beyond this machine.** New setting (`"host"` in `atelier.config.json`, `HOST` env, default `127.0.0.1`), passed verbatim to the listener. `0.0.0.0` exposes the instance to every network the machine is on — the startup line then lists the addresses people can actually dial (real NICs plus mesh-VPN CGNAT addresses like Tailscale's; virtual-interface noise filtered). `::` adds IPv6. A specific address (a LAN or VPN IP) binds just that interface, so an instance can be VPN-reachable without touching the local network. Guardrails: an ungated (`auth: false`) instance warns loudly on any non-loopback bind, and binding an address the machine doesn't currently have (VPN down, typo) exits with a named message instead of a raw stack. The default is unchanged — nothing is exposed unless you say so.

**Request observability — see what's wedged (observe-only).** `GET /_atelier/inflight` (auth-gated) snapshots every in-flight request sorted by age, surfacing the long-unanswered "squatters" that eat a browser's per-origin socket budget; it's curl-able even when the browser is wedged. Responses slower than `ATELIER_SLOW_REQ_MS` (5s), client-abandoned requests, and requests unanswered after `ATELIER_WOULD_KILL_MS` (120s) append to `~/Library/Logs/atelier-requests.log` where that folder exists. Enforces nothing — it's the dry run for a future server-side response deadline.

**`publish --serve` share list includes mesh-VPN addresses.** Tunnel interfaces were filtered wholesale, which dropped CGNAT (100.64.0.0/10) addresses — precisely the ones that exist to be dialed. The printed `npx atelier add http://…` lines now include them.

## 0.16.1

**Forgot `--yes`? The way back now exists — and is printed.** The needs report used to end with "(re-run with --yes to run the install hints)", which was a dead end: re-running skipped the already-installed module before the needs check ever fired. Now the skip path re-checks a module's system needs every time (and with `--yes`, runs the author's install hints against the installed copy), and every needs report prints the exact copy-pasteable command — `atelier add <collection>/<module> --yes` — instead of vague advice.

## 0.16.0

**`installPath` — route new installs to your own folders, chromes separately.** Instances that keep module working trees outside the instance folder (a central modules repo, a separate chromes repo with its own agent rules so an app-focused agent can't restyle the chrome) can now declare it: `{ "installPath": { "modules": "~/work/modules", "chromes": "~/work/chromes" } }` in `atelier.config.json`. `add` reads the cut's own `meta.isChrome` to route each module, path-mounts external installs into the config automatically (live — path entries are filter-neutral), and `update`, `list`, and the duplicate sweep now reason over **everything the instance mounts** — root folders, workspaces, and config path-mounts — so externally-installed modules update in place, show ✓ in `list`, and are never silently duplicated. Modules that already exist elsewhere are never relocated; the paths route *new* installs only.

## 0.15.3

**The channel is `origin/HEAD`; the mirror's local branch is your outbox.** Cutting into a subscribed collection (`package --to` — the contribution flow) used to make your unpublished commit the mirror's HEAD, which `update` treated as upstream: provenance could advance onto your own unpublished cut, your edits then looked like the baseline, and the next upstream cut could **silently overwrite unpublished work**. Reception (`add`/`update`) now fetches and reads the published channel ref exclusively — installs extract from it, provenance only ever references published commits — so local cuts can never become the merge baseline, a diverged mirror keeps receiving (with a `N unpublished local cut(s)` note instead of a misleading failure), and realigning the local branch can never invalidate a module's `.atelier` pointer.

**`publish` explains and offers the way out of divergence.** A rejected push (someone published first) now prints the whole recipe — realign → `update --merge` if the same module moved → recut → publish — with your affected modules named from the discarded commits, and offers to realign the mirror right there. Realigning is non-destructive: the discarded cuts stay reachable under `refs/atelier/discarded/<timestamp>`, and since a cut is regenerated from your working tree in one command, nothing of value ever lived only in the mirror.

## 0.15.2

**`add` now sees the whole instance before installing.** The duplicate check used to look only at the literal destination folder — a module the instance already mounts *somewhere else* (a `$<ws>/` folder, or a working tree path-mounted via `atelier.config.json`) slipped past it, and installing a collection could quietly give you a second copy of something you already develop. Every install now sweeps root folders, workspace folders, and config path-mounts for the same module id: collisions are reported with their qualifiedId and mount path and skipped; an explicit `--force` still installs a separate copy alongside.

## 0.15.1

**Printed hints know who they're for.** `publish --serve` / `--bundle` / `--to github:` print the command the *receiving* person runs — that's now always `npx atelier add …` (the documented, works-everywhere form; a bare `atelier` only exists on machines with their own alias). Local next-step hints (publish-it, subscribe-first, update --continue, list) adapt to how *this* machine runs the CLI: `npx atelier` when the shell is an npm dependency, `atelier` on a checkout.

## 0.15.0

**Collections: sharing is now one shape and four verbs.** Breaking — a hard before/after. The only thing atelier shares is a **collection**: a git repo whose top-level folders are modules. `atelier package` produces them, so the norm costs authors one command — and buys uniform channels (subscribe once, every future cut is one command away), full history on everything that enters an instance, and transports that are just "where a git repo lives."

- **`atelier package <module> [--to <collection>] [--data]`** — cut a *verified* snapshot into `_collections/<collection>/` (git-committed). The gate: every source file must esbuild-transform, `backend.js` must bundle, a chrome must bundle whole — a cut that doesn't build never lands, so agents can trash the working tree all day while the collection keeps serving the last good cut. A module pinning a chrome via `meta.chrome` offers the chrome into the collection alongside (what arrives elsewhere is the app as its author saw it). `--data` ships `data/` deliberately; `node_modules`, `.git`, `.env*`, and install provenance never travel.
- **`atelier publish <collection> [--to <git-url> | --serve | --bundle]`** — move cuts, never working trees. `--to` pushes (`github:owner/repo` goes over ssh, origin is remembered); `--serve` hosts the collection's repo over plain http via git's dumb protocol — the zero-infrastructure LAN share, and the same trick makes any static host a distribution point; `--bundle` writes a single-file clone source for AirDrop/USB/chat with history intact.
- **`atelier add`** — rewritten: it is `git clone`. Sources always wear a scheme (`github:owner/repo`, any git url, `http(s)://` served collections, local paths and `.bundle` files) and subscribe under `_collections/` (a full clone — the mirror's history is a future update's merge base); bare names (`studio`, `studio/crm`) always name subscriptions — pull `--ff-only`, install what's missing, never touch what's installed (`--force` replaces one module, its live `data/` preserved by rename at swap time, as before). Each install writes a `.atelier` provenance file (collection, mirror commit). Resolution is syntax-directed: the same command means the same thing on every machine.
- **`atelier update [<collection>[/<module>]]`** — the counterpart of add: add only creates, update only upgrades. It reasons from the `.atelier` provenance (the mirror commit you installed from = the merge base): untouched modules swap to the new cut silently — build-gated and atomic, live `data/` and `.env*` preserved; edited modules are the operator's call — the merge is staged and verified *before* the prompt (merge with your edits on top / overwrite / skip / show), `--merge`/`--overwrite` decide headlessly, and with no TTY edited modules are skipped and reported, never decided. True conflicts are never auto-resolved and never leave markers in a running module: the half-merged tree lands in `<module>/.update-merge/` with a copy-pasteable agent hand-off; `--continue` refuses leftover markers, re-gates, and swaps in; `--abort` discards. A merge or new cut that doesn't build never lands.
- **`atelier list`** — your collections (authored and subscribed — same shape) and what they offer, with installed marks.

**Removed** (no fallbacks): the npm-pack fetch path — npm packages, tarball urls, and bare module folders are no longer installable specs; `--marketplace`, `--list`, `--from`, and the `marketplaces` config key; the bare `owner/repo` shorthand (write `github:owner/repo`). If it isn't a collection, atelier doesn't move it.

## 0.14.0

**Computed `meta` now works.** `` name: `Hi ${x}` `` — or any meta built from module-scope constants — used to be silently dropped, `chrome:` pin included: the static parse can't read it, and the old in-process fallback died on the standard top-level patterns (`window.__atelier.self(…)`, a bare `@atelier/kit` import). Valid JavaScript losing declared behavior was the real bug. A pure object literal is still the fast path (read from source, nothing executes); a computed meta now falls back to a **disposable sandbox process** — the module bundled with every bare import stubbed to inert proxies, browser globals proxied, evaluated, `meta` read as JSON, process killed (so top-level timers/side effects die with it, and nothing ever executes inside the server). If both paths fail, discovery warns loudly with the module and the exact reason instead of silently degrading. Cached by mtime — one sandbox run per edit, zero cost for literal metas.

## 0.13.1

**A backend that fails to load now heals itself the moment it can.** Observed in the wild: `atelier add` into a *running* instance copied the module folder, the shell hot-mounted it before `npm install` finished, and the backend stayed bricked on `Cannot find module` until a restart. Three layers fixed:

- **Self-heal.** While a backend is in a load-error state, the watcher stops ignoring `node_modules`/`data` events and retries the load (debounced) — so `npm install` finishing in the module folder remounts it automatically. Zero change to the healthy path.
- **Fresh retries.** Node's ESM loader caches a *rejected* evaluation by specifier, so an unchanged bundle (same `data:` URL) replayed the cached failure forever — even a `touch` couldn't revive it. Every load is now salted with a URL fragment (payload and inline sourcemap stay byte-identical), so a retry is a real retry.
- **`atelier add` stages before it lands.** The module is copied to a discovery-invisible staging dir, its dependencies install *there*, and only the complete folder is renamed into place (atomic) — a running instance never sees a half-installed module. On `--force`, the old module keeps serving until the swap, and its **live** `data/` is carried over by rename at swap time — anything the running module wrote during the dependency install comes along, not a start-of-run snapshot.

**Missing module dependencies now fail with the fix in the message.** A backend whose `createRequire(…)('pkg')` can't resolve a package — a module folder that landed without its `node_modules` (cloned instance, hand-copied folder, a failed install) — used to surface Node's bare `Cannot find module 'pkg'`. The error (on the module's `/api`, in the overlay, and in the log) now explains that a module ships its dependencies in its own package.json and prints the copy-pasteable remedy: `(cd <module dir> && npm install)` — and thanks to the self-heal above, running it brings the module up with no further action.

## 0.13.0

**Private module stores — a marketplace is any git repo you can clone.** Marketplace and kit entries now take two forms: a public GitHub `owner/repo` (fetched as an anonymous tarball, exactly as before) or **any git url** — `git+ssh://…`, `git@host:…`, `https://….git` — fetched with a shallow clone that rides *your* git auth (ssh keys, credential helper). Private team stores, self-hosted GitLab/Gitea, and local `file://` repos all work in `atelier add` (`--marketplace`, `--list`, bare names, `--from`) and in `npm create --kit`. Failure stays loud: a clone that can't authenticate says so and points at your access setup.

## 0.12.0

**Declared system needs — the `atelier` field, checked by `atelier add`.** A module can now declare in its own package.json what the folder can't carry:

```json
"atelier": { "os": ["darwin"], "bins": { "ffmpeg": "brew install ffmpeg" }, "env": ["SOME_API_KEY"], "note": "…" }
```

Also in `atelier add`: **`--marketplace <owner/repo>`** registers a marketplace without installing anything (and shows what it offers), **`--list`** browses everything your marketplaces offer with installed-markers, and bare names now treat your marketplaces as a **set** — a name found in several stops and asks you to pick with `--from` instead of silently taking the first.

After installing a module (and its npm deps), `atelier add` checks the declaration and prints an **ACTION NEEDED** block for anything missing — each absent bin with its author-supplied install hint, each unset env var, an OS mismatch — while the module still installs and runs (degrade-gracefully stays the rule). Nothing beyond `npm install` is ever executed unless you pass **`--yes`**, which runs the missing bins' hints (the same trust already extended to npm lifecycle scripts) and re-checks honestly afterwards. The shell itself never reads the field — it's an installer/tooling convention, documented in docs/MODULES.md.

## 0.11.0

**`atelier add` — the module installer, and the sharing convention it implements.** Installing a module is now a first-class terminal act: *copy the folder, install its npm deps*. No marketplace-side dependency bookkeeping — a module's own `package.json` is its whole dependency manifest, and marketplace manifests are marketing-only.

### Added
- **`atelier add <spec>`** — a new subcommand on the `atelier` bin (`cli.js` dispatches; everything else runs the server exactly as before). A bare `<spec>` names a folder of a **marketplace repo** (a public github repo whose top-level folders are modules), resolved via `--from <owner/repo>` or the new `marketplaces` list in `atelier.config.json`; any other spec is fetched via `npm pack` (registry name, git url, tarball url, local folder). `--workspace <ws>` targets `$<ws>/`.
- **The shipping convention** (docs/MODULES.md → *Sharing modules*): `package.json` owns a module's deps and installers run `npm install` in the folder — loudly failing with the folder kept in place for a manual retry; `data/` never ships and survives reinstalls; modules degrade gracefully around needs a folder can't carry; pin `meta.chrome` or inline what you borrow.
- **Never overwrite silently** — an existing module folder is refused (it may carry local edits); `--force` replaces it, preserving its `data/`.
- **Live filter append** — on instances with an allow-mode `modules` filter, the installed module is added to `atelier.config.json` (re-read per request, so no restart).
- **`marketplaces` config key** — tooling-only (the server ignores it): github `owner/repo` entries bare names resolve against, in order.

### Notes
- **Hardening:** the `uncaughtException` / `unhandledRejection` handlers now register **before** the first backend mount — an async fault thrown while the very first backends come up gets the fail-loud isolation banner instead of killing the process raw.
- **No other server behavior change** — discovery, routing, and the module contract are untouched; the bin entry moved from `server.js` to the `cli.js` dispatcher. `add` becomes a reserved word for standalone mode (`node server.js add` remains the escape hatch for a module literally named "add").
- Marketplace manifests (`.atelier/marketplace.json`) are **marketing-only** from here on: store identity + per-app copy/screenshots. Install semantics live in each module.

## 0.10.0

**Atelier is now an npm package — install the shell as a dependency and run it with `atelier`.** `npm install @pa1nd/atelier` makes an instance a plain npm project: a `package.json` that depends on the shell, nothing vendored (`npm create @pa1nd/atelier my-studio` scaffolds one). The subfolder layout — a checkout at `<instance>/atelier/` — keeps working unchanged; both are first-class.

### Added
- **Published as `@pa1nd/atelier`** (MIT) with an **`atelier` bin** — `server.js` is the bin, so `npx atelier` (or a scaffolded `"dev": "atelier"` script) boots the instance, and `atelier <id>` is standalone mode, exactly as `node server.js <id>` was.
- **Instance-root resolution understands the dependency layout** — `resolveRoot` (discovery.js) picks ROOT in priority order: `ATELIER_ROOT` (explicit, unchanged) → shell installed under `node_modules` (the instance is the folder that *owns* that `node_modules`; splits on the first marker so a pnpm nested store resolves to the consumer project, not the store) → legacy parent-of-PWD (shell as a subfolder — behavior identical to 0.9.x). Unit-tested in `test/root-resolve.test.js`.
- **Hoisting-agnostic vendor assets** — `/assets/react.js` and `/assets/react-dom.js` locate the React UMD builds via Node resolution (`createRequire` against the package's own root) instead of a hardcoded `<shell>/node_modules/…` path, so they serve whether the shell's dependencies are nested (dev checkout) or hoisted (installed as a dependency).

### Notes
- **No module-authoring contract change** — module shape, `ctx`, `window.__atelier`, URLs, and the config schema are unchanged. This release changes how the shell itself is obtained and where it may live on disk.
- In a monorepo whose hoisting puts the shell in the repo-root `node_modules`, ROOT resolves to the repo root — set `ATELIER_ROOT` to the intended instance folder. Same escape hatch for `npx` without a local install or a global install. The resolved root prints at startup, so a wrong one is obvious.
- Shell files don't hot-reload — **restart instances to pick this up.**

## 0.9.2

**A module render crash now recovers on hot-swap.** A module that throws *while rendering* (frequent while an agent is mid-edit) is caught by a shell-owned per-module boundary that surfaces a neutral "Render Error" overlay in the module's own subtree — and, crucially, **resets the instant the module's code hot-swaps**. So the moment the crash is fixed the module re-renders, with no manual reload. Previously the crash was caught by a chrome's error boundary that reset only on navigation (a different module), so a render error stayed stuck — still showing the error even after the fix — until you navigated away or hard-refreshed. The boundary is isolated (it never crashes the chrome or sibling modules) and applies to every chrome.

## 0.9.1

**Hot reload ignores content-identical touches.** The frontend file-watchers now hash the changed file and broadcast a reload only when its bytes actually differ from what was last served. A no-op rewrite — an editor saving an unchanged buffer, a formatter that changes nothing, a tool re-touching a file it just wrote on the next message — bumps mtime but no longer reloads the page. Real edits, new files, and deletions still reload (a directory, a delete, a >2 MB asset, or a first sighting reads as changed and is never suppressed). Mirrors the mtime-dedupe the backend reload path already does. Fixes spurious reloads where a just-edited module file was re-touched with identical content on the next interaction.

## 0.9.0

**Hot-swap module reloads — edits land in place instead of full-reloading.** A reload frame for a known module now re-imports just that module's bundle and merges it into the live tree; the chrome, the WebSocket, the React runtime, and every other module stay mounted. No loading bar, no viewport jump. Full reloads are reserved for when a fresh document is genuinely needed (a chrome's component/JS, a shell/discovery change, a brand-new module the bootstrap never saw).

### Added
- **Module hot-swap** — a reload frame for a known module re-imports its frontend bundle (cache-busted) in the background and swaps it into the live React tree instead of `window.location.reload()`. Only the changed module's subtree (its body, plus any slot it contributes to the chrome) remounts; everything else persists. The module's local React state resets on the swap — exactly what a full reload did, now scoped to the one module. State-preserving Fast Refresh is intentionally **not** implemented (it would need react-refresh machinery in the build; the shell keeps its zero-config per-file transform).
- **Multi-file modules** — the hot-swap version (`?v=N`) propagates from the entry onto the module's own **relative** imports, so editing a sibling file (`./helper.js`, `./sections/*.jsx`) re-fetches the whole module graph, not just the entry. ES module specifiers are URL-keyed and a relative import drops the base's query, so without this an edited sibling was served from the browser's stale module cache. Bare specifiers (`react`, `@atelier/kit`) carry no leading dot and are left alone — the shared chrome kit isn't needlessly re-fetched. **Cold loads carry no `?v` and are byte-identical to before.**
- **Stylesheet refresh on swap** — a swap re-fetches the active chrome's `styles.css` (FOUC-free: the new sheet loads alongside the old, the old drops only once the new is live) so a Tailwind utility class the edit newly introduced is generated and applied without a reload.
- **Chrome CSS-only edits hot-swap** — editing only a chrome's `styles.css` refreshes the stylesheet in place (no reload, no viewport jump) — smooth theme / token / color tweaks. The reload frame carries `cssOnly`, set true iff **every** file changed in the 150ms debounce window was a `.css`; a single component file clears it. A chrome's component / `.jsx` / `kit` edit still full-reloads (its styles + `@atelier/kit` import map are baked into the document at load).

### Notes
- **No module-authoring contract change** — module shape, `ctx`, `window.__atelier`, URLs, and config schema are all unchanged. This is a hot-reload / dev-experience release.
- Shell files don't hot-reload — **restart instances to pick this up.**

## 0.8.0

**Multiple chromes per instance, plus a loud-failure / fault-isolation pass.** An instance can now run more than one chrome at once — each module renders inside the chrome it names (a breaking chrome-key rename comes with it). Alongside that, the shell stops failing silent or crashing on a module's mistakes: a backend that won't load, a chrome that throws while rendering, and a module's uncaught async error now each surface *in place* — attributed and isolated — instead of a silent no-op or a whole-shell crash.

### Added
- **Per-module chrome (`meta.chrome`)** — a module renders inside the chrome named by `meta.chrome: '<chromeId>'`, else the instance default. The available chromes come from discovery (every mounted `meta.isChrome` module); the default is the `defaultChrome` setting, else the alphabetically-first mounted chrome. A module pinning a chrome that isn't installed shows a clear **"chrome not installed" error — no silent fallback**. Crossing modules on different chromes is a full page reload (a chrome's `styles.css` + `@atelier/kit` import map are baked per document); navigating within one chrome stays an SPA transition. **With no `meta.chrome` anywhere, behavior is byte-identical to a single-chrome instance.** Shared resolution logic lives in `chrome-resolve.js` (imported by the server, the client, and the tests, so the document's chrome and the client's reload decision can't drift). The `/api` presence-gate and asset infra-exemptions now cover **every** mounted `meta.isChrome` module (via `chromeQids`), not just the single active chrome as in 0.6.1 — required because any module may now pin any mounted chrome, and still operator-controlled (a module can't self-exempt without becoming a chrome, which removes it from every rail).

### ⚠️ Renamed (breaking)
- **Config setting `chrome` → `defaultChrome`** (env `ATELIER_CHROME` → `ATELIER_DEFAULT_CHROME`).
- **`meta.chrome` (boolean, "this module *is* a chrome") → `meta.isChrome`.**
- **`meta.theme` (string, "which chrome this module renders in") → `meta.chrome`.**

### Migration
- In `atelier.config.json`, rename the `chrome` setting → `defaultChrome`.
- In each chrome module, rename `meta.chrome: true` → `meta.isChrome: true`.
- In each themed module, rename `meta.theme: '<id>'` → `meta.chrome: '<id>'`.
- **A chrome that filters its rail on a module's `meta.chrome` must now read `meta.isChrome`** — the bare `meta.chrome` is now the per-module chrome pin (a truthy string), so the old check would hide every themed module from the rail.

### Changed
- **A backend that fails to (re)load now fails *loud*, not silent.** Previously a hot-reload failure was logged to stderr and the old/no backend was silently kept — so an agent editing a backend saw "nothing changed" and had to dig through the launchd log or the shell source to find out why (the most common surprise across past sessions). Now the failure surfaces where the work actually happens: the module's own `/api/<ws>/<id>/*` returns a **`500` carrying the error + the actionable fix** (e.g. *"a node_modules dep can't resolve from the `data:` URL a backend is loaded from — use `createRequire(import.meta.url)('pkg')`"*), and the error is **streamed to the frontend** as a centered, Next.js-style error overlay (streamed live over the WebSocket + seeded into the bootstrap). The overlay is scoped to the **active module** and **auto-clears** the instant the backend reloads cleanly — never dismissed by hand. **Isolated:** keyed by qualifiedId, so only the broken module is affected — viewing any other module's page, the chrome, and the shell keep running normally. The error frame and the bootstrap seed are **delivered under the same per-module ACL as a module's WS frames**, so in an auth-gated multi-tenant instance a backend error — its message and stack — reaches only users who can see that module, never another tenant.
- **A chrome render error no longer blanks the whole client.** The chrome is the React root, so a throw in its render used to crash everything (a blank page) *and* take down the WS/hot-reload listener, so a fix couldn't auto-recover. A shell-level error boundary now contains it: a centered "Chrome Error" overlay shows the error, the rest of the client stays mounted, and **editing the chrome auto-reloads to recover** — no manual reload. (A *module's* render error was already caught by the chrome's own boundary.)
- **A module's uncaught async error no longer crashes the shell.** A backend that throws *outside* a request — a rogue `setInterval`, an unhandled rejection in a background task — used to take the whole shell down (deliberately, with an attributing crash banner). It's now **attributed to the module and isolated**: surfaced via that module's `500` + overlay, while the shell and every other module + connected user stay alive. A genuinely *shell-level* fault (no module in the stack) still crashes loudly. Limits: a synchronous infinite loop, `process.exit()`, or OOM in a module are still fatal — in-process isolation isn't a sandbox. Documented under **Error handling** in MODULES.md.
- **Explicit instance root via `ATELIER_ROOT`.** The folder modules are discovered in is still inferred from `PWD` by default (unchanged), but a managed launcher (launchd/systemd/Docker/PaaS) that doesn't reliably set `PWD` can now set `ATELIER_ROOT=/path/to/instance` to name it explicitly. The resolved root is printed at startup (`Atelier · <mode> · <root> · env=<env>`) so a misconfigured launch is obvious instead of silently discovering the wrong folder.
- **React/ReactDOM are vendored, not CDN-loaded.** They're now `dependencies` in `package.json` (pinned `18.3.1`) and served by the shell from `node_modules` at `/assets/react.js` + `/assets/react-dom.js`, instead of `index.html` fetching them from `unpkg.com`. A fresh checkout boots offline, with no third-party runtime dependency. The ambient `window.React` / shim architecture is unchanged.
- **`env` setting (`NODE_ENV`) — frontend build mode + dev warnings.** `development` (the default, matching an unset `NODE_ENV`) serves the unminified React UMD and defines the bundle's `process.env.NODE_ENV=development`, so **React + bundled-library dev warnings show while you develop** (invalid hooks, missing keys, readable errors); `production` **minifies the chrome bundle** (dropping the large inline source map), strips bundled-library dev branches via the `process.env.NODE_ENV` define, and serves the minified React UMD. It's the bare `NODE_ENV` (like `PORT`/`BASE_URL`), `env` in the config, and **independent of `hotReload`** (two separate knobs). This *deliberately re-introduces atelier reading `NODE_ENV`*, which 0.4.0 had removed — but scoped narrowly to the frontend build, not a sweeping dev/prod mode.
- **A JS `import` of CSS now fails the bundle loudly** with an actionable error, instead of being silently dropped. Chrome styles ship via `styles.css` + the render-blocking `<link>`, never a JS `import`.
- **`meta` is read statically, without running `frontend.jsx`.** Discovery now parses the top-level `meta` object literal from source rather than transform-and-importing the module first; the import path remains only as a fallback for a computed/spread `meta`. A frontend's top-level code no longer executes in Node at discovery (and it's faster).

### Removed
- **The undocumented `atelier.requires` README-frontmatter feature** (and its hand-rolled YAML-subset parser) — it only ever logged an advisory warning, no module used it, and nothing was documented.

### Tests
- Five new suites cover the release's server-observable surface: multi-chrome resolution + election (`server-multichrome`, `chrome-resolve`), backend load-failure `500` + bootstrap seed (`backend-error`), module uncaught-async isolation (`crash-isolation`), the dev/prod React UMD swap + loud `.css`-import error (`bundle`), and `ATELIER_ROOT` precedence (`root`). Suite now 83.

### Docs
- MODULES.md gains a **Per-module chrome — `meta.chrome`** section and an **Error handling** section (the failure surfaces and how each is isolated); docs/README.md's settings table adds the `env`, `defaultChrome` (`ATELIER_DEFAULT_CHROME`), and `ATELIER_ROOT` rows and lists `chrome-resolve.js` among the shell files.

## 0.7.0

**Per-module URL sub-routing (`useRoute`) + the workspace context is now derived purely from the URL.** Modules get a real, deep-linkable subpath below `/<ws>/<id>` without touching `history.*`; in exchange, the sticky per-tab workspace from 0.6.0 is gone — the address bar is the single source of truth for which workspace you're in. One additive API, one behavior change to know about (the rail no longer carries global modules into every workspace).

### ⚠️ Behavior change — workspace selection & rail composition
- **The current workspace is derived from the URL; the sticky per-tab choice (`sessionStorage('atelier:ws')`) introduced in 0.6.0 is removed.** Navigating anywhere switches workspace because it switches the URL. Clicking a **global** module now enters the `global` workspace instead of staying in your current one (the 0.6.0 "stay put" behavior is reverted).
- **The rail shows only the current workspace's own modules.** `global` is now a normal workspace, not a shared baseline — its modules appear in the rail only when you're in `global`, no longer alongside every workspace's modules. **Upgrade note for multi-workspace instances:** a global module (global search, settings, etc.) that you relied on being present in *every* workspace's rail will no longer appear in non-`global` rails. No module API changed and nothing a module hardcoded breaks — but the on-screen rail composition does. (Rail rendering itself lives in the chrome; the shell change is the workspace derivation + what it hands the chrome.)
- **The workspace picker now navigates in-page (SPA `pushState`)** instead of forcing a full page reload — every workspace's bundles are already loaded client-side and the rail/active module derive from the URL, so the WebSocket stays connected. It hard-reloads only when the preserved module was marked dirty by hot reload (mirrors a rail click).

### Added
- **`window.__atelier.useRoute()` → `{ path, navigate }`** — per-module URL sub-routing. The shell owns exactly two segments (`/<ws>/<id>`); everything after is the module's own free-form space. `path` is the subpath (`''` at the module root); `navigate(sub, { replace })` pushes/replaces `/<ws>/<id>/<sub>`. Back/forward, deep-links, refresh, and `navigate()` all re-render the module with the new `path` — **no remount**, so component state, effects, and WebSocket subscriptions survive (a module's WS topic is its qid, never the route). Opt-in; `location.hash`/`?query` still work. Exposed on `window.__atelier` the same way as `self`/`subscribe`, so the chrome stays uninvolved. Documented in MODULES.md → **Frontend routing**.
- **Deep-path SPA fallback** — the server now serves `index.html` for `/<ws>/<id>/<rest…>`, so a `useRoute` deep-link or refresh lands the module with its subpath intact. Can't shadow assets: module assets live under `/modules/` and `/api/`, never under `/<ws>/<id>/…`.

### Changed
- **CSS class scan walks every module's directory, not just chrome modules.** A non-chrome module that splits its UI across sibling files (not just `frontend.jsx`) now gets Tailwind classes generated from all of them — previously only the chrome was walked and a feature module's non-`frontend.jsx` classes were silently dropped. `walkJsxFiles` now also skips `backend.js` (server-only) and `[._-]`-prefixed names, mirroring exactly what the asset server refuses to serve, so the scanner only sees client-reachable source. The scan no longer needs each module's `meta`.

### Docs
- New **Frontend routing** section in MODULES.md (the `useRoute` contract, deep-link/no-remount guarantees, the "shell owns `/<ws>/<id>`" boundary); `meta.icon` clarified (name a string, don't import an icon library); sidecar pattern notes (public-sidecar child-process isolation, origin-nonce technique) added as examples-not-rules.
- WORKSPACES.md rail & picker section rewritten to the URL-derived model above.

## 0.6.1

**Docs reorganized into four navigable pages + two non-breaking security fixes for the asset/API boundary.** A contract audit confirmed 0.6.0's surface needs no breaking changes for 1.0; this patch closes two boundary gaps it surfaced (fixed *before* any freeze, not after) and makes the docs both accurate and navigable.

### Security
- **Symlink-safe module asset serving** — the `/modules/<ws>/<id>/<rest>` containment check was lexical (`path.resolve`), which doesn't follow symlinks; a symlink planted inside a module dir could escape it and serve host files / another tenant's `data/` to any authed user. It now re-asserts containment against the real (symlink-resolved) path. Verified it still serves legit assets through symlinked module dirs (the symlinked-instance shape, e.g. a path-mounted chrome).
- **A module can no longer self-exempt from the `/api` gate** — the infra-exemption keyed off the *target module's own* `meta.chrome`/`meta.hidden`, so a (possibly vibe-coded) module could remove its entire API from both the presence gate and `authorize` by declaring `hidden: true`. It now keys off the server-resolved active chrome (`resolveChromeQid`) only. The trusted layer stays unbypassable by module declaration — restoring the core invariant that a feature module is never the boundary.

### Docs
- Split the single docs page into four renderer pages — **Atelier**, **Modules**, **Workspaces**, **Auth** — each its own page in the docs viewer; added a consolidated **Folder & file conventions** table in Modules (every reserved name, prefix, and special file in one place) that the other pages point at instead of duplicating.
- Accuracy pass against the code: a standalone unknown id is **fatal** (was "never fatal"); only config **path** misses warn (bare-name typos drop silently); `$<reserved>/` warns (was "silently skipped"); backend hot-reload fires on `.js` only; updated the gate-exemption wording to match the fix above; verified every cross-doc anchor resolves.

### Tests
- Added a symlink-escape guard (an asset can't escape its module dir via symlink) and a "hidden module can't self-exempt" regression; the `http-acl` `widget` fixture is now the active chrome. Suite now 60.

## 0.6.0

**Multi-tenant HTTP access control + the `authorize` hook, workspace-aware module WebSockets, and a contract-accuracy pass toward a stable 1.0.** The HTTP API now enforces the same per-module boundary the WS ACL does, and the auth module can enforce *below* the boundary (read/write, payload) — completing the trusted-enforcement model across all three surfaces (frontend, HTTP, WS). Enforcement lives only in the shell and the trusted auth module; a feature module (which may be vibe-coded) is never the boundary. A contract audit found no breaking changes needed for 1.0 — the surface is additive-extensible; this release makes the docs match it.

### Added
- **HTTP presence gate** — every `/api/<ws>/<id>/…` request is checked against the user's `user.workspaces` (`userModuleSet`) before dispatch; not in it → `403`. Closes the cross-tenant hole where any authed user could call any module's API (the HTTP twin of 0.5.0's WS ACL). No-op on ungated instances; the configured auth module's own routes are exempt (you can't gate the gate).
- **`authorize(req, user, target)` auth-slot hook (optional)** — runs after the presence gate and before the module router, with `target = { qualifiedId, method, path }` and a memoized `req.json()` (the module handler shares the same parse — a request body is read once). Falsy/throw → `403`; a thrown `statusCode` is honored (e.g. a `413` from an oversized body). This is the trusted home for below-module policy: read vs write, sub-resource rules, payload inspection.
- **Infrastructure modules are exempt from the presence gate** — a chrome or any `hidden` module. Infra is excluded from `buildDefaultUser`, so it's in nobody's `user.workspaces`; without this, the active chrome's own API (e.g. its `/docs`) `403`'d for every authed user. Exempted alongside the auth module's own routes.
- **`window.__atelier.self(import.meta.url)`** — workspace-aware frontend self-identity: `{ workspace, id, qid, topic, api, subscribe(cb) }`. A module subscribes to its own `<ws>/<id>` topic and builds its API path without ever hardcoding the workspace — the WS analog of how backend routes are workspace-scoped, so the same bundle is portable across workspaces. Backend `ctx.broadcast` still always stamps the topic with the module's qualifiedId; it now logs a dev-time warning if a module passes a hardcoded `topic`.

### Changed
- **`docs/AUTH.md`** now opens with the **three-pillars** mental model (frontend / HTTP / WS) and the **`authenticate` → presence → `authorize`** request lifecycle — what each hook is for and what happens between them.
- **`allowedTopics` builds on a shared `userModuleSet`** — one source of truth for the module boundary across the rail (frontend), the HTTP presence gate, and the WS ACL.
- **Sticky per-tab workspace (`client.jsx`)** — the selected workspace now persists per browser tab (`sessionStorage`). Clicking a **global** module keeps you in your current workspace instead of switching to `global`; only entering a workspace module (in the rail or via a direct URL) or the workspace picker changes it. Different tabs can hold different workspaces.

### Tests
- `test/http-acl.test.js` + an `http-acl` fixture (a gate exporting `authenticate` + `authorize`, plus feature modules + a `hidden` infra module): cross-tenant `403`, read-grant allows GET / denies POST, write-grant POST where the handler sees the body `authorize` already read, payload-level deny, auth-module-route exemption, infra-module exemption, and the ungated no-op. Suite now 58.

### Docs (freeze-readiness)
- `README.md` + `AUTH.md` made accurate + complete toward a 1.0 freeze: the full `meta` set (`icon`/`name`/`group`/`primary`/`hidden`/`chrome`/`color`), the `revalidateMs` config row, `user.logout` (chrome sign-out convention) + `modules[].access`, `ctx` documented as a closed set (no `cors`), and the workspace-aware WS pattern (use `self()`, never hardcode a topic). Removed stale carve-back references (the Lucide `data-lucide` icon convention → now "the chrome renders `meta.icon`").

## 0.5.0

**Multi-tenant WebSocket access control.** The shared WS now enforces per-module permissions, so one instance can safely host multiple tenants.

### Added
- **Per-module WS ACL** — `wsBroadcastFromModule` delivers a module's frames only to clients whose user can see that module, keyed off the same `user.workspaces[].modules[]` the chrome renders the rail from. Per-module (not just per-workspace); `global` modules are gated identically (no exception); only the `'shell'` topic always sends. `ws.allowed` is precomputed at the WS upgrade → O(1) per frame, so it scales to hundreds of concurrent sockets.
- **Live session re-validation** — every `revalidateMs` (default `30000`; env `ATELIER_REVALIDATE_MS`) each open socket re-runs `authenticate`: `null` → close (code `4001`); a changed user → refresh `ws.user` + `ws.allowed`. Revocation *and* mid-session permission changes propagate without a reconnect. Runs only when an auth module is configured.

### Changed
- **`user.workspaces[].modules` is now a security boundary**, not just a rail hint — the auth module must return it accurately and completely. `docs/AUTH.md` rewritten (the two "not implemented" WS sections are now the real model).

### Tests
- `test/ws-acl.test.js` + a multi-tenant fixture (two orgs, per-module membership): cross-org + per-module isolation, global-module gating, revoke-closes-socket, grant-flows-after-revalidation. Suite now 50.

## 0.4.0

**The carve-back — smaller core, production posture.** Atelier shrinks to its three pillars — **modules, workspaces, auth** — and sheds the machinery that grew around them. Several breaking changes; all mechanical.

### Removed

- **The install CLI is gone.** No more `npm run atelier -- install/update/uninstall/status`, no launchd plist, no `/etc/hosts` wiring, no `~/.atelier/` deploy, no rsync. **An instance is just a folder you run** (`npm run dev`, or `node atelier/server.js`). Run two instances as two folders (or one folder with different startup config). `atelier.js` was split into **`build.js`** (the esbuild/Tailwind pipeline) and **`discovery.js`** (discovery rules + config parsing); the install half was deleted. This also drops atelier's only macOS-specific coupling — it now runs anywhere Node does.
- **No default theme.** The shell ships zero pixels and zero visual assumptions. The former built-in chrome was removed; a skin now lives as a standalone, opt-in chrome you install. With no chrome installed the client renders a plain "add a chrome" screen. `index.html` no longer ships a favicon, theme-color, background color, or the Lucide icon library — each chrome injects its own (e.g. via an `ensureLucide` IIFE).
- **The dev/prod concept is gone.** Atelier no longer reads or sets `NODE_ENV` and has no environment notion. The config's `{ "modules": { "dev": [...], "prod": [...] } }` object form is removed — `modules` is now a flat array.
- **The frontend cross-module registry is gone.** `window.__atelier.callModule` / `registerModule` / `unregisterModule` / `hasModule` were removed (they existed for an agentic topbar system no longer present). The real cross-module surfaces remain: the WS multiplex (`window.__atelier.subscribe` / `ctx.broadcast`), backend slots (`ctx.module`), and `@atelier/kit`.

### Changed

- **`atelier.config.json` is the instance's source of truth, with three precedence layers: system defaults ← config file ← environment variables** (env wins, so a PaaS can inject a dynamic `PORT`). All settings optional:

  | Setting | Default | Env override | Notes |
  |---|---|---|---|
  | `port` | `1844` | `PORT` | |
  | `baseUrl` | `http://localhost:<port>` | `BASE_URL` | |
  | `chrome` | _(none → election)_ | `ATELIER_CHROME` | path/id of the chrome module; overrides alphabetical election |
  | `hotReload` | `true` | `ATELIER_HOT_RELOAD` | gates all file watchers + backend hot-swap; set `false` when deployed |
  | `auth` | `false` _(ungated)_ | `ATELIER_AUTH` | path/id of the auth module; see below |
  | `label` | `null` | `ATELIER_LABEL` | optional instance name a chrome may show (replaces the dev/prod badge) |
  | `modules` | _(all run)_ | — | flat allow/deny/path/workspace filter (grammar unchanged) |

- **Auth is explicit.** A module exporting `authenticate` no longer auto-claims the gate — you name it via `auth`, or leave `auth: false` to run ungated. This closes the "a stray export silently gates the shell — or a missing one silently exposes it" footgun. An ungated instance whose `baseUrl` isn't localhost logs a startup warning.
- **`ctx.env` → `ctx.label`** and **`window.__ATELIER__.env` → `window.__ATELIER__.label`** (string from config, or `null`).

### Migration

- Replace any `npm run atelier -- install` workflow with running the folder directly; for a "prod" instance, run a second folder whose config sets `auth`, `hotReload: false`, and a `port`.
- Flatten `{ "modules": { "dev": [...], "prod": [...] } }` to `{ "modules": [...] }` per instance folder.
- If you relied on auto-detected auth, add `"auth": "<your-auth-module>"`.
- If a module read `ctx.env`, read `ctx.label` (or drop it).
- A custom chrome must inject its own icon library (the shell no longer ships Lucide) — see the `ensureLucide` pattern in a chrome's `frontend.jsx`.
- A characterization test suite now ships at `atelier/test/` (`npm test`, zero new deps). Run it after any shell change.

## 0.3.0

**Chrome-slot extraction.** The shell no longer ships any pixels. Every visual concern — rail, topbar, workspace picker, connection banner, takeover wrapping, fonts, colors, scrollbars, design tokens — moved into a `chrome`-slot module. The default `atelier/builtin-chrome/` is shipped inside the shell; any global-workspace module exporting `meta = { chrome: true }` claims the slot and replaces it.

### What changed

- **New slot: `chrome`.** First global-workspace module whose `meta.chrome === true` wins (mirrors the auth-slot pattern). Custom chromes beat the builtin; among customs, alphabetical by qualifiedId. Fallback is `global/builtin-chrome` (the builtin).
- **`atelier/builtin-chrome/`** is the default skin — a real module folder shipped with the shell. `frontend.jsx` exports `chrome(props)` and `meta = { chrome: true, hidden: true }`. `styles.css` carries all Tailwind tokens, fonts, base styles, keyframes. Copy the folder to write a custom skin.
- **Server resolves `chromeQid` per request** and injects it into the bootstrap (`window.__ATELIER__.chromeQid`). The shell's `client.jsx` dynamic-imports the chrome bundle and renders its `chrome` named export as the root component.
- **Shell ships zero visual bytes.** `atelier/styles.css` is gone (moved into the builtin). `index.html` keeps only a one-line inline `<style>` (`html,body{margin:0;background:#1d2021}`) to prevent a white flash before the chrome's CSS lands. `client.jsx` shrunk to a router + bundle loader + error fallback (no Icon, Spinner, TopBar, LeftRail, etc.).
- **Chrome props contract:**
  ```js
  chrome({
    boot,           // { mode, env }
    user,           // post-auth user
    modules,        // [{ qid, id, workspace, hasFrontend, meta }]
    workspaces,     // [{ id, modules }]
    workspace,      // currently routed workspace
    activeQid,      // string | null
    active,         // { kind: 'none' | 'loading' | 'error' | 'ready', element?, err?, qid? }
    loadedModules,  // { [qid]: { hasDefault, TopBarCenter, meta, status, err } }
    navigate,       // (qid: string) => void  (SPA push)
    pickWorkspace,  // (wsId: string) => void  (full reload)
  })
  ```
- **Chrome owns:** rail + topbar + sidebar toggle (⌘\), workspace picker, `ConnectionBanner` (listens to `atelier:connection` events itself), module error boundary, loading + empty + load-error placeholders, lucide MutationObserver, the stylesheet.
- **Shell still owns:** URL routing (`/<ws>/<id>`), `window.__atelier.subscribe` (WS multiplex), `window.__atelier.callModule` (registry), bundle loading, hot-reload subscription, takeover passthrough.
- **Hidden modules in rail.** Modules with `meta.hidden === true` are addressable (assets, bundle imports) but never rendered in the rail. Chrome modules are auto-hidden via `meta.chrome` as well.
- **Tokens, banner, takeover styling — all chrome.** A custom chrome with a different palette is now a CSS-only edit. Takeover (unauth handoff) currently bypasses chrome and renders the auth bundle bare — auth modules ship their own takeover visuals (chrome-wrapped takeover is a future enhancement; see Known limitations).

### Writing a custom chrome

```bash
cp -r atelier/builtin-chrome ~/my-skin
# Edit ~/my-skin/frontend.jsx — same Chrome export, different visuals.
# Edit ~/my-skin/styles.css — new tokens, new layout.
# Register the path in atelier.config.json:
#   { "modules": [{ "path": "~/my-skin", "id": "my-skin" }] }
```

Both `my-skin/frontend.jsx` and `builtin-chrome/frontend.jsx` will be discovered as chrome candidates; `my-skin` wins (custom beats builtin).

### Migrating a v2 module to v3

**Nothing.** Module contract is unchanged. Modules still:
- Export `default function Module()` (rail entry)
- Export `TopBarCenter` (topbar slot — chrome still resolves it)
- Use `window.__atelier.subscribe`, `window.__atelier.callModule`
- Live in `frontend.jsx` / `backend.js`
- See the same `ctx` on the backend (qualifiedId, workspace, broadcast, etc.)

The only architectural change is at the shell level. v2 modules continue to work in v3 unmodified.

### Known limitations in 0.3.0

- **Takeover bypasses chrome.** When the auth module hands off (no user), the shell loads the auth bundle bare — no chrome wrapping, so chrome's `ConnectionBanner` / fonts / colors don't apply during the login flow. Auth modules ship their own takeover visuals. A future commit can pass `chromeQid` into the takeover bootstrap and let the chrome render around the auth body.
- **Builtin chrome bypasses `atelier.config.json` filters.** Even if a user's config excludes everything, the shell still resolves a chrome (otherwise nothing would render). Modules with `meta.chrome === true` from path entries can still be installed and win the slot.
- **CSS scan base is `atelier/`.** Tailwind scans modules' `frontend.jsx` files relative to `HOST_DIR`. Pre-existing behavior; unchanged.

### Files removed / cleaned up

- `atelier/styles.css` (moved into `atelier/builtin-chrome/styles.css`)
- `~70%` of `atelier/client.jsx` (every visual component, lucide observer, helpers)
- `index.html` lost its `<link rel="stylesheet" href="/assets/styles.css">` — replaced by chrome-injected stylesheet
- `/assets/styles.css` now 404s — chrome serves at `/modules/<chromeQid>/styles.css`

## 0.2.0

**Workspaces + scoped-router shell rewrite.** Big breaking architecture change in pre-release territory — every module needs a small migration. The migration is mechanical and described below.

### What changed at the shell level

- **Every module now has a workspace.** Root-folder modules belong to the synthetic `global` workspace; modules inside `$<name>/` belong to that workspace. Identity is `<workspace>/<id>` everywhere — URLs, API routes, asset paths, WebSocket topics, slot keys, watchers.
- **URLs got a workspace segment.** `/<workspace>/<id>` for SPA pages, `/api/<workspace>/<id>/...` for module API, `/modules/<workspace>/<id>/...` for module assets and bundles. The old `/<id>` and `/api/<id>/...` shapes are gone. There is no `/w/` prefix for workspaces (an earlier draft used `/w/<ws>/...`; the final v2 model dropped it for symmetry).
- **Workspace lives in the URL only.** No cookies, no Referer parsing, no `?ws=` query, no `X-Atelier-Workspace` header, no `atelier_ws` cookie, no localStorage stickiness. The picker writes a new URL on switch (full reload).
- **Scoped sub-router per mount.** The shell hands each module a `router` already scoped to `/api/<workspace>/<id>` — modules register *relative* paths (`router.get('/spaces', ...)`). The shell-side auto-prefix machinery is gone.
- **WebSocket topics are qualifiedIds.** Topic = `<workspace>/<id>` (always). The server stamps the topic; the client subscribes to whichever ones it cares about. Same-named modules in different workspaces have distinct topics.
- **Frontend bundles self-derive their workspace.** Every `frontend.jsx` starts with a `ROUTE/API/TOPIC` block that reads `import.meta.url` and computes the rest. Same bundle bytes work in any workspace.
- **`atelier.config.json` got nested workspace blocks.** `{ "modules": [ "kanban", { "workspace": "bigcorp", "modules": ["!wip"] } ] }`. Supports allow/deny per scope, path entries (`"./external"`, `"~/lab/mod"`, `{ "path": "...", "id": "..." }`), and workspace-deny via `{ "workspace": "!ws" }`. Old flat-list format is gone.
- **Auth slot scoped to `global` workspace.** Only `global`-workspace modules are eligible to claim the auth slot. Workspace modules exporting `authenticate` are skipped.
- **Reserved names updated.** `global` is now reserved (you can't have a `$global/` directory on disk because root-folder modules already constitute the synthetic `global` workspace). `w` is no longer reserved.
- **Connection banner.** When the WebSocket drops, the shell distinguishes "server gone" (red) from "session expired" (amber) via a one-shot probe to `/_atelier/whoami`.
- **`window.__atelier.workspace` removed.** The shell no longer exposes a frozen workspace constant. Modules that need their workspace at runtime derive it from `import.meta.url` (the same `ROUTE.split('/')[0]` they already use for cross-module calls).

### Migrating a v1 module to v2

**Backend (`backend.js`):**
1. Strip `/api/<your-name>/` from every `router.get/post/put/delete/patch(...)` path — make them relative (`router.get('/spaces', ...)`).
2. URLs you return in response bodies should use `'/api/' + ctx.qualifiedId + '/...'` instead of a hardcoded `/api/<your-name>/...` literal. `ctx.qualifiedId` is new in v2.
3. `ctx.broadcast(event)` continues to work — no source change needed; the shell tags the topic with the qualifiedId automatically.

**Frontend (`frontend.jsx`):**
1. Paste the canonical `ROUTE/API/TOPIC` block near the top:
   ```js
   const ROUTE = (() => {
     try {
       return new URL('.', import.meta.url).pathname
         .replace(/^\/modules\//, '').replace(/\/$/, '');
     } catch { return ''; }
   })();
   const API = '/api/' + ROUTE;
   const TOPIC = ROUTE;
   ```
2. Replace every literal `'/api/<your-name>/foo'` with `` `${API}/foo` ``.
3. Replace `window.__atelier.subscribe('<your-name>', ...)` with `window.__atelier.subscribe(TOPIC, ...)`.
4. For cross-module calls, derive once and use: `const WS = ROUTE.split('/')[0]; const PEER_API = `/api/${WS}/<peer>`;`

**Docs (`README.md`, `.claude/skills/**/SKILL.md`):**
- Replace `/api/<your-name>/foo` references with `/api/<workspace>/<your-name>/foo` (use `<workspace>` as a placeholder).
- Replace subscribe topic references with `<workspace>/<your-name>`.

### Known limitations in 0.2.0

- **Workspace modules don't deploy yet.** `npm run atelier -- install` / `update` only ships root-folder modules. `$<ws>/<mod>/` directories are silently skipped by the deploy CLI. The runtime supports workspace modules; the deploy CLI does not. As an interim, use path-config entries (`{ "path": "/path/to/mod", "id": "name" }`) which mount to a flat `~/.atelier/<id>/` destination regardless of source workspace.
- **No per-frame WebSocket ACL filtering.** Every connected client receives every broadcast they subscribe to. Topics are workspace-qualified so cross-workspace leakage isn't possible by accident, but per-user filtering within one workspace would need an auth-module-driven policy push.
- **WS connections survive session invalidation.** `authenticate` runs at upgrade only; an admin force-logout doesn't disconnect existing sockets. The next HTTP request gets 401, so any user action hits the takeover, but idle WS streams continue.

### Files removed / cleaned up

- `wireWorkspaceConstant` IIFE in `client.jsx` (and its only consumer was rewritten to use `import.meta.url`-derived workspace)
- `applyModuleFilter`, the v1 flat-list config parser, the cookie helpers, and `buildAllowedQids` in `atelier.js` / `server.js`
- All v1 URL references in README, AUTH.md, all module READMEs, and all SKILL.md files

### Migration metrics for this rewrite

42 modules migrated. 213 backend route prefixes stripped, 177 frontend literal API URLs rewritten, 34 ROUTE/API/TOPIC blocks inserted, 225 doc URL references swept. 37/42 modules verified booting + responding to a safe read-only endpoint under both global and workspace mounts; the 5 non-200 results were env-config, auth-module exclusion, dep-resolution, and an auth-required surface.

## 0.1.0 and earlier

Initial scaffold + the v1 workspaces design (`/w/<ws>/<id>` URLs, `?ws=` query precedence, sticky-context localStorage, root-fallthrough rail composition). Captured at git tag `0.1` for reference.
