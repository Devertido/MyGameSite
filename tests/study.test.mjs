import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deskSize, emptyStudy, moveDeskCard, parseStudy, removeDeskCard, removeStudyExamples } from '../src/domain/study.ts'

function fixture() {
  return { version: 1, books: [{ id: 'custom', title: 'Книга автора', description: '', category: 'Заметки', cover: 'notes', body: 'Статья автора' }],
    cards: ['idea', 'city', 'mystery', 'journey'].map((id, index) => ({ id, title: `Запись автора ${index}`, text: 'Собственный текст', x: 50 + index * 300, y: 50 })),
    links: [{ id: 'first', from: 'idea', to: 'city', label: 'первая связь' }, { id: 'second', from: 'idea', to: 'mystery', label: 'вторая связь' }, { id: 'third', from: 'city', to: 'journey', label: 'третья связь' }] }
}

test('Study books, board edits and links survive serialization without changing archive data', () => {
  const study = fixture()
  study.books.push({ id: 'new-book', title: 'Новая книга', description: 'Описание', category: 'Заметки', cover: 'notes', body: 'Текст книги', updated: '2026-11-28T12:00:00.000Z' })
  study.cards[0] = moveDeskCard(study.cards[0], 345, 600)
  study.links.push({ id: 'new-link', from: 'mystery', to: 'journey', label: 'объясняет' })
  assert.deepEqual(parseStudy(JSON.stringify(study)), study)
  assert.deepEqual([study.cards[0].x, study.cards[0].y], [345, 600])
})

test('Removing a card prunes only its connections and leaves the original available for undo', () => {
  const original = fixture()
  const updated = removeDeskCard(original, 'idea')
  assert.equal(updated.cards.length, original.cards.length - 1)
  assert.equal(updated.links.some(link => link.from === 'idea' || link.to === 'idea'), false)
  assert.equal(updated.links.some(link => link.id === 'third'), true)
  assert.equal(original.cards.some(card => card.id === 'idea'), true)
  assert.equal(original.links.length, 3)
})

test('Board positions stay on the desk; corrupt, duplicate and dangling records are rejected', () => {
  const study = fixture()
  const card = moveDeskCard(study.cards[0], -100, 5000)
  assert.deepEqual(deskSize, { width: 7680, height: 4320 })
  assert.deepEqual([card.x, card.y], [20, 4000])
  assert.throws(() => parseStudy('{bad'))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, books: [...study.books, study.books[0]] })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, cards: study.cards.map((c, i) => i ? c : { ...c, x: -1 }) })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, links: [{ id: 'bad', from: 'idea', to: 'missing', label: '' }] })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, cards: [{ ...study.cards[0], image: 'javascript:alert(1)' }], links: [] })))
})

test('First launch is empty; legacy examples disappear while authored and edited records remain', () => {
  assert.deepEqual(emptyStudy(), { version: 1, books: [], cards: [], links: [] })
  const study = fixture()
  study.books.push({ id: 'history', title: 'История Арены', description: 'Летописи мира: великие эпохи, ключевые события, расцвет и падение держав.', category: 'История', cover: 'history', body: '', source: 'chronicles' })
  study.cards[1] = { id: 'city', title: 'Место действия', text: 'Город, в котором начинается история.', image: 'kingdoms', x: 700, y: 100 }
  const cleaned = removeStudyExamples(study)
  assert.equal(cleaned.books.some(book => book.id === 'history'), false)
  assert.equal(cleaned.books[0].body, 'Статья автора')
  assert.equal(cleaned.cards.some(card => card.id === 'city'), false)
  assert.equal(cleaned.cards.some(card => card.id === 'idea'), true)
  assert.deepEqual(cleaned.links.map(link => link.id), ['second'])
  assert.deepEqual(removeStudyExamples(cleaned), cleaned)
  assert.equal(study.books.length, 2)
})
