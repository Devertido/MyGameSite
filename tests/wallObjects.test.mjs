import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeWallState, readWallState } from '../src/data/useWallObjects.ts'
import { parseWallObjects, wallObjectsKey } from '../src/domain/wallObjects.ts'

const note = { id: 'a', kind: 'note', x: -12, y: 0.5, text: 'Заметка' }
const line = { id: 'b', kind: 'pen', x: 4, y: 3, points: [{ x: 0, y: 0 }, { x: -4, y: 5 }] }
const encode = objects => JSON.stringify({ version: 1, objects })
function memory(raw = null) {
  return {
    raw, writes: 0,
    getItem(key) { assert.equal(key, wallObjectsKey); return this.raw },
    setItem(key, value) { assert.equal(key, wallObjectsKey); this.writes++; this.raw = value },
  }
}

test('wall accepts all tools and rejects unknown, incomplete or ambiguous data', () => {
  const items = [note, line, { ...line, kind: 'rect', id: 'c' }, { ...line, kind: 'arrow', id: 'd' }]
  assert.deepEqual(parseWallObjects(encode(items)), items)
  for (const item of [null, { ...note, future: true }, { ...note, x: '0' }, { ...note, id: ' ' },
    { ...note, text: null }, { ...line, kind: 'unknown' }, { ...line, points: [] },
    { ...line, points: [{ x: 1 }] }, { ...line, kind: 'arrow', points: [{ x: 0, y: 0 }] }]) {
    assert.throws(() => parseWallObjects(encode([item])))
  }
  assert.throws(() => parseWallObjects(encode([line, line])))
  assert.throws(() => parseWallObjects('{"version":2,"objects":[]}'))
})

test('moves preserve draw order, undo/redo persist, editing after undo branches the history', () => {
  const storage = memory()
  let state = readWallState(storage)
  const change = action => { state = changeWallState(state, action, storage) }
  change({ put: note })
  change({ put: line })
  const moved = { ...note, x: 99 }
  change({ put: moved })
  change({ put: moved })
  change({ remove: 'absent' })
  assert.equal(storage.writes, 3)
  assert.deepEqual(readWallState(storage).objects, [moved, line])
  change('undo')
  assert.deepEqual(readWallState(storage).objects, [note, line])
  change('redo')
  assert.deepEqual(readWallState(storage).objects, [moved, line])
  change('undo')
  change({ remove: note.id })
  change('redo')
  assert.deepEqual(readWallState(storage).objects, [line])
  for (let i = 0; i < 70; i++) change({ put: { ...note, x: i } })
  assert.equal(state.past.length, 50)
})

test('corrupt data, stale tabs and quota failures never replace saved objects or advance history', () => {
  const storage = memory('{invalid')
  const corrupt = readWallState(storage)
  assert.ok(corrupt.error)
  assert.equal(changeWallState(corrupt, { put: note }, storage), corrupt)
  assert.equal(storage.writes, 0)

  storage.raw = encode([note])
  const state = readWallState(storage)
  storage.raw = encode([line])
  assert.match(changeWallState(state, { remove: note.id }, storage).error, /вкладке/)
  assert.equal(storage.writes, 0)
  assert.equal(storage.raw, encode([line]))

  const saved = changeWallState(readWallState(storage), { put: note }, storage)
  const failed = changeWallState(saved, 'undo', { ...storage, setItem() { throw new Error('Quota exceeded') } })
  assert.ok(failed.error)
  assert.equal(failed.objects, saved.objects)
  assert.equal(failed.past, saved.past)
  assert.deepEqual(changeWallState(failed, 'undo', storage).objects, [line])
})
