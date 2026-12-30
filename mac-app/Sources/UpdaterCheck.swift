// The updater's rules checked with stand-ins: a server of its own on this Mac's own address alone, throwaway folders in the
// system's temporary one, and keys made for the check. Nothing is asked of the network, of macOS or of her Keychain.
import AppKit
import CryptoKit

/// Answers GET on 127.0.0.1 by path, as each is told, and counts what it was asked.
final class UpdaterServer {
    enum Answer { case whole(Int, [String: String], Data), endless, silent, drips }
    private let lock = NSLock(), socketAt: Int32
    private var answers: [String: Answer] = [:], asked: [String] = [], sent: [String] = [], open = true
    let port: Int

    init?() {
        let made = socket(AF_INET, SOCK_STREAM, 0)
        var at = sockaddr_in(), size = socklen_t(MemoryLayout<sockaddr_in>.size)
        at.sin_family = sa_family_t(AF_INET); at.sin_addr.s_addr = inet_addr("127.0.0.1")
        let listening = withUnsafeMutablePointer(to: &at) { p in p.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(made, $0, size) == 0 && listen(made, 16) == 0 && getsockname(made, $0, &size) == 0 } }
        guard listening else { return nil }
        socketAt = made
        port = Int(UInt16(bigEndian: at.sin_port))
        DispatchQueue.global().async { [self] in while true { let one = accept(socketAt, nil, nil); if one < 0 { return }; DispatchQueue.global().async { self.serve(one) } } }
    }
    func close() { lock.lock(); open = false; lock.unlock(); shutdown(socketAt, SHUT_RDWR); Darwin.close(socketAt) }
    func url(_ path: String) -> URL { URL(string: "http://127.0.0.1:\(port)\(path)")! }
    func says(_ path: String, _ answer: Answer) { lock.lock(); answers[path] = answer; lock.unlock() }
    var asks: [String] { lock.lock(); defer { lock.unlock() }; return asked }
    var heads: [String] { lock.lock(); defer { lock.unlock() }; return sent }

    private func serve(_ one: Int32) {
        defer { Darwin.close(one) }
        _ = { var on: Int32 = 1; return setsockopt(one, SOL_SOCKET, SO_NOSIGPIPE, &on, socklen_t(MemoryLayout<Int32>.size)) }()
        var head = Data(), room = [UInt8](repeating: 0, count: 4096)
        while head.range(of: Data("\r\n\r\n".utf8)) == nil { let n = recv(one, &room, room.count, 0); guard n > 0 else { return }; head.append(contentsOf: room[0..<n]) }
        let text = String(decoding: head, as: UTF8.self), path = text.components(separatedBy: " ").dropFirst().first ?? ""
        lock.lock(); asked.append(path); sent.append(text); let answer = answers[path]; lock.unlock()
        func say(_ data: Data) -> Bool { data.withUnsafeBytes { p in var at = 0; while at < data.count { let n = send(one, p.baseAddress! + at, data.count - at, 0); guard n > 0 else { return false }; at += n }; return true } }
        func stands() -> Bool { lock.lock(); defer { lock.unlock() }; return open }
        switch answer {
        case .whole(let status, let more, let body)?:
            let lines = ["HTTP/1.1 \(status) x", "Content-Length: \(body.count)", "Connection: close"] + more.map { "\($0.key): \($0.value)" }
            _ = say(Data((lines.joined(separator: "\r\n") + "\r\n\r\n").utf8) + body)
        case .endless?:
            guard say(Data("HTTP/1.1 200 x\r\nConnection: close\r\n\r\n".utf8)) else { return }
            while stands(), say(Data(count: 65536)) {}
        case .drips?:
            guard say(Data("HTTP/1.1 200 x\r\nConnection: close\r\n\r\n".utf8)) else { return }
            while stands(), say(Data([0x61])) { usleep(50_000) }
        case .silent?: while stands() { usleep(50_000) }
        case nil: _ = say(Data("HTTP/1.1 404 x\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".utf8))
        }
    }
}

