import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, buildingTools, createWorldMap, featureLayers, hitFeature, map8kSize, mapFeatures, mapPoint,
  mapPlaces, mountainTypes, moveFeature, placeBuilding, sweepFeatures, validWorldMap } from '../src/domain/cartographer.ts'
import { mapTexture } from '../src/components/mapSurface.ts'
import { parseWorldMaps, readWorldMaps, saveWorldMap } from '../src/data/cartographer.ts'

const paint = { kind: 'land', points: [10, 20, 100, 180], size: 50 }
const pin = { kind: 'place', key: 'reference:location:1', name: 'Порт', x: 200, y: 90 }
const ridge = { kind: 'mountain', size: 60, points: [40, 50, 120, 75, 300, 90] }

test('a quick eraser sweep is one undoable edit and respects hidden layers and stacking', () => {
  const road = { kind: 'road', size: 1, points: [127, 10, 127, 330] }
  const river = { ...road, kind: 'river', points: [320, 10, 320, 330] }
  const forest = { kind: 'forest', size: 24, points: [250, 100] }
  const map = [paint, pin, road, forest, river, { ...road, kind: 'river' }].reduce(appendEdit, createWorldMap('Брод', 500, 400))
  map.layers.forest = false
  const targets = new Set()
  sweepFeatures(mapFeatures(map), { x: 0, y: 100 }, { x: 450, y: 100 }, 5, targets)
  assert.deepEqual([...targets], [2, 4])
  const next = appendEdit(map, { kind: 'eraseGroup', targets: [...targets] })
  const [saved] = parseWorldMaps(JSON.stringify([next]))
  assert.deepEqual(mapFeatures(saved).map(item => item.id), [5])
  assert.deepEqual(mapPlaces(saved), [pin])
  assert.deepEqual(mapFeatures({ ...saved, cursor: map.cursor }), mapFeatures(map))
  assert.deepEqual(mapFeatures({ ...saved, layers: { ...saved.layers, forest: true } }).map(item => item.id), [5, 3])
  for (const invalid of [[], [2, 2], [0, 2], [1, 3], [2, 6], [-1], ['2'], null]) {
    assert.equal(validWorldMap(appendEdit(map, { kind: 'eraseGroup', targets: invalid })), false)
  }
})

test('all six mountain styles coexist, survive storage and share the mountain layer', () => {
  const styles = mountainTypes.map(([id]) => id)
  assert.equal(new Set(styles).size, 6)
  assert.ok(styles.includes('hills'))
  const map = styles.reduce((world, mountain) => appendEdit(world, { ...ridge, mountain }),
    createWorldMap('Хребты', 500, 400))
  const [restored] = parseWorldMaps(JSON.stringify([map]))
  assert.deepEqual(mapFeatures(restored).map(feature => feature.mountain), styles)
  assert.deepEqual(mapFeatures({ ...restored, layers: { ...restored.layers, mountain: false } }), [])
  assert.equal(validWorldMap(appendEdit(map, { ...ridge, mountain: 'unknown' })), false)
  assert.equal(validWorldMap(appendEdit(map, { ...ridge, kind: 'forest', mountain: 'green' })), false)
})

test('a legacy ridge can change style, move, resize and return to its original appearance', () => {
  const original = appendEdit(createWorldMap('Горы', 500, 400), ridge)
  const edit = { kind: 'adjust', target: 0, x: 40, y: 50, size: 60, mountain: 'mesa' }
  const changed = appendEdit(original, edit)
  const moved = appendEdit(changed, { ...edit, x: 60, y: 80, size: 90 })
  const [restored] = parseWorldMaps(JSON.stringify([moved]))
  assert.deepEqual(mapFeatures(restored), [{ id: 0, kind: 'mountain', mountain: 'mesa', size: 90, points: [60, 80, 140, 105, 320, 120] }])
  assert.deepEqual(mapFeatures({ ...restored, cursor: 2 }), [{ ...ridge, id: 0, mountain: 'mesa' }])
  assert.deepEqual(mapFeatures({ ...restored, cursor: 1 }), [{ ...ridge, id: 0 }])
  assert.equal(validWorldMap(appendEdit(original, { ...edit, mountain: 'unknown' })), false)
  const forest = appendEdit(createWorldMap('Лес', 500, 400), { ...ridge, kind: 'forest' })
  assert.equal(validWorldMap(appendEdit(forest, edit)), false)
})

