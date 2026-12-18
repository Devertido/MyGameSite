import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReference } from '../src/data/referenceStorage.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'
import { appliedAbilityEffects, characterRace, emptyLore, readRaceTraits } from '../src/domain/lore.ts'
import { referenceCards } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'
import { deleteReferenceCard } from '../src/domain/deleteCard.ts'

const reload = world => importTimeline(exportTimeline(world))
const traits = {
  size: 'Обычный', height: '170–185', lifespan: '80', bonuses: '', debuffs: '', speedFeet: 30,
  abilityNames: ['Свет'], spellNames: ['Свет'], abilityBonuses: { strength: 3 },
}
const lore = { ...emptyLore, abilities: ['Свет'], spells: ['Свет'], races: ['Люди'],
  raceDetails: [{ name: 'Люди', image: '', ...traits }] }
const person = { id: 'a', name: 'Ян', description: '', race: 'Люди', abilities: { strength: 12 } }
const base = { ...readReference({ getItem: () => null }), lore, characters: [person] }

test('old characters use the race defaults and personal edits survive round trips without changing the race', () => {
  const doc = reload(base)
  assert.equal(characterRace(doc.lore, doc.characters[0]).speedFeet, 30)
  const fields = new FormData()
  for (const [key, value] of Object.entries({
    'speed-feet': '42', size: 'Средний', height: '160', 'height-max': '180',
    'race-ability': 'Свет', 'race-spell': 'Свет', 'race-bonus-strength': '5',
  })) fields.append(key, value)
  const raceTraits = readRaceTraits(fields, traits)
  const saved = reload({ ...doc, characters: [{ ...person, raceTraits }] })
  const race = characterRace(saved.lore, saved.characters[0])
  assert.equal(race.speedFeet, 42)
  assert.equal(race.height, '160–180')
  assert.equal(race.size, 'Средний')
  assert.equal(appliedAbilityEffects(lore, [], person.abilities, race).scores.strength, 17)
  assert.deepEqual(saved.lore, lore)
  fields.set('height-max', '100')
  assert.equal(readRaceTraits(fields), null)
})

test('race defaults and personal traits retain distinct spell and ability links on rename and deletion', () => {
  let doc = reload({ ...base, characters: [{ ...person, raceTraits: traits }] })
  for (const [type, field] of [['spell', 'spellNames'], ['ability', 'abilityNames']]) {
    const card = referenceCards(doc).find(item => item.type === type)
    assert.equal(card.title, 'Свет')
    doc = reload(renameReferenceCard(doc, card, 'Заря'))
    assert.deepEqual(doc.lore.raceDetails[0][field], ['Заря'])
    assert.deepEqual(doc.characters[0].raceTraits[field], ['Заря'])
    doc = reload(deleteReferenceCard(doc, referenceCards(doc).find(item => item.type === type).id))
    assert.deepEqual(doc.lore.raceDetails[0][field], [])
    assert.deepEqual(doc.characters[0].raceTraits[field], [])
  }
})

test('invalid character traits are rejected before saving', () => {
  for (const patch of [{ spellNames: ['Нет'] }, { abilityNames: ['Свет', 'Свет'] }, { speedFeet: -3 }, { size: 2 }]) {
    assert.throws(() => reload({ ...base, characters: [{ ...person, raceTraits: { ...traits, ...patch } }] }))
  }
})
