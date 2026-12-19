import assert from 'node:assert/strict'
import test from 'node:test'
import { appendEdit, countryForPlace, createWorldMap, fillRegion, mapRegions, regionLabelPositions, validWorldMap } from '../src/domain/cartographer.ts'
import { changeYears, mapAtYear, mapDocument, politicalEdits, regionsBeforeEvent } from '../src/domain/mapHistory.ts'
import { linkMapTimeline, withTerritorialEvent } from '../src/domain/territorialEvents.ts'
import { mapAgreements } from '../src/domain/mapRelations.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'

const north = { kind: 'region', key: 'north', name: 'Север', color: '#296994', crest: 'star', parent: '' }
const south = { ...north, key: 'south', name: 'Юг', color: '#c15741' }
const pine = { ...north, key: 'pine', parent: 'north', province: true, name: 'Сосновая' }
const area = (region, x, end) => ({ kind: 'territory', region, outline: true, size: 30, points: [x, 0, end, 0, end, 700, x, 700] })
const original = [{ kind: 'plain' }, north, south, pine, area('north', 0, 480), area('south', 480, 1000), area('pine', 280, 480)]
  .reduce(appendEdit, createWorldMap('Янтарный остров', 1000, 700))
const base = { ...original, timelineId: 't1' }
const editAt = (map, year, edit) => mapDocument(appendEdit(mapAtYear(map, year), edit))
const ownerAt = (map, year, x = 350) => {
  const view = mapAtYear(map, year)
  return countryForPlace(view, new Map(mapRegions(view).map(r => [r.key, r])), { x, y: 150 })?.key
}

test('a later rename preserves a backdated province transfer after saving and reloading', () => {
  const renamed = editAt(base, 120, { ...pine, name: 'Сосновый край' })
  const transfer = mapDocument(fillRegion(mapAtYear(renamed, 100), 'pine', { owner: 'south', color: south.color }))
  const [map] = parseWorldMaps(JSON.stringify([transfer]))
  assert.equal('asOf' in map, false)
  assert.equal(map.timelineId, 't1')
  assert.deepEqual(changeYears(map), [100, 120])
  assert.deepEqual([99, 100, 119, 120, 121].map(y => ownerAt(map, y)), ['north', 'south', 'south', 'south', 'south'])
  assert.equal(mapRegions(mapAtYear(map, 119)).at(-1).name, pine.name)
  assert.deepEqual(mapRegions(mapAtYear(map, 120)).at(-1), { ...pine, color: south.color, parent: south.key, name: 'Сосновый край' })
  assert.equal(ownerAt({ ...map, cursor: map.cursor - 1 }, 120), 'north')
  assert.equal(ownerAt({ ...map, timelineId: undefined }, undefined), 'south')
  assert.deepEqual(changeYears(original), [])
})

test('territory strokes and erasure obey dates, preserve same-year order and separate layers', () => {
  let map = editAt(base, 0, area('north', 20, 230))
  map = editAt(map, -10, area('south', 40, 200))
  map = editAt(map, 0, { ...area('', 100, 170), layer: 'borders' })
  map = editAt(map, 2, { ...area('', 300, 420), layer: 'provinces' })
  map = editAt(map, 1, { ...pine, parent: south.key, color: south.color })
  assert.ok(validWorldMap(map))
  assert.deepEqual(changeYears(map), [-10, 0, 1, 2])
  assert.deepEqual([-11, -10, -1, 0].map(y => ownerAt(map, y, 130)), ['north', 'south', 'south', undefined])
  assert.equal(ownerAt(map, 1), 'south')
  assert.equal(ownerAt(map, 2), 'north')
  assert.equal(ownerAt(map, 2, 90), 'north')
})

