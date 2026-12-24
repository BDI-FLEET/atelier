// The end of setting up: whom this Mac is connected to, what she can ask for now, and where Atelier is found from then on.
import AppKit

struct Finish: Equatable {
    /// How the connection stands: `connected` only once her computer joined in this run.
    enum Line { case connected, connecting, paused, away }

    var agent = "", line = Line.connecting
    /// How many steps of the checklist are not done, and whether one shows only once Atelier is opened again.
    var left = 0, reopens = false

    static func line(state: String, joined: Bool, paused: Bool) -> Line {
        switch state {
        case "holds": return paused ? .paused : joined ? .connected : .connecting
        case "none", "ended", "welcome", "leaving": return .away
        default: return .connecting
        }
    }

    var page: Page {
        let title: (String, String), body: String
        switch line {
        case .connected: title = (Says.finishConnected, Says.agent(agent)); body = Says.finishBody(agent)
        case .connecting: title = (Says.finishConnecting, Says.agent(agent)); body = Says.finishWaits
        case .paused: title = (Says.finishStands, Says.finishPaused); body = Says.finishPausedBody(agent)
        case .away: title = (Says.finishStands, Says.finishAway); body = Says.finishAwayBody
        }
        return Page(mark: "", own: true, title: title.0, accent: title.1, titleSize: 30, body: body, busy: line == .connecting,
                    more: { target, width in (line == .connected ? [tries(target, width)] : []) + [home(width)] },
                    aside: [line == .connected ? Says.finishApps(agent) : nil, reopens ? Says.finishReopen : nil, left > 0 ? Says.finishLeft(left) : nil].compactMap { $0 }.joined(separator: "\n").nonEmpty,
                    buttons: (reopens ? [(Says.setupReopen, #selector(AppDelegate.reopenNow))] : []) + [(Says.done, #selector(AppDelegate.endSetup))])
    }

    /// What she may send her agent now, each with a button that copies it.
    private func tries(_ target: AnyObject, _ width: CGFloat) -> NSView {
        let within = width - 2 * Look.cardInset.width, side = Look.scaled(64)
        let lines = Says.tries.enumerated().flatMap { i, words -> [NSView] in
            let copy = Pill(Says.copy, .quiet, target, #selector(AppDelegate.copyTry(_:)), small: true)
            copy.tag = i
            copy.setAccessibilityLabel(Says.stepIs(Says.copy, words))
            copy.widthAnchor.constraint(equalToConstant: side).isActive = true
            let line = NSStackView(views: [Look.paragraph("“\(words)”", Look.lead, Look.text, width: within - side - 12), copy])
            line.spacing = 12
            return [Rule(within), line]
        }
        let label = Look.label(Says.finishTry, Look.gold), how = Look.paragraph(Says.finishTryHow(agent), Look.small, Look.body, width: within)
        let all = Page.column([label, how] + lines, spacing: 8)
        all.setCustomSpacing(6, after: label)
        all.setCustomSpacing(12, after: how)
        return Card(all)
    }

    /// Where Atelier is from now on, beside the very mark she will find there.
    private func home(_ width: CGFloat) -> NSView {
        let mark = NSImageView()
        mark.image = line == .paused ? Look.mark(Look.paused, Look.scaled(20), .medium) : Look.ownMark(Look.scaled(22), filled: line == .connected)
        mark.image?.isTemplate = true
        mark.contentTintColor = Look.text
        mark.setAccessibilityElement(false)
        mark.widthAnchor.constraint(equalToConstant: Look.scaled(24)).isActive = true
        let row = NSStackView(views: [mark, Look.paragraph(line == .away ? Says.finishHome : "\(Says.finishHome) \(Says.finishMenu)", Look.small, Look.body, width: width - 2 * Look.cardInset.width - Look.scaled(24) - 14)])
        row.spacing = 14
        return Card(row)
    }
}

private extension String { var nonEmpty: String? { isEmpty ? nil : self } }
