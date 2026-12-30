// The checklist and the pages checked as the app runs them: its own delegate and windows, with a stand-in for macOS, for the
// app's defaults and for the clock. Nothing is asked of macOS, no window is brought forward, and nothing is kept.
import AppKit

/// What the delegate finds around it in a check, and what it did there.
private final class Bench {
    private let lock = NSLock()
    private var access: [Step: Step.Access], stalled: Set<Step> = [], looks: [Step: Int] = [:], asked: [Step] = []
    private let held = DispatchSemaphore(value: 0)
    var answer: Step.Access = .missing
    var defaults: [String: Any] = [:], now = Date(timeIntervalSince1970: 1_000_000)
    var opened: [URL] = [], said: [String] = [], fronts: [Bool] = [], reopened = 0, quits = 0, copied: [String] = []
    var signature = "one", needed: [Needed: Needed.State] = [:], placed = false, prompted: [Bool] = [], terminal = false, terminals: [Bool] = [], host = URL(string: "https://atelier.example.com"), login = LoginItem.Stands.elsewhere, logins: [Bool] = [], noted: [String] = [], slept: [String] = [], box: NSWindow?, latelies = 0, starts = 0, signOuts = 0, forgets = 0, left = 0, forgotten: () throws -> Bool = { true }, signsOut: () throws -> Void = {}
    private(set) var d: AppDelegate!
    /// Each one made, since a read of it may still run after its check.
    private static var made: [Bench] = []

    /// `network`: with the local network's row, which no other check needs. `carried`: this Mac signed out by the program the app
    /// carries, as the app does it. `signsOut`: how long a run is waited for once she pressed Disconnect.
    init(_ access: [Step: Step.Access] = [:], defaults: [String: Any] = [:], network: Bool = false, official: Bool = true, forgets: Bool = true, carried: Bool = false, signsOut: TimeInterval = 8) {
        self.access = [.fullDisk: .missing, .accessibility: .missing, .screen: .missing, .automation: .undetermined].merging(access) { $1 }
        self.defaults = defaults
        var o = Outside()
        o.seen = { [unowned self] step in
            let (now, waits) = self.locked { self.looks[step, default: 0] += 1; return (self.access[step] ?? .unknown, self.stalled.contains(step)) }
            if waits { self.held.wait() }
            return now
        }
        o.ask = { [unowned self] step in self.locked { self.asked.append(step); return self.answer } }
        o.open = { [unowned self] in self.opened.append($0) }
        o.front = { [unowned self] _, hers in self.fronts.append(hers) }
        o.announce = { [unowned self] in self.said.append($0) }
        o.start = { [unowned self] _ in self.starts += 1 }
        o.lately = { [unowned self] _ in self.latelies += 1 }
        if !carried { o.signOut = { [unowned self] _, _ in self.signOuts += 1; try self.signsOut() } }
        o.forget = { [unowned self] _ in self.forgets += 1; return try self.forgotten() }
        o.signsOut = signsOut
        o.left = { [unowned self] in self.left += 1 }
        o.cover = { [unowned self] question, _ in self.box = question }
        o.uncover = { [unowned self] in if self.box === $0 { self.box = nil } }
        o.reopen = { [unowned self] _ in self.reopened += 1 }
        o.quit = { [unowned self] in self.quits += 1 }
        o.copy = { [unowned self] in self.copied.append($0) }
        o.kept = { [unowned self] in self.defaults[$0] }
        o.keep = { [unowned self] in self.defaults[$1] = $0 }
        o.signature = { [unowned self] in self.signature }
        o.now = { [unowned self] in self.now }
        o.needed = { [unowned self] in self.locked { self.needed } }
        o.prompts = { [unowned self] in self.prompted.append($1) }
        o.placed = { [unowned self] in self.placed }
        o.terminal = { [unowned self] in self.terminal }
        o.tellTerminal = { [unowned self] in self.terminals.append($1) }
        o.login = LoginItem(stands: { [unowned self] in self.login }, set: { [unowned self] in self.logins.append($0); self.login = $0 ? .on : .off })
        o.noteLogin = { [unowned self] in self.noted.append($0) }
        o.sleeps = { [unowned self] in self.slept.append($1) }
        o.version = "0.33.0"; o.official = official; o.forgets = forgets; o.host = { [unowned self] in self.host }
        o.fresh = 0.03; o.reads = 0.3
        d = AppDelegate(o)
        d.setup.steps = [.fullDisk, .accessibility, .screen, .automation] + (network ? [.network] : [])
        Bench.made.append(self)
    }
    private func locked<T>(_ work: () -> T) -> T { lock.lock(); defer { lock.unlock() }; return work() }
    var asks: [Step] { locked { asked } }
    func looked(_ step: Step) -> Int { locked { looks[step] ?? 0 } }
    func give(_ step: Step, _ now: Step.Access = .given) { locked { access[step] = now } }
    func stall(_ step: Step) { locked { _ = stalled.insert(step) } }
    func over() { let n = locked { () -> Int in stalled = []; return looks.values.reduce(0, +) }; (0..<n).forEach { _ in held.signal() }; settle(0.02); [d.setupWindow, d.window, d.homeWindow].forEach { $0?.close() } }

