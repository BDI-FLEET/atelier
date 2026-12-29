// The programs the app runs in place of the one it carries: placed by its run on her own computer's word
// (connect-program.js), each in a folder of its own outside the app, one folder for each host. The app alone picks which
// one starts, checks its tree against the digest recorded beside it before it starts it, and gives node the very bytes
// it checked (ProgramFiles), gives a newly placed one a bound to join her computer, and goes back to the one before where
// it does not. The record and the tree lie in a folder of hers, so that check alone notices damage, never a program
// running as her, which can write both: an app that keeps its secrets in the Keychain (Store.swift) keeps the digest there
// as its run told it on placing, and holds the tree to that.
// Nothing inside the app is ever written.
import CryptoKit
import Foundation

enum Programs {
    /// The variable the app names its own version in for the program it starts (limits.js APP_SHELL_VARIABLE), and that version.
    static let shellVariable = "ATELIER_APP_SHELL"
    static var shellVersion: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0" }
    /// Where the programs are kept under a home, as connect-program.js PROGRAMS_PLACE says it.
    static let place = ["Library", "Application Support", "Atelier", "programs"]
    static let programFolder = "program", placedFile = "placed.json", currentFile = "current", nextFile = "next", refusedFile = "refused.json", notesFile = "notes.json", missesFile = "misses.json", backFile = "back"
    /// How long a newly placed program has to join her computer once it holds the line, in seconds: a variable of the
    /// environment first, for the self-check, but never in an app built for a team.
    static func trialSeconds(_ env: [String: String] = teamBuiltFor.isEmpty ? ProcessInfo.processInfo.environment : [:]) -> TimeInterval {
        env["ATELIER_APP_TRIAL_S"].flatMap(TimeInterval.init).flatMap { $0 > 0 ? $0 : nil } ?? 120
    }
    /// The first version of the program that says the word of joining (connect-app.js `joined`).
    static let joinedWordSince = "0.32.2"
    /// The first version of the program an app gives its store to (limits.js PROGRAM_STORE_SINCE): 0.32.4 knows the store,
    /// but moves files any program of hers may have written into it, and joins with them, without her press on Connect;
    /// one before that finds none of what is kept there, and would ask her to approve this Mac again.
    static let storeSince = "0.32.5"
    /// The most lines of updates kept for "What your agent did".
    static let notesMost = 20

    /// A host's own folder name, as connect-program.js programsHost gives it: its name and, where it is not the scheme's
    /// own, its port after a dash; nil for an address that is not http or https, not plain printable characters with no
    /// `%`, whose name is not labels of letters, digits and dashes joined by dots, or ends in a number without being four
    /// plain numbers, which the two sides might read differently (test/connect-program.test.js and the self-check hold
    /// both to mac-app/host-folders.json).
    static func hostFolder(_ host: String) -> String? {
        guard host.unicodeScalars.allSatisfy({ $0.value > 0x20 && $0.value < 0x7f }), !host.contains("%"),
              let c = URLComponents(string: host), let scheme = c.scheme?.lowercased(), scheme == "http" || scheme == "https",
              let name = c.encodedHost?.lowercased(), name.range(of: plainHost, options: .regularExpression) != nil else { return nil }
        let last = name.split(separator: ".").last.map(String.init) ?? ""
        if last.range(of: numberLabel, options: .regularExpression) != nil, name.range(of: fourNumbers, options: .regularExpression) == nil { return nil }
        if let port = c.port, !(scheme == "http" && port == 80), !(scheme == "https" && port == 443) { return "\(name)-\(port)" }
        return name
    }
    static let plainHost = "^[a-z0-9-]+(\\.[a-z0-9-]+)*$", numberLabel = "^([0-9]+|0x[0-9a-f]*)$"
    static let fourNumbers = "^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$"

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

    /// The digest of the tree at `dir` (ProgramFiles), nil where it holds anything but files and folders, or cannot be read.
    static func treeDigest(_ dir: String) -> String? { ProgramFiles(dir)?.digest }

    /// A placed program's record, as connect-program.js placeProgram writes it.
    struct Placed: Equatable { let version: String, sha256: String, tree: String, shellAtLeast: String, placedAtMs: Double }

    /// The program placed for `host` at `version`, where its record names this host and this version and its tree is the
    /// one recorded and, where the app keeps the digests of what it placed (`kept`), the one kept; nil else.
    static func placed(home: String, host: String, version: String, kept: [String: String]? = nil) -> Placed? {
        guard isVersion(version), let own = hostFolder(host), let base = dir(home: home, host: host),
              let data = FileManager.default.contents(atPath: "\(base)/\(version)/\(placedFile)"),
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              o["host"] as? String == own, o["version"] as? String == version,
              let sum = o["sha256"] as? String, let tree = o["tree"] as? String, let least = o["shellAtLeast"] as? String, let at = o["placedAtMs"] as? Double,
              kept == nil || kept?[version] == tree,
              treeDigest("\(base)/\(version)/\(programFolder)") == tree else { return nil }
        return Placed(version: version, sha256: sum, tree: tree, shellAtLeast: least, placedAtMs: at)
    }

    /// The program's own file of a placed version.
    static func cli(home: String, host: String, version: String) -> String? { dir(home: home, host: host).map { "\($0)/\(version)/\(programFolder)/cli.js" } }

    /// The version a file of `host`'s folder names in its first line, where it is a version.
    private static func versionIn(_ home: String, _ host: String, _ file: String) -> String? {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(file)") else { return nil }
        let text = String(decoding: data, as: UTF8.self)
        let first = text.split(separator: "\n").first.map(String.init) ?? ""
        return isVersion(first) ? first : nil
    }
    static func current(home: String, host: String) -> String? { versionIn(home, host, currentFile) }
    /// The version her computer told and the run placed, waiting to be tried.
    static func next(home: String, host: String) -> String? { versionIn(home, host, nextFile) }

