// The way back from a newer Atelier that does not start or does not join, checked as UpdaterInstallCheck.swift checks the way to
// it: with throwaway apps in a folder of the system's temporary one.
import AppKit

func updaterBackCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("the way back: \(what)") } }
    let fm = FileManager.default
    func node(_ path: String) -> UInt64 { var s = stat(); return lstat(path, &s) == 0 ? UInt64(s.st_ino) : 0 }
    var o = Outside(), quits = 0
    o.seen = { _ in .unknown }; o.kept = { $0 == Setup.endedKey ? true : nil }; o.keep = { _, _ in }; o.announce = { _ in }; o.front = { _, _ in }; o.needed = { [:] }; o.placed = { false }; o.login.stands = { .elsewhere }; o.open = { _ in }; o.version = "1.2.3"; o.official = true
    o.quit = { quits += 1 }
    func tells(_ d: AppDelegate, _ line: String) -> Bool { d.items().items.contains { $0.title == line } }
    guard let y = UpdaterYard(root) else { check(false, "a throwaway app is made"); return (checks, failed) }

    // whether an app starts
    let one = "\(y.apps)/One.app"
    for (program, holds, what) in [("/bin/echo", true, "one that says its version starts"), ("/usr/bin/true", false, "one that says nothing does not"), ("/usr/bin/false", false, "nor one that fails"), ("/usr/bin/yes", false, "nor one that does not come to its word in time")] {
        y.make("1.3.0", at: one, program: program)
        check(Installer.starts(one, "1.3.0", wait: program == "/usr/bin/yes" ? 0.5 : 20) == holds, what)
        try? fm.removeItem(atPath: one)
    }

    y.make("1.3.0", at: one)
    let script = "\(one)/Contents/MacOS/Atelier"
    try? fm.removeItem(atPath: script); fm.createFile(atPath: script, contents: Data("#!/bin/sh\necho \"$@\"\nexit 3\n".utf8), attributes: [.posixPermissions: 0o755])
    check(!Installer.starts(one, "1.3.0", wait: 20), "nor one that says its version and then fails")
    try? fm.removeItem(atPath: one)

    /// The newer one of `version` fetched, put in place at a start, and opened: its updater, `then` of its start counted in `went`.
    var went = 0
    func placed(_ version: String, _ file: Data) -> Updater {
        y.publishes(version, file)
        var u = y.starts(); y.joins(u, waits: version)
        let before = y.reopened
        u = y.starts(); _ = u.begins(then: {}); y.quiet { y.reopened > before }
        return opened()
    }
    func opened() -> Updater {
        let u = y.starts(), before = went, reopened = y.reopened
        if !u.begins(then: { went += 1 }) { went += 1 }
        y.quiet { went > before || y.reopened > reopened }
        return u
    }
    /// Whether it is kept that `version` was put back for `before`.
    func wentBack(_ version: String, _ before: String) -> Bool { y.kept.back?.version == version && y.kept.back?.before == before }
    let was = node(y.app)

    // one that does not start
    y.publishes("1.3.0", y.packed("1.3.0", program: "/usr/bin/false"))
    var u = y.starts(); y.joins(u, waits: "1.3.0")
    u.quits(nil) { quits += 1 }; y.quiet { quits > 0 }
    check(quits == 1 && node(y.app) == was && y.stands == "1.2.3" && y.beside == nil && y.kept.held == nil && wentBack("1.3.0", "1.2.3"), "one that does not start is exchanged back at once and let go")
    check(y.notes.last == Says.updateRefused(AppProof.Refused.starts.rawValue), "and that is among what was done")
    let d = AppDelegate(o)
    u = opened(); d.updater = u
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); d.openHome()
    let asks = y.server.asks.count
    y.joins(u)
    check(tells(d, Says.updatePutBack("1.3.0", "1.2.3")) && d.homeDrawn?.updates?.told == Says.updatePutBack("1.3.0", "1.2.3"), "she is told in the menu and the window which one did not work, and which one is back")
    let toggle = NSSwitch()
    toggle.state = .off; u.switched(toggle); y.quiet(); toggle.state = .on; u.switched(toggle); updaterSettles(0.3); y.quiet()
    check(y.server.asks.count == asks && y.beside == nil && u.newer?.version == "1.3.0", "it is not fetched again, nor by switching off and on: it is hers to get")
    d.homeWindow?.close()

    // one that joins
    u = placed("1.4.0", y.packed("1.4.0"))
    check(y.stands == "1.4.0" && y.kept.held?.open == true && u.line != Says.updatedTo("1.4.0") && y.beside?.count == 1, "a later one is put in place as before, and kept as started")
    y.joins(u)
    check(y.kept == UpdaterKept() && y.beside == nil && u.line == Says.updatedTo("1.4.0"), "joined, nothing more is said of the one before it")
    let good = node(y.app)

    // one that does not join
    y.bound = 0.6
    var stopped = 0
    u = placed("1.5.0", y.packed("1.5.0"))
    var reopened = y.reopened
    u.stops = { stopped += 1; return (false, nil) }
    check(y.stands == "1.5.0", "one that starts is in place")
    y.quiet { y.reopened > reopened }
    check(stopped == 1 && y.reopened == reopened + 1 && node(y.app) == good && y.stands == "1.4.0" && u.busy, "one that does not join within its bound: its run is ended, the very app before it is back, and opened")
    check(y.beside?.count == 1 && wentBack("1.5.0", "1.4.0"), "which is kept before the app that did it ends")
    went = 0; u = opened()
    check(went == 1 && y.beside == nil && y.kept.held == nil && u.line == Says.updatePutBack("1.5.0", "1.4.0") && y.notes.last == Says.updatePutBack("1.5.0", "1.4.0"), "the one before starts its run, lets the other go, and tells her")
    let before = y.server.asks.count
    y.joins(u)
    check(y.server.asks.count == before && y.beside == nil && y.stands == "1.4.0" && y.reopened == reopened + 1 && y.kept.tried("1.5.0") == 1, "a miss is one try: it is not fetched again before a day has passed")
    for n in 2...UpdaterKept.triesMost {
        y.keeps { $0.back?.at = Date(timeIntervalSinceNow: -7200) }
        u = y.starts(); y.joins(u, waits: "1.5.0")
        check(u.kept?.held?.version == "1.5.0", "with the list of another day it is (\(n))")
        reopened = y.reopened
        u = y.starts(); _ = u.begins(then: {}); y.quiet { y.reopened > reopened }
        u = opened(); reopened = y.reopened
        y.quiet { y.reopened > reopened }
        check(y.kept.tried("1.5.0") == n && node(y.app) == good, "and put back again where it does not join")
        u = opened()
    }
    y.keeps { $0.back?.at = Date(timeIntervalSinceNow: -7200) }
    let spent = y.server.asks.count
    y.joins(u)
    check(y.server.asks.count == spent && u.newer?.version == "1.5.0", "its tries spent it is given up, and hers to get")

    // a host that does not answer
    y.answers = false
    u = placed("1.5.1", y.packed("1.5.1")); reopened = y.reopened
    check(y.kept.back == nil && y.kept.tried("1.5.1") == 1, "a newer one named has the tries of the one before it forgotten")
    updaterSettles(1.5); y.quiet()
    check(y.reopened == reopened && y.stands == "1.5.1" && !u.busy, "while her host does not answer, nothing is held against the newer one")
    y.answers = true; y.quiet { y.reopened > reopened }
    check(node(y.app) == good && wentBack("1.5.1", "1.4.0"), "once it answers the bound runs")
    u = opened()

    // what the bound waits for
    u = placed("1.6.0", y.packed("1.6.0")); reopened = y.reopened
    var byHer = 0
    u.stops = { byHer += 1; return (true, nil) }
    u.heard("asks", agent: nil, by: "9.9.9"); updaterSettles(1.2); y.quiet()
    check(byHer == 0, "while she is asked something the bound does not run")
    u.heard("holds", agent: "", by: "9.9.9"); updaterSettles(1.5); y.quiet()
    check(byHer == 1, "answered, it does")
    u.runs(programOnTrial: true); updaterSettles(1.2); y.quiet()
    check(byHer == 1, "not while a newer program is on its own trial")
    u.runs(programOnTrial: false); updaterSettles(1.5); y.quiet()
    check(byHer == 2 && y.stands == "1.6.0" && y.reopened == reopened && !u.busy, "one whose run she ended herself stays")
    u.ends()
    check(y.kept.held?.stands == .tried && y.kept.held?.open == nil, "ended in order it is no more kept as started")
    u = opened()
    check(y.stands == "1.6.0" && y.kept.held?.open == true, "and starts again as it is")

    // one that ends by itself
    y.bound = 20; y.writes = true
    went = 0; u = opened()
    check(went == 0 && y.reopened == reopened + 1 && y.stands == "1.4.0" && node(y.app) == good, "one that neither joined nor ended in order is put back at its next start, before any run")
    u = opened(); y.joins(u)
    check(y.kept.back?.version == "1.6.0" && y.beside == nil, "and not tried again that day")

    // the way back cut short, and one that cannot be kept
    u = placed("1.7.0", y.packed("1.7.0"))
    y.keeps { $0.held?.stands = .back; $0.held?.open = nil }
    reopened = y.reopened; u = opened()
    check(y.reopened == reopened + 1 && node(y.app) == good, "a way back cut short is gone at the next start")
    u = opened(); y.joins(u)
    u = placed("1.8.0", y.packed("1.8.0"))
    y.writes = false; reopened = y.reopened; u = opened()
    check(y.reopened == reopened + 1 && node(y.app) == good, "it goes back too where that cannot be kept")
    y.writes = true; y.keeps { $0.held?.stands = .back }
    u = opened(); y.joins(u)

    // the one before changed meanwhile
    for (what, spoil) in [("changed", { (at: String) in _ = fm.createFile(atPath: "\(at)/Contents/Resources/more", contents: Data()) }),
                          ("another of its version", { at in try? fm.removeItem(atPath: at); y.make("1.4.0", at: at, change: { fm.createFile(atPath: "\($0)/Contents/Resources/more", contents: Data()) }) }),
                          ("an older one", { at in try? fm.removeItem(atPath: at); y.make("1.2.3", at: at) })] {
        guard y.stands == "1.4.0" else { check(false, "the app is there to be tried"); break }
        y.bound = 0.6; stopped = 0
        u = placed("1.9.0", y.packed("1.9.0")); reopened = y.reopened
        let new = node(y.app), at = y.kept.held.map { y.installer().at($0.folder) } ?? "", aside = "\(y.apps)/aside"
        try? fm.copyItem(atPath: at, toPath: aside)
        spoil(at)
        u.stops = { stopped += 1; return (false, nil) }
        updaterSettles(1.5); y.quiet()
        check(stopped == 0 && node(y.app) == new && !u.busy, "where the one before is \(what), the newer one's run is left on")
        y.bound = 20; went = 0; u = opened()
        check(went == 1 && y.reopened == reopened && node(y.app) == new && y.beside == nil && y.kept.held == nil && y.kept.back == nil, "and it is not put back at a start either: the newer one stays")
        try? fm.removeItem(atPath: y.app); try? fm.moveItem(atPath: aside, toPath: y.app)
        y.keeps { $0 = UpdaterKept() }
    }

    // an exchange back that fails
    let whole = node(y.app)
    u = placed("1.9.1", y.packed("1.9.1"))
    let newer = node(y.app)
    chmod(y.apps, 0o500); reopened = y.reopened
    y.keeps { $0.held?.open = true }; u = opened()
    check(node(y.app) == newer && y.beside?.count == 1 && y.kept.held?.stands == .back && y.reopened == reopened && !u.busy, "where the two could not be exchanged back both are kept, and the newer one's run goes on")
    chmod(y.apps, 0o700); u = opened()
    check(node(y.app) == whole && y.reopened == reopened + 1, "and the one before is put back at the next start")
    u = opened(); y.joins(u)
    y.publishes("1.9.2", y.packed("1.9.2")); u = y.starts(); y.joins(u, waits: "1.9.2")
    let folder = u.kept?.held?.folder ?? "", held = "\(y.apps)/\(Installer.folderName)/\(folder)/\(Installer.inside)", moved = held + "-moved"
    y.says = { path in
        guard path == y.app, node(y.app) != whole else { return nil }
        rename(held, moved)
        throw AppProof.Refused.signature
    }
    quits = 0; u.quits(nil) { quits += 1 }; y.quiet { quits > 0 }
    check(y.kept.held?.stands == .back && y.kept.held?.folder == folder && node("\(moved)/\(Installer.named)") == whole, "one that does not hold and could not be taken out again leaves the working one whole beside it, as the way back")
    y.says = nil; rename(moved, held); reopened = y.reopened
    u = opened()
    check(node(y.app) == whole && y.reopened == reopened + 1, "which is taken at the next start")
    u = opened(); y.joins(u)

    // what the app does of it
    u = placed("2.0.0", y.packed("2.0.0"))
    let last = AppDelegate(o)
    last.updater = u
    check(u.stops() == (false, nil) && u.stops().byHer, "the app's run is told to end once, and then is ended by the app")
    last.applicationWillTerminate(Notification(name: NSApplication.willTerminateNotification))
    check(y.kept.held?.open == nil && y.stands == "2.0.0", "the app that ends in order says so")
    u = opened(); y.joins(u)
    check(y.stands == "2.0.0" && y.beside == nil && y.kept == UpdaterKept(), "and once it joined it stays")
    return (checks, failed)
}
