// How an installed Atelier comes to be the newest one, and what she decided about it. After the app has joined her computer,
// and then once a day, it reads the signed list of versions (UpdaterFetch.swift), holds it to its rules (AppUpdate.swift),
// and tells her of a newer version. Where it may, it has that one fetched and proved beside itself (UpdaterInstall.swift)
// and put in its place as she quits or next opens it, never while a run is on. An app built with no update key has no
// updater at all (`own`).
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
    /// An app beside this one: it `waits` to take its place, or was `tried` there, the one before in its folder since. Which
    /// of the two runs is told by its mark, never by this word, written before the two are exchanged.
    struct Held: Codable, Equatable {
        enum Stands: String, Codable { case waits, tried }
        struct Before: Codable, Equatable { let version: String, mark: String }
        var stands = Stands.waits
        let version: String, folder: String, mark: String
        var before: Before?
    }
    var held: Held?
    /// How often a version did not hold, or was put in place and is not known to have joined.
    struct Tries: Codable, Equatable { let version: String, count: Int }
    var tries: Tries?
    static let triesMost = 3

    var automatic: Bool { off != true }
    func tried(_ version: String) -> Int { tries.flatMap { $0.version == version ? $0.count : nil } ?? 0 }
    mutating func counts(_ version: String) { tries = Tries(version: version, count: tried(version) + 1) }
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
        /// How long a run told to end is waited for as she quits, in seconds.
        var ends: TimeInterval = 15
        /// Where it reads and writes what is kept, asks for the list and exchanges apps, one thing at a time and off the main thread.
        var work = DispatchQueue(label: "atelier.updates")
        /// Whether this app puts a newer one in its place itself, and what does, nil where its own signature could not be read.
        var installs = false, installer: Installer?
        /// The app's signature looked at anew; the app opened again once this one ended; a line of What your agent did, said once.
        var vouch: () -> Bool = { false }, reopen: () -> Void = {}, note: (String) -> Void = { _ in }
    }

    /// Whether an app given out puts a newer one in its place itself: until it does, only a trial's does (mac-app/build.sh).
    static let released = false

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
        let installer = AppProof.running().map { mark in
            Installer(app: Bundle.main.bundlePath, version: app.version, host: Bundle.main.object(forInfoDictionaryKey: "AtelierHost") as? String ?? "", mark: mark, proves: { try AppProof.released($0, team: team) })
        }
        return Updater(World(keys: keys, repository: repository, app: app, vouched: { Run.vouched },
                             place: { UpdaterPlace.of(Bundle.main.bundlePath, folders: UpdaterPlace.folders(home: accountHome())) },
                             load: { guard let store = try Run.store() else { throw NoStore() }; return try store.get(Secrets.updates) },
                             save: { guard let store = try Run.store() else { throw NoStore() }; try store.put(Secrets.updates, $0) },
                             installs: released || updateTrialBuiltIn, installer: installer,
                             vouch: { (try? Run.vouch()) != nil && Run.vouched }, reopen: { Outside().reopen(nil) },
                             note: { said in if let host = Run.places()?.host { Programs.note(home: Command.home(), host: host, said, once: said) } }))
    }

    private let world: World
    /// What is kept as last read or written, nil until then.
    private(set) var kept: UpdaterKept?
    /// Something she is shown changed.
    var changed: () -> Void = {}
    /// The newer version the last list named, and whether it is still to be fetched for that list, or her switch.
    private var offer: (list: AppUpdate.List, file: AppUpdate.List.File, from: URL)?, wanted = false
    /// Whether one is being fetched; whether apps are being exchanged, while no run may start; and the version this app was
    /// updated to, once it has joined.
    private var fetching = false, updated: String?
    private(set) var busy = false
    private var begun = false, read = false, joined = false, due = true, swept = false
    /// Where a newer app is fetched and proved: it may take long, and holds up nothing else.
    private let fetches = DispatchQueue(label: "atelier.updates.fetch")

    init(_ world: World) { self.world = world }

    // MARK: the list

    /// What the app's run says: what is kept is read once there is a run, and the list asked for once her computer joined,
    /// as the word of the program at `version` tells it (joinedIn).
    func heard(_ state: String, agent: String?, by version: String?) {
        guard world.vouched() else { return }
        if !read { read = true; change { _ in } }
        if joinedIn(state, agent: agent, by: version) { joined = true; settle(); ask() }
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
    /// What the list said: a newer version is told of and fetched, and one told of before is let go where the list says there
    /// is none; a list that is not believed changes nothing.
    private func found(_ offered: Result<(list: AppUpdate.List, file: AppUpdate.List.File, by: UpdateKey), Error>) {
        switch offered {
        case .success(let o):
            offer = UpdateFeed.file(o.file.file, of: o.list.version, in: world.repository).map { (o.list, o.file, $0) }
            wanted = true
            fetch()
        case .failure(let why): if why as? UpdateRefused == .notNewer { offer = nil; letGo() }
        }
        changed()
    }

    // MARK: what is kept

    /// What is kept changed by `how` and written, off the main thread and one change at a time, `then` done there after it with
    /// whether it was; she is shown what was written.
    private func change(_ how: @escaping (inout UpdaterKept) -> Void, then: @escaping (Bool) -> Void = { _ in }) {
        let world = self.world
        world.work.async { [weak self] in
            let written = try? Updater.changed(world, how)
            then(written != nil)
            DispatchQueue.main.async {
                guard let self else { return }
                if let written { self.kept = written }
                if self.joined { self.settle() }
                self.fetch()
                self.changed()
            }
        }
    }
    @discardableResult private static func changed(_ world: World, _ how: (inout UpdaterKept) -> Void) throws -> UpdaterKept {
        let was = UpdaterKept.read(try world.load())
        var now = was
        how(&now)
        if now != was { try world.save(JSONEncoder().encode(now)) }
        return now
    }

    /// Her press on the switch: off, what waits beside the app is let go.
    @objc func switched(_ sender: NSSwitch) {
        let on = sender.state == .on
        wanted = on
        change { $0.off = !on }
        if !on { letGo() }
    }
    /// An app that waits is not to be put in place any more.
    private func letGo() {
        guard let installer = world.installer else { return }
        var gone: String?
        change({ if let h = $0.held, h.stands == .waits { gone = h.folder; $0.held = nil } }) { written in if written, let gone { installer.drop(gone) } }
    }

    // MARK: a newer one fetched

    private var mayInstall: Bool { world.installs && kept?.automatic == true && world.place() == .good }

    /// The version the list named fetched and proved beside the app, once for each list and each switching on, where the app may
    /// put it in its place, it does not wait there already and did not fail too often. A refusal is counted and noted; one
    /// that could not be fetched is asked for again with the next list.
    private func fetch() {
        guard wanted, !fetching, !busy, let offer, let installer = world.installer, let kept, mayInstall, kept.held.map({ $0.stands == .waits && $0.version != offer.list.version }) ?? true,
              kept.tried(offer.list.version) < UpdaterKept.triesMost else { return }
        wanted = false
        fetching = true
        fetches.async { [weak self] in
            installer.sweep(keep: kept.held?.folder)
            let got = Result { try installer.stage(offer.list, offer.file, from: offer.from) }
            DispatchQueue.main.async { self?.fetched(offer.list.version, got, installer) }
        }
    }
    private func fetched(_ version: String, _ got: Result<(folder: String, mark: String), Error>, _ installer: Installer) {
        fetching = false
        switch got {
        case .success(let new):
            // the list may have taken it back, and she may have switched updating off, while it was fetched
            let still = offer?.list.version == version
            var gone: String? = new.folder
            change({ k in
                guard still, k.automatic, k.held.map({ $0.stands == .waits }) ?? true else { return }
                gone = k.held?.folder
                k.held = .init(version: version, folder: new.folder, mark: new.mark)
            }) { written in if let gone = written ? gone : new.folder { installer.drop(gone) } }
        case .failure(let why as AppProof.Refused):
            let note = world.note
            change({ $0.counts(version) }) { _ in note(Says.updateRefused(why.rawValue)) }
        case .failure: break
        }
    }

    // MARK: put in place

    /// The app that waits to take this one's place, where it may.
    private var waiting: UpdaterKept.Held? { mayInstall ? kept?.held.flatMap { $0.stands == .waits ? $0 : nil } : nil }

    /// Whether anything is looked at before this start's run: where a folder lies beside the app. Then one that waits is put in
    /// its place, off the main thread, and the app opened again as that one; else, or where that failed, `then`.
    func begins(then: @escaping () -> Void) -> Bool {
        guard !begun, let installer = world.installer, access(installer.beside, F_OK) == 0, world.vouch() else { return false }
        begun = true
        busy = true
        let world = self.world
        world.work.async { [weak self] in
            let done = Updater.install(world, installer)
            DispatchQueue.main.async { self?.busy = false; if done { world.reopen() } else { then() } }
        }
        return true
    }
    /// Whether her Quit puts one in place first.
    var installsAtQuit: Bool { waiting != nil && !busy }
    /// The one that waits put in place once the run's process `running`, told to end, is gone, then `then`. Where it does not
    /// go, nothing is put in place this time.
    func quits(_ running: pid_t?, then: @escaping () -> Void) {
        guard let installer = world.installer else { return then() }
        busy = true
        changed()
        let world = self.world
        world.work.async {
            let until = Date().addingTimeInterval(world.ends)
            while let running, kill(running, 0) == 0, Date() < until { usleep(50_000) }
            if running.map({ kill($0, 0) != 0 }) ?? true { _ = Updater.install(world, installer) }
            DispatchQueue.main.async(execute: then)
        }
    }
    /// → whether the app that waits took this one's place: what is about to be done is kept first, counted as a try, and
    /// where that cannot be kept nothing is done.
    private static func install(_ world: World, _ installer: Installer) -> Bool {
        guard world.installs, world.place() == .good, let kept = try? UpdaterKept.read(world.load()), kept.automatic, var held = kept.held, held.stands == .waits || held.before?.mark == installer.mark else { return false }
        do {
            held.stands = .tried
            held.before = .init(version: installer.version, mark: installer.mark)
            try changed(world) { $0.held = held; $0.counts(held.version) }
        } catch { return false }
        do { try installer.install(held.folder, version: held.version, mark: held.mark); return true } catch {
            _ = try? changed(world) { $0.held = nil }
            installer.drop(held.folder)
            if let why = error as? AppProof.Refused { world.note(Says.updateRefused(why.rawValue)) }
            return false
        }
    }

    /// The app has joined: what a fetch cut short left goes; and where the app is one that was put in place, it stays, she is
    /// told, and the one before it goes.
    private func settle() {
        guard let installer = world.installer, let now = kept else { return }
        if !swept { swept = true; fetches.async { installer.sweep(keep: now.held?.folder) } }
        guard let held = now.held, held.stands == .tried else { return }
        kept?.held = nil
        let ours = held.mark == installer.mark, note = world.note
        if ours { updated = held.version }
        change({ k in guard k.held == held else { return }; k.held = nil; if ours { k.tries = nil } }) { written in
            if written { installer.drop(held.folder) }
            if ours { note(Says.updatedTo(held.version)) }
        }
    }

    // MARK: what she sees

    /// A newer Atelier for her to get: none while that very one waits to be put in place.
    var newer: Newer? { offer.flatMap { o in waiting?.version == o.list.version ? nil : Newer(version: o.list.version) } }
    /// What the menu says of updating beside that, nil where there is nothing to say.
    var line: String? { busy ? Says.updating : updated.map(Says.updatedTo) ?? waiting.map { Says.updateWaits($0.version) } }
    /// What the window shows of updating, nil until what is kept was read.
    var says: UpdaterSays? {
        guard let kept else { return nil }
        return UpdaterSays(on: kept.automatic, told: line, how: Says.updatesHow(kept.automatic, world.place(), installs: world.installs))
    }
}
