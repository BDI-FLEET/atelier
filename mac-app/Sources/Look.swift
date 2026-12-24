// How the app looks, in one place: its colours, letters, sizes and marks, and the pages of its window drawn with them. The
// colours are the product's own, each for a light and a dark Mac, and stronger where she asked macOS for more contrast.
import AppKit

enum Look {
    /// The width of a page, and of the checklist, at the usual text size.
    static let width: CGFloat = 520, setupWidth: CGFloat = 680
    static let inset = NSEdgeInsets(top: 52, left: 36, bottom: 28, right: 36)
    static let cardInset = NSSize(width: 18, height: 15), cardRound: CGFloat = 14
    static let markSize: CGFloat = 48, welcomeMark: CGFloat = 84
    /// A checklist row's mark, and what lies between it and the row's words.
    static let stepMark: CGFloat = 18, stepGap: CGFloat = 12

    /// The colours, as the product's pages have them.
    static var ground: NSColor { themed(0xF8F4EC, 0x0B0A0C) }
    static var glow: NSColor { themed(0xEFE0BF, 0x2B2114) }
    static var card: NSColor { themed(0xFFFDF8, 0x131114) }
    static var warm: NSColor { themed(0xF6EBD2, 0x241D12) }
    static var line: NSColor { themed(0xE4DAC8, 0x2B2727, strong: (0x6B6459, 0x968E82)) }
    static var text: NSColor { themed(0x211E1A, 0xF2ECE0, strong: (0x000000, 0xFFFFFF)) }
    static var body: NSColor { themed(0x57514A, 0xB5ADA0, strong: (0x211E1A, 0xF2ECE0)) }
    static var quiet: NSColor { themed(0x6B6459, 0x968E82, strong: (0x3A352E, 0xD8D0C2)) }
    static var gold: NSColor { themed(0x87601C, 0xE6C178, strong: (0x5E410D, 0xF5D796)) }
    static var press: NSColor { themed(0x211E1A, 0xF2ECE0, strong: (0x000000, 0xFFFFFF)) }
    static var onPress: NSColor { themed(0xF8F4EC, 0x16130F, strong: (0xFFFFFF, 0x000000)) }
    private static func themed(_ light: Int, _ dark: Int, strong: (light: Int, dark: Int)? = nil) -> NSColor {
        NSColor(name: nil) { look in
            let (l, d) = contrast ? strong ?? (light, dark) : (light, dark)
            return rgb(look.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? d : l)
        }
    }
    /// Whether she asked macOS for more contrast, and for less transparency; how much larger than usual she has her text.
    /// Each may be set for a picture.
    static var asked: (contrast: Bool?, scale: CGFloat?) = (nil, nil)
    static var contrast: Bool { asked.contrast ?? NSWorkspace.shared.accessibilityDisplayShouldIncreaseContrast }
    static var plain: Bool { contrast || NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency }
    static var scale: CGFloat { asked.scale ?? NSFont.preferredFont(forTextStyle: .body).pointSize / NSFont.systemFontSize }
    static func scaled(_ size: CGFloat) -> CGFloat { (size * scale).rounded() }

    /// A display letter: the serif of the product's pages, which macOS carries, else the system's own.
    static func serif(_ size: CGFloat, italic: Bool = false) -> NSFont {
        let size = scaled(size)
        if let own = NSFont(name: italic ? "IowanOldStyle-Italic" : "IowanOldStyle-Roman", size: size) { return own }
        var like = NSFont.systemFont(ofSize: size).fontDescriptor
        like = like.withDesign(.serif) ?? like
        return NSFont(descriptor: italic ? like.withSymbolicTraits(.italic) : like, size: size) ?? .systemFont(ofSize: size)
    }
    private static func sans(_ size: CGFloat, _ weight: NSFont.Weight = .regular) -> NSFont { .systemFont(ofSize: scaled(size), weight: weight) }
    static var lead: NSFont { sans(14) }
    static var small: NSFont { sans(13) }
    static var strong: NSFont { sans(14, .semibold) }
    static var spaced: NSFont { sans(10, .semibold) }
    static var mono: NSFont { .monospacedSystemFont(ofSize: scaled(12), weight: .regular) }

