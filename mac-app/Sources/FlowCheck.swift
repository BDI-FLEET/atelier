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
    var signature = "one"
    private(set) var d: AppDelegate!
    /// Each one made, since a read of it may still run after its check.
    private static var made: [Bench] = []

    /// `network`: with the local network's row, which no other check needs.
    init(_ access: [Step: Step.Access] = [:], defaults: [String: Any] = [:], network: Bool = false) {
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
        o.reopen = { [unowned self] _ in self.reopened += 1 }
        o.quit = { [unowned self] in self.quits += 1 }
        o.copy = { [unowned self] in self.copied.append($0) }
        o.kept = { [unowned self] in self.defaults[$0] }
        o.keep = { [unowned self] in self.defaults[$1] = $0 }
        o.signature = { [unowned self] in self.signature }
        o.now = { [unowned self] in self.now }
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
    func over() { let n = locked { () -> Int in stalled = []; return looks.values.reduce(0, +) }; (0..<n).forEach { _ in held.signal() }; settle(0.02); d.setupWindow?.close(); d.window?.close() }

    /// The main thread left to its work for `seconds`, or until `done`.
    func settle(_ seconds: TimeInterval = 0.12, until done: () -> Bool = { false }) {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end, !done() { RunLoop.main.run(until: Date().addingTimeInterval(0.005)) }
    }
    /// macOS asked again, and what follows from it done.
    func look() { var told = false; d.look { told = true }; settle(2) { told }; settle() }
    func holds(_ more: [String: Any] = ["agent": "Bayard", "joined": true]) { d.heard(["state": "holds", "paused": false].merging(more) { $1 }); settle(2) { self.d.setupDrawn != nil || self.d.finishDrawn != nil } }
    /// The line held, the checklist open, and Set up pressed.
    func walks() { holds(); d.beginSetup(); settle() }
    var page: PageWindow? { (d.setupWindow ?? d.window) as? PageWindow }
    var pills: [Pill] { page?.contentView.map(Bench.pills) ?? [] }
    private static func pills(in view: NSView) -> [Pill] { view.subviews.flatMap { ($0 as? Pill).map { [$0] } ?? pills(in: $0) } }
    func pill(_ step: Step, _ action: Selector = #selector(AppDelegate.pressStep(_:))) -> Pill? { pills.first { $0.inRow && $0.tag == Step.allCases.firstIndex(of: step) && $0.action == action } }
    func press(_ step: Step) { if let p = pill(step) { d.pressStep(p) }; settle() }
    var walk: Any? { defaults[Walk.key] }
}

/// → the number of checks and those that failed.
func flowSelfCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("flow: \(what)") } }
    let start = Date(timeIntervalSince1970: 1_000_000)
    func kept(_ asked: Set<Step>, ago: TimeInterval) -> [String: Any] { [Walk.key: Walk.kept(asked, at: start.addingTimeInterval(-ago)), Setup.endedKey: true] }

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
    b.holds(); b.look()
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
        b.give(.network, .missing)
        b.d.showSetup(); b.settle(2) { b.looked(.network) > 0 || !given }; b.settle()
        check(b.d.setup.state(.network) == .needed && (b.looked(.network) > 0) == given && b.defaults[Setup.networkKey] == nil && b.asks.isEmpty, given ? "one switched off since is seen once she opens the checklist, and kept no more" : "nor is it looked at as she opens the checklist")
        b.over()
    }
    b = Bench(rest.merging([.network: .missing]) { $1 }, network: true)
    b.stall(.network)
    b.d.takeNetwork()
    b.walks(); b.look()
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
    func click(_ w: PageWindow?) {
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

    // how the connection stands
    b = Bench([.fullDisk: .given, .accessibility: .given, .screen: .given, .automation: .given])
    b.d.heard(["state": "welcome"]); b.d.agreed()
    b.holds(["agent": "", "joined": false])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting, "neither the menu nor the finish says connected before her computer joined")
    b.holds()
    check(b.d.head == Says.connectedTo("Bayard") && b.d.finishDrawn?.line == .connected, "both do once it did")
    b.holds(["agent": "Bayard", "joined": false])
    check(b.d.head == Says.connecting && b.d.finishDrawn?.line == .connecting && b.d.finishDrawn?.agent == "Bayard", "and not once it dropped and the line is retried, her agent still named")
    b.holds(["agent": "Bayard"])
    check(b.d.head == Says.connectedTo("Bayard"), "a program older than the word says it by her agent's name")
    if let copy = b.pills.first(where: { $0.action == #selector(AppDelegate.copyTry(_:)) }) { b.d.copyTry(copy) }
    check(b.copied == [Says.tries[0]] && b.said.last == Says.copied, "an example copied is said aloud")
    b.over()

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
