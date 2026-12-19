import assert from 'node:assert/strict'
import { test } from 'node:test'
import { referenceId } from '../src/data/referenceStorage.ts'
import { atlasCardTypes } from '../src/domain/atlasCards.ts'
import { referenceHref } from '../src/domain/atlasRoute.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { cardKey, cardSections, findLinkedCard, homeCardTarget, referenceCards } from '../src/domain/referenceCards.ts'
import { wikiIndex, wikiParts } from '../src/domain/wikiLinks.ts'

const timeline = {
  characters: [{ id: 'mage', name: 'Ян', description: '[[Фаэрбол]]' }],
  locations: [{ id: 'city', title: 'Белый город' }],
  items: [{ id: 'book', title: 'Книга' }],
  goods: [{ id: 'wood', title: 'Древесина' }],
  organizations: [{ id: 'order', name: 'Орден', memberIds: [] }],
  events: [{ id: 'festival', title: 'Праздник' }],
  lore: {
    ...emptyLore, abilities: ['Вспышка'], spells: ['Фаэрбол'], classes: ['Маг'], surnames: ['Север'], races: ['Эльфы'],
    bestiary: [{ id: 'bird', name: 'Сокол', type: 'Птица', description: '', abilities: {} }],
    cultures: [{ id: 'folk', name: 'Жители гор', fields: ['', '', '', ''], links: [] }],
    faiths: [{ id: 'sun', name: 'Путь солнца', fields: ['', '', '', ''], links: [] }],
    backgrounds: [{ id: 'sage', name: 'Мудрец', description: 'Хранитель знаний', image: '' }],
  },
}
const records = referenceCards(timeline)
const index = wikiIndex(timeline)

test('Ссылки на все виды карточек совпадают с ключами дерева объектов', () => {
  const cards = [...records, { type: 'character', title: 'Ян', id: 'character:mage' }]
  assert.equal(new Set(cards.map(card => card.type)).size, atlasCardTypes.length)
  for (const card of cards) {
    const [{ href }] = wikiParts('[[' + card.title + ']]', index)
    assert.deepEqual(homeCardTarget(href, referenceId), { type: card.type, key: card.id }, card.title)
  }
})

test('Заклинание из персонажа, предмет с таким же названием и старая ссылка остаются различимы', () => {
  const [{ href }] = wikiParts(timeline.characters[0].description, index)
  const target = homeCardTarget(href, referenceId)
  assert.equal(target.key, 'reference:spell:Фаэрбол')
  assert.notEqual(target.key, cardKey('item', 'Фаэрбол'))
  const renamed = { ...records.find(card => card.type === 'spell'), id: cardKey('spell', 'Огонь'), aliases: ['Фаэрбол'] }
  assert.equal(findLinkedCard([renamed], target.key), renamed)
  const name = 'Фаэрбол + лёд: 50% & #1'
  assert.equal(homeCardTarget(referenceHref('spells', { entry: name, world: referenceId }), referenceId).key,
    cardKey('spell', name))
})

test('Ссылка на раздел ведёт к фильтру, ссылки на архив и другой мир остаются отдельными', () => {
  for (const [type] of atlasCardTypes) {
    assert.deepEqual(homeCardTarget(referenceHref(cardSections[type]), referenceId), { type, key: undefined })
  }
  for (const hash of ['#cabinet', '#archive-workspace', '#desk', '#reference?section=items&entry=book&world=other']) {
    assert.equal(homeCardTarget(hash, referenceId), undefined)
  }
})
