// The rules by which a newer Atelier is fetched, proved and put in place, checked in a folder of the system's temporary one:
// throwaway apps signed ad hoc by macOS's own codesign stand in for the ones Apple checks, held to the same rules but the
// developer's name and Apple's word, and a server of the check's own gives their files. The app that runs is never touched.
import AppKit
import CryptoKit

/// A folder of applications with an Atelier in it, newer ones to be fetched, and what the updater keeps.
final class UpdaterYard {
    let apps: String, app: String, server: UpdaterServer
    private let root: String, lock = NSLock(), secret = P256.Signing.PrivateKey(), key: UpdateKey, work = DispatchQueue(label: "atelier.updates.yard")
    private var item: Data?, list = Data(), said: [String] = []
    var installs = true, writes = true, assesses = true, reopened = 0, most = 0, ends: TimeInterval = 5, bound: TimeInterval = 20, answers = true
    /// What the app at a path says in place of its own proof, where a check wants it to.
    var says: ((String) throws -> AppProof?)?
    /// Where the app is said to lie, in place of where it does.
    var lies: UpdaterPlace?
    private static var made = 0

    init?(_ root: String) {
        UpdaterYard.made += 1
        let at = "\(root)/yard-\(UpdaterYard.made)"
        try? FileManager.default.createDirectory(atPath: "\(at)/Applications", withIntermediateDirectories: true)
        guard let real = realpath(at, nil), let server = UpdaterServer(), let key = UpdateKey(.spare, secret.publicKey.rawRepresentation) else { return nil }
        self.root = String(cString: real); free(real)
        self.server = server; self.key = key
        apps = "\(self.root)/Applications"; app = "\(apps)/Atelier.app"
        guard make("1.2.3", at: app) else { return nil }
    }
    deinit { server.close() }

    @discardableResult static func ran(_ exe: String, _ args: [String]) -> Bool { Command.ran(exe, args, env: ["PATH": "/usr/bin:/bin"], wait: 60)?.status == 0 }

    /// A throwaway app of `version` at `path`, its program one of the system's that says back what it is asked, its node one that does nothing, signed ad hoc once `change` did its part.
    @discardableResult func make(_ version: String, at path: String, host: String = "https://atelier.example.com", identifier: String = Signature.app, node: String = "\(Signature.app).node", program: String = "/bin/echo", change: (String) -> Void = { _ in }) -> Bool {
        let fm = FileManager.default, plist: [String: Any] = ["CFBundleIdentifier": identifier, "CFBundleExecutable": "Atelier", "CFBundlePackageType": "APPL", "CFBundleShortVersionString": version, "AtelierHost": host]
        for folder in ["MacOS", "Resources"] { try? fm.createDirectory(atPath: "\(path)/Contents/\(folder)", withIntermediateDirectories: true) }
        guard let info = try? PropertyListSerialization.data(fromPropertyList: plist, format: .xml, options: 0), fm.createFile(atPath: "\(path)/Contents/Info.plist", contents: info),
              (try? fm.copyItem(atPath: program, toPath: "\(path)/Contents/MacOS/Atelier")) != nil, (try? fm.copyItem(atPath: "/usr/bin/true", toPath: "\(path)/Contents/Resources/node")) != nil else { return false }
        change(path)
        return UpdaterYard.ran("/usr/bin/codesign", ["--force", "--sign", "-", "--identifier", node, "\(path)/Contents/Resources/node"]) && UpdaterYard.ran("/usr/bin/codesign", ["--force", "--sign", "-", "--identifier", identifier, path])
    }
    /// The file of an app of `version` as a release has it: the app zipped by its folder.
    func packed(_ version: String, host: String = "https://atelier.example.com", identifier: String = Signature.app, node: String = "\(Signature.app).node", program: String = "/bin/echo", change: (String) -> Void = { _ in }, after: (String) -> Void = { _ in }) -> Data {
        let at = "\(root)/pack-\(UUID().uuidString)", zip = "\(at).zip"
        defer { try? FileManager.default.removeItem(atPath: at); unlink(zip) }
        guard make(version, at: "\(at)/Atelier.app", host: host, identifier: identifier, node: node, program: program, change: change) else { return Data() }
        after(at)
        UpdaterYard.ran("/usr/bin/ditto", ["-c", "-k", at, zip])
        return FileManager.default.contents(atPath: zip) ?? Data()
    }
    /// A release of `version`, `file` its file, said by its list to be of `bytes` and `sha256`.
    func publishes(_ version: String, _ file: Data, bytes: Int? = nil, sha256: String? = nil) {
        server.says("/app-\(version)/Atelier-\(version)-apple.zip", .whole(200, [:], file))
        let made = updaterList(version, by: key, with: secret, bytes: bytes ?? file.count, sha256: sha256 ?? Programs.sha256(file))
        locked { list = made }
    }
    private func locked<T>(_ work: () throws -> T) rethrows -> T { lock.lock(); defer { lock.unlock() }; return try work() }

