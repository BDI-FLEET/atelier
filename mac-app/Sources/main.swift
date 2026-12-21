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
    static let pausedUnder = "Your agent cannot run anything here"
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
    /// Atelier's own mark, a trestle, as the points of its outline in a square of `markBox`, its top left the origin.
    static let markBox: CGFloat = 64
    static let markPoints: [(CGFloat, CGFloat)] = [(12, 12), (52, 12), (60, 52), (44, 52), (40, 28), (24, 28), (20, 52), (4, 52)]
    /// The mark for the menu bar, a template image the system colours: whole where `filled`, else its outline alone.
    static func ownMark(_ side: CGFloat, filled: Bool) -> NSImage {
        let image = NSImage(size: NSSize(width: side, height: side), flipped: true) { _ in
            let k = side / markBox, path = NSBezierPath()
            for (i, p) in markPoints.enumerated() { let at = NSPoint(x: p.0 * k, y: p.1 * k); if i == 0 { path.move(to: at) } else { path.line(to: at) } }
            path.close()
            NSColor.black.set()
            if filled { path.fill() } else { path.lineWidth = side / 13; path.lineJoinStyle = .miter; path.stroke() }
            return true
        }
        image.isTemplate = true
        return image
    }
    static let title = NSFont.systemFont(ofSize: 20, weight: .semibold)
    static let body = NSFont.systemFont(ofSize: 13)
    static let small = NSFont.systemFont(ofSize: 12)
    static let mono = NSFont.monospacedSystemFont(ofSize: 12, weight: .regular)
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
    var title: String, body: String
    var note: String? = nil
    var facts: [(String, String)] = []
    var buttons: [(String, Selector)]

    func view(target: AnyObject) -> NSView {
        let icon = NSImageView()
        icon.image = Look.mark(mark, Look.markSize, .light)
        icon.contentTintColor = tint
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

    func applicationDidFinishLaunching(_ note: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        menu()
        connect()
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
        if #available(macOS 14.4, *), !under.isEmpty { top.subtitle = under }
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
        m.addItem(.separator())
        m.addItem(withTitle: Says.quit, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        m.delegate = self
        item.menu = m
        let image = mark == Look.paused ? Look.mark(mark, 16, .medium) : Look.ownMark(18, filled: mark == Look.connected)
        image?.isTemplate = true
        item.button?.image = image
        item.button?.toolTip = head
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
        Page(mark: "person.badge.key", title: Says.signinTitle, body: Says.signinBody,
             facts: [(Says.code, o["code"] as? String ?? ""), (Says.thisKey, o["thisKey"] as? String ?? ""), (Says.systemKey, o["systemKey"] as? String ?? "")],
             buttons: [(Says.signinOpen, #selector(openSignin))])
    }
    static func asksPage(_ mac: String) -> Page {
        Page(mark: "laptopcomputer.and.arrow.down", title: Says.asksTitle(mac), body: Says.asksBody, note: Says.asksNote,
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
    }

    @objc func openDiskSettings() { diskOpened = true; NSWorkspace.shared.open(FullDisk.settings) }
    @objc func diskLater() { UserDefaults.standard.set(true, forKey: FullDisk.asked); stopDisk() }
    @objc func diskDone() { stopDisk() }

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
    ]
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

let app = NSApplication.shared
if let folder = ProcessInfo.processInfo.environment["ATELIER_APP_PICTURES"] { snapshots(into: folder); exit(0) }
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
