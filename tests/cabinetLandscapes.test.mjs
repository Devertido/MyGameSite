import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cabinetLandscapes, cabinetLandscape, nextCabinetLandscape, readCabinetLandscape, cabinetLandscapeStorageKey, isStoredCabinetLandscapeId } from '../src/domain/cabinetLandscapes.ts'
import { setInterfaceLanguage, t } from '../src/i18n.ts'

test('Двадцать самостоятельных рисунков и все файлы предпросмотра доступны в сайте', () => {
  const additions = cabinetLandscapes.filter(scene => scene.image.startsWith('backgrounds/window-scenes/'))
  assert.equal(additions.length, 20)
  const hashes = new Set()
  for (const scene of additions) {
    const original = new URL(`../public/backgrounds/window-scenes/${scene.id}.png`, import.meta.url)
    hashes.add(createHash('sha256').update(readFileSync(original)).digest('hex'))
  }
  assert.equal(hashes.size, 20)
  for (const scene of cabinetLandscapes) {
    for (const file of [scene.image, scene.thumbnail]) {
      assert.ok(existsSync(new URL('../public/' + file, import.meta.url)), file)
      if (file.endsWith('.jpg')) assert.equal(readFileSync(new URL('../public/' + file, import.meta.url)).subarray(0, 3).toString('hex'), 'ffd8ff', file)
    }
  }
})

test('В каталоге десять зимних сцен, а удалённый светлый арт отсутствует в выборе', () => {
  assert.equal(cabinetLandscapes.length, 21)
  assert.equal(new Set(cabinetLandscapes.map(scene => scene.id)).size, cabinetLandscapes.length)
  assert.deepEqual(cabinetLandscapes.filter(scene => scene.id.startsWith('winter-')).map(scene => scene.id), [
    'winter-fjord', 'winter-christmas-town', 'winter-polar-ice', 'winter-ice-wall', 'winter-aurora-village',
    'winter-frozen-castle', 'winter-snowy-forest', 'winter-glacier-valley', 'winter-dragon-peaks', 'winter-ice-palace',
  ])
  assert.ok(cabinetLandscapes.every(scene => scene.id !== 'constellation'))
})

test('Книга пролистывает все сцены один раз и возвращается к первой', () => {
  let scene = cabinetLandscapes[0]
  const visited = []
  for (let index = 0; index < cabinetLandscapes.length; index++) {
    visited.push(scene.id)
    scene = nextCabinetLandscape(scene.id)
  }
  assert.equal(new Set(visited).size, cabinetLandscapes.length)
  assert.equal(scene, cabinetLandscapes[0])
  assert.equal(nextCabinetLandscape('unknown'), cabinetLandscapes[0])
})

test('Старый выбор сохраняется; неизвестный пейзаж и отказ хранилища дают безопасный вид', () => {
  for (const id of ['world-portal', 'northern-castle', 'astral-sanctuary', 'winter-fjord', 'winter-ice-wall']) {
    assert.equal(readCabinetLandscape({ getItem: key => { assert.equal(key, cabinetLandscapeStorageKey); return id } }).id, id)
  }
  assert.equal(readCabinetLandscape({ getItem: () => null }), cabinetLandscapes[0])
  assert.equal(readCabinetLandscape({ getItem: () => { throw new Error('denied') } }), cabinetLandscapes[0])
  for (const value of ['../other.png', '<script>', null, {}, 'missing']) assert.equal(cabinetLandscape(value), cabinetLandscapes[0])
})

test('Сохранённый удалённый пейзаж заменяется фьордом без перезаписи сохранения', () => {
  const selected = readCabinetLandscape({ getItem: key => { assert.equal(key, cabinetLandscapeStorageKey); return 'constellation' } })
  assert.equal(selected.id, 'winter-fjord')
  assert.equal(cabinetLandscape('constellation'), selected)
  assert.equal(nextCabinetLandscape('constellation'), nextCabinetLandscape('winter-fjord'))
  for (const scene of cabinetLandscapes) assert.equal(isStoredCabinetLandscapeId(scene.id), true)
  assert.equal(isStoredCabinetLandscapeId('constellation'), true)
  for (const id of ['../other.png', {}, undefined, 'missing']) assert.equal(isStoredCabinetLandscapeId(id), false)
})

test('У всех новых пейзажей есть переведённые подписи', () => {
  setInterfaceLanguage('en')
  try {
    for (const scene of cabinetLandscapes) assert.notEqual(t(scene.title), scene.title)
  } finally { setInterfaceLanguage('ru') }
})
