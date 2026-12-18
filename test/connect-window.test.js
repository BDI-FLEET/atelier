// Which run holds the line where this computer stays connected (connect-window.js): a window never holds it once its
// setup is done, it hands the line to the background and ends saying so; a background started while a window holds the
// line waits and takes it; a window ended by Ctrl-C leaves the computer connected. Played in one process against a
// stand-in host: staying connected is a stand-in whose start begins a background run here, never the system's tool.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { holdLine, givingAt, LINE_SAYS } from '../connect-line.js'
import { backgroundRun, windowRun, movedToThisCopy } from '../connect-window.js'
import { STAY_SAYS } from '../connect-stay.js'
import { readState } from '../connect-state.js'
import { setupAt, terminalAsker, TERMINAL_SAYS } from '../connect-terminal.js'
import { liveAt } from '../connect-state.js'
import { terminalUi } from '../terminal-select.js'
import { machineHost, SESSION, within } from './connect-host.js'
import { PERSON, MACHINE, OURS_PEM, FOLDER, ASK, CHAT_BOUNDS, world, asked } from './connect-world.js'
import { fakeTerminal, KEYS } from './terminal-screen.js'

const { down, space, enter, ctrlC } = KEYS
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const QUICK = { retryFirstMs: 10, retryMaxMs: 40, watchMs: 20, yieldLookMs: 20 }
/* Whether `promise` settles within `ms`. */
const settles = (promise, ms) => Promise.race([promise.then(() => true, () => true), sleep(ms).then(() => false)])
/* The run holding the line once `pred` holds of it, or null past `ms`. */
async function holder(url, pred, ms = 3000) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(20)) { const r = await liveAt(url, 'running'); if (r && pred(r)) return r }
  return null
}

/* A computer, its stand-in host and a terminal: `stay` is staying connected as a stand-in, on as `on`, whose start()
 * begins the background run in this process unless `refuse` says to refuse that start. */
async function bench({ on = false, refuse = () => false } = {}) {
  const w = world(), host = await machineHost({ key: OURS_PEM }), t = fakeTerminal({ columns: 200 })
  process.env.XDG_CONFIG_HOME = w.config
  fs.mkdirSync(path.join(w.config, 'atelier'), { recursive: true })
  fs.writeFileSync(path.join(w.config, 'atelier', 'machine.json'), JSON.stringify({ [host.url]: { machine: MACHINE } }))
  const win = new AbortController(), bg = new AbortController(), said = { window: [], background: [] }
  const ui = terminalUi(t.input, t.screen, { env: {}, settleMs: 0, interrupted: () => win.abort() })
  const lineOf = (o) => ({ host: host.url, session: SESSION, expires: '2027-01-11T10:00:00.000Z', person: PERSON, name: 'Ana\'s MacBook', system: 'darwin', home: w.home,
    settings: QUICK, chats: { root: w.root, env: { PATH: w.bin } }, ...o })
  const stay = {
    on, well: true, starts: 0, run: null,
    async start() {
      stay.starts++
      if (refuse(stay.starts)) return { started: false }
      stay.run ??= backgroundRun({ host: host.url, say: (s) => said.background.push(s), signal: bg.signal, pause: () => sleep(20),
        hold: (door) => holdLine(lineOf({ door, background: true, signal: bg.signal, say: (s) => said.background.push(s) })) })
      return { started: true }
    },
    async set(want) { stay.on = want; if (want) await stay.start(); return { said: 'set up' } },
  }
  const give = () => setupAt(ui, { cwd: w.inv, stay, system: 'darwin' })
  const window = (held = null) => windowRun({
    host: host.url, held, stay, say: (s) => { said.window.push(s); ui.print(s) }, signal: win.signal, settings: { handOverMs: 1500, watchMs: 20 },
    heldSetup: () => give()(givingAt({ host: host.url, person: PERSON, ctx: w.ctx }), win.signal),
    hold: ({ setup, handsOver, yieldsWhen }) => holdLine(lineOf({ ...(setup ? { give: give() } : {}), handsOver, yieldsWhen, asker: terminalAsker(ui), signal: win.signal, say: (s) => { said.window.push(s); ui.print(s) } })),
  })
  const end = async (run) => { win.abort(); bg.abort(); await run; await stay.run; await host.close(); fs.rmSync(w.top, { recursive: true, force: true }) }
  return { w, host, t, stay, said, window, end, win, lineOf }
}