    func proof(_ path: String) throws -> AppProof {
        if let said = try says?(path) { return said }
        return try AppProof.of(path, requirement: "identifier \"\(Signature.app)\"", node: "identifier \"\(Signature.app).node\"") { _ in self.assesses }
    }
    /// The version of the app in place, by its own signature.
    var stands: String? { (try? AppProof.of(app, requirement: "identifier \"\(Signature.app)\"", node: "identifier \"\(Signature.app).node\"") { _ in true })?.version }
    /// The folders beside the app; nil where the one that holds them is not there.
    var beside: [String]? { try? FileManager.default.contentsOfDirectory(atPath: "\(apps)/\(Installer.folderName)") }

    /// What the app that lies in place now puts another there by.
    func installer() -> Installer {
        let own = try? proof(app)
        var i = Installer(app: app, version: own?.version ?? "", host: own?.host ?? "", mark: own?.mark ?? "", proves: { [unowned self] in try self.proof($0) })
        i.fetch = { [unowned self] url, most, take in
            self.most = most
            let at = self.server.url("/" + url.pathComponents.suffix(2).joined(separator: "/")), port = self.server.port
            try Fetch.run(at, most: most, idle: 5, within: 20, allows: { $0.port == port }, take: take)
        }
        return i
    }
    /// The list of `version` and its file as an updater takes them, for a stage of the check's own.
    func offered(_ version: String) -> (AppUpdate.List, AppUpdate.List.File, URL)? {
        guard let o = try? AppUpdate.offered(locked { list }, keys: [key], to: .init(identifier: Signature.app, host: "https://atelier.example.com", version: "0.0.1", kind: "apple", macOS: [14, 0, 0])), let url = UpdateFeed.file(o.file.file, of: version, in: "someone/atelier") else { return nil }
        return (o.list, o.file, url)
    }
    /// The updater of the app that lies in place now, as it starts.
    func starts() -> Updater {
        struct Shut: Error {}
        let i = installer()
        return Updater(Updater.World(keys: [key], repository: "someone/atelier", app: .init(identifier: Signature.app, host: "https://atelier.example.com", version: i.version, kind: "apple", macOS: [14, 0, 0]),
            vouched: { true }, place: { [unowned self] in self.lies ?? UpdaterPlace.of(self.app, folders: [self.apps]) },
            load: { [unowned self] in self.locked { self.item } }, save: { [unowned self] d in try self.locked { guard self.writes else { throw Shut() }; self.item = d } },
            list: { [unowned self] _ in self.locked { self.list } }, day: 3600, ends: ends, joins: bound, answers: { [unowned self] in self.answers }, work: work, installs: installs, installer: i,
            vouch: { true }, reopen: { [unowned self] in self.reopened += 1 }, note: { [unowned self] s in self.locked { self.said.append(s) } }))
    }
    var kept: UpdaterKept { UpdaterKept.read(locked { item }) }
    func keeps(_ change: (inout UpdaterKept) -> Void) { var k = kept; change(&k); let d = try? JSONEncoder().encode(k); locked { item = d } }
    var notes: [String] { locked { said } }
    /// What the updater was at is done, and what follows from it on the main thread.
    func quiet(_ until: () -> Bool = { true }) { updaterSettles(20) { self.work.sync {}; updaterSettles(0.01); return until() }; work.sync {}; updaterSettles(0.03) }
    /// The app has joined, and what the list names is fetched, `waits` or not.
    func joins(_ u: Updater, waits: String? = nil) { u.heard("joined", agent: "", by: "9.9.9"); quiet { waits == nil || u.kept?.held?.version == waits }; if waits == nil { updaterSettles(0.3); quiet() } }
}

func updaterInstallCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append(what) } }
    for part in [stageCheck(root: root), exchangeCheck(root: root), roadCheck(root: root)] { checks += part.0; failed += part.1 }

    // what a real one is held to
    let team = "ABCDE12345", real = Signature.notarized(team: team)
    var needed: SecRequirement?
    check(real.hasPrefix("identifier \"cloud.atelier.connect\" and ") && real.contains("leaf[subject.OU] = \"\(team)\"") && real.hasSuffix(" and notarized") && SecRequirementCreateWithString(real as CFString, [], &needed) == errSecSuccess, "an app of a release is the team's, by its Developer ID, and checked by Apple's notary, in words macOS knows")
    check(!Signature.holds("notarized", file: "/usr/bin/true"), "which an app no notary checked does not meet")
    return (checks, failed)
}

/// A newer one fetched and proved.
private func stageCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("fetched: \(what)") } }
    guard let y = UpdaterYard(root) else { check(false, "a throwaway app is made"); return (checks, failed) }
    let i = y.installer(), good = y.packed("1.3.0")
    check(!good.isEmpty && y.stands == "1.2.3", "throwaway apps are made and signed")
    /// What became of the version published last: its refusal, nil where it was taken.
    func staged(_ version: String = "1.3.0") -> AppProof.Refused? {
        guard let (list, file, url) = y.offered(version) else { return .unread }
        do { let new = try i.stage(list, file, from: url); i.drop(new.folder); return nil } catch { return error as? AppProof.Refused ?? .place }
    }
    func refused(_ file: Data, as version: String = "1.3.0") -> AppProof.Refused? { y.publishes(version, file); return staged(version) }

    y.publishes("1.3.0", good)
    if let (list, file, url) = y.offered("1.3.0"), let new = try? i.stage(list, file, from: url) {
        let at = "\(i.beside)/\(new.folder)", mode = { (p: String) in (try? FileManager.default.attributesOfItem(atPath: p))?[.posixPermissions] as? Int }
        check((try? y.proof(i.at(new.folder)))?.version == "1.3.0" && (try? y.proof(i.at(new.folder)))?.mark == new.mark, "one that holds lies beside the app, unpacked whole")
        check(mode(i.beside) == 0o700 && mode(at) == 0o700 && (try? FileManager.default.contentsOfDirectory(atPath: at)) == [Installer.inside], "in a new folder that is hers alone, its file gone")
        check(y.most == good.count, "fetched up to the size the list says and no further")
        check(y.stands == "1.2.3", "and nothing is put in place by that")
        i.drop(new.folder)
    } else { check(false, "one that holds is taken") }
    check(y.beside == nil, "let go, no folder is left beside the app")

    y.publishes("1.3.0", good + Data([0])); y.publishes("1.3.0", good + Data([0]), bytes: good.count, sha256: Programs.sha256(good))
    check(staged() == .size && y.beside == nil, "a file larger than the list says is not taken, and leaves nothing")
    y.publishes("1.3.0", good.dropLast(), bytes: good.count, sha256: Programs.sha256(good))
    check(staged() == .size, "nor one that is smaller")
    var other = good; other[other.count / 2] ^= 1
    y.publishes("1.3.0", other, sha256: Programs.sha256(good))
    check(staged() == .sha256 && y.beside == nil, "nor one of another digest")
    check(refused(Data("no archive".utf8)) == .packed, "nor one that is no archive")

    let fm = FileManager.default
    check(refused(y.packed("1.3.0", after: { fm.createFile(atPath: "\($0)/more", contents: Data()) })) == .packed, "nor an archive with anything beside the app")
    check(refused(y.packed("1.3.0", after: { try? fm.moveItem(atPath: "\($0)/Atelier.app", toPath: "\($0)/Another.app") })) == .packed, "or an app of another name")
    check(refused(y.packed("1.3.0", change: { try? fm.createSymbolicLink(atPath: "\($0)/Contents/Resources/link", withDestinationPath: "node") })) == .packed, "nor an app with a link in it, though its signature holds")
    check(refused(y.packed("1.3.0", after: { try? fm.moveItem(atPath: "\($0)/Atelier.app", toPath: "\(y.apps)/There.app"); try? fm.createSymbolicLink(atPath: "\($0)/Atelier.app", withDestinationPath: "\(y.apps)/There.app") })) == .packed, "or a link in its place")
    try? fm.removeItem(atPath: "\(y.apps)/There.app")
    for (what, spoil) in [("one with a file that would run as another", { (at: String) in _ = chmod("\(at)/one", 0o4755) }), ("a file with a second name", { _ = link("\($0)/one", "\($0)/two") }),
                          ("one that is a link", { _ = symlink("one", "\($0)/two") }), ("one that is no file", { _ = mkfifo("\($0)/two", 0o600) })] {
        let at = "\(y.apps)/Plain"
        try? fm.createDirectory(atPath: "\(at)/in", withIntermediateDirectories: true)
        fm.createFile(atPath: "\(at)/one", contents: Data())
        let was = Installer.plain(at)
        spoil(at)
        check(was && !Installer.plain(at), "nor \(what), whatever unpacks it")
        try? fm.removeItem(atPath: at)
    }

    check(refused(y.packed("1.3.0", after: { fm.createFile(atPath: "\($0)/Atelier.app/Contents/Resources/more", contents: Data()) })) == .signature, "nor an app changed since it was signed")
    check(refused(y.packed("1.3.0", identifier: "cloud.atelier.other")) == .signature, "nor one signed as another")
    check(refused(y.packed("1.3.0", node: "cloud.atelier.other")) == .node, "nor one that carries another node")
    check(refused(y.packed("1.3.1")) == .notNamed, "nor one of another version than the list names")
    check(refused(y.packed("1.2.2"), as: "1.2.2") == .notNewer && refused(y.packed("1.2.3"), as: "1.2.3") == .notNewer, "nor an older one, or this very version, however well it holds")
    check(refused(y.packed("1.3.0", host: "https://another.example.com")) == .host, "nor one built for another host")
    y.assesses = false
    check(refused(good) == .assessed, "nor one macOS would not open")
    y.assesses = true
    check(refused(good) == nil && y.beside == nil && y.stands == "1.2.3", "after all of these a good one is taken, the app in place as it was")

    // what a release asks of the file it is about to publish
    let host = AppUpdate.builtFor
    func held(_ zip: Data) -> Bool { y.publishes("1.3.0", zip); return y.offered("1.3.0").map { o in (try? AppUpdate.installs(o.0, o.1, zip, over: "1.2.3", y.proof)) != nil } == true }
    check(held(y.packed("1.3.0", host: host)) && !held(y.packed("1.3.0", host: "\(host).other")) && !held(y.packed("1.3.0", host: host, node: "cloud.atelier.other")), "a release holds the file it publishes to the same")

    // the folder beside the app
    let elsewhere = "\(y.apps)/Elsewhere"
    try? fm.createDirectory(atPath: "\(elsewhere)/kept", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    chmod(elsewhere, 0o700)
    try? fm.createSymbolicLink(atPath: i.beside, withDestinationPath: elsewhere)
    check(staged() != nil && (try? fm.contentsOfDirectory(atPath: elsewhere)) == ["kept"], "a link in the place of the folder beside the app is not gone through")
    i.sweep()
    check(fm.fileExists(atPath: "\(elsewhere)/kept"), "nor is anything taken away through it")
    unlink(i.beside)
    try? fm.createDirectory(atPath: "\(i.beside)/kept", withIntermediateDirectories: true)
    chmod(i.beside, 0o755)
    check(staged() != nil && y.beside == ["kept"], "nor is a folder others can look into used")
    return (checks, failed)
}

