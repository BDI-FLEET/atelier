// The programs the app runs in place of the one it carries: placed by its run on her own computer's word
// (connect-program.js), each in a folder of its own outside the app, one folder for each host. The app alone picks which
// one starts, checks its tree before it starts it, gives a newly placed one a bound to join her computer, and goes back to
// the one before where it does not. Nothing inside the app is ever written.
import CryptoKit
import Foundation

enum Programs {
    /// The variable the app names its own version in for the program it starts (limits.js APP_SHELL_VARIABLE), and that version.
    static let shellVariable = "ATELIER_APP_SHELL"
    static var shellVersion: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0" }
    /// Where the programs are kept under a home, as connect-program.js PROGRAMS_PLACE says it.
    static let place = ["Library", "Application Support", "Atelier", "programs"]
    static let programFolder = "program", placedFile = "placed.json", currentFile = "current", refusedFile = "refused.json", notesFile = "notes.json"
    /// How long a newly placed program has to join her computer once it holds the line, in seconds: a variable of the
    /// environment first, for the self-check.
    static func trialSeconds(_ env: [String: String] = ProcessInfo.processInfo.environment) -> TimeInterval {
        env["ATELIER_APP_TRIAL_S"].flatMap(TimeInterval.init).flatMap { $0 > 0 ? $0 : nil } ?? 120
    }
    /// The most lines of updates kept for "What your agent did".
    static let notesMost = 20

