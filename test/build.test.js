// Build-pipeline characterization — locks getJsx/getCss BEFORE Phase 1 splits
// atelier.js into build.js. If the compiled output shape changes during the
// split, these break.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getJsx, getCss } from '../build.js'
import { buildProblems } from '../gate.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ATELIER_DIR = path.resolve(HERE, '..')
const ALPHA = path.join(HERE, 'fixtures', 'ws-basic', 'alpha', 'frontend.jsx')

test('getJsx transforms JSX to ESM with the React.createElement factory', async () => {
  const out = await getJsx(ALPHA)
  assert.match(out.content, /React\.createElement/)
  assert.match(out.contentType, /javascript/)
})

test('getCss compiles Tailwind from a stylesheet + scan sources', async () => {
  const css = path.join(HERE, 'fixtures', 'tw.css')
  const out = await getCss(css, [ALPHA], ATELIER_DIR)
  assert.match(out.contentType, /text\/css/)
  assert.ok(out.content.length > 0, 'expected non-empty compiled CSS')
})

// a module folder in a temp dir: `files` { name: text }
function moduleWith(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-page-imports-'))
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text)
  return dir
}

const REACT = `import { useEffect, useState } from 'react'
export default function Module() { const [n] = useState(0); useEffect(() => {}, []); return <div>{n}</div> }
`
const REACT_SAID = 'line 1 imports "react", which a module\'s page cannot resolve: React is there as window.React · write const { useEffect, useState } = React'

test('a page file that imports a name no module page resolves does not build: the line, the import and what to write instead, in the first line of the error', async () => {
  const dir = moduleWith({
    'frontend.jsx': REACT,
    'chart.jsx': `// a chart\nexport const x = 1\nimport { format } from 'date-fns'\n`,
    'portal.jsx': `import * as RD from 'react-dom'\nexport const p = RD\n`,
  })
  try {
    await assert.rejects(getJsx(path.join(dir, 'frontend.jsx')), (e) => e.message.split('\n')[0] === REACT_SAID)
    await assert.rejects(getJsx(path.join(dir, 'chart.jsx')), (e) => e.message.split('\n')[0]
      === 'line 3 imports "date-fns", which a module\'s page cannot resolve (only @atelier/kit is imported by name) · copy what you need into the module\'s folder and import it by a relative path')
    await assert.rejects(getJsx(path.join(dir, 'portal.jsx')), (e) => e.message.split('\n')[0]
      === 'line 1 imports "react-dom", which a module\'s page cannot resolve: ReactDOM is there as window.ReactDOM · write const { createPortal } = ReactDOM')
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('what a module page resolves builds: @atelier/kit, a relative or absolute path, a full URL, and the words of an import inside a string or a comment', async () => {
  const dir = moduleWith({
    'frontend.jsx': `import { Button } from '@atelier/kit'
import { helper } from './helper.js'
import '/modules/global/other/x.js'
import confetti from 'https://esm.sh/canvas-confetti@1'
// import { useState } from 'react'
const sample = "import { useState } from 'react'"
const later = () => import('./later.js')
export default function Module() { return <pre>{sample}</pre> }
`,
  })
  try {
    const out = await getJsx(path.join(dir, 'frontend.jsx'))
    assert.match(out.content, /from "@atelier\/kit"/)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test("the package gate refuses a page file's import that will not resolve, naming the file; a backend's helper and a chrome may import packages", async () => {
  const page = moduleWith({ 'frontend.jsx': `import { Chart } from './chart.jsx'\nexport default function M() { return <Chart /> }\n`, 'chart.jsx': REACT.replace('export default function Module', 'export function Chart'),
    'db.js': `import Database from 'better-sqlite3'\nexport const db = Database\n`, 'backend.js': `import { db } from './db.js'\nexport default { mountRoutes() { return db } }\n` })
  const chrome = moduleWith({ 'frontend.jsx': REACT })
  try {
    assert.deepEqual(await buildProblems(page), [`chart.jsx: ${REACT_SAID}`])
    assert.deepEqual(await buildProblems(chrome, { isChrome: true }), [])
  } finally { for (const d of [page, chrome]) fs.rmSync(d, { recursive: true, force: true }) }
})
