// The Atelier app for a Mac: the person's side of this computer's connection to her agent. It starts the connect
// program it carries (`atelier connect app`), reads what that run says, one JSON object a line, and answers it with her
// presses. It keeps nothing itself: what this computer gives, its key and its sign-in are the program's.
import AppKit

/// What the app says to her, in one place.
enum Says {
    static let name = "Atelier"
    static let notConnected = "Not connected"
    static let connecting = "Connecting…"
    static let connected = "Connected", connectedHead = "Connected to"
    /// What the program says for an agent that gave no name.
    static let unnamed = "?"
    static func connectedTo(_ agent: String) -> String { "\(connectedHead) \(agent)" }
    /// Her agent by its name, or what it is called until the app knows it.
    static func agent(_ name: String, starts: Bool = false) -> String { !name.isEmpty ? name : starts ? "Your agent" : "your agent" }
    static let pausedHead = "Paused"
    static func pausedUnder(_ name: String) -> String { "\(agent(name, starts: true)) cannot run anything on this Mac.\nYour own atelier ssh still works. Disconnect closes both." }
    static let noProgram = "The app's own program was not found: install the app again."
    static let changed = "This copy of Atelier is not as it was signed, so it opens none of this Mac's secrets and connected nothing: download Atelier again from your Profile page."
    static let programChanged = "The program Atelier was about to start changed on the disk, so nothing was connected. Press Connect to try again."
    static let noKeychain = "Your login keychain, where Atelier keeps this Mac's secrets, could not be opened, so nothing was connected."
    static let open = "Open Atelier…"
    static func lately(_ name: String) -> String { "What \(agent(name)) did…" }
    static let pause = "Pause"
    static let resume = "Resume"
    static let disconnect = "Disconnect", cancel = "Cancel"
    static func disconnectAsk(_ name: String) -> Question.Words {
        Question.Words(title: "Disconnect this Mac from \(agent(name))?", lines: ["\(agent(name, starts: true)) can no longer reach this Mac, and this Mac is signed out. To connect again you approve it in the browser."], leave: cancel, act: disconnect)
    }
    static let signedOutUntold = "This Mac is disconnected and signed out here, but your atelier was not reached: sign this Mac out on your Profile page too."
    static func notSignedOut(_ why: String) -> String { "This Mac is disconnected, but still signed in\(why.isEmpty ? "" : ": \(why)"). Sign it out on your Profile page." }
    static let connectAgain = "Connect"
    static let login = "Open at Login"
    static let loginNow = "Atelier now opens when you log in to this Mac. To switch that off, choose \(login) in the Atelier menu."
    static let loginSettings = "Not allowed in System Settings. Choose this to change it there."
    static let loginElsewhere = "Only for the Atelier in your Applications folder."
    static func loginFailed(_ why: String) -> String { "Choose this to open System Settings. macOS did not change it: \(why)" }
    static let quit = "Quit Atelier"
    static let signinTitle = "Sign in to connect this Mac"
    static let signinBody = "Your browser opened the sign-in page. Sign in there. Check that it shows this code and these two keys, then approve this Mac."
    static let signinOpen = "Open the sign-in page again"
    static let signinWaits = "Waiting for you in the browser. This window goes on by itself."
    static func asksTitle(_ mac: String, _ name: String) -> String { "Connect \(mac) to \(agent(name))?" }
    static func asksBody(_ name: String) -> String { "\(agent(name, starts: true)) will be able to run any command on this Mac, as you. It can reach everything you can: your files, your apps, your keys and your logins. It does not ask you first. \(asksAnyTime)" }
    static let asksAnyTime = "It can work on this Mac at any time, also when you have not just written to it."
    static func asksNote(_ name: String) -> String { "This app shows you what \(agent(name)) did. You can pause or disconnect at any time.\n\nA message, web page or file it reads can try to trick it. Connect only a Mac you would let \(agent(name)) sit at." }
    static let asksFiles = "Atelier found this Mac's key and sign-in in files. Connect moves them into your Keychain. What you approved stays approved.\n\nYou see this once, right after an update. At any other time press Not now: another program wrote those files."
    static let connect = "Connect this Mac"
    static let notNow = "Not now"
    static let heldTitle = "An older Atelier already connects this Mac"
    static let heldBody = "This app can take over. The older one then stops."
    static let takeOver = "Use the app"
    static let leave = "Leave it"
    static let endedTitle = "Not connected"
    static let kept = "This Mac's secrets"
    static func latelyTitle(_ name: String) -> String { "What \(agent(name)) did on this Mac" }
    static let code = "Code", thisKey = "This Mac's key", systemKey = "The system's key"
    static let welcomeTitle = "Welcome to", welcomeAccent = "Atelier"
    static let welcomeBody = "Atelier connects this Mac to your agent.\nYour agent can then work here as you: look into your folders, copy files and run commands."
    static let welcomeNext = "What happens next"
    static let welcomeSteps = ["In your browser, sign in and approve this Mac.", "Come back here and press Connect.", "Allow what macOS asks for, or skip it."]
    static let welcomeGo = "Continue in your browser"
    static let signinNext = "Your browser opens in a moment."
    static let connectNext = "This takes a moment."
    static func homeReady(_ name: String) -> String { "Ask \(agent(name)) for something on this Mac." }
    static let homeWaits = "This changes by itself once it is done."
    static func homePaused(_ name: String) -> String { "\(agent(name, starts: true)) can do nothing on this Mac until you press Resume." }
    static func homeAway(_ name: String) -> String { "Press Connect to connect this Mac to \(agent(name)) again." }
    static func homeAs(_ person: String) -> String { "Signed in as \(person)" }
    static func homeMac(_ mac: String) -> String { "This Mac is \(mac)" }
    static let homeAllows = "What macOS allows"
    static func homeAllowed(_ given: Int, _ all: Int) -> String { "\(given) of \(all) allowed" }
    static let networkLast = "This is what macOS last said.", networkCheck = "Check again"
    static let neededTitle = "Asked when needed", neededNotAsked = "Not asked yet", neededRefused = "Not allowed", neededPartly = "Allowed in part"
    static func neededHow(_ name: String) -> String { "macOS asks you on this screen when \(agent(name)) first needs one of these. Nothing to do now." }
    static let microphone = "Microphone", camera = "Camera", bluetooth = "Bluetooth", contacts = "Contacts", calendar = "Calendar", reminders = "Reminders", photos = "Photos"
    static let prompts = "Programs on this Mac", promptsOn = "On", promptsOff = "Off", promptsTurnOn = "Turn on…", promptsTurnOff = "Turn off", promptsAgree = "Turn it on", promptsMore = "Learn more"
    static func promptsWhat(_ name: String) -> String { "Let your scripts and tools on this Mac ask \(agent(name)) for help. Its answers go to them, not to your chat." }
    static func promptsSince(_ name: String) -> String { "On because this whole Mac is given to \(agent(name)), and you can turn it off at any time." }
    /// What turning it on gives, what stays closed, and until when; the rest is behind Learn more (Docs.prompts).
    static func promptsAsk(_ name: String) -> Question.Words {
        Question.Words(title: "Let programs on this Mac ask \(agent(name))?", lines: [
            "Any program on this Mac can then ask \(agent(name)) to work here, as if you had asked.",
            "Your chats, logins, cards and other computers stay closed to them.",
            "They cannot while Atelier is paused, disconnected or quit.",
        ], leave: notNow, act: promptsAgree, more: promptsMore)
    }
    static func homeDid(_ name: String) -> String { "What \(agent(name)) did today" }
    static let homeQuiet = "Nothing yet today."
    static func homeMore(_ more: Int) -> String { more > 0 ? "Show all, \(more) more today" : "Show all" }
    static let ranOff = "Ran, with an error"
    static let homeTerminal = "The Terminal"
    static func homeTerminalThere(_ name: String) -> String { "Installed. Type “atelier ask” there to ask \(agent(name)) a question." }
    static func homeTerminalNone(_ name: String) -> String { "Install the atelier command to ask \(agent(name)) things by typing." }
    static let homeTerminalUnseen = "Installed, but the Terminal does not find it. Press Install."
    static let setupTitle = "Set up", setupAccent = "this Mac"
    static let setupBody = "macOS keeps some parts of your Mac closed until you allow them. Go through them one by one. Skip any you do not want."
    static let setupWalks = "Allow each one, or skip it."
    static let setupLeft = "You can still allow what you skipped."
    static let setupWhole = "Everything is set up."
    static func setupDone(_ done: Int, _ all: Int) -> String { "\(done) of \(all) done" }
    static let setupStart = "Set up"
    static let setupSkip = "Skip"
    static let setupAllow = "Allow"
    static let setupSettings = "Open Settings"
    static let setupReopen = "Reopen Atelier"
    static let done = "Done"
    static let stepGiven = "Allowed", stepInstalled = "Installed", stepNeeded = "Not yet", stepRefused = "Not allowed", stepAsking = "Asking now", stepNext = "Next", stepReopen = "Not seen yet", stepSkipped = "Skipped", stepUnchecked = "Not checked"
    static func stepIs(_ step: String, _ state: String) -> String { "\(step): \(state)" }
    static let diskName = "Full Disk Access"
    static func diskWhy(_ name: String) -> String { "Lets \(agent(name)) read all your folders. Without it, macOS asks folder by folder." }
    static let diskHow = "Switch on Atelier in the list that opened. Not in the list? Add it with +. \(reopenHow)"
    static let accessName = "Accessibility"
    static func accessWhy(_ name: String) -> String { "Lets \(agent(name)) click and type in your other apps." }
    static let screenName: String = { if #available(macOS 15, *) { return "Screen & System Audio Recording" } else { return "Screen Recording" } }()
    static func screenWhy(_ name: String) -> String { "Lets \(agent(name)) see your screen. About once a month macOS asks again. That is Apple's reminder: press Allow and it keeps working." }
    static let automationName = "Automation"
    static func automationWhy(_ name: String) -> String { "Lets \(agent(name)) use your other apps. macOS asks again, once, for each new one (Music, Mail…), on this Mac's screen." }
    static let networkName = "Local Network"
    static func networkWhy(_ name: String) -> String { "For programs \(agent(name)) uses that reach speakers, printers or TVs on your network. Some work without it." }
    static let promptHow = "Answer macOS in its own window. No window? Press Open Settings and switch on Atelier in the list."
    static let reopenHow = "If macOS wants to reopen Atelier, let it. You go on from here."
    static let screenHow = "Press Open Settings and switch on Atelier in the list. \(reopenHow)"
    static let screenReopen = "Allowed it? macOS shows it here once Atelier is reopened. No window? Press Open Settings."
    static let automationWaits = "Answer macOS in its own window."
    static let automationAgain = "macOS has no answer yet. Press Allow and it asks again."
    static let automationAway = "macOS can ask this only while the Finder is running, and it is not. Press Allow to try again, or skip it."
    static let automationOff = "This is switched off. Press Open Settings and switch on Finder under Atelier."
    static let networkHow = "Answer macOS in its own window. No window? Press Open Settings, choose Local Network and switch on Atelier."
    static let networkAgain = "macOS has not said. No window? Press Allow to ask again, or Open Settings and switch on Atelier under Local Network."
    static let networkAway = "macOS can ask this only while this Mac is on a network, and it is not. Press Allow to try again, or skip it."
    static func commandWhy(_ name: String) -> String { "Adds the atelier command to the Terminal, where you can ask \(agent(name)) things and it acts as you on your account. Never use the Terminal? Skip this one." }
    static func commandIsAt(_ file: String) -> String { "It is at \(file). You can remove it in the Atelier window." }
    static let finishConnected = "This Mac is connected to", finishConnecting = "Connecting to", finishStands = "This Mac is", finishPaused = "paused", finishAway = "not connected"
    static func finishBody(_ name: String) -> String { "Ask \(agent(name)) for something on this Mac, and it does it right here." }
    static let finishWaits = "This page changes by itself once it is done."
    static func finishPausedBody(_ name: String) -> String { "\(agent(name, starts: true)) can do nothing here until you press Resume in the Atelier menu." }
    static let finishAwayBody = "Press Connect in the Atelier menu to connect it again."
    static let finishTry = "Try it"
    static func finishTryHow(_ name: String) -> String { "Send one of these to \(agent(name)), in the chat where you talk to it." }
    static let tries = ["What's on my Desktop?", "Find the PDF I downloaded yesterday.", "How much space is left on this Mac?"]
    static let copy = "Copy", copied = "Copied"
    static let finishHome = "Atelier now lives in the menu bar, at the top of your screen. Look for this icon.", finishMenu = "Pause and Disconnect are in its menu."
    static func finishApps(_ name: String) -> String { "The first time \(agent(name)) uses an app, macOS asks you on this screen." }
    static let finishReopen = "\(screenName) shows once Atelier is reopened."
    static func finishLeft(_ left: Int) -> String { "\(left == 1 ? "1 step is" : "\(left) steps are") left. Choose Open Atelier… in that menu to do \(left == 1 ? "it" : "them") any time." }
    static let commandRemove = "Remove"
    static let commandTitle = "Use Atelier from the Terminal"
    static func commandBody(_ name: String) -> String { "This adds the atelier command to the Terminal, where you can ask \(agent(name)) things and it acts as you on your Atelier account, except for money, your saved logins and cards, your approvals and what cannot be undone. Type “atelier ask” to ask a question, or “atelier ssh” to open your own computer there. Other programs on this Mac can use it too.\n\nInstall adds what you see below. It needs no password, and it is updated with this app." }
    static let commandFile = "The file"
    static func commandAddedTo(_ profile: String) -> String { "Added to \(profile)" }
    static func commandLineNote(_ folder: String, else other: String?) -> String {
        "The added line tells the Terminal to look in \(folder) first." + (other.map { " Where it does not help there, Atelier takes it out and puts it in \($0)." } ?? "") + " Nothing else on your Mac changes."
    }
    static let commandNoLine = "Nothing else on your Mac changes."
    static func commandOnPath(_ folder: String) -> String { "The Terminal already looks in \(folder) first. Nothing else on your Mac changes." }
    static func commandRemoves(line: Bool, kept: Bool) -> String {
        "To undo it, choose Open Atelier… in the menu and press \(commandRemove). That removes " + (line ? "the file and the line" : "the file") + (kept ? " and puts the old file back." : ".")
    }
    static func commandOtherVerbs(_ other: String) -> String { "What this app does not know, such as “atelier push”, still goes to \(other)." }
    static let commandNoVerbs = "the app's own program did not say which verbs it knows, so nothing was placed."
    static func commandOther(_ found: String, _ folder: String, first: Bool) -> String {
        "The Terminal has another atelier, at \(found). It stays as it is. " + (first ? "The Terminal finds this app's one first, in \(folder)." : "The added line makes the Terminal find this app's one first, in \(folder).")
    }
    static let commandMove = "First move Atelier into your Applications folder. Then open it from there and do this step again."
    static let commandMoveWhy = "Until you move it, macOS runs Atelier from a temporary place. The Terminal would lose it."
    static func commandTaken(_ file: String) -> String { "There is already a file at \(file). This app did not put it there." }
    static func commandReplaceWhat(_ kept: String) -> String { "Replace it keeps that file as \(kept), and puts this app's in its place." }
    static let commandKeptAs = "Kept as"
    static func commandKeptAt(_ kept: String) -> String { "The old file is kept at \(kept)." }
    static func commandNotMoved(_ file: String) -> String { "\(file) could not be moved aside, so nothing was placed." }
    static func commandNotRestored(_ kept: String, _ file: String) -> String { "the file kept at \(kept) could not be moved back to \(file), and it is still there as it was." }
    static let commandInstall = "Install"
    static let commandReplace = "Replace it"
    static let commandDoneTitle = "Atelier is installed for the Terminal"
    static let commandFinds = "Open a new Terminal window to use it."
    static let commandNoAnswer = "A new Terminal window finds it, but it did not answer: the Atelier app it runs was not found."
    static func commandFindsOther(_ path: String) -> String { "But a new Terminal window finds another atelier first, at \(path)." }
    static let commandFindsNone = "But a new Terminal window does not find it."
    static let commandUnchecked = "Atelier could not check whether a new Terminal window finds it."
    static func commandWhole(_ file: String, other: String?) -> String {
        "To use this app's one, type \(file) in place of atelier." + (other.map { " Or take away \($0), then press \(commandInstall) again." } ?? "")
    }
    static let commandNoHelp = "No line that Atelier may add changes that, so it added none."
    static func commandPrograms(_ file: String) -> String { "Another program on this Mac may need its whole path, \(file)." }
    static func commandShadowed(_ other: String?) -> String {
        (other.map { "Atelier's file is in place, but a new Terminal window finds another one first, at \($0)." } ?? "Atelier's file is in place, but a new Terminal window does not find it.")
            + "\n\nInstall adds the one line below, and takes out any it added before."
    }
    static let commandLineAdded = "Line added to"
    static let commandFailedTitle = "That did not work"
    static let commandLooks = "Checking your Terminal…", commandPlaces = "Installing…"
    static func commandFailed(_ why: String) -> String { "Atelier for the Terminal was not changed: \(why)" }
}

/// The `atelier` command this app places for a terminal: a small script in a folder of her own that runs the app's own
/// node with the app's own program, and, only where a new terminal window or her login shell would not find it first, one
/// marked line that puts that folder first, in the one profile where it does. Every path comes from the `home` it is handed.
enum Command {
    /// Where it is placed under her home; the program looks for it there too (limits.js APP_COMMAND_PLACES).
    static let folder = ".local/bin", name = "atelier"
    /// The script's second line, by which a file is known as this app's.
    static let marker = "# The atelier command of the Atelier app: it runs the app's own node with the app's own program."
    /// The one line it adds to a profile, its comment naming Atelier.
    static let line = "export PATH=\"$HOME/.local/bin:$PATH\" # added by the Atelier app for its atelier command"
    /// The places the script looks for the app, in order, before the one recorded when it was placed.
    static let fixed = ["/Applications/Atelier.app", "$HOME/Applications/Atelier.app"]
    /// Every profile a line may have been added to.
    static let profilesAll = [".zprofile", ".bash_profile", ".bash_login", ".profile", ".zshrc", ".bashrc"]
    /// How long a program of the app's is given to answer, and how long a shell of hers, which first runs all she set up in
    /// it, in seconds.
    static let wait: TimeInterval = 5, shellWait: TimeInterval = 15
    static let begin = "@@atelier-command-begin@@", end = "@@atelier-command-end@@"
    /// The name a file found at the command's place is moved to by Replace, beside it: `-2`, `-3`… after it where it is taken.
    static let keptBase = "atelier.before-atelier-app"
    /// The script's line that names the file kept beside it.
    static let keptLine = "# The file that was here before this one is kept beside it as: "

    /// What a shell found: the folders it looks in, in order, the atelier it runs, and what that said to --version.
    struct Found: Equatable { var path: [String]; var atelier: String?; var version: String? = nil }
    /// What her two shells found: a login shell, as a program on this Mac starts one, and an interactive login shell, as a
    /// new terminal window starts one, nil where that one did not answer.
    struct Seen: Equatable { var login: Found; var window: Found? = nil }

    /// What Install would do: the file, the profiles the line is tried in, in order, until it helps in one (none where it
    /// is not needed), another atelier a terminal finds today, whether a new window finds this app's first with no line,
    /// whether the file there is this app's already, and her shell.
    struct Plan { let file: String; let profiles: [String]; let other: String?; let served: Bool; let taken: Bool; var keptAs: String? = nil; var ours = false; var shell = "/bin/zsh" }

    /// What Install placed: the script and the profile the line came into, each where that changed it, where the file found
    /// at the command's place is kept, and what her shells find now.
    struct Placed: Equatable { var changed: [String]; var kept: String? = nil; var seen: Seen? = nil }

    /// Her home: of her account's record for an app its signature vouches for, as its store and its run have it, else the one `env` names.
    static func home(_ env: [String: String] = ProcessInfo.processInfo.environment) -> String { (Run.vouched ? accountHome() : nil) ?? env["HOME"] ?? NSHomeDirectory() }
    static func shell(_ env: [String: String] = ProcessInfo.processInfo.environment) -> String {
        if let pw = getpwuid(getuid()), let sh = pw.pointee.pw_shell, let s = String(validatingUTF8: sh), !s.isEmpty { return s }
        return env["SHELL"] ?? "/bin/zsh"
    }
    static func bin(_ home: String) -> String { "\(home)/\(folder)" }
    static func file(_ home: String) -> String { "\(bin(home))/\(name)" }
    /// A path as a person reads it: under her home, from `~`.
    static func shown(_ path: String, _ home: String) -> String { path.hasPrefix(home + "/") ? "~" + path.dropFirst(home.count) : path }
    /// A word for sh, whole whatever it holds.
    static func quoted(_ s: String) -> String { "'" + s.replacingOccurrences(of: "'", with: "'\\''") + "'" }