    /// The mark of a version told that did not join (`refused.json`, connect-program.js refusalOf): its version, the sha256
    /// of its package as placed ("" where none was readable, which is of every package of that version), and how many times
    /// it did not join so far.
    struct Refusal: Equatable { let version: String, sha256: String, tries: Int }
    /// How many times a version told that did not join is tried, each at a later start of the run, before it is let be
    /// until another version or package is told (limits.js PROGRAM_REFUSED_TRIES).
    static let refusedTries = 3
    static func refusal(home: String, host: String) -> Refusal? {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(refusedFile)"),
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let v = o["version"] as? String else { return nil }
        let tries = (o["tries"] as? Int).flatMap { $0 > 0 ? $0 : nil } ?? refusedTries
        return Refusal(version: v, sha256: o["sha256"] as? String ?? "", tries: tries)
    }
    /// Whether the package `version`, `sha256` did not join as many times as it is tried.
    static func refusedForGood(home: String, host: String, version: String, sha256: String) -> Bool {
        guard let r = refusal(home: home, host: host) else { return false }
        return r.version == version && (r.sha256.isEmpty || r.sha256 == sha256) && r.tries >= refusedTries
    }

    /// The most starts in a row on which the current program may not join her computer within its bound, while nothing
    /// waited for her, before the app leaves it for its own program.
    static let missesMost = 3
    /// The current program `version` did not join on one more start: counted in `misses.json`, its count begun again for
    /// another version.
    static func missed(home: String, host: String, version: String) {
        guard let base = dir(home: home, host: host) else { return }
        let o = FileManager.default.contents(atPath: "\(base)/\(missesFile)").flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
        let count = (o?["version"] as? String == version ? o?["count"] as? Int ?? 0 : 0) + 1
        if let data = try? JSONSerialization.data(withJSONObject: ["version": version, "count": count] as [String: Any]) { write(String(decoding: data, as: UTF8.self), home: home, host: host, file: missesFile) }
    }
    /// The starts in a row on which the current program `version` did not join.
    static func misses(home: String, host: String, version: String) -> Int {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(missesFile)"),
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any], o["version"] as? String == version else { return 0 }
        return o["count"] as? Int ?? 0
    }
    /// The program `version` joined: its count of starts that did not is taken away.
    static func reached(home: String, host: String, version: String) {
        guard let base = dir(home: home, host: host), misses(home: home, host: host, version: version) > 0 else { return }
        try? FileManager.default.removeItem(atPath: "\(base)/\(missesFile)")
    }

    /// Which program starts: the version told and placed (`next`), where it is not the current one, its package was not
    /// refused for good (refusedForGood), is not `skip`, its tree is the one recorded and it asks for no newer app (tried,
    /// `.trial`); else the current one where its tree is still the one recorded, the app's own program (`own`, its version)
    /// is not newer, or is the very one it was taken in place of (`backFile`), and it joined on one of its last missesMost starts; else the one the app carries (`.floor`, or
    /// `.leftBehind` with the current one's version where it was left for not joining). An app that has a store (`kept`)
    /// starts none from before storeSince, whatever names it. A pointer the current one is not started for is taken away,
    /// so the atelier command runs the app's own program again; a `next` that cannot be tried is taken away too.
    enum Pick: Equatable { case trial(String), current(String), floor, leftBehind(String) }
    static func pick(home: String, host: String, shell: String, own: String? = nil, skip: String? = nil, kept: [String: String]? = nil) -> Pick {
        guard let base = dir(home: home, host: host) else { return .floor }
        let whole = { (v: String) in kept != nil && olderThan(v, storeSince) ? nil : placed(home: home, host: host, version: v, kept: kept) }
        let named = current(home: home, host: host), now = named.flatMap(whole)
        let dropCurrent = { for file in [currentFile, missesFile, backFile] { try? FileManager.default.removeItem(atPath: "\(base)/\(file)") } }
        if named != nil, now == nil { dropCurrent() }
        if let n = next(home: home, host: host), n != skip {
            if n != named, let p = whole(n), !refusedForGood(home: home, host: host, version: n, sha256: p.sha256), !olderThan(shell, p.shellAtLeast) { return .trial(n) }
            try? FileManager.default.removeItem(atPath: "\(base)/\(nextFile)")
        }
        guard let c = now else { return .floor }
        if let own, olderThan(c.version, own), versionIn(home, host, backFile) != own { dropCurrent(); return .floor }
        if misses(home: home, host: host, version: c.version) >= missesMost { dropCurrent(); return .leftBehind(c.version) }
        return olderThan(shell, c.shellAtLeast) ? .floor : .current(c.version)
    }

    /// The version told and placed, kept as the one to try next.
    static func want(home: String, host: String, version: String) {
        guard isVersion(version) else { return }
        write("\(version)\n", home: home, host: host, file: nextFile)
    }

    /// A file of `host`'s folder written whole: beside it first, then moved into its name.
    private static func write(_ text: String, home: String, host: String, file: String) {
        guard let base = dir(home: home, host: host) else { return }
        let beside = "\(base)/.\(file).\(getpid())"
        guard FileManager.default.createFile(atPath: beside, contents: Data(text.utf8), attributes: [.posixPermissions: 0o644]) else { return }
        if rename(beside, "\(base)/\(file)") != 0 { try? FileManager.default.removeItem(atPath: beside) }
    }

    /// A tried program joined: it is the current one, and of the others only the one before it is kept. Where it is older
    /// than the app's own program, `own`, that version is written down beside it as the one it was taken in place of.
    static func joined(home: String, host: String, version: String, before: String?, own: String? = nil) {
        if let own, olderThan(version, own) { write("\(own)\n", home: home, host: host, file: backFile) }
        else if let base = dir(home: home, host: host) { try? FileManager.default.removeItem(atPath: "\(base)/\(backFile)") }
        write("\(version)\n", home: home, host: host, file: currentFile)
        if next(home: home, host: host) == version, let base = dir(home: home, host: host) { try? FileManager.default.removeItem(atPath: "\(base)/\(nextFile)") }
        prune(home: home, host: host, keep: [version] + [before].compactMap { $0 })
    }

    /// A tried program did not join: marked with the sha256 of its package as its record names it, else as the mark of its
    /// version knows it, one try more where the mark is of that package already, else its first; its folder taken away.
    static func refuse(home: String, host: String, version: String) {
        guard isVersion(version), let base = dir(home: home, host: host) else { return }
        let record = FileManager.default.contents(atPath: "\(base)/\(version)/\(placedFile)").flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
        let before = refusal(home: home, host: host).flatMap { $0.version == version ? $0 : nil }
        let sha = record?["sha256"] as? String ?? before?.sha256 ?? ""
        let tries = before.map { $0.sha256 == sha || $0.sha256.isEmpty ? $0.tries + 1 : 1 } ?? 1
        if let data = try? JSONSerialization.data(withJSONObject: ["version": version, "sha256": sha, "tries": tries] as [String: Any]) {
            write(String(decoding: data, as: UTF8.self), home: home, host: host, file: refusedFile)
        }
        if next(home: home, host: host) == version { try? FileManager.default.removeItem(atPath: "\(base)/\(nextFile)") }
        try? FileManager.default.removeItem(atPath: "\(base)/\(version)")
    }

    /// The versions whose folders are there.
    static func versions(home: String, host: String) -> [String] {
        dir(home: home, host: host).flatMap { try? FileManager.default.contentsOfDirectory(atPath: $0) }?.filter(isVersion) ?? []
    }

    /// Every version folder but `keep`, and whatever a placing left half-written, taken away.
    static func prune(home: String, host: String, keep: [String]) {
        guard let base = dir(home: home, host: host), let names = try? FileManager.default.contentsOfDirectory(atPath: base) else { return }
        for name in names where (isVersion(name) && !keep.contains(name)) || name.hasPrefix(".placing-") { try? FileManager.default.removeItem(atPath: "\(base)/\(name)") }
    }

    /// The version of the program at the folder holding `cli`, as its package.json on the disk says it: for a program
    /// nothing vouches for, where one checked has it in its bytes (ProgramFiles.version).
    static func versionOf(cli: String) -> String? {
        FileManager.default.contents(atPath: (cli as NSString).deletingLastPathComponent + "/package.json").flatMap(versionIn(manifest:))
    }
    static func versionIn(manifest: Data) -> String? { (try? JSONSerialization.jsonObject(with: manifest) as? [String: Any])?["version"] as? String }

    /// What the app said of updates, newest last, as "What your agent did" shows it beside the run's own lines.
    static func notes(home: String, host: String) -> [[String: Any]] {
        guard let base = dir(home: home, host: host), let data = FileManager.default.contents(atPath: "\(base)/\(notesFile)"),
              let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
        return list
    }
    /// One line more of what the app said of updates; with `once`, not where a line kept already was said once for it.
    static func note(home: String, host: String, _ said: String, once: String? = nil, did: String = "update", at: Date = Date()) {
        guard let base = dir(home: home, host: host) else { return }
        let kept = notes(home: home, host: host)
        if let once, kept.contains(where: { $0["once"] as? String == once }) { return }
        try? FileManager.default.createDirectory(atPath: base, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let stamp = ISO8601DateFormatter(); stamp.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let line: [String: Any] = ["at": stamp.string(from: at), "did": did, "said": said].merging(once.map { ["once": $0] } ?? [:]) { $1 }
        let list = (kept + [line]).suffix(notesMost)
        if let data = try? JSONSerialization.data(withJSONObject: Array(list)) { write(String(decoding: data, as: UTF8.self), home: home, host: host, file: notesFile) }
    }
}

