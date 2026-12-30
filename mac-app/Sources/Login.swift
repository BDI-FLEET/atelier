// Whether macOS opens Atelier as she logs in to this Mac, by macOS's own login items. How it stands is macOS's word each
// time it is asked, since she can change it in System Settings too; the app keeps only that it once switched it on by itself.
import AppKit
import ServiceManagement

struct LoginItem {
    /// `refused`: registered, and not allowed in System Settings. `elsewhere`: this copy is not the installed one, and leaves
    /// the login item alone.
    enum Stands { case on, off, refused, elsewhere }

    /// The app's own default that says it was switched on by itself, or that she chose herself.
    static let onceKey = "loginItemOnce"
    static let settings = URL(string: "x-apple.systempreferences:com.apple.LoginItems-Settings.extension")

    var stands: () -> Stands = LoginItem.seen
    var set: (Bool) throws -> Void = { on in
        if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
    }

    private static func seen() -> Stands {
        guard installed(Bundle.main.bundlePath, identifier: Bundle.main.bundleIdentifier, folders: UpdaterPlace.folders(home: accountHome())) else { return .elsewhere }
        switch SMAppService.mainApp.status {
        case .enabled: return .on
        case .requiresApproval: return .refused
        default: return .off
        }
    }
    /// Whether the app at `app` is Atelier itself in one of the Applications `folders`: macOS knows a login item by the app's
    /// identifier, so a build beside the installed one would speak for it.
    static func installed(_ app: String, identifier: String?, folders: [String]) -> Bool {
        identifier == Signature.app && UpdaterPlace.of(app, folders: folders) != .elsewhere
    }
}
