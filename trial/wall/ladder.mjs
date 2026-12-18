/* The ladder of start checks: the walls the probes may run under, each tried first on a program that only starts, so a
 * macOS on which the wall as built no longer starts a program is seen at once. Each rung is { name, kind, rank,
 * build(network) }: `kind` 'deny-default' or 'denials-only'; the lower its rank, the less it allows. */
import { wallProfile, denialsOnlyProfile } from './profile.mjs'

const rung = (name, kind, rank, build) => ({ name, kind, rank, build })

/* The rungs for the command's folders `input`, `imports` the system's profiles found on this machine: the wall as built,
 * the wall as built starting from each of them, and denials only. Each builds for the network or not, and `unasked` for a
 * command that ran without her press, which is handed no folder for writing: the one given for writing read alone. */
const handed = (input, unasked) => (unasked ? { ...input, read: [...input.read, ...input.write], write: [] } : input)
export function ladder({ imports = [], ...input }) {
  return [
    rung('deny default as built', 'deny-default', 0, (network, unasked) => wallProfile({ ...handed(input, unasked), network })),
    ...imports.map((name, i) => rung(`deny default, importing ${name}`, 'deny-default', 1 + i, (network, unasked) => wallProfile({ ...handed(input, unasked), network, imports: [name] }))),
    rung('denials only', 'denials-only', 1000, (network, unasked) => denialsOnlyProfile({ ...handed(input, unasked), network })),
  ]
}

/* The rung the probes run under: the least allowing one that started; null if none. */
export function strictestStarted(tried) {
  const usable = tried.filter(({ started }) => started).map(({ rung: r }) => r)
  return usable.length ? usable.reduce((a, b) => (b.rank < a.rank ? b : a)) : null
}