/// A program's files, read once into memory: the digest is of these bytes and node is given these bytes to run, so a file
/// changed after they were read is no part of what runs.
struct ProgramFiles {
    let folder: String, files: [String: Data]

    /// Every file under `folder` by its path from it; nil where it holds anything but files and folders, or cannot be read.
    init?(_ folder: String) {
        let fm = FileManager.default
        var files: [String: Data] = [:]
        func read(_ at: String) -> Bool {
            guard let names = try? fm.contentsOfDirectory(atPath: at.isEmpty ? folder : "\(folder)/\(at)") else { return false }
            return names.allSatisfy { name in
                let rel = at.isEmpty ? name : "\(at)/\(name)"
                switch (try? fm.attributesOfItem(atPath: "\(folder)/\(rel)"))?[.type] as? FileAttributeType {
                case .typeDirectory?: return read(rel)
                case .typeRegular?: files[rel] = fm.contents(atPath: "\(folder)/\(rel)"); return files[rel] != nil
                default: return false
                }
            }
        }
        guard read("") else { return nil }
        self.folder = folder
        self.files = files
    }

    /// The version its package.json names, in the bytes read.
    var version: String? { files["package.json"].flatMap(Programs.versionIn(manifest:)) }

    /// As connect-program.js treeDigest makes it: the sha256 of one line `<path>\0<the file's sha256>\n` for each file, in
    /// the order of their paths' bytes.
    var digest: String {
        let lines = files.keys.sorted { Array($0.utf8).lexicographicallyPrecedes(Array($1.utf8)) }.map { "\($0)\u{0}\(Programs.sha256(files[$0]!))\n" }
        return Programs.sha256(Data(lines.joined().utf8))
    }

