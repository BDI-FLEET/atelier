# The Atelier app for a Mac

| file | what it is |
|---|---|
| `Sources/` | the app's own program (Swift): the menu, its pages, the run of the connect program it starts; `Setup.swift` the checklist of what macOS must allow, `Finish.swift` the page it ends with, `Home.swift` the window she opens from the menu, `Needed.swift` what macOS asks about when a command needs it, `Login.swift` whether macOS opens the app at her login, `Look.swift` how its pages are drawn: colours, letters, sizes, buttons; `FlowCheck.swift` the checks that run its pages and checklist with a stand-in for macOS; `UpdateKeys.swift` and `AppUpdate.swift` whom a list of versions is believed from and the rules it is held to; `Updater.swift` when it is asked for and what follows, `UpdaterFetch.swift` where it may be fetched from, `UpdaterInstall.swift` how a newer app is fetched, proved, put in place and put back, `UpdaterStarts.swift` the app started for itself alone to see that it does, `UpdaterCard.swift` what she sees of it, `UpdaterCheck.swift`, `UpdaterInstallCheck.swift` and `UpdaterBackCheck.swift` the checks of these |
| `KEYCHAIN.md` | what a signed app keeps in her Keychain for its program (`Sources/Store.swift`), and what that does not stop |
| `build.sh` | builds `Atelier.app`: signed ad hoc, or by the identity `ATELIER_SIGN_IDENTITY` names |
| `sign.sh` | signs a built app with a named identity, from the inside out, under the hardened runtime, and checks it |
| `Atelier.entitlements`, `node.entitlements` | what the app's program and the node it carries may do under the hardened runtime |
| `node-start.cjs` | what the app has node run first: the program out of the bytes the app checked, never its files; `build.sh` builds it into the app's program |
| `node-check.mjs` | what a signed node must do from a file outside the app; `build.sh` runs it once the app is signed |
| `dmg.sh` | makes the disk image a person opens: the built app beside a link to Applications, signed where an identity is named, then opened and checked |
| `notarize.sh` | has Apple's notary check a signed app or its disk image, by a keychain profile's name, and staples the ticket |
| `release.sh` | a release's files built, signed and notarized on a Mac that holds a Developer ID; prints the `gh` lines that publish them, and runs them with `--publish` |
| `update.keys` | the public halves of the keys that sign the list of versions, built into the app; empty until the first is made |
| `update.sh` | makes those keys (`update-key.swift`) and signs a list by one (`update-sign.swift`); `release.sh` runs it |
| `repository.sh` | the repository on GitHub a checkout's origin is, for `build.sh` and `release.sh` |
| `node.pin` | the node a whole app carries, by version and sha256 |
| `host-folders.json` | the hosts' folder names the app's self-check holds to `connect-program.js` |

Two things fill the GitHub release `app-<version>`, in either order, and neither replaces a file already there:
`.github/workflows/app.yml` the program alone (`atelier-connect-<version>.tgz`), at the push of a new version to `hosted`,
since that job cannot hold a Developer ID; `release.sh` the apps a person opens, and the program where it is not there yet.

## The list of versions

`atelier-app-update` on a release names the app's newest version. An app built with a key in `update.keys`, for one kind of
Mac and signed by a team reads it, and puts a newer version in its own place (below). An app built with no
key asks, shows and keeps nothing of updates, and never updates itself. The list's first line is the id of an update key and that key's signature; every byte after
that line is signed, together with a fixed word of what it is:

```
<id: 16 hex letters of the key's digest> <the signature, base64>
{
  "what": "atelier-app-update",
  "identifier": "cloud.atelier.connect",
  "host": "https://atelier.example.com",
  "version": "1.2.3",
  "leastMacOS": "13.0",
  "updatesFrom": "0.0.0",
  "apple": { "file": "Atelier-1.2.3-apple.zip", "bytes": 1, "sha256": "…" },
  "intel": { "file": "Atelier-1.2.3-intel.zip", "bytes": 1, "sha256": "…" }
}
```