    static func script(recorded: String, fixed: [String] = Command.fixed, kept: String? = nil, verbs: [String] = [], programs: String? = nil, command: String? = nil) -> String {
        script(places: fixed.map { "\"\($0)\"" } + [quoted(recorded)], kept: kept, verbs: verbs, programs: programs, command: command)
    }
    /// The script: a first word that is none of `verbs`, the verbs of the program it runs, or no first word, goes with every
    /// word to the first other atelier on the PATH, one that is not this very file however it is reached; else the first of
    /// `places` (sh words) that holds a node and a cli.js runs that node with every word, its help naming the other one's
    /// after it, and with the program the app picked for its host where `programs` names that host's folder and its pointer
    /// `current` names a version whose program is there (`running`), else with the app's own: the program the app last
    /// chose, run as it is, since the app checks a program's tree at its own start alone (Programs.pick); `command`, the
    /// script's own path, named to the program (APP_COMMAND_VARIABLE). The name of the file kept beside it, where there is
    /// one, on its third line.
    static func script(places: [String], kept: String? = nil, verbs: [String] = [], programs: String? = nil, command: String? = nil) -> String {
        let picked = programs.map { """
                programs=\(quoted($0))
                if [ -f "$programs/\(Programs.currentFile)" ] && read -r at < "$programs/\(Programs.currentFile)"; then
                  case $at in '' | .* | *[!0-9.]*) ;; *) [ -f "$programs/$at/\(Programs.programFolder)/cli.js" ] && program="$programs/$at/\(Programs.programFolder)" ;; esac
                fi

            """ } ?? ""
        let named = command.map { "ATELIER_APP_COMMAND=\(quoted($0)) " } ?? ""
        return """
        #!/bin/sh
        \(marker)\(kept.map { "\n" + keptLine + $0 } ?? "")
        verbs=' \(verbs.joined(separator: " ")) '
        other=
        IFS=:; set -f
        for d in $PATH; do
          [ -n "$d" ] && [ -f "$d/atelier" ] && [ -x "$d/atelier" ] && ! [ "$d/atelier" -ef "$0" ] && { other="$d/atelier"; break; }
        done
        unset IFS; set +f
        case "$verbs--help -h " in *" $1 "*) ;; *) [ -n "$other" ] && exec "$other" "$@" ;; esac
        for app in \(places.joined(separator: " ")); do
          if [ -x "$app/Contents/Resources/node" ] && [ -f "$app/Contents/Resources/program/cli.js" ]; then
            program="$app/Contents/Resources/program"
        \(picked)    case "$1" in help|--help|-h) \(named)"$app/Contents/Resources/node" "$program/cli.js" "$@"; s=$?; [ -n "$other" ] && echo "more verbs: $other help"; exit $s ;; esac
            \(named)exec "$app/Contents/Resources/node" "$program/cli.js" "$@"
          fi
        done
        echo "atelier: the Atelier app was not found: it is expected in /Applications or in ~/Applications." >&2
        exit 127

        """
    }

    /// The profile a login shell of hers reads: zsh's, or the one file of its three bash reads, its first that is there,
    /// `.bash_profile` where none is; none of another shell's.
    static func profile(shell: String, home: String, exists: (String) -> Bool) -> String? {
        switch (shell as NSString).lastPathComponent {
        case "zsh": return "\(home)/.zprofile"
        case "bash":
            let read = [".bash_profile", ".bash_login", ".profile"].map { "\(home)/\($0)" }
            return read.first(where: exists) ?? read[0]
        default: return nil
        }
    }

    /// The file an interactive shell of hers reads last: zsh's `.zshrc`, made where it is not there; bash's `.bashrc`
    /// only where it is there.
    static func interactive(shell: String, home: String, exists: (String) -> Bool) -> String? {
        switch (shell as NSString).lastPathComponent {
        case "zsh": return "\(home)/.zshrc"
        case "bash": return exists("\(home)/.bashrc") ? "\(home)/.bashrc" : nil
        default: return nil
        }
    }

    /// A folder of a PATH as one spelling: `~` as `home`, no trailing slash.
    static func normal(_ path: String, _ home: String) -> String {
        let p = path == "~" ? home : path.hasPrefix("~/") ? home + path.dropFirst(1) : path
        return (p as NSString).standardizingPath
    }

    /// Whether the line is needed: her login shell does not look in the folder, or looks first in the folder of another atelier.
    static func needsLine(_ found: Found, home: String) -> Bool {
        let at = found.path.map { normal($0, home) }, ours = normal(bin(home), home)
        guard let mine = at.firstIndex(of: ours) else { return true }
        guard let other = found.atelier.map({ normal(($0 as NSString).deletingLastPathComponent, home) }), other != ours,
              let theirs = at.firstIndex(of: other) else { return false }
        return theirs < mine
    }

    static func isFirst(_ found: Found, home: String) -> Bool { found.atelier.map { normal($0, home) } == normal(file(home), home) }

    /// Whether a new terminal window would still not find this app's first once the login line is in place: its PATH as
    /// she has it, the folder put before the first folder it shares with the login shell's where the login line is to be
    /// added, then judged as `needsLine` judges.
    static func windowNeedsLine(_ seen: Seen, home: String) -> Bool {
        guard let w = seen.window else { return false }
        let ours = normal(bin(home), home)
        var at = w.path.map { normal($0, home) }
        if needsLine(seen.login, home: home) {
            let login = Set(seen.login.path.map { normal($0, home) })
            if let i = at.firstIndex(where: login.contains) { at.insert(ours, at: i) }
        }
        guard let mine = at.firstIndex(of: ours) else { return true }
        guard let other = w.atelier.map({ normal(($0 as NSString).deletingLastPathComponent, home) }), other != ours,
              let theirs = at.firstIndex(of: other) else { return false }
        return theirs < mine
    }

    /// The profiles the line is worth a try in, the likeliest first. Where a new terminal window needs it: her login shell's,
    /// and before that the interactive file where the login one would lose or that window did not answer. Where only her
    /// login shell does: that one's alone.
    static func tries(_ seen: Seen, home: String, shell: String, exists: (String) -> Bool = FileManager.default.fileExists) -> [String] {
        let login = profile(shell: shell, home: home, exists: exists), late = interactive(shell: shell, home: home, exists: exists)
        guard let window = seen.window else { return [late, login].compactMap { $0 } }
        guard needsLine(window, home: home) else { return needsLine(seen.login, home: home) ? [login].compactMap { $0 } : [] }
        return (windowNeedsLine(seen, home: home) ? [late, login] : [login, late]).compactMap { $0 }
    }

    /// What is at `path`, a link itself and never what it points to: nil where nothing is.
    static func kind(_ path: String) -> FileAttributeType? { (try? FileManager.default.attributesOfItem(atPath: path))?[.type] as? FileAttributeType }
    static func present(_ path: String) -> Bool { kind(path) != nil }

    /// Whether `path` is a script this app placed: a file, never a link, that carries the marker.
    static func isOurs(_ path: String) -> Bool {
        guard kind(path) == .typeRegular, let data = FileManager.default.contents(atPath: path), let text = String(data: data, encoding: .utf8) else { return false }
        return text.components(separatedBy: "\n").contains(marker)
    }

    static func keptName(_ n: Int) -> String { n == 1 ? keptBase : "\(keptBase)-\(n)" }
    /// Whether `name` is one Replace gives: the kept name, or it numbered from 2.
    static func isKeptName(_ name: String) -> Bool {
        guard name.hasPrefix(keptBase) else { return false }
        let rest = name.dropFirst(keptBase.count)
        guard !rest.isEmpty else { return true }
        guard rest.first == "-", let n = Int(rest.dropFirst()), n >= 2 else { return false }
        return rest.dropFirst() == "\(n)"
    }
    /// The first kept name beside the command's place that nothing holds.
    static func freeKept(_ home: String) -> String {
        var n = 1
        while present("\(bin(home))/\(keptName(n))") { n += 1 }
        return "\(bin(home))/\(keptName(n))"
    }
    /// The file this app's script names as kept beside it, where it is still there under a name Replace gives.
    static func recordedKept(_ home: String) -> String? {
        guard isOurs(file(home)), let text = try? String(contentsOfFile: file(home), encoding: .utf8),
              let line = text.components(separatedBy: "\n").first(where: { $0.hasPrefix(keptLine) }) else { return nil }
        let name = String(line.dropFirst(keptLine.count)), path = "\(bin(home))/\(name)"
        return isKeptName(name) && present(path) ? path : nil
    }
    /// `from` renamed to `to` in one step, a link as the link, refused where anything is at `to`: → whether it was.
    static func moveAlone(_ from: String, _ to: String) -> Bool { renamex_np(from, to, UInt32(RENAME_EXCL)) == 0 }
    /// The file at the command's place moved beside it to the first kept name nothing holds: → its path.
    static func keep(_ home: String) throws -> String {
        var n = 1
        while true {
            let to = "\(bin(home))/\(keptName(n))"
            if moveAlone(file(home), to) { return to }
            guard errno == EEXIST else { throw Refused.notMoved(shown(file(home), home)) }
            n += 1
        }
    }

    /// Installed: the file is there, it is this app's script, and a new terminal window finds it first.
    static func installed(_ seen: Seen?, home: String) -> Bool {
        guard let window = seen?.window else { return false }
        return isOurs(file(home)) && isFirst(window, home: home)
    }

    /// Whether anything Install placed is there: the script, or the line in a profile.
    static func placed(home: String) -> Bool {
        isOurs(file(home)) || profilesAll.contains { name in
            FileManager.default.contents(atPath: "\(home)/\(name)").flatMap { String(data: $0, encoding: .utf8) }?.components(separatedBy: "\n").contains(line) == true
        }
    }

    static func plan(_ seen: Seen, home: String, shell: String, exists: (String) -> Bool = FileManager.default.fileExists) -> Plan {
        let target = file(home)
        let other = (seen.window?.atelier ?? seen.login.atelier).flatMap { normal($0, home) == normal(target, home) ? nil : $0 }
        let taken = present(target) && !isOurs(target)
        let served = seen.window.map { !needsLine($0, home: home) } == true
        return Plan(file: target, profiles: tries(seen, home: home, shell: shell, exists: exists), other: other, served: served, taken: taken,
                    keptAs: taken ? freeKept(home) : nil, ours: isOurs(target), shell: shell)
    }

    /// The text without the line, every other line as it was.
    static func without(_ text: String) -> String { text.components(separatedBy: "\n").filter { $0 != line }.joined(separator: "\n") }

    enum Refused: Error, LocalizedError {
        case taken(String), notMoved(String), notRestored(String, String), noVerbs
        var errorDescription: String? {
            switch self {
            case .noVerbs: return Says.commandNoVerbs
            case .taken(let f): return Says.commandTaken(f)
            case .notMoved(let f): return Says.commandNotMoved(f)
            case .notRestored(let k, let f): return Says.commandNotRestored(k, f)
            }
        }
    }

    /// The line taken out of `profile`, a profile left empty by that removed: → whether it was there.
    static func takeOut(_ profile: String) throws -> Bool {
        guard let data = FileManager.default.contents(atPath: profile), let text = String(data: data, encoding: .utf8) else { return false }
        let rest = without(text)
        guard rest != text else { return false }
        if rest.isEmpty { try FileManager.default.removeItem(atPath: profile) } else { try rest.write(toFile: profile, atomically: false, encoding: .utf8) }
        return true
    }
    /// The line written at the end of `profile`, made where it is not there: → what takes it out again, the file then byte
    /// for byte as it was where nothing else wrote to it since; nil for a file that cannot be read or written.
    static func putIn(_ profile: String) -> (() -> Void)? {
        let fm = FileManager.default, at = URL(fileURLWithPath: profile), before = fm.contents(atPath: profile)
        if before == nil && (present(profile) || !fm.createFile(atPath: profile, contents: nil, attributes: [.posixPermissions: 0o644])) { return nil }
        guard let h = try? FileHandle(forWritingTo: at) else { return nil }
        defer { try? h.close() }
        let ended = before.flatMap(\.last).map { $0 == 0x0a } ?? true, added = Data(((ended ? "" : "\n") + line + "\n").utf8), after = (before ?? Data()) + added
        guard (try? h.seekToEnd()) != nil, (try? h.write(contentsOf: added)) != nil else { return nil }
        return {
            guard fm.contents(atPath: profile) == after else { _ = try? takeOut(profile); return }
            if let before { try? before.write(to: at) } else { try? fm.removeItem(atPath: profile) }
        }
    }
    /// The line put into the one profile where it helps, and into none where none does or needs to: every line of the app's
    /// taken out first, her shells asked (`look`), then one profile tried after the other, the line taken out again where
    /// it did not help before the next is tried. It helps where a new terminal window then finds this app's command first,
    /// or, where one does without, where her login shell then does too. Where that window does not answer the line stays in
    /// the likeliest. → that profile, and what her shells find now.
    static func settle(home: String, plan: Plan, look: () -> Seen?) -> (profile: String?, seen: Seen?) {
        for name in profilesAll { _ = try? takeOut("\(home)/\(name)") }
        let bare = look(), served = bare?.window.map { isFirst($0, home: home) } == true
        for profile in bare.map({ tries($0, home: home, shell: plan.shell) }) ?? plan.profiles {
            guard let undo = putIn(profile) else { continue }
            let now = look()
            if let now, let window = now.window {
                if isFirst(window, home: home) && (!served || isFirst(now.login, home: home)) { return (profile, now) }
            } else if !served { return (profile, now) }
            undo()
        }
        return (nil, bare)
    }

    /// Places the script for the app at `app`, running the program `programs`' pointer names (`script`), where it is not
    /// there as it would be written, and the line where it helps (`settle`). A file at its place that is not this app's is refused, or with `replace` first moved beside it to a kept
    /// name the script records, put back where the script cannot be placed; a name already recorded is carried on.
    static func install(app: String, home: String, plan: Plan, replace: Bool = false, fixed: [String] = Command.fixed, programs: String? = nil, look: () -> Seen? = { nil }) throws -> Placed {
        let fm = FileManager.default
        let foreign = present(plan.file) && !isOurs(plan.file)
        if !replace && (plan.taken || foreign) { throw Refused.taken(shown(plan.file, home)) }
        guard let verbs = verbs(app: app, program: running(app: app, programs: programs)) else { throw Refused.noVerbs }
        try fm.createDirectory(atPath: bin(home), withIntermediateDirectories: true)
        let kept = foreign ? try keep(home) : recordedKept(home)
        var changed: [String] = []
        do {
            if try writeScript(app: app, home: home, kept: kept, verbs: verbs, programs: programs, fixed: fixed) { changed.append(plan.file) }
        } catch {
            if foreign, let kept {
                if isOurs(plan.file) { try? fm.removeItem(atPath: plan.file) }
                _ = moveAlone(kept, plan.file)
            }
            throw error
        }
        let was = Dictionary(uniqueKeysWithValues: profilesAll.map { ("\(home)/\($0)", fm.contents(atPath: "\(home)/\($0)")) })
        let settled = settle(home: home, plan: plan, look: look)
        if let profile = settled.profile, fm.contents(atPath: profile) != was[profile] { changed.append(profile) }
        return Placed(changed: changed, kept: kept, seen: settled.seen)
    }

    /// The script for the app at `app` written at `home`'s place where what is there is not this app's as it would be
    /// written: → whether it was.
    static func writeScript(app: String, home: String, kept: String?, verbs: [String], programs: String?, fixed: [String] = Command.fixed) throws -> Bool {
        let target = file(home)
        let text = script(recorded: app, fixed: fixed, kept: kept.map { ($0 as NSString).lastPathComponent }, verbs: verbs, programs: programs, command: target)
        if isOurs(target) && FileManager.default.contents(atPath: target) == Data(text.utf8) { return false }
        try text.write(toFile: target, atomically: true, encoding: .utf8)
        try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: target)
        return true
    }

    /// This app's script, where it is there and the app at `app` carries its node and program from its own place, written
    /// again where it says anything else: the program `programs`' pointer names now, that program's verbs, and the kept
    /// name it records. A script an earlier app placed comes to run the program this app picked; a file that is not this
    /// app's is never written. → whether it was.
    @discardableResult static func refresh(app: String, home: String, programs: String?, fixed: [String] = Command.fixed) -> Bool {
        guard isOurs(file(home)), carried(app), !translocated(app), let verbs = verbs(app: app, program: running(app: app, programs: programs)) else { return false }
        return (try? writeScript(app: app, home: home, kept: recordedKept(home), verbs: verbs, programs: programs, fixed: fixed)) == true
    }

    /// The program's cli.js the script runs for the app at `app`, by its own rule: the one `programs`' pointer names, where
    /// its first line is a version of digits and dots whose program is there, else the app's own.
    static func running(app: String, programs: String?) -> String {
        let own = "\(app)/Contents/Resources/program/cli.js"
        guard let programs, let data = FileManager.default.contents(atPath: "\(programs)/\(Programs.currentFile)"),
              let first = String(data: data, encoding: .utf8)?.components(separatedBy: "\n").dropLast().first?.trimmingCharacters(in: .whitespaces),
              !first.isEmpty, !first.hasPrefix("."), first.allSatisfy({ $0 == "." || ("0"..."9").contains($0) }) else { return own }
        let cli = "\(programs)/\(first)/\(Programs.programFolder)/cli.js"
        var folder: ObjCBool = false
        return FileManager.default.fileExists(atPath: cli, isDirectory: &folder) && !folder.boolValue ? cli : own
    }

    /// The verbs `program`, a cli.js run by the node the app at `app` carries, says it knows, one a line, each a plain word:
    /// nil where it said none or anything else within `wait`.
    static func verbs(app: String, program: String, env: [String: String] = ProcessInfo.processInfo.environment, wait: TimeInterval = Command.wait) -> [String]? {
        guard let said = ran("\(app)/Contents/Resources/node", [program, "--verbs"], env: env, wait: wait), said.status == 0 else { return nil }
        let words = said.out.split(separator: "\n").map(String.init)
        return !words.isEmpty && words.allSatisfy({ $0.range(of: "^-{0,2}[a-z][a-z-]*$", options: .regularExpression) != nil }) ? words : nil
    }

    /// Takes out what Install placed: the script where it is this app's, the file it kept put back in its place, and
    /// the line from each profile; a profile left empty by that removed. → every file changed.
    static func remove(home: String) throws -> [String] {
        let fm = FileManager.default, target = file(home), kept = recordedKept(home)
        var changed: [String] = [], notRestored: Refused? = nil
        if isOurs(target) {
            try fm.removeItem(atPath: target); changed.append(target)
            if let kept, !moveAlone(kept, target) { notRestored = .notRestored(shown(kept, home), shown(target, home)) }
        }
        for name in profilesAll {
            if try takeOut("\(home)/\(name)") { changed.append("\(home)/\(name)") }
        }
        if let notRestored { throw notRestored }
        return changed
    }

    /// What a login shell prints between the two marks: its PATH, then the atelier it finds, then what that says to --version.
    static func probeText(version: Bool) -> String {
        "printf '\\n%s\\n%s\\n' '\(begin)' \"$PATH\"; command -v atelier\(version ? " && atelier --version" : ""); printf '%s\\n' '\(end)'"
    }

    static func parse(_ out: String) -> Found? {
        let lines = out.components(separatedBy: "\n")
        guard let a = lines.firstIndex(of: begin), let b = lines[a...].firstIndex(of: end), b > a + 1 else { return nil }
        let inner = Array(lines[(a + 1)..<b])
        let atelier = inner.count > 1 && !inner[1].isEmpty ? inner[1] : nil
        return Found(path: inner[0].split(separator: ":").map(String.init), atelier: atelier, version: inner.count > 2 && !inner[2].isEmpty ? inner[2] : nil)
    }

    /// Her login shell, or with `interactive` the interactive login shell a terminal window starts, asked with no terminal
    /// and nothing to read what it finds, read between the marks alone: nil where it did not answer within `wait`.
    static func probe(shell: String, env: [String: String], version: Bool, interactive: Bool = false, wait: TimeInterval = Command.shellWait) -> Found? {
        ran(shell, [interactive ? "-ilc" : "-lc", probeText(version: version)], env: env, wait: wait).flatMap { parse($0.out) }
    }

    /// `exe` run with `args`, nothing to read, its errors dropped: → its exit status and its output, nil where it did not
    /// end within `wait`, then ended.
    static func ran(_ exe: String, _ args: [String], env: [String: String], wait: TimeInterval) -> (status: Int32, out: String)? {
        let p = Process(), out = Pipe()
        p.executableURL = URL(fileURLWithPath: exe)
        p.arguments = args
        p.environment = env
        p.standardInput = FileHandle.nullDevice
        p.standardOutput = out
        p.standardError = FileHandle.nullDevice
        let ended = DispatchSemaphore(value: 0), read = DispatchSemaphore(value: 0)
        var data = Data()
        p.terminationHandler = { _ in ended.signal() }
        do { try p.run() } catch { return nil }
        DispatchQueue.global().async { data = out.fileHandleForReading.readDataToEndOfFile(); read.signal() }
        if ended.wait(timeout: .now() + wait) == .timedOut { kill(p.processIdentifier, SIGKILL); return nil }
        guard read.wait(timeout: .now() + 1) == .success else { return nil }
        return (p.terminationStatus, String(decoding: data, as: UTF8.self))
    }

    /// Both her shells asked: nil where her login shell did not answer.
    static func seen(shell: String, env: [String: String], version: Bool, wait: TimeInterval = Command.shellWait) -> Seen? {
        guard let login = probe(shell: shell, env: env, version: version, wait: wait) else { return nil }
        return Seen(login: login, window: probe(shell: shell, env: env, version: version, interactive: true, wait: wait))
    }

