// The page a person downloads the app from (docs/download/index.html): the download it offers for her system and chip,
// both where the chip cannot be told, none as her own where there is no app for her system, and the names and the oldest
// macOS it says, which are the ones the app is built and released by.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { execFileSync } from 'node:child_process'
import { read } from './ours.js'
import { MAC_TOOLS } from './on-windows.js'

const PAGE = read('docs/download/index.html')
const choice = /<script id="choice">([\s\S]*?)<\/script>/.exec(PAGE)[1]
const { systemOf, chipOf, offerFor, repositoryOf, addressOf } = vm.runInNewContext(`${choice}\n;({ systemOf, chipOf, offerFor, repositoryOf, addressOf })`)

const AGENT = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
  chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
}
/* What the page offers in a browser that says this much of itself: its buttons, and its small links. */
const offered = ({ userAgent, maxTouchPoints = 0, architecture, renderer = '' }) => {
  const { main, others } = offerFor(systemOf({ userAgent, maxTouchPoints }), chipOf({ architecture, renderer }))
  return { main: [...main], others: [...others] }
}

test('on a Mac whose browser says its chip, the one button is that chip\'s and the other is a link', () => {
  const apple = { main: ['apple'], others: ['intel'] }, intel = { main: ['intel'], others: ['apple'] }
  assert.deepEqual(offered({ userAgent: AGENT.mac, architecture: 'arm' }), apple)
  assert.deepEqual(offered({ userAgent: AGENT.mac, architecture: 'x86' }), intel)
  assert.deepEqual(offered({ userAgent: AGENT.mac, renderer: 'Apple M1, or similar' }), apple)
  assert.deepEqual(offered({ userAgent: AGENT.mac, renderer: 'Intel(R) HD Graphics 400, or similar' }), intel)
})

test('on a Mac whose browser does not say its chip, though its user agent says Intel, both are buttons', () => {
  for (const renderer of ['Apple GPU', 'Generic Renderer', '']) assert.deepEqual(offered({ userAgent: AGENT.mac, renderer }), { main: ['apple', 'intel'], others: [] }, renderer)
})

test('where there is no app for the system no download is offered as hers, an iPad that calls itself a Mac among them', () => {
  const notYet = { main: [], others: ['apple', 'intel'] }
  for (const name of ['windows', 'linux', 'chromebook', 'iphone', 'android']) assert.deepEqual(offered({ userAgent: AGENT[name], architecture: 'x86' }), notYet, name)
  assert.deepEqual(offered({ userAgent: AGENT.mac, maxTouchPoints: 5 }), notYet, 'an iPad')
  assert.equal(systemOf({ userAgent: AGENT.mac, maxTouchPoints: 5, userAgentData: { platform: 'macOS' } }), 'Mac', 'a Mac with a touch screen')
  assert.deepEqual(offered({ userAgent: 'a browser of no known system' }), { main: ['apple', 'intel'], others: [] })
})

test('each download is the file mac-app/release.sh puts on every release, in the latest one of the page\'s repository', { skip: MAC_TOOLS }, () => {
  const lasting = /^lasting\(\) \{.*\}$/m.exec(read('mac-app/release.sh'))[0]
  for (const kind of ['apple', 'intel']) {
    const file = execFileSync('/bin/bash', ['-c', `${lasting}\nlasting ${kind} dmg`], { encoding: 'utf8' }).trim()
    assert.equal(addressOf(kind, 'someone/atelier'), `https://github.com/someone/atelier/releases/latest/download/${file}`)
  }
  assert.equal(repositoryOf('', { hostname: 'someone.github.io', pathname: '/atelier/download/' }), 'someone/atelier')
  assert.equal(repositoryOf('another/atelier', { hostname: 'someone.github.io', pathname: '/atelier/download/' }), 'another/atelier')
  assert.equal(repositoryOf('', { hostname: 'www.example.com', pathname: '/download/' }), null)
})

test('the oldest macOS the page names is the one the app opens on', () => {
  const oldest = /<key>LSMinimumSystemVersion<\/key><string>(\d+)\.0<\/string>/.exec(read('mac-app/build.sh'))[1]
  assert.ok(PAGE.includes(`macOS ${oldest} or newer`))
})
