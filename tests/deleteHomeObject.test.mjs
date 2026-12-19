import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteHomeObject, homeMapVault, homeWallVault } from '../src/data/deleteHomeObject.ts'
import { readReference, writeReference } from '../src/data/referenceStorage.ts'
import { loadTimelines, saveTimeline } from '../src/data/timelineStorage.ts'
import { createWallProject, wallProjectKey } from '../src/data/wallProjects.ts'
import { parseWallVaults, wallVaultsKey } from '../src/data/wallVaults.ts'
import { atlasCardsKey, atlasCardTypes, readAtlasCards } from '../src/domain/atlasCards.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { referenceCards } from '../src/domain/referenceCards.ts'
import { foldersKey, readHomeFolders } from '../src/domain/homeFolders.ts'
import { cartographerKey } from '../src/data/cartographer.ts'
import { createWorldMap } from '../src/domain/cartographer.ts'
import { skillTreesKey } from '../src/data/skillTrees.ts'
import { taskListsKey } from '../src/data/taskLists.ts'

function memory() {
  const values = new Map()
  return {
    get length() { return values.size },
    key: index => [...values.keys()][index],
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

function world(storage) {
  return {
    ...readReference(storage),
    characters: [{ id: 'a', name: 'Ян', description: '', abilityNames: ['Свет'], backgroundId: 'a' }],
    locations: [{ id: 'a', title: 'Порт', summary: 'Город', body: '', type: 'Город' }],
    items: [{ id: 'a', title: 'Ключ', summary: '', body: '', ownerId: 'a' }],
    goods: [{ id: 'a', title: 'Шёлк', summary: '', body: '' }],
    organizations: [{ id: 'a', name: 'Дозор', type: 'Орден', startYear: 1, memberIds: ['a'], locationIds: ['a'] }],
    events: [{ id: 'a', year: 2, title: 'Встреча', description: '', characterIds: ['a'] }],
    lore: {
      ...emptyLore, classes: ['Маг'], spells: ['Свет'], abilities: ['Свет'], surnames: ['Север'], races: ['Свет'],
      backgrounds: [{ id: 'a', name: 'Скиталец', description: '', image: '' }],
      cultures: [{ id: 'a', name: 'Народ', fields: ['', '', '', ''], links: [] }],
      faiths: [{ id: 'a', name: 'Вера', fields: ['', '', '', ''], links: [] }],
      bestiary: [{ id: 'a', name: 'Волк', type: 'Зверь', description: '', image: '', abilities: {} }],
      classProgression: [{ name: 'Маг', levels: [{ level: 1, skills: '', abilities: '', spells: ['Свет'], abilityNames: ['Свет'] }] }],
    },
  }
}

test('each directory card can be removed independently even when names and ids overlap', () => {
  const storage = memory()
  const initial = world(storage)
  const ids = reference => [...reference.characters.map(row => 'character:' + row.id), ...referenceCards(reference).map(card => card.id)]
  const keys = ids(initial)
  assert.equal(keys.length, atlasCardTypes.length)
  for (const key of keys) {
    writeReference(initial, storage)
    deleteHomeObject(key, { reference: readReference(storage) }, storage)
    const saved = readReference(storage)
    assert.deepEqual(ids(saved), keys.filter(id => id !== key))
    if (key === 'character:a') assert.equal(saved.items[0].ownerId, undefined)
    if (key === 'reference:location:a') assert.deepEqual(saved.organizations[0].locationIds, [])
    if (key === 'reference:background:a') assert.equal(saved.characters[0].backgroundId, undefined)
    if (key === 'reference:ability:Свет') assert.deepEqual(saved.characters[0].abilityNames, [])
    if (key === 'reference:spell:Свет') assert.deepEqual(saved.lore.classProgression[0].levels[0].spells, [])
  }
})

test('tree deletion cleans membership and embeds without deleting sibling objects', () => {
  const storage = memory()
  const card = { id: 'x', title: 'Туман', body: '', summary: '', type: 'spell', aliases: [], embeds: [] }
  const cards = [card, { ...card, id: 'y', title: 'Гром', embeds: ['x', 'character:a'] }]
  storage.setItem(atlasCardsKey, JSON.stringify(cards))
  storage.setItem(foldersKey, JSON.stringify([{ id: 'p', name: 'Мир', objects: ['card:x', 'card:y'] }]))
  deleteHomeObject('card:x', { cards }, storage)
  assert.deepEqual(readAtlasCards(storage), [{ ...cards[1], embeds: ['character:a'] }])
  assert.deepEqual(readHomeFolders(storage)[0].objects, ['card:y'])
})

test('wall and sketch deletion removes only the corresponding vault entry and document', () => {
  const storage = memory()
  const walls = [createWallProject('Доска', [], storage)]
  const maps = [createWallProject('Карта', [], storage)]
  const vaults = [homeWallVault, homeMapVault].map((id, i) => ({
    id, name: id, folders: [], wallIds: [i ? maps[0].id : walls[0].id],
  }))
  storage.setItem(wallVaultsKey, JSON.stringify({ active: null, vaults }))
  deleteHomeObject('wall:' + walls[0].id, { walls }, storage)
  assert.equal(storage.getItem(wallProjectKey(walls[0].id)), null)
  assert.ok(storage.getItem(wallProjectKey(maps[0].id)))
  deleteHomeObject('map:' + maps[0].id, { maps }, storage)
  assert.equal(storage.getItem(wallProjectKey(maps[0].id)), null)
  assert.deepEqual(parseWallVaults(storage.getItem(wallVaultsKey)).vaults.map(v => v.wallIds), [[], []])
})

test('timelines, skill trees, plots and world maps can be removed from storage', () => {
  const storage = memory()
  saveTimeline('l', readReference(storage), storage)
  deleteHomeObject('timeline:l', { timelines: loadTimelines(storage).entries }, storage)
  assert.deepEqual(loadTimelines(storage).entries, [])
  const skillTrees = [{ id: 's', name: 'Магия', nodes: [] }, { id: 'p', kind: 'story', name: 'Квест', nodes: [] }]
  storage.setItem(skillTreesKey, JSON.stringify(skillTrees))
  const next = deleteHomeObject('skills:s', { skillTrees }, storage)
  assert.deepEqual(next.skillTrees, skillTrees.slice(1))
  deleteHomeObject('skills:p', next, storage)
  assert.equal(storage.getItem(skillTreesKey), '[]')
  const worldMaps = [createWorldMap('Мир', 500, 400)]
  storage.setItem(cartographerKey, JSON.stringify(worldMaps))
  deleteHomeObject('cartographer:' + worldMaps[0].id, { worldMaps }, storage)
  assert.equal(storage.getItem(cartographerKey), '[]')
})

test('stale data and a failed second write cannot leave a task list partially deleted', () => {
  const storage = memory()
  const taskLists = [{ id: 't', name: 'Задачи', tasks: [] }]
  storage.setItem(taskListsKey, JSON.stringify(taskLists))
  storage.setItem(foldersKey, JSON.stringify([{ id: 'p', name: 'Мир', objects: ['tasks:t'] }]))
  assert.throws(() => deleteHomeObject('tasks:t', { taskLists: [] }, storage), /изменился/)
  const set = storage.setItem
  storage.setItem = (key, value) => {
    if (key === foldersKey) throw new Error('Quota exceeded')
    set(key, value)
  }
  assert.throws(() => deleteHomeObject('tasks:t', { taskLists }, storage), /хранилище/)
  assert.deepEqual(JSON.parse(storage.getItem(taskListsKey)), taskLists)
  assert.deepEqual(readHomeFolders(storage)[0].objects, ['tasks:t'])
})
