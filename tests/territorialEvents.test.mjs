import assert from 'node:assert/strict'
import test from 'node:test'
import { standardYear } from '../src/domain/calendar.ts'
import { createWorldMap, mapRegions } from '../src/domain/cartographer.ts'
import { mapAtYear } from '../src/domain/mapHistory.ts'
import { cartographerKey, readWorldMaps } from '../src/data/cartographer.ts'
import { saveEventTimeline } from '../src/data/territorialEvents.ts'

const { daysPerYear, ...calendar } = standardYear
const timeline = { name: 'История', startYear: -20, endYear: 150, daysPerYear,
  calendars: [{ ...calendar, name: 'Общий', era: { systemAnchorYear: 0, calendarAnchorYear: 0, hasYearZero: true } }] }
const event = { id: 'accord', year: 5, title: 'Договор', description: '' }
const founded = { kind: 'create', key: 'union', name: 'Союз', color: '#aa7755', provinces: [] }
const withEvent = { ...timeline, events: [event] }
const timelineKey = 'arena-atlas:timeline:v1:history'

function fixture() {
  const maps = ['Мир', 'Область', 'Другой мир'].map((name, index) =>
    ({ ...createWorldMap(name, 1000, 700), timelineId: index === 2 ? 'other' : 'history' }))
  const values = new Map([[cartographerKey, JSON.stringify(maps)], [timelineKey, JSON.stringify(timeline)]])
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  const change = { maps: maps.slice(0, 2), eventId: event.id,
    actions: maps.slice(0, 2).map(map => ({ mapId: map.id, action: founded })) }
  return { values, storage, change, maps }
}

test('saving one event affects only selected maps, and moving and deleting it do not leave stale changes', () => {
  const { storage, maps, values, change } = fixture()
  saveEventTimeline('history', withEvent, change, storage)
  const saved = readWorldMaps(storage)
  assert.deepEqual(saved.map(m => mapRegions(m).length), [1, 1, 0])
  assert.deepEqual(saved[2], maps[2])
  assert.equal(JSON.parse(values.get(timelineKey)).events[0].year, 5)
  const updated = saveEventTimeline('history', { ...timeline, events: [{ ...event, year: 13 }] },
    { ...change, maps: saved, actions: change.actions.slice(0, 1) }, storage)
  assert.deepEqual(updated.map(m => mapRegions(mapAtYear(m, 12)).length), [0, 0, 0])
  assert.deepEqual(updated.map(m => mapRegions(mapAtYear(m, 13)).length), [1, 0, 0])
  saveEventTimeline('history', timeline, { ...change, maps: updated, actions: [] }, storage)
  assert.deepEqual(readWorldMaps(storage), maps)
})

test('a failed write, a conflicting timeline or an invalid second map leaves both documents unchanged', () => {
  const { storage, values, change, maps } = fixture()
  const before = new Map(values)
  const failing = { ...storage, setItem(key, value) {
    if (key === timelineKey) throw new Error('quota')
    storage.setItem(key, value)
  } }
  assert.throws(() => saveEventTimeline('history', withEvent, change, failing), /quota/)
  assert.deepEqual(values, before)
  assert.throws(() => saveEventTimeline('history', withEvent, { ...change, actions: [change.actions[0],
    { mapId: maps[1].id, action: { ...founded, name: ' ' } }] }, storage))
  assert.throws(() => saveEventTimeline('history', withEvent, { ...change, maps,
    actions: [{ mapId: maps[2].id, action: founded }] }, storage))
  assert.deepEqual(values, before)
  maps[0].name = 'Изменено в другой вкладке'
  storage.setItem(cartographerKey, JSON.stringify(maps))
  const concurrent = new Map(values)
  assert.throws(() => saveEventTimeline('history', withEvent, { ...change, maps: JSON.parse(before.get(cartographerKey)) }, storage))
  assert.deepEqual(values, concurrent)
})
