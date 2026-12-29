// What an app that updates itself reads from the network: the signed list of versions, and nothing it was not built to look
// for. Every address is made from the repository built into the app, never from a default, the environment, a file or the
// list, and is asked over https at the release host's own hosts alone, wherever that host sends it on to.
import Foundation

enum UpdateFeed {
    /// The most bytes a list may have (SignedList.most), how long an answer may pause, and how long the whole may take, in seconds.
    static let idle: TimeInterval = 20, listWithin: TimeInterval = 60
    /// How often one ask may be sent on.
    static let hops = 5

    /// The list of the release marked latest of `repository`, `<owner>/<name>`; nil for a word that names none.
    static func list(in repository: String) -> URL? { at(repository, "latest/download/\(AppUpdate.name)") }
    /// The file `file` of the release of `version`.
    static func file(_ file: String, of version: String, in repository: String) -> URL? { at(repository, "download/app-\(version)/\(file)") }
    private static func at(_ repository: String, _ rest: String) -> URL? {
        guard repository.range(of: "^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$", options: .regularExpression) != nil, !repository.split(separator: "/").contains(where: { $0.allSatisfy { $0 == "." } }) else { return nil }
        return URL(string: "https://github.com/\(repository)/releases/\(rest)")
    }

    /// Whether `url` is asked at all, first or on being sent there: https at the release host, or at a host its files are on.
    static func allows(_ url: URL) -> Bool {
        guard url.scheme?.lowercased() == "https", url.port == nil || url.port == 443, url.user == nil, url.password == nil, let host = url.host?.lowercased() else { return false }
        return host == "github.com" || host.hasSuffix(".githubusercontent.com")
    }

    /// Whether her host answers at `host` now, whatever it says but that it failed: not over no network, a network that asks
    /// for a sign-in of its own first, or while the host is down.
    static func answers(_ host: String) -> Bool {
        guard let url = URL(string: host), url.scheme?.lowercased() == "https" else { return false }
        do { try Fetch.run(url, most: SignedList.most, idle: 8, within: 8, allows: { $0.scheme == url.scheme && $0.host == url.host }) { _ in }; return true } catch {
            switch error as? Fetch.Failed {
            case .status(let said)?: return (300..<500).contains(said)
            case .address?, .tooLarge?: return true
            default: return false
            }
        }
    }

    /// The bytes of the list at `url`.
    static func read(_ url: URL) throws -> Data {
        var all = Data()
        try Fetch.run(url, most: SignedList.most, idle: idle, within: listWithin) { all.append($0) }
        return all
    }
}

/// One ask of one address, its answer handed on in pieces as it comes and stopped at the most it may have. It keeps and
/// sends no cookie, no sign-in and no cache, and names neither this Mac nor the app's version.
final class Fetch: NSObject, URLSessionDataDelegate {
    enum Failed: Error, Equatable { case address, status(Int), tooLarge, network(String) }
    private let most: Int, allows: (URL) -> Bool, take: (Data) throws -> Void, done = DispatchSemaphore(value: 0)
    private var had = 0, hops = 0, failed: Error?

    private init(most: Int, allows: @escaping (URL) -> Bool, take: @escaping (Data) throws -> Void) { self.most = most; self.allows = allows; self.take = take }

    /// `url` asked, off the main thread, `take` given what comes; throws where it is not allowed, not answered with the file
    /// itself, longer than `most`, silent for `idle` seconds or not whole `within` that many.
    static func run(_ url: URL, most: Int, idle: TimeInterval, within: TimeInterval, allows: @escaping (URL) -> Bool = UpdateFeed.allows, take: @escaping (Data) throws -> Void) throws {
        guard allows(url) else { throw Failed.address }
        let one = Fetch(most: most, allows: allows, take: take), how = URLSessionConfiguration.ephemeral
        how.httpCookieStorage = nil; how.urlCache = nil; how.urlCredentialStorage = nil
        how.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        how.timeoutIntervalForRequest = idle
        how.timeoutIntervalForResource = within
        how.httpAdditionalHeaders = ["User-Agent": Says.name, "Accept-Encoding": "identity"]
        let session = URLSession(configuration: how, delegate: one, delegateQueue: nil)
        session.dataTask(with: url).resume()
        one.done.wait()
        session.invalidateAndCancel()
        if let failed = one.failed { throw failed }
    }

    private func fail(_ why: Error, _ task: URLSessionTask) { if failed == nil { failed = why }; task.cancel() }

    func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        hops += 1
        guard hops <= UpdateFeed.hops, let to = newRequest.url, allows(to) else { fail(Failed.address, task); completionHandler(nil); return }
        completionHandler(newRequest)
    }
    func urlSession(_ s: URLSession, dataTask task: URLSessionDataTask, didReceive response: URLResponse, completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if failed == nil, status != 200 { fail(Failed.status(status), task) } else if response.expectedContentLength > Int64(most) { fail(Failed.tooLarge, task) }
        completionHandler(failed == nil ? .allow : .cancel)
    }
    func urlSession(_ s: URLSession, dataTask task: URLSessionDataTask, didReceive data: Data) {
        guard failed == nil else { return }
        had += data.count
        guard had <= most else { return fail(Failed.tooLarge, task) }
        do { try take(data) } catch { fail(error, task) }
    }
    func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if failed == nil, let error { failed = Failed.network(error.localizedDescription) }
        done.signal()
    }
}
