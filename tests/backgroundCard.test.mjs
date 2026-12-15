import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReference, writeReference } from '../src/data/referenceStorage.ts'
import { importTimeline, exportTimeline } from '../src/data/timelineStorage.ts'
import { emptyLore, removeMissingLoreLinks, validLore } from '../src/domain/lore.ts'
import { backgroundNameTaken } from '../src/domain/loreRename.ts'
import { referenceCards } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'
import { wikiIndex, wikiParts } from '../src/domain/wikiLinks.ts'

const background = {
  id: 'guide', name: 'Проводник', description: 'Знает горные тропы.', image: 'data:image/png;base64,AA==',
  skills: 'Выживание', tools: 'Компас', languages: 'Общий', equipment: 'Карта', feature: 'Знаток гор',
}
const reference = {
  ...readReference({ getItem: () => null }),
  lore: { ...emptyLore, backgrounds: [background] },
  characters: [
    { id: 'a', name: 'Ян', description: '', biography: 'Жил в горах.', backgroundId: background.id },
    { id: 'b', name: 'Элира', description: '', backgroundId: background.id },
  ],
}

test('Предыстория хранится один раз, мини-карточка показывает изображение и навыки', () => {
  const data = new Map()
  writeReference(reference, { setItem: (key, value) => data.set(key, value) })
  const restored = readReference({ getItem: key => data.get(key) })
  assert.deepEqual(restored.lore.backgrounds, [background])
  assert.deepEqual(restored.characters, reference.characters)
  const [card] = referenceCards(restored)
  assert.equal(card.type, 'background')
  assert.equal(card.image, background.image)
  assert.equal(card.summary, background.description)
  assert.equal(Object.fromEntries(card.facts)['Навыки'], 'Выживание')
})

test('Переименование предыстории сохраняет ссылки в тексте, на стене и у персонажей', () => {
  const [card] = referenceCards(reference)
  const renamed = renameReferenceCard(reference, card, 'Следопыт')
  const [after] = referenceCards(renamed)
  assert.equal(after.id, card.id)
  assert.equal(after.title, 'Следопыт')
  assert.equal(backgroundNameTaken(renamed, 'new', ' проводник '), true)
  assert.equal(backgroundNameTaken(renamed, 'guide', 'Проводник'), false)
  assert.deepEqual(renamed.characters, reference.characters)
  for (const mention of ['[[Проводник]]', '[[Предыстории: Следопыт]]']) {
    assert.equal(wikiParts(mention, wikiIndex(renamed))[0].href, '#lore?section=backgrounds&entry=guide')
  }
})

test('Удаление предыстории снимает привязки, сохраняя биографию и прежние данные', () => {
  const unlinked = removeMissingLoreLinks({ ...reference, lore: { ...emptyLore, backgrounds: [] } })
  const restored = importTimeline(exportTimeline(unlinked))
  assert.deepEqual(restored.characters, reference.characters.map(({ backgroundId: _backgroundId, ...person }) => person))
  assert.ok(validLore(emptyLore, restored))
  assert.deepEqual(referenceCards(restored), [])
})

test('Проверка данных отвергает неверные поля, дубликаты ID и отсутствующую предысторию', () => {
  for (const backgrounds of [[background, background], [{ ...background, skills: 0 }], [{ ...background, image: 'bad' }]]) {
    assert.equal(validLore({ ...emptyLore, backgrounds }, reference), false)
  }
  assert.throws(() => importTimeline(exportTimeline({ ...reference, lore: emptyLore })))
})