/// The main thread left to its work for `seconds`, or until `done`.
func updaterSettles(_ seconds: TimeInterval = 0.1, until done: () -> Bool = { false }) {
    let end = Date().addingTimeInterval(seconds)
    while Date() < end, !done() { RunLoop.main.run(until: Date().addingTimeInterval(0.005)) }
}

/// A list of `version` signed by `secret`, both its files said to be of `bytes` and `sha256`.
func updaterList(_ version: String, by key: UpdateKey, with secret: P256.Signing.PrivateKey, bytes: Int = 7, sha256: String = String(repeating: "a", count: 64)) -> Data {
    func file(_ kind: String) -> [String: Any] { ["file": "Atelier-\(version)-\(kind).zip", "bytes": bytes, "sha256": sha256] }
    let o: [String: Any] = ["what": AppUpdate.name, "identifier": Signature.app, "host": "https://atelier.example.com", "version": version, "leastMacOS": "13.0", "updatesFrom": "0.0.0", "apple": file("apple"), "intel": file("intel")]
    guard let list = try? JSONSerialization.data(withJSONObject: o), let s = try? secret.signature(for: SignedList.words(list)) else { return Data() }
    return SignedList.write(list, by: key, s.rawRepresentation)
}

/// What the updater finds around it in a check.
private final class Bench {
    private let lock = NSLock()
    private var item: Data?, given: Result<Data, Error> = .failure(Fetch.Failed.status(404)), from: [URL] = []
    var vouched = true, place = UpdaterPlace.good, writes = true
    let secret = P256.Signing.PrivateKey(), key: UpdateKey, work = DispatchQueue(label: "atelier.updates.check")
    private(set) var updater: Updater!

    init(version: String = "1.2.3", kept: Data? = nil, day: TimeInterval = 3600, late: TimeInterval = 300) {
        key = UpdateKey(.spare, secret.publicKey.rawRepresentation)!
        item = kept
        struct Shut: Error {}
        updater = Updater(Updater.World(keys: [key], repository: "someone/atelier", app: .init(identifier: Signature.app, host: "https://atelier.example.com", version: version, kind: "apple", macOS: [14, 0, 0]),
            vouched: { [unowned self] in self.vouched }, place: { [unowned self] in self.place },
            load: { [unowned self] in self.locked { self.item } }, save: { [unowned self] d in try self.locked { guard self.writes else { throw Shut() }; self.item = d } },
            list: { [unowned self] url in try self.locked { self.from.append(url); return self.given }.get() }, day: day, late: late, work: work, installs: true))
    }
    func locked<T>(_ work: () throws -> T) rethrows -> T { lock.lock(); defer { lock.unlock() }; return try work() }
    var kept: UpdaterKept { UpdaterKept.read(locked { item }) }
    var asks: [URL] { locked { from } }
    func publishes(_ version: String) { let list = updaterList(version, by: key, with: secret); locked { given = .success(list) } }
    func publishes(_ bytes: Data?) { locked { given = bytes.map { .success($0) } ?? .failure(Fetch.Failed.status(404)) } }
    func hears(_ state: String) { updater.heard(state, agent: "", by: "9.9.9"); quiet() }
    /// What the updater was at is done, and what follows from it on the main thread.
    func quiet() { for _ in 0..<2 { work.sync {}; updaterSettles(0.02) } }
}

