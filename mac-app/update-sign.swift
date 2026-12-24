// Signs the list of versions by the update key of this Mac's Secure Enclave, or by the spare where its file is named, and
// answers for the tool of mac-app/update.sh.
import Foundation
import LocalAuthentication

struct UpdateTool {
    let enclave: KeyHolder
    /// The file of public halves an app is built with, and the folder of the tree, in which no private half is ever written.
    let keys: String, tree: String
    var home = NSHomeDirectory()
    var fm: FileManager { .default }

    static let usage = "usage: mac-app/update.sh new | spare <file> | ready [--spare <file>] | sign <list> <signed> [--spare <file>]"
    /// Where the enclave's handle of the update key is kept.
    var handle: String { "\(home)/Library/Application Support/Atelier release/update-key" }

    func run(_ words: [String]) -> Int32 {
        do {
            var words = words, spare: String?
            if let at = words.firstIndex(of: "--spare"), at + 1 < words.count { spare = words[at + 1]; words.removeSubrange(at...(at + 1)) }
            switch (words.first, words.count) {
            case ("new", 1) where spare == nil: try new()
            case ("spare", 2) where spare == nil: try putAway(words[1])
            case ("ready", 1): let (key, _, _) = try signer(spare); print("a list of versions can be signed here by the \(key.kept.rawValue) key \(key.id)")
            case ("sign", 3): try sign(words[1], words[2], spare)
            default: throw Stop(UpdateTool.usage)
            }
            return 0
        } catch {
            FileHandle.standardError.write(Data("\(UpdateTool.why(error))\n".utf8))
            return 1
        }
    }

    static func why(_ error: Error) -> String {
        if let stop = error as? Stop { return stop.why }
        if let code = (error as? LAError)?.code, [.userCancel, .appCancel, .systemCancel].contains(code) { return "nothing was signed: the question for your finger or password was closed" }
        return "nothing was signed: \(error.localizedDescription)"
    }

    private func new() throws {
        guard !fm.fileExists(atPath: handle) else { throw Stop("this Mac has an update key already (\(handle)), and it is never replaced") }
        try fm.createDirectory(atPath: (handle as NSString).deletingLastPathComponent, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        print("macOS now asks for your finger, or this Mac's password, once: it proves the new key.")
        let key = try make(by: enclave, at: handle)
        print("""
        The update key is made: \(key.id).
          Its private half is in this Mac's Secure Enclave and never leaves it. macOS asks for you at every signature.
          The enclave's own handle of it is \(handle). It is of no use on another Mac, and without it the key is lost.
          Its public half is the new last line of \(keys).
        Now:
          1. Make the spare, for the day this Mac is gone: mac-app/update.sh spare <a file on a stick>
          2. Commit \(keys). Every app built from then on believes a list signed by these keys, and by no other.
        """)
    }

    private func putAway(_ path: String) throws {
        let folder = URL(fileURLWithPath: path).deletingLastPathComponent().resolvingSymlinksInPath().path
        let own = URL(fileURLWithPath: tree).resolvingSymlinksInPath().path
        guard folder != own, !folder.hasPrefix(own + "/") else { throw Stop("the spare key is never written in the repository's own folder: name a file outside it") }
        let key = try make(by: SpareHolder(), at: path)
        print("""
        The spare key is made: \(key.id).
          The key itself is in \(path). Whoever has that file can sign a list of versions.
          Its public half is the new last line of \(keys).
        Now:
          1. Keep that file on a stick, or its words on paper, away from this Mac, and leave no copy here.
          2. Commit \(keys).
        """)
    }

    /// The key a list is signed by here, found among those an app is built with.
    private func signer(_ spare: String?) throws -> (UpdateKey, KeyHolder, Data) {
        guard let known = (try? String(contentsOfFile: keys, encoding: .utf8)).flatMap(UpdateKey.read) else { throw Stop("\(keys) could not be read, or a line of it is no key") }
        let holder: KeyHolder = spare == nil ? enclave : SpareHolder(), path = spare ?? handle
        guard let kept = fm.contents(atPath: path) else { throw Stop(spare == nil ? "this Mac has no update key: \(path) is not there. Make one with mac-app/update.sh new, or name the spare's file" : "there is no spare key at \(path)") }
        guard let key = UpdateKey(holder.kept, try holder.half(kept)), known.contains(key) else { throw Stop("the \(holder.kept.rawValue) key here is not one of \(keys), so no app would believe it") }
        return (key, holder, kept)
    }

    private struct Named: Decodable { let version: String }

    private func sign(_ from: String, _ to: String, _ spare: String?) throws {
        guard let list = fm.contents(atPath: from), let version = (try? JSONDecoder().decode(Named.self, from: list))?.version,
              version.range(of: "^[0-9]+\\.[0-9]+\\.[0-9]+$", options: .regularExpression) != nil else { throw Stop("\(from) is no list of versions") }
        let (key, holder, kept) = try signer(spare)
        let signed = SignedList.write(list, by: key, try holder.sign(SignedList.words(list), by: kept, saying: "sign the list that offers Atelier \(version) to every Mac that has it"))
        guard (try? SignedList.open(signed, keys: [key]))?.list == list else { throw Stop("the signature made does not hold") }
        try signed.write(to: URL(fileURLWithPath: to), options: .atomic)
        print("signed the list of versions for \(version) by the \(key.kept.rawValue) key \(key.id)")
    }
}
