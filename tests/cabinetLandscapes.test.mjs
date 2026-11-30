import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cabinetLandscapes, cabinetLandscape, nextCabinetLandscape, readCabinetLandscape, cabinetLandscapeStorageKey } from '../src/domain/cabinetLandscapes.ts'
import { setInterfaceLanguage, t } from '../src/i18n.ts'

test('Десять новых самостоятельных рисунков и все файлы предпросмотра доступны в сайте', () => {
  const additions = cabinetLandscapes.filter(scene => scene.image.startsWith('backgrounds/window-scenes/'))
  assert.equal(additions.length, 10)
  const hashes = new Set()
  for (const scene of additions) {
    const original = new URL(`../public/backgrounds/window-scenes/${scene.id}.png`, import.meta.url)
    hashes.add(createHash('sha256').update(readFileSync(original)).digest('hex'))
  }
  assert.equal(hashes.size, 10)
  for (const scene of cabinetLandscapes) {
    for (const file of [scene.image, scene.thumbnail]) {
      assert.ok(existsSync(new URL('../public/' + file, import.meta.url)), file)
      if (file.endsWith('.jpg')) assert.equal(readFileSync(new URL('../public/' + file, import.meta.url)).subarray(0, 3).toString('hex'), 'ffd8ff', file)
    }
  }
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
  for (const id of ['world-portal', 'constellation', 'northern-castle', 'astral-sanctuary']) {
    assert.equal(readCabinetLandscape({ getItem: key => { assert.equal(key, cabinetLandscapeStorageKey); return id } }).id, id)
  }
  assert.equal(readCabinetLandscape({ getItem: () => null }), cabinetLandscapes[0])
  assert.equal(readCabinetLandscape({ getItem: () => { throw new Error('denied') } }), cabinetLandscapes[0])
  for (const value of ['../other.png', '<script>', null, {}, 'missing']) assert.equal(cabinetLandscape(value), cabinetLandscapes[0])
})

test('У всех новых пейзажей есть переведённые подписи', () => {
  setInterfaceLanguage('en')
  try {
    for (const scene of cabinetLandscapes) assert.notEqual(t(scene.title), scene.title)
  } finally { setInterfaceLanguage('ru') }
})