    /// One line of words.
    static func line(_ words: String, _ font: NSFont, _ colour: NSColor) -> NSTextField {
        let t = NSTextField(labelWithString: words)
        t.font = font
        t.textColor = colour
        t.setContentCompressionResistancePriority(.required, for: .horizontal)
        return t
    }
    /// A small label in spaced capitals, read aloud as it is written.
    static func label(_ words: String, _ colour: NSColor) -> NSTextField {
        let t = line("", spaced, colour)
        relabel(t, words, colour)
        return t
    }
    static func relabel(_ t: NSTextField, _ words: String, _ colour: NSColor) {
        t.attributedStringValue = NSAttributedString(string: words.uppercased(), attributes: [.font: spaced, .foregroundColor: colour, .kern: scaled(10) * 0.14])
        t.setAccessibilityLabel(words)
    }
    /// Words over as many lines as they take in `width`.
    static func paragraph(_ words: String, _ font: NSFont, _ colour: NSColor, width: CGFloat) -> NSTextField {
        let t = NSTextField(wrappingLabelWithString: words)
        t.attributedStringValue = spelled(words, font, colour)
        t.isSelectable = false
        t.preferredMaxLayoutWidth = width
        t.widthAnchor.constraint(equalToConstant: width).isActive = true
        return t
    }
    static func spelled(_ words: String, _ font: NSFont, _ colour: NSColor) -> NSAttributedString {
        let air = NSMutableParagraphStyle()
        air.lineSpacing = scaled(2.5)
        return NSAttributedString(string: words, attributes: [.font: font, .foregroundColor: colour, .paragraphStyle: air])
    }
    /// A page's heading, `accent` after it in the accent's colour, slanted.
    static func heading(_ words: String, accent: String?, size: CGFloat, width: CGFloat) -> NSTextField {
        let t = paragraph(words, serif(size), text, width: width)
        if let accent {
            let both = NSMutableAttributedString(string: "\(words) ", attributes: [.font: serif(size), .foregroundColor: text])
            both.append(NSAttributedString(string: accent.replacingOccurrences(of: " ", with: "\u{a0}"), attributes: [.font: serif(size, italic: true), .foregroundColor: gold]))
            t.attributedStringValue = both
        }
        return t
    }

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
    /// A menu item's title over a smaller grey line, where the system has no subtitle of its own.
    static func twoLines(_ head: String, _ under: String) -> NSAttributedString {
        let both = NSMutableAttributedString(string: head, attributes: [.font: NSFont.menuFont(ofSize: 0)])
        both.append(NSAttributedString(string: "\n" + under, attributes: [.font: NSFont.menuFont(ofSize: NSFont.smallSystemFontSize), .foregroundColor: NSColor.secondaryLabelColor]))
        return both
    }
}

/// A window of the app's pages. It comes forward by itself, over what she is doing, so Return presses the page's own button
/// only once she clicked in the window since the page came: a Return meant for another app decides nothing here.
class PageWindow: NSWindow {
    var takesReturn = false { didSet { ground?.own?.keyEquivalent = takesReturn ? "\r" : "" } }
    var ground: Ground? { contentView as? Ground }
    override func sendEvent(_ event: NSEvent) {
        if event.type == .leftMouseDown { takesReturn = true }
        super.sendEvent(event)
    }

    /// `page` in place of the one shown, the window fitted to it and its top left kept. The same page with other words
    /// keeps its views, and the keyboard stays on the button it was on, or the nearest one left.
    func show(_ page: Page, target: AnyObject) {
        let was = firstResponder as? Pill, same = ground?.page?.title == page.title, top = NSPoint(x: frame.minX, y: frame.maxY)
        if ground?.turn(to: page, target: target) != true { contentView = page.view(target: target) }
        contentView.map { setContentSize($0.fittingSize) }
        setFrameTopLeftPoint(top)
        takesReturn = takesReturn && same
        if same, let was, was.window !== self { makeFirstResponder(ground.flatMap { Ground.nearest(was, in: $0) }) }
        NSAccessibility.post(element: self, notification: .layoutChanged)
    }
}

