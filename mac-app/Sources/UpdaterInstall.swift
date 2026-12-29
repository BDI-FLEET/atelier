// A newer Atelier fetched, proved and put in the place of the one that runs. Nothing inside an app is ever written: the app
// is replaced whole, in one step, by a whole app that the list of versions named, Atelier's developer signed and Apple
// checked, never by an older one, and the one before lies beside it. All of it is done by the app itself as her: where that
// needs an administrator it is not done.
import CryptoKit
import Foundation

/// What a whole app says of itself in its own signature, once that signature held.
struct AppProof: Equatable {
    let identifier: String, version: String, host: String
    /// The digest its signature gives this very app: another for every build.
    let mark: String

    /// Why an app is not taken, in words of no address or path.
    enum Refused: String, Error {
        case signature = "it is not signed by Atelier's developer and checked by Apple"
        case node = "the node it carries is not Atelier's"
        case unread = "its signature does not say what it is"
        case assessed = "macOS does not accept it"
        case notNamed = "it is not the version the list named"
        case notNewer = "it is not newer than this one"
        case host = "it is built for another host"
        case size = "its file is not as large as the list says"
        case sha256 = "its file is not the one the list names"
        case packed = "its file holds anything but one whole app"
        case changed = "it changed since it was fetched"
        case place = "the app in its place is not the one that runs"
        case starts = "it did not start on this Mac"
        /// Whether it is the file fetched that is not the one named, which says nothing of the app.
        var ofTheFetch: Bool { self == .size || self == .sha256 }
    }
    /// macOS did not come to its word on an app.
    struct Unsure: Error {}

