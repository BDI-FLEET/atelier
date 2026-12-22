// The Atelier app for a Mac: the person's side of this computer's connection to her agent. It starts the connect
// program it carries (`atelier connect app`), reads what that run says, one JSON object a line, and answers it with her
// presses. It keeps nothing itself: what this computer gives, its key and its sign-in are the program's.
import AppKit

/// What the app says to her, in one place.
enum Says {
    static let name = "Atelier"
    static let notConnected = "Not connected"
    static let connecting = "Connecting…"
    static let connected = "Connected"
    static func connectedTo(_ agent: String) -> String { "Connected to \(agent)" }
    static let pausedHead = "Paused"
    static let pausedUnder = "Your agent cannot run anything on this Mac.\nYour own atelier ssh still works, and Disconnect closes both."
    static let noProgram = "The app's own program was not found: install the app again."
    static let open = "Open Atelier…"
    static let lately = "What your agent did…"
    static let pause = "Pause"
    static let resume = "Resume"
    static let disconnect = "Disconnect"
    static let connectAgain = "Connect"
    static let quit = "Quit Atelier"
    static let signinTitle = "Sign in to connect this Mac"
    static let signinBody = "Your browser opened the sign-in page. Sign in there and approve this Mac. Before you approve, check that the page shows this code and these two keys."
    static let signinOpen = "Open the sign-in page again"
    static func asksTitle(_ mac: String) -> String { "Connect \(mac) to your agent?" }
    static let asksBody = "Your agent will be able to run any command on this Mac, as you, and reach everything you can reach here: your files, your apps, your keys and your logins. Nothing asks you first."
    static let asksNote = "You see what it did in this app, and you can pause or disconnect at any time. A message, web page or file your agent reads can try to talk it into something: connect only a Mac you would let your agent sit at."
    static let connect = "Connect this Mac"
    static let notNow = "Not now"
    static let heldTitle = "This Mac is already connected by the older atelier program"
    static let heldBody = "The app can take over that connection. The older program stops holding it."
    static let takeOver = "Use the app"
    static let leave = "Leave it"
    static let endedTitle = "Not connected"
    static let latelyTitle = "What your agent did on this Mac"
    static let code = "Code", thisKey = "This Mac's key", systemKey = "The system's key"
    static let diskTitle = "Let Atelier read every folder"
    static let diskBody = "macOS asks about each protected folder one at a time: Desktop, Documents, Downloads and your other disks.\n\nGive Atelier Full Disk Access, and those questions end. After an update of Atelier, macOS may ask you to switch it on again."
    static let diskSteps = "1. Press Open System Settings.\n2. Switch on Atelier in the list (add it with + if it is not there).\n3. Come back here."
    static let diskUnchecked = "Whether Atelier has this access could not be checked on this Mac."
    static let diskReopen = "macOS may ask you to quit and reopen Atelier: do that, then this page goes."
    static let diskGiven = "Atelier can read every folder now."
    static let diskOpen = "Open System Settings"
    static let diskDone = "Done"
    static let diskMenu = "Let Atelier read every folder…"
    static let commandMenu = "Install the atelier command…"
    static let commandRemove = "Remove the atelier command"
    static let commandTitle = "Install the atelier command"
    static let commandBody = "With it, a terminal on this Mac knows atelier: atelier ssh opens a shell in your own computer, atelier ask asks your agent a question, and a program on this Mac can do the same.\n\nInstall places one small file in a folder of your own, with no administrator password. The file runs the program inside this app, so it keeps working when the app is updated."
    static let commandFile = "The file"
    static func commandAddedTo(_ profile: String) -> String { "Added to \(profile)" }
    static func commandLineNote(_ folder: String) -> String { "The line puts \(folder) first among the folders a new terminal looks in, and its comment names Atelier. Nothing else on your Mac is changed. Remove the atelier command, in the menu, takes the file and the line out again." }
    static func commandOnPath(_ folder: String) -> String { "A new terminal already looks in \(folder) first, so nothing else on your Mac is changed. Remove the atelier command, in the menu, takes the file out again." }
    static func commandOther(_ found: String, _ folder: String, first: Bool) -> String {
        "A terminal finds another atelier today, at \(found). It is left as it is. " + (first ? "The one this app places is found first, since \(folder) comes before it." : "The one this app places is found first only if \(folder) comes before it: the line puts it there.")
    }
    static let commandMove = "Move Atelier into your Applications folder, then install the command."
    static let commandMoveWhy = "macOS runs an app from a temporary place until it is moved into Applications, and a command placed now could not find the app later."
    static func commandTaken(_ file: String) -> String { "\(file) is already there and is not Atelier's. Install would replace it, so nothing is installed and it is left as it is." }
    static let commandInstall = "Install"
    static let commandDoneTitle = "The atelier command is installed"
    static func commandFinds(_ version: String) -> String { "A new terminal window now finds atelier \(version)." }
    static let commandNoAnswer = "A new terminal window now finds the atelier command, but it gave no version: the Atelier app it runs was not found."
    static func commandFindsOther(_ path: String) -> String { "A new terminal window finds \(path) instead of the one this app placed." }
    static let commandFindsNone = "A new terminal window does not find atelier."
    static let commandUnchecked = "Whether a new terminal window finds it could not be checked."
    static let commandLineAdded = "Line added to"
    static let commandFailedTitle = "The atelier command was not changed"
    static func commandFailed(_ why: String) -> String { "It could not be done: \(why)" }
    static let commandDone = "Done"
}

/// Whether macOS gives this process Full Disk Access, read from places it opens only with that access: each is opened
/// for reading and closed at once, never read, and a refusal there raises no dialog.
enum FullDisk {
    enum Access { case given, notGiven, unknown }
    static let places = ["Library/Application Support/com.apple.TCC/TCC.db", "Library/Safari/Bookmarks.plist", "Library/Safari/CloudTabs.db"]
    static let settings = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")!
    /// How often the page asks again while it is open, in seconds.
    static let every: TimeInterval = 2
    /// The defaults' key that says the page was shown on its own once.
    static let asked = "fullDiskAsked"

    /// The first place that is there decides: opened, given; refused, not given. None there: unknown.
    static func check() -> Access {
        let home = FileManager.default.homeDirectoryForCurrentUser
        for place in places {
            let fd = open(home.appendingPathComponent(place).path, O_RDONLY)
            if fd >= 0 { close(fd); return .given }
            if errno == EPERM || errno == EACCES { return .notGiven }
        }
        return .unknown
    }
}

func hasFullDiskAccess() -> Bool { FullDisk.check() == .given }