/// The ground of a page: its colour, and a soft light from its upper right corner where she did not ask for a plainer Mac.
/// It knows the page drawn on it, and the views of a checklist that change while it is shown.
final class Ground: NSView {
    /// What of a checklist is drawn anew in place: its count, its line, its words, its cards, and what its buttons stand in.
    struct Parts { let count: NSTextField, line: Rule, said: NSTextField, cards: [Card], foot: NSStackView, inner: CGFloat, most: CGFloat }
    fileprivate(set) var page: Page?, parts: Parts?
    /// The page's own button, which Return may press.
    fileprivate(set) var own: Pill?

    /// The page's words, rows and buttons changed to those of `next` where it is the same checklist and still fits.
    func turn(to next: Page, target: AnyObject) -> Bool {
        guard let page, let parts, page.title == next.title, page.rows.count == next.rows.count else { return false }
        Look.relabel(parts.count, Says.setupDone(next.done, next.rows.count), Look.gold)
        parts.line.part = CGFloat(next.done) / CGFloat(next.rows.count)
        parts.said.attributedStringValue = Look.spelled(next.body, Look.lead, Look.body)
        for (i, card) in parts.cards.enumerated() where page.rows[i] != next.rows[i] { next.rows[i].fill(card, target: target, width: parts.inner) }
        if page.waits != next.waits || page.buttons.map(\.0) != next.buttons.map(\.0) || page.buttons.map(\.1) != next.buttons.map(\.1) {
            parts.foot.arrangedSubviews.forEach { $0.removeFromSuperview() }
            own = next.stand(in: parts.foot, target: target)
        }
        self.page = next
        layoutSubtreeIfNeeded()
        return fittingSize.height <= parts.most
    }

    static func pills(in view: NSView) -> [Pill] { view.subviews.flatMap { ($0 as? Pill).map { [$0] } ?? pills(in: $0) } }
    /// The button in `view` that is what `was` was, else another of its row, else one of the next row that has one, else the last.
    static func nearest(_ was: Pill, in view: NSView) -> Pill? {
        let all = pills(in: view), rows = all.filter(\.inRow)
        return all.first { $0.action == was.action && $0.tag == was.tag }
            ?? (was.inRow ? rows.last { $0.tag == was.tag } ?? rows.first { $0.tag > was.tag } : nil) ?? all.last
    }

    private var watch: NSObjectProtocol?
    init() {
        super.init(frame: .zero)
        watch = NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil, queue: .main) { [weak self] _ in self?.needsDisplay = true }
    }
    required init?(coder: NSCoder) { nil }
    deinit { watch.map { NSWorkspace.shared.notificationCenter.removeObserver($0) } }
    override func draw(_ dirty: NSRect) {
        Look.ground.setFill()
        bounds.fill()
        guard !Look.plain, let light = NSGradient(starting: Look.glow, ending: Look.glow.withAlphaComponent(0)) else { return }
        let at = NSPoint(x: bounds.maxX * 0.85, y: bounds.maxY + 60)
        light.draw(fromCenter: at, radius: 0, toCenter: at, radius: min(bounds.width, bounds.height) * 0.9, options: [])
    }
}

/// A card behind a few lines, with a thin edge.
final class Card: NSView {
    enum Edge { case line, gold }
    private var edge = Edge.line, warm = false
    convenience init(_ inner: NSView) {
        self.init(frame: .zero)
        show(inner)
    }
    /// `inner` in place of what it shows; `warm`: filled for a moment in a tint of the accent's colour.
    func show(_ inner: NSView, edge: Edge = .line, warm: Bool = false) {
        self.edge = edge
        self.warm = warm
        subviews.forEach { $0.removeFromSuperview() }
        needsDisplay = true
        inner.translatesAutoresizingMaskIntoConstraints = false
        addSubview(inner)
        NSLayoutConstraint.activate([
            inner.topAnchor.constraint(equalTo: topAnchor, constant: Look.cardInset.height), inner.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -Look.cardInset.height),
            inner.leadingAnchor.constraint(equalTo: leadingAnchor, constant: Look.cardInset.width), inner.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -Look.cardInset.width),
        ])
    }
    override func draw(_ dirty: NSRect) {
        let shape = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: Look.cardRound, yRadius: Look.cardRound)
        (warm ? Look.warm : Look.card).setFill()
        shape.fill()
        (edge == .gold ? Look.gold : Look.line).setStroke()
        shape.stroke()
    }
}

