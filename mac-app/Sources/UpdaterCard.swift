// What she sees of updating: a card of Atelier's own window with the one switch, the words of it, and, while a newer app waits,
// the press that puts it in place now.
import AppKit

extension Says {
    static let updatesSwitch = "Update Atelier automatically"
    static func updateWaits(_ version: String) -> String { "Atelier \(version) will be installed when you quit" }
    static func updatedTo(_ version: String) -> String { "Atelier was updated to \(version)" }
    static func updatePutBack(_ version: String, _ before: String) -> String { "Atelier \(version) did not work here: \(before) is back" }
    static let updating = "Replacing Atelier…"
    static let restartToUpdate = "Restart Atelier to update"
    static func restartBusy(_ name: String) -> String { "Something runs on this Mac through Atelier now, like a command of \(agent(name)) or a copy. Restarting ends it. Press again to restart all the same." }
    static func restartUnsure(_ name: String) -> String { "Atelier could not tell whether \(agent(name)) is running something on this Mac now. Restarting would end it. Press again to restart all the same." }
    static func updatesHow(_ on: Bool, _ place: UpdaterPlace, installs: Bool) -> String {
        guard on else { return "Off. Atelier still tells you here when a newer one is ready." }
        switch place {
        case .good where installs: return "A newer Atelier is installed when you quit this one, or when you next open it. You are told here before and after."
        case .good: return "Atelier tells you here when a newer one is ready. This version does not put it in place by itself yet."
        case .elsewhere: return "Atelier updates itself only from your Applications folder: quit it, move it there and open it. Until then it tells you here when a newer one is ready."
        case .closed: return "Atelier may not be replaced from your account here, so it does not update itself. It tells you here when a newer one is ready."
        }
    }
}

struct UpdaterSays: Equatable {
    let on: Bool
    /// What is about to be, or was, done.
    var told: String?
    let how: String
    /// Whether her press may put the one that waits in place now, and what holds it back until she presses again.
    var restart = false, held = ""
}

/// The card: its views stay, so the keyboard and VoiceOver stay on the switch as its words change.
final class UpdaterCard: NSView {
    private let card = Card(), toggle = NSSwitch(), words = Page.column([], spacing: 6)
    private var within: CGFloat = 0, drawn: UpdaterSays?

    /// `says` shown on a card `width` wide, its switch answered by `updater` and its press by `target`; hidden where there is
    /// nothing to say.
    func show(_ says: UpdaterSays?, target: AnyObject, updater: Updater?, width: CGFloat) {
        isHidden = says == nil
        guard let says else { return }
        if card.superview == nil { lay(width) }
        toggle.target = updater
        toggle.action = #selector(Updater.switched(_:))
        toggle.state = says.on ? .on : .off
        if drawn != says {
            words.arrangedSubviews.forEach { $0.removeFromSuperview() }
            if let told = says.told { words.addArrangedSubview(Look.paragraph(told, Look.small, Look.text, width: within)) }
            words.addArrangedSubview(Look.paragraph(says.how, Look.small, Look.body, width: within))
            if !says.held.isEmpty { words.addArrangedSubview(Look.paragraph(says.held, Look.small, Look.text, width: within)) }
            if says.restart { words.addArrangedSubview(Pill(Says.restartToUpdate, .outlined, target, #selector(AppDelegate.restartToUpdate), small: true)) }
        }
        drawn = says
    }

    private func lay(_ width: CGFloat) {
        let inner = width - 2 * Look.cardInset.width
        toggle.controlSize = .small
        toggle.setAccessibilityLabel(Says.updatesSwitch)
        within = inner - toggle.fittingSize.width - 16
        let name = Look.line(Says.updatesSwitch, Look.strong, Look.text)
        name.setAccessibilityElement(false)
        let row = NSStackView(views: [Page.column([name, words], spacing: 6), NSView(), toggle])
        row.spacing = 0
        row.widthAnchor.constraint(equalToConstant: inner).isActive = true
        card.show(row)
        card.translatesAutoresizingMaskIntoConstraints = false
        addSubview(card)
        widthAnchor.constraint(equalToConstant: width).isActive = true
        NSLayoutConstraint.activate([card.topAnchor.constraint(equalTo: topAnchor), card.bottomAnchor.constraint(equalTo: bottomAnchor), card.leadingAnchor.constraint(equalTo: leadingAnchor), card.trailingAnchor.constraint(equalTo: trailingAnchor)])
    }
}

/// The card as it stands in Atelier's own window.
func updaterPictures(_ d: AppDelegate) -> [(String, NSWindow)] {
    var list = Setup()
    for step in list.steps { list.seen[step] = .given }
    func says(_ on: Bool = true, _ place: UpdaterPlace = .good, installs: Bool = true, told: String? = nil) -> UpdaterSays { UpdaterSays(on: on, told: told, how: Says.updatesHow(on, place, installs: installs)) }
    var waits = says(told: Says.updateWaits("0.34.0"))
    waits.restart = true
    var held = waits
    held.held = Says.restartBusy("Bayard")
    let shows = [("updates-on", says()), ("updates-off", says(false)), ("updates-told-only", says(installs: false)), ("updates-elsewhere", says(true, .elsewhere)), ("updates-closed", says(true, .closed)),
                 ("updates-waits", waits), ("updates-held", held), ("updates-updated", says(told: Says.updatedTo("0.34.0"))), ("updates-back", says(told: Says.updatePutBack("0.34.0", "0.33.0")))]
    return shows.map { name, says in
        let w = HomeWindow.make(most: NSSize(width: 1280, height: 860))
        w.view.show(Home(line: .connected, can: .pause, agent: "Bayard", person: "ana", mac: "Anas-MacBook", list: AppDelegate.Checklist(setup: list, agent: "Bayard"), terminal: .installed, updates: says, versions: Says.versions("0.33.0", "0.33.0")), target: d)
        w.setContentSize(NSSize(width: w.frame.width, height: w.view.height))
        return (name, w)
    }
}
