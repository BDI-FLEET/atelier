// What the app needs of this Mac beside its connection: the permissions macOS keeps, each asked in macOS's own way, and the
// atelier command. macOS holds each answer against Atelier and applies it to whatever Atelier starts: its node, her agent's
// commands and the sshd they come by. What may be asked, what is given and what comes next is decided here with nothing
// drawn; the app's delegate draws it (main.swift).
import AppKit

/// One row of the checklist, in the order they are asked; `command` is the atelier command, always last.
enum Step: String, CaseIterable {
    case fullDisk, accessibility, screen, automation, command

    /// What macOS answers: `unknown` where it could not be asked.
    enum Access { case given, missing, unknown }

    static let permissions = allCases.filter { $0 != .command }

    /// Its name, as macOS calls it in System Settings.
    var name: String {
        switch self {
        case .fullDisk: return Says.diskName
        case .accessibility: return Says.accessName
        case .screen: return Says.screenName
        case .automation: return Says.automationName
        case .command: return Says.commandTitle
        }
    }
    var why: String {
        switch self {
        case .fullDisk: return Says.diskWhy
        case .accessibility: return Says.accessWhy
        case .screen: return Says.screenWhy
        case .automation: return Says.automationWhy
        case .command: return Says.commandWhy
        }
    }
    /// What it is once it is there: a permission given, the command installed.
    var givenWord: String { self == .command ? Says.stepInstalled : Says.stepGiven }
    /// What to do once it was asked and is not given yet.
    var how: String? {
        switch self {
        case .fullDisk: return Says.diskHow
        case .screen: return "\(Says.promptHow) \(Says.reopenHow)"
        case .accessibility, .automation: return Says.promptHow
        case .command: return nil
        }
    }
    /// Its list in System Settings.
    var settings: URL? {
        let list: String
        switch self {
        case .fullDisk: list = "Privacy_AllFiles"
        case .accessibility: list = "Privacy_Accessibility"
        case .screen: list = "Privacy_ScreenCapture"
        case .automation: list = "Privacy_Automation"
        case .command: return nil
        }
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?\(list)")
    }
    /// Whether macOS has a question of its own for it.
    var prompts: Bool { [.accessibility, .screen, .automation].contains(self) }

    /// Whether macOS gives it to this app now; nothing is asked of her. Off the main thread: macOS may take its time.
    func seen() -> Access {
        switch self {
        case .fullDisk: return FullDisk.check()
        case .accessibility: return AXIsProcessTrusted() ? .given : .missing
        case .screen: return CGPreflightScreenCaptureAccess() ? .given : .missing
        case .automation: return Step.automates(ask: false)
        case .command: return .unknown
        }
    }
    /// macOS's own question, off the main thread: it may last until she answered.
    func prompt() {
        switch self {
        case .accessibility: _ = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue(): true] as CFDictionary)
        case .screen: _ = CGRequestScreenCaptureAccess()
        case .automation: _ = Step.automates(ask: true)
        case .fullDisk, .command: break
        }
    }
    /// Whether Atelier may send the Finder, the one app that always runs, what it asks: macOS keeps the answer app by app.
    private static func automates(ask: Bool) -> Access {
        let finder = NSAppleEventDescriptor(bundleIdentifier: "com.apple.finder")
        guard let target = finder.aeDesc else { return .unknown }
        switch AEDeterminePermissionToAutomateTarget(target, typeWildCard, typeWildCard, ask) {
        case noErr: return .given
        case OSStatus(errAEEventNotPermitted), OSStatus(errAEEventWouldRequireUserConsent): return .missing
        default: return .unknown
        }
    }
}

/// Whether macOS gives this process Full Disk Access, read from places it opens only with that access: each is opened
/// for reading and closed at once, never read, and a refusal there raises no dialog.
enum FullDisk {
    static let places = ["Library/Application Support/com.apple.TCC/TCC.db", "Library/Safari/Bookmarks.plist", "Library/Safari/CloudTabs.db"]

