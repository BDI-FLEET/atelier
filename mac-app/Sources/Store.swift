// The Mac's secrets in the login keychain: what the app keeps, gives and forgets for the program it runs, and for itself
// the digest of each program placed. Only an app signed with a Developer ID keeps anything here (Signature), and only for
// a run of the program that signature or a kept digest vouches for (Run.start); any other app answers that it has no store,
// and its program keeps its files as it always did. A secret is never part of a sentence, a note or a file.
import Foundation
import Security

/// What a code signature says.
enum Signature {
    /// Apple's own requirement for an app signed with a Developer ID, for this app's identifier alone.
    static let developerID = "identifier \"\(Secrets.service)\" and anchor apple generic and certificate 1[field.1.2.840.113635.100.6.2.6] exists and certificate leaf[field.1.2.840.113635.100.6.1.13] exists"
    /// Whether the app or file at `code` is whole, every file inside it as it was signed, and meets `requirement`.
    static func holds(_ requirement: String, _ code: SecStaticCode) -> Bool {
        var needed: SecRequirement?
        guard SecRequirementCreateWithString(requirement as CFString, [], &needed) == errSecSuccess, let needed else { return false }
        return SecStaticCodeCheckValidity(code, SecCSFlags(rawValue: kSecCSCheckAllArchitectures), needed) == errSecSuccess
    }
    /// The app this process runs, as it lies on the disk.
    static func own() -> SecStaticCode? {
        var running: SecCode?, onDisk: SecStaticCode?
        guard SecCodeCopySelf([], &running) == errSecSuccess, let running, SecCodeCopyStaticCode(running, [], &onDisk) == errSecSuccess else { return nil }
        return onDisk
    }
    /// Whether this app is signed with a Developer ID and is whole.
    static func isDeveloperID() -> Bool { own().map { holds(developerID, $0) } ?? false }
}

/// The items of one host in one keychain, `keychain` alone (her login keychain, `login`): generic passwords of one service,
/// each account `<the host's folder name>/<name>`, whose items trust the program that made them alone.
struct Secrets {
    static let service = "cloud.atelier.connect"
    /// The secrets the program may ask for (connect-store.js SECRETS), and the one the app keeps for itself: the digests of the programs placed.
    static let asked = ["machine-key", "line-signin", "seal.key"], programs = "programs"
    let host: String
    let keychain: SecKeychain

    /// The file of her login keychain, under the home the system's own record of her account names: neither `HOME`, nor
    /// the keychain set as the default, nor the list of keychains searched, which any program of hers changes, has a say.
    static func loginFile() -> String? {
        guard let me = getpwuid(getuid()), let home = me.pointee.pw_dir else { return nil }
        return String(cString: home) + "/Library/Keychains/login.keychain-db"
    }
    /// The keychain in `file`, nil where there is none to open.
    static func open(_ file: String?) -> SecKeychain? {
        var opened: SecKeychain?, status = SecKeychainStatus()
        guard let file, FileManager.default.fileExists(atPath: file), SecKeychainOpen(file, &opened) == errSecSuccess, let opened,
              SecKeychainGetStatus(opened, &status) == errSecSuccess else { return nil }
        return opened
    }

    struct Fault: Error, LocalizedError {
        let status: OSStatus
        var errorDescription: String? { SecCopyErrorMessageString(status, nil) as String? ?? "error \(status)" }
    }

