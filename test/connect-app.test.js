import test from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { appWire, APP_IN } from '../connect-app.js'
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