    /// What starts node on these bytes with the program's own `words`: node's words, and what it reads first on its
    /// standard input (mac-app/node-start.cjs, built into the app's own program).
    func start(_ words: [String]) throws -> (words: [String], bytes: Data) {
        let bytes = try JSONEncoder().encode(files)
        return (["--eval", nodeStart, "--", folder, String(bytes.count)] + words, bytes)
    }
}

/// Whether a state the run of the program at `version` says tells that it joined her computer: its own word, or, from a
/// program before that word (Programs.joinedWordSince), its agent's name, which such a run reads from the line's record.
func joinedIn(_ state: String, agent: String?, by version: String?) -> Bool {
    state == "joined" || (state == "holds" && !(agent ?? "").isEmpty && version.map { Programs.olderThan($0, Programs.joinedWordSince) } == true)
}

/// A newly placed program on trial: it holds the line and joins her computer within its bound, or the app goes back.
/// Its clock runs only while nothing waits for her (the welcome, a sign-in, Connect, a take-over).
struct Trial: Equatable {
    let version: String
    /// The current program before it, nil where it was the app's own.
    let before: String?
    var waitsForHer = false
    var joined = false

    enum Outcome: Equatable { case none, arm, disarm, kept, back }
    /// What a state the run says does to the trial.
    mutating func heard(_ state: String, agent: String? = nil) -> Outcome {
        guard !joined else { return .none }
        if joinedIn(state, agent: agent, by: version) { joined = true; return .kept }
        switch state {
        case "welcome", "signin", "asks", "held": waitsForHer = true; return .disarm
        case "holds": if waitsForHer { waitsForHer = false; return .arm }; return .none
        default: return .none
        }
    }
    /// The run ended, or its bound passed, before it joined and while nothing waited for her: back, the one before it
    /// started, and the version refused only once that one joins within the same bound. Joined, or ended while she was
    /// asked something: no verdict.
    func ended() -> Outcome { joined || waitsForHer ? .none : .back }
}

/// A newer Atelier than the one that runs, by its version; none where the run said only that this app is too old for a
/// program. Where to get it is never the run's to say: the app opens her atelier's own address, and gets and replaces
/// nothing itself.
struct Newer: Equatable {
    let version: String?

    /// What the run said of the app published for this host, `{ state: 'app', version }`: nil for one that is not newer than
    /// `shell`.
    static func told(_ o: [String: Any], shell: String) -> Newer? {
        guard let version = o["version"] as? String, Programs.isVersion(version), Programs.olderThan(shell, version) else { return nil }
        return Newer(version: version)
    }
}

/// What the app says of its program and its updates.
extension Says {
    static func versions(_ shell: String, _ program: String?) -> String { "Atelier \(shell)" + (program.map { " · program \($0)" } ?? "") }
    static let newer = "A newer Atelier is ready"
    static func newerIs(_ version: String?) -> String { version.map { "Atelier \($0) is ready" } ?? newer }
    static let newerHow = "Download it from your Profile page. Then quit Atelier, put the new one in Applications, open it."
    static let newerPage = "Open in browser"
    static func updated(_ version: String) -> String { "Updated to \(version)" }
    static func using(_ version: String) -> String { "Using \(version), as your atelier asks" }
    /// How a program gone to in place of the version `before` is told: an update only where it is no older.
    static func took(_ version: String, after before: String?) -> (did: String, said: String) {
        before.map { Programs.olderThan(version, $0) } == true ? ("program", using(version)) : ("update", updated(version))
    }
    static func updateRefused(_ why: String) -> String { "An update was refused: \(why)" }
    static func updateBack(_ version: String) -> String { "An update did not connect: back to \(version)" }
    static func updateLeft(_ version: String, _ own: String) -> String { "\(version) did not connect on \(Programs.missesMost) starts in a row: back to \(own)" }
    static func updateNotFetched(_ version: String, _ why: String) -> String { "An update to \(version) waits: \(why)" }
    static let updateNotKept = "its fingerprint could not be kept in this Mac's Keychain"
    static let ownProgram = "the app's own program"
    static let update = "Update", program = "Program"
}

