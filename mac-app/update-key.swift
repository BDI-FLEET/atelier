// The keys that sign the list of versions, made once each: the update key in this Mac's Secure Enclave, and a spare in a file
// put away. Compiled and run by mac-app/update.sh.
import CryptoKit
import Foundation
import LocalAuthentication

/// Where the private half of a key is held, and how a signature is had of it. The handle is what is kept in a file.
protocol KeyHolder {
    var kept: UpdateKey.Kept { get }
    func make() throws -> Data
    func half(_ handle: Data) throws -> Data
    /// Signs `bytes`; `saying` ends the sentence macOS asks a person's presence with, where it does.
    func sign(_ bytes: Data, by handle: Data, saying: String) throws -> Data
}

/// This Mac's Secure Enclave. The private half never leaves the chip: the handle is it, sealed by the chip for itself, of no
/// use on another Mac, and each signature waits for a person's finger or the Mac's password.
struct EnclaveHolder: KeyHolder {
    let kept = UpdateKey.Kept.enclave
    func make() throws -> Data {
        guard SecureEnclave.isAvailable else { throw Stop("this Mac has no Secure Enclave to make a key in") }
        guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, [.privateKeyUsage, .userPresence], nil) else { throw Stop("macOS made no rule that asks for your presence") }
        return try SecureEnclave.P256.Signing.PrivateKey(accessControl: access).dataRepresentation
    }
    func half(_ handle: Data) throws -> Data {
        guard SecureEnclave.isAvailable else { throw Stop("this Mac has no Secure Enclave") }
        return try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: handle).publicKey.rawRepresentation
    }
    func sign(_ bytes: Data, by handle: Data, saying: String) throws -> Data {
        let context = LAContext()
        context.localizedReason = saying
        return try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: handle, authenticationContext: context).signature(for: bytes).rawRepresentation
    }
}

/// The spare: the key itself is the handle, as words a person can type from paper. Who holds the file can sign.
struct SpareHolder: KeyHolder {
    let kept = UpdateKey.Kept.spare
    static let head = "# The spare key that signs the list of Atelier's versions. Whoever has these words can sign one: keep them away from any computer.\n"
    func make() throws -> Data {
        let hex = P256.Signing.PrivateKey().rawRepresentation.map { String(format: "%02x", $0) }
        let words = stride(from: 0, to: hex.count, by: 2).map { hex[$0] + hex[$0 + 1] }
        return Data((SpareHolder.head + [words[..<8], words[8...]].map { $0.joined(separator: " ") }.joined(separator: "\n") + "\n").utf8)
    }
    private func key(_ handle: Data) throws -> P256.Signing.PrivateKey {
        let hex = String(decoding: handle, as: UTF8.self).components(separatedBy: "\n").filter { !$0.hasPrefix("#") }.joined().filter { !$0.isWhitespace }
        let pairs = stride(from: 0, to: hex.count, by: 2).map { hex.dropFirst($0).prefix(2) }
        let bytes = pairs.compactMap { $0.count == 2 ? UInt8($0, radix: 16) : nil }
        guard bytes.count == pairs.count, let key = try? P256.Signing.PrivateKey(rawRepresentation: Data(bytes)) else { throw Stop("that file holds no spare key") }
        return key
    }
    func half(_ handle: Data) throws -> Data { try key(handle).publicKey.rawRepresentation }
    func sign(_ bytes: Data, by handle: Data, saying: String) throws -> Data { try key(handle).signature(for: bytes).rawRepresentation }
}

struct Stop: Error { let why: String; init(_ why: String) { self.why = why } }

extension UpdateTool {
    /// Makes a key held by `holder`, its handle in a new file at `path`, proves it by one signature, and adds its public half
    /// to the keys an app is built with: nothing is left of a key that did not sign.
    func make(by holder: KeyHolder, at path: String) throws -> UpdateKey {
        guard let was = try? String(contentsOfFile: keys, encoding: .utf8), UpdateKey.read(was) != nil else { throw Stop("\(keys) could not be read, or a line of it is no key") }
        guard !fm.fileExists(atPath: path) else { throw Stop("\(path) is there already, and a key is never replaced") }
        let handle = try holder.make()
        guard fm.createFile(atPath: path, contents: nil, attributes: [.posixPermissions: 0o600]), let file = FileHandle(forWritingAtPath: path) else { throw Stop("\(path) could not be written") }
        do {
            try file.write(contentsOf: handle); try file.synchronize(); try file.close()
            guard let read = fm.contents(atPath: path), let key = UpdateKey(holder.kept, try holder.half(read)) else { throw Stop("the key written could not be read again") }
            let proof = Data("a proof".utf8)
            guard key.signed(proof, try holder.sign(SignedList.words(proof), by: read, saying: "prove the new update key")) else { throw Stop("the new key's signature does not hold") }
            try (was + (was.isEmpty || was.hasSuffix("\n") ? "" : "\n") + key.line + "\n").write(toFile: keys, atomically: true, encoding: .utf8)
            return key
        } catch { try? fm.removeItem(atPath: path); throw error }
    }
}
