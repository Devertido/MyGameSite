import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadWorldLibrary, restoreActiveWorld, activeWorldKey } from '../src/data/worldLibrary.ts'
import { readReference, writeReference, referenceKey, referenceId } from '../src/data/referenceStorage.ts'
import { saveTimeline, rememberSelection } from '../src/data/timelineStorage.ts'

function storageFixture() {
  const data = new Map()
  const storage = { get length() { return data.size }, key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  return { data, storage }
}

test('Новый список показывает личный справочник и старые миры, не меняя сохранения', () => {
  const { data, storage } = storageFixture()
  const reference = readReference(storage)
  reference.characters = [{ id: 'ind', name: 'Личный', description: '' }]
  writeReference(reference, storage)
  saveTimeline('old', { ...reference, name: 'Старый мир', characters: [{ id: 'old-person', name: 'Архивный', description: '' }] }, storage)
  const before = [...data]
  const { entries, skipped } = loadWorldLibrary(storage)
  assert.equal(skipped, 0)
  assert.deepEqual(entries.map(entry => entry.id), [referenceId, 'old'])
  assert.equal(entries[0].timeline.characters[0].name, 'Личный')
  assert.equal(entries[1].timeline.characters[0].name, 'Архивный')
  assert.deepEqual([...data], before)
  assert.equal(restoreActiveWorld(entries, storage), referenceId)
  storage.setItem(activeWorldKey, 'old')
  assert.equal(restoreActiveWorld(entries, storage), 'old')
})

test('Прежний выбранный мир восстанавливается; повреждённый справочник не перезаписывается', () => {
  const { data, storage } = storageFixture()
  saveTimeline('legacy', { ...readReference(storage), name: 'Мир архива' }, storage)
  rememberSelection({ id: 'legacy', calendarIndex: 0 }, storage)
  assert.equal(restoreActiveWorld(loadWorldLibrary(storage).entries, storage), 'legacy')
  storage.setItem(referenceKey, '{broken')
  const result = loadWorldLibrary(storage)
  assert.equal(result.skipped, 1)
  assert.deepEqual(result.entries.map(entry => entry.id), ['legacy'])
  assert.equal(data.get(referenceKey), '{broken')
})