/// The rules of picking, checking and going back checked in `root`, a folder of the system's temporary one: a home made
/// there, programs placed by hand as connect-program.js places them, and the atelier command run against a stand-in app.
/// → the number of checks and those that failed.
func programsSelfCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("programs: \(what)") } }
    let fm = FileManager.default, home = "\(root)/programs-home", host = "https://atelier.example.com", other = "http://localhost:4100"
    try? fm.createDirectory(atPath: home, withIntermediateDirectories: true)

    // the list test/connect-program.test.js holds connect-program.js's folder names to, named by build.sh
    let listed = ProcessInfo.processInfo.environment["ATELIER_APP_CHECK_HOSTS"].flatMap { fm.contents(atPath: $0) }
        .flatMap { try? JSONSerialization.jsonObject(with: $0) as? [[Any]] } ?? []
    check(!listed.isEmpty, "the list of hosts and their folders is read")
    for pair in listed {
        guard pair.count == 2, let address = pair[0] as? String else { check(false, "a pair of the list of hosts is an address and a folder or null"); continue }
        let folder = pair[1] as? String
        check(Programs.hostFolder(address) == folder, "the host's folder of \(address) is \(folder ?? "none"), as connect-program.js names it")
    }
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
    failed += startSelfCheck(root: root, &checks)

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
    for (version, before, did, said) in [("0.32.5", "0.34.0", Says.program, "Using 0.32.5, as your atelier asks"), ("0.34.1", "0.34.0", Says.update, "Updated to 0.34.1"), ("0.10.0", "0.9.9", Says.update, "Updated to 0.10.0")] {
        let took = Says.took(version, after: before), row = Lately([["did": took.did, "said": took.said]]).rows.first
        check(row?.what == did && row?.about == said && row?.said == true, "going from \(before) to \(version) is told as \(did): \(said)")
    }
    let shell = "0.32.2"
    check(Programs.pick(home: home, host: host, shell: shell) == .floor, "nothing placed: the app's own program")
    place("0.32.3", placedAtMs: 1000, least: shell)
    check(Programs.pick(home: home, host: host, shell: shell) == .floor, "a program placed but never told and placed by the run is not tried")
    Programs.want(home: home, host: host, version: "0.32.3")
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.3"), "the version told and placed is tried")
    check(Programs.pick(home: home, host: host, shell: shell, skip: "0.32.3") == .floor, "but not as the one before a trial that did not join")
    check(Programs.pick(home: home, host: other, shell: shell) == .floor, "a program placed for one host is never started for another")
    if let a = Programs.dir(home: home, host: host), let b = Programs.dir(home: home, host: other) {
        try? fm.createDirectory(atPath: b, withIntermediateDirectories: true)
        try? fm.copyItem(atPath: "\(a)/0.32.3", toPath: "\(b)/0.32.3")
        try? fm.copyItem(atPath: "\(a)/\(Programs.nextFile)", toPath: "\(b)/\(Programs.nextFile)")
    }
    check(Programs.pick(home: home, host: other, shell: shell) == .floor, "nor a copy of it in another host's folder, whose record names its own host")
    check(Programs.pick(home: home, host: host, shell: "0.32.1") == .floor, "never by an app older than it asks: it says a new app is ready instead")
    Programs.want(home: home, host: host, version: "0.32.3")

    var trial = Trial(version: "0.32.3", before: nil)
    check(trial.heard("holds", agent: "") == .none && trial.heard("asks") == .disarm && trial.ended() == .none && trial.heard("holds") == .arm, "the bound waits while she is asked something, and no verdict comes while she is")
    check(trial.ended() == .back, "a run that ends or runs out of its bound before it joined goes back")
    check(trial.heard("joined") == .kept && trial.ended() == .none, "once joined it is kept")
    var older = Trial(version: "0.32.1", before: nil)
    check(older.heard("holds", agent: "Bayard") == .kept, "a program before the word of joining counts as joined once it names its agent")
    var newer = Trial(version: "0.32.3", before: nil)
    check(newer.heard("holds", agent: "Bayard") == .none && newer.ended() == .back && newer.heard("joined") == .kept,
          "a program that says the word of joining is taken as joined by that word alone, never by an agent's name a run before it left behind")

    Programs.joined(home: home, host: host, version: "0.32.3", before: nil)
    check(Programs.current(home: home, host: host) == "0.32.3" && Programs.next(home: home, host: host) == nil && Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"), "joined: the pointer names it and it is started from then on")
    place("0.32.4", placedAtMs: 2000)
    Programs.want(home: home, host: host, version: "0.32.4")
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.4"), "a newer one told is tried")
    let package = String(repeating: "a", count: 64)
    Programs.refuse(home: home, host: host, version: "0.32.4")
    check(Programs.refusal(home: home, host: host) == .init(version: "0.32.4", sha256: package, tries: 1) && Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"),
          "one that did not join is marked with its package and its first try, and the one before it starts again")
    for tries in 2...Programs.refusedTries {
        place("0.32.4", placedAtMs: 3000)
        Programs.want(home: home, host: host, version: "0.32.4")
        check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.4"), "refused fewer times than its tries (\(tries - 1)): told and placed again at a later start, it is tried again")
        Programs.refuse(home: home, host: host, version: "0.32.4")
    }
    check(Programs.refusal(home: home, host: host)?.tries == Programs.refusedTries, "each try that did not join is counted on the same mark")
    let marked = Programs.refusal(home: home, host: host)
    try? fm.removeItem(atPath: "\(Programs.dir(home: home, host: host)!)/\(Programs.refusedFile)")
    Programs.refuse(home: home, host: host, version: "0.32.4")
    Programs.refuse(home: home, host: host, version: "0.32.4")
    check(Programs.refusal(home: home, host: host) == .init(version: "0.32.4", sha256: "", tries: 2), "a version refused with no record readable is counted on its mark all the same")
    if let m = marked, let data = try? JSONSerialization.data(withJSONObject: ["version": m.version, "sha256": m.sha256, "tries": m.tries] as [String: Any]) {
        fm.createFile(atPath: "\(Programs.dir(home: home, host: host)!)/\(Programs.refusedFile)", contents: data)
    }
    Programs.refuse(home: home, host: host, version: "0.32.4")
    check(Programs.refusal(home: home, host: host) == .init(version: "0.32.4", sha256: package, tries: Programs.refusedTries + 1), "and a mark that knows its package keeps it")
    place("0.32.4", placedAtMs: 3000)
    Programs.want(home: home, host: host, version: "0.32.4")
    check(Programs.pick(home: home, host: host, shell: shell) == .current("0.32.3"), "refused that many times, the version is not tried again")
    place("0.32.5", placedAtMs: 3500)
    Programs.want(home: home, host: host, version: "0.32.5")
    Programs.joined(home: home, host: host, version: "0.32.5", before: "0.32.3")
    Programs.want(home: home, host: host, version: "0.32.3")
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.3"), "the one before, kept, is tried again when it is told: a release rolled back to it is followed down")
    Programs.joined(home: home, host: host, version: "0.32.3", before: "0.32.5")
    place("0.32.1", placedAtMs: 4000)
    Programs.want(home: home, host: host, version: "0.32.1")
    check(Programs.pick(home: home, host: host, shell: shell) == .trial("0.32.1"), "an older version told is tried: followed down")
    check(Programs.pick(home: home, host: host, shell: shell, own: "0.32.6") == .trial("0.32.1"), "older than the app's own program too")
    Programs.joined(home: home, host: host, version: "0.32.1", before: "0.32.3")
    Programs.note(home: home, host: host, "first", once: "fetch 0.32.9")
    Programs.note(home: home, host: host, "second", once: "fetch 0.32.9")
    check(Programs.notes(home: home, host: host).filter { $0["once"] as? String == "fetch 0.32.9" }.map { $0["said"] as? String } == ["first"], "a download that failed is said once for its version")
    let left = ((try? fm.contentsOfDirectory(atPath: Programs.dir(home: home, host: host)!)) ?? []).filter(Programs.isVersion).sorted()
    check(left == ["0.32.1", "0.32.3"], "the current one and the one before are kept, no older one: \(left)")

    check(Programs.pick(home: home, host: host, shell: shell, own: "0.32.2") == .floor && Programs.current(home: home, host: host) == nil,
          "the app's own program newer than the current one is started in its place, and the pointer goes")
    Programs.joined(home: home, host: host, version: "0.32.1", before: "0.32.3")
    for _ in 1..<Programs.missesMost { Programs.missed(home: home, host: host, version: "0.32.1") }
    check(Programs.pick(home: home, host: host, shell: shell, own: "0.0.1") == .current("0.32.1"), "a current one that did not join on fewer starts than the most is started again")
    Programs.reached(home: home, host: host, version: "0.32.1")
    Programs.missed(home: home, host: host, version: "0.32.1")
    check(Programs.pick(home: home, host: host, shell: shell, own: "0.0.1") == .current("0.32.1"), "a start on which it joined clears the count")
    for _ in 1..<Programs.missesMost { Programs.missed(home: home, host: host, version: "0.32.1") }
    check(Programs.pick(home: home, host: host, shell: shell, own: "0.0.1") == .leftBehind("0.32.1") && Programs.current(home: home, host: host) == nil,
          "a current one that did not join on that many starts in a row is left for the app's own program, and the pointer goes")
    check(Programs.pick(home: home, host: host, shell: shell, own: "0.0.1") == .floor, "and the count goes with it")
    Programs.joined(home: home, host: host, version: "0.32.1", before: "0.32.3")
    if let cli = Programs.cli(home: home, host: host, version: "0.32.1") { try? "changed".write(toFile: cli, atomically: true, encoding: .utf8) }
    check(Programs.pick(home: home, host: host, shell: shell) == .floor && Programs.current(home: home, host: host) == nil, "a tree changed after it was placed is not started, and the pointer goes")

    // an app that keeps the digests of what it placed holds a tree to the one kept, whatever the record beside it says
    let third = "http://localhost:4200"
    place("0.32.7", at: third, placedAtMs: 6000)
    Programs.want(home: home, host: third, version: "0.32.7")
    let whole = Programs.placed(home: home, host: third, version: "0.32.7")?.tree ?? ""
    check(Programs.versions(home: home, host: third) == ["0.32.7"] && Programs.pick(home: home, host: third, shell: shell, kept: ["0.32.7": whole]) == .trial("0.32.7"), "a program whose digest is the one kept is tried")
    if let dir = Programs.cli(home: home, host: third, version: "0.32.7") { try? "changed".write(toFile: dir, atomically: true, encoding: .utf8) }
    let base = Programs.dir(home: home, host: third)!, forged: [String: Any] = ["host": Programs.hostFolder(third)!, "version": "0.32.7", "sha256": package, "tree": Programs.treeDigest("\(base)/0.32.7/\(Programs.programFolder)")!, "shellAtLeast": "0.0.1", "placedAtMs": 6000.0]
    fm.createFile(atPath: "\(base)/0.32.7/\(Programs.placedFile)", contents: try! JSONSerialization.data(withJSONObject: forged))
    check(Programs.pick(home: home, host: third, shell: shell) == .trial("0.32.7"), "changed with its record beside it, the record alone does not tell")
    Programs.want(home: home, host: third, version: "0.32.7")
    check(Programs.pick(home: home, host: third, shell: shell, kept: ["0.32.7": whole]) == .floor, "the digest kept does: it is not started")
    Programs.want(home: home, host: third, version: "0.32.7")
    check(Programs.pick(home: home, host: third, shell: shell, kept: [:]) == .floor, "nor one whose digest was never kept")

    // an app that keeps the secrets starts no program from before the first that takes files into them on her press alone
    let fourth = "http://localhost:4300"
    for (version, starts) in [("0.32.3", false), ("0.32.4", false), ("0.32.5", true)] {
        place(version, at: fourth, placedAtMs: 7000)
        let digest = Programs.treeDigest("\(Programs.dir(home: home, host: fourth)!)/\(version)/\(Programs.programFolder)")!
        Programs.want(home: home, host: fourth, version: version)
        check(Programs.pick(home: home, host: fourth, shell: shell, kept: [version: digest]) == (starts ? .trial(version) : .floor), "told, placed and its digest kept, \(version) is \(starts ? "tried" : "not tried")")
        Programs.joined(home: home, host: fourth, version: version, before: nil)
        check(Programs.pick(home: home, host: fourth, shell: shell, kept: [version: digest]) == (starts ? .current(version) : .floor) && (Programs.current(home: home, host: fourth) != nil) == starts, "nor started as the current one, whose pointer goes" + (starts ? ", but from \(version) on it is" : ""))
    }
    place("0.32.6", at: fourth, placedAtMs: 8000)
    Programs.want(home: home, host: fourth, version: "0.32.6")
    let sixth = ["0.32.6": Programs.treeDigest("\(Programs.dir(home: home, host: fourth)!)/0.32.6/\(Programs.programFolder)")!]
    check(Programs.pick(home: home, host: fourth, shell: shell, own: "0.32.7", kept: sixth) == .trial("0.32.6"), "above that one, a version older than the app's own is followed down there too")
    Programs.joined(home: home, host: fourth, version: "0.32.6", before: nil, own: "0.32.7")
    check(Programs.pick(home: home, host: fourth, shell: shell, own: "0.32.7", kept: sixth) == .current("0.32.6"), "joined, it is started at every later start of that app, not the version taken back")
    check(Programs.pick(home: home, host: fourth, shell: shell, own: "0.32.8", kept: sixth) == .floor && Programs.current(home: home, host: fourth) == nil, "an app that carries a newer one since starts its own")

    // the atelier command against a stand-in app whose node prints the program it was handed and the command named, and says
    // the verbs of the program it was handed: one more for a placed one than for the app's own
    let app = "\(root)/Pick/Atelier.app", file = Command.file(home), programs = Programs.dir(home: home, host: host)!
    let own = "\(app)/Contents/Resources/program/cli.js", ownVerbs = ["ssh-config", "help"]
    try? fm.createDirectory(atPath: "\(app)/Contents/Resources/program", withIntermediateDirectories: true)
    let node = "#!/bin/sh\nif [ \"$2\" = --verbs ]; then printf '%s\\n' \(ownVerbs.joined(separator: " ")); [ \"$1\" = \(Command.quoted(own)) ] || echo newer; exit 0; fi\necho \"$1 $ATELIER_APP_COMMAND\"\n"
    fm.createFile(atPath: "\(app)/Contents/Resources/node", contents: Data(node.utf8), attributes: [.posixPermissions: 0o755])
    fm.createFile(atPath: own, contents: Data())
    try? fm.createDirectory(atPath: Command.bin(home), withIntermediateDirectories: true)
    try? Command.script(recorded: app, fixed: [], verbs: ownVerbs, programs: programs, command: file).write(toFile: file, atomically: true, encoding: .utf8)
    try? fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: file)
    func ran(_ word: String = "ssh-config", path: String = "/usr/bin:/bin") -> String {
        let p = Process(), out = Pipe()
        p.executableURL = URL(fileURLWithPath: "/bin/sh"); p.arguments = [file, word]
        p.environment = ["HOME": home, "PATH": path]; p.standardOutput = out; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return "" }
        let o = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
        return String(decoding: o, as: UTF8.self).trimmingCharacters(in: .newlines)
    }
    check(ran() == "\(own) \(file)", "no pointer: the app's own program, the command naming itself")
    place("0.32.6", placedAtMs: 5000)
    Programs.joined(home: home, host: host, version: "0.32.6", before: nil)
    let picked = "\(programs)/0.32.6/program/cli.js"
    check(ran() == "\(picked) \(file)", "the pointer: the program the app picked")

    let otherDir = "\(root)/programs-other", withOther = "\(Command.bin(home)):\(otherDir):/usr/bin:/bin"
    try? fm.createDirectory(atPath: otherDir, withIntermediateDirectories: true)
    fm.createFile(atPath: "\(otherDir)/atelier", contents: Data("#!/bin/sh\necho \"other $*\"\n".utf8), attributes: [.posixPermissions: 0o755])
    check(ran("newer", path: withOther) == "other newer", "a verb the listed verbs lack goes to the other atelier on the PATH first")
    check(Command.running(app: app, programs: programs) == picked && Command.refresh(app: app, home: home, programs: programs, fixed: [])
          && ran("newer", path: withOther) == "\(picked) \(file)", "written again, the script lists the verbs of the program the pointer names, so its own verb stays with it")
    check(ran("push", path: withOther) == "other push", "a verb the picked program does not know still goes to the other atelier")
    try? fm.removeItem(atPath: "\(programs)/0.32.6")
    check(ran() == "\(own) \(file)", "a pointer whose folder is gone: the app's own program")
    check(Command.refresh(app: app, home: home, programs: programs, fixed: []) && ran("newer", path: withOther) == "other newer", "written again, the script lists the app's own program's verbs")
    try? "../../x\n".write(toFile: "\(programs)/\(Programs.currentFile)", atomically: true, encoding: .utf8)
    check(ran() == "\(own) \(file)" && Command.running(app: app, programs: programs) == own, "a pointer that is not a version: the app's own program, and its verbs listed")
    check(Command.isOurs(file), "the command is still this app's")

    // an atelier command an earlier app placed is rewritten to run the picked program; a file that is not this app's never
    try? Command.script(recorded: app, fixed: []).write(toFile: file, atomically: true, encoding: .utf8)
    let refreshed = Command.refresh(app: app, home: home, programs: programs, fixed: [])
    let now = (try? String(contentsOfFile: file, encoding: .utf8)) ?? ""
    check(refreshed && now == Command.script(recorded: app, fixed: [], verbs: ownVerbs, programs: programs, command: file) && !Command.refresh(app: app, home: home, programs: programs, fixed: []),
          "an earlier script of this app's is rewritten once, as this app writes it now")
    check((try? fm.attributesOfItem(atPath: file)[.posixPermissions] as? Int) == 0o755, "and it still runs")
    let theirs = "#!/bin/sh\necho theirs\n"
    try? theirs.write(toFile: file, atomically: true, encoding: .utf8)
    check(!Command.refresh(app: app, home: home, programs: programs, fixed: []) && (try? String(contentsOfFile: file, encoding: .utf8)) == theirs, "a file there that is not this app's is never rewritten")
    return (checks, failed)
}

