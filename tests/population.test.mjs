import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReference } from '../src/data/referenceStorage.ts'
import { importTimeline, exportTimeline } from '../src/data/timelineStorage.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { referenceCards, findLinkedCard } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'
import { deleteReferenceCard } from '../src/domain/deleteCard.ts'
import { populationTotal } from '../src/domain/population.ts'

const population = [{ race: 'Эльфы', count: 1500 }, { race: 'Люди', count: 12000 }]
const location = { id: 'city', title: 'Столица', summary: '', body: '', population }
const world = {
  ...readReference({ getItem: () => null }), locations: [location],
  lore: { ...emptyLore, races: ['Эльфы', 'Люди'], descriptions: [{ section: 'races', name: 'Эльфы', text: 'Хранители лесов' }] },
}
const reload = doc => importTimeline(exportTimeline(doc))

test('location residents are counted once and follow their race card through a rename', () => {
  const doc = reload(world)
  assert.equal(populationTotal(doc.locations[0].population), 13500)
  const elf = referenceCards(doc).find(card => card.title === 'Эльфы')
  assert.equal(elf.summary, 'Хранители лесов')
  const updated = reload(renameReferenceCard(doc, elf, 'Лесные эльфы'))
  assert.equal(findLinkedCard(referenceCards(updated), elf.id).title, 'Лесные эльфы')
  assert.deepEqual(updated.locations[0].population, [{ race: 'Лесные эльфы', count: 1500 }, population[1]])
  assert.deepEqual(reload(deleteReferenceCard(doc, elf.id)).locations[0].population, population)
})

test('only locations accept population lists and counts must be whole and safe to add', () => {
  for (const rows of [[population[0], population[0]], [null], [{ race: '', count: 12 }],
    ...[-1, 2.2, '50', Number.MAX_SAFE_INTEGER].map(count => [{ race: 'Орки', count }, ...population])]) {
    assert.throws(() => reload({ ...world, locations: [{ ...location, population: rows }] }))
  }
  assert.throws(() => reload({ ...world, items: [location] }))
  assert.equal(reload({ ...world, locations: [{ ...location, population: undefined }] }).locations[0].population, undefined)
})