    private func item(_ name: String) -> [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: Secrets.service, kSecAttrAccount: "\(host)/\(name)", kSecUseDataProtectionKeychain: false]
    }
    private func found(_ name: String) -> [CFString: Any] {
        item(name).merging([kSecMatchSearchList: [keychain]]) { $1 }
    }

    /// The bytes kept as `name`, nil where nothing is.
    func get(_ name: String) throws -> Data? {
        var out: CFTypeRef?
        let status = SecItemCopyMatching(found(name).merging([kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 } as CFDictionary, &out)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = out as? Data else { throw Fault(status: status) }
        return data
    }

    /// `value` kept as `name`, in an item made now: one already there is taken away first and never written into, since
    /// another program may have made it for itself to read.
    func put(_ name: String, _ value: Data) throws {
        try forget(name)
        let made = item(name).merging([kSecUseKeychain: keychain, kSecValueData: value, kSecAttrLabel: "Atelier (\(host))", kSecAttrSynchronizable: false,
                                       kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]) { $1 }
        let status = SecItemAdd(made as CFDictionary, nil)
        guard status == errSecSuccess else { throw Fault(status: status) }
    }

    /// Every item kept as `name` taken away.
    func forget(_ name: String) throws {
        while true {
            let status = SecItemDelete(found(name) as CFDictionary)
            if status == errSecItemNotFound { return }
            guard status == errSecSuccess else { throw Fault(status: status) }
        }
    }

    /// The answer to one ask of the program (connect-store.js): `{ id }` alone asks whether there is a store, with `get`,
    /// `put` and its `value` in base64, or `forget` one of its three secrets. `secrets` nil: there is none.
    static func answer(_ ask: [String: Any], _ secrets: Secrets?) -> [String: Any] {
        guard let id = ask["id"] as? Int else { return [:] }
        guard let secrets else { return ["id": id, "none": true] }
        do {
            if let name = ask["get"] as? String, asked.contains(name) { return ["id": id, "value": try secrets.get(name)?.base64EncodedString() ?? NSNull()] }
            if let name = ask["put"] as? String, asked.contains(name), let value = (ask["value"] as? String).flatMap({ Data(base64Encoded: $0) }), !value.isEmpty { try secrets.put(name, value); return ["id": id, "done": true] }
            if let name = ask["forget"] as? String, asked.contains(name) { try secrets.forget(name); return ["id": id, "done": true] }
            if ask["get"] == nil, ask["put"] == nil, ask["forget"] == nil { return ["id": id, "done": true] }
            return ["id": id, "why": "that is not one of this program's secrets"]
        } catch { return ["id": id, "why": error.localizedDescription] }
    }

    /// The digests of the programs placed, by their version: none where nothing is kept.
    func digests() throws -> [String: String] {
        guard let data = try get(Secrets.programs) else { return [:] }
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: String] ?? [:]
    }
    /// The digest `tree` of the program placed at `version` kept, those of versions `there` no longer names let go; a word
    /// that is no digest, as a run that does not tell it leaves, is a fault.
    func keep(version: String, tree: String, there: [String]) throws {
        guard tree.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else { throw Fault(status: errSecParam) }
        let all = try digests().filter { there.contains($0.key) }.merging([version: tree]) { $1 }
        try put(Secrets.programs, JSONSerialization.data(withJSONObject: all))
    }
}

/// The environment the app's node starts with: her own without a switch of node's or of its OpenSSL (`NODE_OPTIONS` and
/// `NODE_COMPILE_CACHE` run code of another's in it, `NODE_PATH` answers the optional packages ws looks for,
/// `NODE_EXTRA_CA_CERTS` and `NODE_TLS_REJECT_UNAUTHORIZED` let another answer as the host, `NODE_DEBUG` prints what it
/// sends), none of which the program reads.
func nodeEnvironment(_ env: [String: String]) -> [String: String] {
    env.filter { !$0.key.hasPrefix("NODE_") && !["OPENSSL_CONF", "OPENSSL_MODULES", "SSL_CERT_FILE", "SSL_CERT_DIR"].contains($0.key) }
}

