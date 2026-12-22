// A stand-in for the Atelier app on the wire of the run it started (connect-app.js): it reads the run's lines from `lines`
// and answers on `answers`, its store (connect-store.js) a map in memory, never a keychain. `store` false: an app that
// says it has none; null: one older than the word, which answers nothing of it. `fault(ask, kept)` may answer in the store's
// place, or 'silent'. `on` answers what the run asks her: { <state>: <the app's word> }.
import readline from 'node:readline'

export function standInApp(lines, answers, { store = true, kept = new Map(), fault = () => null, on = {} } = {}) {
  const said = [], asks = [], watchers = new Set()
  const say = (o) => { if (!answers.writableEnded && !answers.destroyed) answers.write(`${JSON.stringify(o)}\n`) }
  readline.createInterface({ input: lines }).on('line', (text) => {
    let o
    try { o = JSON.parse(text) } catch { o = { unread: text } }
    if (o.state === 'store') {
      const { id, get, put, forget, value } = o
      asks.push(get ? `get ${get}` : put ? `put ${put}` : forget ? `forget ${forget}` : 'there')
      const instead = fault(o, kept)
      if (store === null || instead === 'silent') return
      if (instead) say({ store: { id, ...instead } })
      else if (!store) say({ store: { id, none: true } })
      else if (get) say({ store: { id, value: kept.get(get) ?? null } })
      else { if (put) kept.set(put, value); if (forget) kept.delete(forget); say({ store: { id, done: true } }) }
      return
    }
    said.push(o)
    if (Object.hasOwn(on, o.state)) say(on[o.state])
    for (const w of [...watchers]) w()
  })
  return {
    said, asks, kept, say,
    /* The first line said that `pred` holds of, waited for `ms` at most. */
    heard: (what, pred, ms = 20_000) => new Promise((done, fail) => {
      const look = () => { const o = said.find(pred); if (o) { clearTimeout(t); watchers.delete(look); done(o) } }
      const t = setTimeout(() => { watchers.delete(look); fail(new Error(`${what} never came: ${JSON.stringify(said)}`)) }, ms)
      watchers.add(look)
      look()
    }),
  }
}
