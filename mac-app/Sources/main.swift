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
    static let paused = "Paused: your agent cannot run anything here"
    static let open = "Open Atelier…"
    static let lately = "What your agent did…"
    static let pause = "Pause"
    static let resume = "Resume"
    static let disconnect = "Disconnect"
    static let connectAgain = "Connect"
    static let quit = "Quit Atelier"
    static let signinTitle = "Sign in to connect this Mac"
    static let signinBody = "Your browser opened the sign-in page. Sign in there and approve this Mac. Check that the page shows this code and these two keys before you approve."
    static let signinOpen = "Open the sign-in page again"
    static func asksTitle(_ mac: String) -> String { "Connect \(mac) to your agent?" }
    static let asksBody = "Your agent will be able to run any command on this Mac, as you, and reach everything you can reach here: your files, your apps, your keys and your logins. Nothing asks you first. You see what it did in this app, and you can pause or disconnect at any time.\n\nA message, web page or file your agent reads can try to talk it into something. Connect only a Mac you would let your agent sit at."
    static let connect = "Connect this Mac"
    static let notNow = "Not now"
    static let heldTitle = "This Mac is already connected by the older atelier program"
    static let heldBody = "The app can take over that connection. The older program stops holding it."
    static let takeOver = "Use the app"
    static let leave = "Leave it"
    static let endedTitle = "Not connected"
    static let latelyTitle = "What your agent did on this Mac"
    static let latelyNone = "Nothing yet."
    static let code = "Code", thisKey = "This Mac's key", systemKey = "The system's key"
}

/// The run of the connect program this app started, its lines read and its answers written.
final class Run {
    private let process = Process()
    private let input = Pipe(), output = Pipe()
    private var rest = Data()
    var said: (([String: Any]) -> Void)?
    var over: (() -> Void)?

    /// The program the app carries and the node that runs it, or those named for a build not yet bundled.
    static func places() -> (node: URL, program: URL, host: String)? {
        let env = ProcessInfo.processInfo.environment, res = Bundle.main.resourceURL
        let named = env["ATELIER_APP_NODE"] ?? (Bundle.main.object(forInfoDictionaryKey: "AtelierNode") as? String)
        let node = named.map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("node")
        let program = env["ATELIER_APP_PROGRAM"].map { URL(fileURLWithPath: $0) } ?? res?.appendingPathComponent("program/cli.js")
        let host = env["ATELIER_APP_HOST"] ?? (Bundle.main.object(forInfoDictionaryKey: "AtelierHost") as? String)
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

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var item: NSStatusItem!
    private var run: Run?
    private var window: NSWindow?
    private var latelyWindow: NSWindow?
    private var state = "none", paused = false, person = "", why = ""

    func applicationDidFinishLaunching(_ note: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = Says.name
        menu()
        connect()
    }

    func applicationWillTerminate(_ note: Notification) { run?.end() }

    // MARK: the run

    @objc private func connect() {
        guard run == nil else { return }
        let r = Run()
        r.said = { [weak self] o in self?.heard(o) }
        r.over = { [weak self] in self?.run = nil; if self?.state != "ended" { self?.state = "none" }; self?.menu() }
        guard r.start() else { state = "ended"; why = "The app's own program was not found: install the app again."; show(); menu(); return }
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
        case "holds": state = "holds"; paused = o["paused"] as? Bool ?? false; window?.close(); window = nil
        case "did": show(lately: o["lines"] as? [[String: Any]] ?? [])
        case "ended": state = s; why = o["why"] as? String ?? ""; if !why.isEmpty { show() }
        default: break
        }
        menu()
    }

    // MARK: the menu

