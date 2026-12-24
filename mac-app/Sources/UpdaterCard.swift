// What she sees of updating: a card of Atelier's own window with the one switch, and the words of it.
import AppKit

extension Says {
    static let updatesSwitch = "Update Atelier automatically"
    static func updatesHow(_ on: Bool, _ place: UpdaterPlace) -> String {
        guard on else { return "Off. Atelier still tells you here when a newer one is ready." }
        switch place {
        case .good: return "Atelier tells you here when a newer one is ready. This version does not put it in place by itself yet."
        case .elsewhere: return "Atelier updates itself only from your Applications folder: quit it, move it there and open it. Until then it tells you here when a newer one is ready."
        case .closed: return "Atelier may not be replaced from your account here, so it does not update itself. It tells you here when a newer one is ready."
        }
    }
}

struct UpdaterSays: Equatable { let on: Bool, how: String }

/// The card: its views stay, so the keyboard and VoiceOver stay on the switch as its words change.
final class UpdaterCard: NSView {
    private let card = Card(), toggle = NSSwitch(), how = NSStackView()
    private var within: CGFloat = 0, drawn: UpdaterSays?

    /// `says` shown on a card `width` wide, its switch answered by `target`; hidden where there is nothing to say.
    func show(_ says: UpdaterSays?, target: Updater?, width: CGFloat) {
        isHidden = says == nil
        guard let says else { return }
        if card.superview == nil { lay(width) }
        toggle.target = target
        toggle.action = #selector(Updater.switched(_:))
        toggle.state = says.on ? .on : .off
        if drawn?.how != says.how {
            how.arrangedSubviews.forEach { $0.removeFromSuperview() }
            how.addArrangedSubview(Look.paragraph(says.how, Look.small, Look.body, width: within))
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
        let row = NSStackView(views: [Page.column([name, how], spacing: 6), NSView(), toggle])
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
    let shows: [(String, UpdaterSays)] = [
        ("updates-on", UpdaterSays(on: true, how: Says.updatesHow(true, .good))), ("updates-off", UpdaterSays(on: false, how: Says.updatesHow(false, .good))),
        ("updates-elsewhere", UpdaterSays(on: true, how: Says.updatesHow(true, .elsewhere))), ("updates-closed", UpdaterSays(on: true, how: Says.updatesHow(true, .closed))),
    ]
    return shows.map { name, says in
        let w = HomeWindow.make(most: NSSize(width: 1280, height: 860))
        w.view.show(Home(line: .connected, can: .pause, agent: "Bayard", person: "ana", mac: "Anas-MacBook", list: AppDelegate.Checklist(setup: list, agent: "Bayard"), terminal: .installed, updates: says, versions: Says.versions("0.33.0", "0.33.0")), target: d)
        w.setContentSize(NSSize(width: w.frame.width, height: w.view.height))
        return (name, w)
    }
}
