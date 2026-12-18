import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, createWorldMap, mapFeatures, validWorldMap } from '../src/domain/cartographer.ts'
import { labelSize, mapLabels, visibleLabels } from '../src/domain/mapLabels.ts'
import { bindRiver, nearestRiver, riverLettering, riverPoint } from '../src/domain/mapRiverNames.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { drawMapLabels, hitLabel } from '../src/components/mapLettering.ts'

const map = createWorldMap('Север', 1600, 1000)
const water = { kind: 'labelLayer', key: 'water', name: 'Реки и моря', visible: true }
const town = { kind: 'label', layer: 'names', key: 'town', name: 'Город', style: 'city', size: 26, rotation: 0, x: 800, y: 500 }
const river = { ...town, key: 'river', layer: 'water', style: 'river', name: 'Лазурная', rotation: -45 }
const withEdits = (...edits) => edits.reduce(appendEdit, map)
const render = world => visibleLabels(mapLabels(world))

test('an old map starts with one empty names layer, independent of terrain and location pins', () => {
  const old = withEdits({ kind: 'river', points: [1, 2, 3, 4], size: 10 })
  const json = JSON.stringify([old])
  const [world] = parseWorldMaps(json)
  assert.equal(mapLabels(world).layers.size, 1)
  assert.deepEqual(render(world), [])
  assert.equal(JSON.stringify([world]), json)
  const updated = appendEdit({ ...world, layers: { ...world.layers, places: false } }, town)
  assert.deepEqual(render(updated), [town])
  assert.deepEqual(mapFeatures(updated), mapFeatures(world))
  assert.equal(labelSize(map, 'sea'), 38)
  assert.equal(labelSize({ width: 8192, height: 5120 }, 'sea'), 195)
})

test('per-layer visibility, order, moving between layers and renaming survive reload', () => {
  const hidden = withEdits(water, river, town, { ...water, name: 'Реки', visible: false })
  const [restored] = parseWorldMaps(JSON.stringify([hidden]))
  assert.equal(mapLabels(restored).layers.get(water.key).name, 'Реки')
  assert.deepEqual(render(restored), [town])
  assert.deepEqual(render({ ...restored, cursor: 3 }), [town, river])
  const moved = { ...river, layer: 'names', name: 'Новая', size: 36, x: 421, rotation: 62 }
  const updated = appendEdit(restored, moved)
  assert.deepEqual(render(updated), [moved, town])
  assert.deepEqual(render(appendEdit(updated, { kind: 'removeLabel', key: 'town' })), [moved])
})

test('removing a layer clears only its labels and is reversible across saves and history branches', () => {
  const deleted = withEdits(water, town, river, { kind: 'removeLabelLayer', key: water.key })
  const [restored] = parseWorldMaps(JSON.stringify([deleted]))
  assert.deepEqual(render(restored), [town])
  const undo = { ...restored, cursor: 3 }
  assert.deepEqual(render(undo), [town, river])
  assert.deepEqual(render(appendEdit(undo, { ...river, y: 0 })), [town, { ...river, y: 0 }])
  assert.deepEqual(render(appendEdit(restored, water)), [town])
  assert.deepEqual(render(appendEdit(restored, { kind: 'removeLabelLayer', key: 'names' })), [])
})

test('corrupted labels, dangling references and invalid future history are rejected', () => {
  for (const bad of [{ ...water, visible: 0 }, { ...water, name: '  ' }, { ...water, key: '' },
    { ...town, x: 1700 }, { ...town, y: -3 }, { ...town, name: ' ' }, { ...town, name: 'a'.repeat(121) },
    { ...town, rotation: 91 }, { ...town, rotation: -91 }, { ...town, size: 0 }, { ...town, size: 1.2 },
    { ...town, style: 'unknown' }, river, { kind: 'removeLabel', key: 'missing' },
    { kind: 'removeLabelLayer', key: 'missing' }]) {
    assert.equal(validWorldMap({ ...withEdits(bad), cursor: 0 }), false)
  }
  assert.throws(() => parseWorldMaps(JSON.stringify([withEdits(water, { kind: 'removeLabelLayer', key: water.key }, river)])))
})

