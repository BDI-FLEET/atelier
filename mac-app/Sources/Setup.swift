// What the app needs of this Mac beside its connection: the permissions macOS keeps, each asked in macOS's own way, and the
// atelier command. macOS holds each answer against Atelier and applies it to whatever Atelier starts: its node, her agent's
// commands and the sshd they come by. What may be asked, what is given and what comes next is decided here with nothing
// drawn; the app's delegate draws it (main.swift).
import AppKit
import Network

/// One row of the checklist, in the order they are asked; `command` is the atelier command, always last.
enum Step: String, CaseIterable {
    case fullDisk, accessibility, screen, automation, network, command

    /// What macOS answers: `undetermined` where it was never answered and may ask her, `away` where it cannot ask while the
    /// Finder does not run, `unknown` where it did not say, `blind` where this app has no way to look.
    enum Access { case given, missing, undetermined, away, unknown, blind }

    /// Those this macOS keeps: one with no question about the local network has no row of it.
    static let permissions = allCases.filter { $0 != .command && ($0 != .network || LocalNetwork.kept) }

    /// Its name, as macOS calls it in System Settings.
    var name: String {
        switch self {
        case .fullDisk: return Says.diskName
        case .accessibility: return Says.accessName
        case .screen: return Says.screenName
        case .automation: return Says.automationName
        case .network: return Says.networkName
        case .command: return Says.commandTitle
        }
    }
    /// What it is for, her agent called by the name the app knows.
    func why(_ agent: String) -> String {
        switch self {
        case .fullDisk: return Says.diskWhy(agent)
        case .accessibility: return Says.accessWhy(agent)
        case .screen: return Says.screenWhy(agent)
        case .automation: return Says.automationWhy(agent)
        case .network: return Says.networkWhy(agent)
        case .command: return Says.commandWhy(agent)
        }
    }
    /// What it is once it is there: a permission given, the command installed.
    var givenWord: String { self == .command ? Says.stepInstalled : Says.stepGiven }
    /// Its list in System Settings.
    var settings: URL? {
        let list: String
        switch self {
        case .fullDisk: list = "Privacy_AllFiles"
        case .accessibility: list = "Privacy_Accessibility"
        case .screen: list = "Privacy_ScreenCapture"
        case .automation: list = "Privacy_Automation"
        case .network: list = "Privacy_LocalNetwork"
        case .command: return nil
        }
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?\(list)")
    }
    /// Whether macOS gives it to this app now; nothing is asked of her, but about the local network (Setup.reads). Off the main thread: macOS may take its time.
    func seen() -> Access {
        switch self {
        case .fullDisk: return FullDisk.check()
        case .accessibility: return AXIsProcessTrusted() ? .given : .missing
        case .screen: return CGPreflightScreenCaptureAccess() ? .given : .missing
        case .automation: return Step.automates(ask: false)
        case .network: return LocalNetwork.access()
        case .command: return .unknown
        }
    }
    /// macOS's own question, off the main thread: it may last until she answered. → what macOS says then; its answer on
    /// Accessibility and Screen Recording comes at once, while its question still stands before her.
    func ask() -> Access {
        switch self {
        case .accessibility: return AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue(): true] as CFDictionary) ? .given : .missing
        case .screen: return CGRequestScreenCaptureAccess() ? .given : .missing
        case .automation: return Step.automates(ask: true)
        case .network: return LocalNetwork.access()
        case .fullDisk, .command: return .unknown
        }
    }
    private static let finder = "com.apple.finder"
    private static var finderRuns: Bool { !NSRunningApplication.runningApplications(withBundleIdentifier: finder).isEmpty }
    /// How long the Finder is given to start where it does not run as macOS is to ask, in seconds.
    private static let finderWait: TimeInterval = 5
    /// Whether Atelier may send the Finder what it asks: macOS keeps the answer app by app, and answers nothing of an app
    /// that does not run, so before a question the Finder is started where it is not there.
    private static func automates(ask: Bool) -> Access {
        if ask, !finderRuns, let at = NSWorkspace.shared.urlForApplication(withBundleIdentifier: finder) {
            let how = NSWorkspace.OpenConfiguration(), started = DispatchSemaphore(value: 0)
            how.activates = false
            NSWorkspace.shared.openApplication(at: at, configuration: how) { _, _ in started.signal() }
            _ = started.wait(timeout: .now() + finderWait)
        }
        guard finderRuns else { return .away }
        guard let target = NSAppleEventDescriptor(bundleIdentifier: finder).aeDesc else { return .unknown }
        switch AEDeterminePermissionToAutomateTarget(target, typeWildCard, typeWildCard, ask) {
        case noErr: return .given
        case OSStatus(errAEEventNotPermitted): return .missing
        case OSStatus(errAEEventWouldRequireUserConsent): return .undetermined
        case OSStatus(procNotFound): return .away
        default: return .unknown
        }
    }
}

