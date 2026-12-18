import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReference } from '../src/data/referenceStorage.ts'
import { importTimeline, exportTimeline } from '../src/data/timelineStorage.ts'
import { deleteReferenceCard } from '../src/domain/deleteCard.ts'
import { readTrade } from '../src/domain/trade.ts'

const world = readReference({ getItem: () => null })
const reload = doc => importTimeline(exportTimeline(doc))
const trade = { production: ['Медь'], exports: ['Лес', 'Кожа'], imports: ['Шёлк'] }
const state = { id: 'north', name: 'Север', type: 'Государство', government: 'Монархия',
  memberCount: 500, memberIds: [], trade }
const city = { id: 'city', title: 'Порт', type: 'Город', body: '', summary: '', trade }

test('trade fields accept several goods, omit blanks and avoid counting repeats', () => {
  const data = new FormData()
  assert.equal(readTrade(data), undefined)
  data.append('exports', 'лес, Кожа;  ')
  data.append('exports', 'Лес')
  data.append('production', ' Медь ')
  data.append('imports', 'Шёлк')
  assert.deepEqual(readTrade(data), trade)
})

test('organizations can omit the year and save government, size and goods alongside a settlement', () => {
  const saved = reload({ ...world, locations: [city], organizations: [state] })
  assert.deepEqual(saved.locations[0].trade, trade)
  assert.deepEqual(saved.organizations[0], state)
  for (const bad of [{ memberCount: -1 }, { memberCount: 1.5 }, { trade: { ...trade, imports: [4] } }]) {
    assert.throws(() => reload({ ...world, organizations: [{ ...state, ...bad }] }))
  }
  assert.throws(() => reload({ ...world, locations: [{ ...city, trade: { ...trade, exports: [''] } }] }))
})

test('removing a card clears only its own catalog cover', () => {
  const image = 'data:image/png;base64,AAAA'
  const covers = [{ key: 'reference:location:city', image }, { key: 'reference:organization:north', image }]
  const doc = reload({ ...world, locations: [city], organizations: [state], catalogCovers: covers })
  assert.deepEqual(doc.catalogCovers, covers)
  assert.deepEqual(reload(deleteReferenceCard(doc, covers[0].key)).catalogCovers, [covers[1]])
})