    /// Whether macOS runs the app from the temporary place it gives a downloaded app until it is moved.
    static func translocated(_ app: String) -> Bool { app.contains("/AppTranslocation/") }
    /// Whether the app at `app` carries its own node and program, the two the script runs.
    static func carried(_ app: String) -> Bool {
        FileManager.default.isExecutableFile(atPath: "\(app)/Contents/Resources/node") && FileManager.default.fileExists(atPath: "\(app)/Contents/Resources/program/cli.js")
    }
}

/// The run of the connect program this app started, its lines read and its answers written.
final class Run {
    /// The process of node, 0 before it started and once it ended.
    private var pid = pid_t(0)
    private var ending: DispatchSourceProcess?
    /// Whether what it said was read to its end, and how long that is waited for once it ended, in seconds, where another
    /// process still holds its output.
    private var heardAll = false
    private static let lastWords: TimeInterval = 1
    private let input = Pipe(), output = Pipe()
    private var rest = Data()
    /// The store this run's program may ask (Store.swift), nil where there is none for it.
    private var secrets: Secrets?
    private static let stores = DispatchQueue(label: "atelier.store")
    /// What the program is given, in its order and off the main thread: its own files are more than a pipe holds at once.
    private let writes = DispatchQueue(label: "atelier.run.writes")
    var said: (([String: Any]) -> Void)?
    var over: (() -> Void)?

    /// The program, the node that runs it and the host the app connects to: each as the installer set it for this
    /// person (the app's own defaults: `program`, `node`, `host`), else as the app carries it (its Resources and its
    /// Info.plist), a variable of the environment first for a build under trial. An app its signature vouches for
    /// (`vouched`) runs only what it carries or picked, for the host it was built for, whatever her defaults or the environment name.
    static func places(program picked: String? = nil) -> (node: URL, program: URL, host: String)? {
        let env = ProcessInfo.processInfo.environment, res = Bundle.main.resourceURL, set = UserDefaults.standard
        let info = { (key: String) in Bundle.main.object(forInfoDictionaryKey: key) as? String }
        let named = vouched ? nil : env["ATELIER_APP_NODE"] ?? set.string(forKey: "node") ?? info("AtelierNode")
        let node = named.map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("node")
        let program = (picked ?? (vouched ? nil : env["ATELIER_APP_PROGRAM"] ?? set.string(forKey: "program"))).map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("program/cli.js")
        let host = vouched ? info("AtelierHost") : env["ATELIER_APP_HOST"] ?? set.string(forKey: "host") ?? info("AtelierHost")
        guard let n = node, let p = program, let h = host, !h.isEmpty,
              FileManager.default.isExecutableFile(atPath: n.path), FileManager.default.fileExists(atPath: p.path) else { return nil }
        return (n, p, h)
    }

    /// Whether this app was built for a team (mac-app/build.sh), is whole and signed with that team's Developer ID, and
    /// carries its node and its program, as the last start of a run found it (`vouch`).
    private(set) static var vouched = false
    /// Looked at anew; a fault, in the words the app says, for an app built for a team that is no longer as it was signed.
    static func vouch() throws {
        vouched = false
        guard !teamBuiltFor.isEmpty else { return }
        let carried = Command.carried(Bundle.main.bundlePath)
        guard Signature.isOurs(team: teamBuiltFor, node: carried ? Bundle.main.bundlePath + "/Contents/Resources/node" : nil) else { throw Shut(why: Says.changed) }
        vouched = carried
    }
    /// The store of the host the app connects to, for an app its signature vouches for alone: nil for any other app, and a
    /// fault, in the words the app says, where her login keychain cannot be opened.
    struct Shut: Error { let why: String }
    static func store() throws -> Secrets? {
        guard vouched, let host = places()?.host, let folder = Programs.hostFolder(host) else { return nil }
        guard let keychain = Secrets.open(Secrets.loginFile()) else { throw Shut(why: Says.noKeychain) }
        return Secrets(host: folder, keychain: keychain)
    }

    /// The variable that tells the program this app welcomes her before any sign-in (limits.js APP_WELCOME_VARIABLE).
    static let welcomes = "ATELIER_APP_WELCOME"

    /// The switch that keeps node from opening its inspector to whoever signals it.
    static let quiet = "--disable-sigusr1"
    /// Whether `node` knows it: one that does not ends before it runs anything.
    static func isQuiet(_ node: String) -> Bool { Command.ran(node, [quiet, "--version"], env: [:], wait: Command.wait)?.status == 0 }

    /// A placed program picked to start: its cli.js, and the digest its files are held to.
    struct Picked { let cli: String, digest: String }

    /// The files in `folder`, read once and of `digest`; a fault, in the words the app says, `changed`, where they are not.
    static func whole(_ folder: String, digest: String, changed: String) throws -> ProgramFiles {
        guard let files = ProgramFiles(folder), files.digest == digest else { throw Shut(why: changed) }
        return files
    }

    /// The files node runs in place of those at `at`: the placed program's `picked`, else the app's own, whose digest is
    /// built into the app (mac-app/build.sh). nil where the node or the program is one named to the app, which nothing
    /// vouches for: node reads that program from where it lies.
    private static func checked(_ at: (node: URL, program: URL, host: String), _ picked: Picked?) throws -> ProgramFiles? {
        guard let res = Bundle.main.resourceURL, at.node == res.appendingPathComponent("node") else { return nil }
        let folder = at.program.deletingLastPathComponent().path
        if let picked { return try whole(folder, digest: picked.digest, changed: Says.programChanged) }
        return at.program == res.appendingPathComponent("program/cli.js") ? try whole(folder, digest: programBuiltIn, changed: Says.changed) : nil
    }

    /// The version of the app's own program: in the bytes of it that are checked, nil where they are not the ones built in,
    /// else, for a program named to the app, as it lies on the disk.
    static func ownVersion() -> String? {
        guard let at = places() else { return nil }
        do { if let files = try checked(at, nil) { return files.version } } catch { return nil }
        return Programs.versionOf(cli: at.program.path)
    }

    /// Started with the program `picked` in place of the app's own where there is one, the app's version named to it,
    /// `secrets` the store it may ask, given only to a program checked in the very bytes node runs, on the pinned node the
    /// app carries, which knows the switch, `more` words said after its own. Throws what the app says where nothing was started.
    func start(_ picked: Picked? = nil, secrets: Secrets? = nil, more: [String] = []) throws {
        guard let at = Run.places(program: picked?.cli) else { throw Shut(why: Says.noProgram) }
        let files = try Run.checked(at, picked), words = ["connect", "app"] + more + ["--host", at.host]
        guard secrets == nil || files != nil else { throw Shut(why: Says.changed) }
        let given = try files?.start(words) ?? (words: [at.program.path] + words, bytes: Data())
        self.secrets = secrets
        try begin(node: at.node, requirement: secrets == nil ? nil : Signature.node(team: teamBuiltFor), words: (secrets != nil || Run.isQuiet(at.node.path) ? [Run.quiet] : []) + given.words, first: given.bytes,
                  environment: nodeEnvironment(ProcessInfo.processInfo.environment, home: secrets == nil ? nil : accountHome()).merging([Programs.shellVariable: Programs.shellVersion, Run.welcomes: "1"]) { $1 })
    }

    /// `node` started with `words`, `first` what it reads before anything the app says. With a `requirement` it is held
    /// before its first instruction until the code it is to run was found to meet that, and ended where it does not. A
    /// program of hers that lets it go meanwhile is not stopped by that (mac-app/KEYCHAIN.md).
    func begin(node: URL, requirement: String? = nil, words: [String], first: Data, environment: [String: String]) throws {
        let started = try Run.held(node.path, words, environment, input: input.fileHandleForReading.fileDescriptor, output: output.fileHandleForWriting.fileDescriptor)
        try? input.fileHandleForReading.close()
        try? output.fileHandleForWriting.close()
        if let requirement, !Signature.runs(requirement, pid: started) {
            kill(started, SIGKILL)
            waitpid(started, nil, 0)
            throw Shut(why: Says.changed)
        }
        pid = started
        output.fileHandleForReading.readabilityHandler = { [weak self] h in
            let data = h.availableData
            if data.isEmpty { h.readabilityHandler = nil }
            DispatchQueue.main.async { if data.isEmpty { self?.heardAll = true; self?.left() } else { self?.read(data) } }
        }
        ending = DispatchSource.makeProcessSource(identifier: started, eventMask: .exit, queue: .main)
        ending?.setEventHandler { [weak self] in
            waitpid(started, nil, 0)
            self?.pid = 0
            self?.ending = nil
            self?.left()
            DispatchQueue.main.asyncAfter(deadline: .now() + Run.lastWords) { self?.heardAll = true; self?.left() }
        }
        ending?.resume()
        // a program that ended before it read what it was given is a fault of that write, never a signal that ends the app
        _ = fcntl(input.fileHandleForWriting.fileDescriptor, F_SETNOSIGPIPE, 1)
        kill(started, SIGCONT)
        write(first)
    }

    /// `path` started and held before its first instruction, in a process group of its own, with `words`, `environment`, the
    /// two descriptors as its standard input and output, this app's own standard error and nothing else open: → its process.
    private static func held(_ path: String, _ words: [String], _ environment: [String: String], input: Int32, output: Int32) throws -> pid_t {
        var how: posix_spawnattr_t?, files: posix_spawn_file_actions_t?, started = pid_t(0), none = sigset_t(), all = sigset_t()
        posix_spawnattr_init(&how); posix_spawn_file_actions_init(&files)
        defer { posix_spawnattr_destroy(&how); posix_spawn_file_actions_destroy(&files) }
        sigemptyset(&none); sigfillset(&all)
        posix_spawnattr_setsigmask(&how, &none); posix_spawnattr_setsigdefault(&how, &all); posix_spawnattr_setpgroup(&how, 0)
        posix_spawnattr_setflags(&how, Int16(POSIX_SPAWN_START_SUSPENDED | POSIX_SPAWN_CLOEXEC_DEFAULT | POSIX_SPAWN_SETSIGMASK | POSIX_SPAWN_SETSIGDEF | POSIX_SPAWN_SETPGROUP))
        posix_spawn_file_actions_adddup2(&files, input, STDIN_FILENO)
        posix_spawn_file_actions_adddup2(&files, output, STDOUT_FILENO)
        posix_spawn_file_actions_addinherit_np(&files, STDERR_FILENO)
        var argv = ([path] + words).map { strdup($0) } + [nil], env = environment.map { strdup("\($0)=\($1)") } + [nil]
        defer { (argv + env).forEach { free($0) } }
        guard posix_spawn(&started, path, &files, &how, &argv, &env) == 0 else { throw Shut(why: Says.noProgram) }
        return started
    }

    /// Over, said once, when it ended and its last words were heard.
    private func left() {
        guard ending == nil, heardAll, let over else { return }
        self.over = nil
        over()
    }

    private func read(_ data: Data) {
        rest.append(data)
        while let end = rest.firstIndex(of: 0x0a) {
            let line = rest.subdata(in: rest.startIndex..<end)
            rest.removeSubrange(rest.startIndex...end)
            guard let o = try? JSONSerialization.jsonObject(with: line) as? [String: Any] else { continue }
            if o["state"] as? String == "store" { asked(o) } else { said?(o) }
        }
    }

    /// An ask of the store, answered to this run's program alone, in the order asked and off the main thread, since the
    /// system may ask her to unlock the keychain first; nothing of it is handed on.
    private func asked(_ o: [String: Any]) {
        Run.stores.async { [secrets, pid] in
            let answer = secrets == nil || Signature.runs(Signature.node(team: teamBuiltFor), pid: pid) ? Secrets.answer(o, secrets)
                : ["id": o["id"] ?? 0, "why": "the program that asked does not run on Atelier's own node"]
            DispatchQueue.main.async { self.write(["store": answer]) }
        }
    }

    func say(_ word: String, _ value: Bool = true) { write([word: value]) }
    private func write(_ o: [String: Any]) {
        guard let line = try? JSONSerialization.data(withJSONObject: o) else { return }
        write(line + Data([0x0a]))
    }
    private func write(_ bytes: Data) {
        writes.async { [input] in try? input.fileHandleForWriting.write(contentsOf: bytes) }
    }

    func end() {
        say("end")
        writes.async { [input] in try? input.fileHandleForWriting.close() }
    }

    /// Ended now, whatever it is doing: a tried program that did not join in time.
    func stop() { if pid != 0 { kill(pid, SIGTERM) } }
    /// Its process, while it runs.
    var process: pid_t? { pid == 0 ? nil : pid }
}

/// The list of what the agent did, as a table: when, what, and the command or the folder.
final class Lately: NSObject, NSTableViewDataSource, NSTableViewDelegate {
    struct Row: Equatable {
        let at: Date?, when: String, what: String, about: String, off: Bool, said: Bool
        /// What was done in words with no number, and the time alone, for a list of one day.
        let plain: String
        var time: String { at.map { Lately.hour.string(from: $0) } ?? "" }
    }
    private(set) var rows: [Row] = []
    let table = NSTableView()
    /// The most characters of a sentence said of updates or of this Mac's secrets (limits.js SAID_ROW_CHARS), and the most
    /// lines of its row, which show it whole in a window no narrower than it opens.
    static let saidChars = 150, saidLines = 2
    private static let rowHeight: CGFloat = 24
    private static let did: [String: String] = [
        "ran": "Ran", "run-asked": "Asked to run", "run-declined": "You said no", "run-unanswered": "Not answered",
        "run-refused": "Refused", "run-stopped": "Stopped",
        "looked": "Looked into", "copied": "Copied", "allowed": "You gave", "removed": "You took back", "asked": "Asked for",
        "declined": "You said no", "refused": "Refused",
    ]
    /// What this app says of itself, each a sentence.
    private static let told = ["update": Says.update, "program": Says.program, "kept": Says.kept, "login": Says.login]
    private static let off: Set<String> = ["run-refused", "refused", "run-declined", "declined", "run-unanswered", "run-stopped"]
    private static let stamp: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private static let shown: DateFormatter = { let f = DateFormatter(); f.dateFormat = "d MMM  HH:mm"; return f }()
    private static let hour: DateFormatter = { let f = DateFormatter(); f.dateFormat = "HH:mm"; return f }()

    init(_ lines: [[String: Any]]) {
        rows = lines.map { l in
            let word = l["did"] as? String ?? "", exit = l["exit"] as? Int
            let at = (l["at"] as? String).flatMap { Lately.stamp.date(from: $0) }
            let plain = Lately.told[word] ?? Lately.did[word] ?? word.replacingOccurrences(of: "-", with: " ").capitalized
            let failed = word == "ran" ? exit.flatMap { $0 == 0 ? nil : $0 } : nil
            let said = Lately.told[word] != nil
            let command = l["command"] as? String ?? (said ? l["said"] as? String : nil), folder = l["folder"] as? String
            let about = [command, command != nil ? folder.map { "in \($0)" } : folder].compactMap { $0 }.joined(separator: "   ")
            return Row(at: at, when: at.map { Lately.shown.string(from: $0) } ?? "", what: plain + (failed.map { " · exit \($0)" } ?? ""), about: about,
                       off: Lately.off.contains(word) || failed != nil, said: said, plain: failed == nil ? plain : Says.ranOff)
        }
    }
    /// Those of the day `now` is in, in the order they are.
    func today(_ now: Date) -> [Row] { rows.filter { $0.at.map { Calendar.current.isDate($0, inSameDayAs: now) } ?? false } }

    func numberOfRows(in tableView: NSTableView) -> Int { rows.count }

    func tableView(_ tableView: NSTableView, viewFor column: NSTableColumn?, row: Int) -> NSView? {
        let r = rows[row], id = column?.identifier.rawValue ?? ""
        let text = id == "about" && r.said ? Lately.sentence(r.about) : NSTextField(labelWithString: id == "when" ? r.when : id == "what" ? r.what : r.about)
        if !(id == "about" && r.said) {
            text.font = id == "about" ? Look.mono : .systemFont(ofSize: 12, weight: id == "what" ? .medium : .regular)
            text.lineBreakMode = .byTruncatingMiddle
        }
        text.textColor = id == "when" ? .secondaryLabelColor : r.off && id == "what" ? .systemOrange : .labelColor
        text.toolTip = id == "about" ? r.about : nil
        let cell = NSTableCellView()
        text.translatesAutoresizingMaskIntoConstraints = false
        cell.addSubview(text)
        NSLayoutConstraint.activate([text.leadingAnchor.constraint(equalTo: cell.leadingAnchor), text.trailingAnchor.constraint(equalTo: cell.trailingAnchor), text.centerYAnchor.constraint(equalTo: cell.centerYAnchor)])
        return cell
    }

    /// A sentence said, in as many lines as it takes up to saidLines, a longer one cut at the end of the last.
    private static func sentence(_ said: String) -> NSTextField {
        let text = NSTextField(wrappingLabelWithString: said)
        text.font = .systemFont(ofSize: 12)
        text.isSelectable = false
        text.maximumNumberOfLines = saidLines
        text.cell?.truncatesLastVisibleLine = true
        return text
    }

    /// The height a sentence takes in its column, within its saidLines.
    static func height(of said: String, in width: CGFloat) -> CGFloat {
        sentence(said).cell?.cellSize(forBounds: NSRect(x: 0, y: 0, width: width, height: .greatestFiniteMagnitude)).height ?? 0
    }

    func tableView(_ tableView: NSTableView, heightOfRow row: Int) -> CGFloat {
        guard rows[row].said, let about = tableView.tableColumns.last else { return Lately.rowHeight }
        return max(Lately.rowHeight, ceil(Lately.height(of: rows[row].about, in: about.width)) + 10)
    }

    func tableViewColumnDidResize(_ notification: Notification) {
        NSAnimationContext.runAnimationGroup { $0.duration = 0; table.noteHeightOfRows(withIndexesChanged: IndexSet(integersIn: rows.indices)) }
    }

    func view() -> NSView {
        for (id, title, width) in [("when", "When", 110.0), ("what", "What", 150.0), ("about", "Command or folder", 420.0)] {
            let c = NSTableColumn(identifier: .init(id))
            c.title = title; c.width = width
            table.addTableColumn(c)
        }
        table.dataSource = self; table.delegate = self
        table.usesAlternatingRowBackgroundColors = true
        table.rowHeight = Lately.rowHeight
        table.style = .inset
        table.allowsEmptySelection = true
        let scroll = NSScrollView()
        scroll.documentView = table
        scroll.hasVerticalScroller = true
        return scroll
    }
}

/// The pages of this repository's docs the app opens, where they are read (mac-app/build.sh).
enum Docs {
    static let prompts = URL(string: "\(docsBuiltFor)/CLI.md#a-program-on-this-computer-prompts-her-agent-as-her")
}