    /// The main thread left to its work for `seconds`, or until `done`.
    func settle(_ seconds: TimeInterval = 0.12, until done: () -> Bool = { false }) {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end, !done() { RunLoop.main.run(until: Date().addingTimeInterval(0.005)) }
    }
    /// macOS asked again, and what follows from it done.
    func look() { var told = false; d.look { told = true }; settle(2) { told }; settle() }
    func holds(_ more: [String: Any] = ["agent": "Bayard", "joined": true]) { d.heard(["state": "holds", "paused": false].merging(more) { $1 }); settle(2) { self.d.setupDrawn != nil || self.d.finishDrawn != nil } }
    /// Her press on Connect, the line held after it, and what follows in the same window.
    func agrees() { d.heard(["state": "welcome"]); d.agreed(); holds() }
    /// The line held, the checklist open, and Set up pressed.
    func walks() { holds(); d.beginSetup(); settle() }
    var page: PageWindow? { (d.setupWindow ?? d.window) as? PageWindow }
    var pills: [Pill] { page?.contentView.map(Ground.pills) ?? [] }
    func pill(_ step: Step, _ action: Selector = #selector(AppDelegate.pressStep(_:))) -> Pill? { pills.first { $0.inRow && $0.tag == Step.allCases.firstIndex(of: step) && $0.action == action } }
    func press(_ step: Step) { if let p = pill(step) { d.pressStep(p) }; settle() }
    var walk: Any? { defaults[Walk.key] }
    /// Atelier's own window on a Mac whose first run is done, the line held.
    func opens(_ more: [String: Any] = ["agent": "Bayard", "joined": true]) { defaults[Setup.endedKey] = true; d.heard(["state": "holds", "paused": false].merging(more) { $1 }); d.openHome(); look() }
    var homePills: [Pill] { d.homeWindow.map { Ground.pills(in: $0.view.ground) } ?? [] }
    func homePill(_ step: Step) -> Pill? { homePills.first { $0.inRow && $0.tag == Step.allCases.firstIndex(of: step) && $0.action == #selector(AppDelegate.pressStep(_:)) } }
    func homePress(_ step: Step) { if let p = homePill(step) { d.pressStep(p) }; settle() }
    /// `key` pressed in `w`: → whether a button of it took it.
    func pressed(_ w: NSWindow?, _ key: String) -> Bool {
        guard let w, let e = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: w.windowNumber, context: nil, characters: key, charactersIgnoringModifiers: key, isARepeat: false, keyCode: 0) else { return false }
        return w.performKeyEquivalent(with: e)
    }
    func row(_ step: Step) -> StepRow? { d.homeDrawn?.rows.first { $0.step == step } }
}

/// → the number of checks and those that failed.
func flowSelfCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("flow: \(what)") } }
    /// The words of `w` in the order VoiceOver goes over them.
    func read(_ w: NSWindow?) -> [String] {
        func words(_ view: NSView) -> [String] { (view as? Pill).map { [$0.title] } ?? (view as? NSTextField).map { [$0.stringValue] } ?? view.subviews.flatMap(words) }
        return w?.contentView.map(words) ?? []
    }
    let start = Date(timeIntervalSince1970: 1_000_000)
    func kept(_ asked: Set<Step>, ago: TimeInterval) -> [String: Any] { [Walk.key: Walk.kept(asked, at: start.addingTimeInterval(-ago)), Setup.endedKey: true] }

    // the atelier command as the run is told of it
    let terminal = Bench()
    terminal.holds(); terminal.holds()
    check(terminal.terminals == [false], "the run is told once that the atelier command is not installed")
    terminal.terminal = true
    terminal.holds(); terminal.holds()
    check(terminal.terminals == [false, true], "and once more as it is")
    terminal.over()

    // a walk macOS reopened the app in
    var b = Bench([.fullDisk: .given], defaults: kept([.accessibility], ago: 5))
    b.d.takeWalk()
    b.look()
    check(b.walk == nil && b.d.setupWindow == nil && b.asks.isEmpty, "a walk kept is taken once, and shows nothing before the line holds")
    b.holds()
    check(b.d.setupDrawn?.setup.marked == .accessibility && b.asks.isEmpty && b.opened.isEmpty, "once it holds, the checklist stands at the step asked before, and asks nothing")
    b.give(.accessibility)
    b.look()
    check(b.d.setup.marked == .screen && b.asks.isEmpty && b.opened.isEmpty && b.pill(.screen)?.title == Says.setupAllow, "the next step is marked with its button, and macOS asked nothing without a press")
    b.press(.screen)
    check(b.asks == [.screen], "her press asks it")
    b.look()
    check(b.asks == [.screen] && b.d.setup.marked == .automation, "and the walk stands at the step after it, not asked while macOS's question may still stand")
    b.answer = .given; b.give(.automation)
    b.press(.automation)
    check(b.asks == [.screen, .automation], "until she presses there")
    b.over()

    for (ago, what) in [(Walk.lasts + 1, "too old"), (-60, "from the future")] {
        b = Bench(defaults: kept([], ago: ago))
        b.d.takeWalk(); b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.settle()
        check(b.d.setupWindow == nil && b.asks.isEmpty && b.opened.isEmpty && b.walk == nil, "a walk \(what) is forgotten")
        b.over()
    }
    b = Bench(defaults: kept([], ago: 5))
    b.d.takeWalk(); b.d.heard(["state": "welcome"]); b.look()
    check(b.d.setupWindow == nil && b.asks.isEmpty && b.opened.isEmpty && b.d.window != nil, "on a Mac no longer signed in it asks nothing beside the welcome")
    b.d.over(); b.holds(); b.settle()
    check(b.d.setupWindow == nil && b.asks.isEmpty, "and is forgotten as that run ends")
    b.over()
    b = Bench(defaults: kept([], ago: 5))
    b.d.takeWalk(); b.d.heard(["state": "holds", "paused": true, "agent": "Bayard", "joined": true]); b.settle()
    check(b.d.setupWindow == nil && b.d.resuming == nil, "nor is it taken up on a Mac that is paused")
    b.over()

    let ends: [(String, (Bench) -> Void)] = [("Quit", { $0.d.quit() }), ("Disconnect", { $0.d.disconnect() }), ("Pause", { $0.d.pauseOrResume() }), ("a pause told by the run", { $0.d.heard(["state": "holds", "paused": true, "agent": "Bayard", "joined": true]) }),
                                              ("the run's end", { $0.d.over() }), ("closing the window", { if let w = $0.d.setupWindow { _ = $0.d.windowShouldClose(w) } }), ("Not now", { $0.d.leaveSetup() })]
    for (what, end) in ends {
        b = Bench()
        b.walks()
        let was = b.walk != nil
        end(b)
        b.settle(0.05)
        check(was && b.walk == nil && b.d.setup.at == nil, "a walk is kept while it runs, and \(what) forgets it")
        b.over()
    }

    // what is asked, and once
    b = Bench([.fullDisk: .given, .accessibility: .given, .screen: .given])
    b.answer = .away
    b.walks()
    check(b.asks == [.automation] && b.d.setup.marked == .automation && b.pill(.automation)?.title == Says.setupAllow && b.d.setup.help(.automation) == Says.automationAway, "where the Finder does not run its row says so, and offers the question again")
    b.look()
    check(b.asks == [.automation], "which only she asks again")
    b.answer = .missing; b.give(.automation, .missing)
    b.press(.automation)
    check(b.asks == [.automation, .automation] && b.pill(.automation)?.title == Says.setupSettings && b.opened.isEmpty, "refused, its button opens the list")
    b.press(.automation)
    check(b.opened == [Step.automation.settings].compactMap { $0 } && b.asks.count == 2, "and asks nothing more")
    b.over()

    // the local network, where to look is to ask
    let rest: [Step: Step.Access] = [.fullDisk: .given, .accessibility: .given, .screen: .given, .automation: .given]
    b = Bench(rest.merging([.network: .missing]) { $1 }, network: true)
    b.d.takeNetwork()
    b.agrees(); b.look()
    check(b.d.setupDrawn != nil && b.pill(.network)?.title == Says.setupAllow && b.looked(.network) == 0 && b.asks.isEmpty, "an open checklist does not look at the local network, which would ask")
    b.d.beginSetup(); b.settle()
    check(b.asks == [.network] && b.pill(.network)?.title == Says.setupSettings && b.defaults[Setup.networkKey] == nil, "Set up asks, once, and nothing is kept as allowed while macOS keeps it")
    b.look()
    check(b.looked(.network) > 0 && b.d.setup.at == .network, "after her press it is looked at, and the walk waits there")
    b.give(.network); b.look()
    check(b.d.finishDrawn != nil && b.defaults[Setup.networkKey] as? String == "one" && b.said.contains(Says.stepIs(Says.networkName, Says.stepGiven)), "allowed, it says so by itself and is kept")
    let known = b.defaults
    b.over()
    for (signature, given) in [("one", true), ("another", false)] {
        b = Bench(rest, defaults: known, network: true)
        b.signature = signature
        b.d.takeNetwork(); b.look()
        check((b.d.setup.state(.network) == .given) == given && b.looked(.network) == 0 && (b.defaults[Setup.networkKey] != nil) == given, "at the next start \(given ? "it is known as allowed" : "an app signed otherwise does not take it for its own"), nothing asked")
        b.give(.network, .missing); b.give(.accessibility, .missing)
        b.holds(); b.look()
        let row = b.d.setupDrawn.map { AppDelegate.row(.network, of: $0) }
        check(b.pill(.network)?.title == (given ? Says.networkCheck : Says.setupAllow) && row?.why.contains(Says.networkLast) == given && row?.state == (given ? .given : .needed), "the checklist's row \(given ? "says it is what macOS last said, with a button to check again" : "offers to ask")")
        b.press(.accessibility); b.look()
        check(b.asks == [.accessibility] && b.looked(.network) == 0, "a press on another row of it does not look at the local network")
        if let w = b.d.setupWindow { _ = b.d.windowShouldClose(w) }
        b.opens(); b.look()
        check(b.asks == [.accessibility] && b.looked(.network) == 0 && b.homePill(.network)?.title == (given ? Says.networkCheck : Says.setupAllow) && b.row(.network)?.why.contains(Says.networkLast) == given, "nor by Atelier's own window, whose row \(given ? "says it is what macOS last said, with a button to check again" : "offers to ask")")
        b.homePress(.network)
        check(b.asks == [.accessibility, .network] && b.d.setup.state(.network) == .needed && b.defaults[Setup.networkKey] == nil && b.row(.network)?.why.contains(Says.networkLast) == false, "her press there asks once, and one switched off since is kept as allowed no more")
        b.look()
        let pressed = b.looked(.network)
        if let w = b.d.homeWindow { _ = b.d.windowShouldClose(w) }
        b.look(); b.opens(); b.look()
        check(pressed > 0 && b.looked(.network) == pressed, "after it the row is looked at while that window is open, and no more once it closed, nor when it opens again")
        b.over()
    }
    for forgets in [true, false] {
        b = Bench(rest.merging([.network: .given]) { $1 }, network: true, forgets: forgets)
        b.answer = .given
        b.d.takeNetwork()
        b.opens(); b.homePress(.network)
        check(b.row(.network)?.state == .given && b.homePill(.network) == nil && b.looked(.network) == 0, "allowed at her press, the row says no more than that")
        b.give(.network, .missing)
        b.look()
        check(b.looked(.network) == 0, "and nothing looks while she stays in the window")
        b.d.cameBack(); b.look()
        if forgets {
            check(b.looked(.network) == 0 && b.asks == [.network] && b.homePill(.network)?.title == Says.networkCheck && b.row(.network)?.why.contains(Says.networkLast) == true, "back in the window where macOS may have forgotten her answer, the row says it is what macOS last said, with Check again, and nothing looks")
            b.homePress(.network); if let w = b.d.homeWindow { _ = b.d.windowShouldClose(w) }; b.d.openHome()
            check(b.asks.count == 2 && b.looked(.network) == 0 && b.homePill(.network)?.title == Says.networkCheck, "so it does as the window opens again")
            b.answer = .missing; b.homePress(.network)
            check(b.asks.count == 3 && b.opened.isEmpty && b.row(.network)?.refused == true && b.homePill(.network)?.title == Says.setupSettings, "Check again asks each time, never opening the list in place of it, and one switched off since says so")
        } else {
            check(b.looked(.network) == 1 && b.asks == [.network] && b.row(.network)?.refused == true && b.homePill(.network)?.title == Says.setupSettings && b.defaults[Setup.networkKey] == nil, "back in the window where macOS keeps her answer, it is looked at once, and one switched off since says so")
            if let w = b.d.homeWindow { _ = b.d.windowShouldClose(w) }
            b.give(.network); b.look()
            check(b.looked(.network) == 1, "not while the window is closed")
            b.d.openHome(); b.look(); b.look()
            check(b.looked(.network) == 2 && b.row(.network)?.state == .given && b.homePill(.network) == nil, "and once as it opens again")
        }
        b.over()
    }
    b = Bench(rest, network: true)
    b.d.takeNetwork()
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.look()
    check(b.d.setupWindow == nil && b.fronts.isEmpty && b.d.setup.state(.network) == .needed, "the local network alone opens no checklist by itself")
    b.opens()
    check(b.homePill(.network)?.title == Says.setupAllow, "its row is in Atelier's own window")
    b.over()
    b = Bench(rest, network: true)
    b.d.takeNetwork()
    b.agrees()
    check(b.d.setupDrawn != nil && b.pill(.network)?.title == Says.setupAllow, "and in the checklist that follows her press on Connect")
    b.over()
    b = Bench(rest.merging([.network: .missing]) { $1 }, network: true)
    b.stall(.network)
    b.d.takeNetwork()
    b.agrees(); b.d.beginSetup(); b.settle(); b.look()
    check(b.looked(.network) == 1 && b.d.setup.marked == .network && b.pill(.network)?.title == Says.setupSettings && b.pill(.network, #selector(AppDelegate.skipStep(_:))) != nil, "a look at it that stalls holds nothing up, and Skip stays")
    b.over()

    // Screen Recording, seen only once the app is opened again
    b = Bench([.fullDisk: .given, .accessibility: .given, .automation: .given])
    b.walks()
    check(b.asks == [.screen] && b.pill(.screen)?.title == Says.setupReopen && b.pill(.screen, #selector(AppDelegate.openList(_:))) != nil && b.d.setupDrawn != nil, "Screen Recording asked for offers to reopen Atelier, and its list")
    b.press(.screen)
    check(b.reopened == 1 && Walk.asked(b.walk, now: b.now) == [.screen], "her press reopens it, the walk kept")
    b.d.leaveSetup()
    check(b.d.finishDrawn?.reopens == true && b.d.finishDrawn?.left == 0, "the finish names it as what shows after a reopening, not as left to do")
    b.over()

    // a read that stalls
    b = Bench([.fullDisk: .given])
    b.stall(.automation)
    b.d.heard(["state": "welcome"]); b.d.agreed()
    let waited = b.d.window
    b.holds()
    check(waited != nil && b.d.setupWindow === waited && b.d.setup.state(.fullDisk) == .given && b.d.setup.state(.automation) == .unchecked, "a read of macOS that stalls holds neither the page nor the other rows, its own row not checked")
    b.give(.accessibility)
    b.look()
    check(b.d.setup.state(.accessibility) == .given && b.looked(.automation) == 1, "macOS is asked on for the others, and not again for the one that stalls")
    b.over()

    // a step given is said once
    b = Bench()
    b.walks()
    b.give(.fullDisk); b.look(); b.give(.fullDisk, .unknown); b.look(); b.give(.fullDisk); b.look()
    check(b.said.filter { $0 == Says.stepIs(Step.fullDisk.name, Says.stepGiven) }.count == 1 && b.asks == [.accessibility], "a step given is said once, though macOS was slow to answer in between, and the next asked once")
    // the same views under the keyboard and VoiceOver
    let cards = b.page?.ground?.parts?.cards ?? []
    b.page?.makeFirstResponder(b.pill(.accessibility))
    let stood = b.page?.firstResponder as? Pill
    b.d.skipStep(b.pill(.screen, #selector(AppDelegate.skipStep(_:)))!)
    b.settle()
    check(cards.count == 4 && zip(cards, b.page?.ground?.parts?.cards ?? []).allSatisfy { $0 === $1 } && b.d.setupDrawn?.setup.skipped == [.screen], "a checklist that changes keeps its rows")
    check(stood != nil && b.page?.firstResponder === stood, "and the keyboard where it was")
    b.page?.makeFirstResponder(b.pill(.accessibility))
    b.d.skipStep(b.pill(.accessibility, #selector(AppDelegate.skipStep(_:)))!)
    b.settle()
    check((b.page?.firstResponder as? Pill)?.tag == Step.allCases.firstIndex(of: .accessibility), "on the same row where its own buttons changed")
    b.over()

    // Return
    func click(_ w: NSWindow?) {
        guard let w, let e = NSEvent.mouseEvent(with: .leftMouseDown, location: NSPoint(x: 3, y: 3), modifierFlags: [], timestamp: 0, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) else { return }
        w.sendEvent(e)
    }
    b = Bench()
    let pages: [(String, [String: Any])] = [("the welcome", ["state": "welcome"]), ("the Connect question", ["state": "asks", "name": "Mac"]), ("the question whose line to take over", ["state": "held"])]
    for (what, o) in pages {
        b.d.heard(o)
        let own = b.page?.ground?.own, decides = o["state"] as? String != "welcome"
        check(!b.pills.isEmpty && b.pills.allSatisfy { $0.acceptsFirstMouse(for: nil) == !decides }, "\(what) \(decides ? "takes no click that only brings the window to her" : "takes her first click")")
        check(own != nil && own?.keyEquivalent == "" && b.fronts.last == false, "\(what) comes forward with no button on Return, and takes no key of another app")
        click(b.page)
        check(own?.keyEquivalent == "\r" && b.page?.isVisible == false, "Return is its own button's once she clicked in it")
    }
    b.d.agreed()
    b.holds()
    check(b.page?.ground?.own != nil && b.page?.ground?.own?.keyEquivalent == "", "nor has the checklist one as it opens")
    click(b.page)
    b.d.beginSetup(); b.settle()
    check(b.pills.allSatisfy { $0.keyEquivalent.isEmpty }, "nothing is on Return while the walk waits, Not now least of all")
    b.give(.fullDisk); b.look()
    check(b.page?.takesReturn == false && b.fronts.last == false, "a step given brings the window forward with no button on Return either")
    b.over()

    // what Connect gives
    b = Bench()
    for files in [false, true] {
        b.d.heard(["state": "approved", "person": "ana"])
        b.d.heard(["state": "asks", "name": "Mac", "files": files])
        check(b.pills.contains { $0.title == Says.connect } && read(b.page).contains { $0.hasSuffix(Says.asksAnyTime) }, "the Connect question says that her agent can work here at any time\(files ? ", also where files of a run before are found" : "")")
    }
    b.over()

    // how the connection stands
    b = Bench([.fullDisk: .given, .accessibility: .given, .screen: .given, .automation: .given])
    b.d.heard(["state": "welcome"]); b.d.agreed()
    b.holds(["agent": "", "joined": false])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting, "neither the menu nor the finish says connected before her computer joined")
    b.holds()
    check(b.d.head == Says.connectedTo("Bayard") && b.d.finishDrawn?.line == .connected, "both do once it did")
    b.holds(["agent": "Bayard", "joined": false])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting && b.d.finishDrawn?.agent == "Bayard", "and not once it dropped and the line is retried, her agent still named")
    b.holds(["agent": "Bayard", "joined": false]); b.d.heard(["state": "joined"])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting, "nor while the program that joined may still go to the one her computer names")
    b.d.heard(["state": "swap", "version": "0.32.5"])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting, "nor as it goes there")
    b.holds(["agent": "Bayard"])
    check(b.d.head == Says.connectedTo("Bayard"), "a program older than the word says it by her agent's name")
    if let copy = b.pills.first(where: { $0.action == #selector(AppDelegate.copyTry(_:)) }) { b.d.copyTry(copy) }
    check(b.copied == [Says.tries[0]] && b.said.last == Says.copied, "an example copied is said aloud")
    b.over()

    // Atelier's own window
    let first: [Step: Step.Access] = [.fullDisk: .given, .automation: .given]
    b = Bench(first)
    b.d.setup.skipped = [.accessibility]
    b.needed = [.camera: .refused, .microphone: .notAsked]
    b.opens()
    let opened = b.d.homeWindow
    check(opened != nil && b.d.setupWindow == nil && b.fronts == [true] && b.asks.isEmpty && b.opened.isEmpty, "Open Atelier shows its window at her press, and asks macOS nothing")
    check(b.homePills.allSatisfy { $0.keyEquivalent.isEmpty }, "no button of it is on Return")
    click(opened)
    check(b.homePills.allSatisfy { $0.keyEquivalent.isEmpty }, "nor once she clicked in it")
    let stands = opened?.view.cards ?? [:]
    opened?.makeFirstResponder(b.homePill(.accessibility))
    check(b.homePill(.accessibility)?.title == Says.setupAllow && !b.homePills.contains { $0.action == #selector(AppDelegate.skipStep(_:)) }, "a permission skipped is found there with its button, and nothing is skipped there")
    b.homePress(.accessibility)
    check(b.asks == [.accessibility] && b.homePill(.accessibility)?.title == Says.setupSettings, "her press asks that one, once, and no other after it")
    check(Walk.home(b.walk), "a permission pressed there is kept for macOS reopening Atelier")
    b.give(.accessibility); b.look()
    check(b.said == [Says.stepIs(Says.accessName, Says.stepGiven)] && b.fronts == [true] && b.asks == [.accessibility] && b.walk == nil, "given, it says so aloud, and the window does not come forward by itself")
    check(stands.count == 4 && stands.allSatisfy { b.d.homeWindow?.view.cards[$0.key] === $0.value } && (opened?.firstResponder as? Pill)?.window === opened, "its rows stay the ones they were, and the keyboard in them")
    b.homePress(.screen)
    check(b.homePill(.screen)?.title == Says.setupReopen, "Screen Recording once asked for offers to reopen Atelier there too")
    b.homePress(.screen)
    let reopened = b.defaults
    check(b.reopened == 1 && Walk.home(b.walk), "which keeps that she was there")
    // what macOS asks about when needed
    let camera = b.homePills.first { $0.action == #selector(AppDelegate.openNeeded(_:)) }
    check(b.d.homeDrawn?.needed == b.needed && camera?.tag == Needed.camera.rawValue && b.homePills.filter { $0.action == #selector(AppDelegate.openNeeded(_:)) }.count == 1, "one macOS refuses has a button to its list, and no other has any")
    if let camera { b.d.openNeeded(camera) }
    check(b.opened == [Needed.camera.settings].compactMap { $0 }, "which opens that list")
    // its connection, the one fact the menu tells
    let told: [([String: Any], Finish.Line)] = [(["agent": "Bayard", "joined": false], .connecting), (["agent": "Bayard", "joined": true], .connected), (["agent": "Bayard", "joined": true, "paused": true], .paused)]
    for (o, line) in told {
        b.d.heard(["state": "holds", "paused": false].merging(o) { $1 })
        check(b.d.homeDrawn?.line == line && b.d.homeDrawn?.head == b.d.head && b.said.last == b.d.head, "it says \(b.d.head) as the menu does, and aloud as that changes")
    }
    b.d.heard(["state": "ended", "why": "told why"])
    check(b.d.window == nil && b.d.homeDrawn?.line == .away && b.d.homeDrawn?.says == "told why" && b.homePills.contains { $0.title == Says.connectAgain }, "a run that ended is told there, with the button that connects again, and no page beside it")
    b.d.heard(["state": "welcome"])
    check(b.d.homeWindow == nil && b.d.window != nil, "a page that waits for her takes its place")
    let front = b.fronts.count
    b.d.openHome()
    check(b.d.homeWindow == nil && b.fronts.count == front + 1 && b.fronts.last == true, "and is what Open Atelier shows while it waits")
    b.over()

    // the run asked what her agent did, no oftener than there is a reader for it
    b = Bench(first)
    let still: [String: Any] = ["state": "holds", "paused": false, "agent": "Bayard", "joined": true]
    b.d.heard(still)
    let before = b.latelies
    b.opens()
    let asked = b.latelies
    b.now += AppDelegate.latelyEvery - 1; b.d.heard(still)
    check(before == 0 && asked == 1 && b.latelies == 1 && AppDelegate.latelyEvery >= 60, "what her agent did is asked for as the window opens, and not again within a minute")
    b.now += 1; b.d.heard(still)
    check(b.latelies == 2, "but after it")
    b.d.cameBack()
    check(b.latelies == 3, "and at once as Atelier comes to the front")
    b.over()

    // Disconnect pressed there asks once more; the walk it forgets tells whether it was done
    b = Bench(first)
    b.opens()
    b.homePress(.accessibility)
    func boxed(_ action: Selector) -> Pill? { b.box?.contentView.flatMap { Ground.pills(in: $0).first { $0.action == action } } }
    func asksToEnd() { b.homePills.first { $0.title == Says.disconnect }?.performClick(nil) }
    let stay = #selector(AppDelegate.leaveAsked), leave = #selector(AppDelegate.disconnect), words = Says.disconnectAsk("Bayard")
    asksToEnd()
    let box = b.box
    check(box != nil && box === b.d.homeWindow?.question && b.walk != nil && b.said.last == words.aloud, "Disconnect in Atelier's own window asks once more, said aloud, and ends nothing yet")
    check((box?.firstResponder as? Pill)?.action == stay && boxed(leave)?.acceptsFirstMouse(for: nil) == false, "the keyboard is on Cancel, and Disconnect takes no click that only brings the app to her")
    check(!b.pressed(box, "\r") && b.box != nil && b.walk != nil, "Return does nothing")
    b.d.heard(["state": "holds", "paused": false, "agent": "Clara", "joined": true])
    check(b.box === box && (box?.firstResponder as? Pill)?.action == stay && b.d.homeDrawn?.agent == "Clara", "her agent's new name is said in the same box")
    check(b.pressed(box, "\u{1b}") && b.box == nil && b.d.homeWindow?.question == nil && b.walk != nil, "Escape is Cancel, and leaves the Mac connected")
    asksToEnd(); boxed(stay)?.performClick(nil)
    check(b.box == nil && b.walk != nil, "as Cancel does")
    check(b.signOuts == 0 && b.forgets == 0, "and neither signs this Mac out")
    b.d.pauseOrResume(); b.settle(0.05)
    check(b.signOuts == 0 && b.forgets == 0 && b.d.items().items.contains { $0.title == Says.disconnect }, "nor does Pause")
    b.homePress(.accessibility)
    asksToEnd(); boxed(leave)?.performClick(nil)
    check(b.box == nil && b.walk == nil, "her press on Disconnect there does it")
    check(b.signOuts == 1 && b.d.homeDrawn?.line == .away, "it has this Mac signed out, and says at once that it is not connected")
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true])
    check(b.d.homeDrawn?.line == .away, "whatever the run still says of the line")
    b.d.heard(["state": "signedOut", "told": true]); b.d.heard(["state": "ended", "why": "a line closed under it"]); b.d.over()
    check(b.forgets == 0 && b.d.homeDrawn?.line == .away && b.d.homeDrawn?.why == "" && b.d.homeDrawn?.can == .connect && b.d.homeDrawn?.person == "", "signed out and her atelier told, it says no more than how to connect")
    let sent = b.opened.count
    b.d.heard(["state": "welcome"])
    check(b.d.window != nil && b.d.homeWindow == nil && b.opened.count == sent, "a start after it is the first page again, which opens no browser before her press")
    for (what, answer, forgotten, says) in [
        ("her atelier not reached", ["state": "signedOut", "told": false], { true }, Says.signedOutUntold),
        ("a sign-out that ended with no word, after which the app forgets the sign-in itself", nil, { true }, Says.signedOutUntold),
        ("a sign-in that could not be forgotten", ["state": "signedOut", "why": "told why"], { true }, Says.notSignedOut("told why")),
        ("one with no word and no store", nil, { false }, Says.notSignedOut("")),
    ] as [(String, [String: Any]?, () throws -> Bool, String)] {
        b.over()
        b = Bench(first)
        b.forgotten = forgotten
        b.opens(); asksToEnd(); boxed(leave)?.performClick(nil)
        answer.map(b.d.heard)
        b.d.over()
        check(b.forgets == (answer == nil ? 1 : 0) && b.d.homeDrawn?.why == says && b.said.contains(says) && b.d.homeDrawn?.can == .connect, "\(what) is said")
    }
    b.over()
    b = Bench(first)
    b.signsOut = { throw Run.Shut(why: Says.changed) }
    b.opens(); asksToEnd(); boxed(leave)?.performClick(nil)
    check(b.signOuts == 1 && b.forgets == 1 && b.d.homeDrawn?.why == Says.signedOutUntold, "nor is a sign-out that could not start waited for")
    b.over()
    // whatever program holds the line, it is ended first, and quitting waits until this Mac is signed out
    b = Bench(first)
    b.opens()
    b.d.run = Run()
    check(b.d.applicationShouldTerminate(NSApplication.shared) == .terminateNow, "quitting a connected Mac waits for nothing")
    asksToEnd(); boxed(leave)?.performClick(nil)
    check(b.signOuts == 0, "nothing is signed out while the run she ended is not over")
    let waits = b.d.applicationShouldTerminate(NSApplication.shared)
    b.d.over()
    check(waits == .terminateLater && b.signOuts == 1 && b.left == 0, "then the app's own program signs this Mac out, though she quit meanwhile")
    b.d.heard(["state": "signedOut", "told": true]); b.d.over()
    check(b.left == 1 && b.starts == 0, "and Atelier quits once that is done")
    b.over()
    b = Bench(first, signsOut: 0.03)
    b.opens()
    b.d.run = Run()
    asksToEnd(); boxed(leave)?.performClick(nil)
    b.settle(2) { b.forgets == 1 }
    check(b.signOuts == 1 && b.forgets == 1 && b.d.homeDrawn?.why == Says.signedOutUntold, "neither a run that does not end nor a sign-out that says nothing is waited for longer than its bound")
    b.over()
    // Connect is offered from her press on Disconnect on, though the run that signs this Mac out is not over yet
    let again = #selector(AppDelegate.connect)
    func offers(_ b: Bench) -> [Bool] { [b.homePills.contains { $0.action == again }, b.d.items().items.contains { $0.action == again }] }
    for (what, told, starts) in [("her atelier told", true, 1), ("her atelier not reached", false, 0)] {
        b = Bench(first)
        b.d.heard(["state": "approved", "person": "ana"])
        b.opens()
        b.d.run = Run()
        let connected = offers(b)
        asksToEnd(); boxed(leave)?.performClick(nil)
        check(connected == [false, false] && offers(b) == [true, true] && b.d.homeDrawn?.says == Says.homeAway("Bayard"), "Connect is in the window and in the menu as soon as the window says to press it")
        b.homePills.first { $0.action == again }?.performClick(nil)
        b.d.over()
        check(b.starts == 0 && b.d.homeDrawn?.line == .connecting && b.d.homeDrawn?.person == "" && offers(b) == [false, false], "pressed before the run is over it says that it connects, and starts none beside it")
        b.d.heard(["state": "signedOut", "told": told]); b.d.over()
        check(b.starts == starts && (told || b.d.homeDrawn?.why == Says.signedOutUntold && offers(b) == [true, true]), "\(what), \(told ? "the next run starts once that one is over" : "she is told so first, with Connect beside it")")
        b.over()
    }
    b = Bench(first)
    b.opens(); asksToEnd(); boxed(leave)?.performClick(nil)
    b.d.heard(["state": "signedOut", "told": true]); b.d.over()
    b.homePills.first { $0.action == again }?.performClick(nil)
    check(b.starts == 1, "pressed once it is over, it starts one at once")
    b.over()
    b = Bench()
    b.holds()
    let ask = b.d.items().items.first { $0.title == Says.disconnect }?.action
    if let ask { _ = b.d.perform(ask) }
    check(b.d.homeWindow != nil && b.d.setupWindow == nil && b.box != nil && b.signOuts == 0 && b.fronts.last == true, "Disconnect in the menu asks the same question, over Atelier's own window opened for it")
    for (what, end) in [("the run's end", { $0.d.over() }), ("a run that ended", { $0.d.heard(["state": "ended", "why": "told why"]) }), ("a page that waits for her", { $0.d.heard(["state": "welcome"]) })] as [(String, (Bench) -> Void)] {
        b.over()
        b = Bench(first)
        b.opens(); asksToEnd()
        let was = b.box != nil
        end(b)
        check(was && b.box == nil, "\(what) takes the question away")
    }
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.d.openHome()
    check(b.box == nil, "and it does not come back with the window")
    b.over()

    // back where macOS, or her press, reopened the app; and only then
    for (ago, back) in [(5.0, true), (Walk.lasts + 1, false)] {
        b = Bench(first, defaults: reopened)
        b.now = start.addingTimeInterval(ago)
        b.d.takeWalk(); b.d.homeBack(); b.look()
        check((b.d.homeWindow != nil) == back && b.d.setupWindow == nil && b.asks.isEmpty && b.opened.isEmpty && b.walk == nil && b.fronts == (back ? [false] : []), "\(back ? "a window left for a reopening comes back, takes no key of another app" : "one left long ago does not come back"), and nothing is asked")
        b.over()
    }

    // opened again from the Finder, and closed
    b = Bench(rest)
    b.defaults[Setup.endedKey] = true
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.look()
    check(b.d.homeWindow == nil, "it does not open on its own")
    check(!b.d.applicationShouldHandleReopen(NSApplication.shared, hasVisibleWindows: false) && b.d.homeWindow != nil && b.fronts == [true], "Atelier opened again while it runs shows it")
    if let w = b.d.homeWindow { _ = b.d.windowShouldClose(w) }
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.look()
    check(b.d.homeWindow == nil && b.quits == 0 && b.d.head == Says.connectedTo("Bayard") && b.fronts == [true], "closed, it stays closed, nothing is quit and the line holds")
    // what her agent did, and the way back from the command's page
    b.d.openHome()
    let stamp = ISO8601DateFormatter(), day: TimeInterval = 86400
    stamp.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let lines = [0, 60, 2 * day].map { ["at": stamp.string(from: start.addingTimeInterval(-$0)), "did": "ran", "command": "date", "exit": $0 == 60 ? 1 : 0] as [String: Any] }
    b.d.heard(["state": "did", "lines": lines])
    check(b.d.homeDrawn?.did?.count == 2 && b.d.homeDrawn?.did?.last?.plain == Says.ranOff && b.fronts.count == 2, "it lists what was done today alone, and the answer it asked for opens no window")
    b.d.lately(); b.d.over()
    b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); b.d.heard(["state": "did", "lines": lines])
    check(b.fronts.count == 2, "nor does a later one, for a list she asked of a run that ended")
    b.d.heard(["state": "approved", "person": "another"])
    check(b.d.homeDrawn?.did == nil, "what was done for one person is not shown to another")
    b.d.commandHome = true
    b.d.commandDone()
    check(b.d.homeWindow != nil && b.d.setupWindow == nil && b.d.finishDrawn == nil && b.fronts.last == true, "the command's page opened from it leads back to it")
    b.over()

    // programs on this Mac asking her agent as her
    func press(_ b: Bench, _ action: Selector) -> Pill? { b.homePills.first { $0.action == action } }
    let turnOn = #selector(AppDelegate.askPrompts), agree = #selector(AppDelegate.agreePrompts), turnOff = #selector(AppDelegate.endPrompts), more = #selector(AppDelegate.morePrompts)
    func says(_ more: [String: Any]) { b.d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true].merging(more) { $1 }) }
    b = Bench(rest)
    b.opens()
    check(b.d.homeDrawn?.prompts == nil && b.d.homeWindow?.view.prompts.isHidden == true, "a run that says nothing of programs asking has no switch for it")
    says(["prompts": false])
    check(b.d.homeDrawn?.prompts?.on == false && press(b, turnOn) != nil && b.prompted.isEmpty, "off as the run says it is, and nothing said to the run")
    b.d.agreePrompts()
    check(b.prompted.isEmpty, "nothing turns it on that did not ask her first")
    b.d.homeWindow?.makeFirstResponder(press(b, turnOn))
    b.d.askPrompts()
    let gives = Says.promptsAsk("Bayard"), over = b.box
    check(b.prompted.isEmpty && over != nil && over === b.d.homeWindow?.question && b.said.last == gives.aloud, "turning it on asks her once more in a box over the window, all of it said aloud, and turns nothing on yet")
    check(b.d.homeDrawn?.prompts?.on == false && press(b, turnOn) != nil && !b.homePills.contains { $0.action == agree }, "the row under it stays as it was")
    check(read(over) == [gives.title] + gives.lines + [Says.promptsMore, Says.notNow, Says.promptsAgree], "it is read from its title over its three lines to its buttons")
    check((over?.firstResponder as? Pill)?.action == stay && (over?.initialFirstResponder as? Pill)?.action == stay, "the keyboard is on Not now")
    click(over); click(b.d.homeWindow)
    check(b.pressed(over, "\r") == false && b.prompted.isEmpty && b.box != nil && Ground.pills(in: over?.contentView ?? NSView()).allSatisfy { $0.keyEquivalent != "\r" } && b.homePills.allSatisfy { $0.keyEquivalent.isEmpty }, "no button is on Return")
    check(boxed(agree)?.acceptsFirstMouse(for: nil) == false, "and what gives takes no click that only brings the app to her")
    check(over?.preventsApplicationTerminationWhenModal == false, "Atelier can be quit, and macOS can reopen it, while it asks")
    boxed(more)?.performClick(nil)
    check(b.opened == [Docs.prompts].compactMap { $0 } && b.opened.first?.scheme == "https" && b.opened.first?.fragment != nil && b.box != nil && b.prompted.isEmpty, "Learn more opens the docs of it in her browser, and the question waits")
    says(["prompts": false, "agent": "Clara"])
    check(b.box === over && read(over).first == Says.promptsAsk("Clara").title && (over?.firstResponder as? Pill)?.action == stay, "her agent's new name is in the same box, the keyboard on Not now")
    says(["prompts": false])
    over?.makeFirstResponder(boxed(agree))
    check(b.pressed(over, "\u{1b}") && b.box == nil && b.d.homeWindow?.question == nil && b.prompted.isEmpty && press(b, turnOn) != nil, "Escape is Not now, from any button of it, and leaves it off")
    check((b.d.homeWindow?.firstResponder as? Pill)?.action == turnOn, "the keyboard is back on Turn on")
    b.d.askPrompts(); boxed(stay)?.performClick(nil)
    check(b.box == nil && b.prompted.isEmpty, "as does Not now")
    b.d.askPrompts()
    if let w = b.d.homeWindow { _ = b.d.windowShouldClose(w) }
    check(b.box == nil, "a window that goes takes its question with it")
    b.d.openHome()
    check(b.box == nil && press(b, turnOn) != nil && b.prompted.isEmpty, "and opens without it")
    for (what, end) in [("prompts turned on elsewhere", { _ in says(["prompts": true]) }), ("a run that says no more of them", { _ in says([:]) }), ("Disconnect", { $0.d.disconnect() }), ("the run's end", { $0.d.over() })] as [(String, (Bench) -> Void)] {
        says(["prompts": false]); b.d.askPrompts()
        let was = b.box != nil
        end(b)
        check(was && b.box == nil && b.d.homeWindow != nil && b.prompted.isEmpty, "\(what) takes the question away")
        b.d.over()
    }
    says(["prompts": false])
    b.d.askPrompts(); boxed(agree)?.performClick(nil)
    check(b.box == nil, "her press on Turn it on takes it away")
    check(b.prompted == [true] && b.d.homeDrawn?.prompts?.on == false, "her press there says it once to the run, and it is on only once the run says so")
    let line = b.fronts.count
    says(["prompts": true])
    check(b.d.homeDrawn?.prompts?.on == true && press(b, turnOff) != nil && b.said.last == Says.stepIs(Says.prompts, Says.promptsOn) && b.fronts.count == line, "then it is, and says so aloud")
    b.d.endPrompts()
    check(b.prompted == [true, false] && b.box == nil, "turning it off asks nothing")
    says(["prompts": false, "paused": true])
    check(b.d.homeDrawn?.prompts == .init(on: false), "a pause that ended it shows it off")
    b.d.askPrompts(); b.d.agreePrompts()
    b.d.heard(["state": "prompts", "refused": "told why"]); says(["prompts": false, "paused": true])
    check(b.d.homeDrawn?.prompts == .init(on: false, refused: "told why") && b.said.last == "told why" && press(b, turnOn) != nil, "a word not taken is told there in the run's own sentence")
    says(["prompts": false])
    check(b.d.homeDrawn?.prompts == .init(on: false), "and no longer once she resumed")
    for (what, end) in [("Disconnect", { $0.d.disconnect() }), ("a run that ended", { $0.d.heard(["state": "ended", "why": "told why"]) }), ("the run's end", { $0.d.over() })] as [(String, (Bench) -> Void)] {
        says(["prompts": true])
        let was = b.d.homeDrawn?.prompts?.on
        end(b)
        check(was == true && b.d.homeDrawn != nil && b.d.homeDrawn?.prompts == nil, "\(what) leaves no switch shown on")
        b.d.over()
    }
    b.d.heard(["state": "prompts", "refused": "told why"])
    check(b.d.homeDrawn?.prompts == .init(refused: "told why") && press(b, turnOn) == nil && press(b, turnOff) == nil, "where it can not be switched, a word not taken is told with no button beside it")
    b.over()

    for scale in [1.3, 3.2] as [CGFloat] {
        Look.asked = (nil, scale)
        let size = Question.make(Asks.prompts.words("Bayard"), target: b.d, Asks.prompts.presses, most: 1280).frame.size
        check(size.width <= 1280 && size.height <= 640, "the question fits a small screen with text \(scale) times as large")
    }
    Look.asked = (nil, nil)

    // a newer Atelier
    func tells(_ b: Bench) -> Bool { b.d.items().items.contains { $0.title == Says.newer } }
    for official in [true, false] {
        b = Bench(rest, official: official)
        b.opens()
        for version in ["0.33.0", "0.32.9", "x"] {
            b.d.heard(["state": "app", "version": version])
            check(b.d.homeDrawn?.newer == nil && !tells(b), "\(version) is no newer Atelier to tell of")
        }
        b.d.heard(["state": "app", "version": "0.34.0", "from": "https://elsewhere.example.com/Atelier-0.34.0-apple.zip"])
        let get = b.homePills.first { $0.action == #selector(AppDelegate.getNewer) }
        check((get != nil) == official && tells(b) == official && (b.d.homeDrawn?.newer?.version == "0.34.0") == official, official ? "a newer one is told in the menu and in the window, by its version" : "but never by an app that was not built to be given out")
        check(b.opened.isEmpty && b.fronts == [true] && b.quits == 0, "nothing is opened, brought forward or quit for it")
        if let get {
            check(get.accessibilityLabel() == Says.stepIs(Says.newerIs("0.34.0"), Says.newerPage), "its button says aloud what it is for")
            b.d.getNewer()
            check(b.opened.map(\.absoluteString) == ["https://atelier.example.com"], "her press opens her atelier's own address, never one the run names, and no more")
        }
        b.host = URL(string: "file:///Applications")
        b.d.heard(["state": "app", "version": "0.34.0"]); b.d.getNewer()
        check(b.d.homeDrawn?.newer == nil && !tells(b) && b.opened.count == (official ? 1 : 0), "where that is no https address nothing is told or opened")
        b.host = URL(string: "https://atelier.example.com")
        b.d.heard(["state": "app", "version": "0.33.0"])
        check(b.d.homeDrawn?.newer == nil && !tells(b), "taken back, it is told no more")
        b.over()
    }
    b = Bench(rest)
    b.opens()
    b.d.heard(["state": "update", "version": "0.40.0", "newerShell": true])
    b.d.getNewer()
    check(tells(b) && b.d.homeDrawn?.newer?.version == nil && b.opened.map(\.absoluteString) == ["https://atelier.example.com"], "a program that needs a newer app says that one is ready, and never the program's version as the app's: her press opens her atelier")
    b.over()

    // opened at login
    b = Bench(rest)
    b.opens()
    let beside = b.logins.isEmpty && b.defaults[LoginItem.onceKey] == nil
    b.login = .off
    b.opens(); b.opens()
    let once = b.logins == [true] && b.noted == [Says.loginNow], chosen = b.defaults
    b.over()
    b = Bench(rest, defaults: chosen)
    b.login = .off
    b.opens()
    check(beside && once && b.logins.isEmpty && b.noted.isEmpty, "the installed app alone switches opening at login on by itself, once and saying so, and never again after she switched it off")
    b.over()

    // this Mac's sleep
    b = Bench()
    b.d.hearsSleep()
    [NSWorkspace.willSleepNotification, NSWorkspace.didWakeNotification].forEach { NSWorkspace.shared.notificationCenter.post(name: $0, object: nil) }
    check(b.slept == ["willSleep", "didWake"], "the run is told that this Mac is about to sleep, and that it woke")
    NSWorkspace.shared.notificationCenter.removeObserver(b.d!)
    b.over()

    // what macOS wants declared before it asks for a command
    check(Needed.undeclared(info: [:], held: nil).count == Needed.allCases.count, "an app with no usage texts declares nothing")
    if let info = Bundle.main.infoDictionary, info["CFBundleIdentifier"] != nil {
        let missing = Needed.undeclared(info: info, held: Needed.held())
        check(missing.isEmpty, "this app declares what macOS asks about when needed, but not \(missing.map(\.name).joined(separator: ", "))")
    }

    // a run that ends while something is waited for
    b = Bench()
    b.d.heard(["state": "welcome"]); b.d.welcomed()
    b.d.heard(["state": "line", "text": "trying"])
    let shown = b.d.window != nil
    b.d.over()
    b.d.heard(["state": "line", "text": "trying"])
    check(shown && b.d.window == nil, "a run that ended while a page waited leaves no page for the next run's words")
    b.over()
    return (checks, failed)
}

/// Her press on Disconnect while the line is held by a program that knows no word of a sign-out, both programs run by the node
/// ATELIER_APP_CHECK_NODE names: the host, a stand-in of node's, hears of it from the program this app carries, where it
/// carries one, with the sign-in this Mac kept in a folder of `root`. → the number of checks and those that failed.
func signOutSelfCheck(root: String) -> (Int, [String]) {
    let env = ProcessInfo.processInfo.environment, home = "\(root)/signs-out"
    guard let carried = Bundle.main.resourceURL?.appendingPathComponent("program/cli.js").path, FileManager.default.fileExists(atPath: carried) else { return (0, []) }
    guard let node = env["ATELIER_APP_CHECK_NODE"] else { return (1, ["sign-out: a node to check with is named"]) }
    try? FileManager.default.createDirectory(atPath: "\(home)/atelier", withIntermediateDirectories: true)
    var calls: [[String: Any]] = [], held = false
    func started(_ program: String, _ said: @escaping ([String: Any]) -> Void) -> Run {
        let run = Run()
        run.said = said
        try? run.begin(node: URL(fileURLWithPath: node), words: ["--input-type=module", "--eval", program], first: Data(), environment: ["HOME": home, "PATH": "/usr/bin:/bin"])
        return run
    }
    let b = Bench(defaults: [Setup.endedKey: true], carried: true)
    let host = started("import http from 'node:http'; const s = http.createServer((q, r) => { console.log(JSON.stringify({ call: `${q.method} ${q.url}`, as: q.headers.authorization })); r.setHeader('content-type', 'application/json'); r.end('{\"ok\":true}'); }); s.listen(0, '127.0.0.1', () => console.log(JSON.stringify({ port: s.address().port })));") { calls.append($0) }
    defer { host.stop() }
    b.settle(20) { !calls.isEmpty }
    guard let port = calls.first?["port"] as? Int else { return (1, ["sign-out: the stand-in host listens"]) }
    let at = "http://127.0.0.1:\(port)", session = "line-of-this-mac"
    let kept: [String: Any] = [at: ["session": session, "expires": "2099-01-01T00:00:00.000Z", "person": ["id": "person:1", "name": "Ana"]]]
    try? JSONSerialization.data(withJSONObject: kept).write(to: URL(fileURLWithPath: "\(home)/atelier/line-signins"))
    let named = ["ATELIER_APP_NODE": node, "ATELIER_APP_PROGRAM": carried, "ATELIER_APP_HOST": at, "HOME": home, "XDG_CONFIG_HOME": home, "ATELIER_FIXTURE_HOME": home]
    named.forEach { setenv($0, $1, 1) }
    defer { named.keys.forEach { name in if let was = env[name] { setenv(name, was, 1) } else { unsetenv(name) } } }
    let older = started("import readline from 'node:readline'; console.log(JSON.stringify({ state: 'holds', paused: false, agent: 'Bayard' })); readline.createInterface({ input: process.stdin }).on('line', (l) => { if (JSON.parse(l).end) process.exit(0); });") { held = true; b.d.heard($0) }
    older.over = { b.d.over() }
    b.d.run = older
    b.settle(20) { held }
    b.opens()
    b.d.disconnect()
    b.settle(20) { b.d.run == nil }
    let told = calls.dropFirst().map { "\($0["call"] ?? "") \($0["as"] ?? "")" }
    let holds = told == ["POST /api/logout Session \(session)"] && b.d.homeDrawn?.why == "" && b.d.homeDrawn?.line == .away && !FileManager.default.fileExists(atPath: "\(home)/atelier/line-signins")
    b.over()
    return (1, holds ? [] : ["sign-out: Disconnect signs this Mac out at the host with its own sign-in, whatever program holds the line: \(told), \(b.said.last ?? "")"])
}
