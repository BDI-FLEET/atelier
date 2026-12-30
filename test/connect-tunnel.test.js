// The private network this Mac and her own computer share (connect-tunnel.js, machine-session.js tunnelRoadOf): what of it is
// taken as her computer names it, this Mac's address found in it, and that none of it leads to a room's computer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tunnelAddress, TUNNEL_SAYS } from '../connect-tunnel.js'
import { tunnelRoadOf } from '../machine-session.js'
import { sshProxy } from '../connect-workspace.js'

const NAMED = { up: '192.0.2.1:2201', range: '192.0.2.0/24', macPort: 2222 }

test('a network her computer names is taken only whole: an address and its port inside a range no wider than a /24, and a port an ordinary user may listen on', () => {
  assert.deepEqual(tunnelRoadOf(NAMED), { up: { host: '192.0.2.1', port: 2201 }, range: { address: '192.0.2.0', length: 24 }, macPort: 2222 })
  for (const other of [undefined, null, [], 'x', { ...NAMED, up: '198.51.100.1:2201' }, { ...NAMED, up: 'example.com:2201' }, { ...NAMED, up: '192.0.2.1' }, { ...NAMED, range: '192.0.0.0/16' }, { ...NAMED, range: '0.0.0.0/0' }, { ...NAMED, range: '192.0.2.0' }, { ...NAMED, macPort: 22 }, { ...NAMED, macPort: '2222' }])
    assert.equal(tunnelRoadOf(other), null, JSON.stringify(other))
})

test("this Mac's address there is one of a private network's interface in that range alone, never one of another interface or network", () => {
  const { range } = tunnelRoadOf(NAMED), v4 = (address) => ({ family: 'IPv4', address }), at = (all) => tunnelAddress(range, () => all)
  assert.equal(at({ lo0: [v4('127.0.0.1')], utun3: [v4('198.51.100.7')], utun7: [{ family: 'IPv6', address: 'fe80::1' }, v4('192.0.2.7')] }), '192.0.2.7')
  assert.equal(at({ en0: [v4('192.0.2.7')], bridge0: [v4('192.0.2.8')], utun3: [v4('198.51.100.7')] }), null)
  assert.equal(at({}), null)
  assert.equal(tunnelAddress(range, () => { throw new Error('no list') }), null)
})

test("a room's computer is never reached through it: refused before any run is asked", async () => {
  assert.deepEqual(await sshProxy({ host: 'http://127.0.0.1:9', person: null, tunnel: true, computer: 'design' }), { code: 1, err: TUNNEL_SAYS.ownOnly })
})