test('a window whose setup switches staying connected on hands the line to the background, says the computer is connected and stays connected, and ends', async () => {
  const b = await bench()
  const run = b.window()
  try {
    await b.t.answer([[TERMINAL_SAYS.setupMeans, enter], [TERMINAL_SAYS.another, enter], [TERMINAL_SAYS.stay, enter]])
    assert.equal(await settles(run, 3000), true, 'the window ends once the background holds the line')
    assert.deepEqual(await run, { code: 0, said: LINE_SAYS.staysConnected })
    assert.deepEqual(b.said.window.filter((t) => !t.startsWith(LINE_SAYS.kernelKey('').split(':')[0])), [], 'the window said nothing of a line of its own, only the system\'s key it took')
    assert.ok(await holder(b.host.url, (r) => r.background && r.connected), 'the background holds the line, connected')
    assert.equal(b.host.opened(), 1, 'only the background opened a line')
  } finally { await b.end(run) }
})

test('a window started where this computer stays connected and nothing holds the line starts the background, gives through it, and never holds the line itself', async () => {
  const b = await bench({ on: true })
  const run = b.window()
  try {
    await b.t.answer([[TERMINAL_SAYS.changeMeans, enter]])
    assert.equal(await settles(run, 3000), true, 'the window ends')
    assert.deepEqual(await run, { code: 0, said: LINE_SAYS.staysConnected })
    assert.ok(b.stay.starts >= 1, 'the background was started')
    assert.ok(await holder(b.host.url, (r) => r.background && r.connected), 'the background holds the line')
    assert.equal(b.host.opened(), 1, 'the window opened no line of its own')
  } finally { await b.end(run) }
})

test('a window started while the background holds the line gives through it and ends saying the computer is connected and stays connected', async () => {
  const b = await bench({ on: true })
  await b.stay.start()
  await within(b.host.open(), 'the background\'s line')
  assert.ok(await holder(b.host.url, (r) => r.background && r.connected))
  const run = b.window(await liveAt(b.host.url, 'running'))
  try {
    await b.t.answer([[TERMINAL_SAYS.changeMeans, enter]])
    assert.deepEqual(await within(run, 'the window\'s end'), { code: 0, said: LINE_SAYS.staysConnected })
  } finally { await b.end(run) }
})

test('Ctrl-C at the setup while the background holds the line leaves the computer connected', async () => {
  const b = await bench({ on: true })
  const run = b.window()
  try {
    await b.t.shows(TERMINAL_SAYS.changeMeans)
    b.t.press(ctrlC)
    assert.equal(await settles(run, 3000), true, 'the window ends')
    assert.ok(await holder(b.host.url, (r) => r.background), 'the background holds the line')
  } finally { await b.end(run) }
})

test('a window that holds the line where this computer stays connected, because the background did not start, leaves the computer connected when ended by Ctrl-C', async () => {
  const b = await bench({ on: true, refuse: (n) => n === 1 })
  const run = b.window()
  try {
    await b.t.answer([[TERMINAL_SAYS.changeMeans, enter]])
    await within(b.host.open(), 'the window\'s own line')
    assert.ok(await holder(b.host.url, (r) => !r.background), 'the window holds the line')
    b.win.abort()
    assert.equal(await settles(run, 3000), true, 'the window ends')
    assert.deepEqual(await run, { code: 0, said: LINE_SAYS.handedOver })
    assert.ok(await holder(b.host.url, (r) => r.background), 'the background holds the line once the window ended')
  } finally { await b.end(run) }
})

test('her chats and a folder given in the setup that hands the line over are open and given on the background\'s line, as she chose them', async () => {
  const b = await bench()
  const run = b.window()
  try {
    await b.t.answer([[TERMINAL_SAYS.setupMeans, down, enter], [TERMINAL_SAYS.another, down, space, enter], [TERMINAL_SAYS.stay, enter]])
    assert.deepEqual((await within(run, 'the window\'s end')).said, LINE_SAYS.staysConnected)
    const r = await within(b.host.reportWhere((x) => x.allowed.length === 1), 'the background\'s report')
    assert.deepEqual(r.allowed.map((a) => a.folder), ['Documents/invoices'])
    assert.equal(r.chats.on, true, 'her chats stay open across the hand-over')
  } finally { await b.end(run) }
})

test('a window holding the line because the background did not start lets it go once a background waits to take it, and ends saying the computer stays connected', async () => {
  const b = await bench({ on: true, refuse: (n) => n === 1 })
  const run = b.window()
  try {
    await b.t.answer([[TERMINAL_SAYS.changeMeans, enter]])
    await within(b.host.open(), 'the window\'s own line')
    assert.ok(b.said.window.includes(LINE_SAYS.notStarted), 'the window says the system did not start it, and what to type')
    assert.ok(await holder(b.host.url, (r) => !r.background), 'the window holds the line')
    await b.stay.start()
    assert.deepEqual(await within(run, 'the window\'s end'), { code: 0, said: LINE_SAYS.staysConnected })
    assert.ok(await holder(b.host.url, (r) => r.background && r.connected), 'the background holds the line')
  } finally { await b.end(run) }
})

