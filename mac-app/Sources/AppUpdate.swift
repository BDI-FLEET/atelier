// The list of versions that names the newest Atelier (atelier-app-update, written and signed by mac-app/release.sh), and
// the rules it is held to before anything follows from it. The app reads it by Updater.swift; a release has the app it
// publishes check the list beside it (ATELIER_APP_CHECK_UPDATE); the self-check holds the rules.
import CryptoKit
import Foundation

enum AppUpdate {
    /// The name of the list, in it and on a release.
    static let name = "atelier-app-update"

    /// What a signed list says. It names no address to fetch from: where a list and its files are is built into the app. `host`
    /// is the one its apps were built to connect to.
    struct List: Decodable {
        struct File: Decodable { let file: String, bytes: Int, sha256: String }
        let what: String, identifier: String, host: String, version: String, leastMacOS: String, updatesFrom: String, apple: File, intel: File

        static let fields: Set = ["what", "identifier", "host", "version", "leastMacOS", "updatesFrom", "apple", "intel"], fileFields: Set = ["file", "bytes", "sha256"]

        /// → nil for anything but these fields, all of them, each of its own form, and files of any name but the version's.
        init?(_ bytes: Data) {
            guard let o = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any], Set(o.keys) == List.fields,
                  ["apple", "intel"].allSatisfy({ (o[$0] as? [String: Any]).map { Set($0.keys) } == List.fileFields }),
                  let list = try? JSONDecoder().decode(List.self, from: bytes),
                  list.what == AppUpdate.name, list.host.range(of: "^https://[^\\s\"]+$", options: .regularExpression) != nil, Programs.isVersion(list.version), Programs.isVersion(list.updatesFrom), AppUpdate.system(list.leastMacOS) != nil,
                  [("apple", list.apple), ("intel", list.intel)].allSatisfy({ kind, f in
                      f.file == "Atelier-\(list.version)-\(kind).zip" && f.bytes > 0 && f.sha256.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil
                  }) else { return nil }
            self = list
        }
    }

    /// The app a list is held against.
    struct App { var identifier: String, host: String, version: String, kind: String, macOS: [Int] }

    /// A macOS version's three numbers, from two or three.
    static func system(_ v: String) -> [Int]? {
        guard v.range(of: "^[0-9]{1,3}(\\.[0-9]{1,3}){1,2}$", options: .regularExpression) != nil else { return nil }
        let n = v.split(separator: ".").compactMap { Int($0) }
        return n + Array(repeating: 0, count: 3 - n.count)
    }

    /// What `app` may update to by the list in `file`: the list and the file for its kind of Mac.
    static func offered(_ file: Data, keys: [UpdateKey], to app: App) throws -> (list: List, file: List.File, by: UpdateKey) {
        let signed = try SignedList.open(file, keys: keys)
        guard let list = List(signed.list), let least = system(list.leastMacOS) else { throw UpdateRefused.shape }
        guard list.identifier == app.identifier else { throw UpdateRefused.identifier }
        guard list.host == app.host else { throw UpdateRefused.host }
        guard let mine = ["apple": list.apple, "intel": list.intel][app.kind] else { throw UpdateRefused.kind }
        guard Programs.olderThan(app.version, list.version) else { throw UpdateRefused.notNewer }
        guard !app.macOS.lexicographicallyPrecedes(least) else { throw UpdateRefused.macOS }
        guard !Programs.olderThan(app.version, list.updatesFrom) else { throw UpdateRefused.tooOld }
        return (list, mine, signed.by)
    }

    /// The host this app was built to connect to, empty for one whose installer names it.
    static var builtFor: String { Bundle.main.object(forInfoDictionaryKey: "AtelierHost") as? String ?? "" }

    /// Whether the list at `path`, with the files it names beside it, is one an installed Atelier would update to this very
    /// app by, and its file one that Atelier would put in its own place, unpacked and proved here by the very steps it takes
    /// (Installer.stage), said in one line: what a release asks of the app it is about to publish. Only a trial's app may ask
    /// for one that no notary checked (ATELIER_APP_CHECK_UNNOTARIZED).
    static func releaseHolds(_ path: String) -> Bool {
        func no(_ why: String) -> Bool { print("the list of versions is refused by the app: \(why)"); return false }
        guard let keys = UpdateKey.read(updateKeysBuiltIn), let file = FileManager.default.contents(atPath: path) else { return no("the list, or the app's own keys, could not be read") }
        guard !updateRepository.isEmpty else { return no("the app was built with no repository to find a list in") }
        let v = ProcessInfo.processInfo.operatingSystemVersion
        do {
            // the oldest app the list says may update by it
            let from = try SignedList.open(file, keys: keys).list
            let app = App(identifier: Bundle.main.bundleIdentifier ?? "", host: builtFor, version: List(from)?.updatesFrom ?? "", kind: updateKindBuiltFor, macOS: [v.majorVersion, v.minorVersion, v.patchVersion])
            let (list, mine, by) = try offered(file, keys: keys, to: app)
            guard list.version == Programs.shellVersion else { return no("it names \(list.version), and this app is \(Programs.shellVersion)") }
            let beside = URL(fileURLWithPath: path).deletingLastPathComponent().appendingPathComponent(mine.file).path
            guard let zip = FileManager.default.contents(atPath: beside), zip.count == mine.bytes, Programs.sha256(zip) == mine.sha256 else { return no("\(mine.file) beside it is not the file it names") }
            let proves = updateTrialBuiltIn && ProcessInfo.processInfo.environment["ATELIER_APP_CHECK_UNNOTARIZED"] == "1"
                ? { try AppProof.of($0, requirement: "identifier \"\(Signature.app)\"", node: "always") { _ in true } } : { try AppProof.released($0, team: teamBuiltFor) }
            try installs(list, mine, zip, over: app.version, proves)
            print("the list of versions holds for \(mine.file): signed by the \(by.kept.rawValue) key \(by.id), looked for in \(updateRepository)")
            return true
        } catch let refused as UpdateRefused { return no(refused.rawValue) }
        catch let refused as AppProof.Refused { return no("the file it names is one no installed app would put in its place: \(refused.rawValue)") }
        catch is AppProof.Unsure { return no("macOS did not say in time whether it takes the app of the file it names: run this again") }
        catch { return no("\(error)") }
    }
    /// `zip`, the file `file` of `list`, taken by an installer of an app of version `version` and of this one's host, in a folder
    /// of the system's temporary one that is gone then.
    static func installs(_ list: List, _ file: List.File, _ zip: Data, over version: String, _ proves: @escaping (String) throws -> AppProof) throws {
        let at = FileManager.default.temporaryDirectory.appendingPathComponent("atelier-\(UUID().uuidString)").path
        try FileManager.default.createDirectory(atPath: at, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        defer { try? FileManager.default.removeItem(atPath: at) }
        guard let real = realpath(at, nil) else { throw Installer.Failed("a folder to look at the app in could not be made") }
        defer { free(real) }
        var installer = Installer(app: "\(String(cString: real))/\(Installer.named)", version: version, host: builtFor, mark: "", proves: proves)
        installer.fetch = { _, _, take in try take(zip) }
        _ = try installer.stage(list, file, from: URL(fileURLWithPath: at))
    }
}