/// The `atelier` command this app places for a terminal: a small script in a folder of her own that runs the app's own
/// node with the app's own program, and, only where her login shell would not find that folder first, one marked line
/// in her shell's profile that puts it first. Every path comes from the `home` it is handed.
enum Command {
    static let folder = ".local/bin", name = "atelier"
    /// The script's second line, by which a file is known as this app's.
    static let marker = "# The atelier command of the Atelier app: it runs the app's own node with the app's own program."
    /// The one line it adds to a profile, its comment naming Atelier.
    static let line = "export PATH=\"$HOME/.local/bin:$PATH\" # added by the Atelier app for its atelier command"
    /// The places the script looks for the app, in order, before the one recorded when it was placed.
    static let fixed = ["/Applications/Atelier.app", "$HOME/Applications/Atelier.app"]
    /// Every profile a line may have been added to.
    static let profilesAll = [".zprofile", ".bash_profile", ".bash_login", ".profile"]
    /// The defaults' key that says the page was shown on its own once.
    static let asked = "commandAsked"
    /// How long a login shell is given to answer, in seconds.
    static let wait: TimeInterval = 5
    static let begin = "@@atelier-command-begin@@", end = "@@atelier-command-end@@"

    /// What a login shell found: the folders it looks in, in order, the atelier it runs, and what that said to --version.
    struct Found: Equatable { var path: [String]; var atelier: String?; var version: String? = nil }

    /// What Install would do: the file, the profiles the line goes into (none where it is not needed), and another
    /// atelier a terminal finds today, with whether this app's would come first.
    struct Plan { let file: String; let profiles: [String]; let other: String?; let otherAfter: Bool; let taken: Bool }

    static func home(_ env: [String: String] = ProcessInfo.processInfo.environment) -> String { env["HOME"] ?? NSHomeDirectory() }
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

    static func script(recorded: String, fixed: [String] = Command.fixed) -> String { script(places: fixed.map { "\"\($0)\"" } + [quoted(recorded)]) }
    /// The script: the first of `places` (sh words) that holds a node and a cli.js runs them with every word it was given.
    static func script(places: [String]) -> String {
        """
        #!/bin/sh
        \(marker)
        for app in \(places.joined(separator: " ")); do
          [ -x "$app/Contents/Resources/node" ] && [ -f "$app/Contents/Resources/program/cli.js" ] && exec "$app/Contents/Resources/node" "$app/Contents/Resources/program/cli.js" "$@"
        done
        echo "atelier: the Atelier app was not found: it is expected in /Applications or in ~/Applications." >&2
        exit 127

        """
    }

    /// The profiles the line goes into: zsh's always, and for bash the one file of its three bash reads, its first that
    /// is there, `.bash_profile` where none is.
    static func profiles(shell: String, home: String, exists: (String) -> Bool) -> [String] {
        var files = ["\(home)/.zprofile"]
        if (shell as NSString).lastPathComponent == "bash" {
            let read = [".bash_profile", ".bash_login", ".profile"].map { "\(home)/\($0)" }
            files.append(read.first(where: exists) ?? read[0])
        }
        return files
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

    /// Whether `path` is a script this app placed.
    static func isOurs(_ path: String) -> Bool {
        guard let data = FileManager.default.contents(atPath: path), let text = String(data: data, encoding: .utf8) else { return false }
        return text.components(separatedBy: "\n").contains(marker)
    }

    /// Installed: the file is there, it is this app's script, and her login shell finds it first.
    static func installed(_ found: Found?, home: String) -> Bool { isOurs(file(home)) && found.map { isFirst($0, home: home) } == true }

    /// Whether anything Install placed is there: the script, or the line in a profile.
    static func placed(home: String) -> Bool {
        isOurs(file(home)) || profilesAll.contains { name in
            FileManager.default.contents(atPath: "\(home)/\(name)").flatMap { String(data: $0, encoding: .utf8) }?.components(separatedBy: "\n").contains(line) == true
        }
    }

    static func plan(_ found: Found, home: String, shell: String, exists: (String) -> Bool = FileManager.default.fileExists) -> Plan {
        let target = file(home)
        let other = found.atelier.flatMap { normal($0, home) == normal(target, home) ? nil : $0 }
        return Plan(file: target, profiles: needsLine(found, home: home) ? profiles(shell: shell, home: home, exists: exists) : [],
                    other: other, otherAfter: other != nil && !needsLine(found, home: home), taken: exists(target) && !isOurs(target))
    }

    /// The text without the line, every other line as it was.
    static func without(_ text: String) -> String { text.components(separatedBy: "\n").filter { $0 != line }.joined(separator: "\n") }

    enum Refused: Error, LocalizedError {
        case taken(String)
        var errorDescription: String? { switch self { case .taken(let f): return Says.commandTaken(f) } }
    }

    /// Places the script for the app at `app` and, as `plan` says, the line in each profile that does not hold it yet: → every file changed.
    static func install(app: String, home: String, plan: Plan, fixed: [String] = Command.fixed) throws -> [String] {
        let fm = FileManager.default
        if plan.taken || (fm.fileExists(atPath: plan.file) && !isOurs(plan.file)) { throw Refused.taken(shown(plan.file, home)) }
        try fm.createDirectory(atPath: bin(home), withIntermediateDirectories: true)
        try script(recorded: app, fixed: fixed).write(toFile: plan.file, atomically: true, encoding: .utf8)
        try fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: plan.file)
        var changed = [plan.file]
        for profile in plan.profiles {
            let data = fm.contents(atPath: profile) ?? Data()
            if String(decoding: data, as: UTF8.self).components(separatedBy: "\n").contains(line) { continue }
            if !fm.fileExists(atPath: profile) { fm.createFile(atPath: profile, contents: nil, attributes: [.posixPermissions: 0o644]) }
            let h = try FileHandle(forWritingTo: URL(fileURLWithPath: profile))
            defer { try? h.close() }
            try h.seekToEnd()
            try h.write(contentsOf: Data(((data.isEmpty || data.last == 0x0a ? "" : "\n") + line + "\n").utf8))
            changed.append(profile)
        }
        return changed
    }