test('label rendering fits the rotated text into the map and hits only the visible lettering', () => {
  const calls = []
  const ctx = {
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, strokeText() {},
    measureText: name => ({ width: name.length * 20 }), fillText: name => calls.push(name),
  }
  const boxes = drawMapLabels(ctx, map, render(withEdits(water, river, town)))
  assert.deepEqual(calls, [town.name, river.name])
  assert.equal(hitLabel(boxes, town, 0).label.key, river.key)
  assert.equal(hitLabel(boxes, { x: 848, y: 452 }, 0).label.key, river.key)
  assert.equal(hitLabel(boxes, { x: 848, y: 548 }, 0), undefined)
  const [edge] = drawMapLabels(ctx, map, [{ ...town, name: 'я'.repeat(120), x: 0, y: 0, rotation: 90 }])
  assert.ok(edge.width <= map.height && edge.y >= edge.width / 2 - 1e-6 && edge.x > 0)
})

const bend = { kind: 'river', size: 15, points: [100, 400, 400, 600, 720, 360, 950, 460] }

test('a river name follows its own channel through adjustment, save, erase and undo', () => {
  const route = mapFeatures(withEdits(bend))[0]
  const anchor = riverPoint(route, .45)
  assert.equal(nearestRiver([route], { x: 300, y: 0 }, 8), undefined)
  const match = nearestRiver([route], anchor, 3)
  assert.ok(Math.abs(match.at - .45) < .002)
  const bound = bindRiver(town, match)
  const moved = withEdits(bend, bound, { kind: 'adjust', target: 0, x: 120, y: 430, size: 15 })
  const [saved] = parseWorldMaps(JSON.stringify([moved]))
  assert.deepEqual(render(saved), [bound])
  const [next] = mapFeatures(saved)
  assert.deepEqual(riverPoint(next, bound.river.at), { x: bound.x + 20, y: bound.y + 30 })
  for (const erase of [{ kind: 'erase', target: 0 }, { kind: 'eraseGroup', targets: [0] }]) {
    const erased = appendEdit(saved, erase)
    assert.deepEqual(render(erased), [])
    assert.deepEqual(render({ ...erased, cursor: saved.cursor }), [bound])
  }
  const free = { ...bound, river: undefined }
  assert.deepEqual(render(withEdits(bend, bound, free, { kind: 'erase', target: 0 })), [free])
})

test('river attachments reject damaged or unrelated targets in saved maps', () => {
  const link = { id: 0, at: .4, offset: -30 }
  const label = { ...town, style: 'river', river: link }
  for (const invalid of [null, {}, { ...link, at: -1 }, { ...link, at: 1.01 }, { ...link, id: 1 },
    { ...link, offset: 9000 }, { ...link, at: NaN }]) {
    assert.equal(validWorldMap(withEdits(bend, { ...label, river: invalid })), false)
  }
  assert.equal(validWorldMap(withEdits(bend, { ...town, river: link })), false)
  assert.equal(validWorldMap(withEdits({ ...bend, kind: 'road' }, label)), false)
  assert.equal(validWorldMap(withEdits(label, bend)), false)
})

test('lettering follows edited bends, reads left to right and can be picked at either end', () => {
  const route = { ...bend, id: 0, reshaped: true, points: [930, 450, 700, 320, 460, 510, 150, 400] }
  const title = bindRiver({ ...town, name: 'Излучина реки' }, { route, at: .5 })
  const ctx = { save() {}, restore() {}, translate() {}, rotate() {}, strokeText() {}, fillText() {},
    measureText: () => ({ width: 19 }) }
  const boxes = drawMapLabels(ctx, map, [title], [route])
  const { glyphs } = boxes[0]
  assert.equal(glyphs.length, title.name.length)
  assert.ok(glyphs[0].x < glyphs.at(-1).x)
  assert.ok(Math.abs(glyphs[0].angle - glyphs.at(-1).angle) > .3)
  for (const g of glyphs) assert.equal(hitLabel(boxes, g, 0).label.key, title.key)
  assert.equal(hitLabel(boxes, { x: glyphs[0].x, y: glyphs[0].y - 80 }, 0), undefined)
  assert.deepEqual(drawMapLabels(ctx, map, [title], []), [])
  const edge = riverLettering(map, { ...route, points: [50, 0, 100, 0] }, title.river, 25, Array(12).fill(18))
  assert.ok(edge.scale < 1 && edge.glyphs.every(g => g.y >= g.height / 2))
})
