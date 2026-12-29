// Atelier's own window, which she opens from the menu or by opening the app again: whom this Mac is connected to, what macOS
// allows, what her agent did today, the atelier command, and the versions. It draws what the delegate knows (main.swift) and
// changes in place, so the keyboard and VoiceOver stay where they are.
import AppKit

struct Home: Equatable {
    /// The atelier command: found by a new Terminal window, there but not found by it, or not there.
    enum Terminal { case installed, unseen, none }
    /// What she can do about the connection.
    enum Can { case pause, resume, connect, nothing }

    /// A newer Atelier to get, said at the top.
    var newer: Newer?
    /// Whether programs on this Mac may ask her agent as her: nil where the run says nothing of it.
    var prompts: Prompts?
    var line = Finish.Line.connecting, can = Can.nothing
    var agent = "", person = "", mac = ""
    /// Why the run ended, where it said so.
    var why = ""
    var list = AppDelegate.Checklist(setup: Setup())
    /// What macOS says of the things asked about when needed, those it answered for.
    var needed: [Needed: Needed.State] = [:]
    /// What her agent did today, newest first; nil until the program said.
    var did: [Lately.Row]?
    /// nil for an app that does not carry the command.
    var terminal: Terminal?
    /// nil for an app that does not update itself.
    var updates: UpdaterSays?
    var versions = ""

    /// `on` as the run said it, nil where it can not be switched, and why it did not take her word.
    struct Prompts: Equatable { var on: Bool?, refused = "" }

    /// How the connection stands, her agent's name apart from the words before it.
    static func heading(_ line: Finish.Line, agent: String) -> (String, String?) {
        switch line {
        case .connected: return agent.isEmpty ? (Says.connected, nil) : (Says.connectedHead, agent)
        case .connecting: return (Says.connecting, nil)
        case .paused: return (Says.pausedHead, nil)
        case .away: return (Says.notConnected, nil)
        }
    }
    static func head(_ line: Finish.Line, agent: String) -> String { let (words, name) = heading(line, agent: agent); return [words, name].compactMap { $0 }.joined(separator: " ") }

    var head: String { Home.head(line, agent: agent) }
    var says: String {
        switch line {
        case .connected: return Says.homeReady(agent)
        case .connecting: return Says.homeWaits
        case .paused: return Says.homePaused(agent)
        case .away: return why.isEmpty ? Says.homeAway(agent) : why
        }
    }
    /// Its permissions: the checklist's own rows, with no Skip.
    var rows: [StepRow] {
        list.setup.steps.filter { $0 != .command }.map { step in
            var row = AppDelegate.row(step, of: list)
            row.skip = false
            return row
        }
    }
    /// How many of today's are shown: the rest is in the list of its own.
    static let most = 5
}

/// The window: resizable, its page scrolled inside it, and closed by Command-W as any other.
final class HomeWindow: PageWindow {
    /// The least of it, how much wider than its page it may be, and how high it opens where there is room.
    static let least: CGFloat = 360, wider: CGFloat = 1.5, opens: CGFloat = 780
    let view = HomeView()
    /// What it asks her now, over it.
    var question: Question?

    static func make(most: NSSize = NSScreen.main?.visibleFrame.size ?? NSSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude)) -> HomeWindow {
        let size = NSSize(width: min(Look.scaled(Look.setupWidth), most.width), height: min(Look.scaled(opens), most.height))
        let w = HomeWindow(contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .closable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        AppDelegate.dress(w, title: Says.name)
        w.contentView = w.view.ground
        w.setContentSize(size)
        w.contentMinSize = NSSize(width: size.width, height: min(least, size.height))
        w.contentMaxSize = NSSize(width: size.width * wider, height: .greatestFiniteMagnitude)
        w.autorecalculatesKeyViewLoop = true
        return w
    }
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        if event.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command, event.charactersIgnoringModifiers == "w" { performClose(nil); return true }
        return super.performKeyEquivalent(with: event)
    }
}