    /// Takes out what Install placed: the script where it is this app's, and the line from each profile; a profile
    /// left empty by that removed. → every file changed.
    static func remove(home: String) throws -> [String] {
        let fm = FileManager.default, target = file(home)
        var changed: [String] = []
        if isOurs(target) { try fm.removeItem(atPath: target); changed.append(target) }
        for name in profilesAll {
            let profile = "\(home)/\(name)"
            guard let data = fm.contents(atPath: profile), let text = String(data: data, encoding: .utf8) else { continue }
            let kept = without(text)
            guard kept != text else { continue }
            if kept.isEmpty { try fm.removeItem(atPath: profile) } else { try kept.write(toFile: profile, atomically: false, encoding: .utf8) }
            changed.append(profile)
        }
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

    /// Her login shell asked, with no terminal and nothing to read, what it finds: nil where it did not answer within `wait`.
    static func probe(shell: String, env: [String: String], version: Bool, wait: TimeInterval = Command.wait) -> Found? {
        let p = Process(), out = Pipe()
        p.executableURL = URL(fileURLWithPath: shell)
        p.arguments = ["-lc", probeText(version: version)]
        p.environment = env
        p.standardInput = FileHandle.nullDevice
        p.standardOutput = out
        p.standardError = FileHandle.nullDevice
        let ended = DispatchSemaphore(value: 0), read = DispatchSemaphore(value: 0)
        var data = Data()
        p.terminationHandler = { _ in ended.signal() }
        do { try p.run() } catch { return nil }
        DispatchQueue.global().async { data = out.fileHandleForReading.readDataToEndOfFile(); read.signal() }
        if ended.wait(timeout: .now() + wait) == .timedOut { p.terminate(); return nil }
        guard read.wait(timeout: .now() + 1) == .success else { return nil }
        return parse(String(decoding: data, as: UTF8.self))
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
    private let process = Process()
    private let input = Pipe(), output = Pipe()
    private var rest = Data()
    var said: (([String: Any]) -> Void)?
    var over: (() -> Void)?

    /// The program, the node that runs it and the host the app connects to: each as the installer set it for this
    /// person (the app's own defaults: `program`, `node`, `host`), else as the app carries it (its Resources and its
    /// Info.plist), a variable of the environment first for a build under trial.
    static func places() -> (node: URL, program: URL, host: String)? {
        let env = ProcessInfo.processInfo.environment, res = Bundle.main.resourceURL, set = UserDefaults.standard
        let info = { (key: String) in Bundle.main.object(forInfoDictionaryKey: key) as? String }
        let named = env["ATELIER_APP_NODE"] ?? set.string(forKey: "node") ?? info("AtelierNode")
        let node = named.map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("node")
        let program = (env["ATELIER_APP_PROGRAM"] ?? set.string(forKey: "program")).map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("program/cli.js")
        let host = env["ATELIER_APP_HOST"] ?? set.string(forKey: "host") ?? info("AtelierHost")
        guard let n = node, let p = program, let h = host, !h.isEmpty,
              FileManager.default.isExecutableFile(atPath: n.path), FileManager.default.fileExists(atPath: p.path) else { return nil }
        return (n, p, h)
    }

    func start() -> Bool {
        guard let at = Run.places() else { return false }
        process.executableURL = at.node
        process.arguments = [at.program.path, "connect", "app", "--host", at.host]
        process.standardInput = input
        process.standardOutput = output
        output.fileHandleForReading.readabilityHandler = { [weak self] h in
            let data = h.availableData
            DispatchQueue.main.async { self?.read(data) }
        }
        process.terminationHandler = { [weak self] _ in DispatchQueue.main.async { self?.over?() } }
        do { try process.run() } catch { return false }
        return true
    }

    private func read(_ data: Data) {
        rest.append(data)
        while let end = rest.firstIndex(of: 0x0a) {
            let line = rest.subdata(in: rest.startIndex..<end)
            rest.removeSubrange(rest.startIndex...end)
            if let o = try? JSONSerialization.jsonObject(with: line) as? [String: Any] { said?(o) }
        }
    }

    func say(_ word: String, _ value: Bool = true) {
        guard process.isRunning, let line = try? JSONSerialization.data(withJSONObject: [word: value]) else { return }
        input.fileHandleForWriting.write(line + Data([0x0a]))
    }

    func end() {
        say("end")
        try? input.fileHandleForWriting.close()
    }
}

/// How the app looks, in one place: its marks, its sizes and its colours, each the system's own so it follows light and dark.
enum Look {
    static let width: CGFloat = 460
    static let inset = NSEdgeInsets(top: 48, left: 32, bottom: 24, right: 32)
    static let markSize: CGFloat = 44
    /// How wide a fact's value is drawn before it goes on to a next line: a key is shown whole, never cut.
    static let factWidth: CGFloat = 250
    static func mark(_ name: String, _ size: CGFloat, _ weight: NSFont.Weight = .regular) -> NSImage? {
        NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(.init(pointSize: size, weight: weight))
    }
    static let connected = "link.circle.fill", away = "link.circle", paused = "pause.circle", working = "circle.dotted"
    /// Atelier's own mark, four rounded squares two by two, as icon.svg draws it: each square's top left in a box of
    /// `markBox`, its colour, and its weight when the mark is drawn in one colour.
    static let markBox: CGFloat = 24, markSquare: CGFloat = 8, markRound: CGFloat = 2
    static let markSquares: [(x: CGFloat, y: CGFloat, colour: NSColor, weight: CGFloat)] = [
        (3, 3, rgb(0xF2ECE0), 1), (13, 3, rgb(0x837C6F), 0.45), (3, 13, rgb(0x837C6F), 0.45), (13, 13, rgb(0xE6C178), 1),
    ]
    /// The dark ground the mark sits on in the app's icon, and on its pages.
    static let markGround = rgb(0x211E1A)
    static func rgb(_ hex: Int) -> NSColor {
        NSColor(srgbRed: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
    /// The mark's squares as paths in a square of `side`, the four of them filling `fill` of it, centred.
    static func markPaths(_ side: CGFloat, fill: CGFloat) -> [NSBezierPath] {
        let k = side * fill / (markBox - 2 * 3), at = (side - k * (markBox - 2 * 3)) / 2 - 3 * k
        return markSquares.map { NSBezierPath(roundedRect: NSRect(x: at + $0.x * k, y: at + $0.y * k, width: markSquare * k, height: markSquare * k), xRadius: markRound * k, yRadius: markRound * k) }
    }
    /// The mark for the menu bar, a template image the system colours: the two grey squares lighter so it reads in one
    /// colour; whole where `filled`, else the squares' outlines alone.
    static func ownMark(_ side: CGFloat, filled: Bool) -> NSImage {
        let image = NSImage(size: NSSize(width: side, height: side), flipped: true) { _ in
            for (path, square) in zip(markPaths(side, fill: 0.9), markSquares) {
                NSColor.black.withAlphaComponent(square.weight).set()
                if filled { path.fill() } else { path.lineWidth = side / 16; path.stroke() }
            }
            return true
        }
        image.isTemplate = true
        return image
    }
    /// The mark in its own colours on its dark rounded ground, as the app's icon draws it: for the pages, in both themes.
    static func ownMarkColoured(_ side: CGFloat) -> NSImage {
        NSImage(size: NSSize(width: side, height: side), flipped: true) { _ in
            markGround.set()
            NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: side, height: side), xRadius: side * 0.225, yRadius: side * 0.225).fill()
            for (path, square) in zip(markPaths(side, fill: 0.66), markSquares) { square.colour.set(); path.fill() }
            return true
        }
    }
    static let title = NSFont.systemFont(ofSize: 20, weight: .semibold)
    static let body = NSFont.systemFont(ofSize: 13)
    static let small = NSFont.systemFont(ofSize: 12)
    static let mono = NSFont.monospacedSystemFont(ofSize: 12, weight: .regular)
    /// A menu item's title over a smaller grey line, where the system has no subtitle of its own.
    static func twoLines(_ head: String, _ under: String) -> NSAttributedString {
        let both = NSMutableAttributedString(string: head, attributes: [.font: NSFont.menuFont(ofSize: 0)])
        both.append(NSAttributedString(string: "\n" + under, attributes: [.font: NSFont.menuFont(ofSize: NSFont.smallSystemFontSize), .foregroundColor: NSColor.secondaryLabelColor]))
        return both
    }
}

/// A quiet rounded panel behind a few lines: the note under Connect, the code and the keys of a sign-in.
final class Panel: NSView {
    init(_ inner: NSView) {
        super.init(frame: .zero)
        wantsLayer = true
        layer?.cornerRadius = 10
        inner.translatesAutoresizingMaskIntoConstraints = false
        addSubview(inner)
        NSLayoutConstraint.activate([
            inner.topAnchor.constraint(equalTo: topAnchor, constant: 12), inner.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -12),
            inner.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14), inner.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -14),
        ])
    }
    required init?(coder: NSCoder) { nil }
    override func updateLayer() { layer?.backgroundColor = NSColor.quaternaryLabelColor.withAlphaComponent(0.12).cgColor }
}