/// A thin line across `width`, the first `part` of it, from 0 to 1, in the accent's colour.
final class Rule: NSView {
    var part: CGFloat { didSet { needsDisplay = true } }
    private let thick: CGFloat
    init(_ width: CGFloat, thick: CGFloat = 1, part: CGFloat = 0) {
        self.part = part
        self.thick = thick
        super.init(frame: .zero)
        widthAnchor.constraint(equalToConstant: width).isActive = true
        heightAnchor.constraint(equalToConstant: thick).isActive = true
        setAccessibilityElement(false)
    }
    required init?(coder: NSCoder) { nil }
    override func draw(_ dirty: NSRect) {
        Look.line.setFill()
        NSBezierPath(roundedRect: bounds, xRadius: thick / 2, yRadius: thick / 2).fill()
        guard part > 0 else { return }
        Look.gold.setFill()
        NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: bounds.width * part, height: thick), xRadius: thick / 2, yRadius: thick / 2).fill()
    }
}

/// A button: the one a page or a row is for, filled; one she may still press, outlined; one she may leave, words alone; one
/// that opens a page to read, words in the accent's colour that stand where the text around them does.
final class Pill: NSButton {
    enum Kind { case primary, outlined, quiet, link }
    private let kind: Kind, room: NSSize
    private var size: CGFloat = 0
    /// Whether it is one of a checklist's row, its tag the row's step.
    var inRow = false
    /// Whether its words, not the room around them, end where its row ends: for one with no shape drawn, last in its row.
    var flush = false
    private var over: CGFloat { flush && !Look.contrast ? room.width : 0 }
    override var alignmentRectInsets: NSEdgeInsets { NSEdgeInsets(top: 0, left: 0, bottom: 0, right: over) }
    /// Whether a click presses it in a window that has not the keyboard yet, as one that came by itself has not.
    var firstClick = true
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { firstClick }
    init(_ title: String, _ kind: Kind, _ target: AnyObject, _ action: Selector, small: Bool = false) {
        self.kind = kind
        room = kind == .link ? NSSize(width: 0, height: 2) : small ? NSSize(width: kind == .quiet ? 10 : 15, height: 6) : NSSize(width: kind == .quiet ? 14 : 22, height: 10)
        super.init(frame: .zero)
        self.title = title
        self.target = target
        self.action = action
        isBordered = false
        setButtonType(.momentaryChange)
        size = Look.scaled(small ? 12 : 13)
        say(title)
        setContentCompressionResistancePriority(.required, for: .horizontal)
        setContentHuggingPriority(.required, for: .horizontal)
        if kind == .link { setAccessibilityRole(.link) }
    }
    required init?(coder: NSCoder) { nil }
    /// Its words, or others in their place.
    func say(_ words: String) {
        let colour = kind == .primary ? Look.onPress : kind == .outlined ? Look.text : kind == .link ? Look.gold : Look.body
        attributedTitle = NSAttributedString(string: words, attributes: [.font: NSFont.systemFont(ofSize: size, weight: [.quiet, .link].contains(kind) ? .medium : .semibold), .foregroundColor: colour])
        invalidateIntrinsicContentSize()
    }
    override var intrinsicContentSize: NSSize {
        let words = attributedTitle.size()
        return NSSize(width: ceil(words.width) + 2 * room.width - over, height: ceil(words.height) + 2 * room.height)
    }
    private var shape: NSBezierPath {
        let r = bounds.insetBy(dx: 0.5, dy: 0.5)
        return NSBezierPath(roundedRect: r, xRadius: r.height / 2, yRadius: r.height / 2)
    }
    override func draw(_ dirty: NSRect) {
        if kind == .primary { Look.press.withAlphaComponent(isHighlighted ? 0.75 : 1).setFill(); shape.fill() }
        else if isHighlighted { Look.line.setFill(); shape.fill() }
        if kind == .outlined || (kind == .quiet && Look.contrast) { Look.quiet.setStroke(); shape.stroke() }
        let words = attributedTitle.size()
        attributedTitle.draw(at: NSPoint(x: (bounds.width - words.width) / 2, y: (bounds.height - words.height) / 2))
    }
    override func becomeFirstResponder() -> Bool {
        guard super.becomeFirstResponder() else { return false }
        scrollToVisible(bounds.insetBy(dx: 0, dy: -Look.cardInset.height))
        return true
    }
    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { shape.fill() }
}

