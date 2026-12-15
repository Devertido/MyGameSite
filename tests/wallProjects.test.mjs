import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wallObjectsKey } from '../src/domain/wallObjects.ts'
import { changeWallState, readWallState } from '../src/data/useWallObjects.ts'
import { activateWallProject, activeWallProject, activeWallProjectKey, createWallProject,
  defaultProject, exportWallProject, importWallProject, listWallProjects, renameWallProject, wallProjectKey } from '../src/data/wallProjects.ts'

const note = { id: 'a', kind: 'note', text: 'Замысел', x: -10, y: 6 }
const legacy = JSON.stringify({ version: 1, objects: [note] })
function memory() {
  const data = new Map()
  return {
    data,
    get length() { return data.size }, key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
  }
}

test('an open wall keeps its new name after drawing and undo, but rejects conflicting object edits', () => {
  const storage = memory()
  const project = createWallProject('Стена', [note], storage)
  const opened = readWallState(storage, project)
  renameWallProject(project.id, 'Город', storage)
  const drawn = changeWallState(opened, { put: { ...note, x: 50 } }, storage)
  assert.equal(drawn.error, '')
  assert.equal(drawn.project.name, 'Город')
  assert.match(changeWallState(opened, { remove: note.id }, storage).error, /вкладке/)
  const undone = changeWallState(drawn, 'undo', storage)
  assert.equal(undone.error, '')
  const latest = readWallState(storage, project)
  assert.equal(latest.project.name, 'Город')
  assert.deepEqual(latest.objects, [note])
})

test('first run does not write anything, empty default exports and stays available after switching', () => {
  const storage = memory()
  assert.equal(activeWallProject(storage), null)
  assert.deepEqual(listWallProjects(storage), [])
  const json = exportWallProject(defaultProject, storage)
  assert.deepEqual(JSON.parse(json).objects, [])
  assert.equal(storage.length, 0)
  const copy = importWallProject(json, 'Другое имя', storage)
  assert.equal(copy.name, defaultProject.name)
  assert.notEqual(copy.id, defaultProject.id)
  assert.equal(activeWallProject(storage), null)
  activateWallProject(defaultProject, storage)
  assert.deepEqual(activeWallProject(storage), defaultProject)
  activateWallProject(copy, storage)
  assert.deepEqual(activeWallProject(storage), copy)
  assert.deepEqual(listWallProjects(storage), [copy, defaultProject])
})

test('imports allocate independent IDs and never modify legacy data, source projects or selection', () => {
  const storage = memory()
  storage.setItem(wallObjectsKey, legacy)
  assert.deepEqual(listWallProjects(storage), [defaultProject])
  const first = importWallProject('\uFEFF' + legacy, ' Мир ', storage)
  assert.equal(first.name, 'Мир')
  activateWallProject(first, storage)
  const json = exportWallProject(first, storage)
  const copy = importWallProject(json, 'Не используется', storage)
  assert.notEqual(copy.id, first.id)
  assert.equal(copy.name, first.name)
  const old = { ...JSON.parse(json), updatedAt: '2020-01-01T00:00:00.000Z' }
  storage.setItem(wallProjectKey(copy.id), JSON.stringify(old))
  const state = readWallState(storage, copy)
  const moved = { ...note, y: 18 }
  const changed = changeWallState(state, { put: moved }, storage)
  assert.equal(changed.error, '')
  assert.ok(changed.project.updatedAt > old.updatedAt)
  assert.deepEqual(readWallState(storage, copy).objects, [moved])
  const stale = changeWallState(state, { remove: note.id }, storage)
  assert.match(stale.error, /вкладке/)
  const undone = changeWallState(changed, 'undo', storage)
  assert.deepEqual(readWallState(storage, copy).objects, [note])
  changeWallState(undone, 'redo', storage)
  assert.deepEqual(JSON.parse(exportWallProject(copy, storage)).objects, [moved])
  assert.equal(storage.getItem(wallObjectsKey), legacy)
  assert.equal(exportWallProject(first, storage), json)
  assert.deepEqual(activeWallProject(storage), first)
})

test('damaged or missing records cannot be selected or silently rewritten and do not hide healthy projects', () => {
  const storage = memory()
  const first = createWallProject('Первый', [], storage)
  const missing = createWallProject('Второй', [], storage)
  activateWallProject(missing, storage)
  storage.setItem(wallObjectsKey, '{broken')
  storage.setItem(wallProjectKey(missing.id), '{}')
  assert.equal(activeWallProject(storage), null)
  assert.deepEqual(listWallProjects(storage), [first])
  activateWallProject(first, storage)
  const before = new Map(storage.data)
  for (const invalid of [defaultProject, missing, { id: crypto.randomUUID() }, { id: 'other-app' }]) {
    assert.throws(() => activateWallProject(invalid, storage))
    assert.throws(() => exportWallProject(invalid, storage))
    const state = readWallState(storage, invalid)
    assert.ok(changeWallState(state, { put: note }, storage).error)
  }
  assert.deepEqual(storage.data, before)
  storage.setItem(activeWallProjectKey, 'other-app')
  assert.equal(activeWallProject(storage), null)
})

test('invalid projects and storage errors leave prior data intact', () => {
  const storage = memory()
  const project = createWallProject('Проект', [note], storage)
  const file = JSON.parse(exportWallProject(project, storage))
  const before = new Map(storage.data)
  for (const bad of [{ version: 2 }, { kind: 'arena-atlas-full' }, { name: ' ' }, { name: 'a'.repeat(121) },
    { updatedAt: 'yesterday' }, { extra: true }, { objects: [note, note] }, { objects: [null] }]) {
    assert.throws(() => importWallProject(JSON.stringify({ ...file, ...bad }), 'Проект', storage))
  }
  const blocked = { ...storage, setItem() { throw new Error('Quota exceeded') } }
  assert.throws(() => createWallProject('  ', [], storage))
  assert.throws(() => importWallProject(legacy, 'Проект', blocked), /сохранить/)
  assert.throws(() => activateWallProject(project, blocked), /открыть/)
  assert.deepEqual(storage.data, before)
})