test('older map layers are extended on read without changing the stored map until the first edit', () => {
  const old = createWorldMap('Острова', 780, 480, true)
  for (const key of Object.keys(featureLayers)) delete old.layers[key]
  const json = JSON.stringify([old])
  let stored = json
  const storage = { getItem: () => stored, setItem: (_, value) => { stored = value } }
  const [map] = readWorldMaps(storage)
  assert.equal(stored, json)
  assert.deepEqual(map.layers, { ...old.layers, ...featureLayers })
  saveWorldMap(appendEdit(map, ridge), map, storage)
  assert.deepEqual(readWorldMaps(storage)[0].edits, [{ kind: 'islands' }, ridge])
  assert.throws(() => parseWorldMaps(JSON.stringify([{ ...old, layers: { ...old.layers, river: 7 } }])))
})

test('visible features support selection by segment, translation, resizing, hiding and undoing removal', () => {
  const world = createWorldMap('Горная страна', 500, 400)
  const map = appendEdit(appendEdit(world, ridge), { kind: 'road', size: 8, points: [20, 75, 440, 75] })
  const features = mapFeatures(map)
  assert.equal(hitFeature(features, { x: 120, y: 75 }, 2).kind, 'road')
  assert.equal(hitFeature(features, { x: 460, y: 75 }, 2), undefined)
  const hidden = { ...map, layers: { ...map.layers, road: false } }
  assert.equal(hitFeature(mapFeatures(hidden), { x: 120, y: 75 }, 2).id, 0)
  const shifted = moveFeature(map, features[0], 300, -70)
  assert.deepEqual(shifted.points, [240, 0, 320, 25, 500, 40])
  const moved = appendEdit(map, { kind: 'adjust', target: 0, x: 240, y: 0, size: 70 })
  const resized = appendEdit(moved, { kind: 'adjust', target: 0, x: 240, y: 0, size: 90 })
  const removed = appendEdit(resized, { kind: 'erase', target: 0 })
  assert.equal(mapFeatures(removed).length, 1)
  assert.deepEqual(mapFeatures({ ...removed, cursor: 4 })[0], { ...shifted, size: 90 })
  assert.deepEqual(mapFeatures({ ...removed, cursor: 2 }), features)
  assert.deepEqual(parseWorldMaps(JSON.stringify([removed])), [removed])
})

test('one click places one building, grouped above roads and bridges with independent layer visibility', () => {
  const start = { x: 100, y: 140 }
  let map = createWorldMap('Поселения', 500, 400)
  for (const [kind] of buildingTools) {
    const stamp = placeBuilding(kind, 60, start, start, 1)
    assert.deepEqual(stamp, { kind, size: 60, points: [100, 140] })
    map = appendEdit(map, stamp)
  }
  assert.deepEqual(placeBuilding('city', 80, start, { x: 170, y: 240 }, 1).points, [170, 240])
  map = appendEdit(map, { kind: 'road', points: [50, 140, 300, 140], size: 7 })
  assert.deepEqual(parseWorldMaps(JSON.stringify([map])), [map])
  assert.deepEqual(mapFeatures(map).map(f => f.kind), ['road', 'bridge', 'city', 'village', 'castle', 'ruins'])
  const withoutBuildings = { ...map, layers: { ...map.layers, structures: false } }
  assert.equal(hitFeature(mapFeatures(withoutBuildings), start, 0).kind, 'bridge')
  assert.equal(hitFeature(mapFeatures({ ...map, layers: { ...map.layers, bridge: false } }), start, 0).kind, 'ruins')
})

