import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReference } from '../src/data/referenceStorage.ts'
import { importTimeline, exportTimeline } from '../src/data/timelineStorage.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { referenceCards, findLinkedCard } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'
import { deleteReferenceCard } from '../src/domain/deleteCard.ts'
import { populationTotal, worldPopulation } from '../src/domain/population.ts'

const population = [{ race: 'Эльфы', count: 1500 }, { race: 'Люди', count: 12000 }]
const location = { id: 'city', title: 'Столица', summary: '', body: '', population }
const world = {
  ...readReference({ getItem: () => null }), locations: [location],
  lore: { ...emptyLore, races: ['Эльфы', 'Люди'], descriptions: [{ section: 'races', name: 'Эльфы', text: 'Хранители лесов' }] },
}
const reload = doc => importTimeline(exportTimeline(doc))

test('world totals use location records, keep zero counts and distinguish a beast from its namesake race', () => {
  const residents = [{ race: 'Эльфы', creatureId: 'e', count: 45 }, ...population]
  const doc = reload({ ...world, locations: [
    { ...location, population: residents },
    { ...location, id: 'village', population: [{ race: 'Эльфы', count: 17 }, { race: 'Орки', count: 0 }] },
  ] })
  const race = referenceCards(doc).find(card => card.type === 'race' && card.entryId === 'Эльфы')
  const renamed = reload(renameReferenceCard(doc, race, 'Эльдары'))
  const totals = worldPopulation(renamed.locations)
  assert.equal(totals('Эльдары').replace(/\s/g, ''), '1517')
  assert.equal(totals('Эльфы'), undefined)
  assert.equal(totals('Новый вид', 'e'), '45')
  assert.equal(totals('Орки'), '0')
  assert.deepEqual(renamed.locations[0].population[0], residents[0])
  assert.throws(() => reload({ ...world, locations: [{ ...location, population: [
    residents[0], { race: 'Другой', creatureId: 'e', count: 1 },
  ] }] }))
})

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