/// One page of the app's window: a mark, a title, what it says, a quiet panel where it has one, and its buttons.
struct Page {
    var mark: String, tint: NSColor = .controlAccentColor
    /// Atelier's own mark in place of `mark`.
    var own = false
    var title: String, body: String
    var note: String? = nil
    var facts: [(String, String)] = []
    var buttons: [(String, Selector)]

    func view(target: AnyObject) -> NSView {
        let icon = NSImageView()
        icon.image = own ? Look.ownMarkColoured(Look.markSize) : Look.mark(mark, Look.markSize, .light)
        if !own { icon.contentTintColor = tint }
        let head = NSTextField(wrappingLabelWithString: title)
        head.font = Look.title
        let text = NSTextField(wrappingLabelWithString: body)
        text.font = Look.body
        text.textColor = .secondaryLabelColor
        var views: [NSView] = [icon, head, text]
        if !facts.isEmpty {
            let grid = NSGridView(views: facts.map { fact in
                let name = NSTextField(labelWithString: fact.0), value = NSTextField(wrappingLabelWithString: fact.1)
                name.font = Look.small; name.textColor = .secondaryLabelColor
                name.setContentCompressionResistancePriority(.required, for: .horizontal)
                value.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
                value.font = Look.mono; value.isSelectable = true; value.lineBreakMode = .byCharWrapping; value.preferredMaxLayoutWidth = Look.factWidth
                return [name, value]
            })
            grid.rowSpacing = 6; grid.columnSpacing = 14
            views.append(Panel(grid))
        }
        if let note {
            let quiet = NSTextField(wrappingLabelWithString: note)
            quiet.font = Look.small
            quiet.textColor = .secondaryLabelColor
            views.append(Panel(quiet))
        }
        let row = NSStackView(views: [NSView()] + buttons.enumerated().map { i, b in
            let button = NSButton(title: b.0, target: target, action: b.1)
            button.controlSize = .large
            if i == buttons.count - 1 { button.keyEquivalent = "\r" }
            return button
        })
        row.orientation = .horizontal
        row.spacing = 10
        views.append(row)
        let stack = NSStackView(views: views)
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 14
        stack.setCustomSpacing(18, after: icon)
        stack.setCustomSpacing(8, after: head)
        stack.setCustomSpacing(22, after: views[views.count - 2])
        stack.edgeInsets = Look.inset
        stack.translatesAutoresizingMaskIntoConstraints = false
        let content = NSView()
        content.addSubview(stack)
        let inner = Look.width - Look.inset.left - Look.inset.right
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: content.topAnchor), stack.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor), stack.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            content.widthAnchor.constraint(equalToConstant: Look.width),
            row.widthAnchor.constraint(equalToConstant: inner),
        ] + views.dropFirst().dropLast().map { $0.widthAnchor.constraint(equalToConstant: inner) })
        return content
    }
}

/// The list of what the agent did, as a table: when, what, and the command or the folder.
final class Lately: NSObject, NSTableViewDataSource, NSTableViewDelegate {
    struct Row { let when: String, what: String, about: String, off: Bool }
    private(set) var rows: [Row] = []
    private static let did: [String: String] = [
        "ran": "Ran", "run-asked": "Asked to run", "run-declined": "You said no", "run-unanswered": "Not answered",
        "run-refused": "Refused", "run-stopped": "Stopped",
        "looked": "Looked into", "copied": "Copied", "allowed": "You gave", "removed": "You took back", "asked": "Asked for",
        "declined": "You said no", "refused": "Refused",
    ]
    private static let off: Set<String> = ["run-refused", "refused", "run-declined", "declined", "run-unanswered", "run-stopped"]
    private static let stamp: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private static let shown: DateFormatter = { let f = DateFormatter(); f.dateFormat = "d MMM  HH:mm"; return f }()

    init(_ lines: [[String: Any]]) {
        rows = lines.map { l in
            let word = l["did"] as? String ?? "", exit = l["exit"] as? Int
            let when = (l["at"] as? String).flatMap { Lately.stamp.date(from: $0) }.map { Lately.shown.string(from: $0) } ?? ""
            var what = Lately.did[word] ?? word.replacingOccurrences(of: "-", with: " ").capitalized
            if word == "ran", let exit, exit != 0 { what += " · exit \(exit)" }
            let command = l["command"] as? String, folder = l["folder"] as? String
            let about = [command, command != nil ? folder.map { "in \($0)" } : folder].compactMap { $0 }.joined(separator: "   ")
            return Row(when: when, what: what, about: about, off: Lately.off.contains(word) || (word == "ran" && (exit ?? 0) != 0))
        }
    }

    func numberOfRows(in tableView: NSTableView) -> Int { rows.count }

