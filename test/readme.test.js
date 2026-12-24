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

test('the README\'s column of what each command does inside a sandbox starts every cell with one of the four words Start here defines', () => {
  const said = TABLE.split('\n').filter((l) => /^\| `atelier/.test(l)).map((l) => l.split(/(?<!\\)\|/).at(-2).trim())
  assert.ok(said.length > 40)
  const WORDS = ['yes', 'machine only', 'not in a sandbox', 'local']
  assert.deepEqual(said.filter((cell) => !WORDS.some((w) => new RegExp(`^${w}( · | \\(exit \\d\\)|$| for )`).test(cell))), [])
  const start = /\n## Start here\n([\s\S]*?)(?=\n## )/.exec(read('README.md'))[1]
  assert.deepEqual(WORDS.filter((w) => !start.includes(`**${w}**`)), [], 'Start here defines each')
})

test('every link of the README to a heading of its own lands on one', () => {
  const readme = read('README.md')
  const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-')
  const headings = new Set([...readme.matchAll(/^#{1,6} (.+)$/gm)].map((m) => slug(m[1])))
  const links = [...readme.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1])
  assert.ok(links.length > 10)
  assert.deepEqual([...new Set(links.filter((l) => !headings.has(l)))], [])
  // and every link into a page of docs/ lands on one of its headings, the Atelier app's own among them
  const app = [...read('mac-app/Sources/main.swift').matchAll(/\\\(docsBuiltFor\)\/([A-Z]+\.md)#([^"]+)"/g)].map((m) => [`docs/${m[1]}`, m[2]])
  assert.equal(app.length, 1)
  const into = [...readme.matchAll(/\]\((docs\/[A-Z]+\.md)#([^)]+)\)/g)].map((m) => [m[1], m[2]]).concat(app)
  assert.ok(into.length > 3)
  const missed = into.filter(([file, anchor]) => ![...read(file).matchAll(/^#{1,6} (.+)$/gm)].some((m) => slug(m[1]) === anchor))
  assert.deepEqual(missed, [])
})