    /// The first place that is there decides: opened, given; refused, missing. None there: unknown.
    static func check() -> Step.Access {
        let home = FileManager.default.homeDirectoryForCurrentUser
        for place in places {
            let fd = open(home.appendingPathComponent(place).path, O_RDONLY)
            if fd >= 0 { close(fd); return .given }
            if errno == EPERM || errno == EACCES { return .missing }
        }
        return .unknown
    }
}

/// The checklist: what each step's check answered, what she skipped, what was asked already, and how far the walk through
/// them is.
struct Setup: Equatable {
    enum State { case given, needed, skipped, unchecked }

    /// The defaults' keys: the steps skipped, those asked once, and that she closed the checklist, after which it is not
    /// shown on its own.
    static let skippedKey = "setupSkipped", askedKey = "setupAsked", endedKey = "setupEnded"

    var steps = Step.allCases
    var seen: [Step: Step.Access] = [:]
    var skipped: Set<Step> = [], asked: Set<Step> = []
    /// The step the walk waits at, nil where none runs.
    private(set) var at: Step?

    func state(_ step: Step) -> State {
        if seen[step] == .given { return .given }
        if skipped.contains(step) { return .skipped }
        return seen[step] == .missing ? .needed : .unchecked
    }
    /// The first step neither given nor skipped.
    var next: Step? { steps.first { [.needed, .unchecked].contains(state($0)) } }
    /// Whether anything is not given, skipped or not.
    var missing: Bool { steps.contains { state($0) != .given } }

    /// The walk begun: → the step to ask first.
    mutating func begin() -> Step? { at = next; return at }
    /// → the step the walk asks now, once the one it waited at is given or skipped; nil while it waits, or where none runs.
    mutating func moved() -> Step? {
        guard at != nil, next != at else { return nil }
        return begin()
    }
    mutating func stop() { at = nil }

    /// She pressed a step's button: skipped no more, and asked. → whether macOS asks her now, which it does once a
    /// permission; else its list in System Settings is where it is allowed.
    mutating func press(_ step: Step) -> Bool {
        skipped.remove(step)
        return asked.insert(step).inserted && step.prompts
    }
}

/// A row of the checklist as it is drawn: its mark, name and state, why, what to do now, and its two buttons.
struct StepRow {
    let step: Step, state: Setup.State
    var note: String? = nil
    /// Whether the walk waits at it.
    var now = false
    var press: String? = nil, skip = false

    private var shown: (mark: String, tint: NSColor, word: String) {
        switch state {
        case .given: return ("checkmark.circle.fill", .systemGreen, step.givenWord)
        case .needed: return (now ? "arrow.right.circle.fill" : "circle", now ? .controlAccentColor : .secondaryLabelColor, Says.stepNeeded)
        case .skipped: return ("minus.circle", .secondaryLabelColor, Says.stepSkipped)
        case .unchecked: return ("questionmark.circle", .secondaryLabelColor, Says.stepUnchecked)
        }
    }