/// What the app does to this Mac beside drawing its windows and running its program, in one place a check stands in for.
struct Outside {
    var seen: (Step) -> Step.Access = { $0.seen() }
    var ask: (Step) -> Step.Access = { $0.ask() }
    var open: (URL) -> Void = { NSWorkspace.shared.open($0) }
    /// A window brought forward, `hers` where she asked for it: else it comes over the other apps and takes no key from
    /// them, but where VoiceOver, which reads the window in front, would leave her behind.
    var front: (NSWindow?, _ hers: Bool) -> Void = { w, hers in
        if hers || NSWorkspace.shared.isVoiceOverEnabled { NSApp.activate(ignoringOtherApps: true); w?.makeKeyAndOrderFront(nil) }
        w?.orderFrontRegardless()
    }
    var announce: (String) -> Void = {
        NSAccessibility.post(element: NSApp as Any, notification: .announcementRequested, userInfo: [.announcement: $0, .priority: NSAccessibilityPriorityLevel.high.rawValue])
    }
    /// A run started by her press, or as Atelier opens.
    var start: (() -> Void) -> Void = { $0() }
    /// The run asked what her agent did lately.
    var lately: (Run?) -> Void = { $0?.say("lately") }
    /// This Mac signed out by the program the app carries, in a run of its own that holds no line; how long that, and the end
    /// of the run before it, are each waited for, in seconds; and this Mac's sign-in taken out of the store by the app itself
    /// where that said nothing: → whether there was a store.
    var signOut: (Run, Secrets?) throws -> Void = { try $0.start(secrets: $1, more: ["logout"]) }
    var signsOut: TimeInterval = 8
    var forget: (Secrets?) throws -> Bool = { try $0?.forget(Secrets.signin); return $0 != nil }
    /// A question put over a window of the app, which is dimmed and takes nothing until it is answered, and taken away again.
    var cover: (NSWindow, _ over: NSWindow) -> Void = { $1.beginSheet($0) }
    var uncover: (NSWindow) -> Void = { $0.sheetParent?.endSheet($0) }
    /// Atelier ended and opened again, once it and the process it runs, if any, are gone.
    var reopen: (pid_t?) -> Void = { running in
        let p = Process(), own = String(getpid())
        p.executableURL = URL(fileURLWithPath: "/bin/sh")
        p.arguments = ["-c", "n=0; while { kill -0 \"$1\" || kill -0 \"$2\"; } 2>/dev/null && [ $n -lt 100 ]; do /bin/sleep 0.1; n=$((n+1)); done; exec /usr/bin/open \"$3\"",
                       "sh", own, running.map { String($0) } ?? own, Bundle.main.bundlePath]
        if (try? p.run()) != nil { NSApp.terminate(nil) }
    }
    var quit: () -> Void = { NSApp.terminate(nil) }
    /// The run asked whether anything runs on this Mac through it now, and how long its answer is waited for, in seconds.
    var busy: (Run?) -> Void = { $0?.say("busy") }
    var busyWithin: TimeInterval = 2
    /// The run told that this Mac is about to sleep, or that it woke (`AppDelegate.hearsSleep`).
    var sleeps: (Run?, _ word: String) -> Void = { $0?.say($1) }
    /// What quitting waited for is done.
    var left: () -> Void = { NSApp.reply(toApplicationShouldTerminate: true) }
    /// What macOS says of the things it asks about when needed, read off the main thread; and whether the atelier command is there.
    var needed: () -> [Needed: Needed.State] = Needed.all
    /// Her word on programs here asking her agent as her, said to the run.
    var prompts: (Run?, Bool) -> Void = { $0?.say("prompts", $1) }
    var placed: () -> Bool = { Command.placed(home: Command.home()) }
    /// Whether the atelier command is installed for her Terminal, and that said to the run, which then takes it through this Mac's line.
    var terminal: () -> Bool = { Command.isOurs(Command.file(Command.home())) }
    var tellTerminal: (Run?, Bool) -> Void = { $0?.say("verbs", $1) }
    /// This app's version, whether it was built to be given out (mac-app/build.sh), and the address of her atelier.
    var version = Programs.shellVersion, official = !teamBuiltFor.isEmpty
    var host: () -> URL? = { Run.places().flatMap { URL(string: $0.host) } }
    var copy: (String) -> Void = { NSPasteboard.general.clearContents(); NSPasteboard.general.setString($0, forType: .string) }
    /// Atelier opened as she logs in to this Mac; and a line of What your agent did that says it is so, said once.
    var login = LoginItem()
    var noteLogin: (String) -> Void = { said in if let host = Run.places()?.host { Programs.note(home: Command.home(), host: host, said, once: said, did: "login") } }
    /// The app's own defaults.
    var kept: (String) -> Any? = { UserDefaults.standard.object(forKey: $0) }
    var keep: (Any?, String) -> Void = { UserDefaults.standard.set($0, forKey: $1) }
    var now: () -> Date = { Date() }
    /// What macOS knows the app by: what it gave to one signed otherwise is not this one's.
    var signature: () -> String? = { Signature.requirement() }
    /// Whether macOS may have forgotten what she answered about the local network.
    var forgets = LocalNetwork.forgets
    /// How long a step just given says so before the walk goes on, how long macOS is given to say what it gives, and how
    /// long to come back from a question of its own, all in seconds.
    var fresh: TimeInterval = 1.5, reads = Reads.limit, asks: TimeInterval = 180
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuDelegate {
    private let outside: Outside
    init(_ outside: Outside = Outside()) { self.outside = outside }
    private var item: NSStatusItem?
    /// Atelier's own window, while it is open, and what it shows; whether macOS reopened the app while she was in it; and
    /// whether the command's page was opened from there.
    private(set) var homeWindow: HomeWindow?, homeDrawn: Home?
    private var homeAgain = false
    /// What it asks her once more, over it.
    private var asks: Asks?
    /// What became of this Mac's sign-in since she disconnected it, until it is signed out: the run she ended not over yet,
    /// the sign-out asked of the app's own program, the sign-in forgotten with whether her atelier was told, or why it is
    /// still kept.
    private enum SigningOut { case ending, asked, done(told: Bool), kept(String) }
    private var signing: SigningOut?
    /// Whether she pressed Connect while the run that ends was not over yet, and whether quitting waits for the sign-out.
    private var again = false, quits = false
    var commandHome = false
    /// What it shows beside the checklist: macOS's answers, whether they are being read, what her agent did, when that was
    /// last asked for, whether she waits for the whole list, and this Mac's name.
    private var needed: [Needed: Needed.State] = [:], neededReads = false, did: Lately?, didAsked: Date?, latelyWanted = false, mac = ""
    /// Whether programs here may ask her agent as her, as the run said it, nil where it says nothing of it; and why it did
    /// not take her word.
    private var prompts: Bool?, promptsRefused = ""
    /// What the run was last told of the atelier command, nil where it was told nothing.
    private var terminalTold: Bool?
    /// The newer app published for this host, once the run said so.
    private var published: Newer?
    /// How often what her agent did is asked for while that window can be seen, in seconds; as it opens and as Atelier
    /// comes to the front it is asked for at once.
    static let latelyEvery: TimeInterval = 60
    var run: Run?
    /// The store of the run started last, nil where this app keeps none.
    private var store: Secrets?
    private(set) var window: NSWindow?
    private var latelyWindow: NSWindow?
    private var latelyRows: Lately?
    private var state = "none", paused = false, person = "", agent = "", why = ""
    /// Whether her computer joined in this run, and whether the window shows that something is waited for.
    private var joined = false, waiting = false
    /// The checklist's window, which the atelier command's page is shown in too; whether the list is what it shows, and as
    /// it was last drawn.
    private(set) var setupWindow: NSWindow?, setupDrawn: Checklist?
    /// The finish as it was last drawn, where the window shows it; whether the checklist was just done with; and whether it
    /// opened on its own, so that Not now ends with the finish too.
    private(set) var finishDrawn: Finish?
    private var finishDue = false, setupFirst = false
    var setup = Setup()
    /// What macOS had been asked in the walk it reopened the app in, until the line holds and the checklist takes it up.
    private(set) var resuming: Set<Step>?
    /// The steps seen given a moment ago, their rows saying so before the walk goes on.
    private var fresh: Set<Step> = []
    /// Those whose giving was said, so that one macOS was slow to answer for is not said again.
    private var confirmed: Set<Step> = []
    private var setupTimer: Timer?
    private let reads = Reads()
    /// How often macOS is asked again what is given while the checklist is open, in seconds.
    static let setupEvery: TimeInterval = 2
    /// What her login shell found when last asked: nil before it answered, or where it did not.
    private var commandFound: Command.Seen?
    private var commandAsking = false
    /// The version of the program started now; the one on trial, with its bound; a tried one that did not join, refused
    /// only once the one before it joins by `until`; the version the run let the line go for; whether she ended the run
    /// herself; whether her computer told of a program this app is too old for. The current program started, watched
    /// for whether it joins within the same bound: its miss counted once where it does not, the run left as it is, and
    /// the count cleared where it joins later in that run.
    private var programNow: String?, trial: Trial?, trialTimer: Timer?, suspect: (version: String, until: Date)?, swapTo: String?, endedByHer = false, newerShell = false
    private var watch: Trial?, watchTimer: Timer?, watchMissed = false
    /// Whether her press on Restart Atelier to update waits for the run to say what runs here; and what she was told of it, so
    /// that her next press is her word on that.
    private var restartAsked = false, restartHeld = ""
    /// Why macOS did not switch opening at login, and how it stood then: said no longer than it stands so.
    private var loginFailed: (at: LoginItem.Stands, why: String)?
    /// What updates the app itself, nil for one built with no update key (Updater.swift).
    var updater: Updater? {
        didSet {
            updater?.changed = { [weak self] in
                guard let self else { return }
                if !self.restarts { self.restartHeld = "" }
                self.menu(); self.drawAgain()
            }
            updater?.stops = { [weak self] in
                guard let self, !self.endedByHer else { return (true, nil) }
                self.endedByHer = true
                self.run?.stop()
                return (false, self.run?.process)
            }
        }
    }

    func applicationDidFinishLaunching(_ note: Notification) {
        guard updater?.begins(replaces: { [weak self] in self?.replacing() }, then: { [weak self] in self?.launched() }) != true else { return }
        launched()
    }
    /// While another Atelier is put in place before the run, that is all the app shows, and it offers nothing.
    private func replacing() {
        let made = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        let image = Look.ownMark(18, filled: false)
        image.isTemplate = true
        made.button?.image = image
        made.button?.imagePosition = .imageLeading
        made.button?.title = Says.updating
        item = made
    }
    private func launched() {
        item.map(NSStatusBar.system.removeStatusItem)
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        setup.steps = Step.permissions + (Command.carried(Bundle.main.bundlePath) ? [.command] : [])
        setup.skipped = Set((outside.kept(Setup.skippedKey) as? [String] ?? []).compactMap(Step.init))
        takeWalk()
        takeNetwork()
        menu()
        connect()
        updater?.started()
        look()
        askShell()
        homeBack()
        NotificationCenter.default.addObserver(self, selector: #selector(cameBack), name: NSApplication.didBecomeActiveNotification, object: nil)
        hearsSleep()
    }
    /// macOS's word that this Mac is about to sleep, and that it woke, said on to the run.
    func hearsSleep() {
        let macOS = NSWorkspace.shared.notificationCenter
        macOS.addObserver(self, selector: #selector(willSleep), name: NSWorkspace.willSleepNotification, object: nil)
        macOS.addObserver(self, selector: #selector(didWake), name: NSWorkspace.didWakeNotification, object: nil)
    }
    @objc private func willSleep() { outside.sleeps(run, "willSleep") }
    @objc private func didWake() { outside.sleeps(run, "didWake") }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { if updater?.busy != true { openHome() }; return false }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        quits = signing != nil
        return quits ? .terminateLater : .terminateNow
    }
    func applicationWillTerminate(_ note: Notification) { endedByHer = true; run?.end(); updater?.ends() }

    // MARK: the run

    /// Connect pressed, or Atelier opened. A run that was ended and is not over yet is waited for first (`over`).
    @objc func connect() {
        guard run != nil else { outside.start { self.start() }; return }
        again = true
        state = "connecting"; person = ""
        menu()
        drawAgain()
    }
    /// Whether pressing Connect is what connects this Mac.
    private var connects: Bool { run == nil || ["leaving", "ended"].contains(state) }

    /// The run started with the program Programs.pick picks, `skip` never tried; a version the run let the line go for
    /// that is not then tried is refused, so the two never disagree in a loop.
    private func start(skip: String? = nil, swapped: String? = nil) {
        guard run == nil, updater?.busy != true else { return }
        let r = Run()
        r.said = { [weak self] o in self?.heard(o) }
        r.over = { [weak self] in self?.over() }
        do { try Run.vouch(); store = try Run.store() } catch { state = "ended"; why = (error as? Run.Shut)?.why ?? Says.noKeychain; show(); menu(); return }
        let picked = pickProgram(skip: skip)
        if let v = swapped, picked.trial?.version != v, let at = programPlace() { Programs.refuse(home: at.home, host: at.host, version: v) }
        refreshCommand()
        do { try r.start(picked.program, secrets: store) } catch { state = "ended"; why = (error as? Run.Shut)?.why ?? Says.noProgram; show(); menu(); return }
        run = r
        terminalTold = nil
        sayTerminal()
        programNow = picked.version
        trial = picked.trial
        watch = picked.watch
        watchMissed = false
        endedByHer = false
        if trial != nil { armTrial() }
        if watch != nil { armWatch() }
        updater?.runs(programOnTrial: trial != nil)
        state = "connecting"
        joined = false
        menu()
        drawAgain()
    }

    func over() {
        run = nil
        if case .ending = signing { disarmTrial(); disarmWatch(); if signOut() { return } }
        let next = again && !quits
        again = false
        if let signed = signing { signedOut(signed) }
        if quits { quits = false; outside.left() }
        forgetPrompts()
        disarmTrial()
        if let w = watch, !endedByHer, w.ended() == .back { missed(w) }
        watch = nil; disarmWatch(); watchMissed = false
        let tried = trial, swapped = swapTo
        trial = nil; swapTo = nil; suspect = nil
        latelyWanted = false
        if let t = tried, !endedByHer, t.ended() == .back {
            suspect = (t.version, Date().addingTimeInterval(Programs.trialSeconds()))
            start(skip: t.version)
            return
        }
        if let v = swapped, !endedByHer { start(swapped: v); return }
        if next, state != "ended" { forgetWalk(); connect(); return }
        if state != "ended" || why.isEmpty { window?.close(); window = nil }
        if state != "ended" { state = "none" }
        waiting = false
        forgetWalk()
        menu()
        drawAgain()
    }

    func heard(_ o: [String: Any]) {
        guard let s = o["state"] as? String else { return }
        if s == "signedOut", signing != nil { signing = (o["why"] as? String).map(SigningOut.kept) ?? .done(told: o["told"] as? Bool == true) }
        if signing != nil, ["holds", "ended"].contains(s) { return }
        heardOnTrial(s, agent: o["agent"] as? String)
        updater?.heard(s, agent: o["agent"] as? String, by: programNow)
        switch s {
        case "welcome": state = s; page(AppDelegate.welcomePage())
        case "signin": state = s; show(signin: o)
        case "approved":
            let by = o["person"] as? String ?? ""
            if by != person { agent = ""; did = nil }
            person = by
        case "asks":
            state = s
            mac = o["name"] as? String ?? mac
            show(asks: o["name"] as? String ?? Host.current().localizedName ?? "this Mac", files: o["files"] as? Bool == true)
        case "held": state = s; show()
        case "holds":
            let still = paused
            state = "holds"; paused = o["paused"] as? Bool ?? false
            sayTerminal()
            prompts = o["prompts"] as? Bool
            if prompts == true || still != paused { promptsRefused = "" }
            mac = o["name"] as? String ?? mac
            askLately()
            let named = o["agent"] as? String ?? ""
            if !named.isEmpty { agent = named == Says.unnamed ? "" : named }
            // a program older than the word says no more than the name it once joined by
            joined = o["joined"] as? Bool ?? !named.isEmpty
            if paused { forgetWalk() }
            opensAtLogin()
            let opened = window
            window = nil
            waiting = false
            if opened != nil || !setupEnded || resuming != nil { look { [weak self] in self?.setupOnce(in: opened) } }
        case "line": if waiting, window != nil, let said = o["text"] as? String { put(AppDelegate.waitPage(said), in: &window) }
        case "did":
            did = rows(o["lines"] as? [[String: Any]] ?? [])
            if latelyWanted { latelyWanted = false; did.map(show(lately:)) }
        case "prompts":
            promptsRefused = o["refused"] as? String ?? ""
            if asks == .prompts { asks = nil }
            if homeWindow != nil, !promptsRefused.isEmpty { outside.announce(promptsRefused) }
        case "ended": state = s; forgetPrompts(); why = o["why"] as? String ?? ""; if !why.isEmpty { show() }
        case "app": published = Newer.told(o, shell: outside.version)
        case "update": heardUpdate(o)
        case "kept": if let at = programPlace(), let said = o["said"] as? String { Programs.note(home: at.home, host: at.host, said, once: said, did: s) }
        case "swap": swapTo = o["version"] as? String
        case "busy": heardBusy(o["now"] as? Bool)
        default: break
        }
        menu()
        drawAgain()
    }

    // MARK: the menu

    /// How the connection stands, the one fact the menu and the finish both tell.
    private var standing: Finish.Line { Finish.line(state: state, joined: joined, paused: paused) }
    var head: String { Home.head(standing, agent: agent) }

    private var sign: (under: String, mark: String) {
        switch standing {
        case .paused: return (Says.pausedUnder(agent), Look.paused)
        case .connected: return (person, Look.connected)
        case .away: return ("", Look.away)
        case .connecting: return ("", Look.working)
        }
    }
    func items() -> NSMenu {
        let m = NSMenu(), (under, mark) = sign
        m.delegate = self
        add(m, Says.open, #selector(openHome), "macwindow")
        if newer != nil { add(m, Says.newer, #selector(openHome), "arrow.down.circle") }
        if let line = updater?.line { add(m, line, #selector(openHome), "arrow.down.circle") }
        if restarts { add(m, Says.restartToUpdate, #selector(restartToUpdate), "arrow.clockwise.circle") }
        m.addItem(.separator())
        let top = m.addItem(withTitle: head, action: nil, keyEquivalent: "")
        top.image = Look.mark(mark, 15)
        say(under, below: top)
        m.addItem(.separator())
        if state == "holds" {
            add(m, Says.lately(agent), #selector(lately), "list.bullet")
            add(m, paused ? Says.resume : Says.pause, #selector(pauseOrResume), paused ? "play" : "pause")
            add(m, Says.disconnect, #selector(askDisconnect), "xmark.circle")
        } else if connects {
            add(m, Says.connectAgain, #selector(connect), "link")
        }
        m.addItem(.separator())
        add(m, Says.login, #selector(pressLogin), "power").tag = AppDelegate.loginTag
        m.addItem(withTitle: Says.versions(Programs.shellVersion, programNow), action: nil, keyEquivalent: "")
        m.addItem(withTitle: Says.quit, action: #selector(quit), keyEquivalent: "q").target = self
        return m
    }

    private static let loginTag = 1
    /// The menu opens: whether Atelier opens at login is asked of macOS then.
    func menuNeedsUpdate(_ m: NSMenu) {
        guard let i = m.item(withTag: AppDelegate.loginTag) else { return }
        let stands = outside.login.stands()
        i.state = stands == .on ? .on : .off
        i.action = stands == .elsewhere ? nil : #selector(pressLogin)
        switch stands {
        case .elsewhere: say(Says.loginElsewhere, below: i)
        case .refused: say(Says.loginSettings, below: i)
        case .on, .off: say(loginFailed.map { $0.at == stands ? Says.loginFailed($0.why) : "" } ?? "", below: i)
        }
    }
    private func say(_ under: String, below i: NSMenuItem) {
        if #available(macOS 14.4, *) { i.subtitle = under.isEmpty ? nil : under } else { i.attributedTitle = under.isEmpty ? nil : Look.twoLines(i.title, under) }
    }

    private func menu() {
        guard let item else { return }
        item.menu = items()
        let (under, mark) = sign
        let image = mark == Look.paused ? Look.mark(mark, 16, .medium) : Look.ownMark(18, filled: mark == Look.connected)
        image?.isTemplate = true
        item.button?.image = image
        item.button?.toolTip = under.isEmpty ? head : "\(head)\n\(under)"
    }

    @discardableResult private func add(_ m: NSMenu, _ title: String, _ action: Selector, _ mark: String) -> NSMenuItem {
        let i = m.addItem(withTitle: title, action: action, keyEquivalent: "")
        i.target = self
        i.image = Look.mark(mark, 13)
        return i
    }

    /// Opening at login switched on by the app itself, once ever, as this Mac is connected; never where she chose already.
    private func opensAtLogin() {
        guard standing == .connected, loginFailed == nil, outside.kept(LoginItem.onceKey) == nil else { return }
        let stood = outside.login.stands()
        guard stood != .elsewhere else { return }
        if stood == .off { setLogin(true) }
        guard loginFailed == nil else { return }
        outside.keep(true, LoginItem.onceKey)
        if stood == .off, outside.login.stands() == .on { outside.noteLogin(Says.loginNow) }
    }
    private func setLogin(_ on: Bool) {
        loginFailed = nil
        do { try outside.login.set(on) } catch { loginFailed = (outside.login.stands(), error.localizedDescription) }
    }
    /// Her press on Open at Login: switched, or System Settings opened where only she can change it there.
    @objc func pressLogin() {
        outside.keep(true, LoginItem.onceKey)
        let stands = outside.login.stands()
        if stands == .refused || loginFailed?.at == stands {
            loginFailed = nil
            LoginItem.settings.map(outside.open)
            return
        }
        setLogin(stands != .on)
        if let failed = loginFailed { outside.announce(Says.loginFailed(failed.why)) }
    }

    @objc func lately() { latelyWanted = true; outside.lately(run) }
    @objc func pauseOrResume() {
        if !paused { forgetWalk(); drawAgain() }
        run?.say(paused ? "resume" : "pause")
    }
    /// Her word on Disconnect: the run is ended, and once it is over this Mac is signed out (`signOut`).
    @objc func disconnect() {
        guard signing == nil else { return }
        endedByHer = true; asks = nil; signing = .ending
        state = "leaving"
        forgetWalk()
        forgetPrompts()
        menu()
        drawAgain()
        if let run { run.end(); bound(run) } else { over() }
    }
    /// `r`, asked to end or to sign this Mac out, waited for no longer than `signsOut`: past it the app goes on without it.
    private func bound(_ r: Run) {
        DispatchQueue.main.asyncAfter(deadline: .now() + outside.signsOut) { [weak self] in
            guard let self, self.signing != nil, self.run === r else { return }
            r.said = nil; r.over = nil
            r.stop()
            self.over()
        }
    }
    /// This Mac signed out as `atelier connect logout` does, always by the program the app carries, since the one that held the
    /// line may know no word for it. Where that run says nothing in time the app forgets the sign-in itself
    /// (`signedOut`), as where the app is being replaced and no run may start. → whether it started.
    private func signOut() -> Bool {
        signing = .asked
        guard updater?.busy != true else { return false }
        let r = Run()
        r.said = { [weak self] o in self?.heard(o) }
        r.over = { [weak self] in self?.over() }
        do { try outside.signOut(r, store) } catch { return false }
        run = r
        bound(r)
        return true
    }
    /// What she is told once the run she signed out is over: nothing but that it is not connected where her atelier was told.
    private func signedOut(_ signed: SigningOut) {
        signing = nil
        person = ""; agent = ""; did = nil
        var told = "", left = signed
        if case .asked = signed { do { left = try outside.forget(store) ? .done(told: false) : .kept("") } catch { left = .kept(error.localizedDescription) } }
        switch left {
        case .done(true): break
        case .done, .ending, .asked: told = Says.signedOutUntold
        case .kept(let why): told = Says.notSignedOut(why)
        }
        why = told
        state = told.isEmpty ? "none" : "ended"
        if !told.isEmpty { outside.announce(told) }
    }
    /// Quit by her: the walk ends with it. macOS ends the app by a way of its own as it reopens it. While this Mac is being
    /// signed out that is waited for, and a newer app that waits takes this one's place at the next start.
    @objc func quit() {
        forgetWalk()
        guard restarts else { return outside.quit() }
        updater?.quits(endedRun(), then: outside.quit)
    }
    /// The run told to end by her: → its process, if any.
    private func endedRun() -> pid_t? {
        let running = run?.process
        endedByHer = true
        run?.end()
        return running
    }
    /// Whether a newer app waits that her Quit, or her press on Restart Atelier to update, puts in place.
    private var restarts: Bool { signing == nil && updater?.installsAtQuit == true }
    /// Her press on Restart Atelier to update: what Quit does, and the app opened again. Where something runs here she is told
    /// that first, and nothing is ended before she presses again.
    @objc func restartToUpdate() {
        guard restarts, !restartAsked else { return }
        guard run != nil, restartHeld.isEmpty else { return restartNow() }
        restartAsked = true
        outside.busy(run)
        DispatchQueue.main.asyncAfter(deadline: .now() + outside.busyWithin) { [weak self] in self?.heardBusy(nil) }
    }
    /// What the run said of it, nil where it said nothing in time, as a program from before the word does.
    private func heardBusy(_ now: Bool?) {
        guard restartAsked else { return }
        restartAsked = false
        guard restarts else { return }
        guard now != false else { return restartNow() }
        restartHeld = now == true ? Says.restartBusy(agent) : Says.restartUnsure(agent)
        outside.announce(restartHeld)
        openHome()
        drawAgain()
    }
    private func restartNow() {
        restartHeld = ""
        forgetWalk()
        updater?.restarts(endedRun())
    }
    /// A window that comes by itself: no Return decides anything in it until she clicked there.
    private func comes(_ w: NSWindow?) {
        (w as? PageWindow)?.takesReturn = false
        outside.front(w, false)
    }

    // MARK: the program

    /// Her home and the host the app connects to, the two its programs' folder is made from.
    private func programPlace() -> (home: String, host: String)? { Run.places().map { (Command.home(), $0.host) } }

    /// The program to start, as Programs.pick picks it beside the app's own: a placed one, held to the digest the store
    /// keeps, or with no store to its record's, its version, its trial where it is tried, its watch where it is the current
    /// one. A current one left for not joining is said in What your agent did. Where the store does not give the digests of
    /// the programs placed, none of them is started and nothing of them is changed.
    private func pickProgram(skip: String? = nil) -> (program: Run.Picked?, version: String?, trial: Trial?, watch: Trial?) {
        guard let at = programPlace() else { return (nil, nil, nil, nil) }
        let own = Run.ownVersion()
        var kept: [String: String]? = nil
        if let store { do { kept = try store.digests() } catch { return (nil, own, nil, nil) } }
        let picked = { (v: String) in
            Programs.cli(home: at.home, host: at.host, version: v).map { Run.Picked(cli: $0, digest: (kept.map { $0[v] } ?? Programs.placed(home: at.home, host: at.host, version: v)?.tree) ?? "") }
        }
        switch Programs.pick(home: at.home, host: at.host, shell: Programs.shellVersion, own: own, skip: skip, kept: kept) {
        case .trial(let v): return (picked(v), v, Trial(version: v, before: Programs.current(home: at.home, host: at.host)), nil)
        case .current(let v): return (picked(v), v, nil, Trial(version: v, before: nil))
        case .leftBehind(let v):
            Programs.note(home: at.home, host: at.host, Says.updateLeft(v, own ?? Says.ownProgram))
            return (nil, own, nil, nil)
        case .floor: return (nil, own, nil, nil)
        }
    }

    private func armWatch() {
        watchTimer?.invalidate()
        watchTimer = Timer.scheduledTimer(withTimeInterval: Programs.trialSeconds(), repeats: false) { [weak self] _ in
            guard let self, let w = self.watch else { return }
            self.missed(w)
        }
    }
    private func disarmWatch() { watchTimer?.invalidate(); watchTimer = nil }
    /// The current program `w` did not join within its bound on this start: counted once a start, and still watched, so
    /// a join later in this run clears the count.
    private func missed(_ w: Trial) {
        disarmWatch()
        guard !watchMissed else { return }
        watchMissed = true
        if let at = programPlace() { Programs.missed(home: at.home, host: at.host, version: w.version) }
    }

    private func armTrial() {
        trialTimer?.invalidate()
        trialTimer = Timer.scheduledTimer(withTimeInterval: Programs.trialSeconds(), repeats: false) { [weak self] _ in self?.run?.stop() }
    }
    private func disarmTrial() { trialTimer?.invalidate(); trialTimer = nil }

    private func heardOnTrial(_ s: String, agent: String?) {
        if let sus = suspect, joinedIn(s, agent: agent, by: programNow) {
            suspect = nil
            if Date() <= sus.until, let at = programPlace() {
                Programs.refuse(home: at.home, host: at.host, version: sus.version)
                Programs.note(home: at.home, host: at.host, Says.updateBack(programNow ?? Says.ownProgram))
            }
        }
        if var w = watch {
            let outcome = w.heard(s, agent: agent)
            watch = w
            switch outcome {
            case .kept:
                watch = nil; disarmWatch()
                if let at = programPlace() { Programs.reached(home: at.home, host: at.host, version: w.version) }
            case .arm: if !watchMissed { armWatch() }
            case .disarm: disarmWatch()
            default: break
            }
        }
        guard var t = trial else { return }
        let outcome = t.heard(s, agent: agent)
        trial = t
        switch outcome {
        case .kept:
            disarmTrial()
            trial = nil
            if let at = programPlace() {
                let own = Run.ownVersion(), took = Says.took(t.version, after: t.before ?? own)
                Programs.joined(home: at.home, host: at.host, version: t.version, before: t.before, own: own)
                Programs.note(home: at.home, host: at.host, took.said, did: took.did)
            }
            refreshCommand()
        case .arm: armTrial()
        case .disarm: disarmTrial()
        default: break
        }
    }

    private func heardUpdate(_ o: [String: Any]) {
        if o["newerShell"] as? Bool == true { newerShell = true; return }
        guard let at = programPlace() else { return }
        if o["placed"] as? Bool == true, let v = o["version"] as? String {
            do {
                try store?.keep(version: v, tree: o["tree"] as? String ?? "", there: Programs.versions(home: at.home, host: at.host))
                Programs.want(home: at.home, host: at.host, version: v)
            } catch { Programs.note(home: at.home, host: at.host, Says.updateRefused(Says.updateNotKept), once: "keep \(v)") }
        }
        if let why = o["refused"] as? String { Programs.note(home: at.home, host: at.host, Says.updateRefused(why)) }
        if let why = o["failed"] as? String, let v = o["version"] as? String { Programs.note(home: at.home, host: at.host, Says.updateNotFetched(v, why), once: "fetch \(v)") }
    }

    /// The folder of the programs this app picks among for its host, whose pointer the atelier command reads.
    private func programsFolder() -> String? { programPlace().flatMap { Programs.dir(home: $0.home, host: $0.host) } }

    // MARK: the window

    private var signinLink: URL?

    static func welcomePage() -> Page {
        Page(mark: "", own: true, title: Says.welcomeTitle, accent: Says.welcomeAccent, body: Says.welcomeBody, next: Says.welcomeSteps, markSize: Look.welcomeMark, buttons: [(Says.welcomeGo, #selector(welcomed))])
    }
    /// The page between her press and what the run says next.
    static func waitPage(_ next: String) -> Page { Page(mark: "", own: true, title: Says.connecting, body: next, busy: true, buttons: []) }
    static func signinPage(_ o: [String: Any]) -> Page {
        Page(mark: "person.badge.key", own: true, title: Says.signinTitle, body: Says.signinBody,
             facts: [(Says.code, o["code"] as? String ?? ""), (Says.thisKey, o["thisKey"] as? String ?? ""), (Says.systemKey, o["systemKey"] as? String ?? "")],
             aside: Says.signinWaits, buttons: [(Says.signinOpen, #selector(openSignin))])
    }
    /// `files`: her press also moves the files of a run before into the Keychain, which the page then says first.
    static func asksPage(_ mac: String, agent: String = "", files: Bool = false) -> Page {
        Page(mark: "laptopcomputer.and.arrow.down", own: true, title: Says.asksTitle(mac, agent), body: (files ? "\(Says.asksFiles)\n\n" : "") + Says.asksBody(agent), note: Says.asksNote(agent), decides: true,
             buttons: [(Says.notNow, #selector(declined)), (Says.connect, #selector(agreed))])
    }
    static func heldPage() -> Page {
        Page(mark: "arrow.triangle.2.circlepath", title: Says.heldTitle, body: Says.heldBody, decides: true, buttons: [(Says.leave, #selector(left)), (Says.takeOver, #selector(taken))])
    }
    static func endedPage(_ why: String) -> Page {
        Page(mark: "exclamationmark.circle", tint: .systemOrange, title: Says.endedTitle, body: why, buttons: [(Says.connectAgain, #selector(connectFromWindow))])
    }
    /// The checklist as it is drawn: how `setup` stands, her agent's name, and the steps given a moment ago.
    struct Checklist: Equatable { var setup: Setup, agent = "", fresh: Set<Step> = [] }
    private static func title(_ action: Setup.Action) -> String {
        switch action {
        case .ask: return Says.setupAllow
        case .settings: return Says.setupSettings
        case .install: return Says.commandInstall
        case .reopen: return Says.setupReopen
        }
    }

    static func row(_ step: Step, of list: Checklist) -> StepRow {
        let setup = list.setup, state = setup.state(step), last = setup.remembers(step)
        return StepRow(step: step, state: state, why: step.why(list.agent) + (last ? " \(Says.networkLast)" : ""), how: setup.help(step), list: state == .reopen || setup.help(step) == Says.networkAgain, now: setup.marked == step ? setup.word(step) : nil, fresh: list.fresh.contains(step),
                       refused: setup.refused(step), press: last ? Says.networkCheck : setup.action(step).map(title), skip: state != .given && state != .skipped)
    }

    /// `home`: the one the command's file is named under.
    static func setupPage(_ list: Checklist, home: String) -> Page {
        let setup = list.setup
        let rows = setup.steps.map { step -> StepRow in
            var row = AppDelegate.row(step, of: list)
            if step == .command, row.state == .given { row.why = Says.commandIsAt(Command.shown(Command.file(home), home)) }
            return row
        }
        let left = setup.next != nil
        let body = setup.at != nil ? Says.setupWalks : left ? Says.setupBody : !setup.complete ? Says.finishReopen : setup.missing ? Says.setupLeft : Says.setupWhole
        return Page(mark: "", own: true, title: Says.setupTitle, accent: Says.setupAccent, body: body,
                    rows: rows, done: setup.given, width: Look.setupWidth, waits: setup.at != nil,
                    buttons: setup.at == nil && left ? [(Says.notNow, #selector(leaveSetup)), (Says.setupStart, #selector(beginSetup))] : [left ? (Says.notNow, #selector(leaveSetup)) : (Says.done, setup.complete ? #selector(endSetup) : #selector(leaveSetup))])
    }

    private func show(signin o: [String: Any]) {
        signinLink = (o["link"] as? String).flatMap(URL.init(string:))
        page(AppDelegate.signinPage(o))
    }
    private func show(asks mac: String, files: Bool) { page(AppDelegate.asksPage(mac, agent: agent, files: files)) }
    private func show() {
        if homeWindow != nil, state == "ended" { drawAgain(); return }
        page(state == "held" ? AppDelegate.heldPage() : AppDelegate.endedPage(why))
    }

    @objc func openSignin() { if let l = signinLink { NSWorkspace.shared.open(l) } }
    /// The one press that opens the browser: the run asks for the sign-in only once it is told.
    @objc func welcomed() { run?.say("signin"); wait(Says.signinNext) }
    @objc func agreed() { run?.say("connect", true); wait(Says.connectNext) }
    @objc func declined() { run?.say("connect", false); window?.close(); window = nil }
    @objc func taken() { run?.say("takeOver", true); wait(Says.connectNext) }
    @objc func left() { run?.say("takeOver", false); window?.close(); window = nil }
    @objc func connectFromWindow() { wait(Says.connectNext); connect() }

    private func wait(_ next: String) { state = "connecting"; page(AppDelegate.waitPage(next)); waiting = true; menu() }

    // MARK: the checklist

    /// macOS asked again what is given, and `then` run once the checklist holds what it said.
    func look(then: (() -> Void)? = nil) {
        reads.all(setup.steps.filter(setup.reads), within: outside.reads, seen: outside.seen) { [weak self] seen in
            guard let self else { return }
            seen.forEach { self.setup.saw($0, $1) }
            self.setupChanged()
            then?()
        }
    }

    /// The walk kept as macOS ended the app, taken once: it goes on only where the line holds in this run.
    func takeWalk() {
        let kept = outside.kept(Walk.key), asked = Walk.asked(kept, now: outside.now())
        homeAgain = asked != nil && Walk.home(kept)
        if homeAgain { asked.map { setup.recall(asked: $0) } } else { resuming = asked }
        outside.keep(nil, Walk.key)
    }
    /// Whether macOS let this very app reach the local network when it was last asked, which is all there is to know
    /// before her press; kept as macOS says it, and gone once it says otherwise.
    func takeNetwork() {
        let kept = outside.kept(Setup.networkKey) as? String, same = kept != nil && kept == outside.signature()
        setup.seen[.network] = same ? .given : .undetermined
        if !same { outside.keep(nil, Setup.networkKey) }
    }
    private func keepNetwork() {
        if setup.seen[.network] == .given, outside.kept(Setup.networkKey) == nil { outside.keep(outside.signature(), Setup.networkKey) }
        if setup.seen[.network] == .missing { outside.keep(nil, Setup.networkKey) }
    }
    private func keepWalk() {
        if setup.at != nil { outside.keep(Walk.kept(setup.asked, at: outside.now()), Walk.key) }
        else if homeWindow != nil { outside.keep(setup.waits ? Walk.kept(setup.asked, at: outside.now(), home: true) : nil, Walk.key) }
    }
    private func forgetWalk() {
        resuming = nil
        setup.stop()
        outside.keep(nil, Walk.key)
    }

    /// What the checklist holds changed: a step newly given, not one Atelier's own window opened too early to know of, is confirmed first, then the walk goes on where the step it
    /// waited at is given or skipped, and the finish follows the last one.
    private func setupChanged() {
        setup.seen[.command] = commandAsking && commandFound == nil ? .unknown : Command.installed(commandFound, home: Command.home()) ? .given : .missing
        let nowGiven = setup.steps.filter { setup.state($0) == .given }
        for step in setup.steps where setup.state(step) == .needed { confirmed.remove(step) }
        if let drawn = setupDrawn?.setup ?? homeDrawn?.list.setup {
            let given = nowGiven.filter { drawn.state($0) != .given && !confirmed.contains($0) && (setupDrawn != nil || drawn.state($0) != .unchecked) }
            if !given.isEmpty { confirm(given) }
        }
        if let drawn = setupDrawn?.setup {
            finishDue = setup.complete && (finishDue || !drawn.complete)
            if fresh.isEmpty, finishDue { drawFinish() }
            else if fresh.isEmpty, !commandUnsure, let next = setup.moved() { askStep(next) }
        }
        confirmed.formUnion(nowGiven)
        outside.keep(setup.skipped.map(\.rawValue).sorted(), Setup.skippedKey)
        keepWalk()
        keepNetwork()
        drawAgain()
    }
    /// Whether the command is what comes next while her login shell has not said yet if she has it.
    private var commandUnsure: Bool { commandAsking && setup.next == .command }

    /// Steps newly given: their rows say so for a moment and aloud, the walk's window brought in front of System Settings.
    private func confirm(_ given: [Step]) {
        fresh.formUnion(given)
        if setupDrawn != nil { comes(setupWindow) }
        for step in given { outside.announce(Says.stepIs(step.name, step.givenWord)) }
        DispatchQueue.main.asyncAfter(deadline: .now() + outside.fresh) { [weak self] in
            guard let self else { return }
            self.fresh.subtract(given)
            self.setupChanged()
        }
    }

    /// Each window drawn again where it would say anything else than it shows.
    private func drawAgain() {
        if homeDrawn != nil, home != homeDrawn { drawHome() }
        askHome()
        if setupDrawn != nil, checklist != setupDrawn { drawSetup() }
        if finishDrawn != nil, finish != finishDrawn { drawFinish() }
    }

    /// The checklist in `opened`, the window her press on Connect left open, or in one of its own: on its own until she
    /// closed it once, where something but the local network alone is needed, or where macOS reopened the app during the walk, which then stands at
    /// its next step and waits for her press. Where nothing is left to do, her press ends with the finish.
    private func setupOnce(in opened: NSWindow? = nil) {
        guard state == "holds", window == nil, setupWindow == nil, homeWindow == nil else { opened?.close(); return }
        let resumed = resuming
        resuming = nil
        if let resumed { setup.resume(asked: resumed) }
        let needed = setup.steps.contains { $0 != .network && setup.state($0) == .needed }
        let lists = resumed != nil ? !setup.complete : !setupEnded && (needed || opened != nil && setup.next != nil)
        guard lists || resumed != nil || opened != nil else { return }
        setupWindow = opened
        setupFirst = true
        if lists { drawSetup(); watchSetup() } else { drawFinish() }
        comes(setupWindow)
        keepWalk()
    }

    /// Back to the checklist from the command's page: until she closes it, it comes back where macOS reopens the app.
    private func showSetup() {
        setupEnded = false
        finishDue = false
        drawSetup()
        watchSetup()
        outside.front(setupWindow, true)
        look()
    }

    private var checklist: Checklist { Checklist(setup: setup, agent: agent, fresh: fresh) }
    private func drawSetup() {
        finishDrawn = nil
        setupDrawn = checklist
        put(AppDelegate.setupPage(checklist, home: Command.home()), in: &setupWindow)
    }

    private var finish: Finish { Finish(agent: agent, line: standing, left: setup.steps.count - setup.given - (setup.reopens ? 1 : 0), reopens: setup.reopens) }
    private func drawFinish() {
        rest()
        forgetWalk()
        finishDue = false
        setupDrawn = nil
        finishDrawn = finish
        put(finish.page, in: &setupWindow)
    }
    /// An example copied for her to send, its button saying so for a moment.
    @objc func copyTry(_ sender: Pill) {
        outside.copy(Says.tries[sender.tag])
        sender.say(Says.copied)
        outside.announce(Says.copied)
        DispatchQueue.main.asyncAfter(deadline: .now() + outside.fresh) { [weak sender] in sender?.say(Says.copy) }
    }

    private func watchSetup() {
        setupTimer?.invalidate()
        setupTimer = Timer.scheduledTimer(withTimeInterval: AppDelegate.setupEvery, repeats: true) { [weak self] _ in self?.keepWalk(); self?.lookAgain() }
    }
    /// macOS looked at no more, but for a window still open.
    private func rest() { if homeWindow == nil { setupTimer?.invalidate(); setupTimer = nil } }
    private func lookAgain() {
        guard setupWindow != nil || homeWindow?.occlusionState.contains(.visible) == true else { return }
        look()
        if homeWindow != nil { readNeeded(); askLately() }
    }
    @objc func cameBack() {
        didAsked = nil
        askLately()
        if homeWindow != nil { setup.again(looks: !outside.forgets); drawAgain() }
        lookAgain()
    }

    /// What a step's button does, done.
    private func askStep(_ step: Step) {
        switch setup.press(step) {
        case .ask:
            let ask = outside.ask
            DispatchQueue.global().async { [weak self] in
                let access = ask(step)
                DispatchQueue.main.async { self?.answered(step, access) }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + outside.asks) { [weak self] in
                if self?.setup.waiting.contains(step) == true { self?.answered(step, .unknown) }
            }
        case .settings: step.settings.map(outside.open)
        case .install: forgetWalk(); showCommand()
        case .reopen: reopenNow()
        case nil: break
        }
    }
    private func answered(_ step: Step, _ access: Step.Access) { setup.answered(step, access); setupChanged() }
    /// Atelier opened again by her press, the checklist standing where it was.
    @objc func reopenNow() {
        outside.keep(Walk.kept(setup.asked, at: outside.now(), home: homeWindow != nil), Walk.key)
        endedByHer = true
        outside.reopen(run?.process)
    }
    @objc func openList(_ sender: NSButton) { pressed(sender).settings.map(outside.open) }

    private func pressed(_ sender: NSButton) -> Step { Step.allCases[sender.tag] }
    @objc func pressStep(_ sender: NSButton) {
        let step = pressed(sender)
        if setup.remembers(step) { setup.seen[step] = .undetermined }
        askStep(step)
        setupChanged()
    }
    @objc func skipStep(_ sender: NSButton) { setup.skipped.insert(pressed(sender)); setupChanged() }
    @objc func beginSetup() { if let first = setup.begin() { askStep(first) }; setupChanged() }

    /// She closed the checklist: it does not come back on its own.
    @objc func endSetup() { setupEnded = true; stopSetup() }
    /// Not now: the checklist that opened on its own ends with the finish, any other is closed.
    @objc func leaveSetup() {
        guard setupFirst else { endSetup(); return }
        setupEnded = true
        drawFinish()
    }
    private var setupEnded: Bool {
        get { outside.kept(Setup.endedKey) as? Bool ?? false }
        set { outside.keep(newValue, Setup.endedKey) }
    }
    private func stopSetup() {
        rest()
        setupWindow?.close(); setupWindow = nil
        commandWaits = false; commandHome = false
        setupDrawn = nil; finishDrawn = nil
        finishDue = false; setupFirst = false; fresh = []
        forgetWalk()
        menu()
    }

    func windowShouldClose(_ w: NSWindow) -> Bool {
        if w === homeWindow { closeHome(); return false }
        guard w === setupWindow else { return true }
        if commandHome { stopSetup() } else { endSetup() }
        return false
    }

    // MARK: Atelier's own window

    /// The newer Atelier to tell her of, by the signed list where one was read; none in an app that was not built to be given out.
    private var newer: Newer? {
        guard outside.official, newerAt != nil else { return nil }
        let told = published ?? (newerShell ? Newer(version: nil) : nil)
        guard let updater else { return told }
        return updater.toGet(told)
    }
    /// Where she gets it: her atelier's own address, as the app was built with it.
    private var newerAt: URL? { outside.host().flatMap { $0.scheme == "https" ? $0 : nil } }
    @objc func getNewer() { if newer != nil { newerAt.map(outside.open) } }

    private var updates: UpdaterSays? {
        var says = updater?.says
        says?.restart = restarts
        says?.held = restarts ? restartHeld : ""
        return says
    }
    private var home: Home {
        let can: Home.Can = state == "holds" ? (paused ? .resume : .pause) : connects ? .connect : .nothing
        let command: Home.Terminal? = !setup.steps.contains(.command) ? nil : setup.state(.command) == .given ? .installed : outside.placed() ? .unseen : Home.Terminal.none
        return Home(newer: newer, prompts: prompts == nil && promptsRefused.isEmpty ? nil : .init(on: prompts, refused: promptsRefused), line: standing, can: can, agent: agent, person: standing == .away ? "" : person, mac: mac, why: state == "ended" ? why : "", list: checklist, needed: needed,
                    did: did?.today(outside.now()), terminal: command, updates: updates, versions: Says.versions(Programs.shellVersion, programNow))
    }

    /// Atelier opened by her, from the menu or as an app that already runs: the page that waits for her where one does,
    /// the first run where that is open, else where things stand. Nothing here asks macOS anything.
    @objc func openHome() {
        let asks = window != nil && (waiting || ["welcome", "signin", "asks", "held"].contains(state))
        if let open = asks ? window : setupWindow { outside.front(open, true) } else { showHome(hers: true) }
    }
    /// The window back where macOS, or her press, reopened the app while she was in it.
    func homeBack() {
        guard homeAgain else { return }
        homeAgain = false
        showHome(hers: false)
    }
    private func showHome(hers: Bool) {
        window?.close(); window = nil
        if homeWindow == nil {
            let made = HomeWindow.make()
            made.delegate = self
            made.center()
            homeWindow = made
        }
        setup.again(looks: !outside.forgets)
        drawHome()
        watchSetup()
        if hers { outside.front(homeWindow, true) } else { comes(homeWindow) }
        look()
        readNeeded()
        didAsked = nil
        askLately()
    }
    private func drawHome() {
        let was = homeDrawn, now = home
        homeDrawn = now
        homeWindow?.view.show(now, target: self)
        guard let was else { return }
        if was.head != now.head { outside.announce(now.head) }
        if let before = was.prompts?.on, let after = now.prompts?.on, before != after { outside.announce(Says.stepIs(Says.prompts, after ? Says.promptsOn : Says.promptsOff)) }
        for one in Needed.allCases { if let before = was.needed[one], let after = now.needed[one], before != after { outside.announce(Says.stepIs(one.name, Needed.word(after))) } }
    }
    /// Disconnect, in the window or in the menu, asks once more over the window, opened for it in place of any other page.
    @objc func askDisconnect() {
        if homeWindow == nil { stopSetup(); showHome(hers: true) }
        ask(.disconnect)
    }
    private func ask(_ what: Asks) {
        asks = what
        drawAgain()
        if asks == what { outside.announce(what.words(agent).aloud) }
    }
    /// Things left as they are.
    @objc func leaveAsked() { asks = nil; drawAgain() }
    /// What she is asked, over the window while there is something to ask it for: put there, said again where her agent's
    /// name or what she is asked changed, or taken away.
    private func askHome() {
        if homeWindow == nil || asks == .disconnect && state != "holds" || asks == .prompts && prompts != false { asks = nil }
        guard let window = homeWindow else { return }
        guard let asks else { window.question.map(outside.uncover); window.question = nil; return }
        if let open = window.question { open.show(asks.words(agent), target: self, asks.presses); return }
        let made = Question.make(asks.words(agent), target: self, asks.presses)
        window.question = made
        outside.cover(made, window)
    }
    private func closeHome() {
        asks = nil; promptsRefused = ""
        askHome()
        homeWindow?.close(); homeWindow = nil
        homeDrawn = nil
        fresh = []
        rest()
        forgetWalk()
    }
    /// Whether the atelier command is installed, said to the run where it was told otherwise or nothing.
    private func sayTerminal() {
        let now = outside.terminal()
        guard terminalTold != now else { return }
        terminalTold = now
        outside.tellTerminal(run, now)
    }
    private func forgetPrompts() { prompts = nil; promptsRefused = "" }
    /// Turning it on asks her once more over the window, and only her press there says it to the run; what is shown is what the run says after.
    @objc func askPrompts() { promptsRefused = ""; ask(.prompts) }
    @objc func morePrompts() { Docs.prompts.map(outside.open) }
    @objc func agreePrompts() {
        guard asks == .prompts else { return }
        asks = nil
        outside.prompts(run, true)
        drawAgain()
    }
    @objc func endPrompts() { outside.prompts(run, false) }
    private func readNeeded() {
        guard !neededReads else { return }
        neededReads = true
        let read = outside.needed
        DispatchQueue.global().async { [weak self] in
            let all = read()
            DispatchQueue.main.async {
                guard let self else { return }
                self.neededReads = false
                self.needed = all
                self.drawAgain()
            }
        }
    }
    private func askLately() {
        guard homeWindow != nil, state == "holds", didAsked.map({ outside.now().timeIntervalSince($0) >= AppDelegate.latelyEvery }) ?? true else { return }
        didAsked = outside.now()
        outside.lately(run)
    }
    @objc func openNeeded(_ sender: NSButton) { Needed(rawValue: sender.tag)?.settings.map(outside.open) }
    @objc func installFromHome() { commandHome = true; showCommand() }

    // MARK: the atelier command

    /// What the command's page shows: the move asked first, the offer as the plan says, the result after Install, or why it was not done.
    enum CommandShows { case wait(String), move, offer(Command.Plan), done(Command.Seen?, Command.Placed), failed(String) }

    static func commandPage(_ shows: CommandShows, home: String, agent: String = "") -> Page {
        let folder = Command.shown(Command.bin(home), home)
        switch shows {
        case .wait(let what): return Page(mark: "terminal", title: Says.commandTitle, body: what, busy: true, buttons: [])
        case .move:
            return Page(mark: "terminal", title: Says.commandTitle, body: "\(Says.commandMove)\n\n\(Says.commandMoveWhy)", buttons: [(Says.notNow, #selector(commandLater))])
        case .offer(let plan):
            let kept = plan.taken ? Command.shown(plan.keptAs ?? "\(Command.bin(home))/\(Command.keptName(1))", home) : nil
            let facts = [(Says.commandFile, Command.shown(plan.file, home))] + [kept].compactMap { $0.map { (Says.commandKeptAs, $0) } }
                + plan.profiles.prefix(1).map { (Says.commandAddedTo(Command.shown($0, home)), Command.line) }
            let other = plan.other.map { Says.commandOther(Command.shown($0, home), folder, first: plan.served) }
            let lines = (plan.profiles.isEmpty ? plan.served ? Says.commandOnPath(folder) : Says.commandNoLine : Says.commandLineNote(folder, else: plan.profiles.dropFirst().first.map { Command.shown($0, home) })) + " " + Says.commandRemoves(line: !plan.profiles.isEmpty, kept: plan.taken)
            let shadowed = plan.ours && !plan.profiles.isEmpty
            let note = ([lines] + [shadowed ? nil : other, plan.other.map { Says.commandOtherVerbs(Command.shown($0, home)) }].compactMap { $0 }).joined(separator: "\n\n")
            let body = kept.map { "\(Says.commandTaken(Command.shown(plan.file, home)))\n\n\(Says.commandReplaceWhat($0))" }
                ?? (shadowed ? Says.commandShadowed(plan.other.map { Command.shown($0, home) }) : Says.commandBody(agent))
            return Page(mark: "terminal", title: Says.commandTitle, body: body, note: note, facts: shadowed ? Array(facts.dropFirst()) : facts,
                        buttons: [(Says.notNow, #selector(commandLater)), plan.taken ? (Says.commandReplace, #selector(replaceCommand)) : (Says.commandInstall, #selector(installCommand))])
        case .done(let seen, let placed):
            let file = Command.shown(Command.file(home), home), window = seen?.window, first = window.map { Command.isFirst($0, home: home) } == true
            let said: [String]
            if let seen, first { said = [window?.version == nil ? Says.commandNoAnswer : Says.commandFinds] + (Command.isFirst(seen.login, home: home) ? [] : [Says.commandPrograms(file)]) }
            else if let window {
                let other = window.atelier.map { Command.shown($0, home) }
                said = [other.map(Says.commandFindsOther) ?? Says.commandFindsNone, Says.commandNoHelp, Says.commandWhole(file, other: other)]
            } else { said = [Says.commandUnchecked, Says.commandWhole(file, other: nil)] }
            let kept = placed.kept.map { Command.shown($0, home) }
            let facts = placed.changed.map { ($0 == Command.file(home) ? Says.commandFile : Says.commandLineAdded, Command.shown($0, home)) } + [kept].compactMap { $0.map { (Says.commandKeptAs, $0) } }
            return Page(mark: first ? "checkmark.circle" : "exclamationmark.circle", tint: first ? Look.gold : .systemOrange, title: Says.commandDoneTitle,
                        body: ([said.joined(separator: " ")] + [kept.map(Says.commandKeptAt)].compactMap { $0 }).joined(separator: "\n\n"),
                        facts: facts, buttons: [(Says.done, #selector(commandDone))])
        case .failed(let why):
            return Page(mark: "exclamationmark.circle", tint: .systemOrange, title: Says.commandFailedTitle, body: Says.commandFailed(why), buttons: [(Says.done, #selector(commandDone))])
        }
    }

    /// Her login shell asked again, off the main thread, and `then` handed what it found on the main thread.
    private func askShell(version: Bool = false, then: ((Command.Seen?) -> Void)? = nil) {
        let shell = Command.shell(), env = ProcessInfo.processInfo.environment
        commandAsking = true
        DispatchQueue.global().async { [weak self] in
            let found = Command.seen(shell: shell, env: env, version: version)
            DispatchQueue.main.async {
                guard let self else { return }
                self.commandAsking = false
                self.commandFound = found
                self.setupChanged()
                self.menu()
                if let then { then(found) } else { self.setupOnce() }
            }
        }
    }

    private func offer(_ found: Command.Seen) -> CommandShows {
        .offer(Command.plan(found, home: Command.home(), shell: Command.shell()))
    }

    @objc private func showCommand() {
        if Command.translocated(Bundle.main.bundlePath) { drawCommand(.move); return }
        drawCommand(.wait(Says.commandLooks))
        askShell { [weak self] found in
            guard let self, self.commandWaits else { return }
            self.drawCommand(found.map(self.offer) ?? self.offer(Command.Seen(login: Command.Found(path: []))))
        }
    }

    /// Whether the command's page still waits for her login shell: not once she closed it, or another page took its place.
    private var commandWaits = false
    private func drawCommand(_ shows: CommandShows) {
        setupDrawn = nil; finishDrawn = nil
        if case .wait = shows { commandWaits = true } else { commandWaits = false }
        put(AppDelegate.commandPage(shows, home: Command.home(), agent: agent), in: &setupWindow)
        comes(setupWindow)
    }

    @objc func installCommand() { place(replace: false) }
    @objc func replaceCommand() { place(replace: true) }

    private func place(replace: Bool) {
        let home = Command.home(), app = Bundle.main.bundlePath
        guard !Command.translocated(app) else { drawCommand(.move); return }
        let shell = Command.shell(), env = ProcessInfo.processInfo.environment, programs = programsFolder()
        let plan = Command.plan(commandFound ?? Command.Seen(login: Command.Found(path: [])), home: home, shell: shell)
        drawCommand(.wait(Says.commandPlaces))
        commandAsking = true
        AppDelegate.commandWrites.async { [weak self] in
            let done = Result { try Command.install(app: app, home: home, plan: plan, replace: replace, programs: programs) { Command.seen(shell: shell, env: env, version: true) } }
            DispatchQueue.main.async {
                guard let self else { return }
                self.commandAsking = false
                if case .success(let placed) = done { self.commandFound = placed.seen }
                self.sayTerminal()
                self.setupChanged()
                self.menu()
                guard self.commandWaits else { return }
                switch done {
                case .success(let placed): self.drawCommand(.done(placed.seen, placed))
                case .failure(let why): self.drawCommand(.failed(why.localizedDescription))
                }
            }
        }
    }

    @objc func removeCommand() {
        let home = Command.home()
        AppDelegate.commandWrites.async { [weak self] in
            let done = Result { try Command.remove(home: home) }
            DispatchQueue.main.async {
                guard let self else { return }
                if case .failure(let why) = done { self.commandHome = true; self.drawCommand(.failed(why.localizedDescription)) }
                self.sayTerminal()
                self.askShell { _ in }
            }
        }
    }

    /// This app's script, where she has it, written again for the program the pointer names now and that program's verbs:
    /// at each start of the run, after the pick that may take a pointer away, and when a tried program is kept. Off the main
    /// thread, one at a time in the order asked, so the last pointer read is the one written.
    private func refreshCommand() {
        let app = Bundle.main.bundlePath, home = Command.home(), programs = programsFolder()
        AppDelegate.commandWrites.async { Command.refresh(app: app, home: home, programs: programs) }
    }
    private static let commandWrites = DispatchQueue(label: "atelier.command.writes")

    /// On from the command's page, the command skipped for now where she did not take the offer: to the finish, or back to
    /// the checklist where it has more to ask; or to Atelier's own window where she came from there.
    @objc func commandLater() { if !commandHome { setup.skipped.insert(.command) }; afterCommand() }
    @objc func commandDone() { afterCommand() }
    private func afterCommand() {
        if commandHome { stopSetup(); showHome(hers: true); return }
        setupChanged()
        if setup.complete { drawFinish() } else { showSetup() }
    }

    static func window(_ content: NSView, title: String, resizable: Bool = false) -> NSWindow {
        let w = (resizable ? NSWindow.self : PageWindow.self).init(contentRect: NSRect(x: 0, y: 0, width: Look.width, height: 10), styleMask: resizable ? [.titled, .closable, .resizable, .fullSizeContentView] : [.titled, .closable, .fullSizeContentView], backing: .buffered, defer: false)
        dress(w, title: title, plain: resizable)
        w.contentView = content
        return w
    }
    /// How a window of the app is, its title written across it where it is `plain`.
    static func dress(_ w: NSWindow, title: String, plain: Bool = false) {
        w.title = title
        w.titlebarAppearsTransparent = !plain
        if !plain { w.backgroundColor = Look.ground }
        w.titleVisibility = plain ? .visible : .hidden
        w.isMovableByWindowBackground = true
        w.isReleasedWhenClosed = false
    }

    /// A page put in `w`, in place of what it shows, or in a window of its own where there is none.
    private func put(_ p: Page, in w: inout NSWindow?) {
        if let shown = w as? PageWindow { shown.show(p, target: self); return }
        let made = AppDelegate.window(p.view(target: self), title: Says.name)
        made.delegate = self
        made.center()
        w = made
    }

    private func page(_ p: Page) {
        waiting = false
        if setupWindow != nil { stopSetup() }
        if homeWindow != nil { closeHome() }
        put(p, in: &window)
        comes(window)
        outside.announce([p.title, p.accent].compactMap { $0 }.joined(separator: " "))
    }

    static func latelyWindow(_ rows: Lately, agent: String = "") -> NSWindow {
        let w = window(rows.view(), title: Says.latelyTitle(agent), resizable: true)
        w.setContentSize(NSSize(width: 820, height: 440))
        w.contentMinSize = NSSize(width: 820, height: 200)
        return w
    }

    /// What the program says was done, and what this app noted beside it, newest first.
    private func rows(_ lines: [[String: Any]]) -> Lately {
        let notes = programPlace().map { Programs.notes(home: $0.home, host: $0.host) } ?? []
        return Lately((lines + notes).sorted { ($0["at"] as? String ?? "") > ($1["at"] as? String ?? "") })
    }
    private func show(lately rows: Lately) {
        latelyWindow?.close()
        latelyRows = rows
        let w = AppDelegate.latelyWindow(rows, agent: agent)
        w.center()
        latelyWindow = w
        outside.front(w, true)
    }
}

/// Pictures of the app's pages, drawn off screen into a folder and nothing shown: for looking at the app's design. Each
/// for a light and a dark Mac, and the first run's again with larger text, on a small screen, and with more contrast.
func snapshots(into folder: String) {
    let d = AppDelegate()
    let sample: [[String: Any]] = [
        ["at": "2026-12-18T20:02:11.000Z", "did": "ran", "command": "git status", "folder": "projects/site", "exit": 0],
        ["at": "2026-12-18T20:01:50.000Z", "did": "kept", "said": "Files of an older Atelier for bayard.atelier.example.com lie unused in ~/.config/atelier. Remove them once no older Atelier runs here."],
        ["at": "2026-12-18T20:01:45.000Z", "did": "update", "said": Says.updated("0.32.4")],
        ["at": "2026-12-18T20:01:40.000Z", "did": "ran", "command": "git status", "folder": "projects", "exit": 128],
        ["at": "2026-12-18T14:18:24.000Z", "did": "ran", "command": "touch test.txt", "folder": "projects", "exit": 0],
        ["at": "2026-12-18T11:25:43.000Z", "did": "run-refused", "command": "ls -la"],
        ["at": "2026-12-18T11:23:03.000Z", "did": "looked", "folder": "projects/notes"],
        ["at": "2026-12-17T23:22:39.000Z", "did": "copied", "folder": "projects/studio/sounds"],
    ]
    let rows = Lately(sample)
    let first = { () -> [(String, NSWindow)] in [
        ("welcome", AppDelegate.window(AppDelegate.welcomePage().view(target: d), title: Says.name)),
        ("welcome-wait", AppDelegate.window(AppDelegate.waitPage(Says.signinNext).view(target: d), title: Says.name)),
        ("welcome-away", AppDelegate.window(AppDelegate.waitPage("atelier.example.com does not answer now. This computer keeps trying by itself.").view(target: d), title: Says.name)),
        ("signin", AppDelegate.window(AppDelegate.signinPage(["code": "KQ7M-2XPD", "thisKey": "SHA256:Yb3kQ0m1vT8dWZ2hN5cE7uR9aLxPq4sJf6GtHo1iUk", "systemKey": "SHA256:9fC2xVn7Bq0LrT5mKp3Zs8WdYh1Ja6EoUg4IiNcRt"]).view(target: d), title: Says.name)),
        ("connect", AppDelegate.window(AppDelegate.asksPage("Anas-MacBook").view(target: d), title: Says.name)),
        ("connect-files", AppDelegate.window(AppDelegate.asksPage("Anas-MacBook", files: true).view(target: d), title: Says.name)),
    ] + setupPictures(d) }
    let pages = first() + [
        ("held", AppDelegate.window(AppDelegate.heldPage().view(target: d), title: Says.name)),
        ("ended", AppDelegate.window(AppDelegate.endedPage("not connected: you did not press Connect").view(target: d), title: Says.name)),
        ("lately", AppDelegate.latelyWindow(rows)),
    ] + commandPictures(d) + homePictures(d) + homePictures(d, whole: true) + [("menu", menuPicture()), ("menu-newer", menuPicture(newer: true)), ("menu-waits", menuPicture(waits: "1.0.0")), ("marks", marksPicture())]
    draw(pages, "", into: folder)
    Look.asked = (nil, 1.3)
    draw(first() + commandPictures(d) + homePictures(d) + homePictures(d, whole: true), "-larger", into: folder)
    draw(setupPictures(d, most: 640) + homePictures(d, most: 640), "-larger-small-screen", into: folder)
    Look.asked = (true, nil)
    draw(first() + homePictures(d) + homePictures(d, whole: true), "-contrast", into: folder)
    Look.asked = (nil, nil)
    draw(updaterPictures(d), "", into: folder)
}

private func draw(_ pages: [(String, NSWindow)], _ kind: String, into folder: String) {
    for look in [NSAppearance.Name.aqua, .darkAqua] {
        for (name, w) in pages {
            w.appearance = NSAppearance(named: look)
            guard let rep = picture(w) else { continue }
            if let question = (w as? HomeWindow)?.question { question.appearance = w.appearance; put(question, over: rep) }
            let file = "\(folder)/\(name)\(kind)-\(look == .aqua ? "light" : "dark").png"
            try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: file))
        }
    }
}

private func picture(_ w: NSWindow) -> NSBitmapImageRep? {
    w.layoutIfNeeded(); w.displayIfNeeded()
    guard let frame = w.contentView?.superview ?? w.contentView, let rep = frame.bitmapImageRepForCachingDisplay(in: frame.bounds) else { return nil }
    frame.cacheDisplay(in: frame.bounds, to: rep)
    return rep
}
/// `question` in the middle of a picture of its window, with a thin edge, the rest dimmed: macOS does this itself, and only
/// on the screen.
private func put(_ question: NSWindow, over rep: NSBitmapImageRep) {
    guard let box = picture(question), let within = NSGraphicsContext(bitmapImageRep: rep) else { return }
    let all = NSRect(origin: .zero, size: rep.size), at = NSRect(x: ((all.width - box.size.width) / 2).rounded(), y: ((all.height - box.size.height) / 2).rounded(), width: box.size.width, height: box.size.height)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = within
    NSColor.black.withAlphaComponent(0.3).setFill()
    all.fill(using: .sourceOver)
    let edge = NSBezierPath(roundedRect: at, xRadius: Look.cardRound, yRadius: Look.cardRound)
    edge.addClip()
    box.draw(in: at)
    question.effectiveAppearance.performAsCurrentDrawingAppearance { Look.line.setStroke() }
    edge.stroke()
    NSGraphicsContext.restoreGraphicsState()
}

/// The command's rules checked in a folder of the system's temporary one, a home made there and a stand-in Atelier.app
/// whose node says a version: nothing of the person's home, defaults or shell profiles is read or written. It runs in a
/// session of its own, with no terminal, so an interactive shell it asks takes none. → all held.
func selfCheck() -> Bool {
    _ = setsid()
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append(what) } }
    let fm = FileManager.default
    let root = fm.temporaryDirectory.appendingPathComponent("atelier-app-check-\(getpid())").path
    defer { try? fm.removeItem(atPath: root) }
    let home = "\(root)/home", file = Command.file(home)
    try? fm.createDirectory(atPath: home, withIntermediateDirectories: true)

    check(Command.quoted("/a b/it's") == "'/a b/it'\\''s'", "a recorded path is one sh word whatever it holds")
    let script = Command.script(recorded: "/x/Atelier.app")
    check(script == Command.script(places: ["\"/Applications/Atelier.app\"", "\"$HOME/Applications/Atelier.app\"", "'/x/Atelier.app'"]), "the script looks in /Applications, then ~/Applications, then the recorded place")
    check(script.components(separatedBy: "\n")[1] == Command.marker && script.hasSuffix("exit 127\n"), "the script carries the marker and ends 127")

    let noise = "Last login\n\n\(Command.begin)\n/a:\(home)/.local/bin:/b\n\(file)\n0.32.1\n\(Command.end)\nbye\n"
    check(Command.parse(noise) == Command.Found(path: ["/a", "\(home)/.local/bin", "/b"], atelier: file, version: "0.32.1"), "a probe is read between its marks, noise around it")
    check(Command.parse("\n\(Command.begin)\n/a:/b\n\(Command.end)\n") == Command.Found(path: ["/a", "/b"], atelier: nil), "a probe that finds no atelier")
    check(Command.parse("nothing") == nil, "no marks, no answer")

    let other = "\(home)/.npm-global/bin/atelier"
    check(Command.needsLine(.init(path: ["/usr/bin"], atelier: nil), home: home), "a line where the folder is not looked in")
    check(!Command.needsLine(.init(path: ["~/.local/bin/", "/usr/bin"], atelier: nil), home: home), "no line where the folder is looked in, however it is spelt")
    check(Command.needsLine(.init(path: ["\(home)/.npm-global/bin", "\(home)/.local/bin"], atelier: other), home: home), "a line where another atelier's folder comes first")
    check(!Command.needsLine(.init(path: ["\(home)/.local/bin", "\(home)/.npm-global/bin"], atelier: other), home: home), "no line where the folder comes before another atelier's")
    check(Command.profile(shell: "/bin/zsh", home: home, exists: { _ in false }) == "\(home)/.zprofile", "zsh: .zprofile")
    check(Command.profile(shell: "/bin/bash", home: home, exists: { $0.hasSuffix("/.profile") }) == "\(home)/.profile", "bash: the one file bash reads")
    check(Command.profile(shell: "/bin/bash", home: home, exists: { _ in false }) == "\(home)/.bash_profile" && Command.profile(shell: "/opt/fish", home: home, exists: { _ in true }) == nil, "bash with none: .bash_profile, and no file of another shell's")
    let fish = Command.plan(.init(login: .init(path: ["/usr/bin"], atelier: nil), window: .init(path: ["/usr/bin"], atelier: nil)), home: home, shell: "/opt/fish")
    check(fish.profiles.isEmpty && AppDelegate.commandPage(.offer(fish), home: home).note?.contains(Says.commandOnPath("~/.local/bin")) == false, "a shell no line is written for is not said to look there already")
    check(Command.without("a\n\(Command.line)\n\(Command.line) x\nb\n") == "a\n\(Command.line) x\nb\n", "only the exact line is taken out")
    check(Command.translocated("/private/var/folders/x/T/AppTranslocation/A1/d/Atelier.app") && !Command.translocated("/Applications/Atelier.app"), "the temporary place is told")

    let recorded = "\(root)/A b's/Atelier.app", first = "\(root)/Applications/Atelier.app"
    let fixed = [first, "$HOME/Applications/Atelier.app"]
    func makeApp(_ at: String, _ version: String = "9.9.9") {
        try? fm.createDirectory(atPath: "\(at)/Contents/Resources/program", withIntermediateDirectories: true)
        fm.createFile(atPath: "\(at)/Contents/Resources/node", contents: Data("#!/bin/sh\ncase \"$2\" in --version) echo \(version) ;; --verbs) printf '%s\\n' login ssh ssh-config help --version --verbs ;; *) shift; echo \"ours $*\" ;; esac\n".utf8), attributes: [.posixPermissions: 0o755])
        fm.createFile(atPath: "\(at)/Contents/Resources/program/cli.js", contents: Data())
    }
    makeApp(recorded)
    check(Command.carried(recorded), "a stand-in app carries a node and a program")
    func run(_ path: String, _ args: [String], path folders: String = "/usr/bin:/bin") -> (Int32, String, String) {
        let p = Process(), out = Pipe(), err = Pipe()
        p.executableURL = URL(fileURLWithPath: path); p.arguments = args
        p.environment = ["HOME": home, "PATH": folders]
        p.standardOutput = out; p.standardError = err; p.standardInput = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return (-1, "", "") }
        let pid = p.processIdentifier
        DispatchQueue.global().asyncAfter(deadline: .now() + 30) { if p.isRunning { kill(pid, SIGKILL) } }
        let o = out.fileHandleForReading.readDataToEndOfFile(), e = err.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        return (p.terminationStatus, String(decoding: o, as: UTF8.self), String(decoding: e, as: UTF8.self))
    }

    let kept = "export KEPT=1"
    try? (kept + "\n").write(toFile: "\(home)/.zprofile", atomically: true, encoding: .utf8)
    let bare = Command.Found(path: ["/usr/bin", "/bin"], atelier: nil), none = Command.Seen(login: bare, window: bare)
    let plan = Command.plan(none, home: home, shell: "/bin/zsh")
    let changed = (try? Command.install(app: recorded, home: home, plan: plan, fixed: fixed))?.changed ?? []
    check(changed == [file, "\(home)/.zprofile"], "Install places the file and the line")
    _ = try? Command.install(app: recorded, home: home, plan: plan, fixed: fixed)
    let profile = (try? String(contentsOfFile: "\(home)/.zprofile", encoding: .utf8)) ?? ""
    check(profile == "\(kept)\n\(Command.line)\n", "the line is added once, after what was there")
    check(Command.isOurs(file) && (try? fm.attributesOfItem(atPath: file)[.posixPermissions] as? Int) == 0o755, "the file is this app's script and runs")
    let atRecorded = run("/bin/sh", [file, "--version"])
    check(atRecorded.0 == 0 && atRecorded.1 == "9.9.9\n", "the script runs the recorded app's node with its program and her words")
    makeApp(first, "1.1.1")
    check(run("/bin/sh", [file, "--version"]).1 == "1.1.1\n", "the script takes the app in its first place before the recorded one")
    try? fm.removeItem(atPath: first)
    let moved = "\(home)/Applications/Atelier.app"
    try? fm.createDirectory(atPath: "\(home)/Applications", withIntermediateDirectories: true)
    try? fm.moveItem(atPath: recorded, toPath: moved)
    check(run("/bin/sh", [file, "--version"]).1 == "9.9.9\n", "the script finds the app moved into ~/Applications")
    try? fm.removeItem(atPath: moved)
    let lost = run("/bin/sh", [file, "--version"])
    check(lost.0 == 127 && lost.2.contains("the Atelier app was not found"), "no app: one sentence and 127")
    makeApp(moved)
    let shellEnv = ["HOME": home, "PATH": "/usr/bin:/bin", "SHELL": "/bin/zsh"]
    let probed = Command.seen(shell: "/bin/zsh", env: shellEnv, version: true, wait: 60)
    check(probed?.login.atelier == file && probed?.window?.atelier == file && probed?.window?.version == "9.9.9" && Command.installed(probed, home: home),
          "a login shell and a new terminal window's shell find this app's command first and it answers")

    check(Command.plan(none, home: home, shell: "/bin/zsh").taken == false, "this app's own file is not taken")
    check((try? Command.remove(home: home)) == [file, "\(home)/.zprofile"], "Remove takes out the file and the line")
    check(!fm.fileExists(atPath: file) && (try? String(contentsOfFile: "\(home)/.zprofile", encoding: .utf8)) == "\(kept)\n", "what was there before is kept as it was")
    try? fm.removeItem(atPath: "\(home)/.zprofile")
    _ = try? Command.install(app: moved, home: home, plan: plan, fixed: fixed)
    _ = try? Command.remove(home: home)
    check(!fm.fileExists(atPath: "\(home)/.zprofile"), "a profile Install made is gone with its line")

    let theirs = "#!/bin/sh\necho theirs\n"
    fm.createFile(atPath: file, contents: Data(theirs.utf8))
    let refused = (try? Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), fixed: fixed)) == nil
    check(refused && (try? String(contentsOfFile: file, encoding: .utf8)) == theirs, "a file there that is not this app's is never replaced")
    _ = try? Command.remove(home: home)
    check(fm.fileExists(atPath: file), "nor removed")

    let keptFirst = "\(Command.bin(home))/\(Command.keptBase)", keptSecond = "\(keptFirst)-2"
    let theirBytes = Data([0x23, 0x21, 0xff, 0xfe, 0x00, 0x0a, 0x80, 0x0d])
    try? theirBytes.write(to: URL(fileURLWithPath: file))
    let takenPlan = Command.plan(none, home: home, shell: "/bin/zsh")
    check(takenPlan.taken && takenPlan.keptAs == keptFirst, "a file there that is not this app's is offered to be kept under the kept name")
    let replaced = try? Command.install(app: moved, home: home, plan: takenPlan, replace: true, fixed: fixed)
    check(replaced?.kept == keptFirst && fm.contents(atPath: keptFirst) == theirBytes && Command.isOurs(file), "Replace keeps the file that was there byte for byte under the kept name and places this app's")
    check(Command.recordedKept(home) == keptFirst, "the script records the kept name")
    let again = try? Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), fixed: fixed)
    check(again?.kept == keptFirst && Command.recordedKept(home) == keptFirst, "an Install over this app's own script carries the kept name on")
    _ = try? Command.remove(home: home)
    check(fm.contents(atPath: file) == theirBytes && !Command.present(keptFirst) && !fm.fileExists(atPath: "\(home)/.zprofile"), "Remove takes this app's out and puts the kept file back byte for byte")

    let older = Data("an older kept file\n".utf8)
    fm.createFile(atPath: keptFirst, contents: older)
    check(Command.plan(none, home: home, shell: "/bin/zsh").keptAs == keptSecond, "a kept name that is taken is offered numbered")
    let second = try? Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), replace: true, fixed: fixed)
    check(second?.kept == keptSecond && fm.contents(atPath: keptSecond) == theirBytes && fm.contents(atPath: keptFirst) == older, "a kept name that is taken is numbered and the file under it is left as it was")
    _ = try? Command.remove(home: home)
    check(fm.contents(atPath: file) == theirBytes && fm.contents(atPath: keptFirst) == older && !Command.present(keptSecond), "Remove puts back only the file this app kept")
    try? fm.removeItem(atPath: keptFirst)

    let pointsTo = "\(root)/nowhere/atelier"
    try? fm.removeItem(atPath: file)
    try? fm.createSymbolicLink(atPath: file, withDestinationPath: pointsTo)
    let linkPlan = Command.plan(none, home: home, shell: "/bin/zsh")
    check(linkPlan.taken && !Command.isOurs(file), "a link there, even to nothing, is not this app's")
    let linked = try? Command.install(app: moved, home: home, plan: linkPlan, replace: true, fixed: fixed)
    check(linked?.kept == keptFirst && Command.kind(keptFirst) == .typeSymbolicLink && (try? fm.destinationOfSymbolicLink(atPath: keptFirst)) == pointsTo
          && !fm.fileExists(atPath: pointsTo) && Command.isOurs(file), "a link is kept as the link, never followed")
    _ = try? Command.remove(home: home)
    check(Command.kind(file) == .typeSymbolicLink && (try? fm.destinationOfSymbolicLink(atPath: file)) == pointsTo && !Command.present(keptFirst), "Remove puts the link back as the link")

    try? fm.removeItem(atPath: file)
    try? theirBytes.write(to: URL(fileURLWithPath: file))
    try? fm.setAttributes([.posixPermissions: 0o555], ofItemAtPath: Command.bin(home))
    var said = ""
    do { _ = try Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), replace: true, fixed: fixed) } catch { said = error.localizedDescription }
    try? fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: Command.bin(home))
    check(said == Says.commandNotMoved(Command.shown(file, home)) && fm.contents(atPath: file) == theirBytes && !Command.present(keptFirst)
          && !fm.fileExists(atPath: "\(home)/.zprofile"), "a move that fails places nothing and says so")

    let zshrc = "\(home)/.zshrc", zprofile = "\(home)/.zprofile"
    try? fm.removeItem(atPath: file)
    try? fm.createDirectory(atPath: (other as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
    fm.createFile(atPath: other, contents: Data("#!/bin/sh\necho 0.0.1\n".utf8), attributes: [.posixPermissions: 0o755])
    let rc = Data("# her own\nexport PATH=\"$HOME/.npm-global/bin:$PATH\"\n".utf8)
    try? rc.write(to: URL(fileURLWithPath: zshrc))
    let before = Command.seen(shell: "/bin/zsh", env: shellEnv, version: true, wait: 60)
    check(before?.window?.atelier == other && before?.login.atelier == nil, "a new terminal window finds the other atelier its interactive file puts first")
    let bothPlan = before.map { Command.plan($0, home: home, shell: "/bin/zsh") }
    check(bothPlan?.profiles.first == zshrc, "the plan names the file where the line wins")
    let looks = { Command.seen(shell: "/bin/zsh", env: shellEnv, version: true, wait: 60) }
    let once = bothPlan.flatMap { try? Command.install(app: moved, home: home, plan: $0, fixed: fixed, look: looks) }
    check(once?.changed == [file, zshrc] && !fm.fileExists(atPath: zprofile) && Command.installed(looks(), home: home), "one Install writes one line, there, and a new terminal window finds this app's first")
    _ = try? Command.remove(home: home)
    check(fm.contents(atPath: zshrc) == rc && !Command.present(file) && !fm.fileExists(atPath: zprofile), "Remove takes the line out of the interactive file and leaves it byte for byte")

    try? theirBytes.write(to: URL(fileURLWithPath: file))
    _ = try? Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), replace: true, fixed: fixed)
    let shadowed = Command.seen(shell: "/bin/zsh", env: shellEnv, version: true, wait: 60)
    check(shadowed?.login.atelier == file && shadowed?.window?.atelier == other && !Command.installed(shadowed, home: home), "an install a new terminal window does not find first is not installed")
    let shadowPlan = shadowed.map { Command.plan($0, home: home, shell: "/bin/zsh") }
    check(shadowPlan?.ours == true && shadowPlan?.taken == false && shadowPlan?.profiles.first == zshrc, "it is offered again with the one line for the interactive file")
    let onePress = shadowPlan.flatMap { try? Command.install(app: moved, home: home, plan: $0, fixed: fixed, look: looks) }
    check(onePress?.changed == [zshrc] && !fm.fileExists(atPath: zprofile) && onePress?.kept == keptFirst && Command.recordedKept(home) == keptFirst, "one press moves the line there, out of the file where it lost, and the kept file stays recorded")
    check(Command.installed(Command.seen(shell: "/bin/zsh", env: shellEnv, version: true, wait: 60), home: home), "then a new terminal window finds this app's first")
    _ = try? Command.remove(home: home)
    check(fm.contents(atPath: file) == theirBytes && fm.contents(atPath: zshrc) == rc && !Command.present(keptFirst), "Remove puts the kept file back and the interactive file byte for byte")

    // one Install in a home of its own for each way a shell may be set up, and what it leaves there
    let its = "\(root)/one"
    func pressed(_ profiles: [String: String], found: (Command.Seen) -> Command.Seen = { $0 }, answers: Bool = true, then: (Command.Placed?, (String) -> String?, () -> Command.Seen?) -> Void) {
        let env = ["HOME": its, "PATH": "/usr/bin:/bin", "SHELL": "/bin/zsh"]
        defer { try? fm.removeItem(atPath: its) }
        for folder in [".npm-global/bin", Command.folder] {
            try? fm.createDirectory(atPath: "\(its)/\(folder)", withIntermediateDirectories: true)
            fm.createFile(atPath: "\(its)/\(folder)/atelier", contents: Data(theirs.utf8), attributes: [.posixPermissions: 0o755])
        }
        for (name, text) in profiles { fm.createFile(atPath: "\(its)/\(name)", contents: Data(text.utf8)) }
        let ask = { Command.seen(shell: "/bin/zsh", env: env, version: true, wait: 60) }, text = { (name: String) in fm.contents(atPath: "\(its)/\(name)").map { String(decoding: $0, as: UTF8.self) } }
        let plan = ask().map { Command.plan(found($0), home: its, shell: "/bin/zsh") }
        then(plan.flatMap { try? Command.install(app: moved, home: its, plan: $0, replace: true, fixed: fixed, look: { ask().map { answers ? $0 : Command.Seen(login: $0.login) } }) }, text, ask)
        _ = try? Command.remove(home: its)
        check(Command.profilesAll.allSatisfy { (text($0) ?? "") == Command.without(profiles[$0] ?? "") } && text("\(Command.folder)/atelier") == theirs, "Remove takes out every line of the app's and puts the file that was there back")
    }
    let npm = "export PATH=\"$HOME/.npm-global/bin:$PATH\"\n", added = Command.line + "\n"
    let guarded = npm + "case \":$PATH:\" in *\":$HOME/.local/bin:\"*) ;; *) export PATH=\"$HOME/.local/bin:$PATH\" ;; esac\n"
    pressed([".zshrc": guarded]) { _, text, ask in
        check(text(".zshrc") == guarded && text(".zprofile") == nil && Command.installed(ask(), home: its), "a line that makes a new terminal window lose what it finds is taken out again")
    }
    pressed([".zshrc": npm], found: { Command.Seen(login: $0.login) }) { _, text, ask in
        check(text(".zshrc") == npm + added && text(".zprofile") == nil && Command.installed(ask(), home: its), "a window that did not answer before Install is asked again, and the line goes where it wins")
    }
    pressed([".zprofile": added, ".zshrc": npm + added]) { _, text, ask in
        check(text(".zshrc") == npm + added && text(".zprofile") == nil && Command.installed(ask(), home: its), "of two lines Install leaves the one that helps")
    }
    pressed([".zprofile": "# hers\n"]) { _, text, ask in
        check(text(".zprofile") == "# hers\n" + added && text(".zshrc") == nil && Command.installed(ask(), home: its), "where nothing else is first the line goes into the login file alone")
    }
    pressed([".zshrc": "# hers", ".zlogin": npm]) { placed, text, ask in
        check(placed?.changed == [Command.file(its)] && text(".zshrc") == "# hers" && text(".zprofile") == nil && !Command.installed(ask(), home: its), "where the line helps in no file it is in none, and each is byte for byte as it was")
        let page = placed.map { AppDelegate.commandPage(.done($0.seen, $0), home: its) }
        check(page?.mark == "exclamationmark.circle" && page?.body.contains(Says.commandWhole("~/.local/bin/atelier", other: "~/.npm-global/bin/atelier")) == true, "and the page says what she can do")
    }
    pressed([".zshrc": npm], answers: false) { placed, text, _ in
        check(text(".zshrc") == npm + added && text(".zprofile") == nil && placed.map { AppDelegate.commandPage(.done($0.seen, $0), home: its).body.contains(Says.commandUnchecked) } == true, "with no answer from a window the line is in the file read last, and the page says it could not check")
    }
    pressed([".zshrc": npm]) { placed, _, _ in
        let page = placed.map { AppDelegate.commandPage(.done($0.seen, $0), home: its) }
        check(page?.mark == "checkmark.circle" && page?.body.contains(Says.commandFinds) == true && page?.body.contains("9.9.9") == false, "one press is done where a new terminal window finds it, with no version beside the app's own")
    }

    try? fm.removeItem(atPath: file)
    fm.createFile(atPath: other, contents: Data("#!/bin/sh\necho \"other $*\"\n".utf8), attributes: [.posixPermissions: 0o755])
    check(Command.verbs(app: moved, program: Command.running(app: moved, programs: nil)) == ["login", "ssh", "ssh-config", "help", "--version", "--verbs"], "the app's program is asked for its verbs")
    check((try? Command.install(app: moved, home: home, plan: Command.plan(none, home: home, shell: "/bin/zsh"), fixed: fixed)) != nil, "Install writes them into the script")
    let otherDir = (other as NSString).deletingLastPathComponent, ourDir = Command.bin(home)
    func atelier(_ folders: String, _ args: [String]) -> String { run("/bin/sh", ["-c", "exec atelier \"$@\"", "atelier"] + args, path: folders).1 }
    let withOther = "\(ourDir):\(otherDir):/usr/bin:/bin"
    check(atelier(withOther, ["push", "x y"]) == "other push x y\n", "a verb the app's program does not know goes to the other atelier with its words")
    check(atelier(withOther, ["ssh-config"]) == "ours ssh-config\n" && atelier(withOther, ["--version"]) == "9.9.9\n", "the app's own verbs and --version stay with this app's")
    check(atelier(withOther, []) == "other \n", "a bare atelier goes to the other atelier")
    check(atelier(withOther, ["help"]) == "ours help\nmore verbs: \(other) help\n", "help is this app's, then names the other one's")
    let alone = "\(ourDir):/usr/bin:/bin"
    check(atelier(alone, ["push", "x"]) == "ours push x\n" && atelier(alone, []) == "ours \n" && atelier(alone, ["help"]) == "ours help\n", "with no other atelier every word stays with this app's")
    let linkDir = "\(root)/linked"
    try? fm.createDirectory(atPath: linkDir, withIntermediateDirectories: true)
    try? fm.createSymbolicLink(atPath: "\(linkDir)/atelier", withDestinationPath: file)
    check(atelier("\(ourDir):\(ourDir)/:\(linkDir):/usr/bin:/bin", ["push", "x"]) == "ours push x\n", "the script never runs itself again, its folder twice on the PATH or a link to it")
    let upToDate = fm.contents(atPath: file)
    try? Command.script(recorded: moved, fixed: fixed, verbs: ["login"]).write(toFile: file, atomically: true, encoding: .utf8)
    check(Command.refresh(app: moved, home: home, programs: nil, fixed: fixed) && fm.contents(atPath: file) == upToDate && !Command.refresh(app: moved, home: home, programs: nil, fixed: fixed),
          "a script of this app's with an older list of verbs is written again, and one up to date is left as it is")
    _ = try? Command.remove(home: home)

    let longest = String(String(repeating: "An older Atelier wrote words of this length here. ", count: 9).prefix(Lately.saidChars))
    let told = Lately([["did": "kept", "said": longest], ["did": "update", "said": longest], ["did": "update", "said": Says.updated("0.32.4")], ["did": "ran", "command": longest]])
    let list = AppDelegate.latelyWindow(told)
    list.layoutIfNeeded()
    let table = told.table, shown = (0..<4).compactMap { (table.view(atColumn: 2, row: $0, makeIfNecessary: true) as? NSTableCellView)?.subviews.first as? NSTextField }
    let across = table.enclosingScrollView?.contentView.bounds.width ?? 0
    check(table.frame.width <= across && table.rect(ofColumn: 2).maxX > across - Look.inset.right, "the list of what the agent did is as wide as its window")
    let whole = NSTextField(wrappingLabelWithString: longest), lines = NSTextField(wrappingLabelWithString: Array(repeating: "A", count: Lately.saidLines).joined(separator: "\n"))
    whole.font = shown.first?.font; lines.font = whole.font
    let high = { (t: NSTextField) in t.cell?.cellSize(forBounds: NSRect(x: 0, y: 0, width: table.tableColumns[2].width, height: 1000)).height ?? 0 }
    check(shown.count == 4 && shown.prefix(2).allSatisfy { t in
        t.toolTip == longest && t.maximumNumberOfLines == Lately.saidLines && high(whole) <= high(lines) && high(lines) <= table.rect(ofRow: 0).height
    }, "a sentence of \(Lately.saidChars) characters is whole in its row, and in its tooltip")
    check([2, 3].allSatisfy { table.rect(ofRow: $0).height < table.rect(ofRow: 0).height }, "a short one, and a command, keep a row of one line")

    for (part, partFailed) in [programsSelfCheck(root: root), storeSelfCheck(root: root), setupSelfCheck(), flowSelfCheck(), signOutSelfCheck(root: root), updateSelfCheck(), updaterSelfCheck(root: root)] { checks += part; failed += partFailed }
    print(failed.isEmpty ? "self-check: \(checks) checks held" : "self-check: \(failed.count) of \(checks) failed:\n" + failed.map { "  \($0)" }.joined(separator: "\n"))
    return failed.isEmpty
}

/// Atelier's marks side by side: the menu bar's, connected and not, at its size and larger, as the theme tints them;
/// the pages' mark; the app's icon at the sizes the Finder shows it.
func marksPicture() -> NSWindow {
    func shown(_ image: NSImage, _ side: CGFloat, tinted: Bool) -> NSImageView {
        let v = NSImageView(image: image)
        v.imageScaling = .scaleProportionallyUpOrDown
        if tinted { v.contentTintColor = .labelColor }
        v.widthAnchor.constraint(equalToConstant: side).isActive = true
        v.heightAnchor.constraint(equalToConstant: side).isActive = true
        return v
    }
    let icon = Bundle.main.url(forResource: "Atelier", withExtension: "icns").flatMap(NSImage.init(contentsOf:)) ?? NSWorkspace.shared.icon(forFile: Bundle.main.bundlePath)
    let row = NSStackView(views: [shown(Look.ownMark(18, filled: true), 18, tinted: true), shown(Look.ownMark(18, filled: false), 18, tinted: true),
        shown(Look.ownMark(54, filled: true), 54, tinted: true), shown(Look.ownMark(54, filled: false), 54, tinted: true),
        shown(Look.ownMarkColoured(Look.markSize), Look.markSize, tinted: false)] + [16, 32, 64, 128].map { shown(icon, $0, tinted: false) })
    row.spacing = 24
    row.alignment = .centerY
    row.edgeInsets = NSEdgeInsets(top: 48, left: 32, bottom: 32, right: 32)
    return AppDelegate.window(row, title: Says.name)
}

/// The checklist as it stands at each part of a first run, for a home of no one, nothing asked of macOS.
func setupPictures(_ d: AppDelegate, most: CGFloat = .greatestFiniteMagnitude) -> [(String, NSWindow)] {
    func at(_ given: Set<Step>, skipped: Set<Step> = [], walked: Bool = false, first: Step? = nil) -> Setup {
        var s = Setup()
        for step in s.steps { s.seen[step] = given.contains(step) ? .given : [.automation, .network].contains(step) ? .undetermined : .missing }
        s.skipped = skipped
        if let first { s.seen[first] = .missing }
        if walked, let next = s.begin(), s.press(next) == .ask { s.answered(next, .missing) }
        if let first { s.seen[first] = .given }
        return s
    }
    /// At Automation: taken up again with nothing pressed, or pressed and answered so.
    func automation(_ answer: Step.Access?) -> Setup {
        var s = at([.fullDisk, .accessibility, .screen])
        guard let answer else { s.resume(asked: []); return s }
        if let next = s.begin(), s.press(next) == .ask { s.answered(next, answer) }
        return s
    }
    /// At the local network, pressed and answered so.
    func network(_ answer: Step.Access) -> Setup {
        var s = at([.fullDisk, .accessibility, .screen, .automation])
        if let next = s.begin(), s.press(next) == .ask { s.answered(next, answer) }
        return s
    }
    let named = "Bayard"
    let ends: [(String, Finish)] = [
        ("finish", Finish(agent: named, line: .connected)), ("finish-no-name", Finish(line: .connected)), ("finish-left", Finish(agent: named, line: .connected, left: 3)), ("finish-reopen", Finish(agent: named, line: .connected, left: 1, reopens: true)),
        ("finish-connecting", Finish()), ("finish-paused", Finish(agent: named, line: .paused)), ("finish-away", Finish(agent: named, line: .away, left: 1)),
    ]
    let lists: [(String, Setup)] = [
        ("setup-none", at([])), ("setup-no-prompt", at([], walked: true)), ("setup-prompt", at([.fullDisk], walked: true)),
        ("setup-some", at([.fullDisk, .accessibility], skipped: [.screen])), ("setup-command", at(Set(Step.permissions))),
        ("setup-skipped", at([.fullDisk], skipped: [.accessibility, .screen, .automation, .command])), ("setup-whole", at(Set(Step.allCases))),
    ]
    let shows = lists.map { ($0.0, AppDelegate.Checklist(setup: $0.1, agent: named)) }
        + [("setup-no-name", AppDelegate.Checklist(setup: at([]))), ("setup-screen", AppDelegate.Checklist(setup: at([.fullDisk, .accessibility], walked: true).onward, agent: named)),
           ("setup-resumed", AppDelegate.Checklist(setup: automation(nil), agent: named)), ("setup-automation-off", AppDelegate.Checklist(setup: automation(.missing), agent: named)),
           ("setup-automation-away", AppDelegate.Checklist(setup: automation(.away), agent: named)), ("setup-automation-again", AppDelegate.Checklist(setup: automation(.undetermined), agent: named)),
           ("setup-network", AppDelegate.Checklist(setup: network(.missing), agent: named)), ("setup-network-away", AppDelegate.Checklist(setup: network(.away), agent: named)),
           ("setup-network-again", AppDelegate.Checklist(setup: network(.unknown), agent: named)),
           ("setup-fresh", AppDelegate.Checklist(setup: at([.fullDisk], walked: true, first: .fullDisk), agent: named, fresh: [.fullDisk]))]
    return shows.map { name, s in (name, AppDelegate.window(AppDelegate.setupPage(s, home: "/Users/someone").view(target: d, most: most), title: Says.name)) }
        + (most < .greatestFiniteMagnitude ? [] : ends.map { name, f in (name, AppDelegate.window(f.page.view(target: d), title: Says.name)) })
}

/// Atelier's own window as it stands for someone, at the size it opens in, or `whole`, as high as its page.
func homePictures(_ d: AppDelegate, whole: Bool = false, most: CGFloat = 860) -> [(String, NSWindow)] {
    func at(_ given: Set<Step>, skipped: Set<Step> = []) -> Setup {
        var s = Setup()
        for step in s.steps { s.seen[step] = given.contains(step) ? .given : [.automation, .network].contains(step) ? .undetermined : .missing }
        s.skipped = skipped
        return s
    }
    let now = Date(), stamp = ISO8601DateFormatter()
    stamp.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let did: [[String: Any]] = [
        ["did": "ran", "command": "osascript -e 'tell application \"Notes\" to make new note'", "exit": 0], ["did": "copied", "folder": "Documents/Invoices"],
        ["did": "ran", "command": "python3 report.py --month 11", "folder": "Documents", "exit": 1], ["did": "looked", "folder": "Downloads"],
        ["did": "update", "said": Says.updated("0.33.0")], ["did": "looked", "folder": "Desktop"], ["did": "ran", "command": "df -h", "exit": 0],
    ]
    let done = Lately(did.enumerated().map { i, line in line.merging(["at": stamp.string(from: now.addingTimeInterval(TimeInterval(-60 * 7 * i)))]) { $1 } }).rows
    let some: [Needed: Needed.State] = [.microphone: .allowed, .camera: .notAsked, .bluetooth: .notAsked, .contacts: .refused, .calendar: .allowed, .reminders: .notAsked, .photos: .notAsked]
    let none = Dictionary(uniqueKeysWithValues: Needed.allCases.map { ($0, Needed.State.notAsked) })
    func home(_ line: Finish.Line, _ can: Home.Can, _ setup: Setup, _ needed: [Needed: Needed.State], did: [Lately.Row]? = done, terminal: Home.Terminal = .installed, newer: Newer? = nil, prompts: Home.Prompts? = .init(on: false)) -> Home {
        Home(newer: newer, prompts: line == .away ? nil : prompts, line: line, can: can, agent: "Bayard", person: line == .away ? "" : "ana", mac: "Anas-MacBook", list: AppDelegate.Checklist(setup: setup, agent: "Bayard"), needed: needed, did: did, terminal: terminal, versions: Says.versions("0.33.0", "0.33.0"))
    }
    let all = at(Set(Step.allCases))
    let shows: [(String, Home)] = [
        ("home-connected", home(.connected, .pause, all, some)), ("home-disconnect", home(.connected, .pause, all, some)),
        ("home-two-left", home(.connected, .pause, at([.fullDisk, .accessibility, .automation, .command], skipped: [.screen]), none, did: [], terminal: .none)),
        ("home-connecting", home(.connecting, .pause, all, some)), ("home-paused", home(.paused, .resume, all, some)),
        ("home-not-signed-in", home(.away, .connect, all, some, terminal: .unseen)),
        ("home-prompts-off", home(.connected, .pause, all, some)), ("home-prompts-consent", home(.connected, .pause, all, some)),
        ("home-prompts-on", home(.connected, .pause, all, some, prompts: .init(on: true))),
        ("home-prompts-refused-paused", home(.paused, .resume, all, some, prompts: .init(on: false, refused: "Prompts were not turned on: your agent is not given this Mac now. Press Resume first."))),
        ("home-prompts-refused-key-in-file", home(.connected, .pause, all, some, prompts: .init(refused: "Prompts were not turned on: on this Mac Atelier keeps its key in a file, which any program can read. They need the Atelier app that keeps it in your Keychain."))),
        ("home-newer", home(.connected, .pause, all, some, newer: Newer.told(newerSample, shell: "0.33.0"))),
        ("home-newer-no-version", home(.connected, .pause, all, some, newer: Newer(version: nil))),
    ]
    return shows.map { name, home in
        let w = HomeWindow.make(most: NSSize(width: 1280, height: most))
        w.view.show(home, target: d)
        let asks: Asks? = name == "home-disconnect" ? .disconnect : name == "home-prompts-consent" ? .prompts : nil
        if let asks { w.question = Question.make(asks.words(home.agent), target: d, asks.presses, most: w.frame.width) }
        if !whole, name.hasPrefix("home-prompts") { w.layoutIfNeeded(); w.view.prompts.scrollToVisible(w.view.prompts.bounds.insetBy(dx: 0, dy: -26)) }
        if whole { w.setContentSize(NSSize(width: w.frame.width, height: w.view.height)) }
        return (whole ? "\(name)-whole" : name, w)
    }
}

private let newerSample: [String: Any] = ["state": "app", "version": "1.0.0"]

/// An updater for which `version` waits to be put in place, that fetches, keeps and replaces nothing.
private func updaterSample(waits version: String) -> Updater {
    let kept = UpdaterKept(held: .init(version: version, folder: "", mark: ""))
    let app = AppUpdate.App(identifier: "", host: "", version: Programs.shellVersion, kind: "", macOS: [])
    return Updater(.init(keys: [], repository: "", app: app, vouched: { true }, place: { .good }, load: { try JSONEncoder().encode(kept) }, save: { _ in }, installs: true))
}

/// The menu's own items, written one under another: macOS draws the menu itself, and only on the screen.
func menuPicture(newer: Bool = false, waits: String? = nil) -> NSWindow {
    var o = Outside()
    o.seen = { _ in .unknown }; o.kept = { _ in nil }; o.keep = { _, _ in }; o.announce = { _ in }; o.front = { _, _ in }; o.official = true; o.host = { URL(string: "https://atelier.example.com") }; o.login.stands = { .on }; o.noteLogin = { _ in }
    let d = AppDelegate(o)
    d.heard(["state": "approved", "person": "ana"])
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true])
    if newer { d.heard(newerSample) }
    if let waits {
        let updater = updaterSample(waits: waits), until = Date().addingTimeInterval(5)
        d.updater = updater
        updater.heard("welcome", agent: nil, by: nil)
        while updater.kept == nil, Date() < until { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }
    }
    let menu = d.items()
    d.menuNeedsUpdate(menu)
    let rows = menu.items.map { i -> NSView in
        if i.isSeparatorItem { return Rule(270) }
        let mark = NSImageView()
        mark.image = i.image
        mark.contentTintColor = .labelColor
        mark.widthAnchor.constraint(equalToConstant: 18).isActive = true
        var under = ""
        if #available(macOS 14.4, *) { under = i.subtitle ?? "" }
        let words = Page.column([Look.line((i.state == .on ? "✓ " : "") + i.title, .menuFont(ofSize: 0), i.action == nil ? .secondaryLabelColor : .labelColor)] + (under.isEmpty ? [] : [Look.line(under, .menuFont(ofSize: NSFont.smallSystemFontSize), .secondaryLabelColor)]), spacing: 1)
        let row = NSStackView(views: [mark, words])
        row.spacing = 8
        return row
    }
    let all = Page.column(rows, spacing: 7)
    all.edgeInsets = NSEdgeInsets(top: 40, left: 16, bottom: 14, right: 16)
    return AppDelegate.window(all, title: Says.name)
}

private extension Setup { var onward: Setup { var s = self; _ = s.moved(); return s } }

/// The command's page in each of its states, for a home of no one, nothing asked of a shell.
func commandPictures(_ d: AppDelegate) -> [(String, NSWindow)] {
    let home = "/Users/someone", file = Command.file(home)
    let plain = Command.Plan(file: file, profiles: ["\(home)/.zprofile", "\(home)/.zshrc"], other: nil, served: false, taken: false)
    let other = Command.Plan(file: file, profiles: ["\(home)/.zshrc", "\(home)/.zprofile"], other: "\(home)/.npm-global/bin/atelier", served: false, taken: false)
    let shadowed = Command.Plan(file: file, profiles: ["\(home)/.zshrc", "\(home)/.zprofile"], other: "\(home)/.npm-global/bin/atelier", served: false, taken: false, ours: true)
    let kept = "\(Command.bin(home))/\(Command.keptBase)"
    let taken = Command.Plan(file: file, profiles: [], other: nil, served: true, taken: true, keptAs: kept)
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    let finds = Command.Found(path: ["\(home)/.local/bin", "/usr/bin"], atelier: file, version: version)
    let found = Command.Seen(login: finds, window: finds), apart = Command.Seen(login: .init(path: ["/usr/bin"], atelier: nil), window: finds)
    let lost = Command.Seen(login: finds, window: .init(path: ["\(home)/.npm-global/bin", "\(home)/.local/bin"], atelier: "\(home)/.npm-global/bin/atelier"))
    let shows: [(String, AppDelegate.CommandShows)] = [
        ("command-wait", .wait(Says.commandLooks)), ("command-offer", .offer(plain)), ("command-offer-other", .offer(other)), ("command-offer-window", .offer(shadowed)), ("command-move", .move), ("command-taken", .offer(taken)),
        ("command-installed", .done(found, .init(changed: [file, "\(home)/.zprofile"]))),
        ("command-replaced", .done(found, .init(changed: [file], kept: kept))),
        ("command-installed-window", .done(apart, .init(changed: [file, "\(home)/.zshrc"], kept: kept))),
        ("command-not-first", .done(lost, .init(changed: [file]))), ("command-unchecked", .done(nil, .init(changed: [file, "\(home)/.zshrc"]))),
    ]
    return shows.map { name, s in (name, AppDelegate.window(AppDelegate.commandPage(s, home: home, agent: "Bayard").view(target: d), title: Says.name)) }
}

if ProcessInfo.processInfo.environment["ATELIER_APP_CHECK"] != nil { exit(selfCheck() ? 0 : 1) }
if let list = ProcessInfo.processInfo.environment["ATELIER_APP_CHECK_UPDATE"] { exit(AppUpdate.releaseHolds(list) ? 0 : 1) }
let app = NSApplication.shared
if let folder = ProcessInfo.processInfo.environment["ATELIER_APP_PICTURES"] { snapshots(into: folder); exit(0) }
if ProcessInfo.processInfo.environment[Installer.startsVariable] != nil { StartsAlone.run(app) }
let delegate = AppDelegate()
delegate.updater = Updater.own()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
