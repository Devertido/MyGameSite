import test from 'node:test'
import assert from 'node:assert/strict'
import { profileRivers, riverPath, riverWidth } from '../src/domain/mapRivers.ts'
import { nearestRiver } from '../src/domain/mapRiverNames.ts'
import { course, pointAt } from '../src/domain/mapPaths.ts'
import { heightChange, heightField, hasHeights } from '../src/domain/mapHeight.ts'

const map = { width: 500, height: 300 }
const water = { ...map, land: Uint8Array.from({ length: 150000 }, (_, i) => +(i % 500 > 20)) }
const main = { kind: 'river', id: 1, size: 40, points: [0, 100, 300, 100] }

function terrain(sample) {
  const levels = Uint8Array.from(water.land, (_, i) => sample(i % map.width, Math.floor(i / map.width)))
  return { ...water, heights: { ...map, levels } }
}

test('inland rivers descend in either drawing order, respecting explicit sources and sea outlets', () => {
  const slope = terrain(x => 5 + Math.floor(x / 8))
  const line = { ...main, points: [60, 120, 420, 120] }
  assert.deepEqual(profileRivers([line], map, slope)[0].riverWidths, [40, 8])
  assert.deepEqual(profileRivers([{ ...line, points: [420, 120, 60, 120] }], map, slope)[0].riverWidths, [8, 40])
  assert.equal(profileRivers([{ ...line, source: 'first' }], map, slope)[0].mouth, 1)
  assert.equal(profileRivers([main], map, terrain(x => 150 - Math.floor(x / 4)))[0].mouth, 0)
  assert.deepEqual(profileRivers([line], map, water), profileRivers([line], map, terrain(() => 5)))
})

test('relief detours avoid a hill without changing the stroke, undo restores the flat river', () => {
  const slope = terrain((x, y) => 5 + Math.max(0, 32 - Math.floor(Math.hypot(x - 230, y - 150))) + (x < 80 ? 5 : 0))
  const edit = heightChange(new Uint8Array(water.land.length).fill(5), slope.heights.levels)
  const doc = { ...map, cursor: 1, edits: [edit] }
  const line = { ...main, size: 10, points: [60, 150, 450, 150] }
  const [route] = profileRivers([line], map, { ...water, heights: heightField(doc) })
  const [reverse] = profileRivers([{ ...line, points: [450, 150, 60, 150] }], map, slope)
  const path = course(route)
  assert.ok(path.every(p => Math.hypot(p.x - 230, p.y - 150) >= 30))
  assert.deepEqual(course(reverse).at(-1).x, 60)
  assert.equal(Math.sign(pointAt(path, 170).y - 150), Math.sign(pointAt(course(reverse), 220).y - 150))
  assert.deepEqual(line.points, [60, 150, 450, 150])
  assert.deepEqual([...route.points.slice(0, 2), ...route.points.slice(-2)], line.points)
  assert.doesNotMatch(riverPath(route), /NaN|Infinity/)
  assert.ok(hasHeights(doc))
  doc.cursor--
  assert.ok(!hasHeights(doc))
  assert.deepEqual(profileRivers([line], map, { ...water, heights: heightField(doc) })[0].points, line.points)
})

test('the terrain solver pins hand-set bends and tributary junctions, even near a peak', () => {
  const relief = terrain((x, y) => 5 + Math.max(0, 40 - Math.floor(Math.hypot(x - 215, y - 150))))
  const trunk = { ...main, size: 14, points: [0, 150, 450, 150] }
  const arm = { ...main, id: 2, size: 6, points: [247, 150, 260, 270] }
  const [river] = profileRivers([trunk, arm], map, relief)
  const [manual] = profileRivers([{ ...trunk, points: [0, 150, 247, 150, 450, 150], reshaped: true }], map, relief)
  for (const line of [river, manual]) {
    assert.ok(course(line).some(p => Math.abs(p.x - 247) < .001 && p.y === 150))
    assert.ok(course(line).some(p => Math.abs(p.y - 150) > 10))
  }
})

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