/// The rules of a list of versions, checked with keys made for the check alone. → the number of checks and those that failed.
func updateSelfCheck() -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("update: \(what)") } }
    let release = P256.Signing.PrivateKey(), put = P256.Signing.PrivateKey(), other = P256.Signing.PrivateKey()
    guard let main = UpdateKey(.enclave, release.publicKey.rawRepresentation), let spare = UpdateKey(.spare, put.publicKey.rawRepresentation),
          let unknown = UpdateKey(.enclave, other.publicKey.rawRepresentation) else { check(false, "a key is made to check with"); return (checks, failed) }
    let keys = [main, spare], app = AppUpdate.App(identifier: "cloud.atelier.connect", host: "https://atelier.example.com", version: "1.2.3", kind: "apple", macOS: [14, 5, 0])
    func listed(_ change: (inout [String: Any]) -> Void = { _ in }) -> Data {
        func file(_ kind: String) -> [String: Any] { ["file": "Atelier-1.10.0-\(kind).zip", "bytes": 7, "sha256": Programs.sha256(Data(kind.utf8))] }
        var o: [String: Any] = ["what": AppUpdate.name, "identifier": app.identifier, "host": app.host, "version": "1.10.0", "leastMacOS": "13.0", "updatesFrom": "1.0.0", "apple": file("apple"), "intel": file("intel")]
        change(&o)
        return (try? JSONSerialization.data(withJSONObject: o)) ?? Data()
    }
    func signed(_ list: Data, by key: UpdateKey? = nil, with secret: P256.Signing.PrivateKey? = nil, over bytes: Data? = nil) -> Data {
        guard let s = try? (secret ?? release).signature(for: bytes ?? SignedList.words(list)) else { return Data() }
        return SignedList.write(list, by: key ?? main, s.rawRepresentation)
    }
    func refusal(_ file: Data, _ believed: [UpdateKey]? = nil, _ of: AppUpdate.App? = nil) -> UpdateRefused? {
        do { _ = try AppUpdate.offered(file, keys: believed ?? keys, to: of ?? app); return nil } catch { return error as? UpdateRefused }
    }
    func with(_ change: (inout AppUpdate.App) -> Void) -> AppUpdate.App { var a = app; change(&a); return a }

    let good = signed(listed())
    let taken = try? AppUpdate.offered(good, keys: keys, to: app)
    check(taken?.list.version == "1.10.0" && taken?.file.file == "Atelier-1.10.0-apple.zip" && taken?.by == main, "a list the release key signed is taken, with the file for this kind of Mac")
    check((try? AppUpdate.offered(good, keys: keys, to: with { $0.kind = "intel" }))?.file.file == "Atelier-1.10.0-intel.zip", "and for the other kind")
    check((try? AppUpdate.offered(signed(listed(), by: spare, with: put), keys: keys, to: app))?.by == spare, "one the spare key signed is taken, and told to be the spare's")

    check(refusal(good, []) == .noKeys, "an app built with no key believes no list")
    check(refusal(signed(listed(), by: unknown, with: other)) == .unknownKey, "a key this app was not built with is refused")
    check(refusal(signed(listed(), with: other)) == .signature, "another key's signature under a known key's name is refused")
    check(refusal(signed(listed(), by: spare)) == .signature, "one key's signature is not taken for the other's")
    check(refusal(signed(listed(), over: listed())) == .signature, "a signature of the same bytes for another use is refused")
    let end = good.firstIndex(of: 0x0a) ?? 0
    check([end + 1, end + (good.count - end) / 2, good.count - 1].allSatisfy { at in var b = good; b[at] ^= 1; return refusal(b) == .signature }, "one byte changed anywhere is refused, before anything of the list is read")
    check(refusal(good + Data("\n".utf8)) == .signature, "and one byte added")
    check(refusal(listed()) == .notSigned && refusal(Data()) == .notSigned && refusal(Data("\n".utf8) + listed()) == .notSigned, "a list with no signature is refused")
    check(refusal(signed(listed { $0["more"] = String(repeating: "a", count: SignedList.most) })) == .notSigned, "one too large is not looked at")

    check(refusal(signed(Data("not a list".utf8))) == .shape, "signed bytes that are no list are refused")
    check(refusal(signed(listed { $0["from"] = "https://atelier.example.com" })) == .shape, "a list with an address to fetch from, or any field not known, is refused")
    check(refusal(signed(listed { o in var f = o["apple"] as? [String: Any] ?? [:]; f["from"] = "https://atelier.example.com"; o["apple"] = f })) == .shape, "and in what it says of a file")
    check(AppUpdate.List.fields.allSatisfy { field in refusal(signed(listed { $0[field] = nil })) == .shape }, "a list that lacks a field is refused")
    check(["Atelier-1.9.0-apple.zip", "Atelier-1.10.0-intel.zip", "../Atelier-1.10.0-apple.zip"].allSatisfy { named in
        refusal(signed(listed { o in var f = o["apple"] as? [String: Any] ?? [:]; f["file"] = named; o["apple"] = f })) == .shape
    }, "a file of any name but this version's for this kind is refused")
    check(["1.10", "v1.10.0", "1.10.0-beta", ""].allSatisfy { v in refusal(signed(listed { $0["version"] = v })) == .shape }, "a version that is not three numbers is refused")

    check(refusal(signed(listed { $0["identifier"] = "cloud.atelier.other" })) == .identifier, "a list for another app is refused")
    check(refusal(good, nil, with { $0.host = "https://another.example.com" }) == .host && refusal(signed(listed { $0["host"] = "" })) == .shape, "and one for the apps of another host")
    check(refusal(good, nil, with { $0.version = "1.10.0" }) == .notNewer, "the version this app is, is no update")
    check(refusal(good, nil, with { $0.version = "1.10.1" }) == .notNewer && refusal(good, nil, with { $0.version = "2.0.0" }) == .notNewer, "an older version is refused, however well signed")
    check(refusal(good, nil, with { $0.version = "1.9.9" }) == nil, "versions are compared by their numbers")
    check(refusal(good, nil, with { $0.macOS = [12, 7, 6] }) == .macOS && refusal(good, nil, with { $0.macOS = [13, 0, 0] }) == nil, "a version that needs a newer macOS is refused")
    check(refusal(signed(listed { $0["updatesFrom"] = "1.2.4" })) == .tooOld && refusal(signed(listed { $0["updatesFrom"] = "1.2.3" })) == nil, "an app older than the list takes is told to be")
    check(refusal(good, nil, with { $0.kind = "" }) == .kind, "an app built for no one kind of Mac updates itself to nothing")

    check(UpdateKey.read("# a comment\n\n\(main.line)\n\(spare.line)\n") == keys && main.id != spare.id, "the keys are read from their lines")
    check(UpdateKey.read("\(main.line)\nspare AAAA\n") == nil && UpdateKey.read("other \(main.half.base64EncodedString())") == nil, "a line that is no key is no key to leave out")
    check(UpdateKey.read(updateKeysBuiltIn) != nil, "the keys this app was built with are whole")
    return (checks, failed)
}
