// Who may name a newer Atelier: the holders of the update keys whose public halves the app was built with
// (mac-app/update.keys), and how a list of versions carries the signature of one. Read by the app (AppUpdate.swift) and by
// the tool that signs (mac-app/update.sh), so both know one shape.
import CryptoKit
import Foundation

/// The public half of an update key. Every key is P-256, the one curve the Secure Enclave makes keys of, the spare too: a
/// signature is checked one way, and which key made it is told by the key's id, never by the signature.
struct UpdateKey: Equatable {
    /// Where its private half is: in the release Mac's Secure Enclave, or in the file put away as the spare.
    enum Kept: String { case enclave, spare }
    let kept: Kept, half: Data

    init?(_ kept: Kept, _ half: Data) {
        guard (try? P256.Signing.PublicKey(rawRepresentation: half)) != nil else { return nil }
        self.kept = kept; self.half = half
    }

    /// A line of update.keys; nil for one that is no key.
    init?(line: String) {
        let words = line.components(separatedBy: " ")
        guard words.count == 2, let kept = Kept(rawValue: words[0]), let half = Data(base64Encoded: words[1]) else { return nil }
        self.init(kept, half)
    }

    var line: String { "\(kept.rawValue) \(half.base64EncodedString())" }
    /// The key's name in a list and to a person: the first 16 letters of its digest.
    var id: String { SHA256.hash(data: half).prefix(8).map { String(format: "%02x", $0) }.joined() }

    /// The keys of a file of them; nil where a line is neither a key, a comment nor empty.
    static func read(_ text: String) -> [UpdateKey]? {
        let lines = text.components(separatedBy: "\n").filter { !$0.isEmpty && !$0.hasPrefix("#") }
        let keys = lines.compactMap(UpdateKey.init(line:))
        return keys.count == lines.count ? keys : nil
    }

    func signed(_ list: Data, _ signature: Data) -> Bool {
        guard let key = try? P256.Signing.PublicKey(rawRepresentation: half), let given = try? P256.Signing.ECDSASignature(rawRepresentation: signature) else { return false }
        return key.isValidSignature(given, for: SignedList.words(list))
    }
}

/// A list of versions as it is published: the id of the key and its signature on the first line, then the list, every byte
/// of which is signed.
enum SignedList {
    /// The most bytes one may have.
    static let most = 64 * 1024

    /// What is signed for `list`: its bytes after a word of what they are, so nothing signed for another use is ever a list.
    static func words(_ list: Data) -> Data { Data("atelier-app-update 1\n".utf8) + list }

    static func write(_ list: Data, by key: UpdateKey, _ signature: Data) -> Data {
        Data("\(key.id) \(signature.base64EncodedString())\n".utf8) + list
    }

    /// The list in `file`, once one of `keys` is found to have signed every byte of it: nothing of it is read before.
    static func open(_ file: Data, keys: [UpdateKey]) throws -> (list: Data, by: UpdateKey) {
        guard !keys.isEmpty else { throw UpdateRefused.noKeys }
        guard file.count <= most, let end = file.firstIndex(of: 0x0a), let first = String(data: file[..<end], encoding: .utf8) else { throw UpdateRefused.notSigned }
        let words = first.components(separatedBy: " ")
        guard words.count == 2, let signature = Data(base64Encoded: words[1]) else { throw UpdateRefused.notSigned }
        guard let key = keys.first(where: { $0.id == words[0] }) else { throw UpdateRefused.unknownKey }
        let list = Data(file[file.index(after: end)...])
        guard key.signed(list, signature) else { throw UpdateRefused.signature }
        return (list, key)
    }
}

/// Why a list of versions is not believed, or not for this app.
enum UpdateRefused: String, Error {
    case noKeys = "this app was built with no update key, so it believes no list"
    case notSigned = "it does not begin with a key and its signature"
    case unknownKey = "it names a key this app was not built with"
    case signature = "its signature does not hold for these bytes"
    case shape = "it is not the list of versions this app knows"
    case identifier = "it is for another app"
    case host = "it is for the apps of another host"
    case kind = "this app was built for no one kind of Mac processor, so it does not update itself"
    case notNewer = "its version is not newer than this app"
    case macOS = "its version needs a newer macOS"
    case tooOld = "this app is too old to update to it by itself"
}