test('bridge length and rotation follow both banks, including zoom, hit testing, adjustment and undo', () => {
  const start = { x: 100, y: 190 }
  const bridge = placeBuilding('bridge', 36, start, { x: 100, y: 90 }, .25)
  assert.deepEqual(bridge, { kind: 'bridge', size: 100, angle: 270, points: [100, 140] })
  assert.equal(placeBuilding('bridge', 36, start, { x: 104, y: 190 }, .5).size, 36)
  assert.equal(placeBuilding('bridge', 36, start, { x: 1200, y: 1290 }, 1).size, 1024)
  const map = appendEdit(createWorldMap('Брод', 500, 400), bridge)
  assert.equal(hitFeature(mapFeatures(map), { x: 100, y: 100 }, 0).kind, 'bridge')
  assert.equal(hitFeature(mapFeatures(map), { x: 140, y: 140 }, 0), undefined)
  const adjusted = appendEdit(map, { kind: 'adjust', target: 0, x: 120, y: 145, size: 120, angle: 0 })
  const [reloaded] = parseWorldMaps(JSON.stringify([adjusted]))
  assert.deepEqual(mapFeatures(reloaded), [{ id: 0, kind: 'bridge', size: 120, angle: 0, points: [120, 145] }])
  assert.deepEqual(mapFeatures({ ...reloaded, cursor: 1 }), mapFeatures(map))
})

test('malformed building coordinates and invalid rotations cannot enter stored maps', () => {
  const map = appendEdit(createWorldMap('Край', 500, 400), { kind: 'ruins', size: 56, points: [90, 90] })
  for (const edit of [{ kind: 'castle', size: 50, points: [10, 10, 170, 240] },
    { kind: 'bridge', size: 58, points: [25, 120], angle: 360 },
    { kind: 'village', size: 44, points: [125, 120], angle: -30 },
    { kind: 'adjust', target: 0, size: 50, x: 100, y: 140, angle: 370 }]) {
    assert.equal(validWorldMap(appendEdit(map, edit)), false)
  }
})

test('map edits reject missing lines, forward references and attempts to transform the coastline', () => {
  const map = appendEdit(createWorldMap('Берег', 500, 300, true), ridge)
  for (const edit of [{ ...ridge, kind: 'river', points: [1, 1] }, { ...ridge, points: [501, 200] },
    { kind: 'erase', target: 0 }, { kind: 'erase', target: 2 }, { kind: 'adjust', target: 1, x: 1, y: 1, size: 0 }]) {
    assert.equal(validWorldMap(appendEdit(map, edit)), false)
  }
})

test('a fresh stroke after undo replaces the redo branch without changing earlier terrain', () => {
  const start = createWorldMap('  Острова  ', 1600, 1000, true)
  const painted = appendEdit(start, paint)
  const erased = appendEdit({ ...painted, cursor: 1 }, { ...paint, kind: 'water' })
  assert.equal(start.name, 'Острова')
  assert.deepEqual(start.edits, [{ kind: 'islands' }])
  assert.equal(erased.cursor, 2)
  assert.deepEqual(erased.edits.map(edit => edit.kind), ['islands', 'water'])
  assert.deepEqual(painted.edits.map(edit => edit.kind), ['islands', 'land'])
})

test('moving, removing and restoring linked places respects the history cursor', () => {
  const map = appendEdit(createWorldMap('Берег', 600, 400), pin)
  const moved = appendEdit(map, { ...pin, x: 340 })
  const removed = appendEdit(moved, { kind: 'remove', key: pin.key })
  assert.deepEqual(mapPlaces(removed), [])
  assert.deepEqual(mapPlaces({ ...removed, cursor: 2 }), [{ ...pin, x: 340 }])
  assert.deepEqual(mapPlaces({ ...removed, cursor: 1 }), [pin])
})

