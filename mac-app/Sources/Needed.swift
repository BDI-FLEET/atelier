// What macOS asks her about only when a command her agent runs first reaches for it: the app declares each (its usage text
// and entitlement, README.md), asks for none, and reads what macOS last answered.
import AVFoundation
import AppKit
import Contacts
import CoreBluetooth
import EventKit
import Photos

enum Needed: Int, CaseIterable {
    case microphone, camera, bluetooth, contacts, calendar, reminders, photos

    /// What macOS says of it, in the numbers all its frameworks count by. `kept`: refused by a rule of this Mac she cannot
    /// change; `partly`: a part of it, such as adding to the calendar alone.
    enum State: Int { case notAsked, kept, refused, allowed, partly }

    var name: String {
        switch self {
        case .microphone: return Says.microphone
        case .camera: return Says.camera
        case .bluetooth: return Says.bluetooth
        case .contacts: return Says.contacts
        case .calendar: return Says.calendar
        case .reminders: return Says.reminders
        case .photos: return Says.photos
        }
    }
    /// What macOS holds for Atelier now, nil where it says something this app does not know. Each call only reads: none
    /// of them raises macOS's question. Off the main thread.
    func seen() -> State? {
        let said: Int
        switch self {
        case .microphone: said = AVCaptureDevice.authorizationStatus(for: .audio).rawValue
        case .camera: said = AVCaptureDevice.authorizationStatus(for: .video).rawValue
        case .bluetooth: said = CBManager.authorization.rawValue
        case .contacts: said = CNContactStore.authorizationStatus(for: .contacts).rawValue
        case .calendar: said = EKEventStore.authorizationStatus(for: .event).rawValue
        case .reminders: said = EKEventStore.authorizationStatus(for: .reminder).rawValue
        case .photos: said = PHPhotoLibrary.authorizationStatus(for: .readWrite).rawValue
        }
        return State(rawValue: said)
    }
    static func all() -> [Needed: State] { Dictionary(uniqueKeysWithValues: allCases.compactMap { one in one.seen().map { (one, $0) } }) }

    static func word(_ state: State) -> String {
        switch state {
        case .notAsked: return Says.neededNotAsked
        case .allowed: return Says.stepGiven
        case .partly: return Says.neededPartly
        case .refused, .kept: return Says.neededRefused
        }
    }
    /// Its list in System Settings.
    var settings: URL? {
        let list: String
        switch self {
        case .microphone: list = "Microphone"
        case .camera: list = "Camera"
        case .bluetooth: list = "Bluetooth"
        case .contacts: list = "Contacts"
        case .calendar: list = "Calendars"
        case .reminders: list = "Reminders"
        case .photos: list = "Photos"
        }
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_\(list)")
    }

    /// What macOS wants declared before it asks: the usage texts, and the entitlement of the hardened runtime where it has one.
    var declared: (texts: [String], entitlement: String?) {
        switch self {
        case .microphone: return (["Microphone"], "device.audio-input")
        case .camera: return (["Camera"], "device.camera")
        case .bluetooth: return (["BluetoothAlways"], nil)
        case .contacts: return (["Contacts"], "personal-information.addressbook")
        case .calendar: return (["Calendars", "CalendarsFullAccess", "CalendarsWriteOnlyAccess"], "personal-information.calendars")
        case .reminders: return (["Reminders", "RemindersFullAccess"], nil)
        case .photos: return (["PhotoLibrary", "PhotoLibraryAdd"], "personal-information.photos-library")
        }
    }
    /// Those `info`, the app's Info.plist, has not every text of, or that lack their entitlement among `held`, nil for an
    /// app that needs none.
    static func undeclared(info: [String: Any], held: ((String) -> Bool)?) -> [Needed] {
        allCases.filter { one in
            !one.declared.texts.allSatisfy { (info["NS\($0)UsageDescription"] as? String)?.isEmpty == false }
                || one.declared.entitlement.map { name in held.map { !$0("com.apple.security.\(name)") } ?? false } == true
        }
    }
    /// Whether this very app holds the entitlement named; nil where it does not run under the hardened runtime.
    static func held() -> ((String) -> Bool)? {
        var code: SecCode?, still: SecStaticCode?, info: CFDictionary?
        guard SecCodeCopySelf([], &code) == errSecSuccess, let code, SecCodeCopyStaticCode(code, [], &still) == errSecSuccess, let still,
              SecCodeCopySigningInformation(still, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess,
              let flags = (info as? [String: Any])?[kSecCodeInfoFlags as String] as? UInt32, flags & SecCodeSignatureFlags.runtime.rawValue != 0 else { return nil }
        return { name in SecTaskCreateFromSelf(nil).flatMap { SecTaskCopyValueForEntitlement($0, name as CFString, nil) } as? Bool == true }
    }
}