/// Two apps exchanged.
private func exchangeCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("put in place: \(what)") } }
    let fm = FileManager.default
    func node(_ path: String) -> UInt64 { var s = stat(); return lstat(path, &s) == 0 ? UInt64(s.st_ino) : 0 }
    guard let y = UpdaterYard(root) else { check(false, "a throwaway app is made"); return (checks, failed) }
    y.publishes("1.3.0", y.packed("1.3.0"))
    let i = y.installer()
    guard let (list, file, url) = y.offered("1.3.0") else { check(false, "a list is read"); return (checks, failed) }
    func stage() -> (folder: String, mark: String)? { try? i.stage(list, file, from: url) }
    func refused(_ new: (folder: String, mark: String)) -> Error? { do { try i.install(new.folder, version: "1.3.0", mark: new.mark); return nil } catch { return error } }

    guard let new = stage() else { check(false, "a newer one is fetched"); return (checks, failed) }
    let was = node(y.app), next = node(i.at(new.folder))
    check(refused(new) == nil && y.stands == "1.3.0" && node(y.app) == next && node(i.at(new.folder)) == was && was != next, "the two are exchanged, each the very folder it was, nothing copied")
    check((try? y.proof(i.at(new.folder)))?.version == "1.2.3", "and the one before lies whole beside it")
    check(refused(new) as? AppProof.Refused == .place, "an app that is not the one in place puts none there")
    try? i.exchange(new.folder)
    check(y.stands == "1.2.3" && node(y.app) == was, "exchanged back, it is the one before again")

    // changed between the two
    let stagedAt = i.at(new.folder)
    try? fm.removeItem(atPath: stagedAt); y.make("1.3.0", at: stagedAt, change: { fm.createFile(atPath: "\($0)/Contents/Resources/more", contents: Data()) })
    check(refused(new) as? AppProof.Refused == .changed && node(y.app) == was, "another app of the same version in the place of the one fetched is not put there")
    try? fm.removeItem(atPath: stagedAt); y.make("1.2.2", at: stagedAt)
    check(refused(new) as? AppProof.Refused == .notNamed && node(y.app) == was, "nor an older one")
    try? fm.removeItem(atPath: stagedAt)
    try? fm.createSymbolicLink(atPath: stagedAt, withDestinationPath: y.app)
    check(refused(new) != nil && node(y.app) == was, "nor a link")
    check((try? i.exchange(new.folder)) == nil && node(y.app) == was, "which is not exchanged either")
    i.drop(new.folder)

    // changed in the moment of the exchange
    guard let late = stage() else { check(false, "a newer one is fetched again"); return (checks, failed) }
    var fails = false
    y.says = { path in
        if path == y.app, node(y.app) != was { fails = true; throw AppProof.Refused.signature }
        return nil
    }
    check(refused(late) as? AppProof.Refused == .signature && fails && node(y.app) == was && y.stands == "1.2.3", "one that does not hold where it lies then is exchanged back at once")
    y.says = nil
    // reached through a link
    let real = "\(y.apps)/Real", inside = "\(i.beside)/\(late.folder)/\(Installer.inside)"
    try? fm.moveItem(atPath: inside, toPath: real); try? fm.createSymbolicLink(atPath: inside, withDestinationPath: real)
    check((try? i.exchange(late.folder)) == nil && node(y.app) == was, "nor is one reached through a link")
    return (checks, failed)
}