test('creation, label movement, retirement and undo respect history without renumbering features', () => {
  const east = { ...north, key: 'east', name: 'Восток' }
  let map = editAt(base, 20, east)
  const index = map.cursor
  map = editAt(map, 40, { kind: 'city', points: [71, 70], size: 40 })
  map = editAt(map, 40, { kind: 'retire', key: east.key })
  map = editAt(map, 30, { kind: 'regionLabel', key: east.key, position: { x: 70, y: 55 } })
  map = editAt(map, 32, { kind: 'erase', target: index })
  assert.ok(validWorldMap(map))
  assert.equal(map.edits[index].year, undefined)
  assert.equal(map.edits.at(-1).year, undefined)
  assert.deepEqual([19, 20, 39, 40].map(year => mapRegions(mapAtYear(map, year)).length), [3, 4, 4, 3])
  assert.equal(regionLabelPositions(mapAtYear(map, 29)).size, 0)
  assert.deepEqual(regionLabelPositions(mapAtYear(map, 30)).get('east'), { x: 70, y: 55 })
  assert.equal(regionLabelPositions(mapAtYear(map, 40)).size, 0)
  assert.deepEqual(changeYears({ ...map, cursor: map.cursor - 2 }), [20, 40])
  assert.equal(appendEdit({ ...map, timelineId: undefined }, area('north', 10, 40)).edits.at(-1).year, 40)
})

test('malformed dates, invalid changes and invalid country references fail map validation', () => {
  const renamed = editAt(base, 90, { ...pine, name: 'Край' })
  assert.equal(validWorldMap(editAt(renamed, 20, { kind: 'retire', key: 'pine' })), false)
  assert.equal(validWorldMap(editAt(renamed, 20, { kind: 'retire', key: 'north' })), false)
  assert.equal(validWorldMap(editAt(renamed, 90, { kind: 'retire', key: 'north' })), true)
  const withRaw = edit => ({ ...base, cursor: base.cursor + 1, edits: [...base.edits, edit] })
  for (const edit of [{ ...north, year: 1.2 }, { kind: 'plain', year: 1 }, { ...north, year: 1, changed: ['key'] },
    { ...pine, year: 30, parent: 'unknown' }, { ...area('missing', 20, 50), year: -1 }]) {
    assert.equal(validWorldMap(withRaw(edit)), false)
  }
  assert.equal(validWorldMap({ ...base, timelineId: '' }), false)
})

const apply = (map, id, year, ...actions) => withTerritorialEvent(map, 't1', id, year, actions)
const split = { kind: 'split', source: 'north', provinces: ['pine'], key: 'east', name: 'Восток', color: '#336651' }
const transfer = { kind: 'transfer', target: 'south', provinces: ['pine'] }
const merge = { kind: 'merge', source: 'north', target: 'south' }

test('relinking the map reconciles moved and deleted events after a period offline', () => {
  const offline = linkMapTimeline(apply(base, 'accord', 100, transfer), '')
  assert.equal(ownerAt(offline), 'south')
  const linked = linkMapTimeline(offline, 't1', [{ id: 'accord', year: 120 }])
  assert.equal(ownerAt(linked, 119), 'north')
  assert.equal(ownerAt(linked, 120), 'south')
  assert.deepEqual(changeYears(linked), [120])
  const removed = linkMapTimeline(offline, 't1', [])
  assert.equal(ownerAt(removed, 120), 'north')
  assert.deepEqual(changeYears(removed), [])
  assert.equal(ownerAt(offline), 'south')
})

test('event changes follow their start year and leave later renames and explicit handovers intact', () => {
  const renamed = editAt(base, 110, { ...pine, name: 'Бор' })
  let map = apply(renamed, 'handover', 100, transfer)
  assert.equal(ownerAt(map, 99), 'north')
  assert.equal(ownerAt(map, 110), 'south')
  assert.equal(mapRegions(mapAtYear(map, 110)).at(-1).name, 'Бор')
  map = editAt(map, 120, pine)
  assert.equal(ownerAt(map, 120), 'north')
  const moved = apply(map, 'handover', 115, transfer)
  assert.deepEqual(changeYears(moved), [110, 115, 120])
  assert.equal(ownerAt(moved, 114), 'north')
  assert.equal(ownerAt(moved, 115), 'south')
  assert.equal(ownerAt(apply(moved, 'handover', 115), 115), 'north')
  assert.equal(moved.edits, map.edits)
  assert.equal(validWorldMap(moved), true)
})

