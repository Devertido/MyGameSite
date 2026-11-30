import assert from 'node:assert/strict'
import { test } from 'node:test'
import { StudyChangedError, writeStudySnapshot } from '../src/data/studyStorage.ts'
import { emptyStudy, studyStorageKey } from '../src/domain/study.ts'

const foreignKey = 'another-application:data'
function fixture(body = 'Исходная глава') {
  return { version: 1, books: [{ id: 'book', title: 'Книга', description: '', category: 'Заметки', cover: 'notes', body }],
    cards: [{ id: 'idea', title: 'Замысел', text: 'Исходная заметка', x: 100, y: 100 }], links: [] }
}
function memoryStorage(initial = []) {
  const data = new Map(initial), writes = []
  const storage = {
    data, writes, failure: undefined,
    getItem: key => data.get(key) ?? null,
    setItem(key, value) {
      if (storage.failure) throw storage.failure
      writes.push([key, value])
      data.set(key, value)
    },
  }
  return storage
}

test('new and consecutive study edits use the returned snapshot and preserve books, desk and foreign keys', () => {
  const storage = memoryStorage([[foreignKey, 'preserved']])
  const first = fixture()
  const firstRaw = writeStudySnapshot(first, null, storage)
  assert.equal(firstRaw, storage.getItem(studyStorageKey))
  const next = { ...first, books: [{ ...first.books[0], body: 'Новая глава' }],
    cards: [{ ...first.cards[0], text: 'Новая заметка', x: 300 }] }
  const nextRaw = writeStudySnapshot(next, firstRaw, storage)
  assert.equal(nextRaw, storage.getItem(studyStorageKey))
  assert.deepEqual(JSON.parse(nextRaw), next)
  assert.equal(first.books[0].body, 'Исходная глава')
  assert.equal(storage.getItem(foreignKey), 'preserved')
  assert.deepEqual(storage.writes.map(([key]) => key), [studyStorageKey, studyStorageKey])
})

test('a stale book or desk tab cannot overwrite study data restored in another tab', () => {
  const expectedRaw = JSON.stringify(fixture())
  const restoredRaw = JSON.stringify(fixture('Восстановленная глава'))
  const storage = memoryStorage([[studyStorageKey, expectedRaw], [foreignKey, 'preserved']])
  storage.data.set(studyStorageKey, restoredRaw)
  const before = new Map(storage.data)
  assert.throws(() => writeStudySnapshot(fixture('Устаревшая правка'), expectedRaw, storage), error =>
    error instanceof StudyChangedError && error.name === 'StudyChangedError')
  assert.deepEqual(storage.data, before)
  assert.equal(storage.writes.length, 0)
})

test('a restore that removes the study key cannot be undone by a stale open tab', () => {
  const expectedRaw = JSON.stringify(fixture())
  const storage = memoryStorage([[studyStorageKey, expectedRaw], [foreignKey, 'preserved']])
  storage.data.delete(studyStorageKey)
  assert.throws(() => writeStudySnapshot(fixture('Устаревшая правка'), expectedRaw, storage), StudyChangedError)
  assert.equal(storage.getItem(studyStorageKey), null)
  assert.deepEqual([...storage.data], [[foreignKey, 'preserved']])
  assert.equal(storage.writes.length, 0)
})

test('quota failure propagates without changing the existing snapshot or unrelated storage', () => {
  const expectedRaw = JSON.stringify(fixture())
  const storage = memoryStorage([[studyStorageKey, expectedRaw], [foreignKey, 'preserved']])
  const before = new Map(storage.data)
  const failure = new DOMException('Storage is full', 'QuotaExceededError')
  storage.failure = failure
  assert.throws(() => writeStudySnapshot(emptyStudy(), expectedRaw, storage), error => error === failure)
  assert.deepEqual(storage.data, before)
  assert.equal(storage.writes.length, 0)
})
