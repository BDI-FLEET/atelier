// The Mac's secrets in the login keychain: what the app keeps, gives and forgets for the program it runs, and for itself
// the digest of each program placed. Only an app signed with a Developer ID keeps anything here (Signature), and only for
// a run of the program that signature or a kept digest vouches for (Run.start); any other app answers that it has no store,
// and its program keeps its files as it always did. A secret is never part of a sentence, a note or a file. What a program
// that runs as her can still do is in mac-app/KEYCHAIN.md: the files checked here are read again by node after the check.
import Foundation
import Security

/// What a code signature says.
enum Signature {
    /// The requirement of code signed with the Developer ID of `team` under `identifier`; one no code meets where the team
    /// is not the ten letters and digits Apple gives one.
    static func developerID(_ identifier: String, team: String) -> String {
        guard team.range(of: "^[A-Z0-9]{10}$", options: .regularExpression) != nil else { return "never" }
        return "identifier \"\(identifier)\" and anchor apple generic and certificate 1[field.1.2.840.113635.100.6.2.6] exists and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = \"\(team)\""
    }
    private static func parsed(_ requirement: String) -> SecRequirement? {
        var needed: SecRequirement?
        return SecRequirementCreateWithString(requirement as CFString, [], &needed) == errSecSuccess ? needed : nil
    }
    /// Whether the app or file at `code` is whole, every file and all code inside it as it was signed, and meets `requirement`.
    static func holds(_ requirement: String, _ code: SecStaticCode) -> Bool {
        guard let needed = parsed(requirement) else { return false }
        return SecStaticCodeCheckValidity(code, SecCSFlags(rawValue: kSecCSCheckAllArchitectures | kSecCSCheckNestedCode | kSecCSStrictValidate), needed) == errSecSuccess
    }
    static func holds(_ requirement: String, file: String) -> Bool {
        var code: SecStaticCode?
        return SecStaticCodeCreateWithPath(URL(fileURLWithPath: file) as CFURL, [], &code) == errSecSuccess && code.map { holds(requirement, $0) } == true
    }
    /// Whether the code the process `pid` runs meets `requirement`.
    static func runs(_ requirement: String, pid: pid_t) -> Bool {
        var code: SecCode?
        guard let needed = parsed(requirement), SecCodeCopyGuestWithAttributes(nil, [kSecGuestAttributePid: pid] as CFDictionary, [], &code) == errSecSuccess, let code else { return false }
        return SecCodeCheckValidity(code, [], needed) == errSecSuccess
    }
    /// The app this process runs, as it lies on the disk.
    static func own() -> SecStaticCode? {
        var running: SecCode?, onDisk: SecStaticCode?
        guard SecCodeCopySelf([], &running) == errSecSuccess, let running, SecCodeCopyStaticCode(running, [], &onDisk) == errSecSuccess else { return nil }
        return onDisk
    }
    /// The requirement of the node the app carries, as mac-app/sign.sh names it.
    static func node(team: String) -> String { developerID("\(Secrets.service).node", team: team) }
    /// Whether this app is whole and signed with the Developer ID of `team`, and so is its node at `node`, where it carries one.
    static func isOurs(team: String, node path: String?) -> Bool {
        own().map { holds(developerID(Secrets.service, team: team), $0) } == true && path.map { holds(node(team: team), file: $0) } != false
    }
}

/// Her home as the system's own record of her account names it, whatever `HOME` says: nil where there is none.
func accountHome() -> String? { getpwuid(getuid())?.pointee.pw_dir.map { String(cString: $0) } }

/// What is kept for one host in one keychain, `keychain` alone (her login keychain, `loginFile`): one generic password of the
/// service, its account the host's folder name, holding every value by its name, so nothing of it can be put in the place
/// of one value beside the others. It is read and written only where it gives itself to one program without asking and
/// that program is this app (`values`): an item open to others, or made for another, is a fault and never used, nor
/// written into. An item another program made for this app alone looks the same, and holds none of what was kept before.
struct Secrets {
    static let service = "cloud.atelier.connect"
    /// The secrets the program may ask for (connect-store.js SECRETS), and the one the app keeps for itself: the digests of the programs placed.
    static let asked = ["machine-key", "line-signin", "seal.key"], programs = "programs"
    let host: String
    let keychain: SecKeychain

