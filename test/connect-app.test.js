import test from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { appWire, connectWord, ownRun, APP_IN } from '../connect-app.js'
import { APP_LINE_BYTES } from '../limits.js'

const tick = () => new Promise((done) => setImmediate(done))

test("the app's wire hears only its own words from a whole JSON object of one bounded line, and drops everything else unread", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const wire = appWire(input, output, () => 0)
  const heard = []
  for (const word of APP_IN) wire.on(word, (v) => heard.push([word, v]))
  for (const line of ['connect', '{"connect":', '[{"connect":true}]', '"connect"', '{"level":"unwalled","give":"/"}', JSON.stringify({ connect: true, pad: 'x'.repeat(APP_LINE_BYTES) })]) input.write(`${line}\n`)
  await tick()
  assert.deepEqual(heard, [])
  input.write('{"connect":false}\n{"pause":true}\n')
  await tick()
  assert.deepEqual(heard, [['connect', false], ['pause', true]])
})

test("a word the run waits for is handed once to that wait, and the wire's end is told when the app's side closes", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const wire = appWire(input, output, () => 0)
  const first = wire.heard('connect')
  input.write('{"connect":true}\n')
  assert.equal(await first, true)
  wire.emit({ state: 'asks', name: 'mac' })
  assert.deepEqual(JSON.parse(output.read().toString()), { at: '1970-01-01T00:00:00.000Z', state: 'asks', name: 'mac' })
  input.end()
  await wire.closed
})

test("this computer is given to her agent only once the app said connect true itself, never on another value, another word, silence or the app's end", async () => {
  const asked = async (lines, end = false) => {
    const input = new PassThrough(), output = new PassThrough()
    const wire = appWire(input, output, () => 0)
    let given = 0
    const word = connectWord({ wire, name: 'mac', gives: () => false, give: () => { given += 1; return true } })
    for (const l of lines) input.write(`${l}\n`)
    if (end) input.end()
    return { word: await Promise.race([word, tick().then(tick).then(() => 'waits')]), given, said: JSON.parse(output.read().toString().split('\n')[0]).state }
  }
  for (const lines of [['{"connect":false}'], ['{"connect":"true"}'], ['{"connect":1}'], ['{"connect":null}'], ['{"connect":{"yes":true}}']])
    assert.deepEqual(await asked(lines), { word: false, given: 0, said: 'asks' }, lines[0])
  for (const lines of [[], ['{"resume":true}'], ['{"takeOver":true}'], ['connect'], ['{"level":"whole"}']])
    assert.deepEqual(await asked(lines), { word: 'waits', given: 0, said: 'asks' }, lines[0] ?? 'silence')
  assert.deepEqual(await asked([], true), { word: false, given: 0, said: 'asks' })
  assert.deepEqual(await asked(['{"connect":true}']), { word: true, given: 1, said: 'asks' })
  const input = new PassThrough(), output = new PassThrough()
  assert.equal(await connectWord({ wire: appWire(input, output), name: 'mac', gives: () => true, give: () => assert.fail('given before') }), true)
  assert.equal(output.read(), null)
})

test("the app's run tells her agent's name and the line's joining only from the record its own claim wrote, never from one a run killed before it left behind", () => {
  const left = { token: 'a-run-killed-before', door: '/tmp/x', agent: 'Bayard', joined: true }
  assert.equal(ownRun(left, 'this-run'), null, "an earlier run's record: no agent, so a tried program is never taken as joined by it")
  assert.equal(ownRun(left, null), null, 'before this run claimed the line')
  const own = { ...left, token: 'this-run' }
  assert.equal(ownRun(own, 'this-run'), own)
})