    /// A host's own folder name: its host and port as an address reads them, the port left out where it is the scheme's
    /// own, every other character a dash (connect-stay.js stayName); nil for an address that is not http or https.
    static func hostFolder(_ host: String) -> String? {
        guard let c = URLComponents(string: host), let scheme = c.scheme?.lowercased(), scheme == "http" || scheme == "https",
              var name = c.percentEncodedHost?.lowercased(), !name.isEmpty else { return nil }
        if name.contains(":") && !name.hasPrefix("[") { name = "[\(name)]" }
        if let port = c.port, !(scheme == "http" && port == 80), !(scheme == "https" && port == 443) { name += ":\(port)" }
        return String(name.map { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "." || $0 == "-") ? $0 : "-" })
    }

    /// The folder of `host`'s programs under `home`: the one place every path of a placed program comes from.
    static func dir(home: String, host: String) -> String? {
        hostFolder(host).map { ([home] + place + [$0]).joined(separator: "/") }
    }

    static func isVersion(_ v: String) -> Bool {
        let parts = v.split(separator: ".", omittingEmptySubsequences: false)
        return parts.count == 3 && parts.allSatisfy { !$0.isEmpty && $0.count <= 6 && $0.allSatisfy { $0.isASCII && $0.isNumber } }
    }

    /// Whether version `a` comes before `b`; a word that is not a version comes before every one.
    static func olderThan(_ a: String, _ b: String) -> Bool {
        guard isVersion(a), isVersion(b) else { return !isVersion(a) && isVersion(b) }
        let x = a.split(separator: ".").map { Int($0)! }, y = b.split(separator: ".").map { Int($0)! }
        for i in 0..<3 where x[i] != y[i] { return x[i] < y[i] }
        return false
    }

    static func sha256(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }

    /// The digest of the tree at `dir`, as connect-program.js treeDigest makes it: the sha256 of one line
    /// `<path>\0<the file's sha256>\n` for each of its files, in the order of their paths' bytes; nil where it holds
    /// anything but files and folders, or cannot be read.
    static func treeDigest(_ dir: String) -> String? {
        let fm = FileManager.default
        var files: [String] = []
        func walk(_ at: String) -> Bool {
            guard let names = try? fm.contentsOfDirectory(atPath: at.isEmpty ? dir : "\(dir)/\(at)") else { return false }
            for name in names {
                let rel = at.isEmpty ? name : "\(at)/\(name)"
                guard let type = (try? fm.attributesOfItem(atPath: "\(dir)/\(rel)"))?[.type] as? FileAttributeType else { return false }
                if type == .typeDirectory { if !walk(rel) { return false } } else if type == .typeRegular { files.append(rel) } else { return false }
            }
            return true
        }
        guard walk("") else { return nil }
        var all = Data()
        for rel in files.sorted(by: { Array($0.utf8).lexicographicallyPrecedes(Array($1.utf8)) }) {
            guard let bytes = fm.contents(atPath: "\(dir)/\(rel)") else { return nil }
            all.append(Data("\(rel)\u{0}\(sha256(bytes))\n".utf8))
        }
        return sha256(all)
    }

    /// A placed program's record, as connect-program.js placeProgram writes it.
    struct Placed: Equatable { let version: String, sha256: String, tree: String, shellAtLeast: String, placedAtMs: Double }

    /// The program placed for `host` at `version`, where its record names this host and this version and its tree is the
    /// one recorded; nil else.
    static func placed(home: String, host: String, version: String) -> Placed? {
        guard isVersion(version), let own = hostFolder(host), let base = dir(home: home, host: host),
              let data = FileManager.default.contents(atPath: "\(base)/\(version)/\(placedFile)"),
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              o["host"] as? String == own, o["version"] as? String == version,
              let sum = o["sha256"] as? String, let tree = o["tree"] as? String, let least = o["shellAtLeast"] as? String, let at = o["placedAtMs"] as? Double,
              treeDigest("\(base)/\(version)/\(programFolder)") == tree else { return nil }
        return Placed(version: version, sha256: sum, tree: tree, shellAtLeast: least, placedAtMs: at)
    }

    /// The program's own file of a placed version.
    static func cli(home: String, host: String, version: String) -> String? { dir(home: home, host: host).map { "\($0)/\(version)/\(programFolder)/cli.js" } }

    /// The version a file of `host`'s folder names in its first line, where it is a version.
    private static func versionIn(_ home: String, _ host: String, _ file: String) -> String? {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(file)") else { return nil }
        let text = String(decoding: data, as: UTF8.self)
        if file == refusedFile { return ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any])?["version"] as? String }
        let first = text.split(separator: "\n").first.map(String.init) ?? ""
        return isVersion(first) ? first : nil
    }
    static func current(home: String, host: String) -> String? { versionIn(home, host, currentFile) }
    static func refused(home: String, host: String) -> String? { versionIn(home, host, refusedFile) }

    /// Which program starts: a placed one newer by its placing than the current, never refused, its tree as recorded and
    /// not asking for a newer app (tried, `.trial`); else the current one where its tree is still the one recorded; else
    /// the one the app carries (`.floor`). A pointer naming a tree that is no longer the one recorded is taken away, so the
    /// atelier command runs the app's own program again.
    enum Pick: Equatable { case trial(String), current(String), floor }
    static func pick(home: String, host: String, shell: String) -> Pick {
        guard let base = dir(home: home, host: host), let names = try? FileManager.default.contentsOfDirectory(atPath: base) else { return .floor }
        let valid = names.filter(isVersion).compactMap { placed(home: home, host: host, version: $0) }
        let named = current(home: home, host: host), now = valid.first { $0.version == named }
        if named != nil, now == nil { try? FileManager.default.removeItem(atPath: "\(base)/\(currentFile)") }
        let refusedOne = refused(home: home, host: host)
        let newer = valid.filter { $0.version != named && $0.version != refusedOne && !olderThan(shell, $0.shellAtLeast) && $0.placedAtMs > (now?.placedAtMs ?? 0) }
            .max { $0.placedAtMs < $1.placedAtMs }
        if let n = newer { return .trial(n.version) }
        if let c = now, !olderThan(shell, c.shellAtLeast) { return .current(c.version) }
        return .floor
    }

    /// A file of `host`'s folder written whole: beside it first, then moved into its name.
    private static func write(_ text: String, home: String, host: String, file: String) {
        guard let base = dir(home: home, host: host) else { return }
        let beside = "\(base)/.\(file).\(getpid())"
        guard FileManager.default.createFile(atPath: beside, contents: Data(text.utf8), attributes: [.posixPermissions: 0o644]) else { return }
        if rename(beside, "\(base)/\(file)") != 0 { try? FileManager.default.removeItem(atPath: beside) }
    }

    /// A tried program joined: it is the current one, and of the others only the one before it is kept.
    static func joined(home: String, host: String, version: String, before: String?) {
        write("\(version)\n", home: home, host: host, file: currentFile)
        prune(home: home, host: host, keep: [version] + [before].compactMap { $0 })
    }

    /// A tried program did not join: marked refused, its folder taken away.
    static func refuse(home: String, host: String, version: String) {
        guard isVersion(version), let base = dir(home: home, host: host) else { return }
        if let data = try? JSONSerialization.data(withJSONObject: ["version": version]) { write(String(decoding: data, as: UTF8.self), home: home, host: host, file: refusedFile) }
        try? FileManager.default.removeItem(atPath: "\(base)/\(version)")
    }

    /// Every version folder but `keep`, and whatever a placing left half-written, taken away.
    static func prune(home: String, host: String, keep: [String]) {
        guard let base = dir(home: home, host: host), let names = try? FileManager.default.contentsOfDirectory(atPath: base) else { return }
        for name in names where (isVersion(name) && !keep.contains(name)) || name.hasPrefix(".placing-") { try? FileManager.default.removeItem(atPath: "\(base)/\(name)") }
    }

    /// The version of the program at the folder holding `cli`, as its package.json says it.
    static func versionOf(cli: String) -> String? {
        let manifest = (cli as NSString).deletingLastPathComponent + "/package.json"
        guard let data = FileManager.default.contents(atPath: manifest), let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return o["version"] as? String
    }

    /// What the app said of updates, newest last, as "What your agent did" shows it beside the run's own lines.
    static func notes(home: String, host: String) -> [[String: Any]] {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(notesFile)"),
              let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
        return list
    }
    static func note(home: String, host: String, _ said: String, at: Date = Date()) {
        guard let base = dir(home: home, host: host) else { return }
        try? FileManager.default.createDirectory(atPath: base, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let stamp = ISO8601DateFormatter(); stamp.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let list = (notes(home: home, host: host) + [["at": stamp.string(from: at), "did": "update", "said": said]]).suffix(notesMost)
        if let data = try? JSONSerialization.data(withJSONObject: Array(list)) { write(String(decoding: data, as: UTF8.self), home: home, host: host, file: notesFile) }
    }
}

