// What a test stands up and, where it fails before its own end, leaves standing: a server that listens, a line held, a
// program started. Each keeps node from ending, so the file is never told and what comes after it is not heard of.
import { after, afterEach } from 'node:test'

const END_MS = 5000
const ofTest = [], ofFile = []
/** `end` called as the test that runs is over, whether the test ended it or not, so it takes being called again: the last
 * one first, each waited for, for END_MS at most. */
export const afterTest = (end) => { ofTest.push(end) }
/** The same once every test of the file is over, for what its tests share. */
export const afterFile = (end) => { ofFile.push(end) }

async function endAll(ends) {
  for (const end of ends.splice(0).reverse()) {
    let timer
    await Promise.race([(async () => end())().catch(() => {}), new Promise((r) => { timer = setTimeout(r, END_MS) })])
    clearTimeout(timer)
  }
}
afterEach(() => endAll(ofTest))
after(() => endAll([...ofFile.splice(0), ...ofTest.splice(0)]))
