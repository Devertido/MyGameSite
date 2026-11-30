import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyLoreRename, createLoreRename } from '../src/domain/loreRename.ts'
import { appliedAbilityEffects, emptyLore, raceDetailsFor } from '../src/domain/lore.ts'
import { readReference } from '../src/data/referenceStorage.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'

function worldFixture() {
  return {
    ...readReference({ getItem: () => null }),
    characters: [
      { id: 'elf', name: 'Альва', description: '', race: ' эЛЬФ ', characterClass: 'Воин', abilities: { strength: 10 } },
      { id: 'dwarf', name: 'Борин', description: '', race: 'Гном', characterClass: 'Маг' },
    ],
    lore: {
      ...emptyLore, races: ['Эльф', 'Гном'], classes: ['Воин', 'Маг'],
      descriptions: [{ section: 'races', name: 'Эльф', text: 'Лесной народ' }, { section: 'classes', name: 'Воин', text: 'Мастер оружия' }],
      raceDetails: [{ name: 'Эльф', image: '', lifespan: '', height: '', size: '', bonuses: '', debuffs: '', abilityBonuses: { strength: 2 } }],
      classBadges: [{ name: 'Воин', icon: 'file:warrior.png' }],
      classPrimaryAbilities: [{ name: 'Воин', abilities: ['strength'] }],
      classProgression: [{ name: 'Воин', levels: [{ level: 1, skills: 'Атлетика', abilities: '', spells: [] }] }],
    },
  }
}

test('Переименование расы сохраняет персонажей, расовые поправки и записи справочника', () => {
  const world = worldFixture()
  const before = JSON.stringify(world)
  const rename = createLoreRename('races', 'Эльф', 'Лесной эльф')
  assert.ok(rename)
  const renamed = applyLoreRename(world, rename)
  assert.equal(renamed.characters[0].race, 'Лесной эльф')
  assert.equal(renamed.characters[1].race, 'Гном')
  assert.deepEqual(renamed.lore.races, ['Лесной эльф', 'Гном'])
  assert.equal(renamed.lore.descriptions[0].name, 'Лесной эльф')
  assert.equal(renamed.lore.raceDetails[0].name, 'Лесной эльф')
  for (const current of [renamed, importTimeline(exportTimeline(renamed))]) {
    const person = current.characters[0]
    assert.equal(appliedAbilityEffects(current.lore, person.abilityNames, person.abilities, raceDetailsFor(current.lore, person.race)).scores.strength, 12)
  }
  assert.equal(JSON.stringify(world), before)
  assert.deepEqual(applyLoreRename(renamed, rename), renamed)
})

test('Переименование класса сохраняет класс персонажа, значок, характеристики и прогрессию', () => {
  const world = worldFixture()
  const rename = createLoreRename('classes', 'Воин', 'Рыцарь')
  assert.ok(rename)
  const renamed = applyLoreRename(world, rename)
  assert.equal(renamed.characters[0].characterClass, 'Рыцарь')
  assert.equal(renamed.characters[1].characterClass, 'Маг')
  assert.deepEqual(renamed.lore.classes, ['Рыцарь', 'Маг'])
  assert.equal(renamed.lore.descriptions[1].name, 'Рыцарь')
  const restored = importTimeline(exportTimeline(renamed))
  const name = restored.characters[0].characterClass
  assert.equal(restored.lore.classBadges.find(entry => entry.name === name).icon, 'file:warrior.png')
  assert.deepEqual(restored.lore.classPrimaryAbilities.find(entry => entry.name === name).abilities, ['strength'])
  assert.equal(restored.lore.classProgression.find(entry => entry.name === name).levels[0].skills, 'Атлетика')
  assert.deepEqual(applyLoreRename(renamed, rename), renamed)
})

test('Прежние переименования родов и способностей продолжают обновлять связи персонажей', () => {
  const world = worldFixture()
  world.characters[0].dynasty = 'Дом Альвов'
  world.characters[0].abilityNames = ['Полёт', 'Сила']
  const house = applyLoreRename(world, createLoreRename('dynasties', 'Дом Альвов', 'Дом Леса'))
  assert.equal(house.characters[0].dynasty, 'Дом Леса')
  const ability = applyLoreRename(world, createLoreRename('abilities', 'Полёт', 'Парение'))
  assert.deepEqual(ability.characters[0].abilityNames, ['Парение', 'Сила'])
  assert.equal(createLoreRename('races', null, 'Новая раса'), undefined)
  assert.equal(createLoreRename('classes', 'Воин', 'Воин'), undefined)
  assert.equal(applyLoreRename(world), world)
})