/// macOS asked what it gives, each permission on a thread of its own and together no longer than a bound: one that stalls
/// is `unknown`, holds up neither the others nor what waits for them, and is not asked again until it answered. On the
/// main thread.
final class Reads {
    /// How long they are waited for, in seconds.
    static let limit: TimeInterval = 2
    private var out: Set<Step> = [], waiting: [([Step: Step.Access]) -> Void] = []

    func all(_ steps: [Step], within limit: TimeInterval = limit, seen: @escaping (Step) -> Step.Access, then: @escaping ([Step: Step.Access]) -> Void) {
        waiting.append(then)
        guard waiting.count == 1 else { return }
        let asked = steps.filter { !out.contains($0) }
        var got: [Step: Step.Access] = [:], told = false
        let tell = { [weak self] in
            guard let self, !told else { return }
            told = true
            let all = Dictionary(uniqueKeysWithValues: steps.map { ($0, got[$0] ?? .unknown) }), waited = self.waiting
            self.waiting = []
            waited.forEach { $0(all) }
        }
        for step in asked {
            out.insert(step)
            DispatchQueue.global().async {
                let access = seen(step)
                DispatchQueue.main.async { [weak self] in
                    self?.out.remove(step)
                    got[step] = access
                    if got.count == asked.count { tell() }
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + (asked.isEmpty ? 0 : limit), execute: tell)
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

/// Whether macOS lets this app reach the devices around this Mac. No call tells it and none asks for it: macOS puts its
/// question at the first thing a program does there, so to look is to ask. What is done is the least there is: a
/// connection opened to an address no device has, on each network this Mac is on, and nothing sent.
enum LocalNetwork {
    /// Whether this macOS keeps the local network from programs at all.
    static let kept: Bool = { if #available(macOS 15, *) { return true } else { return false } }()
    /// How long macOS is waited for, and how long an opened connection must stand to count as allowed, in seconds.
    static let limit: TimeInterval = 1.5, stands: TimeInterval = 0.3

    /// An address of each network this Mac is on by IPv6, its last half drawn by chance, at the port whose words are thrown
    /// away; and whether it is on one by IPv4, which has no address that surely is no device's.
    static func around() -> (places: [NWEndpoint], plain: Bool) {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0, let first else { return ([], false) }
        defer { freeifaddrs(first) }
        let up = UInt32(IFF_UP | IFF_RUNNING | IFF_BROADCAST)
        let all = sequence(first: first, next: { $0.pointee.ifa_next }).filter { $0.pointee.ifa_flags & up == up }
        let names = all.compactMap { one -> String? in
            guard let address = one.pointee.ifa_addr, address.pointee.sa_family == AF_INET6 else { return nil }
            let own = UnsafeRawPointer(address).loadUnaligned(as: sockaddr_in6.self).sin6_addr.__u6_addr.__u6_addr8
            return own.0 == 0xfe && own.1 & 0xc0 == 0x80 ? String(cString: one.pointee.ifa_name) : nil
        }
        let places = Set(names).compactMap { name -> NWEndpoint? in
            let last = (0..<4).map { _ in String(UInt16.random(in: 1...UInt16.max), radix: 16) }.joined(separator: ":")
            return IPv6Address("fe80::\(last)%\(name)").map { .hostPort(host: .ipv6($0), port: 9) }
        }
        return (places, all.contains { $0.pointee.ifa_addr?.pointee.sa_family == UInt8(AF_INET) })
    }
    /// What the connections told, one where nothing was heard being `unknown`: refused on any network is refused. `plain`:
    /// this Mac is on a network by IPv4.
    static func told(_ each: [Step.Access], plain: Bool = false) -> Step.Access {
        each.isEmpty ? (plain ? .blind : .away) : each.contains(.missing) ? .missing : each.contains(.given) ? .given : .unknown
    }
    /// Off the main thread. `missing` too while macOS's question stands before her, `away` on a Mac that is on no network,
    /// `blind` on one whose networks have no IPv6.
    static func access(_ around: (places: [NWEndpoint], plain: Bool) = around(), within limit: TimeInterval = limit) -> Step.Access {
        let places = around.places
        let queue = DispatchQueue(label: "atelier.setup.network"), done = DispatchSemaphore(value: 0)
        var each = places.map { _ in Step.Access.unknown }
        let open = places.map { NWConnection(to: $0, using: .udp) }
        for (i, connection) in open.enumerated() {
            let refused = { connection.currentPath?.unsatisfiedReason == .localNetworkDenied }
            let heard = { (access: Step.Access) in
                each[i] = access
                if access == .missing || !each.contains(.unknown) { done.signal() }
            }
            connection.stateUpdateHandler = { state in
                switch state {
                case .waiting, .failed: if refused() { heard(.missing) }
                case .ready: queue.asyncAfter(deadline: .now() + stands) { if refused() { heard(.missing) } else if connection.state == .ready { heard(.given) } }
                default: break
                }
            }
            connection.start(queue: queue)
        }
        if !places.isEmpty { _ = done.wait(timeout: .now() + limit) }
        return queue.sync {
            open.forEach { $0.stateUpdateHandler = nil; $0.cancel() }
            return told(each, plain: around.plain)
        }
    }
}

/// The checklist: what each step's check answered, what she skipped, what macOS was asked, and how far the walk through
/// them is. The walk is hers: it asks macOS only once she pressed a button of it since the app started.
struct Setup: Equatable {
    /// `reopen`: macOS was asked and shows what she answered only once Atelier is opened again.
    enum State { case given, needed, skipped, unchecked, reopen }
    /// What a step's button does: macOS's own question, its list in System Settings, the command's page, or Atelier opened again.
    enum Action { case ask, settings, install, reopen }

    /// The defaults' keys: the steps skipped, and that she closed the checklist, after which it is not shown on its own.
    static let skippedKey = "setupSkipped", endedKey = "setupEnded"
    /// The key of the signature the app had as macOS last let it reach the local network.
    static let networkKey = "setupNetwork"

    var steps = Step.permissions + [.command]
    var seen: [Step: Step.Access] = [:]
    var skipped: Set<Step> = []
    /// Those macOS was asked about, and has a question or an answer of; those pressed since the walk or the window they were
    /// pressed in began; and those whose question did not come back yet.
    private(set) var asked: Set<Step> = [], pressed: Set<Step> = [], waiting: Set<Step> = []
    /// Whether Screen Recording was asked for since the app started: macOS tells a program what she answered at its next start.
    private(set) var screenAsked = false
    /// The step the walk waits at, nil where none runs, the permission pressed last, and whether the walk may ask by itself.
    private(set) var at: Step?, last: Step?, goes = false

    func state(_ step: Step) -> State {
        if seen[step] == .given { return .given }
        if skipped.contains(step) { return .skipped }
        if step == .screen, screenAsked { return .reopen }
        return [.missing, .undetermined].contains(seen[step]) ? .needed : .unchecked
    }
    private func open(_ step: Step) -> Bool { [.needed, .unchecked].contains(state(step)) }
    /// Whether macOS may be looked at for `step` now: for the local network, where to look is to ask, only once she pressed
    /// for it, for that row alone, and macOS showed its question or has its answer, until the walk or the window ends.
    func reads(_ step: Step) -> Bool { step != .command && !waiting.contains(step) && (step != .network || pressed.contains(step) && asked.contains(step)) }
    /// Whether `step` is allowed only as far as macOS last said: nothing looks at it before she presses.
    func remembers(_ step: Step) -> Bool { step == .network && state(step) == .given && !reads(step) }
    /// What a look at `step` answered. Once macOS said whether it gives the local network, a Mac that left its network, or a
    /// slow answer, says nothing else.
    mutating func saw(_ step: Step, _ access: Step.Access) {
        if step == .network, asked.contains(step) || seen[step] == .given, ![.given, .missing].contains(access) { return }
        if !waiting.contains(step) { seen[step] = access }
    }
    /// The first step she has yet to answer.
    var next: Step? { steps.first(where: open) }
    /// Whether the permission pressed last is not given yet: macOS may reopen the app for it.
    var waits: Bool { last.map { state($0) != .given } ?? false }
    /// The step marked as hers to do now: the permission pressed last, else the one the walk waits at, while it is open.
    var marked: Step? { [last, at].compactMap { $0 }.first(where: open) }
    /// What the row marked says of itself: next, asking, or not given where nothing is before her to answer.
    func word(_ step: Step) -> String {
        guard begun(step) else { return Says.stepNext }
        if waiting.contains(step) { return Says.stepAsking }
        return step == .automation || step == .network && seen[step] != .missing ? Says.stepNeeded : Says.stepAsking
    }
    /// Whether macOS was asked for `step`, or she pressed its button.
    func begun(_ step: Step) -> Bool { asked.contains(step) || pressed.contains(step) }
    /// How many of the steps are given.
    var given: Int { steps.filter { state($0) == .given }.count }
    /// Whether anything is not given, skipped or not.
    var missing: Bool { given < steps.count }
    /// Whether opening Atelier again would show an answer.
    var reopens: Bool { steps.contains(.screen) && screenAsked && seen[.screen] != .given }
    /// Whether nothing is left to do or to wait for.
    var complete: Bool { next == nil && !steps.contains { state($0) == .reopen } }

    /// What `step`'s button does now, nil where it has none. Automation's list holds Atelier only once macOS has an answer,
    /// so until then the question is asked again.
    func action(_ step: Step) -> Action? {
        guard state(step) != .given else { return nil }
        switch step {
        case .command: return .install
        case .fullDisk: return .settings
        case .accessibility, .network: return asked.contains(step) ? .settings : .ask
        case .screen: return screenAsked ? .reopen : asked.contains(step) ? .settings : .ask
        case .automation: return seen[step] == .missing ? .settings : .ask
        }
    }
    /// What to do at `step`, on the row marked and on one that waits for Atelier to be opened again.
    func help(_ step: Step) -> String? {
        if state(step) == .reopen { return Says.screenReopen }
        guard step == marked, begun(step) else { return nil }
        switch step {
        case .fullDisk: return Says.diskHow
        case .accessibility: return Says.promptHow
        case .screen: return Says.screenHow
        case .automation:
            if waiting.contains(step) { return Says.automationWaits }
            switch seen[step] {
            case .missing: return Says.automationOff
            case .away: return Says.automationAway
            default: return Says.automationAgain
            }
        case .network:
            if waiting.contains(step) { return Says.automationWaits }
            switch seen[step] {
            case .missing: return Says.networkHow
            case .away: return Says.networkAway
            case .blind: return Says.networkBlind
            default: return Says.networkAgain
            }
        case .command: return nil
        }
    }

    /// Set up pressed, or pressed again: → the step to do first.
    mutating func begin() -> Step? { at = next; goes = true; return at }
    /// On from the step the walk waited at, once that is no longer open: → the step it does now; nil while it waits, where
    /// none runs, and where the next one waits for her press.
    mutating func moved() -> Step? {
        guard let at, !open(at) else { return nil }
        self.at = next
        return goes ? self.at : nil
    }
    mutating func stop() { at = nil; last = nil; goes = false; pressed = [] }
    /// The walk taken up again where macOS reopened the app during it, `asked` what macOS was asked before: it stands at
    /// the next step, which waits for her press. About the local network macOS is asked again there, which alone tells
    /// what she answered.
    mutating func resume(asked before: Set<Step>) { recall(asked: before); at = next }
    /// What macOS was asked before it reopened the app, with no walk to go on with.
    mutating func recall(asked before: Set<Step>) { stop(); asked = before.subtracting([.network]) }

    /// She pressed a step's button, or the walk came to it: skipped no more. → what to do for it, nil while macOS's question
    /// about it stands.
    mutating func press(_ step: Step) -> Action? {
        guard let does = action(step), !waiting.contains(step) else { return nil }
        skipped.remove(step)
        pressed.insert(step)
        last = step == .command ? nil : step
        goes = true
        if does == .ask { waiting.insert(step) }
        if does == .settings { asked.insert(step) }
        return does
    }
    /// What macOS said to a question: it counts as asked only where macOS has a question or an answer of it. The question
    /// for Screen Recording may stand before her still, so the walk goes on to the next step without asking there.
    mutating func answered(_ step: Step, _ access: Step.Access) {
        waiting.remove(step)
        seen[step] = access
        guard [.given, .missing].contains(access) else { return }
        asked.insert(step)
        if step == .screen, access == .missing { screenAsked = true; goes = false }
    }
}

/// That the walk was running, or that a permission pressed in Atelier's own window was not given yet, kept so that either
/// stands where it was when macOS reopens the app for a permission, and for nothing else: written while it lasts, taken
/// away as it ends, and of no worth soon after the app is gone.
enum Walk {
    static let key = "setupWalk"
    /// How long after it was last written it still counts, in seconds: macOS ends the app and opens it again within it.
    static let lasts: TimeInterval = 60
    static func kept(_ asked: Set<Step>, at: Date, home: Bool = false) -> [String: Any] { ["at": at, "asked": asked.map(\.rawValue).sorted(), "home": home] }
    /// Whether what was kept is of Atelier's own window, not of a walk.
    static func home(_ kept: Any?) -> Bool { (kept as? [String: Any])?["home"] as? Bool == true }
    /// What macOS had been asked in a walk kept a moment ago; nil for none, one too old and one from the future.
    static func asked(_ kept: Any?, now: Date) -> Set<Step>? {
        guard let kept = kept as? [String: Any], let at = kept["at"] as? Date, (0...lasts).contains(now.timeIntervalSince(at)) else { return nil }
        return Set((kept["asked"] as? [String] ?? []).compactMap(Step.init))
    }
}

/// A row of the checklist as it is drawn, a card of its own: its mark, name and state, one line of why, its buttons, and
/// below a line, where there is something to do for it now, what that is.
struct StepRow: Equatable {
    let step: Step, state: Setup.State
    var why: String
    /// What to do, `list` with a button for macOS's list beside it; `now`, what the row marked says, nil on any other.
    var how: String? = nil, list = false, now: String? = nil
    /// Whether it was given a moment ago, which the card then shows.
    var fresh = false
    var press: String? = nil, skip = false

    private var shown: (mark: String, tint: NSColor, word: String) {
        if let now { return ("arrow.right.circle.fill", Look.gold, now) }
        switch state {
        case .given: return ("checkmark.circle.fill", Look.gold, step.givenWord)
        case .needed: return ("circle", Look.quiet, Says.stepNeeded)
        case .skipped: return ("minus", Look.quiet, Says.stepSkipped)
        case .unchecked: return ("circle.dotted", Look.quiet, Says.stepUnchecked)
        case .reopen: return ("arrow.clockwise.circle", Look.quiet, Says.stepReopen)
        }
    }

    /// The row in `width`, its buttons sent to `target` with the step's place among all steps as their tag; `calm`: none of
    /// them the page's own.
    func view(target: AnyObject, width: CGFloat, calm: Bool = false) -> Card {
        let card = Card()
        card.widthAnchor.constraint(equalToConstant: width).isActive = true
        card.setAccessibilityElement(true)
        card.setAccessibilityRole(.group)
        fill(card, target: target, width: width, calm: calm)
        return card
    }
    /// The row in place of what `card` shows: the card stays the one it was, so VoiceOver stays on it.
    func fill(_ card: Card, target: AnyObject, width: CGFloat, calm: Bool = false) {
        let mark = NSImageView()
        mark.image = Look.mark(shown.mark, Look.scaled(Look.stepMark), .regular)
        mark.contentTintColor = shown.tint
        mark.setAccessibilityElement(false)
        if fresh, #available(macOS 14, *), !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion { mark.addSymbolEffect(.bounce, options: .nonRepeating) }
        let name = Look.line(step.name, Look.strong, Look.text), word = Look.label(shown.word, now != nil || fresh ? Look.gold : Look.quiet)
        word.setAccessibilityLabel(Says.stepIs(step.name, shown.word))
        let head = NSStackView(views: [name, word])
        head.spacing = 10
        head.alignment = .firstBaseline
        let button = { (title: String, kind: Pill.Kind, action: Selector) -> Pill in
            let b = Pill(title, kind, target, action, small: true)
            b.tag = Step.allCases.firstIndex(of: step) ?? 0
            b.inRow = true
            b.flush = (calm || state == .given) && kind == .quiet
            b.setAccessibilityLabel(Says.stepIs(step.name, title))
            return b
        }
        let presses = [skip ? button(Says.setupSkip, .quiet, #selector(AppDelegate.skipStep(_:))) : nil,
                       press.map { button($0, state == .given ? .quiet : calm || state == .skipped || state == .reopen ? .outlined : .primary, #selector(AppDelegate.pressStep(_:))) }].compactMap { $0 }
        let buttons = NSStackView(views: presses)
        buttons.spacing = 4
        let room = width - 2 * Look.cardInset.width, side = Look.scaled(Look.stepMark) + 6
        let beside = presses.isEmpty ? 0 : buttons.fittingSize.width + 16
        let why = Look.paragraph(why, Look.small, Look.body, width: room - side - Look.stepGap - beside)
        let said = Page.column([head, why], spacing: 4)
        let top = NSStackView(views: [mark, said, NSView()] + (presses.isEmpty ? [] : [buttons]))
        top.spacing = 0
        top.setCustomSpacing(Look.stepGap, after: mark)
        top.widthAnchor.constraint(equalToConstant: room).isActive = true
        mark.widthAnchor.constraint(equalToConstant: side).isActive = true
        var parts: [NSView] = [top]
        if let how {
            let settings = list ? button(Says.setupSettings, .quiet, #selector(AppDelegate.openList(_:))) : nil
            let told = Look.paragraph(how, Look.small, Look.text, width: room - side - Look.stepGap - (settings.map { $0.fittingSize.width + 12 } ?? 0))
            let below = NSStackView(views: [told] + (settings.map { [$0] } ?? []))
            below.spacing = 12
            below.edgeInsets = NSEdgeInsets(top: 0, left: side + Look.stepGap, bottom: 0, right: 0)
            parts += [Rule(room), below]
        }
        card.show(Page.column(parts, spacing: 12), edge: now != nil || fresh ? .gold : .line, warm: fresh)
        card.setAccessibilityLabel(Says.stepIs(step.name, shown.word))
    }
}

/// The checklist's rules, macOS asked nothing: the order of the steps, a step's state and its button from what macOS
/// answered, the walk, and how the connection is told. → the number of checks and those that failed.
func setupSelfCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("setup: \(what)") } }

    check(Step.allCases == [.fullDisk, .accessibility, .screen, .automation, .network, .command], "the permissions in their order, the atelier command last")
    check(Step.permissions.allSatisfy { $0.settings != nil }, "each permission has its list")

    var s = Setup()
    s.steps = [.fullDisk, .accessibility, .screen, .automation, .command]
    check(s.steps.allSatisfy { s.state($0) == .unchecked } && s.missing, "nothing is given before macOS answered")
    for step in s.steps { s.seen[step] = .missing }
    s.seen[.automation] = .undetermined
    check(s.steps.allSatisfy { s.state($0) == .needed }, "a step macOS does not give is needed")
    check(s.moved() == nil && s.marked == nil, "nothing is asked before she pressed Set up")
    check(s.begin() == .fullDisk && s.press(.fullDisk) == .settings, "Set up begins with Full Disk Access, for which her list opens")
    check(s.moved() == nil, "the walk waits at a step neither given nor skipped")
    s.seen[.accessibility] = .given
    s.seen[.fullDisk] = .given
    check(s.moved() == .screen, "a step given is followed by the next one that is not")
    s.seen[.fullDisk] = .unknown
    check(s.moved() == nil && s.at == .screen, "one macOS no longer answers for does not send the walk back")
    s.seen[.fullDisk] = .given
    check(s.press(.screen) == .ask && s.press(.screen) == nil, "macOS's question is not asked again while it stands")
    check(s.word(.screen) == Says.stepAsking, "which its row says")
    s.answered(.screen, .missing)
    check(s.state(.screen) == .reopen && s.action(.screen) == .reopen && s.reopens, "Screen Recording once asked shows only after Atelier is opened again, which its button offers")
    check(s.moved() == nil && s.at == .automation && s.marked == .automation && !s.begun(.automation), "the walk goes on to the next step meanwhile, and asks nothing there while that question may still stand")
    check(s.word(.automation) == Says.stepNext && s.help(.automation) == nil && s.help(.screen) == Says.screenReopen, "a step not asked yet is not said to be asked, and the one that waits says for what")
    for answer in [Step.Access.away, .undetermined, .unknown] {
        check(s.press(.automation) == .ask && s.word(.automation) == Says.stepAsking, "Automation is asked where macOS has no answer of hers")
        s.answered(.automation, answer)
        check(s.action(.automation) == .ask && s.help(.automation) == (answer == .away ? Says.automationAway : Says.automationAgain), "and again after \(answer), its row never pointing at a list Atelier is not in")
        check(s.word(.automation) == Says.stepNeeded, "nor saying that macOS asks after \(answer)")
    }
    _ = s.press(.automation)
    s.answered(.automation, .missing)
    check(s.action(.automation) == .settings && s.help(.automation) == Says.automationOff, "refused, its list opens, which Atelier is in then")
    s.skipped.insert(.automation)
    check(s.state(.automation) == .skipped && s.moved() == .command, "a step skipped is followed by the next")
    s.seen[.automation] = .given
    check(s.state(.automation) == .given, "a step skipped and given since is given")
    s.seen[.command] = .given
    check(s.moved() == nil && s.at == nil && s.next == nil && !s.complete, "a step that waits for Atelier to be opened again is not done")
    s.seen[.screen] = .given
    check(s.complete && !s.missing && !s.reopens, "and is once macOS gives it")

    var one = Setup()
    for step in one.steps { one.seen[step] = .missing }
    one.skipped = [.accessibility]
    check(one.press(.accessibility) == .ask && one.at == nil && one.marked == .accessibility && one.state(.accessibility) == .needed, "a permission pressed on its own is skipped no more, and the one marked")
    one.answered(.accessibility, .missing)
    check(one.action(.accessibility) == .settings, "a question macOS showed is followed by its list")
    one.seen[.accessibility] = .given
    check(one.marked == nil && one.action(.accessibility) == nil, "and by nothing once it is given")

    var net = Setup()
    net.steps = [.network, .command]
    net.seen[.network] = .undetermined
    check(!net.reads(.network) && net.reads(.accessibility) && net.action(.network) == .ask, "the local network is not looked at before she pressed for it, since to look is to ask")
    check(net.begin() == .network && net.press(.network) == .ask && !net.reads(.network), "her press asks, and nothing looks beside it")
    for (answer, help) in [(Step.Access.away, Says.networkAway), (.blind, Says.networkBlind), (.unknown, Says.networkAgain)] {
        net.answered(.network, answer)
        check(net.action(.network) == .ask && net.word(.network) == Says.stepNeeded && net.help(.network) == help && net.moved() == nil && !net.reads(.network), "after \(answer) its button asks again, the row says why and waits, and nothing looks before that press")
        _ = net.press(.network)
    }
    net.answered(.network, .missing)
    check(net.reads(.network) && net.action(.network) == .settings && net.help(.network) == Says.networkHow && net.word(.network) == Says.stepAsking, "once macOS keeps it from Atelier its question stands or was answered: its list opens, and it is looked at from then on")
    net.saw(.network, .given)
    check(net.state(.network) == .given && net.moved() == .command, "allowed, the walk goes on")
    net.saw(.network, .away); net.saw(.network, .unknown)
    check(net.state(.network) == .given, "a Mac that left its network takes nothing back")
    net.saw(.network, .missing)
    check(net.state(.network) == .needed, "macOS does")
    net.saw(.network, .unknown)
    check(net.state(.network) == .needed && net.action(.network) == .settings, "nor does a slow answer change what the row says")
    net.stop()
    check(!net.reads(.network), "nor is it looked at once the walk or the window she pressed in is over")
    var beside = Setup()
    beside.steps = [.accessibility, .network]
    beside.seen = [.accessibility: .missing, .network: .given]
    _ = beside.press(.accessibility)
    check(!beside.reads(.network) && beside.remembers(.network), "a press for another permission does not look at the local network, known as allowed or not")
    var back = Setup()
    back.steps = net.steps
    back.resume(asked: [.network, .screen])
    check(back.asked == [.screen] && !back.reads(.network) && back.action(.network) == .ask, "a walk taken up again asks about the local network only at her press, which alone tells the answer")
    check(LocalNetwork.told([]) == .away && LocalNetwork.told([], plain: true) == .blind && LocalNetwork.told([.given], plain: true) == .given, "a Mac on a network with no IPv6 is not said to be on none")
    check(LocalNetwork.told([.given, .missing]) == .missing && LocalNetwork.told([.unknown, .given]) == .given && LocalNetwork.told([.unknown]) == .unknown, "refused on one network is refused, and nothing heard is not allowed")
    let here = NWEndpoint.hostPort(host: .ipv6(.loopback), port: 9), began = Date()
    check(LocalNetwork.access(([here], true), within: 5) == .given && LocalNetwork.access(([here], true), within: 0) == .unknown && Date().timeIntervalSince(began) < 5, "a connection that stands is allowed, and one not heard of in time holds nothing up")

    let now = Date(timeIntervalSince1970: 1_000_000), kept = Walk.kept([.accessibility, .screen], at: now)
    check(Walk.asked(kept, now: now) == [.accessibility, .screen] && Walk.asked(kept, now: now.addingTimeInterval(Walk.lasts)) != nil, "a walk kept a moment ago is known again, with what macOS was asked")
    check(Walk.asked(kept, now: now.addingTimeInterval(Walk.lasts + 1)) == nil && Walk.asked(kept, now: now.addingTimeInterval(-1)) == nil && Walk.asked(true, now: now) == nil, "an older one, one from the future and anything else is none")

    check(Finish.line(state: "holds", joined: false, paused: false) == .connecting, "this Mac is not said to be connected before her computer joined")
    check(Finish.line(state: "holds", joined: true, paused: false) == .connected, "and is once it did")
    check(Finish.line(state: "holds", joined: true, paused: true) == .paused, "a paused Mac is said to be paused, not ready")
    check(["none", "ended", "welcome"].allSatisfy { Finish.line(state: $0, joined: true, paused: false) == .away }, "one whose run ended, or that is not signed in, is not said to be connected")
    return (checks, failed)
}