test('merging remaps all land in place, including islands, leaving later strokes, erasure and prior diplomacy intact', () => {
  const treaty = { kind: 'relation', from: 'north', to: 'south', status: 'friendly' }
  const start = [area('north', 690, 900), area('south', 800, 870),
    { ...area('', 730, 770), layer: 'borders' }, treaty].reduce(appendEdit, base)
  const snapshot = JSON.stringify(start.edits)
  const map = apply(start, 'union', 0, merge)
  assert.ok(validWorldMap(map))
  assert.equal(ownerAt(map, -1, 700), 'north')
  assert.equal(ownerAt(map, 0, 700), 'south')
  assert.equal(ownerAt(map, 0, 750), undefined)
  assert.equal(ownerAt(map, 0), 'south')
  assert.deepEqual(mapRegions(mapAtYear(map, 0)).map(r => r.key), ['south', 'pine'])
  assert.equal(mapAgreements(politicalEdits(mapAtYear(map, -1))).diplomacy.size, 1)
  assert.equal(mapAgreements(politicalEdits(mapAtYear(map, 0))).diplomacy.size, 0)
  assert.equal(JSON.stringify(map.edits), snapshot)
  assert.deepEqual(mapRegions(apply(map, 'union', 0)), mapRegions(start))
})

test('a state founded by an event can accept land the same year, and cannot disappear under later edits', () => {
  const create = { kind: 'create', key: 'new', name: 'Союз', color: '#ab4367', provinces: [] }
  let map = apply(base, 'found', -2, create, { ...merge, target: 'new' })
  const index = map.cursor
  map = editAt(map, -2, { kind: 'city', points: [71, 70], size: 40 })
  map = editAt(map, -2, area('new', 610, 680))
  map = editAt(map, 12, { kind: 'erase', target: index })
  const [restored] = parseWorldMaps(JSON.stringify([map]))
  assert.equal(ownerAt(restored, -3, 650), 'south')
  assert.equal(ownerAt(restored, -2, 650), 'new')
  assert.equal(ownerAt(restored, -2), 'new')
  assert.equal(validWorldMap(apply(map, 'found', -2)), false)
  assert.equal(validWorldMap(apply(map, 'found', -1, create)), false)
  const before = regionsBeforeEvent(map, 't1', 'found', -2)
  assert.equal(before.has('new'), false)
  assert.equal(before.has('north'), true)
  assert.equal(regionsBeforeEvent(map, 't1', 'later', -2).get('pine').parent, 'new')
  assert.equal(restored.edits[index].kind, 'city')
})

test('splitting moves only selected provinces and does not break a dependent event on undo', () => {
  const initial = editAt(base, 50, { ...pine, key: 'lake', name: 'Озёра' })
  const result = apply(initial, 'division', 50, { ...split, provinces: ['lake'] })
  assert.ok(validWorldMap(result))
  assert.equal(mapRegions(result).find(r => r.key === 'lake').parent, 'east')
  assert.equal(ownerAt(result, 50), 'north')
  assert.equal(validWorldMap({ ...result, cursor: initial.cursor - 1 }), false)
  const unified = apply(result, 'union', 65, { ...merge, source: 'east' })
  assert.ok(validWorldMap(unified))
  assert.equal(validWorldMap(apply(unified, 'division', 66, { ...split, provinces: ['lake'] })), false)
  assert.equal(validWorldMap(apply(unified, 'division', 50)), false)
})

test('event validation rejects missing, duplicate, malformed or incompatible territory references', () => {
  for (const action of [null, {}, { ...split, key: 'north' }, { ...split, source: 'south' }, { ...split, provinces: [] },
    { ...transfer, provinces: ['pine', 'pine'] }, { ...transfer, provinces: ['north'] }, { ...transfer, target: 'missing' },
    { ...merge, source: 'south' }, { ...merge, source: 'pine' }, { ...merge, target: 'pine' }]) {
    assert.equal(validWorldMap(apply(base, 'bad', 30, action)), false)
  }
  const event = apply(base, 'ok', 20, split).territorialEvents[0]
  for (const bad of [null, {}, [null], [event, event], [{ ...event, year: 1.5 }], [{ ...event, after: 1234 }]]) {
    assert.equal(validWorldMap({ ...base, territorialEvents: bad }), false)
  }
})