/// One page of the app's window: a mark, a heading, what it says, what comes next, its checklist or its facts and note
/// where it has them, and its buttons, the last one the page's own, but while it `waits` for a row.
struct Page {
    var mark: String, tint: NSColor = Look.gold
    /// Atelier's own mark in place of `mark`.
    var own = false
    var title: String, accent: String? = nil, titleSize: CGFloat? = nil, body: String
    /// Whether something is waited for, which a turning wheel beside `body` shows.
    var busy = false
    var note: String? = nil
    /// What happens after this page, numbered.
    var next: [String] = []
    var facts: [(String, String)] = []
    /// The checklist, and how many of its rows are done.
    var rows: [StepRow] = [], done = 0
    var markSize = Look.markSize, width = Look.width
    var waits = false
    /// Whether its press decides what this Mac gives: a click made as the page comes forward then only brings the window to her.
    var decides = false
    /// Cards of the page's own, made in the width they are given, and a quiet line under all of them.
    var more: ((AnyObject, CGFloat) -> [NSView])? = nil
    var aside: String? = nil
    var buttons: [(String, Selector)]

    static func column(_ views: [NSView], spacing: CGFloat) -> NSStackView {
        let s = NSStackView(views: views)
        s.orientation = .vertical
        s.alignment = .leading
        s.spacing = spacing
        return s
    }