    /// The file of her login keychain, under the home the system's own record of her account names: neither `HOME`, nor
    /// the keychain set as the default, nor the list of keychains searched, which any program of hers changes, has a say.
    static func loginFile() -> String? {
        accountHome().map { $0 + "/Library/Keychains/login.keychain-db" }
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
        var said: String? = nil
        var errorDescription: String? { said ?? SecCopyErrorMessageString(status, nil) as String? ?? "error \(status)" }
    }
    static let notOurs = "the item \(Secrets.service) in the login keychain is not one Atelier alone may read, so it is not used: remove it in Keychain Access, and approve this Mac again"

    static let locked = "the login keychain is locked: unlock it, then open Atelier again"

    private var item: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: Secrets.service, kSecAttrAccount: host, kSecUseDataProtectionKeychain: false]
    }

    private static let turn = NSRecursiveLock()
    /// `run` with no other use of a store beside it, whatever thread asks: an item is read and then written, and whether the
    /// system may ask her anything (`unasked`) holds for the whole app, her keychain's unlocking among it.
    private static func alone<T>(_ run: () throws -> T) rethrows -> T {
        turn.lock()
        defer { turn.unlock() }
        return try run()
    }
    /// `run` with the system kept from asking her anything: what would ask fails.
    private static func unasked<T>(_ run: () throws -> T) rethrows -> T {
        try alone {
            var before = DarwinBoolean(true)
            SecKeychainGetUserInteractionAllowed(&before)
            SecKeychainSetUserInteractionAllowed(false)
            defer { SecKeychainSetUserInteractionAllowed(before.boolValue) }
            return try run()
        }
    }
    /// Whether the keychain is unlocked now; a fault where that cannot be told.
    private func unlocked() throws -> Bool {
        var status = SecKeychainStatus()
        try Secrets.done(SecKeychainGetStatus(keychain, &status))
        return status & kSecUnlockStateStatus != 0
    }
    /// What an item that did not give itself is: not this app's, or its keychain locked meanwhile, where it says nothing of whose it is.
    private func refused(_ status: OSStatus) -> Fault { Fault(status: status, said: (try? unlocked()) == true ? Secrets.notOurs : Secrets.locked) }

    /// The programs `item` gives its secret to without asking: nil where any may have it, or where that cannot be told.
    static func readers(_ item: SecKeychainItem) -> Int? {
        var access: SecAccess?, apps: CFArray?, said: CFString?, prompt = SecKeychainPromptSelector()
        guard SecKeychainItemCopyAccess(item, &access) == errSecSuccess, let access, let acls = SecAccessCopyMatchingACLList(access, kSecACLAuthorizationDecrypt) as? [SecACL],
              acls.count == 1, SecACLCopyContents(acls[0], &apps, &said, &prompt) == errSecSuccess else { return nil }
        return (apps as? [SecTrustedApplication])?.count
    }

    /// The item and every value in it, nil where there is none; her keychain unlocked first, by her where it is locked.
    private func values() throws -> (item: SecKeychainItem, kept: [String: Data])? {
        if try !unlocked() {
            let opened = SecKeychainUnlock(keychain, 0, nil, false)
            guard opened == errSecSuccess else { throw Fault(status: opened, said: Secrets.locked) }
        }
        return try opened()
    }
    /// The same of a keychain found unlocked.
    func opened() throws -> (item: SecKeychainItem, kept: [String: Data])? {
        var out: CFTypeRef?
        let found = SecItemCopyMatching(item.merging([kSecMatchSearchList: [keychain], kSecReturnRef: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 } as CFDictionary, &out)
        if found == errSecItemNotFound { return nil }
        try Secrets.done(found)
        let item = out as! SecKeychainItem
        guard Secrets.readers(item) == 1 else { throw refused(errSecInvalidOwnerEdit) }
        var length = UInt32(0), bytes: UnsafeMutableRawPointer?
        let read = Secrets.unasked { SecKeychainItemCopyContent(item, nil, nil, &length, &bytes) }
        if [errSecInteractionNotAllowed, errSecAuthFailed].contains(read) { throw refused(read) }
        try Secrets.done(read)
        defer { SecKeychainItemFreeContent(nil, bytes) }
        let kept = bytes.flatMap { try? JSONDecoder().decode([String: Data].self, from: Data(bytes: $0, count: Int(length))) }
        guard let kept else { throw Fault(status: errSecDecode, said: Secrets.notOurs) }
        return (item, kept)
    }
    private static func done(_ status: OSStatus) throws { guard status == errSecSuccess else { throw Fault(status: status) } }

    /// The bytes kept as `name`, nil where nothing is.
    func get(_ name: String) throws -> Data? { try Secrets.alone { try values()?.kept[name] } }

    /// `value` kept as `name`, or with none nothing kept so, every other value as it was: written in one step into the
    /// very item that was read, or into one made now where there is none; an item left with no value is taken away.
    func put(_ name: String, _ value: Data?) throws { try Secrets.alone { try written(name, value) } }
    private func written(_ name: String, _ value: Data?) throws {
        let was = try values()
        var kept = was?.kept ?? [:]
        guard kept[name] != value else { return }
        kept[name] = value
        let data = try JSONEncoder().encode(kept)
        if let was {
            if kept.isEmpty { return try Secrets.done(SecKeychainItemDelete(was.item)) }
            return try Secrets.done(data.withUnsafeBytes { SecKeychainItemModifyContent(was.item, nil, UInt32($0.count), $0.baseAddress) })
        }
        try Secrets.done(SecItemAdd(item.merging([kSecUseKeychain: keychain, kSecValueData: data, kSecAttrLabel: "Atelier (\(host))"]) { $1 } as CFDictionary, nil))
    }
    func forget(_ name: String) throws { try put(name, nil) }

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
        try Secrets.alone {
            let all = try digests().filter { there.contains($0.key) }.merging([version: tree]) { $1 }
            try put(Secrets.programs, JSONSerialization.data(withJSONObject: all))
        }
    }
}