/// → the number of checks and those that failed. `root`: a folder of the system's temporary one.
func updaterSelfCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("updater: \(what)") } }
    for part in [fetchCheck(), placeCheck(root: root), noticeCheck(), updaterInstallCheck(root: root), updaterBackCheck(root: root)] { checks += part.0; failed += part.1.map { "updater: \($0)" } }

    // an app built with none of what an updater goes by
    let key = UpdateKey(.enclave, P256.Signing.PrivateKey().publicKey.rawRepresentation)!.line, app = AppUpdate.App(identifier: Signature.app, host: "https://atelier.example.com", version: "1.2.3", kind: "apple", macOS: [14, 0, 0])
    var none = app; none.kind = ""
    check(Updater.of(keys: key, repository: "someone/atelier", team: "ABCDE12345", app: app) != nil, "an app built with a key, a repository, a team and a kind of Mac updates itself")
    check(["", "# only a comment\n", "enclave AAAA"].allSatisfy { Updater.of(keys: $0, repository: "someone/atelier", team: "ABCDE12345", app: app) == nil }, "one with no key has no updater")
    check(Updater.of(keys: key, repository: "", team: "ABCDE12345", app: app) == nil && Updater.of(keys: key, repository: "someone/atelier", team: "", app: app) == nil && Updater.of(keys: key, repository: "someone/atelier", team: "ABCDE12345", app: none) == nil, "nor has one with no repository, no team, or no one kind of Mac")
    check((Updater.own() == nil) == (UpdateKey.read(updateKeysBuiltIn)?.isEmpty != false || updateRepository.isEmpty || teamBuiltFor.isEmpty || updateKindBuiltFor.isEmpty), "and so with this very app")
    return (checks, failed)
}

