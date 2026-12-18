import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, createWorldMap, mapPlaces } from '../src/domain/cartographer.ts'
import { locationIndex } from '../src/domain/locationLinks.ts'
import { cartographerKey, readWorldMaps } from '../src/data/cartographer.ts'
import { readReference, referenceKey } from '../src/data/referenceStorage.ts'
import { saveLinkedLocation } from '../src/data/locationLinks.ts'

const marker = { kind: 'place', key: 'map-location:port', name: 'Гавань', x: 200, y: 100, stamp: 'town-1', size: 55 }
const map = appendEdit(createWorldMap('Залив', 1000, 600), marker)
const card = { id: 'x', title: 'Порт', type: 'Город', body: '', summary: '' }
const linked = { ...marker, name: card.title, key: 'reference:location:x' }
const link = { mapId: map.id, placeKey: marker.key, entryId: card.id }
function setup(maps = [map]) {
  const data = new Map([[cartographerKey, JSON.stringify(maps)]])
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  const timeline = { ...readReference(storage), locations: [card] }
  return { storage, timeline }
}

test('matching titles on different maps are distinct, hidden pins reserve a card, removed pins release it', () => {
  const other = { ...map, id: 'other', layers: { ...map.layers, places: false } }
  const free = locationIndex([map, other], [card]).free
  assert.equal(free.length, 2)
  assert.notEqual(free[0].id, free[1].id)
  const doc = appendEdit(other, linked)
  assert.ok(locationIndex([doc], [card]).linked.has(linked.key))
  assert.equal(locationIndex([appendEdit(doc, { kind: 'remove', key: linked.key })], [card]).linked.size, 0)
  assert.equal(locationIndex([doc], []).free.length, 2)
})

test('linking is reversible in one step, with the same coordinates, size and artwork', () => {
  const { storage, timeline } = setup()
  saveLinkedLocation(timeline, [map], link, storage)
  assert.equal(readReference(storage).locations[0].id, card.id)
  const [saved] = readWorldMaps(storage)
  assert.deepEqual(mapPlaces(saved), [linked])
  assert.deepEqual(mapPlaces({ ...saved, cursor: saved.cursor - 1 }), [marker])
  assert.deepEqual(mapPlaces(appendEdit(saved, { ...linked, x: 234 })), [{ ...linked, x: 234 }])
})

test('a conflicting link, stale map or failed card write cannot leave a duplicate or broken link', () => {
  for (const maps of [[map, appendEdit({ ...map, id: 'other' }, linked)], [{ ...map, name: 'Другой' }], [map]]) {
    const { storage, timeline } = setup(maps)
    const original = storage.getItem(cartographerKey)
    const write = storage.setItem
    storage.setItem = (key, value) => {
      if (key === referenceKey) throw new Error('quota')
      write(key, value)
    }
    assert.throws(() => saveLinkedLocation(timeline, [map], link, storage),
      maps[0] !== map ? /Карта изменилась/ : maps.length > 1 ? /Связь/ : /quota/)
    assert.equal(storage.getItem(cartographerKey), original)
    assert.equal(storage.getItem(referenceKey), null)
  }
})
