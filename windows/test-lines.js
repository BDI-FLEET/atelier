/* A reporter of node's test runner: one JSON line for each test that ended, and one for the whole run. A file that broke
 * before its tests ran is one failed test, its reason the first error the file printed. */
const ERROR_LINE = /^\s*(?:\w*Error\b.*|.*\bError \[\w+\].*)$/m;
const own = (error) => (error?.cause instanceof Error ? error.cause : error);
const firstLine = (text) => String(text).split('\n')[0].trim();

export default async function* testLines(source) {
  const printed = new Map();
  for await (const { type, data } of source) {
    if (type === 'test:stderr' && data.file) printed.set(data.file, (printed.get(data.file) ?? '') + data.message);
    if (type === 'test:summary' && !data.file) yield `${JSON.stringify({ counts: data.counts })}\n`;
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    const { error, type: kind } = data.details ?? {}, broke = error && data.file === data.name && ERROR_LINE.exec(printed.get(data.file) ?? '');
    yield `${JSON.stringify({
      ok: type === 'test:pass', kind, file: data.file ?? null, name: data.name, skipped: data.skip !== undefined, reason: typeof data.skip === 'string' ? data.skip : null,
      failure: error?.failureType ?? null, why: broke ? firstLine(broke[0].trim()) : error ? firstLine(own(error)?.message ?? error.cause ?? error.message) : null,
    })}\n`;
  }
}