    /// The page, no taller than `most`: a checklist that would make it so is scrolled.
    func view(target: AnyObject, most: CGFloat = NSScreen.main?.visibleFrame.height ?? .greatestFiniteMagnitude) -> NSView {
        let width = Look.scaled(width), inner = width - Look.inset.left - Look.inset.right, within = inner - 2 * Look.cardInset.width
        let icon = NSImageView()
        icon.image = own ? Look.ownMarkColoured(markSize) : Look.mark(mark, markSize - 8, .light)
        if !own { icon.contentTintColor = tint }
        icon.setAccessibilityElement(false)
        let count = Look.label(rows.isEmpty ? "" : Says.setupDone(done, rows.count), Look.gold), line = Rule(inner, thick: 3, part: CGFloat(done) / CGFloat(max(rows.count, 1)))
        let said = Look.paragraph(body, Look.lead, Look.body, width: inner - (busy ? 26 : 0))
        var views: [NSView]
        if rows.isEmpty {
            views = [icon, Look.heading(title, accent: accent, size: titleSize ?? (accent == nil ? 25 : 36), width: inner)]
        } else {
            let beside = inner - markSize - 16
            let head = NSStackView(views: [icon, Page.column([Look.heading(title, accent: accent, size: 30, width: beside), count], spacing: 2)])
            head.spacing = 16
            views = [head, line]
        }
        if busy {
            let wheel = NSProgressIndicator()
            wheel.style = .spinning
            wheel.controlSize = .small
            wheel.startAnimation(nil)
            let turning = NSStackView(views: [wheel, said])
            turning.spacing = 10
            views.append(turning)
        } else { views.append(said) }
        var list: NSStackView?, cards: [Card] = []
        if !rows.isEmpty {
            cards = rows.map { $0.view(target: target, width: inner) }
            let made = Page.column(cards, spacing: 8)
            list = made
            views.append(made)
        }
        if !next.isEmpty {
            let steps = next.enumerated().flatMap { i, words -> [NSView] in
                let number = Look.line("\(i + 1)", Look.serif(20, italic: true), Look.gold)
                number.widthAnchor.constraint(equalToConstant: Look.scaled(24)).isActive = true
                let step = NSStackView(views: [number, Look.paragraph(words, Look.lead, Look.text, width: within - Look.scaled(24) - 8)])
                step.alignment = .firstBaseline
                return i == 0 ? [step] : [Rule(within), step]
            }
            let label = Look.label(Says.welcomeNext, Look.gold)
            let all = Page.column([label] + steps, spacing: 9)
            all.setCustomSpacing(12, after: label)
            views.append(Card(all))
        }
        if !facts.isEmpty {
            let names = facts.map { Look.line($0.0, Look.small, Look.quiet) }, gap: CGFloat = 16
            // a value goes on to a next line where the card ends: a key is shown whole, never cut
            let across = within - (names.map(\.fittingSize.width).max() ?? 0) - gap
            let grid = NSGridView(views: zip(names, facts).map { name, fact in
                let value = NSTextField(wrappingLabelWithString: fact.1)
                value.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
                value.font = Look.mono; value.textColor = Look.text; value.isSelectable = true; value.preferredMaxLayoutWidth = across
                return [name, value]
            })
            grid.rowSpacing = 8; grid.columnSpacing = gap
            views.append(Card(grid))
        }
        if let note { views.append(Card(Look.paragraph(note, Look.small, Look.body, width: within))) }
        views += more?(target, inner) ?? []
        if let aside { views.append(Look.paragraph(aside, Look.small, Look.quiet, width: inner)) }
        let row = NSStackView(), own = stand(in: row, target: target)
        row.spacing = 8
        row.widthAnchor.constraint(equalToConstant: inner).isActive = true
        views.append(row)
        for card in views where card is Card { card.widthAnchor.constraint(equalToConstant: inner).isActive = true }
        let stack = Page.column(views, spacing: 16)
        if rows.isEmpty { stack.setCustomSpacing(20, after: icon); stack.setCustomSpacing(10, after: views[1]) }
        stack.setCustomSpacing(24, after: views[views.count - 2])
        stack.edgeInsets = Look.inset
        stack.translatesAutoresizingMaskIntoConstraints = false
        let content = Ground()
        content.page = self
        content.own = own
        content.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: content.topAnchor), stack.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor), stack.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            content.widthAnchor.constraint(equalToConstant: width),
        ])
        let over = content.fittingSize.height - most
        if let list, over > 0 { scroll(list, in: stack, height: max(list.fittingSize.height - over, Page.leastList), width: inner) }
        else if !cards.isEmpty { content.parts = Ground.Parts(count: count, line: line, said: said, cards: cards, foot: row, inner: inner, most: most) }
        return content
    }
    /// Its buttons in `row`, from the right: → the page's own.
    fileprivate func stand(in row: NSStackView, target: AnyObject) -> Pill? {
        row.addArrangedSubview(NSView())
        var own: Pill?
        for (i, b) in buttons.enumerated() {
            let last = i == buttons.count - 1 && !waits, button = Pill(b.0, last ? .primary : .quiet, target, b.1)
            button.firstClick = !decides
            if last { own = button }
            row.addArrangedSubview(button)
        }
        return own
    }

    /// The least height a scrolled checklist is left.
    private static let leastList: CGFloat = 160
    private func scroll(_ list: NSStackView, in stack: NSStackView, height: CGFloat, width: CGFloat) {
        guard let at = stack.arrangedSubviews.firstIndex(of: list) else { return }
        let after = stack.customSpacing(after: list)
        stack.removeArrangedSubview(list)
        list.removeFromSuperview()
        let clip = NSScrollView(), page = Down()
        clip.drawsBackground = false
        clip.hasVerticalScroller = true
        clip.documentView = page
        page.translatesAutoresizingMaskIntoConstraints = false
        list.translatesAutoresizingMaskIntoConstraints = false
        page.addSubview(list)
        NSLayoutConstraint.activate([
            list.topAnchor.constraint(equalTo: page.topAnchor), list.bottomAnchor.constraint(equalTo: page.bottomAnchor),
            list.leadingAnchor.constraint(equalTo: page.leadingAnchor), list.trailingAnchor.constraint(equalTo: page.trailingAnchor),
            clip.heightAnchor.constraint(equalToConstant: height), clip.widthAnchor.constraint(equalToConstant: width),
        ])
        stack.insertArrangedSubview(clip, at: at)
        stack.setCustomSpacing(after, after: clip)
        if let now = rows.firstIndex { $0.now != nil } {
            stack.superview?.layoutSubtreeIfNeeded()
            let card = list.arrangedSubviews[now]
            card.scrollToVisible(card.bounds)
        }
    }
}

/// What a scrolled page lies on, from its top down.
final class Down: NSView { override var isFlipped: Bool { true } }