    /// The row in `width`, its buttons sent to `target` with the step's place among all steps as their tag.
    func view(target: AnyObject, width: CGFloat) -> NSView {
        let mark = NSImageView()
        mark.image = Look.mark(shown.mark, Look.stepMark, .medium)
        mark.contentTintColor = shown.tint
        mark.setAccessibilityElement(false)
        let name = NSTextField(labelWithString: step.name), word = NSTextField(labelWithString: shown.word)
        name.font = Look.strong
        word.font = Look.small
        word.textColor = state == .given ? .systemGreen : .secondaryLabelColor
        word.setAccessibilityLabel(Says.stepIs(step.name, shown.word))
        let head = NSStackView(views: [name, word])
        head.spacing = 8
        head.alignment = .firstBaseline
        let texts = [step.why, note].compactMap { $0 }.enumerated().map { i, text in
            let t = NSTextField(wrappingLabelWithString: text)
            t.font = Look.small
            t.textColor = i == 0 ? .secondaryLabelColor : .labelColor
            return t
        }
        let said = NSStackView(views: [head] + texts)
        said.orientation = .vertical
        said.alignment = .leading
        said.spacing = 3
        let presses = [press.map { ($0, #selector(AppDelegate.pressStep(_:))) }, skip ? (Says.setupSkip, #selector(AppDelegate.skipStep(_:))) : nil].compactMap { $0 }.map { title, action in
            let b = NSButton(title: title, target: target, action: action)
            b.controlSize = .small
            b.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
            b.tag = Step.allCases.firstIndex(of: step) ?? 0
            b.setAccessibilityLabel(Says.stepIs(step.name, title))
            b.widthAnchor.constraint(equalToConstant: Look.stepPress).isActive = true
            return b
        }
        let buttons = NSStackView(views: presses)
        buttons.orientation = .vertical
        buttons.spacing = 6
        let row = NSStackView(views: [mark, said, buttons])
        row.alignment = .top
        row.spacing = 12
        row.setAccessibilityElement(true)
        row.setAccessibilityRole(.group)
        row.setAccessibilityLabel(Says.stepIs(step.name, shown.word))
        let text = width - Look.stepMarkRoom - Look.stepPress - 2 * row.spacing
        NSLayoutConstraint.activate([
            row.widthAnchor.constraint(equalToConstant: width), mark.widthAnchor.constraint(equalToConstant: Look.stepMarkRoom),
            said.widthAnchor.constraint(equalToConstant: text), buttons.widthAnchor.constraint(equalToConstant: Look.stepPress),
        ] + texts.map { $0.widthAnchor.constraint(equalToConstant: text) })
        return row
    }
}

/// The checklist's rules, macOS asked nothing: the order of the steps, a step's state from what its check answered, the
/// walk, and a question asked only once. → the number of checks and those that failed.
func setupSelfCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("setup: \(what)") } }

    check(Step.allCases == [.fullDisk, .accessibility, .screen, .automation, .command], "the permissions in their order, the atelier command last")
    check(Step.permissions.allSatisfy { $0.settings != nil && $0.how != nil } && !Step.fullDisk.prompts, "each permission has its list and says what to do there, and Full Disk Access has no question of macOS's")

    var s = Setup()
    check(s.steps.allSatisfy { s.state($0) == .unchecked } && s.missing, "nothing is given before macOS answered")
    for step in s.steps { s.seen[step] = .missing }
    check(s.steps.allSatisfy { s.state($0) == .needed }, "a step macOS does not give is needed")
    check(s.moved() == nil, "nothing is asked before she pressed Set up")
    check(s.begin() == .fullDisk && !s.press(.fullDisk), "Set up begins with Full Disk Access, for which her list opens")
    check(s.moved() == nil, "the walk waits at a step neither given nor skipped")
    s.seen[.accessibility] = .given
    s.seen[.fullDisk] = .given
    check(s.moved() == .screen, "a step given is followed by the next one that is not")
    check(s.press(.screen) && !s.press(.screen), "macOS's own question is asked once, and her list opens after")
    s.skipped.insert(.screen)
    check(s.state(.screen) == .skipped && s.moved() == .automation, "a step skipped is followed by the next")
    s.seen[.screen] = .given
    check(s.state(.screen) == .given, "a step skipped and given since is given")
    s.seen[.automation] = .unknown
    check(s.state(.automation) == .unchecked && s.moved() == nil, "one macOS did not answer for is never shown as given, and waited at")
    s.skipped = [.automation, .command]
    check(s.moved() == nil && s.at == nil && s.next == nil && s.missing, "the walk ends once every step is given or skipped, and what was skipped is still missing")
    _ = s.press(.command)
    check(s.next == .command, "a step skipped and pressed is needed again")
    return (checks, failed)
}
