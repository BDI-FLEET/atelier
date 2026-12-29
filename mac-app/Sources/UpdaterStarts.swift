// The app started for itself alone, by the one before it, right after the two were exchanged (Installer.starts): it comes up as
// it always does, looks at its own signature, runs its node, says its version and ends. It opens no window, reads nothing
// kept, connects to nothing.
import AppKit

final class StartsAlone: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ note: Notification) {
        let version = Programs.shellVersion, node = Bundle.main.bundlePath + "/Contents/Resources/node"
        guard CommandLine.arguments.dropFirst() == [Installer.startsWord, version], (try? Run.vouch()) != nil,
              !Command.carried(Bundle.main.bundlePath) || Command.ran(node, ["--version"], env: [:], wait: 20)?.status == 0 else { exit(1) }
        print(Installer.startsWord, version)
        exit(0)
    }
    static func run(_ app: NSApplication) -> Never {
        let alone = StartsAlone()
        app.delegate = alone
        app.setActivationPolicy(.prohibited)
        withExtendedLifetime(alone) { app.run() }
        exit(1)
    }
}
