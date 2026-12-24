// How an installed Atelier comes to know of a newer one, and what she decided about it. After the app has joined her
// computer, and then once a day, it reads the signed list of versions (UpdaterFetch.swift), holds it to its rules
// (AppUpdate.swift), and tells her of a newer version. An app built with no update key has no updater at all (`own`).
import AppKit

extension Secrets {
    /// What the updater keeps in the app's own item, never given to the program.
    static let updates = "app-update"
}

/// What the updater keeps in the Keychain, where no program of hers changes it unasked. A field a value lacks is as it
/// begins, so an app reads what an older or a newer one of its own wrote.
struct UpdaterKept: Codable, Equatable {
    /// She switched updating off.
    var off: Bool?

    var automatic: Bool { off != true }
    /// What `bytes` say: nothing kept is as it begins; bytes that say nothing are taken for switched off, never for on.
    static func read(_ bytes: Data?) -> UpdaterKept {
        guard let bytes else { return UpdaterKept() }
        return (try? JSONDecoder().decode(UpdaterKept.self, from: bytes)) ?? UpdaterKept(off: true)
    }
}

/// Whether the app lies where it may be replaced whole by itself.
enum UpdaterPlace: Equatable {
    case good
    /// In no Applications folder, reached through a link, or run by macOS from its temporary place.
    case elsewhere
    /// In one she may not write, or the app is not hers.
    case closed

    static func folders(home: String?) -> [String] { ["/Applications"] + (home.map { ["\($0)/Applications"] } ?? []) }

    static func of(_ app: String, folders: [String]) -> UpdaterPlace {
        guard !Command.translocated(app), folders.contains(where: { app == "\($0)/Atelier.app" }), let real = realpath(app, nil) else { return .elsewhere }
        defer { free(real) }
        guard String(cString: real) == app else { return .elsewhere }
        var at = stat()
        guard lstat(app, &at) == 0, at.st_mode & S_IFMT == S_IFDIR, at.st_uid == getuid(), access(app, W_OK) == 0, access((app as NSString).deletingLastPathComponent, W_OK) == 0 else { return .closed }
        return .good
    }
}

final class Updater: NSObject {
    /// What it was built with and what it does outside itself, in one place a check stands in for.
    struct World {
        var keys: [UpdateKey], repository: String, app: AppUpdate.App
        /// Whether the app is whole and signed by its team, as the start of its run found it; and where it lies.
        var vouched: () -> Bool, place: () -> UpdaterPlace
        /// What is kept, read and written.
        var load: () throws -> Data?, save: (Data) throws -> Void
        /// The bytes of the list at an address.
        var list: (URL) throws -> Data = UpdateFeed.read
        /// How long after one ask the next may be, in seconds.
        var day: TimeInterval = 24 * 60 * 60
        /// Where it reads, writes and fetches, one thing at a time and off the main thread.
        var work = DispatchQueue(label: "atelier.updates")
    }

    /// The updater of the app this process runs; nil for one built with no key, for no one kind of Mac, from no repository or
    /// by no team, which then asks, shows and keeps nothing of updates.
    static func own() -> Updater? {
        let v = ProcessInfo.processInfo.operatingSystemVersion
        let app = AppUpdate.App(identifier: Bundle.main.bundleIdentifier ?? "", version: Programs.shellVersion, kind: updateKindBuiltFor, macOS: [v.majorVersion, v.minorVersion, v.patchVersion])
        return of(keys: updateKeysBuiltIn, repository: updateRepository, team: teamBuiltFor, app: app)
    }
    static func of(keys: String, repository: String, team: String, app: AppUpdate.App) -> Updater? {
        guard let keys = UpdateKey.read(keys), !keys.isEmpty, UpdateFeed.list(in: repository) != nil, !team.isEmpty, !app.kind.isEmpty else { return nil }
        struct NoStore: Error {}
        return Updater(World(keys: keys, repository: repository, app: app, vouched: { Run.vouched },
                             place: { UpdaterPlace.of(Bundle.main.bundlePath, folders: UpdaterPlace.folders(home: accountHome())) },
                             load: { guard let store = try Run.store() else { throw NoStore() }; return try store.get(Secrets.updates) },
                             save: { guard let store = try Run.store() else { throw NoStore() }; try store.put(Secrets.updates, $0) }))
    }

    private let world: World
    /// What is kept as last read or written, nil until then; and the newer Atelier the last list named.
    private(set) var kept: UpdaterKept?, newer: Newer?
    /// Something she is shown changed.
    var changed: () -> Void = {}
    private var read = false, joined = false, due = true

    init(_ world: World) { self.world = world }

    /// What the app's run says: what is kept is read once there is a run, and the list asked for once her computer joined,
    /// as the word of the program at `version` tells it (joinedIn).
    func heard(_ state: String, agent: String?, by version: String?) {
        guard world.vouched() else { return }
        if !read { read = true; change { _ in } }
        if joinedIn(state, agent: agent, by: version) { joined = true; ask() }
    }

    /// The list asked for once after the app has joined, and again a day after each ask, whatever came of it.
    private func ask() {
        guard joined, due, world.vouched(), let from = UpdateFeed.list(in: world.repository) else { return }
        due = false
        let next = Timer(timeInterval: world.day, repeats: false) { [weak self] _ in self?.due = true; self?.ask() }
        RunLoop.main.add(next, forMode: .common)
        let world = self.world
        world.work.async { [weak self] in
            guard let file = try? world.list(from) else { return }
            let found = Result { try AppUpdate.offered(file, keys: world.keys, to: world.app) }
            DispatchQueue.main.async { self?.found(found) }
        }
    }
    /// What the list said: a newer version is told of, and one told of before no more where the list says there is none; a
    /// list that is not believed changes nothing.
    private func found(_ offered: Result<(list: AppUpdate.List, file: AppUpdate.List.File, by: UpdateKey), Error>) {
        switch offered {
        case .success(let o): newer = Newer(version: o.list.version)
        case .failure(let why): if why as? UpdateRefused == .notNewer { newer = nil }
        }
        changed()
    }

    /// What is kept changed by `how` and written, off the main thread and one change at a time; she is shown what was written.
    private func change(_ how: @escaping (inout UpdaterKept) -> Void) {
        let world = self.world
        world.work.async { [weak self] in
            let written = try? Updater.changed(world, how)
            DispatchQueue.main.async { if let written { self?.kept = written }; self?.changed() }
        }
    }
    private static func changed(_ world: World, _ how: (inout UpdaterKept) -> Void) throws -> UpdaterKept {
        let was = UpdaterKept.read(try world.load())
        var now = was
        how(&now)
        if now != was { try world.save(JSONEncoder().encode(now)) }
        return now
    }

    /// Her press on the switch.
    @objc func switched(_ sender: NSSwitch) { let on = sender.state == .on; change { $0.off = !on } }

    /// What the window shows of updating, nil until what is kept was read.
    var says: UpdaterSays? {
        guard let kept else { return nil }
        return UpdaterSays(on: kept.automatic, how: Says.updatesHow(kept.automatic, world.place()))
    }
}
