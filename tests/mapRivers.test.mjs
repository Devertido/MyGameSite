import test from 'node:test'
import assert from 'node:assert/strict'
import { profileRivers, riverPath, riverWidth } from '../src/domain/mapRivers.ts'
import { nearestRiver } from '../src/domain/mapRiverNames.ts'

const map = { width: 500, height: 300 }
const water = { ...map, land: Uint8Array.from({ length: 150000 }, (_, i) => +(i % 500 > 20)) }
const main = { kind: 'river', id: 1, size: 40, points: [0, 100, 300, 100] }

test('a sea-bound distributary and the downstream trunk keep their width throughout the delta', () => {
  const arm = { ...main, id: 2, size: 12, points: [120, 100, 0, 210] }
  for (const routes of [[main, arm], [arm, main]]) {
    const rivers = profileRivers(routes, map, water)
    const trunk = rivers.find(r => r.id === 1)
    const fork = rivers.find(r => r.id === 2)
    assert.deepEqual([0, .5, 1].map(t => riverWidth(fork, t)), [12, 12, 12])
    assert.deepEqual([0, .2, .4, 1].map(t => riverWidth(trunk, t)), [40, 40, 40, 8])
  }
})

test('width controls measure from the source regardless of the direction of drawing', () => {
  const profile = { sourceWidth: 5, mouthLength: 25, widths: [{ at: 50, width: 18 }] }
  for (const points of [main.points, [300, 100, 0, 100]]) {
    const [river] = profileRivers([{ ...main, points, profile }], map, water)
    assert.deepEqual([0, .25, .5, .75, 1].map(t => riverWidth(river, river.mouth ? t : 1 - t)), [5, 11.5, 18, 40, 40])
    assert.doesNotMatch(riverPath(river), /NaN|Infinity/)
  }
})

test('mouth on either end of a river, tapered banks and precise picking', () => {
  const [r] = profileRivers([main], map, water)
  assert.deepEqual(r.riverWidths, [40, 8])
  assert.equal(riverWidth(r, .5), 24)
  assert.equal(nearestRiver([r], { x: 298, y: 110 }, 0), undefined)
  assert.ok(nearestRiver([r], { x: 5, y: 110 }, 0))
  assert.match(riverPath(r), /^M0 120L300 104/)
  const [reverse] = profileRivers([{ ...main, points: [300, 100, 0, 100] }], map, water)
  assert.deepEqual(reverse.riverWidths, [8, 40])
  assert.deepEqual(profileRivers([{ ...main, source: 'first' }], map, water)[0].riverWidths, [8, 40])
  assert.equal(main.riverWidths, undefined)
})

test('an upstream continuation meets the same width and a tributary flows toward the main course', () => {
  const branch = { ...main, id: 3, size: 12, points: [100, 100, 120, 240] }
  const upstream = { ...main, id: 2, size: 16, reshaped: true, points: [450, 80, 390, 110, 302, 100] }
  const [u, r, b] = profileRivers([upstream, main, branch], map, water)
  assert.equal(u.riverWidths[1], r.riverWidths[1])
  assert.ok(u.riverWidths[0] < u.riverWidths[1])
  assert.ok(b.riverWidths[0] > b.riverWidths[1])
  assert.deepEqual(u.points.slice(-2), [300, 100])
  assert.equal(upstream.points.length, 6)
  assert.doesNotMatch(riverPath(u), /NaN|Infinity/)
})