/// The fetch, against servers of the check's own.
private func fetchCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append(what) } }
    let at = { URL(string: $0)! }
    check(UpdateFeed.list(in: "someone/atelier")?.absoluteString == "https://github.com/someone/atelier/releases/latest/download/atelier-app-update", "the list is looked for on the release marked latest of the repository built in")
    check(UpdateFeed.file("Atelier-1.3.0-apple.zip", of: "1.3.0", in: "someone/atelier")?.absoluteString == "https://github.com/someone/atelier/releases/download/app-1.3.0/Atelier-1.3.0-apple.zip", "a file, on the release of its version")
    check(["", "atelier", "a/b/c", "a/../b", "../x", "a/..", "a b/c", "a/b?c", "a/b#c"].allSatisfy { UpdateFeed.list(in: $0) == nil }, "a word that is no repository is no address")
    check(["https://github.com/a", "https://GitHub.com:443/a", "https://release-assets.githubusercontent.com/a?b=c", "https://objects.githubusercontent.com/a"].allSatisfy { UpdateFeed.allows(at($0)) }, "https at the release host, and at the hosts its files are on, is asked")
    check(["http://github.com/a", "ftp://github.com/a", "file:///etc/hosts", "https://github.com:8443/a", "https://a@github.com/a", "https://a:b@github.com/a", "https://github.com.example.com/a", "https://api.example.com/a", "https://githubusercontent.com.example.com/a", "https://agithubusercontent.com/a", "https://gist.github.com/a"].allSatisfy { !UpdateFeed.allows(at($0)) }, "nothing else is")

    guard let server = UpdaterServer(), let other = UpdaterServer() else { check(false, "a server of the check's own is made"); return (checks, failed) }
    defer { server.close(); other.close() }
    let mine = { (u: URL) in u.scheme == "http" && u.host == "127.0.0.1" && u.port == server.port }
    func fetch(_ path: String, most: Int = 1000, idle: TimeInterval = 5, within: TimeInterval = 10, _ allows: ((URL) -> Bool)? = nil) -> (Data, Fetch.Failed?) {
        var got = Data()
        do { try Fetch.run(server.url(path), most: most, idle: idle, within: within, allows: allows ?? mine) { got.append($0) }; return (got, nil) } catch { return (got, error as? Fetch.Failed ?? .network("another fault")) }
    }
    let body = Data((0..<1000).map { UInt8($0 % 251) })
    server.says("/whole", .whole(200, ["Set-Cookie": "a=b", "Cache-Control": "max-age=9999"], body))
    check(fetch("/whole") == (body, nil), "a file is read byte for byte: \(fetch("/whole").1.map { "\($0)" } ?? "")")
    let before = server.asks.count
    check(fetch("/whole").0 == body && server.asks.count == before + 1, "and asked for anew each time, never from a cache")
    check(server.heads.allSatisfy { h in !h.lowercased().contains("\r\ncookie:") && !h.contains("Darwin") && !h.contains("CFNetwork") && !h.lowercased().contains("authorization") }, "no cookie is sent back, and nothing of this Mac said")
    check(fetch("/whole", UpdateFeed.allows).1 == .address && server.asks.count == before + 1, "an address the updater does not allow is not asked at all")
    check(fetch("/none").1 == .status(404), "an answer that is not the file is none")
    server.says("/fault", .whole(500, [:], body)); server.says("/part", .whole(206, [:], body))
    check(fetch("/fault") == (Data(), .status(500)) && fetch("/part") == (Data(), .status(206)), "nor is a fault or a part taken for it, and nothing of it is handed on")

    server.says("/large", .whole(200, [:], Data(count: 3_000_000)))
    check(fetch("/large", most: 2_999_999) == (Data(), .tooLarge), "one said to be larger than it may is not begun")
    server.says("/endless", .endless)
    let (some, large) = fetch("/endless", most: 200_000)
    check(large == .tooLarge && some.count <= 200_000, "one that does not say how large it is, is stopped at the most: \(some.count)")
    server.says("/silent", .silent); server.says("/drips", .drips)
    for (path, idle, within, what) in [("/silent", 0.5, 30.0, "one that says nothing"), ("/drips", 30.0, 1.0, "one that never ends")] {
        let began = Date(), out = fetch(path, idle: idle, within: within).1
        check(Date().timeIntervalSince(began) < 10 && { if case .network? = out { return true } else { return false } }(), "\(what) is waited for no longer than its bound")
    }

    server.says("/sent", .whole(302, ["Location": "/whole"], Data())); other.says("/whole", .whole(200, [:], body))
    server.says("/away", .whole(302, ["Location": other.url("/whole").absoluteString], Data()))
    check(fetch("/sent") == (body, nil), "sent on within the hosts allowed it goes there")
    check(fetch("/away") == (Data(), .address) && other.asks.isEmpty, "sent anywhere else it stops, and nothing is asked there")
    server.says("/round", .whole(302, ["Location": "/round"], Data()))
    let was = server.asks.count
    check(fetch("/round").1 == .address && server.asks.count - was == UpdateFeed.hops + 1, "sent on without end it stops")
    return (checks, failed)
}