    /// The app at `path`, where it is whole, every file and all code of every kind of processor in it as it was signed, it
    /// meets `requirement` and its node `node`, and macOS would open it (`assessed`).
    static func of(_ path: String, requirement: String, node: String, assessed: (String) throws -> Bool) throws -> AppProof {
        var code: SecStaticCode?, info: CFDictionary?
        guard SecStaticCodeCreateWithPath(URL(fileURLWithPath: path) as CFURL, [], &code) == errSecSuccess, let code, Signature.holds(requirement, code) else { throw Refused.signature }
        guard Signature.holds(node, file: "\(path)/Contents/Resources/node") else { throw Refused.node }
        guard SecCodeCopySigningInformation(code, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess, let all = info as? [CFString: Any], let plist = all[kSecCodeInfoPList] as? [String: Any],
              let identifier = all[kSecCodeInfoIdentifier] as? String, let unique = all[kSecCodeInfoUnique] as? Data, let version = plist["CFBundleShortVersionString"] as? String, plist["CFBundleIdentifier"] as? String == identifier else { throw Refused.unread }
        guard try assessed(path) else { throw Refused.assessed }
        return AppProof(identifier: identifier, version: version, host: plist["AtelierHost"] as? String ?? "", mark: unique.map { String(format: "%02x", $0) }.joined())
    }
    /// An app `team` released: signed by its Developer ID, checked by Apple, and taken by Gatekeeper.
    static func released(_ path: String, team: String) throws -> AppProof {
        try of(path, requirement: Signature.notarized(team: team), node: Signature.node(team: team)) {
            // spctl(8): 0 taken, 3 refused, anything else a fault of its own
            switch Command.ran("/usr/sbin/spctl", ["--assess", "--type", "execute", $0], env: [:], wait: 60)?.status {
            case 0?: return true
            case 3?: return false
            default: throw Unsure()
            }
        }
    }
    /// The digest the signature of the app this process runs gives it, looked at as it starts.
    static func running() -> String? {
        var info: CFDictionary?
        guard let own = Signature.own(), SecCodeCopySigningInformation(own, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess else { return nil }
        return ((info as? [CFString: Any])?[kSecCodeInfoUnique] as? Data)?.map { String(format: "%02x", $0) }.joined()
    }
}

extension Signature {
    /// The requirement of an app of `team` that Apple's notary checked.
    static func notarized(team: String) -> String { developerID(app, team: team) + " and notarized" }
}

/// The app in its place and the folder beside it, `.Atelier-update`, hers alone, where a newer one is fetched to and the one
/// before is kept, each in a folder of its own there.
struct Installer {
    /// Where the app lies, its version, host and mark, all of the app that runs.
    let app: String, version: String, host: String, mark: String
    let proves: (String) throws -> AppProof
    /// Whether the app at a path, of that version, starts on this Mac.
    var starts: (String, String) -> Bool = { Installer.starts($0, $1) }
    /// `url` fetched, at most as many bytes, handed on as they come.
    var fetch: (URL, Int, @escaping (Data) throws -> Void) throws -> Void = { try Fetch.run($0, most: $1, idle: 60, within: 3600, take: $2) }

    struct Failed: Error { let what: String, errno: Int32; init(_ what: String) { self.what = what; errno = Darwin.errno } }
    /// An app put in place that is not to stay there could not be exchanged back: both apps are kept where they lie then.
    struct Stuck: Error {}
    static let named = "Atelier.app", folderName = ".Atelier-update", inside = "app"
    private var apps: String { (app as NSString).deletingLastPathComponent }
    /// The folder beside the app, and an app in the folder `folder` of it.
    var beside: String { "\(apps)/\(Installer.folderName)" }
    func at(_ folder: String) -> String { "\(beside)/\(folder)/\(Installer.inside)/\(Installer.named)" }

    /// `path` opened as a folder, no link in any part of it.
    private static func open(_ path: String) throws -> Int32 {
        let f = Darwin.open(path, O_RDONLY | O_DIRECTORY | O_CLOEXEC | O_NOFOLLOW_ANY)
        guard f >= 0 else { throw Failed("a folder could not be opened") }
        return f
    }
    /// The folder beside the app opened, made where it is not there: refused where it is not hers alone.
    private func opened() throws -> Int32 {
        if mkdir(beside, 0o700) != 0, errno != EEXIST { throw Failed("the folder beside the app could not be made") }
        let f = try Installer.open(beside)
        var s = stat()
        guard fstat(f, &s) == 0, s.st_uid == getuid(), s.st_mode & 0o077 == 0 else { close(f); throw Failed("the folder beside the app is not hers alone") }
        return f
    }

    /// The version of `list` for this kind of Mac, `file` of it at `from`, fetched into a new folder, unpacked and proved: →
    /// that folder and the app's mark. Whatever does not hold leaves nothing there.
    func stage(_ list: AppUpdate.List, _ file: AppUpdate.List.File, from: URL) throws -> (folder: String, mark: String) {
        let folder = (0..<8).map { _ in String(format: "%02x", UInt8.random(in: 0...255)) }.joined(), at = "\(beside)/\(folder)", zip = "\(at)/\(file.file)"
        let into = try opened()
        defer { close(into) }
        guard mkdirat(into, folder, 0o700) == 0 else { throw Failed("a folder for the newer app could not be made") }
        do {
            try take(from, zip, file)
            guard Command.ran("/usr/bin/ditto", ["-x", "-k", zip, "\(at)/\(Installer.inside)"], env: [:], wait: 600)?.status == 0 else { throw AppProof.Refused.packed }
            unlink(zip)
            let proof = try proved(folder, version: list.version)
            return (folder, proof.mark)
        } catch { drop(folder); throw error }
    }
    /// The file at `from` written to `zip`, its bytes of the size and the digest `file` says as they came.
    private func take(_ from: URL, _ zip: String, _ file: AppUpdate.List.File) throws {
        let to = Darwin.open(zip, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0o600)
        guard to >= 0 else { throw Failed("the file could not be made") }
        let handle = FileHandle(fileDescriptor: to, closeOnDealloc: true)
        var sum = SHA256(), had = 0
        do { try fetch(from, file.bytes) { sum.update(data: $0); had += $0.count; try handle.write(contentsOf: $0) } } catch Fetch.Failed.tooLarge { throw AppProof.Refused.size }
        try handle.close()
        guard had == file.bytes else { throw AppProof.Refused.size }
        guard sum.finalize().map({ String(format: "%02x", $0) }).joined() == file.sha256 else { throw AppProof.Refused.sha256 }
    }

    /// The app in `folder`, held to every rule of one that may take this one's place: alone there, plain files and folders,
    /// proved, `version` and strictly newer than this one, for this one's host.
    func proved(_ folder: String, version: String) throws -> AppProof {
        guard (try? FileManager.default.contentsOfDirectory(atPath: "\(beside)/\(folder)/\(Installer.inside)")) == [Installer.named], Installer.plain(at(folder)) else { throw AppProof.Refused.packed }
        let proof = try proves(at(folder))
        guard proof.version == version, proof.identifier == Signature.app else { throw AppProof.Refused.notNamed }
        guard Programs.olderThan(self.version, proof.version) else { throw AppProof.Refused.notNewer }
        guard proof.host == host else { throw AppProof.Refused.host }
        return proof
    }
    /// Whether the folder `at` holds folders and files alone, each file under one name and none that would run as another.
    static func plain(_ at: String) -> Bool {
        var s = stat()
        guard lstat(at, &s) == 0, s.st_uid == getuid(), s.st_mode & (S_ISUID | S_ISGID) == 0 else { return false }
        if s.st_mode & S_IFMT == S_IFREG { return s.st_nlink == 1 }
        guard s.st_mode & S_IFMT == S_IFDIR, let names = try? FileManager.default.contentsOfDirectory(atPath: at) else { return false }
        return names.allSatisfy { plain("\(at)/\($0)") }
    }

    /// The app in `folder`, proved once more and still the one of `mark`, put in the place of the one that runs, which then
    /// lies in `folder`. Proved again where it lies then, and started there once for itself alone: where it does not hold or
    /// does not start, the two are exchanged back.
    func install(_ folder: String, version: String, mark: String) throws {
        guard try proves(app).mark == self.mark else { throw AppProof.Refused.place }
        let proof = try proved(folder, version: version)
        guard proof.mark == mark else { throw AppProof.Refused.changed }
        try exchange(folder)
        do {
            guard try proves(app) == proof else { throw AppProof.Refused.changed }
            guard starts(app, version) else { throw AppProof.Refused.starts }
        } catch { throw undone(folder, error) }
    }
    /// The two exchanged back for `why`: → what is thrown then.
    private func undone(_ folder: String, _ why: Error) -> Error { do { try exchange(folder); return why } catch { return Stuck() } }
    /// The variable that has an app start for itself alone, connect to nothing and end, and the word it is asked by and says.
    static let startsVariable = "ATELIER_APP_STARTS", startsWord = "starts"
    /// Whether the app at `app` starts and says so of `version`, within `wait` seconds.
    static func starts(_ app: String, _ version: String, wait: TimeInterval = 60) -> Bool {
        let said = Command.ran("\(app)/Contents/MacOS/Atelier", [startsWord, version], env: [startsVariable: "1"], wait: wait)
        return said?.status == 0 && said?.out == "\(startsWord) \(version)\n"
    }

    /// The app kept in `folder`, held to be the very one that ran `before`, which alone may be put back: an older one that
    /// Atelier's developer once signed is not.
    @discardableResult func before(_ folder: String, _ before: UpdaterKept.Held.Before) throws -> AppProof {
        let proof = try proves(at(folder))
        guard proof.version == before.version, proof.mark == before.mark, proof.identifier == Signature.app else { throw AppProof.Refused.changed }
        return proof
    }
    /// The app kept in `folder` put in its place again, the newer one then in `folder`; exchanged back where it does not hold there.
    func goBack(_ folder: String, to before: UpdaterKept.Held.Before) throws {
        let proof = try self.before(folder, before)
        try exchange(folder)
        do { guard try proves(app) == proof else { throw AppProof.Refused.changed } } catch { throw undone(folder, error) }
    }
    /// The app in its place and the one in `folder` exchanged in one step, each found through a folder opened with no link.
    func exchange(_ folder: String) throws {
        let ours = try Installer.open(apps)
        defer { close(ours) }
        let other = try Installer.open("\(beside)/\(folder)/\(Installer.inside)")
        defer { close(other) }
        for f in [ours, other] {
            var s = stat()
            guard fstatat(f, Installer.named, &s, AT_SYMLINK_NOFOLLOW) == 0, s.st_mode & S_IFMT == S_IFDIR, s.st_uid == getuid() else { throw Failed("an app to exchange is not there as a folder of hers") }
        }
        guard renameatx_np(other, Installer.named, ours, Installer.named, UInt32(RENAME_SWAP)) == 0 else { throw Failed("the two apps could not be exchanged") }
    }

    /// The folder `folder` beside the app taken away.
    func drop(_ folder: String) { sweep(only: { $0 == folder }) }
    /// Every folder beside the app but `keep` taken away, and the one that holds them once it is empty; nothing where that
    /// one is not hers alone or is reached through a link.
    func sweep(keep: String? = nil) { sweep(only: { $0 != keep }) }
    private func sweep(only: (String) -> Bool) {
        guard access(beside, F_OK) == 0, let f = try? opened() else { return }
        for name in Installer.names(f) where only(name) { Installer.remove(name, in: f) }
        close(f)
        guard let over = try? Installer.open(apps) else { return }
        unlinkat(over, Installer.folderName, AT_REMOVEDIR)
        close(over)
    }
    /// What lies in the folder opened as `f`.
    private static func names(_ f: Int32) -> [String] {
        let own = openat(f, ".", O_RDONLY | O_DIRECTORY | O_CLOEXEC)
        guard own >= 0 else { return [] }
        guard let all = fdopendir(own) else { close(own); return [] }
        defer { closedir(all) }
        var found: [String] = []
        while let one = readdir(all) {
            let name = withUnsafePointer(to: &one.pointee.d_name) { $0.withMemoryRebound(to: CChar.self, capacity: Int(one.pointee.d_namlen) + 1) { String(cString: $0) } }
            if name != ".", name != ".." { found.append(name) }
        }
        return found
    }
    /// `name` in the folder opened as `f` taken away with all that is in it, every folder of it opened from the one above it: a
    /// link is taken away itself, and never followed.
    private static func remove(_ name: String, in f: Int32) {
        if unlinkat(f, name, 0) == 0 { return }
        let inner = openat(f, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
        guard inner >= 0 else { return }
        for one in names(inner) { remove(one, in: inner) }
        close(inner)
        unlinkat(f, name, AT_REMOVEDIR)
    }
}
