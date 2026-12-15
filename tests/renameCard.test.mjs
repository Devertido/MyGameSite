import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readReference } from '../src/data/referenceStorage.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { referenceCards, findLinkedCard } from '../src/domain/referenceCards.ts'
import { renameReferenceCard, renameCharacter } from '../src/domain/renameCard.ts'
import { wikiIndex, wikiParts } from '../src/domain/wikiLinks.ts'

function world() {
  return {
    ...readReference({ getItem: () => null }),
    items: [{ id: 'key', title: 'Ключ', summary: 'Из башни', body: 'Описание', ownerId: 'person' }],
    characters: [{ id: 'person', name: 'Ян', surname: 'Север', characterClass: 'Маг', abilityNames: ['Взгляд'], description: '' }],
    lore: { ...emptyLore, classes: ['Маг', 'Страж'], spells: ['Свет'], abilities: ['Взгляд'], surnames: ['Север'],
      descriptions: [{ name: 'Свет', section: 'spells', text: 'Сияние' }],
      classProgression: [{ name: 'Маг', levels: [{ level: 1, skills: '', abilities: '', spells: ['Свет'], abilityNames: ['Взгляд'] }] }],
    },
  }
}
function rename(data, from, to) {
  const card = referenceCards(data).find(card => card.title === from)
  return importTimeline(exportTimeline(renameReferenceCard(data, card, to)))
}

test('Изменение названия предмета сохраняет владельца и старые ссылки', () => {
  const initial = world()
  const result = rename(rename(initial, 'Ключ', 'Золотой ключ'), 'Золотой ключ', 'Ключ от башни')
  assert.deepEqual(result.items[0], { ...initial.items[0], title: 'Ключ от башни' })
  assert.equal(wikiParts('[[Ключ]]', wikiIndex(result))[0].href, '#lore?section=items&entry=key')
  assert.equal(initial.items[0].title, 'Ключ')
  assert.throws(() => rename(initial, 'Ключ', '   '))
})

test('Переименование словарных карточек сохраняет ссылки на стене и развитие класса', () => {
  let data = world()
  assert.throws(() => rename(data, 'Маг', 'страж'))
  for (const [from, to] of [['Маг', 'Волшебник'], ['Свет', 'Луч'], ['Взгляд', 'Зрение'], ['Север', 'Мороз']]) {
    data = rename(data, from, to)
  }
  const person = data.characters[0]
  assert.equal(person.surname, 'Мороз')
  assert.equal(person.characterClass, 'Волшебник')
  assert.deepEqual(person.abilityNames, ['Зрение'])
  const level = data.lore.classProgression[0].levels[0]
  assert.deepEqual(level.spells, ['Луч'])
  assert.deepEqual(level.abilityNames, ['Зрение'])
  const linked = findLinkedCard(referenceCards(data), 'reference:spell:Свет')
  assert.equal(linked.title, 'Луч')
  assert.equal(linked.summary, 'Сияние')
  const updated = importTimeline(exportTimeline(renameCharacter(data, person.id, 'Кай', 'Мороз')))
  assert.equal(wikiParts('[[Ян Север]]', wikiIndex(updated))[0].href, '#characters?character=person')
  assert.equal(updated.characters[0].name, 'Кай')
})
