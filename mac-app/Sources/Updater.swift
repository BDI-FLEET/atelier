// How an installed Atelier comes to be the newest one, and what she decided about it. After the app has joined her computer,
// or some minutes after a start that has not, and then once a day, it reads the signed list of versions (UpdaterFetch.swift),
// holds it to its rules (AppUpdate.swift), and tells her of a newer version. Where it may, it has that one fetched and proved beside itself (UpdaterInstall.swift)
// and put in its place as she quits or next opens it, never while a run is on. The one before is kept until the newer one has
// joined; one that does not is put back for it, and tried again another day. An app built with no update key has no updater at
// all (`own`).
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
    /// An app beside this one: it `waits` to take its place, was `tried` there, the one before in its folder since, or is
    /// put `back` for that one. Which of the two runs is told by its mark, never by this word, written before the two are
    /// exchanged.
    struct Held: Codable, Equatable {
        enum Stands: String, Codable { case waits, tried, back }
        struct Before: Codable, Equatable { let version: String, mark: String }
        var stands = Stands.waits
        let version: String, folder: String, mark: String
        var before: Before?
        /// The newer one was started and has neither joined nor been ended in order since.
        var open: Bool?
    }
    var held: Held?
    /// A version that did not start or did not join, the one put back for it, and when: it rests for a day from then.
    struct Back: Codable, Equatable { let version: String, before: String; var at: Date? }
    var back: Back?
    /// How often a version did not hold, or was put in place and is not known to have joined: `triesMost` times, and it is
    /// given up, until a newer one is named.
    struct Tries: Codable, Equatable { let version: String, count: Int }
    var tries: Tries?
    static let triesMost = 3

    var automatic: Bool { off != true }
    func tried(_ version: String) -> Int { tries.flatMap { $0.version == version ? $0.count : nil } ?? 0 }
    mutating func counts(_ version: String) { tries = Tries(version: version, count: tried(version) + 1) }
    mutating func givesUp(_ version: String) { tries = Tries(version: version, count: UpdaterKept.triesMost) }
    /// What became of older versions than `version` forgotten.
    mutating func forgets(before version: String) {
        if tries.map({ Programs.olderThan($0.version, version) }) == true { tries = nil }
        if back.map({ Programs.olderThan($0.version, version) }) == true { back = nil }
    }
    /// Whether `version` may be fetched to be put in place: not one given up, nor one put back less than `day` seconds ago.
    func takes(_ version: String, day: TimeInterval) -> Bool {
        tried(version) < UpdaterKept.triesMost && !(back?.version == version && back?.at.map { abs($0.timeIntervalSinceNow) < day } == true)
    }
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
        /// How long after one ask the next may be, and how long after a start the first is where the app has not joined, in seconds.
        var day: TimeInterval = 24 * 60 * 60, late: TimeInterval = 5 * 60
        /// How long a run told to end is waited for as she quits, in seconds.
        var ends: TimeInterval = 15
        /// How long a newer app has to join once its run is on, in seconds, as a newer program has (Trial): only time in which
        /// her host answers without a break counts (`answers`, asked off the main thread).
        var joins: TimeInterval = Programs.trialSeconds(), answers: () -> Bool = { true }
        /// Where it reads and writes what is kept, asks for the list and exchanges apps, one thing at a time and off the main thread.
        var work = DispatchQueue(label: "atelier.updates")
        /// Whether this app puts a newer one in its place itself, and what does, nil where its own signature could not be read.
        var installs = false, installer: Installer?
        /// The app's signature looked at anew; the app opened again once this one ended; a line of What your agent did, said once.
        var vouch: () -> Bool = { false }, reopen: () -> Void = {}, note: (String) -> Void = { _ in }
    }

    /// Whether an app given out puts a newer one in its place itself; a trial's does whatever this says (mac-app/build.sh).
    static let released = true

    /// The updater of the app this process runs; nil for one built with no key, for no one kind of Mac, from no repository or
    /// by no team, which then asks, shows and keeps nothing of updates.
    static func own() -> Updater? {
        let v = ProcessInfo.processInfo.operatingSystemVersion
        let app = AppUpdate.App(identifier: Bundle.main.bundleIdentifier ?? "", host: AppUpdate.builtFor, version: Programs.shellVersion, kind: updateKindBuiltFor, macOS: [v.majorVersion, v.minorVersion, v.patchVersion])
        return of(keys: updateKeysBuiltIn, repository: updateRepository, team: teamBuiltFor, app: app)
    }
    static func of(keys: String, repository: String, team: String, app: AppUpdate.App) -> Updater? {
        guard let keys = UpdateKey.read(keys), !keys.isEmpty, UpdateFeed.list(in: repository) != nil, !team.isEmpty, !app.kind.isEmpty else { return nil }
        struct NoStore: Error {}
        let installer = AppProof.running().map { mark in
            Installer(app: Bundle.main.bundlePath, version: app.version, host: app.host, mark: mark, proves: { try AppProof.released($0, team: team) })
        }
        return Updater(World(keys: keys, repository: repository, app: app, vouched: { Run.vouched },
                             place: { UpdaterPlace.of(Bundle.main.bundlePath, folders: UpdaterPlace.folders(home: accountHome())) },
                             load: { guard let store = try Run.store() else { throw NoStore() }; return try store.get(Secrets.updates) },
                             save: { guard let store = try Run.store() else { throw NoStore() }; try store.put(Secrets.updates, $0) },
                             answers: { UpdateFeed.answers(Run.places()?.host ?? "") },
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
    private var begun = false, read = false, joined = false, late = false, due = true, swept = false
    /// This app on trial, as one newly put in place, its bound, and which count of it is on.
    private var trial: Trial?, clock: Timer?, count = 0
    /// The app's run told to end now: whether she had ended it herself, and its process, if any.
    var stops: () -> (byHer: Bool, process: pid_t?) = { (false, nil) }
    /// Where a newer app is fetched and proved: it may take long, and holds up nothing else.
    private let fetches = DispatchQueue(label: "atelier.updates.fetch")

    init(_ world: World) { self.world = world }

    // MARK: the list

    /// What the app's run says: what is kept is read once there is a run, and the list asked for once her computer joined,
    /// as the word of the program at `version` tells it (joinedIn).
    func heard(_ state: String, agent: String?, by version: String?) {
        guard world.vouched() else { return }
        reads()
        if joinedIn(state, agent: agent, by: version) { joined = true; settle(); ask() }
        switch trial?.heard(state, agent: agent) ?? .none {
        case .arm: arm()
        case .disarm, .kept: disarm()
        default: break
        }
    }

    private func reads() { if !read { read = true; change { _ in } } }
    /// The app has started: an app that then does not join asks for the list all the same, so a version that mends it reaches it.
    func started() {
        DispatchQueue.main.asyncAfter(wallDeadline: .now() + world.late) { [weak self] in
            guard let self, self.world.vouched() else { return }
            self.late = true
            self.reads()
            self.ask()
        }
    }

    /// The list asked for once after the app has joined or was late to, and again a day after each ask, the time this Mac
    /// slept counted, whatever came of it.
    private func ask() {
        guard joined || late, due, world.vouched(), let from = UpdateFeed.list(in: world.repository) else { return }
        due = false
        DispatchQueue.main.asyncAfter(wallDeadline: .now() + world.day) { [weak self] in self?.due = true; self?.ask() }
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
            change { $0.forgets(before: o.list.version) }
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
        change { $0.off = on ? nil : true }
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

    /// What the list named, where `fetch` would fetch it now.
    private var fetchable: (list: AppUpdate.List, file: AppUpdate.List.File, from: URL)? {
        guard wanted, !fetching, !busy, let offer, world.installer != nil, let kept, mayInstall, kept.held.map({ $0.stands == .waits && $0.version != offer.list.version }) ?? true,
              kept.takes(offer.list.version, day: world.day) else { return nil }
        return offer
    }
    /// The version the list named fetched and proved beside the app, once for each list and each switching on, where the app may
    /// put it in its place, it does not wait there already and did not fail too often. A refusal of the app is counted and
    /// noted; one that could not be fetched, or not as the file the list names, is asked for again with the next list.
    private func fetch() {
        guard let offer = fetchable, let installer = world.installer, let kept else { return }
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
        case .failure(let why as AppProof.Refused) where !why.ofTheFetch:
            let note = world.note
            change({ $0.counts(version) }) { _ in note(Says.updateRefused(why.rawValue)) }
        case .failure: break
        }
    }

    // MARK: put in place

    /// The app that waits to take this one's place, where it may.
    private var waiting: UpdaterKept.Held? { mayInstall ? kept?.held.flatMap { $0.stands == .waits ? $0 : nil } : nil }

    /// Whether anything is looked at before this start's run: where a folder lies beside the app. Then one that waits is put in
    /// its place, or one that did not join put back, off the main thread, `replaces` said as that begins, and the app opened
    /// again as the other; else, or where that failed, `then`.
    func begins(replaces: @escaping () -> Void = {}, then: @escaping () -> Void) -> Bool {
        guard !begun, let installer = world.installer, access(installer.beside, F_OK) == 0, world.vouch() else { return false }
        begun = true
        busy = true
        let world = self.world
        world.work.async { [weak self] in
            let done = Updater.first(world, installer) { DispatchQueue.main.async(execute: replaces) }, kept = try? UpdaterKept.read(world.load())
            DispatchQueue.main.async {
                if done { return world.reopen() }
                self?.busy = false
                self?.kept = kept
                self?.tries()
                then()
            }
        }
        return true
    }
    /// → whether the app in place is another now. A newer one that was started before, did not join and was not ended in
    /// order goes back, as does one whose way back was cut short; one that starts first is marked as started.
    private static func first(_ world: World, _ installer: Installer, replaces: () -> Void) -> Bool {
        guard let held = (try? UpdaterKept.read(world.load()))?.held, held.stands != .waits else { return install(world, installer, replaces: replaces) }
        guard held.mark == installer.mark else {
            guard held.stands == .back else { return install(world, installer, replaces: replaces) }
            if (try? changed(world) { $0.held = nil }) != nil { installer.drop(held.folder) }
            return false
        }
        if held.stands == .back || held.open == true { return back(world, installer, replaces: replaces) }
        _ = try? changed(world) { $0.held?.open = true }
        return false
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
            if Updater.gone(running, within: world.ends) { _ = Updater.install(world, installer) }
            DispatchQueue.main.async(execute: then)
        }
    }
    /// As `quits`, and the app opened again, whatever came of it.
    func restarts(_ running: pid_t?) { quits(running, then: world.reopen) }
    /// Whether the process `running`, if any, is gone, waited for at most so many seconds.
    private static func gone(_ running: pid_t?, within: TimeInterval) -> Bool {
        guard let running else { return true }
        let until = Date().addingTimeInterval(within)
        while kill(running, 0) == 0 { if Date() > until { return false }; usleep(50_000) }
        return true
    }
    /// → whether the app that waits took this one's place: what is about to be done is kept first, counted as a try, and
    /// where that cannot be kept nothing is done. One macOS came to no word on goes on waiting, not counted. One that neither
    /// holds there nor could be taken out again is kept as one to go back from.
    private static func install(_ world: World, _ installer: Installer, replaces: () -> Void = {}) -> Bool {
        guard world.installs, world.place() == .good, let kept = try? UpdaterKept.read(world.load()), kept.automatic, var held = kept.held, held.stands == .waits || held.stands == .tried && held.before?.mark == installer.mark && kept.tried(held.version) < UpdaterKept.triesMost else { return false }
        replaces()
        do {
            held.stands = .tried
            held.before = .init(version: installer.version, mark: installer.mark)
            try changed(world) { $0.held = held; $0.counts(held.version) }
        } catch { return false }
        do { try installer.install(held.folder, version: held.version, mark: held.mark); return true } catch is Installer.Stuck {
            _ = try? changed(world) { $0.held?.stands = .back }
            return true
        } catch is AppProof.Unsure {
            held.stands = .waits; held.before = nil
            _ = try? changed(world) { $0.held = held; $0.tries = kept.tries }
            return false
        } catch {
            let why = error as? AppProof.Refused
            _ = try? changed(world) { $0.held = nil; if why == .starts { $0.back = .init(version: held.version, before: installer.version, at: Date()); $0.givesUp(held.version) } }
            installer.drop(held.folder)
            if let why { world.note(Says.updateRefused(why.rawValue)) }
            return false
        }
    }

    // MARK: the way back

    /// The run of an app on trial is on: its bound begins, but while a newer program is on a trial of its own
    /// (`programOnTrial`), whose end starts another run.
    func runs(programOnTrial: Bool) {
        guard trial != nil else { return }
        trial?.waitsForHer = false
        if programOnTrial { disarm() } else { arm() }
    }
    /// Where this app is one newly put in place that has not joined, it is on trial from here on.
    private func tries() {
        guard let held = kept?.held, held.stands == .tried, held.mark == world.installer?.mark else { return }
        trial = Trial(version: held.version, before: held.before?.version)
        arm()
    }
    private func arm() {
        guard let trial, !trial.joined else { return }
        disarm()
        look(answered: 0)
    }
    private func disarm() { count += 1; clock?.invalidate(); clock = nil }
    /// In how many looks at her host, one after another, the bound passes: one it does not answer has the count begin anew, so
    /// a Mac with no network, or a host that is down, never speaks against the newer app.
    static let looks = 12
    private func look(answered: Int) {
        let world = self.world, count = self.count
        let next = Timer(timeInterval: world.joins / TimeInterval(Updater.looks), repeats: false) { [weak self] _ in
            DispatchQueue.global().async {
                let answers = world.answers()
                DispatchQueue.main.async {
                    guard let self, self.count == count else { return }
                    let now = answers ? answered + 1 : 0
                    if now < Updater.looks { self.look(answered: now) } else { self.disarm(); self.missed() }
                }
            }
        }
        clock = next
        RunLoop.main.add(next, forMode: .common)
    }

    /// The newer app did not join within its bound: its run is ended and the one before it put back and opened. Where that one
    /// does not hold any more, or she ended the run herself, everything stays as it is.
    private func missed() {
        guard !joined, !busy, let installer = world.installer, let held = kept?.held, trial != nil else { return }
        let world = self.world
        world.work.async { [weak self] in
            let holds = held.before.map { (try? installer.before(held.folder, $0)) != nil } ?? false
            DispatchQueue.main.async {
                guard let self, holds, !self.joined, !self.busy else { return }
                let run = self.stops()
                guard !run.byHer else { return }
                self.busy = true
                self.changed()
                world.work.async {
                    if Updater.gone(run.process, within: world.ends) { _ = Updater.back(world, installer) }
                    DispatchQueue.main.async(execute: world.reopen)
                }
            }
        }
    }
    /// → whether the app before this one is in its place again. That it goes back is kept first; where it cannot be, it goes
    /// all the same, since what cannot be kept may be why this one did not join. One that does not hold is let go: this stays.
    /// Where the exchange itself failed the one before is kept, and put back at the next start, or let go once this one joins.
    private static func back(_ world: World, _ installer: Installer, replaces: () -> Void = {}) -> Bool {
        guard let held = (try? UpdaterKept.read(world.load()))?.held, let before = held.before else { return false }
        replaces()
        _ = try? changed(world) { $0.held?.stands = .back; $0.back = .init(version: held.version, before: before.version, at: Date()) }
        do {
            try installer.goBack(held.folder, to: before)
            world.note(Says.updatePutBack(held.version, before.version))
            return true
        } catch let why {
            guard why is AppProof.Refused else { return why is Installer.Stuck }
            _ = try? changed(world) { $0.held = nil; $0.back = nil }
            installer.drop(held.folder)
            return false
        }
    }
    /// The app ends in order: a newer one that has not joined yet is tried on at its next start.
    func ends() {
        guard !joined, !busy, let installer = world.installer, let held = kept?.held, held.stands == .tried, held.mark == installer.mark else { return }
        world.work.sync { _ = try? Updater.changed(world) { $0.held?.open = nil } }
    }

    /// The app has joined: what a fetch cut short left goes; and where the app is one that was put in place, it stays, she is
    /// told, and the one before it goes.
    private func settle() {
        guard let installer = world.installer, let now = kept else { return }
        if !swept { swept = true; fetches.async { installer.sweep(keep: now.held?.folder) } }
        guard let held = now.held, held.stands != .waits else { return }
        kept?.held = nil
        let ours = held.mark == installer.mark, note = world.note
        if ours { updated = held.version }
        change({ k in guard k.held?.folder == held.folder else { return }; k.held = nil; if ours { k.tries = nil; k.back = nil } }) { written in
            if written { installer.drop(held.folder) }
            if ours { note(Says.updatedTo(held.version)) }
        }
    }

    // MARK: what she sees

    /// A newer Atelier for her to get: none while that very one waits to be put in place.
    var newer: Newer? { offer.flatMap { o in waiting?.version == o.list.version ? nil : Newer(version: o.list.version) } }
    /// The newer Atelier she is told to get, `told` the one her run told of: none while this app is about to put one in its
    /// place itself, nor, where the list names no newer one, once it just did.
    func toGet(_ told: Newer?) -> Newer? {
        if busy || fetching || fetchable != nil || waiting != nil { return nil }
        return newer ?? (updated == nil ? told : nil)
    }
    /// What the menu says of updating beside that, nil where there is nothing to say.
    var line: String? {
        if busy { return Says.updating }
        if let waiting { return Says.updateWaits(waiting.version) }
        if let updated { return Says.updatedTo(updated) }
        return kept?.back.flatMap { Programs.olderThan(world.app.version, $0.version) ? Says.updatePutBack($0.version, $0.before) : nil }
    }
    /// What the window shows of updating, nil until what is kept was read, and in an app that puts none in its place itself.
    var says: UpdaterSays? {
        guard let kept, world.installs else { return nil }
        return UpdaterSays(on: kept.automatic, told: line, how: Says.updatesHow(kept.automatic, world.place()))
    }
}