test('after an update the background lets its line go only with nothing in hand, no run holds the line as the system is asked to start the new copy, and where that start is refused it holds the line again', async () => {
  const b = await bench({ on: true })
  const bg = new AbortController(), seen = []
  let replaced = false
  const run = backgroundRun({ host: b.host.url, say: () => {}, signal: bg.signal, pause: () => sleep(20),
    moved: async () => { seen.push({ holder: await liveAt(b.host.url, 'running'), opened: b.host.opened() }); replaced = false; return seen.length > 1 },
    hold: (door) => holdLine(b.lineOf({ door, background: true, signal: bg.signal, say: () => {}, settings: QUICK, yieldsWhen: () => replaced })) })
  try {
    await within(b.host.open(), 'the background\'s line')
    b.host.join()
    await b.host.send({ joined: { agent: 'Bayard', pageEntries: 50, folderEntries: 1000, chats: CHAT_BOUNDS } })
    await asked(b.host, FOLDER, ASK)
    replaced = true
    await sleep(300)
    assert.deepEqual(seen, [], 'a request waiting for her answer keeps the line where it is')
    await b.host.send({ over: ASK })
    await within(b.host.open(1), 'the line held again after the refused start')
    assert.deepEqual(seen[0], { holder: null, opened: 1 }, 'no run held the line while the system was asked')
    assert.ok(await holder(b.host.url, (r) => r.background), 'the start refused, the run before holds the line again')
    replaced = true
    assert.equal(await settles(run, 3000), true, 'the start taken, the run before ends')
    assert.equal(seen[1].holder, null, 'and again no run held the line while the system was asked')
    assert.equal(await liveAt(b.host.url, 'running'), null, 'nothing holds the line once it ended, for the new copy to take')
  } finally { bg.abort(); await run; await b.end(Promise.resolve()) }
})

test('a window of a new copy moves a background of the copy before to it once, only where the system starts this copy, and says the command that moves it where it cannot', async () => {
  const b = await bench({ on: true })
  const runs = []
  const backgroundOf = (program) => {
    const ac = new AbortController()
    const run = backgroundRun({ host: b.host.url, say: () => {}, signal: ac.signal, pause: () => sleep(20),
      hold: (door) => holdLine(b.lineOf({ door, background: true, signal: ac.signal, say: () => {}, program })) })
    runs.push({ ac, run })
    return ac
  }
  const said = [], settings = { handOverMs: 1500, watchMs: 20 }
  const on = { on: true, said: STAY_SAYS.on('127.0.0.1') }
  try {
    const old = backgroundOf('/release.old/app/cli.js')
    const held = await holder(b.host.url, (r) => r.background)
    for (const [state, line] of [[{ on: true, said: STAY_SAYS.other }, LINE_SAYS.moveStayOn], [{ on: true, said: STAY_SAYS.gone }, LINE_SAYS.moveStayOn]]) {
      let asked = 0
      assert.equal(await movedToThisCopy({ host: b.host.url, held, program: '/release.new/app/cli.js', say: (t) => said.push(t), settings,
        stay: { state: async () => state, restart: async () => { asked++; return true } } }), held)
      assert.deepEqual([asked, said.at(-1)], [0, line], 'the system starts another program: nothing is ended, the command said')
    }
    assert.equal((await movedToThisCopy({ host: b.host.url, held, program: '/release.new/app/cli.js', say: (t) => said.push(t), settings,
      stay: { state: async () => on, restart: async () => false } }))?.token, held.token)
    assert.equal(said.at(-1), LINE_SAYS.moveByHand, 'the restart refused: said')
    assert.equal((await liveAt(b.host.url, 'running'))?.program, '/release.old/app/cli.js', 'and the run before still holds the line')
    let asked = 0
    await movedToThisCopy({ host: b.host.url, held, program: '/release.new/app/cli.js', say: (t) => said.push(t), settings,
      stay: { state: async () => on, restart: async () => { asked++; return true } } })
    assert.deepEqual([asked, said.at(-1)], [0, LINE_SAYS.moveByHand], 'once for this copy, never again')
    const moved = await movedToThisCopy({ host: b.host.url, held, program: '/release.newer/app/cli.js', say: (t) => said.push(t), settings,
      stay: { state: async () => on, restart: async () => { old.abort(); await runs[0].run; backgroundOf('/release.newer/app/cli.js'); return true } } })
    assert.equal(moved?.program, '/release.newer/app/cli.js', 'the background runs the new copy')
    assert.equal(readState()[b.host.url].moved, '/release.newer/app/cli.js')
  } finally { for (const r of runs) { r.ac.abort(); await r.run } await b.end(Promise.resolve()) }
})
