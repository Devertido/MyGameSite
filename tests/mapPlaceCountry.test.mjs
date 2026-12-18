import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, countryForPlace, createWorldMap, mapRegions } from '../src/domain/cartographer.ts'

test('map pin ownership follows a province across transfers, erasing and undo with political layers hidden', () => {
  const country = { kind: 'region', key: 'c', name: 'Юг', parent: '', crest: 'oak', color: '#123456' }
  const north = { ...country, key: 'n', name: 'Север' }
  const province = { ...country, key: 'p', name: 'Берег', parent: 'n' }
  let map = createWorldMap('Мир', 1200, 750)
  const add = edit => { map = appendEdit(map, edit) }
  const at = (x, y) => countryForPlace(map, new Map(mapRegions(map).map(r => [r.key, r])), { x, y })?.name
  for (const edit of [country, north, province]) add(edit)
  add({ kind: 'territory', size: 20, region: 'c', outline: true, points: [0, 0, 500, 0, 500, 500, 0, 500] })
  add({ kind: 'territory', size: 80, region: 'p', points: [100, 100, 400, 100] })
  map = { ...map, political: false, layers: { ...map.layers, borders: false, provinces: false } }
  assert.equal(at(200, 100), 'Север')
  assert.equal(at(200, 160), 'Юг')
  assert.equal(at(504, 50), undefined)
  add({ ...province, parent: 'c' })
  assert.equal(at(200, 100), 'Юг')
  map.cursor--
  assert.equal(at(200, 100), 'Север')
  add({ kind: 'territory', layer: 'provinces', region: '', size: 50, points: [200, 100] })
  assert.equal(at(200, 100), 'Юг')
  assert.equal(at(300, 100), 'Север')
})