/// Where the app may be replaced.
private func placeCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append(what) } }
    let fm = FileManager.default
    try? fm.createDirectory(atPath: "\(root)/updater", withIntermediateDirectories: true)
    guard let real = realpath("\(root)/updater", nil).map({ p in defer { free(p) }; return String(cString: p) }) else { check(false, "the check's folder is found"); return (checks, failed) }
    let apps = "\(real)/Applications", app = "\(apps)/Atelier.app"
    try? fm.createDirectory(atPath: app, withIntermediateDirectories: true)
    let of = { (at: String, folders: [String]) in UpdaterPlace.of(at, folders: folders) }
    check(UpdaterPlace.folders(home: "/Users/ana") == ["/Applications", "/Users/ana/Applications"] && UpdaterPlace.folders(home: nil) == ["/Applications"], "the app is replaced in /Applications and in her own Applications folder alone")
    check(of(app, [apps]) == .good, "an app of hers in such a folder may be replaced")
    check(of(app, ["\(real)/Elsewhere"]) == .elsewhere, "one anywhere else may not")
    try? fm.createDirectory(atPath: "\(apps)/Atelier 2.app", withIntermediateDirectories: true)
    check(of("\(apps)/Atelier 2.app", [apps]) == .elsewhere, "nor one of another name")
    let moved = "\(real)/AppTranslocation/x/d"
    try? fm.createDirectory(atPath: "\(moved)/Atelier.app", withIntermediateDirectories: true)
    check(of("\(moved)/Atelier.app", [moved]) == .elsewhere, "nor one macOS runs from its temporary place")
    let logs = { (at: String, identifier: String) in LoginItem.installed(at, identifier: identifier, folders: [apps]) }
    check(logs(app, Signature.app) && !logs(app, "\(Signature.app).trial") && !logs("\(moved)/Atelier.app", Signature.app) && !logs("\(apps)/Atelier 2.app", Signature.app), "only Atelier itself, by its identifier and in an Applications folder, is opened at login")
    let linked = "\(real)/Linked"
    try? fm.createSymbolicLink(atPath: linked, withDestinationPath: apps)
    check(of("\(linked)/Atelier.app", [linked]) == .elsewhere, "nor one reached through a link")
    let inner = "\(real)/Links"
    try? fm.createDirectory(atPath: inner, withIntermediateDirectories: true)
    try? fm.createSymbolicLink(atPath: "\(inner)/Atelier.app", withDestinationPath: app)
    check(of("\(inner)/Atelier.app", [inner]) == .elsewhere, "nor one that is a link itself")
    chmod(apps, 0o500)
    check(of(app, [apps]) == .closed, "in a folder she may not write it is left alone")
    chmod(apps, 0o700)
    check(of("/bin", ["/"]) == .elsewhere && of("\(apps)/none/Atelier.app", ["\(apps)/none"]) == .elsewhere, "and one that is not there")
    fm.createFile(atPath: "\(inner)/file", contents: nil)
    let files = "\(real)/Files"
    try? fm.createDirectory(atPath: files, withIntermediateDirectories: true)
    fm.createFile(atPath: "\(files)/Atelier.app", contents: nil)
    check(of("\(files)/Atelier.app", [files]) == .closed, "nor is a file of its name an app")
    return (checks, failed)
}

