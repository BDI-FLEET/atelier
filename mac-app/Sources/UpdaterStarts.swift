// The app started for itself alone, by the one before it, right after the two were exchanged (Installer.starts): it comes up as
// it always does, looks at its own signature, runs its node, makes what its real start is made of, which the way back is part of,
// says its version and ends. It opens no window, reads nothing kept, connects to nothing.
import AppKit

final class StartsAlone: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ note: Notification) {
        let version = Programs.shellVersion, node = Bundle.main.bundlePath + "/Contents/Resources/node"
        guard CommandLine.arguments.dropFirst() == [Installer.startsWord, version], (try? Run.vouch()) != nil,
              !Command.carried(Bundle.main.bundlePath) || Command.ran(node, ["--version"], env: [:], wait: 20)?.status == 0, StartsAlone.made() else { exit(1) }
        print(Installer.startsWord, version)
        exit(0)
    }
    /// The app's delegate with its updater, as its real start makes them (main.swift), and the menu they give. An app built
    /// for a team that has no updater could neither go back nor ever be updated again.
    private static func made() -> Bool {
        let real = AppDelegate()
        real.updater = Updater.own()
        return real.items().numberOfItems > 0 && (real.updater != nil || teamBuiltFor.isEmpty)
    }
    static func run(_ app: NSApplication) -> Never {
        let alone = StartsAlone()
        app.delegate = alone
        app.setActivationPolicy(.prohibited)
        withExtendedLifetime(alone) { app.run() }
        exit(1)
    }
}
