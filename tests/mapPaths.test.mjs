import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, createWorldMap, hitFeature, mapFeatures, moveFeature, sweepFeatures, validWorldMap } from '../src/domain/cartographer.ts'
import { controlPath, hitPath, pathGuide, sampleRange, setPathPoint } from '../src/domain/mapPaths.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'

const ridge = { kind: 'mountain', size: 60, points: [20, 80, 350, 80] }
const knots = [20, 80, 150, 300, 350, 80]
const change = { kind: 'adjust', target: 0, size: 60, x: 20, y: 80, points: knots }

test('forest species persist on new and older groves, including after moving or undoing', () => {
  const world = createWorldMap('Леса', 600, 500)
  const grove = { kind: 'forest', size: 60, points: [20, 80] }
  for (const forest of [undefined, 'mixed', 'oak', 'fir', 'birch']) {
    const initial = appendEdit(world, { ...grove, forest })
    const moved = appendEdit(initial, { kind: 'adjust', target: 0, x: 120, y: 160, size: 75, forest: 'birch' })
    const [saved] = parseWorldMaps(JSON.stringify([moved]))
    assert.equal(mapFeatures(saved)[0].forest, 'birch')
    assert.equal(mapFeatures({ ...saved, cursor: 1 })[0].forest, forest)
  }
  assert.equal(validWorldMap(appendEdit(world, { ...grove, forest: 'unknown' })), false)
})

test('a click creates a single peak, and ridge density depends on distance, not pointer speed', () => {
  assert.deepEqual(sampleRange([10, 20], 60), [])
  assert.deepEqual(sampleRange([10, 20, 12, 21], 60), [])
  const simple = sampleRange([0, 0, 160, 0, 160, 180], 60)
  const dense = sampleRange([0, 0, 0, 0, 80, 0, 160, 0, 160, 0, 160, 80, 160, 180, 160, 180], 60)
  assert.deepEqual(simple[0], { x: 0, y: 0 })
  assert.deepEqual(simple.at(-1), { x: 160, y: 180 })
  assert.equal(dense.length, simple.length)
  assert.ok(simple.every(({ x, y }, i) => Math.hypot(x - dense[i].x, y - dense[i].y) < 1e-8))
  assert.ok(sampleRange([0, 0, 8192, 8192], 1).length <= 1801)
})

test('editing a dense stroke keeps its bends and endpoints, without mutating the original', () => {
  const path = [0, 0, 30, 1, 60, 0, 90, 0, 90, 30, 90, 60, 90, 90]
  const corners = controlPath({ ...ridge, points: path })
  assert.deepEqual(corners, [0, 0, 90, 0, 90, 90])
  const added = setPathPoint(corners, 2, { x: 30, y: 20 }, true)
  assert.deepEqual(setPathPoint(added, 2, { x: 50, y: 10 }), [0, 0, 50, 10, 90, 0, 90, 90])
  assert.deepEqual(added, [0, 0, 30, 20, 90, 0, 90, 90])
  assert.deepEqual(corners, [0, 0, 90, 0, 90, 90])
})

test('reshaped paths survive moving, saving, undo and hiding the layer', () => {
  for (const kind of ['mountain', 'forest', 'road', 'river']) {
    const original = appendEdit(createWorldMap('Путь', 500, 400), { ...ridge, kind })
    const edited = appendEdit(original, change)
    const [feature] = mapFeatures(edited)
    assert.equal(feature.reshaped, true)
    assert.deepEqual(feature.points, knots)
    const { points } = moveFeature(edited, feature, 10, -30)
    const moved = appendEdit(edited, { ...change, points, x: 30, y: 50, size: 88 })
    const [restored] = parseWorldMaps(JSON.stringify([moved]))
    assert.deepEqual(mapFeatures(restored)[0].points, [30, 50, 160, 270, 360, 50])
    assert.deepEqual(mapFeatures({ ...restored, cursor: 2 }), [feature])
    assert.deepEqual(mapFeatures({ ...restored, cursor: 1 }), mapFeatures(original))
    assert.deepEqual(mapFeatures({ ...restored, layers: { ...restored.layers, [kind]: false } }), [])
  }
})

test('a forest area closes its last edge, fills concave contours and leaves water accessible', () => {
  const woods = { kind: 'forest', size: 12, closed: true, points: [50,40, 390,40, 390,140, 150,140, 150,350, 50,350] }
  const map = appendEdit(createWorldMap('Роща', 500, 400), woods)
  const [saved] = parseWorldMaps(JSON.stringify([map]))
  const features = mapFeatures(saved)
  const point = { x: 100, y: 225 }
  assert.equal(hitFeature(features, point, 1)?.kind, 'forest')
  assert.equal(hitFeature(features, { x: 225, y: 225 }, 1), undefined)
  assert.equal(hitFeature(features, { x: 46, y: 175 }, 1)?.kind, 'forest')
  assert.equal(hitFeature(features, point, 1, () => false), undefined)
  assert.equal(hitFeature([{ ...features[0], closed: false }], point, 1), undefined)
  assert.deepEqual(pathGuide(woods.points, false, true).midpoints.at(-1), { x: 50, y: 195 })
  const targets = new Set()
  sweepFeatures(features, point, point, 3, targets)
  assert.deepEqual([...targets], [0])
  const moved = appendEdit(saved, { kind: 'adjust', target: 0, size: 20, x: 98, y: 50 })
  assert.equal(mapFeatures(moved)[0].closed, true)
  assert.equal(hitFeature(mapFeatures(moved), { x: 148, y: 235 }, 0)?.id, 0)
  assert.equal(validWorldMap(appendEdit(saved, { ...woods, closed: 'no' })), false)
})

test('roads and rivers pass through edited points and can be selected and erased along the bend', () => {
  for (const kind of ['road', 'river']) {
    const feature = { kind, id: 0, size: 1, points: [0, 0, 100, 100, 200, 0], reshaped: true }
    const samples = hitPath(feature)
    assert.deepEqual(pathGuide(feature.points, true).midpoints[0], { x: 50, y: 62.5 })
    assert.deepEqual(pathGuide(feature.points, false).midpoints[0], { x: 50, y: 50 })
    assert.ok(samples.every((v, i) => v >= 0 && v <= (i % 2 ? 100 : 200)))
    assert.equal(hitFeature([feature], { x: 100, y: 100 }, 0), feature)
    assert.equal(hitFeature([feature], { x: 50, y: 62.5 }, 0), feature)
    assert.equal(hitFeature([feature], { x: 50, y: 50 }, 0), undefined)
    const targets = new Set()
    sweepFeatures([feature], { x: 50, y: 60 }, { x: 50, y: 65 }, 1, targets)
    assert.deepEqual([...targets], [0])
  }
})

test('invalid contours cannot overwrite map objects', () => {
  const original = appendEdit(createWorldMap('Путь', 500, 400), ridge)
  for (const points of [null, [], [20, 80], [20, 80, 20, 80], [20, 80, 35], [30, 80, 100, 50],
    [20, 80, -1, 30], [20, 80, 10, 401], [20, 80, '50', 30]]) {
    assert.equal(validWorldMap(appendEdit(original, { ...change, points })), false)
  }
  const town = appendEdit(createWorldMap('Город', 500, 400), { ...ridge, kind: 'city', points: [20, 80] })
  assert.equal(validWorldMap(town), true)
  assert.equal(validWorldMap(appendEdit(town, change)), false)
})