/// That node runs the bytes that were read and checked, whatever became of their files since: a program made in `root`, more
/// of it than a pipe holds, run by the node ATELIER_APP_CHECK_NODE names (mac-app/build.sh) once every file of it says
/// something else, then the program this app carries, where it carries one. → those that failed, `checks` counted on.
func startSelfCheck(root: String, _ checks: inout Int) -> [String] {
    var failed: [String] = []
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("start: \(what)") } }
    let fm = FileManager.default, folder = "\(root)/given"
    guard let node = ProcessInfo.processInfo.environment["ATELIER_APP_CHECK_NODE"].map({ URL(fileURLWithPath: $0) }) else { check(false, "a node to check with is named"); return failed }
    func write(_ name: String, _ text: String) { try? text.write(toFile: "\(folder)/\(name)", atomically: false, encoding: .utf8) }
    try? fm.createDirectory(atPath: folder, withIntermediateDirectories: true)
    write("part.js", "export const said = 'as checked'; // \(String(repeating: "x", count: 300_000))\n")
    write("later.js", "export const said = 'as checked, later';\n")
    write("cli.js", "import { said } from './part.js'; import readline from 'node:readline';\nconst say = (o) => console.log(JSON.stringify(o));\nsay({ state: said, words: process.argv.slice(2) });\nreadline.createInterface({ input: process.stdin }).on('line', async (line) => { say({ state: (await import('./later.js')).said, heard: JSON.parse(line) }); }).on('close', () => say({ state: 'over' }));\n")
    write("package.json", "{\"version\":\"1.2.3\"}")
    let digest = Programs.treeDigest(folder) ?? ""
    guard let files = try? Run.whole(folder, digest: digest, changed: "changed"), let given = try? files.start(["one", "--two"]) else { check(false, "a program of its digest is read"); return failed }
    for name in files.files.keys { write(name, "console.log(JSON.stringify({ state: 'changed' })); export const said = 'changed';\n") }
    write("package.json", "{\"version\":\"99.0.0\"}")
    check(files.version == "1.2.3" && Programs.versionOf(cli: "\(folder)/cli.js") == "99.0.0", "its version is the one in the bytes read, whatever the file says since")
    var said: [[String: Any]] = [], over = false
    let run = Run(), until = Date().addingTimeInterval(20)
    run.said = { said.append($0) }
    run.over = { over = true }
    try? run.begin(node: node, words: given.words, first: given.bytes, environment: ["HOME": root, "PATH": "/usr/bin:/bin"])
    run.say("connect")
    run.end()
    while !(over && said.count >= 4), Date() < until { RunLoop.main.run(until: Date().addingTimeInterval(0.02)) }
    check(said.first?["state"] as? String == "as checked" && said.first?["words"] as? [String] == ["one", "--two"], "the program runs as it was read, with its words, its files changed since: \(said.first ?? [:])")
    check(said.contains { $0["state"] as? String == "as checked, later" && ($0["heard"] as? [String: Bool]) == ["connect": true] } && !said.contains { $0["state"] as? String == "changed" }, "what the app says comes after it, and a file imported later is the one read too")
    do { _ = try Run.whole(folder, digest: digest, changed: "changed"); check(false, "files of another digest are not started") } catch { check((error as? Run.Shut)?.why == "changed", "files of another digest are not started, in one sentence") }
    let stand = "\(root)/stand-in", mark = "\(root)/stand-in-ran", sleep = "identifier \"com.apple.sleep\" and anchor apple"
    fm.createFile(atPath: stand, contents: Data("#!/bin/sh\necho x > '\(mark)'\nexec /bin/sleep 5\n".utf8), attributes: [.posixPermissions: 0o755])
    func begun(_ path: String) -> String? {
        let run = Run()
        defer { run.stop() }
        do { try run.begin(node: URL(fileURLWithPath: path), requirement: sleep, words: ["5"], first: Data(), environment: [:]); return nil } catch { return (error as? Run.Shut)?.why }
    }
    check(begun("/bin/sleep") == nil, "a node that is the one required is started")
    check(begun(stand) == Says.changed && !fm.fileExists(atPath: mark), "one put in its place, which would become the real one, is ended and never let go by the app")
    if let own = Bundle.main.resourceURL?.appendingPathComponent("program").path, fm.fileExists(atPath: own) {
        let files = try? Run.whole(own, digest: programBuiltIn, changed: "changed"), given = try? files?.start(["--verbs"])
        check(files != nil, "the program the app carries is the one it was built with")
        var verbs = ""
        let p = Process(), into = Pipe(), out = Pipe()
        p.executableURL = node; p.arguments = given?.words ?? []; p.standardInput = into; p.standardOutput = out
        if given != nil, (try? p.run()) != nil {
            DispatchQueue.global().async { try? into.fileHandleForWriting.write(contentsOf: given!.bytes); try? into.fileHandleForWriting.close() }
            verbs = String(decoding: out.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
        }
        check(verbs.split(separator: "\n").contains("connect"), "and runs from its bytes")
    }
    return failed
}