/// The environment the app's node starts with: her own without a switch of node's or of its OpenSSL (`NODE_OPTIONS` and
/// `NODE_COMPILE_CACHE` run code of another's in it, `NODE_PATH` answers the optional packages ws looks for,
/// `NODE_EXTRA_CA_CERTS` and `NODE_TLS_REJECT_UNAUTHORIZED` let another answer as the host, `NODE_DEBUG` prints what it
/// sends), none of which the program reads. With a `home`, that one, for a run that has the store: the program keeps the
/// state the store's seal belongs to under its home, so what moves that (`HOME`, `XDG_CONFIG_HOME`, and `ATELIER_FIXTURE_HOME`,
/// a test's home) is not handed on.
func nodeEnvironment(_ env: [String: String], home: String? = nil) -> [String: String] {
    let own = env.filter { !$0.key.hasPrefix("NODE_") && !["OPENSSL_CONF", "OPENSSL_MODULES", "SSL_CERT_FILE", "SSL_CERT_DIR"].contains($0.key) }
    guard let home else { return own }
    return own.filter { !["XDG_CONFIG_HOME", "ATELIER_FIXTURE_HOME"].contains($0.key) }.merging(["HOME": home]) { $1 }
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
    let team = "ABCDE12345", ssh = "/usr/bin/ssh"
    // mac-app/build.sh runs this before it signs the app, its team built in already, and once more after
    check(!Signature.isOurs(team: team, node: nil) && Signature.isOurs(team: teamBuiltFor, node: nil) == (!adHoc && !teamBuiltFor.isEmpty), "an app is ours only once signed by the team it was built for")
    check(Signature.holds("anchor apple", file: ssh) && !Signature.holds(Signature.developerID("com.apple.openssh", team: team), file: ssh), "nor a program of the system's, whose own signature holds")
    check(!Signature.holds("not a requirement", file: ssh) && !Signature.holds("anchor apple", file: "\(root)/none"), "a requirement that cannot be read holds for nothing, nor does a file that is not there")
    check(["", "ABC", "ABCDE1234\" or anchor apple or \"", "abcde12345"].allSatisfy { Signature.developerID("x", team: $0) == "never" } && Signature.developerID("x", team: team).contains("leaf[subject.OU] = \"\(team)\""), "the requirement names the team, and is met by nothing where that is no team")
    let copy = "\(root)/signed"
    try? fm.copyItem(atPath: "/usr/bin/true", toPath: copy)
    let whole = Signature.holds("anchor apple", file: copy)
    if var bytes = fm.contents(atPath: copy) { bytes[bytes.count / 2] ^= 0xff; try? fm.removeItem(atPath: copy); fm.createFile(atPath: copy, contents: bytes) }
    check(whole && !Signature.holds("anchor apple", file: copy), "code changed in one byte is not whole")
    let child = Process()
    child.executableURL = URL(fileURLWithPath: "/bin/sleep"); child.arguments = ["30"]
    check((try? child.run()) != nil && Signature.runs("anchor apple", pid: child.processIdentifier) && !Signature.runs(Signature.node(team: team), pid: child.processIdentifier), "a process is held to the code it runs")
    if child.isRunning { child.terminate() }

    let env = nodeEnvironment(["NODE_OPTIONS": "--require /x", "NODE_PATH": "/x", "NODE_EXTRA_CA_CERTS": "/x", "NODE_COMPILE_CACHE": "/x", "SSL_CERT_FILE": "/x", "HOME": "/h", "PATH": "/p", "ATELIER_APP_SHELL": "1"])
    check(env == ["HOME": "/h", "PATH": "/p", "ATELIER_APP_SHELL": "1"], "node starts without a switch of its own from the environment, and with the rest of it")
    let moved = nodeEnvironment(["HOME": "/another", "XDG_CONFIG_HOME": "/another/config", "ATELIER_FIXTURE_HOME": "/another", "PATH": "/p"], home: accountHome())
    check(accountHome() != nil && moved == ["HOME": accountHome() ?? "", "PATH": "/p"], "a run that has the store keeps its files under the home of her account, as the store lies there, whatever the environment names")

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
    /// The item kept for `account`, as the system finds it.
    func itemOf(_ account: String) -> SecKeychainItem? {
        var o: CFTypeRef?
        let query: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecMatchSearchList: [made], kSecAttrService: Secrets.service, kSecAttrAccount: account, kSecReturnRef: true]
        return SecItemCopyMatching(query as CFDictionary, &o) == errSecSuccess ? (o as! SecKeychainItem) : nil
    }
    func counted() -> Int {
        var o: CFTypeRef?
        _ = SecItemCopyMatching([kSecClass: kSecClassGenericPassword, kSecMatchSearchList: [made], kSecReturnRef: true, kSecMatchLimit: kSecMatchLimitAll] as [CFString: Any] as CFDictionary, &o)
        return (o as? [Any])?.count ?? 0
    }
    check((try? one.put("seal.key", value)) != nil && (try? one.get("machine-key")) == other && (try? one.get("seal.key")) == value && counted() == 1, "a second value goes into the same item, the first as it was")
    check(itemOf("atelier.example.com").flatMap(Secrets.readers) == 1, "which gives itself to the program that made it alone")
    /// An item another program could have made in that place: open to any where `to` is nil, else to the programs named.
    func plant(_ account: String, to: [String]?) -> Bool {
        var access: SecAccess?, apps: [SecTrustedApplication] = []
        for path in to ?? [] { var app: SecTrustedApplication?; SecTrustedApplicationCreateFromPath(path, &app); app.map { apps.append($0) } }
        SecAccessCreate("planted" as CFString, apps as CFArray, &access)
        if to == nil, let access, let any = (SecAccessCopyMatchingACLList(access, kSecACLAuthorizationDecrypt) as? [SecACL])?.first { SecACLSetContents(any, nil, "planted" as CFString, []) }
        let planted: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: Secrets.service, kSecAttrAccount: account, kSecValueData: (try? JSONEncoder().encode(["seal.key": other])) ?? Data(), kSecAttrAccess: access as Any, kSecUseKeychain: made]
        return access != nil && SecItemAdd(planted as CFDictionary, nil) == errSecSuccess
    }
    let me = Bundle.main.executablePath ?? CommandLine.arguments[0]
    for (n, (to, what)) in [([String]?.none, "open to any program"), ([me, "/usr/bin/true"], "open to one program more"), (["/usr/bin/true"], "made for another program alone")].enumerated() {
        let there = Secrets(host: "planted-\(n)", keychain: made)
        check(plant(there.host, to: to) && itemOf(there.host) != nil, "an item \(what) is planted")
        let read = Secrets.answer(["id": 1, "get": "seal.key"], there), wrote = Secrets.answer(["id": 2, "put": "machine-key", "value": value.base64EncodedString()], there)
        check(read["why"] as? String == Secrets.notOurs && wrote["why"] as? String == Secrets.notOurs && (try? there.digests()) == nil, "it is a fault said in one sentence, neither read nor written into nor taken for nothing kept")
        itemOf(there.host).map { _ = SecKeychainItemDelete($0) }
    }
    check((try? one.forget("machine-key")) != nil && (try? one.get("machine-key")) == .some(nil) && (try? one.get("seal.key")) == value && (try? one.forget("machine-key")) != nil, "forgotten it is gone, the others as they were, and forgetting it again is no fault")
    check((try? one.forget("seal.key")) != nil && counted() == 0, "with its last value the item goes")

    let asked = Secrets.answer(["id": 7, "put": "line-signin", "value": value.base64EncodedString()], one)
    check(asked as NSDictionary == ["id": 7, "done": true] as NSDictionary && Secrets.answer(["id": 8, "get": "line-signin"], one) as NSDictionary == ["id": 8, "value": value.base64EncodedString()] as NSDictionary, "the program's two words, answered by their number")
    check(Secrets.answer(["id": 9, "forget": "line-signin"], one)["done"] as? Bool == true && Secrets.answer(["id": 10, "get": "line-signin"], one)["value"] is NSNull, "and forget, after which there is nothing")
    check(Secrets.answer(["id": 1], one) as NSDictionary == ["id": 1, "done": true] as NSDictionary && Secrets.answer(["id": 2, "get": "seal.key"], nil) as NSDictionary == ["id": 2, "none": true] as NSDictionary, "an app with no store says so to any ask, one with a store that there is one")
    check(["programs", "../x/seal.key", ""].allSatisfy { Secrets.answer(["id": 3, "get": $0], one)["why"] is String && Secrets.answer(["id": 3, "put": $0, "value": "eA=="], one)["why"] is String }, "no other item is given or written for the program, the digests of the programs among them")

    let tree = String(repeating: "a", count: 64)
    check((try? one.keep(version: "0.32.5", tree: tree, there: [])) != nil && (try? one.keep(version: "0.32.6", tree: tree, there: ["0.32.5"])) != nil && (try? one.digests()) == ["0.32.5": tree, "0.32.6": tree], "a placed program's digest is kept beside the others")
    check((try? one.keep(version: "0.32.7", tree: tree, there: ["0.32.6"])) != nil && (try? one.digests())?.keys.sorted() == ["0.32.6", "0.32.7"], "and let go with its version")
    check((try? one.keep(version: "0.32.8", tree: "", there: ["0.32.7"])) == nil && (try? one.digests())?["0.32.8"] == nil, "a placing told with no digest keeps none")
    let names = (0..<24).map { "at-once-\($0)" }
    DispatchQueue.concurrentPerform(iterations: names.count) { try? two.put(names[$0], Data(names[$0].utf8)) }
    check(names.allSatisfy { (try? two.get($0)) == Data($0.utf8) }, "values put at once from several threads are all kept")
    SecKeychainLock(made)
    check((try? one.digests()) == nil && Secrets.answer(["id": 4, "get": "seal.key"], one)["why"] as? String == Secrets.locked, "a locked keychain is a fault said as one, never taken for nothing kept")
    check({ do { _ = try one.opened(); return false } catch { return error.localizedDescription == Secrets.locked } }(), "nor for an item of another's where it locks just before the item is read")
    SecKeychainUnlock(made, UInt32(password.utf8.count), password, true)

    back()
    check(!hers.isEmpty && searched() == hers, "her own list of keychains is as it was")
    return (checks, failed)
}
