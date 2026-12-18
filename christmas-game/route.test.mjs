import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Route } from './src/route.ts'
const house = (x, z) => ({ x, z, y: 10 })
test('a hit cannot double deliver, cooldown prevents key repeat, missing ends the combo', () => {
  const r = new Route([house(0, 95), house(30, 96)])
  assert.deepEqual(r.drop(), { ids: [0], perfect: true, points: 200 })
  assert.equal(r.drop(), undefined)
  r.advance(0.4, 0, 0, false)
  assert.deepEqual(r.drop().ids, [])
  assert.equal(r.combo, 0)
  assert.equal(r.accuracy, 50)
  assert.equal(r.max, 1)
})
test('magic delivers to a neighborhood once, accuracy counts throws not houses', () => {
  const r = new Route([house(0, 95), house(-16, 92), house(40, 94)])
  r.magic = 9
  assert.deepEqual(r.drop().ids, [0, 1])
  assert.equal(r.accuracy, 100)
  assert.equal(r.score, 300)
})
test('energy, altitude, skyline clearance, boundary and timer over a full flight', () => {
  const r = new Route([])
  let top = 0,
    lowest = 40,
    maxRadius = 0
  for (let i = 0; i < 11000; i++) {
    r.advance(1 / 60, 0, -1, i > 500 && i < 1000)
    top = Math.max(top, r.pos.y)
    lowest = Math.min(lowest, r.pos.y)
    maxRadius = Math.max(maxRadius, Math.hypot(r.pos.x, r.pos.z))
    assert.ok(r.energy >= 0 && r.energy <= 1)
  }
  assert.equal(r.time, 0)
  assert.ok(top >= 35)
  assert.equal(lowest, 13.5)
  assert.ok(maxRadius <= 198.001 && maxRadius > 170)
  assert.equal(r.energy, 1)
})