/// A newly placed program on trial: it holds the line and joins her computer within its bound, or the app goes back.
/// Its clock runs only while nothing waits for her (a sign-in, Connect, a take-over).
struct Trial: Equatable {
    let version: String
    /// The current program before it, nil where it was the app's own.
    let before: String?
    var waitsForHer = false
    var joined = false

    enum Outcome: Equatable { case none, arm, disarm, kept, back }
    /// What a state the run says does to the trial.
    mutating func heard(_ state: String) -> Outcome {
        guard !joined else { return .none }
        switch state {
        case "joined": joined = true; return .kept
        case "signin", "asks", "held": waitsForHer = true; return .disarm
        case "holds": if waitsForHer { waitsForHer = false; return .arm }; return .none
        default: return .none
        }
    }
    /// The run ended, or its bound passed, before it joined: back. After it joined, nothing.
    func ended() -> Outcome { joined ? .none : .back }
}

/// What the app says of its program and its updates.
extension Says {
    static func versions(_ shell: String, _ program: String?) -> String { "Atelier \(shell)" + (program.map { " · program \($0)" } ?? "") }
    static let newerShell = "A new version of Atelier is ready: download it from your Profile page"
    static func updated(_ version: String) -> String { "Updated to \(version)" }
    static func updateRefused(_ why: String) -> String { "An update was refused: \(why)" }
    static func updateBack(_ version: String) -> String { "An update did not connect: back to \(version)" }
}