/// The store's rules checked against a keychain file of its own in `root`, a folder of the system's temporary one, under a
/// home made there, so neither her keychains nor her list of them is opened or changed: it stops before it makes the file
/// where that home does not hold. → the number of checks and those that failed.
func storeSelfCheck(root: String) -> (Int, [String]) {
    var failed: [String] = [], checks = 0
    func check(_ holds: Bool, _ what: String) { checks += 1; if !holds { failed.append("store: \(what)") } }
    let fm = FileManager.default
    func searched() -> [String] {
        var all: CFArray?
        guard SecKeychainCopySearchList(&all) == errSecSuccess, let all = all as? [SecKeychain] else { return ["unread"] }
        return all.map { k in
            var room = [CChar](repeating: 0, count: Int(PATH_MAX)), n = UInt32(PATH_MAX)
            return SecKeychainGetPath(k, &n, &room) == errSecSuccess ? String(cString: room) : "unread"
        }
    }

    let adHoc: Bool = {
        var info: CFDictionary?
        guard let own = Signature.own(), SecCodeCopySigningInformation(own, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess else { return true }
        return (info as? [CFString: Any])?[kSecCodeInfoTeamIdentifier] == nil
    }()
    check(!(adHoc && Signature.isDeveloperID()), "an app with no team in its signature is not taken for a Developer ID one")
    var system: SecStaticCode?
    _ = SecStaticCodeCreateWithPath(URL(fileURLWithPath: "/usr/bin/ssh") as CFURL, [], &system)
    check(system.map { Signature.holds("anchor apple", $0) && !Signature.holds(Signature.developerID, $0) } == true, "nor a program of the system's, whose own signature holds")
    check(system.map { Signature.holds("not a requirement", $0) } == false, "a requirement that cannot be read holds for nothing")

    let env = nodeEnvironment(["NODE_OPTIONS": "--require /x", "NODE_PATH": "/x", "NODE_EXTRA_CA_CERTS": "/x", "NODE_COMPILE_CACHE": "/x", "SSL_CERT_FILE": "/x", "HOME": "/h", "PATH": "/p", "ATELIER_APP_SHELL": "1"])
    check(env == ["HOME": "/h", "PATH": "/p", "ATELIER_APP_SHELL": "1"], "node starts without a switch of its own from the environment, and with the rest of it")

    let mine = Secrets.loginFile()
    let home = "\(root)/keychain-home", file = "\(root)/throwaway.keychain", before = getenv("HOME").map { String(cString: $0) }
    let hers = searched(), back = { if let before { setenv("HOME", before, 1) } else { unsetenv("HOME") } }
    try? fm.createDirectory(atPath: home, withIntermediateDirectories: true)
    setenv("HOME", home, 1)
    defer { back() }
    let empty = searched()
    guard empty.allSatisfy({ $0.hasPrefix("/Library/Keychains/") }) else { check(false, "the check's own home does not hold, so no keychain was made: \(empty)"); return (checks, failed) }
    check(mine != nil && Secrets.loginFile() == mine && mine?.hasPrefix(home) == false && mine?.hasSuffix("/Library/Keychains/login.keychain-db") == true, "her login keychain is the one of her account, whatever HOME names")
    SecKeychainSetUserInteractionAllowed(false)
    defer { SecKeychainSetUserInteractionAllowed(true) }
    var made: SecKeychain?
    let password = UUID().uuidString
    guard SecKeychainCreate(file, UInt32(password.utf8.count), password, false, nil, &made) == errSecSuccess, let made else { check(false, "a throwaway keychain is made"); return (checks, failed) }
    defer { SecKeychainDelete(made) }

    check(Secrets.open("\(root)/none.keychain") == nil && Secrets.open(nil) == nil && Secrets.open(file) != nil, "a keychain that is not there is not opened, never another in its place")
    let one = Secrets(host: "atelier.example.com", keychain: made), two = Secrets(host: "localhost-4100", keychain: made)
    let value = Data("a secret of the check\u{0}\n".utf8), other = Data([0, 1, 2, 255])
    check((try? one.get("machine-key")) == .some(nil), "nothing kept yet is nothing, not a fault")
    check((try? one.put("machine-key", value)) != nil && (try? one.get("machine-key")) == value, "what is put is given back byte for byte")
    check((try? two.get("machine-key")) == .some(nil) && (try? one.get("seal.key")) == .some(nil), "to its own host and its own name alone")
    check((try? one.put("machine-key", other)) != nil && (try? one.get("machine-key")) == other, "put again it is the new one")
    var kept: CFTypeRef?
    let query: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecMatchSearchList: [made], kSecReturnAttributes: true, kSecReturnRef: true, kSecMatchLimit: kSecMatchLimitAll]
    _ = SecItemCopyMatching(query as CFDictionary, &kept)
    let items = kept as? [[CFString: Any]] ?? []
    check(items.count == 1 && items[0][kSecAttrService] as? String == Secrets.service && items[0][kSecAttrAccount] as? String == "atelier.example.com/machine-key", "one item, by its service and its account")
    /// The programs an item gives its secret to without asking: nil where any may have it.
    func readers(_ item: [CFString: Any]?) -> Int? {
        var access: SecAccess?, apps: CFArray?, said: CFString?, prompt = SecKeychainPromptSelector()
        guard let ref = item?[kSecValueRef], SecKeychainItemCopyAccess(ref as! SecKeychainItem, &access) == errSecSuccess, let access,
              let acl = (SecAccessCopyMatchingACLList(access, kSecACLAuthorizationDecrypt) as? [SecACL])?.first, SecACLCopyContents(acl, &apps, &said, &prompt) == errSecSuccess else { return nil }
        return (apps as? [SecTrustedApplication])?.count
    }
    check(readers(items.first) == 1, "which gives it to the program that made it alone")
    var open: SecAccess?
    SecAccessCreate("planted" as CFString, nil, &open)
    if let open, let any = (SecAccessCopyMatchingACLList(open, kSecACLAuthorizationDecrypt) as? [SecACL])?.first { SecACLSetContents(any, nil, "planted" as CFString, []) }
    let planted: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: Secrets.service, kSecAttrAccount: "atelier.example.com/seal.key", kSecValueData: Data("planted".utf8), kSecAttrAccess: open as Any, kSecUseKeychain: made]
    let account: [CFString: Any] = query.merging([kSecAttrAccount: "atelier.example.com/seal.key"]) { $1 }
    func sealItem() -> [CFString: Any]? { var o: CFTypeRef?; _ = SecItemCopyMatching(account as CFDictionary, &o); return (o as? [[CFString: Any]])?.first }
    check(SecItemAdd(planted as CFDictionary, nil) == errSecSuccess && sealItem() != nil && readers(sealItem()) == nil, "an item another program left open to any program")
    check((try? one.put("seal.key", value)) != nil && readers(sealItem()) == 1 && (try? one.get("seal.key")) == value, "is taken away and never written into")
    check((try? one.forget("machine-key")) != nil && (try? one.get("machine-key")) == .some(nil) && (try? one.forget("machine-key")) != nil, "forgotten it is gone, and forgetting it again is no fault")

    let asked = Secrets.answer(["id": 7, "put": "line-signin", "value": value.base64EncodedString()], one)
    check(asked as NSDictionary == ["id": 7, "done": true] as NSDictionary && Secrets.answer(["id": 8, "get": "line-signin"], one) as NSDictionary == ["id": 8, "value": value.base64EncodedString()] as NSDictionary, "the program's two words, answered by their number")
    check(Secrets.answer(["id": 9, "forget": "line-signin"], one)["done"] as? Bool == true && Secrets.answer(["id": 10, "get": "line-signin"], one)["value"] is NSNull, "and forget, after which there is nothing")
    check(Secrets.answer(["id": 1], one) as NSDictionary == ["id": 1, "done": true] as NSDictionary && Secrets.answer(["id": 2, "get": "seal.key"], nil) as NSDictionary == ["id": 2, "none": true] as NSDictionary, "an app with no store says so to any ask, one with a store that there is one")
    check(["programs", "../x/seal.key", ""].allSatisfy { Secrets.answer(["id": 3, "get": $0], one)["why"] is String && Secrets.answer(["id": 3, "put": $0, "value": "eA=="], one)["why"] is String }, "no other item is given or written for the program, the digests of the programs among them")

    let tree = String(repeating: "a", count: 64)
    check((try? one.keep(version: "0.32.5", tree: tree, there: [])) != nil && (try? one.keep(version: "0.32.6", tree: tree, there: ["0.32.5"])) != nil && (try? one.digests()) == ["0.32.5": tree, "0.32.6": tree], "a placed program's digest is kept beside the others")
    check((try? one.keep(version: "0.32.7", tree: tree, there: ["0.32.6"])) != nil && (try? one.digests())?.keys.sorted() == ["0.32.6", "0.32.7"], "and let go with its version")
    check((try? one.keep(version: "0.32.8", tree: "", there: ["0.32.7"])) == nil && (try? one.digests())?["0.32.8"] == nil, "a placing told with no digest keeps none")
    SecKeychainLock(made)
    check((try? one.digests()) == nil && (Secrets.answer(["id": 4, "get": "seal.key"], one)["why"] as? String).map { !$0.contains("secret of the check") } == true, "a locked keychain is a fault, never taken for nothing kept")
    SecKeychainUnlock(made, UInt32(password.utf8.count), password, true)

    back()
    check(!hers.isEmpty && searched() == hers, "her own list of keychains is as it was")
    return (checks, failed)
}