    func tableView(_ tableView: NSTableView, viewFor column: NSTableColumn?, row: Int) -> NSView? {
        let r = rows[row], id = column?.identifier.rawValue ?? ""
        let text = NSTextField(labelWithString: id == "when" ? r.when : id == "what" ? r.what : r.about)
        text.font = id == "about" ? Look.mono : id == "what" ? .systemFont(ofSize: 12, weight: .medium) : Look.small
        text.textColor = id == "when" ? .secondaryLabelColor : r.off && id == "what" ? .systemOrange : .labelColor
        text.lineBreakMode = .byTruncatingMiddle
        text.toolTip = id == "about" ? r.about : nil
        let cell = NSTableCellView()
        text.translatesAutoresizingMaskIntoConstraints = false
        cell.addSubview(text)
        NSLayoutConstraint.activate([text.leadingAnchor.constraint(equalTo: cell.leadingAnchor), text.trailingAnchor.constraint(equalTo: cell.trailingAnchor), text.centerYAnchor.constraint(equalTo: cell.centerYAnchor)])
        return cell
    }

    func view() -> NSView {
        let table = NSTableView()
        for (id, title, width) in [("when", "When", 110.0), ("what", "What", 150.0), ("about", "Command or folder", 420.0)] {
            let c = NSTableColumn(identifier: .init(id))
            c.title = title; c.width = width
            table.addTableColumn(c)
        }
        table.dataSource = self; table.delegate = self
        table.usesAlternatingRowBackgroundColors = true
        table.rowHeight = 24
        table.style = .inset
        table.allowsEmptySelection = true
        let scroll = NSScrollView()
        scroll.documentView = table
        scroll.hasVerticalScroller = true
        return scroll
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private var item: NSStatusItem!
    private var run: Run?
    private var window: NSWindow?
    private var latelyWindow: NSWindow?
    private var latelyRows: Lately?
    private var state = "none", paused = false, person = "", agent = "", why = ""
    private var diskWindow: NSWindow?
    private var diskTimer: Timer?
    private var diskOpened = false
    private var commandWindow: NSWindow?
    /// What her login shell found when last asked: nil before it answered, or where it did not.
    private var commandFound: Command.Found?
    private var commandAsking = false

    func applicationDidFinishLaunching(_ note: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        menu()
        connect()
        askShell()
        NotificationCenter.default.addObserver(self, selector: #selector(cameBack), name: NSApplication.didBecomeActiveNotification, object: nil)
    }

    func applicationWillTerminate(_ note: Notification) { run?.end() }

    // MARK: the run

    @objc private func connect() {
        guard run == nil else { return }
        let r = Run()
        r.said = { [weak self] o in self?.heard(o) }
        r.over = { [weak self] in self?.run = nil; if self?.state != "ended" { self?.state = "none" }; self?.menu() }
        guard r.start() else { state = "ended"; why = Says.noProgram; show(); menu(); return }
        run = r
        state = "connecting"
        menu()
    }

    private func heard(_ o: [String: Any]) {
        guard let s = o["state"] as? String else { return }
        switch s {
        case "signin": state = s; show(signin: o)
        case "approved": person = o["person"] as? String ?? ""
        case "asks": state = s; show(asks: o["name"] as? String ?? Host.current().localizedName ?? "this Mac")
        case "held": state = s; show()
        case "holds":
            state = "holds"; paused = o["paused"] as? Bool ?? false
            if let a = o["agent"] as? String, !a.isEmpty { agent = a }
            window?.close(); window = nil
            askDiskOnce()
            askCommandOnce()
        case "did": show(lately: o["lines"] as? [[String: Any]] ?? [])
        case "ended": state = s; why = o["why"] as? String ?? ""; if !why.isEmpty { show() }
        default: break
        }
        menu()
    }

    // MARK: the menu

    private func menu() {
        let m = NSMenu()
        let head: String, under: String, mark: String
        switch state {
        case "holds" where paused: head = Says.pausedHead; under = Says.pausedUnder; mark = Look.paused
        case "holds": head = agent.isEmpty ? Says.connected : Says.connectedTo(agent); under = person; mark = Look.connected
        case "none", "ended": head = Says.notConnected; under = ""; mark = Look.away
        default: head = Says.connecting; under = ""; mark = Look.working
        }
        let top = m.addItem(withTitle: head, action: nil, keyEquivalent: "")
        top.image = Look.mark(mark, 15)
        if !under.isEmpty {
            if #available(macOS 14.4, *) { top.subtitle = under } else { top.attributedTitle = Look.twoLines(head, under) }
        }
        m.addItem(.separator())
        if state == "holds" {
            add(m, Says.lately, #selector(lately), "list.bullet")
            add(m, paused ? Says.resume : Says.pause, #selector(pauseOrResume), paused ? "play" : "pause")
            add(m, Says.disconnect, #selector(disconnect), "xmark.circle")
        } else if run == nil {
            add(m, Says.connectAgain, #selector(connect), "link")
        } else if window != nil {
            add(m, Says.open, #selector(front), "macwindow")
        }
        if !hasFullDiskAccess() { add(m, Says.diskMenu, #selector(showDisk), "folder") }
        let home = Command.home(), app = Bundle.main.bundlePath
        if Command.carried(app), !Command.installed(commandFound, home: home) { add(m, Says.commandMenu, #selector(showCommand), "terminal") }
        if Command.placed(home: home) { add(m, Says.commandRemove, #selector(removeCommand), "trash") }
        m.addItem(.separator())
        m.addItem(withTitle: Says.quit, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        m.delegate = self
        item.menu = m
        let image = mark == Look.paused ? Look.mark(mark, 16, .medium) : Look.ownMark(18, filled: mark == Look.connected)
        image?.isTemplate = true
        item.button?.image = image
        item.button?.toolTip = under.isEmpty ? head : "\(head)\n\(under)"
    }

    /// The Full Disk Access item, as the check answers when the menu opens: removed once given, put back before Quit else.
    func menuNeedsUpdate(_ m: NSMenu) {
        let shown = m.items.firstIndex { $0.action == #selector(showDisk) }, wanted = !hasFullDiskAccess()
        if let at = shown, !wanted { m.removeItem(at: at) }
        if shown == nil, wanted, let before = m.items.lastIndex(where: { $0.isSeparatorItem }) {
            add(m, Says.diskMenu, #selector(showDisk), "folder", at: before)
        }
    }

    private func add(_ m: NSMenu, _ title: String, _ action: Selector, _ mark: String, at: Int? = nil) {
        let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
        m.insertItem(i, at: at ?? m.numberOfItems)
        i.target = self
        i.image = Look.mark(mark, 13)
    }

    @objc private func lately() { run?.say("lately") }
    @objc private func pauseOrResume() { run?.say(paused ? "resume" : "pause") }
    @objc private func disconnect() { run?.end() }
    @objc private func front() { NSApp.activate(ignoringOtherApps: true); window?.makeKeyAndOrderFront(nil) }

    // MARK: the window

    private var signinLink: URL?

    static func signinPage(_ o: [String: Any]) -> Page {
        Page(mark: "person.badge.key", own: true, title: Says.signinTitle, body: Says.signinBody,
             facts: [(Says.code, o["code"] as? String ?? ""), (Says.thisKey, o["thisKey"] as? String ?? ""), (Says.systemKey, o["systemKey"] as? String ?? "")],
             buttons: [(Says.signinOpen, #selector(openSignin))])
    }
    static func asksPage(_ mac: String) -> Page {
        Page(mark: "laptopcomputer.and.arrow.down", own: true, title: Says.asksTitle(mac), body: Says.asksBody, note: Says.asksNote,
             buttons: [(Says.notNow, #selector(declined)), (Says.connect, #selector(agreed))])
    }
    static func heldPage() -> Page {
        Page(mark: "arrow.triangle.2.circlepath", title: Says.heldTitle, body: Says.heldBody, buttons: [(Says.leave, #selector(left)), (Says.takeOver, #selector(taken))])
    }
    static func endedPage(_ why: String) -> Page {
        Page(mark: "exclamationmark.circle", tint: .systemOrange, title: Says.endedTitle, body: why, buttons: [(Says.connectAgain, #selector(connectFromWindow))])
    }
    /// The page that asks for Full Disk Access, as the check answers; `cameBack` once she returned from System Settings.
    static func diskPage(_ access: FullDisk.Access, cameBack: Bool = false) -> Page {
        if access == .given {
            return Page(mark: "checkmark.circle", tint: .systemGreen, title: Says.diskTitle, body: Says.diskGiven, buttons: [(Says.diskDone, #selector(diskDone))])
        }
        let more = [access == .unknown ? Says.diskUnchecked : nil, cameBack ? Says.diskReopen : nil].compactMap { $0 }
        return Page(mark: "folder.badge.gearshape", title: Says.diskTitle, body: ([Says.diskBody] + more).joined(separator: "\n\n"), note: Says.diskSteps,
                    buttons: [(Says.notNow, #selector(diskLater)), (Says.diskOpen, #selector(openDiskSettings))])
    }

    private func show(signin o: [String: Any]) {
        signinLink = (o["link"] as? String).flatMap(URL.init(string:))
        page(AppDelegate.signinPage(o))
    }
    private func show(asks mac: String) { page(AppDelegate.asksPage(mac)) }
    private func show() { page(state == "held" ? AppDelegate.heldPage() : AppDelegate.endedPage(why)) }

    @objc func openSignin() { if let l = signinLink { NSWorkspace.shared.open(l) } }
    @objc func agreed() { run?.say("connect", true); state = "connecting"; window?.close(); window = nil; menu() }
    @objc func declined() { run?.say("connect", false); window?.close(); window = nil }
    @objc func taken() { run?.say("takeOver", true); state = "connecting"; window?.close(); window = nil; menu() }
    @objc func left() { run?.say("takeOver", false); window?.close(); window = nil }
    @objc func connectFromWindow() { window?.close(); window = nil; connect() }

    // MARK: Full Disk Access

    /// Once ever, as soon as the line holds, where the check answers that the access is not given.
    private func askDiskOnce() {
        guard diskWindow == nil, FullDisk.check() == .notGiven, !UserDefaults.standard.bool(forKey: FullDisk.asked) else { return }
        UserDefaults.standard.set(true, forKey: FullDisk.asked)
        showDisk()
    }

    @objc private func showDisk() {
        diskOpened = false
        if diskWindow == nil {
            let w = AppDelegate.window(AppDelegate.diskPage(FullDisk.check()).view(target: self), title: Says.name)
            w.center()
            diskWindow = w
        } else {
            drawDisk(FullDisk.check())
        }
        diskTimer?.invalidate()
        diskTimer = Timer.scheduledTimer(withTimeInterval: FullDisk.every, repeats: true) { [weak self] _ in self?.checkDisk() }
        NSApp.activate(ignoringOtherApps: true)
        diskWindow?.makeKeyAndOrderFront(nil)
    }

    private func drawDisk(_ access: FullDisk.Access) {
        guard let w = diskWindow else { return }
        AppDelegate.redraw(w, AppDelegate.diskPage(access, cameBack: diskOpened && access != .given).view(target: self))
    }

    /// A window's page put in place of the one it shows, the window fitted to it and its top left kept.
    static func redraw(_ w: NSWindow, _ content: NSView) {
        let top = NSPoint(x: w.frame.minX, y: w.frame.maxY)
        w.contentView = content
        w.setContentSize(content.fittingSize)
        w.setFrameTopLeftPoint(top)
    }

    private func checkDisk() {
        guard let w = diskWindow, w.isVisible else { stopDisk(); return }
        guard hasFullDiskAccess() else { return }
        diskTimer?.invalidate(); diskTimer = nil
        drawDisk(.given)
        menu()
    }

    @objc private func cameBack() {
        guard diskOpened, let w = diskWindow, w.isVisible else { return }
        let access = FullDisk.check()
        if access != .given { drawDisk(access) }
    }

    private func stopDisk() {
        diskTimer?.invalidate(); diskTimer = nil
        diskWindow?.close(); diskWindow = nil
        diskOpened = false
        menu()
        askCommandOnce()
    }

    @objc func openDiskSettings() { diskOpened = true; NSWorkspace.shared.open(FullDisk.settings) }
    @objc func diskLater() { UserDefaults.standard.set(true, forKey: FullDisk.asked); stopDisk() }
    @objc func diskDone() { stopDisk() }

    // MARK: the atelier command

    /// What the command's page shows: the move asked first, the offer as the plan says, the result after Install, or why it was not done.
    enum CommandShows { case move, offer(Command.Plan), done(Command.Found?, [String]), failed(String) }

    static func commandPage(_ shows: CommandShows, home: String) -> Page {
        let folder = Command.shown(Command.bin(home), home)
        switch shows {
        case .move:
            return Page(mark: "terminal", title: Says.commandTitle, body: "\(Says.commandMove)\n\n\(Says.commandMoveWhy)", buttons: [(Says.notNow, #selector(commandLater))])
        case .offer(let plan) where plan.taken:
            return Page(mark: "terminal", title: Says.commandTitle, body: Says.commandTaken(Command.shown(plan.file, home)), buttons: [(Says.notNow, #selector(commandLater))])
        case .offer(let plan):
            let facts = [(Says.commandFile, Command.shown(plan.file, home))] + plan.profiles.map { (Says.commandAddedTo(Command.shown($0, home)), Command.line) }
            let other = plan.other.map { Says.commandOther(Command.shown($0, home), folder, first: plan.otherAfter) }
            let note = ([plan.profiles.isEmpty ? Says.commandOnPath(folder) : Says.commandLineNote(folder)] + [other].compactMap { $0 }).joined(separator: "\n\n")
            return Page(mark: "terminal", title: Says.commandTitle, body: Says.commandBody, note: note, facts: facts,
                        buttons: [(Says.notNow, #selector(commandLater)), (Says.commandInstall, #selector(installCommand))])
        case .done(let found, let changed):
            let said: String
            if let f = found, Command.isFirst(f, home: home) { said = f.version.map(Says.commandFinds) ?? Says.commandNoAnswer }
            else if let f = found { said = f.atelier.map { Says.commandFindsOther(Command.shown($0, home)) } ?? Says.commandFindsNone }
            else { said = Says.commandUnchecked }
            let first = found.map { Command.isFirst($0, home: home) } == true
            return Page(mark: first ? "checkmark.circle" : "exclamationmark.circle", tint: first ? .systemGreen : .systemOrange, title: Says.commandDoneTitle, body: said,
                        facts: changed.map { ($0 == Command.file(home) ? Says.commandFile : Says.commandLineAdded, Command.shown($0, home)) }, buttons: [(Says.commandDone, #selector(commandLater))])
        case .failed(let why):
            return Page(mark: "exclamationmark.circle", tint: .systemOrange, title: Says.commandFailedTitle, body: Says.commandFailed(why), buttons: [(Says.commandDone, #selector(commandLater))])
        }
    }

    /// Her login shell asked again, off the main thread, and `then` handed what it found on the main thread.
    private func askShell(version: Bool = false, then: ((Command.Found?) -> Void)? = nil) {
        let shell = Command.shell(), env = ProcessInfo.processInfo.environment
        commandAsking = true
        DispatchQueue.global().async { [weak self] in
            let found = Command.probe(shell: shell, env: env, version: version)
            DispatchQueue.main.async {
                guard let self else { return }
                self.commandAsking = false
                self.commandFound = found
                self.menu()
                if let then { then(found) } else { self.askCommandOnce() }
            }
        }
    }

    /// Once ever, as soon as the line holds and no other page is up, where the app carries its program, has been moved
    /// out of macOS's temporary place, and her login shell does not find this app's command first.
    private func askCommandOnce() {
        let app = Bundle.main.bundlePath
        guard state == "holds", window == nil, diskWindow == nil, commandWindow == nil, !commandAsking, let found = commandFound,
              !UserDefaults.standard.bool(forKey: Command.asked), Command.carried(app), !Command.translocated(app),
              !Command.installed(found, home: Command.home()) else { return }
        UserDefaults.standard.set(true, forKey: Command.asked)
        drawCommand(offer(found))
    }

    private func offer(_ found: Command.Found) -> CommandShows {
        .offer(Command.plan(found, home: Command.home(), shell: Command.shell()))
    }

    @objc private func showCommand() {
        if Command.translocated(Bundle.main.bundlePath) { drawCommand(.move); return }
        askShell { [weak self] found in
            guard let self else { return }
            self.drawCommand(found.map(self.offer) ?? self.offer(Command.Found(path: [])))
        }
    }

    private func drawCommand(_ shows: CommandShows) {
        let content = AppDelegate.commandPage(shows, home: Command.home()).view(target: self)
        if let w = commandWindow { AppDelegate.redraw(w, content) } else {
            let w = AppDelegate.window(content, title: Says.name)
            w.center()
            commandWindow = w
        }
        NSApp.activate(ignoringOtherApps: true)
        commandWindow?.makeKeyAndOrderFront(nil)
    }

    @objc func installCommand() {
        let home = Command.home(), app = Bundle.main.bundlePath
        guard !Command.translocated(app) else { drawCommand(.move); return }
        let changed: [String]
        do { changed = try Command.install(app: app, home: home, plan: Command.plan(commandFound ?? Command.Found(path: []), home: home, shell: Command.shell())) }
        catch { drawCommand(.failed(error.localizedDescription)); menu(); return }
        askShell(version: true) { [weak self] found in self?.drawCommand(.done(found, changed)) }
    }

    @objc private func removeCommand() {
        do { _ = try Command.remove(home: Command.home()) } catch { drawCommand(.failed(error.localizedDescription)) }
        askShell { _ in }
    }

    @objc func commandLater() { commandWindow?.close(); commandWindow = nil; menu() }

    static func window(_ content: NSView, title: String, resizable: Bool = false) -> NSWindow {
        let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: Look.width, height: 10), styleMask: resizable ? [.titled, .closable, .resizable, .fullSizeContentView] : [.titled, .closable, .fullSizeContentView], backing: .buffered, defer: false)
        w.title = title
        w.titlebarAppearsTransparent = !resizable
        w.titleVisibility = resizable ? .visible : .hidden
        w.isMovableByWindowBackground = true
        w.isReleasedWhenClosed = false
        w.contentView = content
        return w
    }

    private func page(_ p: Page) {
        if diskWindow != nil { stopDisk() }
        commandWindow?.close(); commandWindow = nil
        window?.close()
        let w = AppDelegate.window(p.view(target: self), title: Says.name)
        w.center()
        window = w
        front()
    }

    static func latelyWindow(_ rows: Lately) -> NSWindow {
        let w = window(rows.view(), title: Says.latelyTitle, resizable: true)
        w.setContentSize(NSSize(width: 720, height: 440))
        return w
    }

    private func show(lately lines: [[String: Any]]) {
        latelyWindow?.close()
        let rows = Lately(lines)
        latelyRows = rows
        let w = AppDelegate.latelyWindow(rows)
        w.center()
        latelyWindow = w
        NSApp.activate(ignoringOtherApps: true)
        w.makeKeyAndOrderFront(nil)
    }
}

/// Pictures of the app's pages, drawn off screen into a folder and nothing shown: for looking at the app's design.
func snapshots(into folder: String) {
    let d = AppDelegate()
    let sample: [[String: Any]] = [
        ["at": "2026-12-18T20:02:11.000Z", "did": "ran", "command": "git status", "folder": "bdi/atelier-cloud/core", "exit": 0],
        ["at": "2026-12-18T20:01:40.000Z", "did": "ran", "command": "git status", "folder": "bdi", "exit": 128],
        ["at": "2026-12-18T14:18:24.000Z", "did": "ran", "command": "touch test.txt", "folder": "bdi", "exit": 0],
        ["at": "2026-12-18T11:25:43.000Z", "did": "run-refused", "command": "ls -la"],
        ["at": "2026-12-18T11:23:03.000Z", "did": "looked", "folder": "bdi/todo"],
        ["at": "2026-12-17T23:22:39.000Z", "did": "copied", "folder": "bdi/studio/tts-signal"],
    ]
    let rows = Lately(sample)
    let pages: [(String, NSWindow)] = [
        ("signin", AppDelegate.window(AppDelegate.signinPage(["code": "KQ7M-2XPD", "thisKey": "SHA256:Yb3kQ0m1vT8dWZ2hN5cE7uR9aLxPq4sJf6GtHo1iUk", "systemKey": "SHA256:9fC2xVn7Bq0LrT5mKp3Zs8WdYh1Ja6EoUg4IiNcRt"]).view(target: d), title: Says.name)),
        ("connect", AppDelegate.window(AppDelegate.asksPage("Claudias-MacBook-Pro").view(target: d), title: Says.name)),
        ("held", AppDelegate.window(AppDelegate.heldPage().view(target: d), title: Says.name)),
        ("ended", AppDelegate.window(AppDelegate.endedPage("The host does not answer now: this computer asks it again by itself.").view(target: d), title: Says.name)),
        ("lately", AppDelegate.latelyWindow(rows)),
        ("fulldisk", AppDelegate.window(AppDelegate.diskPage(.notGiven).view(target: d), title: Says.name)),
        ("fulldisk-again", AppDelegate.window(AppDelegate.diskPage(.notGiven, cameBack: true).view(target: d), title: Says.name)),
        ("fulldisk-given", {
            let w = AppDelegate.window(AppDelegate.diskPage(.notGiven).view(target: d), title: Says.name)
            w.layoutIfNeeded()
            AppDelegate.redraw(w, AppDelegate.diskPage(.given).view(target: d))
            return w
        }()),
    ] + commandPictures(d) + [("marks", marksPicture())]
    for look in [NSAppearance.Name.aqua, .darkAqua] {
        for (name, w) in pages {
            w.appearance = NSAppearance(named: look)
            w.layoutIfNeeded(); w.displayIfNeeded()
            guard let frame = w.contentView?.superview ?? w.contentView, let rep = frame.bitmapImageRepForCachingDisplay(in: frame.bounds) else { continue }
            frame.cacheDisplay(in: frame.bounds, to: rep)
            let file = "\(folder)/\(name)-\(look == .aqua ? "light" : "dark").png"
            try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: file))
        }
    }
}

/// The command's rules checked in a folder of the system's temporary one, a home made there and a stand-in Atelier.app
/// whose node says a version: nothing of the person's home, defaults or shell profiles is read or written. → all held.
func selfCheck() -> Bool {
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
    check(Command.profiles(shell: "/bin/zsh", home: home, exists: { _ in false }) == ["\(home)/.zprofile"], "zsh: .zprofile alone")
    check(Command.profiles(shell: "/bin/bash", home: home, exists: { $0.hasSuffix("/.profile") }) == ["\(home)/.zprofile", "\(home)/.profile"], "bash: the one file bash reads")
    check(Command.profiles(shell: "/bin/bash", home: home, exists: { _ in false }) == ["\(home)/.zprofile", "\(home)/.bash_profile"], "bash with none: .bash_profile")
    check(Command.without("a\n\(Command.line)\n\(Command.line) x\nb\n") == "a\n\(Command.line) x\nb\n", "only the exact line is taken out")
    check(Command.translocated("/private/var/folders/x/T/AppTranslocation/A1/d/Atelier.app") && !Command.translocated("/Applications/Atelier.app"), "the temporary place is told")

    let recorded = "\(root)/A b's/Atelier.app", first = "\(root)/Applications/Atelier.app"
    let fixed = [first, "$HOME/Applications/Atelier.app"]
    func makeApp(_ at: String, _ version: String = "9.9.9") {
        try? fm.createDirectory(atPath: "\(at)/Contents/Resources/program", withIntermediateDirectories: true)
        fm.createFile(atPath: "\(at)/Contents/Resources/node", contents: Data("#!/bin/sh\n[ \"$2\" = --version ] && echo \(version)\n".utf8), attributes: [.posixPermissions: 0o755])
        fm.createFile(atPath: "\(at)/Contents/Resources/program/cli.js", contents: Data())
    }
    makeApp(recorded)
    check(Command.carried(recorded), "a stand-in app carries a node and a program")
    func run(_ path: String, _ args: [String]) -> (Int32, String, String) {
        let p = Process(), out = Pipe(), err = Pipe()
        p.executableURL = URL(fileURLWithPath: path); p.arguments = args
        p.environment = ["HOME": home, "PATH": "/usr/bin:/bin"]
        p.standardOutput = out; p.standardError = err; p.standardInput = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return (-1, "", "") }
        let o = out.fileHandleForReading.readDataToEndOfFile(), e = err.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        return (p.terminationStatus, String(decoding: o, as: UTF8.self), String(decoding: e, as: UTF8.self))
    }

    let kept = "export KEPT=1"
    try? (kept + "\n").write(toFile: "\(home)/.zprofile", atomically: true, encoding: .utf8)
    let none = Command.Found(path: ["/usr/bin", "/bin"], atelier: nil)
    let plan = Command.plan(none, home: home, shell: "/bin/zsh")
    let changed = (try? Command.install(app: recorded, home: home, plan: plan, fixed: fixed)) ?? []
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
    let probed = Command.probe(shell: "/bin/zsh", env: ["HOME": home, "PATH": "/usr/bin:/bin", "SHELL": "/bin/zsh"], version: true, wait: 60)
    check(probed?.atelier == file && probed?.version == "9.9.9" && Command.installed(probed, home: home), "a login shell finds this app's command first and it answers")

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

/// The command's page in each of its states, for a home of no one, nothing asked of a shell.
func commandPictures(_ d: AppDelegate) -> [(String, NSWindow)] {
    let home = "/Users/someone", file = Command.file(home)
    let plain = Command.Plan(file: file, profiles: ["\(home)/.zprofile"], other: nil, otherAfter: false, taken: false)
    let other = Command.Plan(file: file, profiles: ["\(home)/.zprofile"], other: "\(home)/.npm-global/bin/atelier", otherAfter: false, taken: false)
    let taken = Command.Plan(file: file, profiles: [], other: nil, otherAfter: false, taken: true)
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    let found = Command.Found(path: ["\(home)/.local/bin", "/usr/bin"], atelier: file, version: version)
    let shows: [(String, AppDelegate.CommandShows)] = [
        ("command-offer", .offer(plain)), ("command-offer-other", .offer(other)), ("command-move", .move), ("command-taken", .offer(taken)),
        ("command-installed", .done(found, [file, "\(home)/.zprofile"])),
    ]
    return shows.map { name, s in (name, AppDelegate.window(AppDelegate.commandPage(s, home: home).view(target: d), title: Says.name)) }
}

if ProcessInfo.processInfo.environment["ATELIER_APP_CHECK"] != nil { exit(selfCheck() ? 0 : 1) }
let app = NSApplication.shared
if let folder = ProcessInfo.processInfo.environment["ATELIER_APP_PICTURES"] { snapshots(into: folder); exit(0) }
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