/// The rules of picking, checking and going back checked in `root`, a folder of the system's temporary one: a home made
/// there, programs placed by hand as connect-program.js places them, and the atelier command run against a stand-in app.
/// → the number of checks and those that failed.
func programsSelfCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("programs: \(what)") } }
    let fm = FileManager.default, home = "\(root)/programs-home", host = "https://atelier.example.com", other = "http://localhost:4100"
    try? fm.createDirectory(atPath: home, withIntermediateDirectories: true)

    for (address, folder) in [("https://Atelier.Example.com:443/", "atelier.example.com"), ("http://localhost:4100", "localhost-4100"), ("http://[::1]:4100", "---1--4100"), ("http://127.0.0.1:80", "127.0.0.1")]
        { check(Programs.hostFolder(address) == folder, "the host's folder of \(address) is connect-stay.js's \(folder)") }
    check(Programs.hostFolder("ftp://x") == nil && Programs.dir(home: home, host: "ftp://x") == nil, "an address not http or https has no folder")
    check(Programs.dir(home: home, host: host) == "\(home)/Library/Application Support/Atelier/programs/atelier.example.com", "one folder for each host, outside the app")
    check(Programs.isVersion("0.32.2") && !Programs.isVersion("../0.32.2") && !Programs.isVersion("0.32") && !Programs.isVersion("0.32.2.1"), "a version is three numbers and nothing else")
    check(Programs.olderThan("0.32.1", "0.32.2") && Programs.olderThan("0.9.9", "0.10.0") && !Programs.olderThan("0.32.2", "0.32.2"), "versions compare number by number")

    // the tree of three files whose digest test/connect-program.test.js holds
    let tree = "\(root)/tree"
    try? fm.createDirectory(atPath: "\(tree)/node_modules/ws", withIntermediateDirectories: true)
    fm.createFile(atPath: "\(tree)/cli.js", contents: Data("one\n".utf8))
    fm.createFile(atPath: "\(tree)/Z.js", contents: Data("two\n".utf8))
    fm.createFile(atPath: "\(tree)/node_modules/ws/index.js", contents: Data("three\n".utf8))
    check(Programs.treeDigest(tree) == "3e27cea9c7ff21c908be857e79ecac44af8c5e97f36ac7796b172c9b3a2e3ac3", "the tree's digest is connect-program.js's")
    try? fm.createSymbolicLink(atPath: "\(tree)/link", withDestinationPath: "/etc/hosts")
    check(Programs.treeDigest(tree) == nil, "a tree holding a link has none")

    /// A program placed for `at` as connect-program.js places it.
    func place(_ version: String, at: String = host, placedAtMs: Double, least: String = "0.0.1") {
        guard let base = Programs.dir(home: home, host: at) else { return }
        let dir = "\(base)/\(version)/\(Programs.programFolder)"
        try? fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
        fm.createFile(atPath: "\(dir)/cli.js", contents: Data("// \(version)\n".utf8))
        fm.createFile(atPath: "\(dir)/package.json", contents: Data("{\"version\":\"\(version)\"}".utf8))
        let record: [String: Any] = ["host": Programs.hostFolder(at)!, "version": version, "sha256": String(repeating: "a", count: 64), "tree": Programs.treeDigest(dir)!, "shellAtLeast": least, "placedAtMs": placedAtMs]
        fm.createFile(atPath: "\(base)/\(version)/\(Programs.placedFile)", contents: try! JSONSerialization.data(withJSONObject: record))
    }
    let shell = "0.32.2"
    check(Programs.pick(home: home, host: host, shell: shell) == .floor, "nothing placed: the app's own program")
    place("0.32.3", placedAtMs: 1000, least: shell)
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.3"), "a program placed and not yet current is tried")
    check(Programs.pick(home: home, host: other, shell: shell) == .floor, "a program placed for one host is never started for another")
    if let a = Programs.dir(home: home, host: host), let b = Programs.dir(home: home, host: other) {
        try? fm.createDirectory(atPath: b, withIntermediateDirectories: true)
        try? fm.copyItem(atPath: "\(a)/0.32.3", toPath: "\(b)/0.32.3")
    }
    check(Programs.pick(home: home, host: other, shell: shell) == .floor, "nor a copy of it in another host's folder, whose record names its own host")
    check(Programs.pick(home: home, host: host, shell: "0.32.1") == .floor, "never by an app older than it asks: it says a new app is ready instead")

    var trial = Trial(version: "0.32.3", before: nil)
    check(trial.heard("holds") == .none && trial.heard("asks") == .disarm && trial.heard("holds") == .arm, "the bound waits while she is asked something")
    check(trial.ended() == .back, "a run that ends or runs out of its bound before it joined goes back")
    check(trial.heard("joined") == .kept && trial.ended() == .none, "once joined it is kept")

    Programs.joined(home: home, host: host, version: "0.32.3", before: nil)
    check(Programs.current(home: home, host: host) == "0.32.3" && Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"), "joined: the pointer names it and it is started from then on")
    place("0.32.4", placedAtMs: 2000)
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.4"), "a newer one placed is tried")
    Programs.refuse(home: home, host: host, version: "0.32.4")
    check(Programs.refused(home: home, host: host) == "0.32.4" && Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"), "one that did not join is refused, and the one before it starts again")
    place("0.32.4", placedAtMs: 3000)
    check(Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"), "the version refused is not tried again")
    place("0.32.1", placedAtMs: 4000)
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.1"), "an older version placed after it is tried: a release rolled back is followed down")
    Programs.joined(home: home, host: host, version: "0.32.1", before: "0.32.3")
    let left = ((try? fm.contentsOfDirectory(atPath: Programs.dir(home: home, host: host)!)) ?? []).filter(Programs.isVersion).sorted()
    check(left == ["0.32.1", "0.32.3"], "the current one and the one before are kept, no older one: \(left)")

    if let cli = Programs.cli(home: home, host: host, version: "0.32.1") { try? "changed".write(toFile: cli, atomically: true, encoding: .utf8) }
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.3") && Programs.current(home: home, host: host) == nil, "a tree changed after it was placed is not started, the pointer goes, and the one before it is tried")

    // the atelier command against a stand-in app whose node prints the program it was handed and the command named
    let app = "\(root)/Pick/Atelier.app", file = Command.file(home), programs = Programs.dir(home: home, host: host)!
    try? fm.createDirectory(atPath: "\(app)/Contents/Resources/program", withIntermediateDirectories: true)
    fm.createFile(atPath: "\(app)/Contents/Resources/node", contents: Data("#!/bin/sh\necho \"$1 $ATELIER_APP_COMMAND\"\n".utf8), attributes: [.posixPermissions: 0o755])
    fm.createFile(atPath: "\(app)/Contents/Resources/program/cli.js", contents: Data())
    try? fm.createDirectory(atPath: Command.bin(home), withIntermediateDirectories: true)
    try? Command.script(recorded: app, fixed: [], programs: programs, command: file).write(toFile: file, atomically: true, encoding: .utf8)
    try? fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: file)
    func ran() -> String {
        let p = Process(), out = Pipe()
        p.executableURL = URL(fileURLWithPath: "/bin/sh"); p.arguments = [file, "ssh-config"]
        p.environment = ["HOME": home, "PATH": "/usr/bin:/bin"]; p.standardOutput = out; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return "" }
        let o = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
        return String(decoding: o, as: UTF8.self).trimmingCharacters(in: .newlines)
    }
    let own = "\(app)/Contents/Resources/program/cli.js"
    check(ran() == "\(own) \(file)", "no pointer: the app's own program, the command naming itself")
    place("0.32.5", placedAtMs: 5000)
    Programs.joined(home: home, host: host, version: "0.32.5", before: nil)
    check(ran() == "\(programs)/0.32.5/program/cli.js \(file)", "the pointer: the program the app picked")
    try? fm.removeItem(atPath: "\(programs)/0.32.5")
    check(ran() == "\(own) \(file)", "a pointer whose folder is gone: the app's own program")
    try? "../../x\n".write(toFile: "\(programs)/\(Programs.currentFile)", atomically: true, encoding: .utf8)
    check(ran() == "\(own) \(file)", "a pointer that is not a version: the app's own program")
    check(Command.isOurs(file), "the command is still this app's")
    return (checks, failed)
}