/// What she is told, and when the list is asked for.
private func noticeCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append(what) } }

    var b = Bench()
    b.publishes("1.3.0")
    ["welcome", "holds", "line"].forEach(b.hears)
    check(b.asks.isEmpty && b.updater.newer == nil, "nothing is asked before the app has joined")
    b.hears("joined")
    check(b.asks.map(\.absoluteString) == ["https://github.com/someone/atelier/releases/latest/download/atelier-app-update"], "once it has, the list is asked for, at the address built in")
    check(b.updater.newer == Newer(version: "1.3.0"), "a newer version is told of, by its version")
    ["joined", "holds", "joined"].forEach(b.hears)
    check(b.asks.count == 1, "joined again it is not asked for again")

    b = Bench(day: 1)
    b.publishes("1.3.0"); b.hears("joined")
    let first = b.asks.count
    updaterSettles(0.1)
    let early = b.asks.count
    updaterSettles(5) { b.asks.count > 1 }
    check(first == 1 && early == 1 && b.asks.count == 2, "it is asked for again only once a day has passed")
    b.publishes("1.2.3"); updaterSettles(2) { b.updater.newer == nil }
    check(b.updater.newer == nil, "a release taken back is told of no more")
    b = Bench(day: 0.3)
    b.publishes("1.3.0"); b.hears("joined")
    b.publishes(nil as Data?); updaterSettles(2) { b.asks.count > 1 }; b.quiet()
    check(b.updater.newer?.version == "1.3.0", "a list that could not be read takes nothing back")

    b = Bench(late: 0.2)
    b.publishes("1.3.0"); b.updater.started(); b.hears("line")
    let soon = b.asks.count
    updaterSettles(5) { b.updater.newer != nil }
    check(soon == 0 && b.asks.count == 1 && b.updater.newer?.version == "1.3.0", "an app that does not join asks for it too, some time after its start")

    b = Bench()
    b.vouched = false; b.publishes("1.3.0"); b.hears("joined")
    check(b.asks.isEmpty && b.updater.newer == nil && b.updater.says == nil, "an app its signature does not vouch for asks and shows nothing")
    let another = P256.Signing.PrivateKey()
    b = Bench()
    b.publishes(updaterList("1.3.0", by: b.key, with: another)); b.hears("joined")
    check(b.asks.count == 1 && b.updater.newer == nil, "a list another key signed is not told of")

    // the switch
    b = Bench()
    check(b.updater.says == nil, "nothing is shown before what is kept was read")
    b.hears("holds")
    check(b.updater.says?.on == true && b.kept == UpdaterKept(), "updating is on until she switches it off")
    let toggle = NSSwitch()
    toggle.state = .off; b.updater.switched(toggle); b.quiet()
    check(b.updater.says?.on == false && b.kept.off == true, "switched off, it is kept so")
    b.publishes("1.3.0"); b.hears("joined")
    check(b.updater.newer?.version == "1.3.0", "and a newer version is still told of")
    b.writes = false; toggle.state = .on; b.updater.switched(toggle); b.quiet()
    check(b.updater.says?.on == false, "a switch that could not be kept is shown as it is kept")
    b.writes = true; b.updater.switched(toggle); b.quiet()
    check(b.updater.says?.on == true && b.kept.automatic, "switched on again it is on")
    b = Bench(kept: Data("nothing that can be read".utf8)); b.hears("holds")
    check(b.updater.says?.on == false, "a value that cannot be read is taken for off")
    check(!Secrets.asked.contains(Secrets.updates), "the program can neither read nor write what the updater keeps")
    let hows = [UpdaterPlace.good, .elsewhere, .closed].map { p -> String? in b.place = p; b.updater.switched(toggle); b.quiet(); return b.updater.says?.how }
    check(Set(hows).count == 3 && !hows.contains(nil), "where the app lies in no place it may be replaced in, she is told so")

    // in the menu and the window
    var o = Outside()
    o.seen = { _ in .unknown }; o.kept = { $0 == Setup.endedKey ? true : nil }; o.keep = { _, _ in }; o.announce = { _ in }; o.front = { _, _ in }; o.needed = { [:] }; o.placed = { false }; o.login.stands = { .elsewhere }; o.version = "1.2.3"; o.official = true; o.host = { URL(string: "https://atelier.example.com") }
    var opened: [URL] = []
    o.open = { opened.append($0) }
    func tells(_ d: AppDelegate) -> Bool { d.items().items.contains { $0.title == Says.newer } }
    let plain = AppDelegate(o)
    plain.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); plain.openHome(); updaterSettles()
    check(plain.homeDrawn != nil && plain.homeDrawn?.updates == nil && plain.homeWindow?.view.updates.isHidden == true && !tells(plain), "an app with no updater shows no card and no line")
    plain.homeWindow?.close()
    b = Bench(); b.publishes("1.3.0")
    let d = AppDelegate(o)
    d.updater = b.updater
    d.heard(["state": "holds", "paused": false, "agent": "Bayard", "joined": true]); d.openHome(); b.quiet()
    check(d.homeWindow?.view.updates.isHidden == false && d.homeDrawn?.updates?.on == true && d.homeDrawn?.newer == nil && !tells(d), "one with an updater shows the switch, and no newer Atelier before a list named one")
    d.heard(["state": "app", "version": "1.2.9"])
    d.heard(["state": "joined"]); b.quiet()
    check(tells(d) && d.homeDrawn?.newer?.version == "1.3.0", "the menu and the window tell of the version the signed list names, before one the run told")
    d.getNewer()
    check(opened.map(\.absoluteString) == ["https://atelier.example.com"], "and her press opens her atelier's own address, as for any other")
    d.homeWindow?.close()
    return (checks, failed)
}