test('drawing coordinates are relative to the zoomed and panned sheet', () => {
  const map = createWorldMap('Холст', 1600, 900)
  const rect = { left: -500, top: -90, width: 3200, height: 1800 }
  assert.deepEqual(mapPoint(map, rect, 400, 260), { x: 450, y: 175 })
  assert.deepEqual(mapPoint(map, rect, -600, 2000), { x: 0, y: 900 })
})

test('map storage preserves independent maps and history, rejects stale and failed writes', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const sea = createWorldMap('Море', 1600, 900)
  const islands = createWorldMap('Острова', 700, 450, true)
  saveWorldMap(sea, undefined, storage)
  saveWorldMap(islands, undefined, storage)
  const next = { ...appendEdit(sea, paint), cursor: 0, style: 'paper' }
  saveWorldMap(next, sea, storage)
  assert.throws(() => saveWorldMap(sea, sea, storage), /другой вкладке/)
  assert.throws(() => saveWorldMap(sea, next, { ...storage, setItem() { throw Error('Quota') } }), /не сохранена/)
  assert.deepEqual(readWorldMaps(storage), [next, islands])
})

test('8K documents store brush points at the far edge, including after reloading', () => {
  for (const [width, height] of [[7680, 4320], [8192, 8192], [256, 8192], [8192, 256]]) {
    const map = appendEdit(createWorldMap('Карта', width, height), { ...paint, points: [width, height] })
    assert.deepEqual(parseWorldMaps(JSON.stringify([map])), [map])
  }
})

test('8K export preserves landscape, square and portrait proportions without changing the document', () => {
  const map = createWorldMap('Море', 1600, 1000)
  assert.deepEqual(map8kSize(map), { width: 8192, height: 5120 })
  assert.equal(map.width, 1600)
  assert.deepEqual(map8kSize({ width: 1920, height: 1080 }), { width: 7680, height: 4320 })
  assert.deepEqual(map8kSize({ width: 1080, height: 1920 }), { width: 4320, height: 7680 })
  assert.deepEqual(map8kSize({ width: 4096, height: 4096 }), { width: 8192, height: 8192 })
  assert.deepEqual(map8kSize({ width: 8192, height: 4608 }), { width: 8192, height: 4608 })
})

test('export bands reproduce the continuous preview texture across row boundaries', () => {
  const size = { width: 1550, height: 1460 }
  const preview = mapTexture(size), output = mapTexture(size, size)
  assert.ok(output.rows < output.height)
  for (const field of ['dx', 'dy', 'light']) {
    const whole = preview[field](0)
    for (let y = 0; y < size.height; y += output.rows) {
      const band = output[field](y)
      const expected = whole.subarray(y * size.width, y * size.width + band.length)
      assert.deepEqual(band.subarray(0, expected.length), expected)
    }
  }
})

test('the preview keeps tiny 8K strokes visible while the exported brush retains its original size', () => {
  const size = { width: 8192, height: 8192 }
  const preview = mapTexture(size)
  assert.equal(preview.minStroke * preview.width / size.width, 2)
  const full = mapTexture(size, size)
  assert.equal(full.minStroke, 0)
  assert.ok(full.rows * full.width <= 2 ** 21)
})

test('invalid sizes, malformed edits and duplicate ids are rejected before rendering', () => {
  const map = createWorldMap('Регион', 4096, 256)
  assert.ok(validWorldMap(map))
  for (const change of [{ name: ' ' }, { width: 8193 }, { height: 8193 }, { height: 255 }, { cursor: 1 }, { layers: null }, { style: 'mist' }]) {
    assert.equal(validWorldMap({ ...map, ...change }), false)
  }
  for (const edit of [{ ...paint, points: [47] }, { ...paint, size: 0 }, { ...pin, y: 257 },
    { ...pin, key: 'character:test' }, { ...paint, points: [0, NaN] }]) {
    assert.equal(validWorldMap(appendEdit(map, edit)), false)
  }
  assert.throws(() => parseWorldMaps(JSON.stringify([map, map])))
})
