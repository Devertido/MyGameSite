import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyStudy, moveDeskCard, parseStudy, removeDeskCard } from '../src/domain/study.ts'

test('Study books, board edits and links survive serialization without changing archive data', () => {
  const study = emptyStudy()
  study.books.push({ id: 'new-book', title: 'Новая книга', description: 'Описание', category: 'Заметки', cover: 'notes', body: 'Текст книги', updated: '2026-11-28T12:00:00.000Z' })
  study.cards[0] = moveDeskCard(study.cards[0], 345, 600)
  study.links.push({ id: 'new-link', from: 'mystery', to: 'journey', label: 'объясняет' })
  assert.deepEqual(parseStudy(JSON.stringify(study)), study)
  assert.deepEqual([study.cards[0].x, study.cards[0].y], [345, 600])
})

test('Removing a card prunes only its connections and leaves the original available for undo', () => {
  const original = emptyStudy()
  const updated = removeDeskCard(original, 'idea')
  assert.equal(updated.cards.length, original.cards.length - 1)
  assert.equal(updated.links.some(link => link.from === 'idea' || link.to === 'idea'), false)
  assert.equal(updated.links.some(link => link.id === 'third'), true)
  assert.equal(original.cards.some(card => card.id === 'idea'), true)
  assert.equal(original.links.length, 3)
})

test('Board positions stay on the desk; corrupt, duplicate and dangling records are rejected', () => {
  const study = emptyStudy()
  const card = moveDeskCard(study.cards[0], -100, 5000)
  assert.deepEqual([card.x, card.y], [20, 880])
  assert.throws(() => parseStudy('{bad'))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, books: [...study.books, study.books[0]] })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, cards: study.cards.map((c, i) => i ? c : { ...c, x: -1 }) })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, links: [{ id: 'bad', from: 'idea', to: 'missing', label: '' }] })))
  assert.throws(() => parseStudy(JSON.stringify({ ...study, cards: [{ ...study.cards[0], image: 'javascript:alert(1)' }], links: [] })))
})
