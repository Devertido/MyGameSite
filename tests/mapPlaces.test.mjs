import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, createWorldMap, mapPlaces, validWorldMap } from '../src/domain/cartographer.ts'
import { maxPlaceSize, movePlace, placeCenterY, placeSize, resizeFromCorner, resizedPlace } from '../src/domain/mapPlaces.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'

const map = createWorldMap('Побережье', 1000, 600)
const pin = { kind: 'place', key: 'reference:location:harbor', name: 'Гавань', x: 510, y: 350 }
const roundTrip = doc => parseWorldMaps(JSON.stringify([doc]))[0]

test('mixed miniature and engraving parts survive a save alongside a legacy location', () => {
  const harbor = { ...pin, stamp: 'town-1' }
  const legacy = roundTrip(appendEdit(map, harbor))
  const shrine = { ...pin, key: 'map-location:shrine', name: 'Обитель', x: 180, parts: [
    { stamp: 'engraving-4', x: 50, y: 40, size: 75 },
    { stamp: 'miniature-1', x: 30, y: 70, size: 40 },
  ] }
  const saved = roundTrip(appendEdit(legacy, shrine))
  assert.deepEqual(mapPlaces(saved), [harbor, shrine])
  assert.deepEqual(mapPlaces({ ...saved, cursor: legacy.cursor }), [harbor])
})

test('a custom location icon retains its card, part order and layout when replaced, resized and undone', () => {
  const parts = [
    { stamp: 'town-2', x: 50, y: 50, size: 78 },
    { stamp: 'tree-1', x: 23, y: 64, size: 42 },
  ]
  const built = { ...pin, parts }
  const placed = appendEdit(appendEdit(map, pin), built)
  const moved = movePlace(map, resizedPlace(map, built, 150), pin, { x: 710, y: 400 })
  const next = appendEdit(placed, moved)
  const replaced = roundTrip(appendEdit(next, { ...moved, parts: undefined, stamp: 'town-1' }))
  assert.equal(mapPlaces(replaced).length, 1)
  assert.equal(mapPlaces(replaced)[0].parts, undefined)
  assert.deepEqual(mapPlaces({ ...replaced, cursor: next.cursor }), [{ ...built, size: 150, x: 710, y: 400 }])
  assert.equal(placeCenterY(built, 115), pin.y)
  for (const patch of [{ stamp: 'tree-0' }, { parts: [] }, { parts: [{ ...parts[0], x: 0 }] },
    { parts: [{ ...parts[0], stamp: 'not-an-object' }] }]) {
    assert.equal(validWorldMap(appendEdit(map, { ...built, ...patch })), false)
  }
})

test('map scope persists independently of dimensions, ownership and base terrain', () => {
  for (const scope of ['world', 'region', 'location']) {
    const created = createWorldMap('Атлас', 1632, 920, true, scope)
    assert.deepEqual(roundTrip(created), created)
    assert.equal(created.scope, scope)
    assert.equal(created.edits[0].kind, 'islands')
  }
  const legacy = { ...map }
  delete legacy.scope
  assert.deepEqual(roundTrip(legacy), legacy)
  assert.equal(map.scope, 'world')
  assert.equal(validWorldMap({ ...map, scope: 'other' }), false)
})

test('tower colours persist in location parts without adding files, and can be undone independently', () => {
  const parts = [{ stamp: 'tower-0-blue', x: 25, y: 55, size: 45 }, { stamp: 'tower-15', x: 60, y: 60, size: 60 }]
  const placed = appendEdit(map, { ...pin, parts })
  const changed = [{ ...parts[0], stamp: 'tower-0-green' }, parts[1]]
  const saved = roundTrip(appendEdit(placed, { ...pin, parts: changed }))
  assert.deepEqual(mapPlaces(saved)[0].parts, changed)
  assert.deepEqual(mapPlaces({ ...saved, cursor: placed.cursor })[0].parts, parts)
  assert.equal(validWorldMap(appendEdit(placed, { ...pin, stamp: 'tower-15-blue' })), false)
})

test('resizing a location preserves the image, link and anchor, and undo restores its old size', () => {
  const town = { ...pin, stamp: 'town-1', size: 80 }
  const original = appendEdit(map, town)
  const resized = resizeFromCorner(map, town, 15, 15)
  const doc = roundTrip(appendEdit(original, resized))
  assert.deepEqual(mapPlaces(doc), [{ ...town, size: 110 }])
  assert.deepEqual(mapPlaces({ ...doc, cursor: 1 }), [town])
  assert.equal(resizedPlace(map, town, 0).size, 8)
  assert.equal(resizedPlace(map, town, 9000).size, maxPlaceSize(map))
})

test('red pins retain the point under the tip and move by the actual pointer offset', () => {
  const size = placeSize(map, pin)
  const next = resizeFromCorner(map, pin, 50, 24)
  assert.equal(next.size, size + 100)
  assert.equal(placeCenterY(next, next.size) + next.size * .26, pin.y)
  const moved = movePlace(map, next, { x: 510, y: 325 }, { x: 490, y: 330 })
  assert.deepEqual(moved, { ...next, x: 490, y: 355 })
  assert.deepEqual(mapPlaces(roundTrip(appendEdit(map, moved))), [moved])
})
