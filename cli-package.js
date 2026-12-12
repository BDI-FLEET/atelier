/* atelier · the host's own copy of this package, for a person signed in at it: the package file at CLI_PACKAGE_PATH and
 * the copy's version and commit at CLI_VERSION_PATH. Both live under the shell's own first word, `_atelier`, which no
 * workspace and no app can take: router.js MODULE_ID, the rule of every workspace's and app's name in the shell, begins
 * with a letter or a digit.
 *
 * The copy is a folder the shell's setting `cliPackage` (ATELIER_CLI_PACKAGE) names, holding CLI_PACKAGE_FILE beside
 * CLI_FACTS_FILE, both read at each request. A folder that holds no whole copy, or no setting, is no copy: both
 * addresses answer 404 with NO_COPY. server.js answers them behind its gate, so nobody gets its refusal; and only to a
 * person a gate named, so a shell no gate signs anyone in to, and a guest, get 401 and never the file. One request
 * more, before the gate: a GET of the package file the host opens without a session (its `cliTicket(req)`, by a ticket in
 * the address the host made), answered with the file as to a person signed in; the version and every other path never.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';

/** Where the copy is asked for: the shell's own first word, then `cli`. */
export const CLI_PATH = '/_atelier/cli';
/** The package file, by the name it is kept under and the name a browser saves it as. */
export const CLI_PACKAGE_FILE = 'atelier.tgz';
/** The package file's address. */
export const CLI_PACKAGE_PATH = `${CLI_PATH}/${CLI_PACKAGE_FILE}`;
/** The copy's version and commit's address. */
export const CLI_VERSION_PATH = `${CLI_PATH}/version`;
/** The file beside the package that says its version and the commit it was packed from: `{ "version", "commit" }`. */
export const CLI_FACTS_FILE = 'version.json';
/** What both addresses answer where the host holds no copy. */
export const NO_COPY = 'this host holds no copy of the atelier command';

const said = (v) => typeof v === 'string' && v !== '';

/** The copy in `dir`: its package file, that file's size and the copy's { version, commit }; null when it is not whole. */
async function copyIn(dir) {
  if (!dir) return null;
  const file = path.join(dir, CLI_PACKAGE_FILE);
  try {
    const [stat, raw] = await Promise.all([fs.promises.stat(file), fs.promises.readFile(path.join(dir, CLI_FACTS_FILE), 'utf8')]);
    const { version, commit } = JSON.parse(raw) ?? {};
    return stat.isFile() && said(version) && said(commit) ? { file, size: stat.size, facts: { version, commit } } : null;
  } catch {
    return null;
  }
}

/**
 * A GET or a HEAD of either address, answered from the copy in `dir` to a person `signedIn`: the package file streamed,
 * or its { version, commit }, or NO_COPY; to anyone else 401. → true when it answered; any other request is not the copy's.
 */
export async function serveCliPackage(req, res, pathname, { dir, signedIn }) {
  if (pathname !== CLI_PACKAGE_PATH && pathname !== CLI_VERSION_PATH) return false;
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const headers = { 'Cache-Control': 'no-store' };
  if (!signedIn) {
    res.writeHead(401, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not signed in');
    return true;
  }
  const copy = await copyIn(dir);
  if (!copy) {
    res.writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(NO_COPY);
  } else if (pathname === CLI_VERSION_PATH) {
    res.writeHead(200, { ...headers, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(copy.facts));
  } else {
    res.writeHead(200, { ...headers, 'Content-Type': 'application/gzip', 'Content-Length': copy.size, 'Content-Disposition': `attachment; filename="${CLI_PACKAGE_FILE}"` });
    if (req.method === 'HEAD') res.end();
    else pipeline(fs.createReadStream(copy.file), res, () => {});
  }
  return true;
}

/**
 * A GET of the package file that `opens(req)` (the host's cliTicket, hosted.js) says yes to, answered from the copy in
 * `dir` as to a person signed in. → true when it answered; a HEAD, the version, any other path, no `opens` or a no: false,
 * `opens` not asked unless it is a GET of the package file, and the gate answers as before.
 */
export async function serveCliPackageByTicket(req, res, pathname, { dir, opens }) {
  if (!opens || req.method !== 'GET' || pathname !== CLI_PACKAGE_PATH || !(await opens(req))) return false;
  return serveCliPackage(req, res, pathname, { dir, signedIn: true });
}
