// A program's prompt to her agent as her (machine-prompts.js): this program's copy holds the contract's word, reference,
// bounds, frames, outcomes and sentences. PROMPTS is what the contract says, written here once: every value the two sides
// share is held to it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as copy from '../machine-prompts.js'
import { MACHINE_CANS } from '../machine.js'

const REF = 'ab'.repeat(16), BOUNDS = { wordsChars: 8000, answerChars: 20_000, queueMs: 120_000, answerWaitMs: 900_000 }
const PROMPTS = {
  can: 'prompts',
  ref: '^[0-9a-f]{32}$',
  dids: ['asked', 'answered', 'unanswered', 'refused'],
  away: {
    busy: 'Bayard is busy now: nothing was asked, try again later',
    another: 'another prompt from this computer waits for its answer now: try again once it is answered',
    running: 'Bayard runs a command on this computer now: a prompt from it is not taken meanwhile',
    tooMany: '20 prompts from this computer in the last hour already: try again later',
    tooLong: 'the prompt is empty or longer than 20 characters: nothing was asked',
    notStarted: 'Bayard could not be started now: nothing was asked',
    noAnswer: 'Bayard took the prompt and gave no answer in time: what it did stays done',
    herFirst: 'she wrote to her agent herself: the prompt was stopped, what it did stays done',
    gone: 'the line to her computer went before the answer came: the prompt may have been acted on',
  },
}
/* What fills each sentence that names something: a count, or the agent. */
const FILLS = { tooMany: 20, tooLong: 20 }

test("this program's copy holds the contract's word, reference, outcomes and sentences", () => {
  assert.equal(copy.PROMPTS_CAN, PROMPTS.can)
  assert.deepEqual(MACHINE_CANS.slice(MACHINE_CANS.indexOf(PROMPTS.can)), [PROMPTS.can, 'run-many', 'verbs', 'down', 'let-go', 'run-held', 'tunnel'], 'after the earlier words, the later ones after it')
  assert.equal(copy.PROMPT_REF.source, PROMPTS.ref)
  assert.deepEqual([...copy.PROMPT_DIDS], PROMPTS.dids)
  assert.deepEqual(Object.fromEntries(Object.entries(copy.PROMPT_AWAY).map(([k, v]) => [k, typeof v === 'function' ? v(FILLS[k] ?? 'Bayard') : v])), PROMPTS.away)
})

test('the bounds are read from the first frame only whole, and the frames go and come in the contract\'s shapes alone', () => {
  assert.deepEqual(copy.promptBoundsOf({ agent: 'Bayard', prompts: { ...BOUNDS, more: 1 } }), BOUNDS)
  for (const prompts of [undefined, null, true, [], {}, ...Object.keys(BOUNDS).flatMap((k) => [undefined, 0, -1, 1.5, '9'].map((v) => ({ ...BOUNDS, [k]: v })))]) assert.equal(copy.promptBoundsOf({ prompts }), null, JSON.stringify(prompts))
  assert.equal(copy.promptBoundsOf(undefined), null)
  assert.deepEqual(copy.promptFrame(REF, 'sum it up'), { prompt: { ref: REF, words: 'sum it up' } })
  const heard = (prompted) => copy.promptedOf({ n: 2, prompted })
  assert.deepEqual(heard({ ref: REF, said: 'done' }), { ref: REF, said: 'done', cut: false })
  assert.deepEqual(heard({ ref: REF, said: 'done', cut: true }), { ref: REF, said: 'done', cut: true })
  assert.deepEqual(heard({ ref: REF, away: 'later' }), { ref: REF, away: 'later' })
  for (const other of [undefined, null, 'done', { said: 'done' }, { ref: 'x', said: 'done' }, { ref: REF }, { ref: REF, said: 1 }]) assert.equal(heard(other), null, JSON.stringify(other))
  assert.equal(copy.promptedOf({ n: 2, heard: { ref: REF, said: 'done' } }), undefined, 'another frame')
})