/// The road from a list to the newer app that has joined, by the updater and the app's own menu, window and Quit.
private func roadCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("the road: \(what)") } }
    var o = Outside(), quits = 0
    o.seen = { _ in .unknown }; o.kept = { $0 == Setup.endedKey ? true : nil }; o.keep = { _, _ in }; o.announce = { _ in }; o.front = { _, _ in }; o.needed = { [:] }; o.placed = { false }; o.login.stands = { .elsewhere }; o.open = { _ in }; o.version = "1.2.3"; o.official = true; o.host = { URL(string: "https://atelier.example.com") }
    o.quit = { quits += 1 }
    func tells(_ d: AppDelegate, _ line: String) -> Bool { d.items().items.contains { $0.title == line } }
    guard let y = UpdaterYard(root) else { check(false, "a throwaway app is made"); return (checks, failed) }
    let next = y.packed("1.3.0")
    y.publishes("1.3.0", next)

    // told, fetched, and put in place at her Quit
    var u = y.starts(), d = AppDelegate(o)
    check(!u.begins(then: {}), "a start with nothing beside the app goes on at once")
    d.updater = u
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); d.openHome()
    y.joins(u, waits: "1.3.0")
    check(u.kept?.held?.stands == .waits && y.stands == "1.2.3" && y.beside?.count == 1, "what the list names is fetched beside the app, and nothing replaced while it runs")
    check(tells(d, Says.updateWaits("1.3.0")) && d.homeDrawn?.updates?.told == Says.updateWaits("1.3.0") && !tells(d, Says.newer) && d.homeDrawn?.newer == nil, "she is told before, in the menu and the window, and offered nothing to do")
    let fetched = y.server.asks.count
    let again = y.starts(); y.joins(again)
    check(y.server.asks.count == fetched && y.beside?.count == 1, "nor fetched again while it waits")
    d.quit()
    check(quits == 0 && u.busy && tells(d, Says.updating) && !u.installsAtQuit, "her Quit waits for it, and says so")
    let head = d.head
    d.connect()
    check(d.head == head && d.homeDrawn?.why == "", "no run starts meanwhile")
    y.quiet { quits > 0 }
    check(quits == 1 && y.stands == "1.3.0" && y.beside?.count == 1 && y.reopened == 0, "then the newer one is in place, the one before beside it, and the app ends once and stays closed")
    d.homeWindow?.close()

    u = y.starts(); d = AppDelegate(o); d.updater = u
    u.heard("holds", agent: "", by: "9.9.9"); y.quiet()
    check(y.beside?.count == 1 && u.line == nil, "the one before stays until the newer one has joined")
    d.openHome(); y.joins(u)
    check(y.beside == nil && y.stands == "1.3.0" && u.kept == UpdaterKept() && y.kept == UpdaterKept(), "once it has, the one before goes, and nothing more is kept of it")
    check(tells(d, Says.updatedTo("1.3.0")) && d.homeDrawn?.updates?.told == Says.updatedTo("1.3.0") && y.notes == [Says.updatedTo("1.3.0")] && !tells(d, Says.newer), "and she is told after, in the menu, the window and what was done")
    d.homeWindow?.close()

    // at the next start
    y.publishes("1.4.0", y.packed("1.4.0"))
    u = y.starts(); y.joins(u, waits: "1.4.0")
    u = y.starts()
    var went = 0
    check(u.begins(then: { went += 1 }) && u.busy, "one that waits holds the next start's run back")
    y.quiet { y.reopened > 0 || went > 0 }
    check(y.stands == "1.4.0" && y.reopened == 1 && went == 0, "is put in place before it, and the app opened again")
    u = y.starts(); y.joins(u)
    check(y.beside == nil && u.line == Says.updatedTo("1.4.0"), "as the newer one, which joins and is told of")

    // at her press on Restart Atelier to update
    var looked = 0
    o.busy = { _ in looked += 1 }; o.busyWithin = 0.3
    y.publishes("1.4.1", y.packed("1.4.1"))
    u = y.starts(); d = AppDelegate(o); d.updater = u; d.run = Run()
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true])
    y.joins(u, waits: "1.4.1"); d.openHome()
    check(tells(d, Says.restartToUpdate) && d.homeDrawn?.updates?.restart == true, "while one waits the menu and the window offer the restart")
    let ends = quits, opens = y.reopened
    d.restartToUpdate(); d.heard(["state": "busy", "now": true]); y.quiet()
    check(looked == 1 && y.stands == "1.4.0" && !u.busy && d.homeDrawn?.updates?.held == Says.restartBusy("Bayard"), "where something runs here she is told, and nothing is ended")
    d.restartToUpdate(); y.quiet { y.reopened > opens }
    check(y.stands == "1.4.1" && y.reopened == opens + 1 && quits == ends, "her press again puts it in place, and the app is opened again")
    d.homeWindow?.close()
    y.publishes("1.4.2", y.packed("1.4.2"))
    u = y.starts(); y.joins(u, waits: "1.4.2"); d = AppDelegate(o); d.updater = u; d.run = Run()
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true])
    d.restartToUpdate(); updaterSettles(0.6); y.quiet()
    check(y.stands == "1.4.1" && d.homeDrawn?.updates?.held == Says.restartUnsure("Bayard"), "a run that says nothing of it is not taken for one at rest")
    d.homeWindow?.close()
    d = AppDelegate(o); d.updater = u; d.run = Run()
    d.heard(["state": "app", "version": "1.4.3"])
    check(!tells(d, Says.newer), "while one waits the one her atelier told of is no second notice")
    d.restartToUpdate(); d.heard(["state": "busy", "now": false]); y.quiet { y.reopened > opens + 1 }
    check(y.stands == "1.4.2" && y.reopened == opens + 2, "and one at rest is ended at her first press")
    u = y.starts(); d = AppDelegate(o); d.updater = u; y.joins(u)
    d.heard(["state": "app", "version": "1.4.3"])
    check(tells(d, Says.updatedTo("1.4.2")) && !tells(d, Says.newer), "nor right after it was put in place")
    let since = y.reopened

    // refused where it lies
    y.publishes("1.5.0", y.packed("1.5.0"))
    u = y.starts(); y.joins(u, waits: "1.5.0")
    if let held = u.kept?.held { FileManager.default.createFile(atPath: "\(y.installer().at(held.folder))/Contents/Resources/more", contents: Data()) }
    u = y.starts(); went = 0
    let begun = u.begins(then: { went += 1 })
    y.quiet { went > 0 }
    check(begun && went == 1 && y.reopened == since && y.stands == "1.4.2" && y.beside == nil && y.kept.held == nil && y.kept.tried("1.5.0") == 1 && !u.busy, "one changed since is not put in place: the start goes on, it is let go and counted")
    check(!u.begins(then: {}) && y.notes.last == Says.updateRefused(AppProof.Refused.signature.rawValue), "once a start, and why is among what was done")
    y.joins(u, waits: "1.5.0")
    check(u.kept?.held?.version == "1.5.0", "it is fetched again with the next list")
    // cut short between what is kept and the exchange
    y.keeps { $0.held?.stands = .tried; $0.held?.before = .init(version: "1.4.2", mark: y.installer().mark) }
    u = y.starts(); went = 0
    _ = u.begins(then: { went += 1 }); y.quiet { y.reopened > since || went > 0 }
    check(y.reopened == since + 1 && y.stands == "1.5.0", "a start cut short before the exchange does it at the next")
    u = y.starts(); y.joins(u)
    check(y.beside == nil && y.kept.tries == nil, "and once joined its tries are forgotten")

    try? FileManager.default.createDirectory(atPath: "\(y.apps)/\(Installer.folderName)/left/app", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    u = y.starts(); y.joins(u)
    check(y.beside == nil, "what a fetch cut short left goes at the next join")

    // the switch, and a release taken back
    let toggle = NSSwitch()
    y.publishes("1.6.0", y.packed("1.6.0"))
    u = y.starts(); y.joins(u, waits: "1.6.0")
    toggle.state = .off; u.switched(toggle); y.quiet()
    check(y.beside == nil && y.kept.held == nil && !u.installsAtQuit && u.newer?.version == "1.6.0" && u.line == nil, "switched off, what waited is let go, and she is told of it as one to get")
    let off = y.server.asks.count
    u = y.starts(); y.joins(u)
    check(y.server.asks.count == off && y.beside == nil && u.newer?.version == "1.6.0", "and nothing is fetched")
    toggle.state = .on; u.switched(toggle); y.quiet { u.kept?.held != nil }
    check(u.kept?.held?.version == "1.6.0", "switched on again it is")
    let folder = u.kept?.held?.folder
    y.publishes("1.7.0", y.packed("1.7.0"))
    u = y.starts(); y.joins(u, waits: "1.7.0")
    check(y.beside?.count == 1 && y.beside != folder.map { [$0] }, "a newer one yet takes the place of the one that waits")
    y.publishes("1.5.0", Data([0]))
    u = y.starts(); y.joins(u)
    check(y.kept.held == nil && y.beside == nil && u.newer == nil, "a release taken back before it was put in place is let go")

    // where nothing may be put in place
    y.publishes("1.8.0", y.packed("1.8.0"))
    y.installs = false
    u = y.starts(); y.joins(u)
    check(y.beside == nil && y.kept.held == nil && u.newer?.version == "1.8.0" && !u.installsAtQuit && u.says == nil, "an app that puts none in place fetches none, tells of it, and shows no switch")
    y.installs = true; y.lies = .elsewhere
    let there = y.server.asks.count
    u = y.starts(); y.joins(u)
    check(y.server.asks.count == there && y.beside == nil && u.newer?.version == "1.8.0", "nor does one that lies elsewhere")
    y.lies = nil
    chmod(y.apps, 0o500)
    u = y.starts(); y.joins(u)
    check(y.kept.held == nil && u.newer?.version == "1.8.0" && !u.installsAtQuit && u.says?.how == Says.updatesHow(true, .closed), "nor where she may not write, and she is asked for no password")
    chmod(y.apps, 0o700)
    u = y.starts(); y.joins(u, waits: "1.8.0")
    let kept = y.kept
    y.installs = false; u = y.starts(); went = 0
    _ = u.begins(then: { went += 1 }); y.quiet { went > 0 }
    check(went == 1 && y.stands == "1.5.0" && y.kept == kept, "nor is one put in place at a start of such an app")
    check(!u.begins(then: {}), "which looks at that once")
    y.lies = .closed; y.installs = true; u = y.starts(); went = 0
    _ = u.begins(then: { went += 1 }); y.quiet { went > 0 }
    check(went == 1 && y.stands == "1.5.0" && !u.installsAtQuit, "nor where it lies in no good place any more")
    y.lies = nil
    y.installs = true
    y.writes = false; u = y.starts(); went = 0
    _ = u.begins(then: { went += 1 }); y.quiet { went > 0 }
    check(went == 1 && y.stands == "1.5.0", "nor where what is about to be done cannot be kept")
    y.writes = true

    // a run that does not end
    y.ends = 0.3; u = y.starts(); u.heard("holds", agent: "", by: "9.9.9"); y.quiet { u.kept != nil }
    let running = Process()
    running.executableURL = URL(fileURLWithPath: "/bin/sleep"); running.arguments = ["30"]
    try? running.run()
    var ended = false
    u.quits(running.processIdentifier) { ended = true }
    y.quiet { ended }
    check(ended && y.stands == "1.5.0" && y.kept.held?.stands == .waits, "while the run has not ended nothing is put in place, and she is not kept waiting")
    running.terminate(); running.waitUntilExit()
    y.ends = 5; u = y.starts(); u.heard("holds", agent: "", by: "9.9.9"); y.quiet { u.kept != nil }
    ended = false
    u.quits(nil) { ended = true }; y.quiet { ended }
    check(y.stands == "1.8.0", "with none it is")
    u = y.starts(); y.joins(u)

    // one macOS comes to no word on, and one that is not the file named
    y.publishes("1.8.1", y.packed("1.8.1"))
    u = y.starts(); y.joins(u, waits: "1.8.1")
    y.says = { _ in throw AppProof.Unsure() }
    ended = false; u.quits(nil) { ended = true }; y.quiet { ended }
    check(y.stands == "1.8.0" && y.kept.held?.stands == .waits && y.kept.tried("1.8.1") == 0, "one macOS came to no word on waits on, and nothing is counted against it")
    y.says = nil; y.keeps { $0.held = nil }; y.installer().sweep()
    y.publishes("1.8.2", Data("another file".utf8), sha256: Programs.sha256(Data()))
    u = y.starts(); y.joins(u)
    check(y.kept.tried("1.8.2") == 0 && u.newer?.version == "1.8.2", "nor where the file is not the one the list names")

    // one that never holds
    y.publishes("1.9.0", y.packed("1.9.0", node: "cloud.atelier.other"))
    for n in 1...UpdaterKept.triesMost {
        u = y.starts(); y.joins(u)
        check(y.kept.tried("1.9.0") == n && y.beside == nil && u.newer?.version == "1.9.0", "one that does not hold is counted (\(n)) and told of as one to get")
    }
    let asked = y.server.asks.count
    u = y.starts(); y.joins(u)
    check(y.server.asks.count == asked && y.kept.tried("1.9.0") == UpdaterKept.triesMost && y.notes.last == Says.updateRefused(AppProof.Refused.node.rawValue), "that many times, and is then not fetched again")
    y.publishes("1.10.0", y.packed("1.10.0"))
    y.server.says("/app-1.10.0/Atelier-1.10.0-apple.zip", .whole(503, [:], Data()))
    u = y.starts(); y.joins(u)
    check(y.kept.tried("1.10.0") == 0 && y.kept.held == nil && y.beside == nil, "one that could not be fetched is not counted")
    return (checks, failed)
}