/// What the window shows. Each part is a view of its own that stays, and is drawn anew only where what it says changed.
final class HomeView {
    let ground = Ground()
    /// Its parts from the top down; the permissions' cards by their step.
    let heading = NSStackView(), newer = Card(), connection = Card(), count = Look.label("", Look.quiet), needed = Card(), prompts = Card(), did = Card(), terminal = Card(), updates = UpdaterCard(), foot = NSStackView()
    private(set) var cards: [Step: Card] = [:]
    let scroll = NSScrollView()
    /// How high the window is where its page is whole in it.
    var height: CGFloat { page.fittingSize.height + HomeView.bar }
    private let page = Page.column([], spacing: 16)
    private var drawn: Home?
    private let inner = Look.scaled(Look.setupWidth) - Look.inset.left - Look.inset.right
    private var within: CGFloat { inner - 2 * Look.cardInset.width }
    /// What the title bar's buttons keep free of the page.
    private static let bar: CGFloat = 32

    init() {
        let back = Down()
        scroll.drawsBackground = false
        scroll.hasVerticalScroller = true
        scroll.documentView = back
        scroll.automaticallyAdjustsContentInsets = false
        page.edgeInsets = NSEdgeInsets(top: Look.inset.top - HomeView.bar, left: 0, bottom: Look.inset.bottom, right: 0)
        ground.addSubview(scroll)
        back.addSubview(page)
        for view in [scroll, back, page] { view.translatesAutoresizingMaskIntoConstraints = false }
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: ground.topAnchor, constant: HomeView.bar), scroll.bottomAnchor.constraint(equalTo: ground.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: ground.leadingAnchor), scroll.trailingAnchor.constraint(equalTo: ground.trailingAnchor),
            back.topAnchor.constraint(equalTo: scroll.contentView.topAnchor), back.leadingAnchor.constraint(equalTo: scroll.contentView.leadingAnchor), back.trailingAnchor.constraint(equalTo: scroll.contentView.trailingAnchor),
            page.topAnchor.constraint(equalTo: back.topAnchor), page.bottomAnchor.constraint(equalTo: back.bottomAnchor),
            page.centerXAnchor.constraint(equalTo: back.centerXAnchor), page.widthAnchor.constraint(equalToConstant: inner),
        ])
        for card in [newer, connection, needed, prompts, did, terminal] { card.widthAnchor.constraint(equalToConstant: inner).isActive = true }
    }

    /// `next` in place of what is shown, the keyboard kept on the button it was on, or on one of the same part.
    func show(_ next: Home, target: AnyObject) {
        let was = ground.window?.firstResponder as? Pill, part = was.flatMap { pill in page.arrangedSubviews.first { pill.isDescendant(of: $0) } }
        if drawn == nil || drawn?.rows.map(\.step) != next.rows.map(\.step) { lay(next, target) }
        if drawn?.head != next.head { head(next) }
        if drawn == nil || drawn?.newer != next.newer { tell(next, target) }
        if drawn.map(Connection.init) != Connection(next) { connect(next, target) }
        for row in next.rows where drawn?.rows.first(where: { $0.step == row.step }) != row { cards[row.step].map { row.fill($0, target: target, width: inner, calm: true) } }
        if drawn?.rows.map(\.state) != next.rows.map(\.state) { Look.relabel(count, Says.homeAllowed(next.rows.filter { $0.state == .given }.count, next.rows.count), Look.quiet) }
        if drawn?.needed != next.needed || drawn?.agent != next.agent { need(next, target) }
        if drawn == nil || drawn?.prompts != next.prompts || drawn?.agent != next.agent { ask(next, target) }
        if drawn?.did != next.did || drawn?.agent != next.agent || drawn?.can != next.can { lately(next, target) }
        if drawn?.terminal != next.terminal || drawn?.agent != next.agent { command(next, target) }
        if drawn == nil || drawn?.updates != next.updates { updates.show(next.updates, target: target, updater: (target as? AppDelegate)?.updater, width: inner) }
        if drawn?.versions != next.versions {
            foot.arrangedSubviews.forEach { $0.removeFromSuperview() }
            foot.addArrangedSubview(Look.line(next.versions, Look.small, Look.quiet))
        }
        drawn = next
        if let was, was.window == nil { ground.window?.makeFirstResponder(Ground.nearest(was, in: part.flatMap { $0.window == nil ? nil : $0 } ?? ground)) }
        if let window = ground.window { NSAccessibility.post(element: window, notification: .layoutChanged) }
    }

    /// What the card of the connection says, by which it is drawn again.
    private struct Connection: Equatable {
        let says: String, person: String, mac: String, can: Home.Can
        init(_ home: Home) { says = home.says; person = home.person; mac = home.mac; can = home.can }
    }

    private func lay(_ next: Home, _ target: AnyObject) {
        page.arrangedSubviews.forEach { $0.removeFromSuperview() }
        cards = [:]
        let mark = NSImageView(image: Look.ownMarkColoured(Look.markSize))
        mark.setAccessibilityElement(false)
        let top = NSStackView(views: [mark, heading])
        top.spacing = 16
        let allows = NSStackView(views: [HomeView.title(Says.homeAllows), NSView(), count])
        allows.widthAnchor.constraint(equalToConstant: inner).isActive = true
        let rows = next.rows.map { row -> Card in
            let card = row.view(target: target, width: inner, calm: true)
            cards[row.step] = card
            return card
        }
        let list = Page.column(rows, spacing: 8)
        for view in [top, newer, connection, allows, list, needed, prompts, did, terminal, updates, foot] { page.addArrangedSubview(view) }
        page.setCustomSpacing(26, after: connection)
        page.setCustomSpacing(10, after: allows)
        page.setCustomSpacing(8, after: list)
        page.setCustomSpacing(26, after: needed)
        page.setCustomSpacing(20, after: terminal)
        page.setCustomSpacing(20, after: updates)
    }

    private func head(_ next: Home) {
        heading.arrangedSubviews.forEach { $0.removeFromSuperview() }
        let (said, name) = Home.heading(next.line, agent: next.agent), words = Look.heading(said, accent: name, size: 30, width: inner - Look.markSize - 16)
        words.setAccessibilityRole(HomeView.headingRole)
        heading.addArrangedSubview(words)
    }

    private func tell(_ next: Home, _ target: AnyObject) {
        newer.isHidden = next.newer == nil
        guard let ready = next.newer else { return }
        let get = Pill(Says.newerPage, .outlined, target, #selector(AppDelegate.getNewer), small: true)
        get.setAccessibilityLabel(Says.stepIs(Says.newerIs(ready.version), Says.newerPage))
        newer.show(beside([get]) { width in
            [Look.paragraph(Says.newerIs(ready.version), Look.strong, Look.text, width: width), Look.paragraph(Says.newerHow, Look.small, Look.body, width: width)]
        })
    }

    private func connect(_ next: Home, _ target: AnyObject) {
        var presses: [Pill] = []
        let ends = Pill(Says.disconnect, .quiet, target, #selector(AppDelegate.askDisconnect), small: true)
        ends.firstClick = false
        switch next.can {
        case .pause, .resume:
            presses = [ends,
                       Pill(next.can == .pause ? Says.pause : Says.resume, next.can == .pause ? .outlined : .primary, target, #selector(AppDelegate.pauseOrResume), small: true)]
        case .connect: presses = [Pill(Says.connectAgain, .primary, target, #selector(AppDelegate.connect), small: true)]
        case .nothing: break
        }
        let who = [next.person.isEmpty ? nil : Says.homeAs(next.person), next.mac.isEmpty ? nil : Says.homeMac(next.mac)].compactMap { $0 }.joined(separator: "  ·  ")
        connection.show(beside(presses) { width in
            [Look.paragraph(next.says, Look.lead, Look.text, width: width)] + (who.isEmpty ? [] : [Look.paragraph(who, Look.small, Look.quiet, width: width)])
        })
    }

    private func need(_ next: Home, _ target: AnyObject) {
        needed.isHidden = next.needed.isEmpty
        let high = Pill(Says.setupSettings, .quiet, target, #selector(AppDelegate.openNeeded(_:)), small: true).intrinsicContentSize.height
        let rows = Needed.allCases.compactMap { one -> NSView? in
            guard let state = next.needed[one] else { return nil }
            let word = Look.label(Needed.word(state), state == .allowed ? Look.gold : Look.quiet)
            word.setAccessibilityLabel(Says.stepIs(one.name, Needed.word(state)))
            let name = Look.line(one.name, Look.small, Look.text)
            name.setAccessibilityElement(false)
            let row = NSStackView(views: [name, NSView(), word])
            row.spacing = 10
            if [.refused, .partly].contains(state) {
                let open = Pill(Says.setupSettings, .quiet, target, #selector(AppDelegate.openNeeded(_:)), small: true)
                open.tag = one.rawValue
                open.flush = true
                open.setAccessibilityLabel(Says.stepIs(one.name, Says.setupSettings))
                row.addArrangedSubview(open)
            }
            row.heightAnchor.constraint(equalToConstant: high).isActive = true
            row.widthAnchor.constraint(equalToConstant: within).isActive = true
            return row
        }
        let title = HomeView.title(Says.neededTitle), how = Look.paragraph(Says.neededHow(next.agent), Look.small, Look.body, width: within)
        let all = Page.column([title, how] + rows, spacing: 0)
        all.setCustomSpacing(6, after: title)
        all.setCustomSpacing(8, after: how)
        needed.show(all)
    }

    private func ask(_ next: Home, _ target: AnyObject) {
        prompts.isHidden = next.prompts == nil
        guard let now = next.prompts else { return }
        let press = now.on.map { on -> Pill in
            let press = Pill(on ? Says.promptsTurnOff : Says.promptsTurnOn, .outlined, target, on ? #selector(AppDelegate.endPrompts) : #selector(AppDelegate.askPrompts), small: true)
            press.setAccessibilityLabel(Says.stepIs(Says.prompts, press.title))
            return press
        }
        prompts.show(beside([press].compactMap { $0 }) { width in
            let title = HomeView.title(Says.prompts), state = now.on.map { Look.label($0 ? Says.promptsOn : Says.promptsOff, $0 ? Look.text : Look.quiet) }
            let top = NSStackView(views: [title, state].compactMap { $0 })
            top.spacing = 10
            return [top] + [Says.promptsWhat(next.agent), now.on == true ? Says.promptsSince(next.agent) : nil].compactMap { $0 }.map { Look.paragraph($0, Look.small, Look.body, width: width) }
                + (now.refused.isEmpty ? [] : [Look.paragraph(now.refused, Look.small, Look.text, width: width)])
        })
    }

    private func lately(_ next: Home, _ target: AnyObject) {
        did.isHidden = next.did == nil
        guard let done = next.did else { return }
        let time = Look.scaled(44), what = Look.scaled(138), gap: CGFloat = 10
        let rows = done.prefix(Home.most).map { row -> NSView in
            let line = NSStackView(views: [HomeView.cut(row.time, Look.small, Look.quiet, time), HomeView.cut(row.plain, Look.small, Look.text, what),
                                           HomeView.cut(row.about, row.said ? Look.small : Look.mono, Look.body, within - time - what - 2 * gap)])
            line.spacing = gap
            line.alignment = .firstBaseline
            return line
        }
        let none = Look.paragraph(Says.homeQuiet, Look.small, Look.body, width: within)
        let top = NSStackView(views: [HomeView.title(Says.homeDid(next.agent)), NSView()])
        top.widthAnchor.constraint(equalToConstant: within).isActive = true
        if next.can == .pause || next.can == .resume {
            let more = Pill(Says.homeMore(done.count - rows.count), .quiet, target, #selector(AppDelegate.lately), small: true)
            more.flush = true
            top.addArrangedSubview(more)
        }
        let all = Page.column([top] + (done.isEmpty ? [none] : rows), spacing: 8)
        all.setCustomSpacing(6, after: top)
        did.show(all)
    }

    private func command(_ next: Home, _ target: AnyObject) {
        terminal.isHidden = next.terminal == nil
        guard let now = next.terminal else { return }
        let remove = Pill(Says.commandRemove, .quiet, target, #selector(AppDelegate.removeCommand), small: true)
        remove.setAccessibilityLabel(Says.stepIs(Says.homeTerminal, Says.commandRemove))
        remove.firstClick = false
        remove.flush = now == .installed
        let install = Pill(Says.commandInstall, .outlined, target, #selector(AppDelegate.installFromHome), small: true)
        install.setAccessibilityLabel(Says.stepIs(Says.homeTerminal, Says.commandInstall))
        terminal.show(beside((now == .none ? [] : [remove]) + (now == .installed ? [] : [install])) { width in
            let title = HomeView.title(Says.homeTerminal), said = now == .installed ? Says.homeTerminalThere(next.agent) : now == .unseen ? Says.homeTerminalUnseen : Says.homeTerminalNone(next.agent)
            return [title, Look.paragraph(said, Look.small, Look.body, width: width)]
        })
    }

    /// Words with `presses` to their right.
    private func beside(_ presses: [Pill], _ words: (CGFloat) -> [NSView]) -> NSView {
        let buttons = NSStackView(views: presses)
        buttons.spacing = 4
        let row = NSStackView(views: [Page.column(words(within - (presses.isEmpty ? 0 : buttons.fittingSize.width + 16)), spacing: 6), NSView()] + (presses.isEmpty ? [] : [buttons]))
        row.spacing = 0
        row.widthAnchor.constraint(equalToConstant: within).isActive = true
        return row
    }
    fileprivate static let headingRole = NSAccessibility.Role(rawValue: "AXHeading")
    private static func title(_ words: String) -> NSTextField {
        let t = Look.label(words, Look.gold)
        t.setAccessibilityRole(headingRole)
        return t
    }
    /// One line of words `width` wide, cut at its end, whole in its tooltip.
    private static func cut(_ words: String, _ font: NSFont, _ colour: NSColor, _ width: CGFloat) -> NSTextField {
        let t = Look.line(words, font, colour)
        t.lineBreakMode = .byTruncatingTail
        t.toolTip = words
        t.widthAnchor.constraint(equalToConstant: width).isActive = true
        return t
    }
}

/// What Atelier's own window asks her once more.
enum Asks {
    case disconnect, prompts
    func words(_ agent: String) -> Question.Words { self == .disconnect ? Says.disconnectAsk(agent) : Says.promptsAsk(agent) }
    var presses: Question.Presses {
        switch self {
        case .disconnect: return .init(leave: #selector(AppDelegate.leaveAsked), act: #selector(AppDelegate.disconnect))
        case .prompts: return .init(leave: #selector(AppDelegate.leaveAsked), act: #selector(AppDelegate.agreePrompts), more: #selector(AppDelegate.morePrompts))
        }
    }
}

/// A question in a small box over Atelier's own window, before a press that ends or gives something: Escape is the button
/// that leaves things as they are, where the keyboard is as it comes; the other is on no key, and takes no click that only
/// brings the app to her.
final class Question: NSWindow {
    /// `more`: the words of a link to a page that says more.
    struct Words: Equatable {
        let title: String, lines: [String], leave: String, act: String
        var more: String? = nil
        /// All that is said before she presses, as it is said aloud.
        var aloud: String { ([title] + lines).joined(separator: " ") }
    }
    /// What each of its buttons does.
    struct Presses { let leave: Selector, act: Selector; var more: Selector? = nil }
    /// How wide it is, where there is room, and what is free around its words.
    static let width: CGFloat = 440, inset: CGFloat = 24
    private var words: Words?, within: CGFloat = 0

    static func make(_ words: Words, target: AnyObject, _ presses: Presses, most: CGFloat = NSScreen.main?.visibleFrame.width ?? .greatestFiniteMagnitude) -> Question {
        let w = Question(contentRect: .zero, styleMask: [.titled, .fullSizeContentView], backing: .buffered, defer: false)
        AppDelegate.dress(w, title: Says.name)
        w.backgroundColor = Look.card
        w.preventsApplicationTerminationWhenModal = false
        w.autorecalculatesKeyViewLoop = true
        w.within = min(Look.scaled(width), most) - 2 * inset
        w.show(words, target: target, presses)
        return w
    }
    /// Other words in it, where they changed.
    func show(_ words: Words, target: AnyObject, _ presses: Presses) {
        guard words != self.words else { return }
        self.words = words
        let title = Look.heading(words.title, accent: nil, size: 20, width: within)
        title.setAccessibilityRole(HomeView.headingRole)
        let more = words.more.flatMap { said in presses.more.map { Pill(said, .link, target, $0, small: true) } }
        let leaves = Pill(words.leave, .quiet, target, presses.leave, small: true), acts = Pill(words.act, .outlined, target, presses.act, small: true)
        leaves.keyEquivalent = "\u{1b}"
        acts.firstClick = false
        let foot = NSStackView(views: [NSView(), leaves, acts])
        foot.spacing = 4
        foot.widthAnchor.constraint(equalToConstant: within).isActive = true
        let said = words.lines.map { Look.paragraph($0, Look.small, Look.body, width: within) } + [more].compactMap { $0 }
        let all = Page.column([title] + said + [foot], spacing: 8)
        all.setCustomSpacing(12, after: title)
        said.last.map { all.setCustomSpacing(18, after: $0) }
        all.edgeInsets = NSEdgeInsets(top: Question.inset, left: Question.inset, bottom: Question.inset, right: Question.inset)
        contentView = all
        setContentSize(all.fittingSize)
        initialFirstResponder = leaves
        makeFirstResponder(leaves)
    }
}