It names no address to fetch from: `build.sh` builds in the repository, the kind of Mac and the keys of `update.keys`. `host`
is the one its apps connect to. The app reads nothing of a list before one of those keys is found to have signed it, then
takes it only where it is for this app and this app's host, written the very same way, of a strictly newer version, for a macOS not newer than this one, and for apps as old as this one (`updatesFrom`, which
`UPDATES_FROM` in `release.sh` says). A list with a field more or less than these is refused, so a list that is to say
more needs a name of its own, or the apps already out never take it. It names the zips alone: an app that updates itself
takes the zip, and the disk image of the same app is for a person to open. What the key is and what it stops is in
[KEYCHAIN.md](KEYCHAIN.md#the-update-key).

`release.sh`, where `update.keys` holds a key, refuses before the first build if no list can be signed here; once the apps
are built, notarized and zipped it writes the list and has it signed, macOS asking her finger or the Mac's password once
and naming the version; it then unpacks each whole app from its zip and has that app hold the list, and the zip beside it,
to its own rules (`ATELIER_APP_CHECK_UPDATE`), take that zip by the very steps an installed app does (5 to 7 below) and start
for itself alone in an empty environment, where this Mac runs a program of its kind, or there is no release; and it uploads
the list as it does the lasting names, never replaced and before the release is marked latest. Where `update.keys` holds no
key it says that the app will never update itself, and refuses, but where `ATELIER_RELEASE_NO_UPDATER=1` asks for such a
release; that one has no list.

## How the app learns of a newer one

Once a start of the app has joined her computer, or five minutes after a start that has not, it asks for the list, and again
a day after each ask while it runs, the time the Mac slept counted, never sooner, whatever came of the ask. So a version that
mends an app that cannot join reaches it. In this order, and any one that does not hold ends it:

1. The app is whole and signed by its team, as the start of its run found it.
2. The list is fetched from `https://github.com/<the repository built in>/releases/latest/download/atelier-app-update`: over
   https at `github.com`, sent on at most five times and only to it or to a host under `githubusercontent.com`, where it keeps
   its files, at most 64 KB, waited for at most a minute. No default, variable or file of hers names another place. GitHub
   sees her network's address and that an Atelier asks, not its version, nor who she is.
3. One of the keys built in signed those very bytes, checked before anything of them is read.
4. The list holds its rules (above).

Where the app puts that version in its own place (below) she is told so, and nothing tells her to download it: not while it is
fetched, waits or was just put in place, also where her own atelier told of a newer one. Where it does not (the switch off, the
app in another folder, the version given up), the menu says "A newer Atelier is ready" and the window names it, before one
her atelier told of; the button there opens her atelier's own address. A list that says this version is the newest takes the
notice back. The switch "Update Atelier automatically", on until she switches it off, is in the window and kept in the
Keychain ([KEYCHAIN.md](KEYCHAIN.md#what-the-updater-keeps-and-writes)); an app that puts none in its place shows no switch.

## How a newer one is put in place

Nothing inside an app is ever written. An app is replaced only whole, by a whole app that an update key named, Atelier's
developer signed and Apple checked, never by an older one. With the switch on, and the app at `/Applications/Atelier.app` or
`~/Applications/Atelier.app`, hers and in a folder she may write (anywhere else the notice is all there is, and no
administrator is ever asked for), it goes on from the list:

5. The zip for this kind of Mac is fetched from the release of that version, held to the same hosts, into a new folder in
   `.Atelier-update` beside the app, which is hers alone (0700), and stopped at the size the list says; its size and its
   sha256 are the list's.
6. Unpacked by `ditto`, there is one `Atelier.app` and nothing else, of plain files and folders alone: no link, no second name
   of a file, nothing that would run as another.
7. The whole app, every file and every kind of processor in it, is signed by a Developer ID of the team this app was built
   for and checked by Apple's notary; its node is Atelier's; macOS would open it; it is the version the list named, strictly
   newer than this one, and for this one's host.
8. It waits there. "Atelier <version> will be installed when you quit" is in the menu and the window, and "Restart Atelier to
   update" beside it. The two are exchanged at her Quit, once the run has ended, and the app stays closed, since she quit; at her
   press on Restart, which does the same and opens the app again; or at the next start, before its run, while the menu bar says
   "Replacing Atelier…". Never while a run is on or this Mac is being signed out, and never as she logs out. Before a restart
   the run is asked whether a command, a session or a copy is under way on this Mac: where one is, or the run cannot say, the
   window tells her and nothing is ended before she presses again. Where "Open at Login" is on
   ([docs/CLI.md](../docs/CLI.md)), her next login to the Mac is such a next start.
9. The app in place is still the one that runs, the newer one holds check 7 again and is the very one that was fetched; the
   two are then exchanged in one step (`renameatx_np`, both folders opened through no link); and it is held once more where it
   lies: where it does not hold there, they are exchanged back at once.

The one before stays beside it until the newer one has joined, and she reads "Atelier was updated to <version>". The newer
one is put back for it where

- it does not start: right after the exchange the app before it runs it once for itself alone (`ATELIER_APP_STARTS`), where it
  comes up, looks at its own signature, runs its node, makes its delegate, its updater and its menu as its real start does,
  says its version and ends, within a minute. Such a version is given up at once;
- it does not join her computer within two minutes of its run. Only time in which her host answers counts, asked every ten
  seconds at its own address, and one ask it does not answer has the two minutes begin anew: a Mac with no network, or a host
  that is down, says nothing against the newer app. The time she is asked something, or a newer program is on its own trial,
  does not count either;
- it ended without a word before it had joined: at its next start.

What goes back is the very app that ran before, by the digest its signature gave it, signed as every other; where it does not
hold any more the newer one stays. She then reads "Atelier <version> did not work here: <the one before> is back". That is one
try. The version is fetched and put in place again with the list of another day, and given up after three; a newer one named
begins with none. Where the exchange back itself fails, both apps are kept where they lie, and the way back is taken at the
next start, or let go once the newer one joins.

Every version must answer `ATELIER_APP_STARTS`, or no app puts it in place; a release holds each app it publishes to that,
where its Mac can run it.

An app that does not hold (6, 7, 9) is let go, counted as a try, and noted in What your agent did. A file that could not be
fetched, or is not the one the list names, and an app macOS came to no word on in time, are not counted: they are asked for
with the next list, or looked at again at the next Quit or start. Switched off, or taken back by a newer list, what waited goes.

To see it on a Mac, make two trials that know each other, `ATELIER_TRIAL_KEY=<a file not there yet>` and
`ATELIER_TRIAL_REPOSITORY=<owner>/<name>` the same for both, the second of a later version, and put the second's files on a
release `app-<its version>` of that repository, marked latest. Never in this one: a trial's apps believe a key of no worth, and
whoever has that key's file can name them a newer one. So a trial's app and that file go to no one else's Mac, and both are
removed after it.

## What the program is told of this Mac's sleep

The app says two words to the run it started, each on a line of its own on the run's standard input, as every other word of
the app (`connect-app.js`):

| line | when |
|---|---|
| `{"willSleep":true}` | macOS says that this Mac is about to sleep (`NSWorkspace.willSleepNotification`) |
| `{"didWake":true}` | macOS says that it woke (`NSWorkspace.didWakeNotification`) |

The app does not hold the sleep back for the program, so the first may be read only once the Mac woke, just before the second.
A run started after the Mac woke is told neither. A program that does not know a word drops it; since 0.36.0 the program
writes both in its log and, at the second, ends its joining and opens its line again at once where the Mac slept a minute or
more; after a shorter sleep it leaves the line as it is.

## Signing with a Developer ID

`ATELIER_SIGN_IDENTITY="Developer ID Application: <name> (<TEAMID>)" mac-app/build.sh <host> <folder>` signs through
`sign.sh`: every Mach-O file inside the app first (today the carried `Contents/Resources/node` alone), each with
`<its file name>.entitlements` and the identifier `cloud.atelier.connect.<its file name>`, then the app with
`Atelier.entitlements` and `cloud.atelier.connect`; `--options runtime`, Apple's `--timestamp`, never `--deep`. A
Mach-O with no entitlements file of its name, or a nested bundle, stops it. It then checks the seal
(`codesign --verify --strict --deep`), the hardened runtime and the exact entitlements of each part, one team for all,
a designated requirement that names the identifier and, for a Developer ID, Apple's anchor and the team, and Gatekeeper's
verdict; `build.sh` runs the signed app's self-check and `node-check.mjs` with the signed node. With no identity named
the app is signed ad hoc as before. The identity is only named: `codesign` finds it in the keychain.

**Entitlements.** Under the hardened runtime macOS asks her about these only for an app that holds the key, and refuses
silently else, also for a command the app started (`osascript`). The app asks for none of them itself: macOS asks when a
command her agent runs first reaches for one, and her answer then counts for every command her agent runs.

| what | the entitlement of `Atelier.entitlements`, under `com.apple.security.` | the usage texts of `build.sh`, `NS…UsageDescription` |
|---|---|---|
| another app (Automation) | `automation.apple-events` | `AppleEvents` |
| microphone | `device.audio-input` | `Microphone` |
| camera | `device.camera` | `Camera` |
| contacts | `personal-information.addressbook` | `Contacts` |
| calendar | `personal-information.calendars` | `Calendars` (macOS 13), `CalendarsFullAccess`, `CalendarsWriteOnlyAccess` (from 14 on) |
| reminders | none | `Reminders` (macOS 13), `RemindersFullAccess` (from 14 on) |
| photos | `personal-information.photos-library` | `PhotoLibrary`, `PhotoLibraryAdd` |
| Bluetooth | none: `device.bluetooth` is the App Sandbox's | `BluetoothAlways` |

The location is not declared, so macOS refuses it. The keys are those Apple lists as the hardened runtime's resource
access; that list has none for reminders or Bluetooth. A usage text is the words macOS shows beside its own question, and
macOS ends a program that asks with none. The program compiles nothing at run time and loads only the system's libraries.

The node needs none of these. It is not what records or reads: a command it started is, and macOS is expected to judge
that command by the app that started the chain (below). Apple says so for the local network alone; for the others it is
what terminals rely on, which declare these same keys for the commands run in them. A program that never asked was seen to
read, on macOS 27, the answers given to the app that started it, not some of its own: that is why the app's window shows
what macOS says of the app itself. The app's self-check holds a built app to this table (`Needed.swift` `declared`).
The node needs `com.apple.security.cs.allow-jit` alone: V8 maps the memory it compiles JavaScript and WebAssembly into
with `MAP_JIT`, and without the key node dies at its start. Node's own signed build carries five more, which this app
leaves out: `allow-unsigned-executable-memory` and `disable-executable-page-protection` (writable code memory without
`MAP_JIT`, which V8 does not ask for), `disable-library-validation` (native addons signed by another team: the app
carries none), `allow-dyld-environment-variables` (lets `DYLD_INSERT_LIBRARIES` put code into node) and `get-task-allow`
(lets a process of the same user attach to node and read its memory, the keys it holds among it).

## What the signature changes for this app

**A program outside the app.** The hardened runtime decides which compiled code a process may load and which memory may
become executable; JavaScript is data node reads. So the signed node runs a program placed under
`~/Library/Application Support/Atelier/programs/<host>/<version>/program` as it runs the one inside the app, with no
further entitlement, a quarantine mark on the file or none. An app that carries its node gives it either program as the
bytes it read and checked (`KEYCHAIN.md`); one told where its node or program lies starts node on the program's path. The signature vouches only for what is inside the app; a
placed program is vouched for by the sha256 her own computer names and by its tree's digest, which the app checks at its
start (`Programs.swift`), a signed app against the digest it kept in the Keychain when it was placed. A native addon placed with a program would be refused by library validation.

**Whom macOS holds a permission against.** macOS judges a file access, a picture of the screen, a click, a word sent to
another app or a connection to a device on the local network by the process responsible for it. The app starts node,
node starts her commands and macOS's own sshd, sshd starts the session and its wrapper (node again): none of them is
started through launchd, so all are expected to be judged as Atelier, and Full Disk Access given to Atelier to cover
them, as are the others on the checklist. For the local network
Apple says so itself: what a helper an app started does there is judged as the app's (Technical Note TN3179). The note also
lets command-line tools run from Terminal or over SSH through unasked, and names no exception for Apple's own tools. Seen:
`curl` and a search for devices raised no question, a program that is not Apple's did; whether that is for whose program it
is, or for the road it came by (the app's own sshd), is not known. Each process of that chain, sshd's session among them, names the program that
started the chain as responsible for it (`responsibility_get_pid_responsible_for_pid`, seen with the chain started from a
terminal). A terminal running the `atelier` command the app places is judged as that terminal. macOS keeps a grant against
the app's designated requirement. An ad hoc app's is its build's own hash, so each update is a stranger and the grant
and every folder's answer are lost. A Developer ID app's is its identifier and team, the same for every version signed
with that identity, so the grant is kept across updates. The ad hoc build's grant does not pass to the first signed
one: she gives it once more after that update, and the old entry in the list can be removed. Not yet seen on a real
signed build: a permission given to Atelier covering a command that came by the session road, and the grant kept over an update.

**ssh and sshd.** The connect program runs macOS's own `/usr/bin/ssh`, `/usr/bin/ssh-keygen` and `/usr/sbin/sshd`
(`connect-home.js`, `connect-sshd.js`), signed by Apple and outside the app: the app's signature neither covers nor
changes them, and their file access is judged as above.

**Never after signing.** Nothing inside the app is changed once it is signed: not `Info.plist` (its host), not
`program/`, not the node, not an icon. Any change breaks the seal ("a sealed resource is missing or invalid") and
Gatekeeper refuses the app, and an app signed with a Developer ID then connects nothing and says so. An installer names the host, program
and node through the app's defaults, never inside it; a signed app that carries its own node and program runs those,
whatever the defaults name. No `codesign --deep`, `lipo`, `strip` or `install_name_tool` over a signed app. The one change allowed is the
notary's ticket, which `stapler` adds where the seal expects it. Zip it with `ditto -c -k --keepParent`.

**The disk image.** `release.sh` makes it of the app out of the notarized zip, so the app a person drags out carries its own
ticket, then signs and notarizes the image too, so it opens with no network as well. The zips stay on each release beside
the disk images: hosts link to them by name.

## The page the app is downloaded from

`docs/download/index.html` is one file any static host serves as it is: it asks nothing of any server, offers the disk
image for the visitor's Mac, both where her browser does not say which chip it has, and says so where there is no app for
her system. It links to `releases/latest/download/` of the repository its `atelier-repository` line names; with that line
empty, of the one GitHub Pages serves it from (`https://<owner>.github.io/<repository>/…`). On any other host, a domain of
your own in front of GitHub Pages among them, fill that line in. The latest release has to hold the disk images: one made
before `dmg.sh` has none. `docs/wrangler.jsonc` lets a host that reads a Wrangler file serve that folder alone, run from `docs`.

## Her steps, once, when the Apple membership is active

1. In Keychain Access: Keychain Access menu, Certificate Assistant, Request a Certificate From a Certificate Authority;
   her email, Saved to disk. Its private key stays in her login keychain.
2. On developer.apple.com: Certificates, Identifiers & Profiles, Certificates, +, Developer ID Application (G2 Sub-CA);
   upload that request, download `developerID_application.cer`.
3. At account.apple.com: Sign-In and Security, App-Specific Passwords: make one for the notary.
4. The three lines, in Terminal:

   ```
   security import ~/Downloads/developerID_application.cer -k ~/Library/Keychains/login.keychain-db
   security find-identity -v -p codesigning
   xcrun notarytool store-credentials atelier-notary --apple-id "<her Apple ID>" --team-id <TEAMID>
   ```

   The first puts the certificate beside its key. The second lists the identity
   `Developer ID Application: <name> (<TEAMID>)`, the name `ATELIER_SIGN_IDENTITY` takes (where it is not listed as
   valid, Apple's intermediate "Developer ID - G2" from apple.com/certificateauthority is added by a double-click). The
   third asks for the app-specific password at its own prompt and keeps it in her login keychain as the profile
   `atelier-notary`, the name `ATELIER_NOTARY_PROFILE` takes.

## Her steps, once, for the update key

From a checkout of this repository, in Terminal on the Mac that makes the releases:

```
mac-app/update.sh new
```

macOS asks for her finger, or the Mac's password, once: that proves the new key. The key stays in the Mac's Secure Enclave;
the line it added to `mac-app/update.keys` is its public half. Then the spare, on a stick:
`mac-app/update.sh spare /Volumes/<the stick>/atelier-spare-key`, the stick put away, or its words written on paper and the
file removed. Then she commits `mac-app/update.keys`. Every app built from then on believes those keys, and one built before
never updates itself, so both are made before the first release people are to install for the last time by hand; `release.sh`
refuses one without them. Should the Mac be gone, a release is signed on another with
`ATELIER_UPDATE_SPARE=<the spare's file>` before the line of `release.sh`; there `new` makes that Mac a key of its own, for
the apps after it.

## Her steps for a release, in order

**One rule of order: a release is marked latest on GitHub only after the core release that pins that version is live.** Marking
it latest is what sends it to every Mac: until then the installed apps have the list of the release before. No other release
of this repository is ever marked latest: one without a list keeps every newer version from them.

1. Push the new version to `hosted`. GitHub's `app` job publishes the program: wait until it has ended.
2. In a clean checkout of that commit with its packages installed (`npm ci`): `git fetch origin`.
3. Have the folder `NODE_DIST` names: `arm64/` and `x64/`, each with `bin/node` and `LICENSE` out of Node's archive for the
   version in `node.pin`, whose sha256 (`shasum -a 256 <archive>`) is the one there. The same folder serves until
   `node.pin` changes.
4. Build, sign and notarize. It prints the lines that publish and publishes nothing:

   ```
   export ATELIER_SIGN_IDENTITY="Developer ID Application: <name> (<TEAMID>)" ATELIER_NOTARY_PROFILE=atelier-notary NODE_DIST=<that folder>
   mac-app/release.sh https://<host> <a new folder>
   ```

   The first signing may ask to let `codesign` use the key: Always Allow. Where `update.keys` holds a key, macOS asks for her
   finger near the end, naming the version; closed by mistake, Return asks again. A refusal says what to do.
5. Open `Atelier-<version>-apple.dmg` from that folder and the app in it, then run the printed `gh` lines in order. Where one
   fails, run it and those after it again: never build again for it, since an app signed again has other bytes and is
   refused. A line answered "already exists" has its file on the release: go on to the next. (`--publish` before the
   host builds and runs those lines in one go.) The release is not latest yet.
6. Put the version and the two sha256 printed near the end (the app alone, the program) in the core's `services.yaml`, at the
   keys printed beside them, release the core, and see that it is live.
7. Run the line printed LAST. It marks the release latest: every Atelier that updates itself has it within a day of its last ask,
   and the addresses that never change, `https://github.com/<owner>/<repository>/releases/latest/download/Atelier-apple.dmg`,
   `…/Atelier-intel.dmg` and the same two as `.zip`, give it from then on. `release.sh` never runs that line itself, also not
   with `--publish`. For a version older than the latest there is none, so all stays with the later one.

To try it without publishing: `ATELIER_RELEASE_TRIAL=1 NODE_DIST=<that folder> mac-app/release.sh https://<host> <a new
folder>`. It needs no identity, no profile and no push, and writes the disk images and the zips a release holds. It signs its
list by a throwaway key made for it, the only one its apps believe.
