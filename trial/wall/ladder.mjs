/* The ladder of start checks: profiles for the same command that differ by one thing each, tried on a program that only
 * starts, so one run names the smallest change that lets a program start under a wall that denies by default. Each rung
 * is { name, kind, rank, build(network) }: `kind` 'open' (allows everything), 'denials-only' or 'deny-default'; the
 * lower its rank, the less it allows. */
import { wallProfile, denialsOnlyProfile, WIDENINGS, ALLOW_ALL } from './profile.mjs'

export const TOGETHER = 'deny default, widened by all that the language took'

const rung = (name, kind, rank, build) => ({ name, kind, rank, build })
const widened = (input, key, rank) => ({ ...rung(`deny default + ${key}`, 'deny-default', rank, (network) => wallProfile({ ...input, network, widen: [key] })), key })

/* The rungs for the command's folders `input`, `imports` the system's profiles found on this machine: allow-default,
 * denials only, the wall as built, each narrow widening alone, each import, each wide widening alone. */
export function ladder({ imports = [], ...input }) {
  const keys = Object.keys(WIDENINGS)
  const narrow = keys.filter((k) => !WIDENINGS[k].wide), wide = keys.filter((k) => WIDENINGS[k].wide)
  return [
    rung('allow default', 'open', Infinity, () => ALLOW_ALL),
    rung('denials only', 'denials-only', 1000, (network) => denialsOnlyProfile({ ...input, network })),
    rung('deny default as built', 'deny-default', 0, (network) => wallProfile({ ...input, network })),
    ...narrow.map((key, i) => widened(input, key, 10 + i)),
    ...imports.map((name, i) => rung(`deny default, importing ${name}`, 'deny-default', 100 + i, (network) => wallProfile({ ...input, network, imports: [name] }))),
    ...wide.map((key, i) => widened(input, key, 200 + i)),
  ]
}

/* The wall as built with every widening of `keys` at once. */
export const allTogether = (input, keys) => rung(TOGETHER, 'deny-default', 300, (network) => wallProfile({ ...input, network, widen: keys }))

/* The widenings whose own rung the profile language took: the program started, or was ended by a signal after the
 * profile was applied. One that ended with a code of its own (the profile refused) or did not run is left out. */
export const usableWidenings = (results) => results.filter(({ result }) => !result.error && (result.signal || result.status === 0)).map(({ key }) => key)

/* The rung the probes run under: the least allowing one that started, never one that allows everything; null if none. */
export function strictestStarted(tried) {
  const usable = tried.filter(({ rung: r, started }) => started && r.kind !== 'open').map(({ rung: r }) => r)
  return usable.length ? usable.reduce((a, b) => (b.rank < a.rank ? b : a)) : null
}