    private func menu() {
        let m = NSMenu()
        let head: String
        switch state {
        case "holds": head = paused ? Says.paused : (person.isEmpty ? Says.connected : "\(Says.connected) · \(person)")
        case "none", "ended": head = Says.notConnected
        default: head = Says.connecting
        }
        m.addItem(withTitle: head, action: nil, keyEquivalent: "")
        m.addItem(.separator())
        if state == "holds" {
            add(m, Says.lately, #selector(lately))
            add(m, paused ? Says.resume : Says.pause, #selector(pauseOrResume))
            add(m, Says.disconnect, #selector(disconnect))
        } else if run == nil {
            add(m, Says.connectAgain, #selector(connect))
        } else if window != nil {
            add(m, Says.open, #selector(front))
        }
        m.addItem(.separator())
        m.addItem(withTitle: Says.quit, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        item.menu = m
        item.button?.title = state == "holds" && !paused ? "\(Says.name) ●" : "\(Says.name) ○"
    }

    private func add(_ m: NSMenu, _ title: String, _ action: Selector) {
        let i = m.addItem(withTitle: title, action: action, keyEquivalent: "")
        i.target = self
    }

    @objc private func lately() { run?.say("lately") }
    @objc private func pauseOrResume() { run?.say(paused ? "resume" : "pause") }
    @objc private func disconnect() { run?.end() }
    @objc private func front() { NSApp.activate(ignoringOtherApps: true); window?.makeKeyAndOrderFront(nil) }

    // MARK: the window

    private var signinLink: URL?

    private func show(signin o: [String: Any]) {
        signinLink = (o["link"] as? String).flatMap(URL.init(string:))
        let facts = [(Says.code, o["code"]), (Says.thisKey, o["thisKey"]), (Says.systemKey, o["systemKey"])]
            .map { "\($0.0): \($0.1 as? String ?? "")" }.joined(separator: "\n")
        page(Says.signinTitle, "\(Says.signinBody)\n\n\(facts)", [(Says.signinOpen, #selector(openSignin))], mono: true)
    }

    private func show(asks mac: String) {
        page(Says.asksTitle(mac), Says.asksBody, [(Says.notNow, #selector(declined)), (Says.connect, #selector(agreed))])
    }

    private func show() {
        if state == "held" { page(Says.heldTitle, Says.heldBody, [(Says.leave, #selector(left)), (Says.takeOver, #selector(taken))]) }
        else { page(Says.endedTitle, why, [(Says.connectAgain, #selector(connectFromWindow))]) }
    }

    @objc private func openSignin() { if let l = signinLink { NSWorkspace.shared.open(l) } }
    @objc private func agreed() { run?.say("connect", true); state = "connecting"; window?.close(); window = nil; menu() }
    @objc private func declined() { run?.say("connect", false); window?.close(); window = nil }
    @objc private func taken() { run?.say("takeOver", true); state = "connecting"; window?.close(); window = nil; menu() }
    @objc private func left() { run?.say("takeOver", false); window?.close(); window = nil }
    @objc private func connectFromWindow() { window?.close(); window = nil; connect() }

    private func page(_ title: String, _ body: String, _ buttons: [(String, Selector)], mono: Bool = false) {
        window?.close()
        let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 520, height: 10), styleMask: [.titled, .closable], backing: .buffered, defer: false)
        w.title = Says.name
        w.isReleasedWhenClosed = false
        let head = NSTextField(wrappingLabelWithString: title)
        head.font = .systemFont(ofSize: 17, weight: .semibold)
        let text = NSTextField(wrappingLabelWithString: body)
        text.font = .systemFont(ofSize: 13)
        text.isSelectable = true
        let row = NSStackView(views: buttons.enumerated().map { i, b in
            let button = NSButton(title: b.0, target: self, action: b.1)
            if i == buttons.count - 1 { button.keyEquivalent = "\r" }
            return button
        })
        row.orientation = .horizontal
        let stack = NSStackView(views: [head, text, row])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 14
        stack.edgeInsets = NSEdgeInsets(top: 22, left: 24, bottom: 20, right: 24)
        stack.translatesAutoresizingMaskIntoConstraints = false
        let content = NSView()
        content.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: content.topAnchor), stack.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor), stack.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            content.widthAnchor.constraint(equalToConstant: 520),
        ])
        w.contentView = content
        w.center()
        window = w
        front()
    }

    private func show(lately lines: [[String: Any]]) {
        latelyWindow?.close()
        let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 640, height: 420), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
        w.title = Says.latelyTitle
        w.isReleasedWhenClosed = false
        let scroll = NSTextView.scrollableTextView()
        if let view = scroll.documentView as? NSTextView {
            view.isEditable = false
            view.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
            view.textContainerInset = NSSize(width: 12, height: 12)
            view.string = lines.isEmpty ? Says.latelyNone : lines.map(Self.line).joined(separator: "\n")
        }
        w.contentView = scroll
        w.center()
        latelyWindow = w
        NSApp.activate(ignoringOtherApps: true)
        w.makeKeyAndOrderFront(nil)
    }

    /// What each thing done is called in the list, by the program's word for it.
    private static let did: [String: String] = [
        "ran": "Ran", "run-asked": "Asked to run", "run-declined": "You said no to", "run-unanswered": "Not answered, not run",
        "run-refused": "Refused", "run-stopped": "Stopped",
        "looked": "Looked into", "copied": "Copied", "allowed": "You gave", "removed": "You took back", "asked": "Asked for",
        "declined": "You said no to", "refused": "Refused", "chats-listed": "Listed your saved chats", "chat-asked": "Asked a saved chat in",
    ]
    private static let stamp: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private static let shown: DateFormatter = { let f = DateFormatter(); f.dateFormat = "d MMM  HH:mm"; return f }()

    /// One thing done, as a line: its time on this Mac's clock, what it was in plain words, and the command or the folder.
    private static func line(_ l: [String: Any]) -> String {
        let at = (l["at"] as? String).flatMap { stamp.date(from: $0) }.map { shown.string(from: $0) } ?? ""
        let word = l["did"] as? String ?? ""
        let what = did[word] ?? word.replacingOccurrences(of: "-", with: " ")
        let about = (l["command"] as? String) ?? (l["folder"] as? String) ?? ""
        return about.isEmpty ? "\(at)   \(what)" : "\(at)   \(what):  \(about)"
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
