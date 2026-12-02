// The README's table of every command holds each verb cli.js' usage lists, one row each: a verb added to the usage and
// not to the table fails here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { read } from './ours.js'

const USAGE = /const USAGE = `([^`]*)`/.exec(read('cli.js'))[1]
const TABLE = /\n## Every command\n([\s\S]*?)(?=\n## )/.exec(read('README.md'))?.[1] ?? ''

/* The commands one usage line names: the words after `atelier` up to the first argument or option, each of `a|b` and
 * `a | b` its own, and a sub-verb its words name after `;` or `·` (`agent new`, `agent rm`). */
function commandsOf(line) {
  const [said, words = ''] = line.trim().split(/\s{2,}/)
  const places = []
  let or = false
  for (const t of said.split(' ').slice(1)) {
    if (t === '|') { or = true; continue }
    if (!/^[a-z]+(\|[a-z]+)*$/.test(t)) break
    if (or) places.at(-1).push(...t.split('|'))
    else places.push(t.split('|'))
    or = false
  }
  if (!places.length) return []
  const named = places.reduce((all, place) => all.flatMap((a) => place.map((p) => (a ? `${a} ${p}` : p))), [''])
  const subs = [...words.matchAll(new RegExp(`(?:^|[;·]\\s*)${places[0][0]} ([a-z]+)\\b`, 'g'))].map((m) => `${places[0][0]} ${m[1]}`)
  return [...named, ...subs]
}

test('every command cli.js lists in its usage has its own row in the README\'s table of every command', () => {
  const commands = USAGE.split('\n').slice(1).flatMap(commandsOf)
  assert.ok(commands.includes('data pull') && commands.includes('agent rm') && commands.includes('help'))
  const rowOf = (c) => new RegExp(`^\\| \`atelier ${c}(?=\`| [^a-z])`, 'm')
  assert.deepEqual(commands.filter((c) => !rowOf(c).test(TABLE)), [])
})
