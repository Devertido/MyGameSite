import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AtlasBackupRestoreError, exportFullAtlasBackup, fullAtlasBackupByteLimit, fullAtlasMusicByteLimit,
  previewFullAtlasBackup, restoreFullAtlasBackup } from '../src/data/atlasBackup.ts'
import { standardYear } from '../src/domain/calendar.ts'
import { emptyLore } from '../src/domain/lore.ts'
import { appearanceKey } from '../src/domain/homeAppearance.ts'
import { foldersKey, readHomeFolders, saveHomeFolder, setFolderExpanded, updateHomeFolders } from '../src/domain/homeFolders.ts'
import { atlasCardsKey } from '../src/domain/atlasCards.ts'
import { taskListsKey } from '../src/data/taskLists.ts'
import { cartographerKey } from '../src/data/cartographer.ts'
import { timelineYearPrefix } from '../src/data/timelineStorage.ts'
import { appendEdit, createWorldMap } from '../src/domain/cartographer.ts'
import { graphDepths, prerequisiteOptions, skillTreesKey } from '../src/data/skillTrees.ts'
import { wallObjectsKey } from '../src/domain/wallObjects.ts'
import { activateWallProject, activeWallProject, activeWallProjectKey, createWallProject, wallProjectKey } from '../src/data/wallProjects.ts'
import { checkedModulesKey, wallModules } from '../src/domain/wallModules.ts'
import { setInterfaceLanguage, t } from '../src/i18n.ts'

const worldKey = 'arena-atlas:timeline:v1:fixture-world'
const referenceKey = 'arena-atlas:reference:v1'
const studyKey = 'arena-atlas:study:v1'
function world(name = 'Тестовый мир') {
  const { daysPerYear, ...calendar } = standardYear
  return { name, startYear: -100, endYear: 100, daysPerYear,
    calendars: [{ ...calendar, name: 'Летосчисление', era: { systemAnchorYear: 0, calendarAnchorYear: 1, hasYearZero: false } }],
    characters: [{ id: 'hero', name: 'Лира', description: 'Героиня', race: 'Эльф', characterClass: 'Маг' }],
    events: [{ id: 'opening', title: 'Начало эпохи', description: 'Первое событие', year: 0, characterIds: ['hero'] }],
    lore: { ...structuredClone(emptyLore), races: ['Эльф'], classes: ['Маг'] } }
}
function study() {
  return { version: 1, books: [{ id: 'book', title: 'Авторская книга', description: 'Описание', category: 'Заметки', cover: 'notes',
    body: 'Полный текст', bodyHtml: '<p>Полный <strong>текст</strong></p>', author: 'Автор', kind: 'document' }],
  cards: [{ id: 'a', title: 'Замысел', text: 'Запись А', x: 100, y: 100 }, { id: 'b', title: 'Следствие', text: 'Запись Б', x: 500, y: 100 }],
  links: [{ id: 'link', from: 'a', to: 'b', label: 'связано' }] }
}
function values(name = 'Тестовый мир') {
  return new Map([
    [worldKey, JSON.stringify(world(name), null, 2)],
    [referenceKey, JSON.stringify({ version: 1, timeline: world('Независимый справочник') })],
    [studyKey, JSON.stringify(study())],
    [wallObjectsKey, JSON.stringify({ version: 1, objects: [{ id: 'n', kind: 'note', text: 'План', x: -50, y: 1 }] })],
    ['arena-atlas:names:v1', JSON.stringify({ version: 1, names: ['Лира', 'Арен'] })],
    ['arena-atlas:active-world:v1', 'fixture-world'],
    ['arena-atlas:selection:v1', JSON.stringify({ id: 'fixture-world', calendarIndex: 0 })],
    ['arena-atlas:ui:language', 'en'], ['arena-atlas:ui:large-text', 'true'], ['arena-atlas:ui:music-animation', 'false'],
    ['arena-atlas:ui:wall-grid', 'true'], ['arena-atlas:ui:wall-axes', 'false'],
    [checkedModulesKey, '["wall","items"]'],
    ['arena-atlas:cabinet-landscape:v1', 'world-portal'],
    ['arena-atlas:music-volume', '27'], ['arena-atlas:ui:music-volume', '40'],
  ])
}
function memoryStorage(initial = new Map()) {
  const data = new Map(initial), writes = []
  const storage = {
    data, writes, fail: undefined,
    get length() { return data.size }, key: index => [...data.keys()][index] ?? null,
    getItem(key) {
      if (!key.startsWith('arena-atlas:')) throw new Error('A foreign value must not be read')
      return data.get(key) ?? null
    },
    setItem(key, value) { storage.fail?.('set', key, value); writes.push(['set', key]); data.set(key, value) },
    removeItem(key) { storage.fail?.('remove', key); writes.push(['remove', key]); data.delete(key) },
  }
  return storage
}
function memoryMusic(initial) {
  const state = { track: initial, loadFailure: false, beforeFailure: false, afterFailure: false, writes: 0,
    async load() { if (state.loadFailure) throw new Error('Cannot read audio'); return state.track },
    async replaceAtomically(track, applyStorage) {
      state.writes++
      if (state.beforeFailure) throw new Error('Audio put failed')
      const original = state.track
      try {
        state.track = track ?? undefined
        applyStorage()
        if (state.afterFailure) throw new Error('Audio transaction aborted during commit')
      } catch (issue) { state.track = original; throw issue }
    },
  }
  return state
}
const track = (name = 'author.mp3') => new File([Uint8Array.of(73, 68, 51, 7, 2, 9)], name, { type: 'audio/mpeg', lastModified: 123456789 })
async function fixtureJson() {
  return exportFullAtlasBackup({ storage: memoryStorage(values()), music: memoryMusic(track()) })
}
function edit(json, mutation) { const value = JSON.parse(json); mutation(value); return JSON.stringify(value) }

const skill = (id, parentId = '') => ({ id, name: id, parentId, description: '', level: 1, cost: 0 })
const scene = (id, ...links) => ({ ...skill(id), scene: 'scene', links })

test('folder expansion is independent for nested folders and persists across renames and moves', () => {
  const storage = memoryStorage()
  storage.setItem(foldersKey, JSON.stringify([
    { id: 'parent', name: 'Бестиарий' },
    { id: 'child', parentId: 'parent', name: 'Разумные', objects: ['card:a'] },
    { id: 'other', name: 'Разумные' },
  ]))
  const toggle = (id, expanded) => updateHomeFolders(current => setFolderExpanded(current, id, expanded), storage)
  toggle('parent', true)
  toggle('child', true)
  toggle('parent', false)
  const [parent, child, other] = readHomeFolders(storage)
  assert.equal(parent.expanded, false)
  assert.equal(child.expanded, true)
  assert.equal(other.expanded, undefined)
  updateHomeFolders(current => saveHomeFolder(current, { ...child, name: 'Народы', parentId: 'other' }), storage)
  assert.deepEqual(readHomeFolders(storage)[1], { ...child, name: 'Народы', parentId: 'other' })
})

test('home documents, folders and theme survive full export and restore alongside older data', async () => {
  const initial = values()
  initial.set(appearanceKey, JSON.stringify({ background: 'dark', panels: 'glass', wallTheme: 'dark' }))
  initial.set(foldersKey, JSON.stringify([{ id: 'f', name: 'Планы', expanded: true, objects: ['skills:story', 'tasks:list'] }]))
  initial.set(atlasCardsKey, JSON.stringify([{ id: 'card', type: 'item', title: 'Кольцо', summary: '', body: '', aliases: [], embeds: [] }]))
  initial.set(taskListsKey, JSON.stringify([{ id: 'list', name: 'План', tasks: [{ id: 'task', text: 'Готово', done: true }] }]))
  const forest = appendEdit(createWorldMap('Острова', 8192, 8192, true),
    { kind: 'forest', size: 670, points: [1200, 3500, 1600, 4300] })
  const town = appendEdit(forest, { kind: 'city', size: 512, points: [2400, 3900] })
  const terrain = [
    { kind: 'bridge', size: 420, angle: 32, points: [2600, 4200] },
    { kind: 'stamp', stamp: 'house-0', size: 300, points: [3400, 4500] },
    { kind: 'biome', biome: 'snow', size: 820, points: [2400, 3500] },
    { kind: 'region', key: 'west', name: 'Запад', color: '#ae5944', crest: 'oak', parent: '' },
    { kind: 'territory', region: 'west', size: 360, points: [5000, 5600, 4500, 5900] },
    { kind: 'labelLayer', key: 'water', name: 'Водоёмы', visible: true },
    { kind: 'label', key: 'sea', layer: 'water', name: 'Лазурное море', style: 'sea', x: 4850, y: 5410, size: 233, rotation: -19 },
    { kind: 'labelLayer', key: 'water', name: 'Водоёмы', visible: false },
  ].reduce(appendEdit, { ...town, political: true })
  initial.set(cartographerKey, JSON.stringify([terrain]))
  initial.set(skillTreesKey, JSON.stringify([
    { id: 'tree', name: 'Навыки', nodes: [skill('root'), skill('next', 'root')] },
    { id: 'story', name: 'Сюжет', kind: 'story', nodes: [scene('start'), scene('left', 'start'), scene('right', 'start'), scene('end', 'left', 'right')] },
  ]))
  const json = await exportFullAtlasBackup({ storage: memoryStorage(initial), music: memoryMusic() })
  const preview = previewFullAtlasBackup(json)
  // The catalog combines the character, event, race and class from the reference with the older item.
  assert.deepEqual([preview.folders, preview.homeCards, preview.taskLists, preview.skills, preview.stories], [1, 5, 1, 1, 1])
  assert.equal(preview.worldMaps, 1)
  const storage = memoryStorage()
  await restoreFullAtlasBackup(json, { storage, music: memoryMusic() })
  assert.deepEqual(storage.data, initial)
})

test('full backup restores map history, timeline link and playback year and rejects fractional years', async () => {
  const initial = values()
  const key = timelineYearPrefix + 'fixture-world'
  const map = appendEdit({ ...createWorldMap('Остров', 1000, 700), timelineId: 'fixture-world' },
    { kind: 'region', key: 'west', name: 'Запад', color: '#ae5944', crest: 'oak', parent: '', year: -10 })
  initial.set(key, '-8')
  initial.set(cartographerKey, JSON.stringify([map]))
  const json = await exportFullAtlasBackup({ storage: memoryStorage(initial), music: memoryMusic() })
  const storage = memoryStorage()
  await restoreFullAtlasBackup(json, { storage, music: memoryMusic() })
  assert.deepEqual(storage.data, initial)
  initial.set(key, '0.2')
  await assert.rejects(exportFullAtlasBackup({ storage: memoryStorage(initial), music: memoryMusic() }))
})

test('invalid links, cycles and duplicate tasks stop restore before any writes', async () => {
  const json = await fixtureJson()
  for (const [key, value] of [
    [foldersKey, [{ id: 'f', name: 'Планы', expanded: 'false' }]],
    [skillTreesKey, [{ id: 't', name: 'Tree', nodes: [skill('a', 'b'), skill('b', 'a')] }]],
    [skillTreesKey, [{ id: 't', name: 'Story', kind: 'story', nodes: [scene('a', 'missing')] }]],
    [skillTreesKey, [{ id: 't', name: 'Story', kind: 'story', nodes: [scene('a', 'b'), scene('b', 'a')] }]],
    [taskListsKey, [{ id: 'l', name: 'List', tasks: Array(2).fill({ id: 'task', text: 'A', done: false }) }]],
    [cartographerKey, [createWorldMap('Карта', 0, 900)]],
  ]) {
    const invalid = edit(json, backup => backup.storage.push({ key, value: JSON.stringify(value) }))
    const storage = memoryStorage(values()), music = memoryMusic()
    await assert.rejects(restoreFullAtlasBackup(invalid, { storage, music }))
    assert.equal(music.writes, 0)
    assert.deepEqual(storage.writes, [])
  }
})

test('merged scenes follow the longest branch and cannot depend on their descendants', () => {
  const nodes = [scene('end', 'left', 'right'), scene('left', 'start'), scene('right', 'middle'), scene('middle', 'start'), scene('start')]
  assert.equal(graphDepths(nodes).get('end'), 3)
  assert.deepEqual(prerequisiteOptions(nodes, 'middle').map(node => node.id), ['left', 'start'])
  assert.deepEqual(prerequisiteOptions(nodes, 'start'), [])
})

test('full export retains every Atlas raw value and music byte and ignores foreign storage', async () => {
  const initial = values()
  initial.set('other-site-secret', 'must remain unread')
  const storage = memoryStorage(initial), music = memoryMusic(track())
  const json = await exportFullAtlasBackup({ storage, music })
  const backup = JSON.parse(json)
  assert.equal(backup.kind, 'arena-atlas-full')
  assert.equal(backup.version, 1)
  assert.deepEqual(new Map(backup.storage.map(({ key, value }) => [key, value])), values())
  assert.equal(backup.music.base64, btoa(String.fromCharCode(73, 68, 51, 7, 2, 9)))
  assert.equal(backup.music.lastModified, 123456789)
  assert.equal(backup.storage.some(entry => entry.key === 'other-site-secret'), false)
  assert.equal(storage.writes.length, 0)
  const preview = previewFullAtlasBackup(json)
  assert.deepEqual([preview.worlds.length, preview.books, preview.cards, preview.links, preview.names], [1, 1, 2, 1, 2])
  assert.equal(preview.referenceName, 'Независимый справочник')
  assert.deepEqual(preview.music, { name: 'author.mp3', size: 6 })
})

test('full restore replaces all Atlas families with original IDs and removes absent Atlas values only', async () => {
  const initial = values('Old world')
  initial.set('arena-atlas:timeline:v1:old', JSON.stringify(world('Удаляемый мир')))
  initial.set('other-app', 'foreign value')
  const storage = memoryStorage(initial), music = memoryMusic(track('old.mp3'))
  const json = await fixtureJson()
  await restoreFullAtlasBackup(json, { storage, music })
  const expected = values(); expected.set('other-app', 'foreign value')
  assert.deepEqual(storage.data, expected)
  assert.equal(music.track.name, 'author.mp3')
  assert.deepEqual(await music.track.arrayBuffer(), await track().arrayBuffer())
  assert.equal(storage.writes.every(([, key]) => key.startsWith('arena-atlas:')), true)
})

test('full backup preserves empty and complete module lists and accepts earlier backups without module marks', async () => {
  for (const marks of [undefined, [], wallModules.map(([id]) => id)]) {
    const original = values()
    if (marks) original.set(checkedModulesKey, JSON.stringify(marks))
    else original.delete(checkedModulesKey)
    const music = memoryMusic()
    const json = await exportFullAtlasBackup({ storage: memoryStorage(original), music })
    const storage = memoryStorage(values())
    await restoreFullAtlasBackup(json, { storage, music })
    assert.deepEqual(storage.data, original)
  }
})

test('full backup round-trips wall projects and refuses invalid IDs, payloads and dangling selections', async () => {
  const storage = memoryStorage(values()), music = memoryMusic()
  const selected = createWallProject('Хроники', [{ id: 'a', kind: 'note', text: 'Идея', x: 0, y: 5 }], storage)
  createWallProject('Второй', [], storage)
  activateWallProject(selected, storage)
  const json = await exportFullAtlasBackup({ storage, music })
  assert.equal(previewFullAtlasBackup(json).projects, 3)
  const restored = memoryStorage()
  await restoreFullAtlasBackup(json, { storage: restored, music })
  assert.deepEqual(restored.data, storage.data)
  assert.deepEqual(activeWallProject(restored), selected)
  const key = wallProjectKey(selected.id)
  const invalid = [
    edit(json, b => { b.storage.find(e => e.key === key).key = 'arena-atlas:wall:project:v1:other' }),
    edit(json, b => { b.storage.find(e => e.key === key).value = '{}' }),
    edit(json, b => { b.storage.find(e => e.key === activeWallProjectKey).value = crypto.randomUUID() }),
    edit(json, b => { b.storage.find(e => e.key === activeWallProjectKey).value = 'invalid' }),
  ]
  for (const input of invalid) {
    const target = memoryStorage()
    assert.throws(() => previewFullAtlasBackup(input))
    await assert.rejects(restoreFullAtlasBackup(input, { storage: target, music }))
    assert.equal(target.writes.length, 0)
  }
})

test('empty full backup resets Atlas data and uploaded music, retaining other applications', async () => {
  const empty = await exportFullAtlasBackup({ storage: memoryStorage(), music: memoryMusic() })
  const initial = values(); initial.set('unrelated', 'preserved')
  const storage = memoryStorage(initial), music = memoryMusic(track())
  await restoreFullAtlasBackup(empty, { storage, music })
  assert.deepEqual([...storage.data], [['unrelated', 'preserved']])
  assert.equal(music.track, undefined)
})

test('legacy single-calendar values round trip without migration or source rewriting', async () => {
  const legacy = world()
  legacy.calendar = legacy.calendars[0]
  delete legacy.calendar.name
  delete legacy.calendars
  const initial = new Map([[worldKey, JSON.stringify(legacy)], [referenceKey, JSON.stringify({ version: 1, timeline: legacy })]])
  const storage = memoryStorage(initial)
  const json = await exportFullAtlasBackup({ storage, music: memoryMusic() })
  assert.equal(previewFullAtlasBackup(json).worlds[0].calendars, 1)
  await restoreFullAtlasBackup(json, { storage, music: memoryMusic() })
  assert.deepEqual(storage.data, initial)
})

test('retired landscape selection and new winter scenes round trip in full backups without rewriting saved values', async () => {
  const landscapeKey = 'arena-atlas:cabinet-landscape:v1'
  for (const id of ['constellation', 'winter-fjord', 'winter-ice-wall']) {
    const initial = values()
    initial.set(landscapeKey, id)
    const source = memoryStorage(initial)
    const json = await exportFullAtlasBackup({ storage: source, music: memoryMusic() })
    assert.equal(source.writes.length, 0)
    assert.equal(JSON.parse(json).storage.find(entry => entry.key === landscapeKey).value, id)
    assert.ok(previewFullAtlasBackup(json))
    const restored = memoryStorage(values('Старый мир'))
    await restoreFullAtlasBackup(json, { storage: restored, music: memoryMusic() })
    assert.equal(restored.data.get(landscapeKey), id)
  }
})

test('structured names retain every classification and original JSON through full export and restore', async () => {
  const names = { version: 2, entries: [
    { name: 'Арен', people: 'Люди', gender: 'male', kind: 'given', note: 'Северные земли' },
    { name: 'Арен', people: 'Эльфы', gender: 'female', kind: 'given', note: 'Другое происхождение' },
    { name: 'Ветров', people: 'Люди', kind: 'surname' },
    { name: 'Эль', kind: 'prefix' }, { name: 'ион', kind: 'suffix' },
  ] }
  const initial = values()
  const raw = JSON.stringify(names, null, 2)
  initial.set('arena-atlas:names:v1', raw)
  const source = memoryStorage(initial)
  const json = await exportFullAtlasBackup({ storage: source, music: memoryMusic() })
  assert.equal(source.writes.length, 0)
  assert.equal(JSON.parse(json).storage.find(entry => entry.key === 'arena-atlas:names:v1').value, raw)
  assert.equal(previewFullAtlasBackup(json).names, names.entries.length)
  const restored = memoryStorage(values('Старый мир'))
  await restoreFullAtlasBackup(json, { storage: restored, music: memoryMusic() })
  assert.deepEqual(restored.data, initial)
  assert.equal(restored.data.get('arena-atlas:names:v1'), raw)
})

test('invalid structured name metadata and duplicate entries fail before backup restoration writes', async () => {
  const json = await fixtureJson()
  const invalid = [
    { version: 2, entries: [{ name: 'Лира', gender: 'unknown' }] },
    { version: 2, entries: [{ name: 'Лира', kind: 'unknown' }] },
    { version: 2, entries: [{ name: 'Лира', people: 42 }] },
    { version: 2, entries: [{ name: 'Лира', note: { text: 'Примечание' } }] },
    { version: 2, entries: [{ name: 'Лира', futureMetadata: 'Не терять' }] },
    { version: 2, entries: [], futureMetadata: 'Не терять' },
    { version: 2, entries: [{ name: 'Лира', people: 'Эльфы' }, { name: 'лира', people: 'Эльфы' }] },
  ]
  for (const names of invalid) {
    const malformed = edit(json, backup => {
      backup.storage.find(entry => entry.key === 'arena-atlas:names:v1').value = JSON.stringify(names)
    })
    const storage = memoryStorage(values()), music = memoryMusic()
    assert.throws(() => previewFullAtlasBackup(malformed))
    await assert.rejects(restoreFullAtlasBackup(malformed, { storage, music }))
    assert.equal(storage.writes.length, 0)
    assert.equal(music.writes, 0)
  }
})

test('independent reference calendar selection survives export, preview and full restore with saved or default reference', async () => {
  for (const savedReference of [false, true]) {
    const initial = values()
    if (savedReference) {
      const reference = world('Самостоятельный справочник')
      reference.calendars.push({ ...reference.calendars[0], name: 'Второй календарь справочника' })
      initial.set(referenceKey, JSON.stringify({ version: 1, timeline: reference }))
    } else initial.delete(referenceKey)
    const selection = { id: 'independent-reference', calendarIndex: savedReference ? 1 : 0 }
    initial.set('arena-atlas:selection:v1', JSON.stringify(selection))
    initial.set('arena-atlas:active-world:v1', 'independent-reference')
    const json = await exportFullAtlasBackup({ storage: memoryStorage(initial), music: memoryMusic() })
    assert.equal(previewFullAtlasBackup(json).referenceName, savedReference ? 'Самостоятельный справочник' : null)
    const restored = memoryStorage(values('Старый мир'))
    await restoreFullAtlasBackup(json, { storage: restored, music: memoryMusic() })
    assert.deepEqual(restored.data, initial)
    assert.deepEqual(JSON.parse(restored.data.get('arena-atlas:selection:v1')), selection)
    assert.throws(() => previewFullAtlasBackup(edit(json, backup => {
      backup.storage.find(entry => entry.key === 'arena-atlas:selection:v1').value = JSON.stringify({ ...selection, calendarIndex: savedReference ? 2 : 1 })
    })))
  }
})

test('corrupt envelopes, unknown versions and foreign or duplicate keys fail before storage changes', async () => {
  const json = await fixtureJson()
  const invalid = [
    '{bad', JSON.stringify({ version: 1, kind: 'atlas', timelines: [world()] }),
    edit(json, b => { b.version = 2 }), edit(json, b => { b.extra = true }),
    edit(json, b => { b.storage.push({ key: 'other-app', value: 'stolen' }) }),
    edit(json, b => { b.storage.push(b.storage[0]) }),
    edit(json, b => { b.storage.push({ key: 'arena-atlas:future:v2', value: '{}' }) }),
    edit(json, b => { b.storage[0].extra = 1 }),
  ]
  for (const input of invalid) {
    const storage = memoryStorage(values()), music = memoryMusic(track())
    assert.throws(() => previewFullAtlasBackup(input))
    await assert.rejects(restoreFullAtlasBackup(input, { storage, music }))
    assert.equal(storage.writes.length, 0)
    assert.equal(music.writes, 0)
  }
})

test('broken timelines, study references, wall objects, names, preferences and world selection are rejected', async () => {
  const json = await fixtureJson()
  const cases = [
    [worldKey, JSON.stringify({ ...world(), events: [{ id: 'broken', title: 'Bad', description: '', year: 0, characterIds: ['missing'] }] })],
    [studyKey, JSON.stringify({ ...study(), links: [{ id: 'broken', from: 'a', to: 'missing', label: '' }] })],
    [studyKey, JSON.stringify({ ...study(), books: [{ ...study().books[0], futureVersion: 2 }] })],
    [wallObjectsKey, JSON.stringify({ version: 1, objects: [{ id: 'x', kind: 'pen', x: 0, y: 0, points: [] }] })],
    ['arena-atlas:names:v1', JSON.stringify({ version: 2, names: [] })],
    ['arena-atlas:names:v1', JSON.stringify({ version: 1, names: ['Лира', 'лира'] })],
    ['arena-atlas:selection:v1', JSON.stringify({ id: 'missing', calendarIndex: 0 })],
    ['arena-atlas:selection:v1', JSON.stringify({ id: 'fixture-world', calendarIndex: 100 })],
    ['arena-atlas:active-world:v1', 'missing'], ['arena-atlas:ui:language', 'unknown'],
    ['arena-atlas:ui:wall-grid', 'bad'], ['arena-atlas:ui:wall-axes', '1'],
    [checkedModulesKey, 'not-json'], [checkedModulesKey, 'true'], [checkedModulesKey, '["missing"]'], [checkedModulesKey, '["wall","wall"]'],
    ['arena-atlas:music-volume', 'NaN'], ['arena-atlas:cabinet-landscape:v1', 'missing'],
    [worldKey, JSON.stringify({ ...world(), version: 2 })],
  ]
  for (const [key, value] of cases) {
    assert.throws(() => previewFullAtlasBackup(edit(json, b => { b.storage.find(e => e.key === key).value = value })), key)
  }
})

test('unsupported or damaged existing Atlas data blocks export and restore without overwriting it', async () => {
  const json = await fixtureJson()
  for (const [key, value] of [[worldKey, '{broken'], [studyKey, '{broken'], ['arena-atlas:study:v2', '{}'], ['arena-atlas:timeline:v2:future', '{}']]) {
    const original = values(); original.set(key, value)
    const storage = memoryStorage(original), music = memoryMusic(track())
    await assert.rejects(exportFullAtlasBackup({ storage, music }))
    await assert.rejects(restoreFullAtlasBackup(json, { storage, music }))
    assert.deepEqual(storage.data, original)
    assert.equal(storage.writes.length, 0)
    assert.equal(music.writes, 0)
  }
})

test('local quota failure after partial writes rolls every Atlas value and music back exactly', async () => {
  const json = await fixtureJson()
  const original = values('Исходный мир'); original.set('other-app', 'foreign')
  const storage = memoryStorage(original), originalTrack = track('original.mp3'), music = memoryMusic(originalTrack)
  let writes = 0
  storage.fail = operation => { if (operation === 'set' && ++writes === 5) throw new Error('QuotaExceededError') }
  await assert.rejects(restoreFullAtlasBackup(json, { storage, music }), /Исходные данные сохранены/)
  assert.deepEqual(storage.data, original)
  assert.equal(music.track, originalTrack)
})

test('failure removing old values also rolls back a partial replacement', async () => {
  const original = values('Исходный мир'), storage = memoryStorage(original), music = memoryMusic(track())
  let removals = 0
  storage.fail = operation => { if (operation === 'remove' && ++removals === 3) throw new Error('Storage access lost') }
  await assert.rejects(restoreFullAtlasBackup(await fixtureJson(), { storage, music }))
  assert.deepEqual(storage.data, original)
})

test('IndexedDB read/write failures cause no local mutations; late abort restores the local snapshot', async () => {
  const json = await fixtureJson()
  for (const failure of ['loadFailure', 'beforeFailure', 'afterFailure']) {
    const original = values('Исходный мир'), storage = memoryStorage(original), originalTrack = track('original.mp3'), music = memoryMusic(originalTrack)
    music[failure] = true
    await assert.rejects(restoreFullAtlasBackup(json, { storage, music }))
    assert.deepEqual(storage.data, original)
    assert.equal(music.track, originalTrack)
    if (failure !== 'afterFailure') assert.equal(storage.writes.length, 0)
  }
})

test('if the browser refuses rollback writes, error carries a valid complete pre-restore recovery copy', async () => {
  const original = values('Исходный мир'), storage = memoryStorage(original), originalTrack = track('original.mp3'), music = memoryMusic(originalTrack)
  storage.fail = operation => { if (operation === 'set') throw new Error('Storage disabled') }
  let failure
  try { await restoreFullAtlasBackup(await fixtureJson(), { storage, music }) }
  catch (issue) { failure = issue }
  assert.ok(failure instanceof AtlasBackupRestoreError)
  assert.equal(previewFullAtlasBackup(failure.recoveryJson).worlds[0].name, 'Исходный мир')
  const restored = memoryStorage(), recoveredMusic = memoryMusic()
  await restoreFullAtlasBackup(failure.recoveryJson, { storage: restored, music: recoveredMusic })
  assert.deepEqual(restored.data, original)
  assert.equal(recoveredMusic.track.name, originalTrack.name)
})

test('changes during async preparation are detected before any restoration write', async () => {
  const storage = memoryStorage(values()), music = memoryMusic(track())
  music.load = async () => { storage.data.set('arena-atlas:music-volume', '99'); return track() }
  await assert.rejects(restoreFullAtlasBackup(await fixtureJson(), { storage, music }), /изменились/)
  assert.equal(storage.writes.length, 0)
  assert.equal(music.writes, 0)
})

test('music metadata, size, invalid encoding and noncanonical padding are validated strictly', async () => {
  const json = await fixtureJson()
  for (const mutation of [
    b => { b.music.name = 'bad.exe' }, b => { b.music.type = 'text/html' }, b => { b.music.size = 5 },
    b => { b.music.size = fullAtlasMusicByteLimit + 1 }, b => { b.music.base64 = '!!!!' },
    b => { b.music.lastModified = -1 }, b => { b.music.extra = true },
    b => { b.music.size = 1; b.music.base64 = 'AB==' },
  ]) assert.throws(() => previewFullAtlasBackup(edit(json, mutation)))
  const storage = memoryStorage(values()), music = memoryMusic({ name: 'not-a-file.mp3' })
  await assert.rejects(exportFullAtlasBackup({ storage, music }))
  await assert.rejects(restoreFullAtlasBackup(json, { storage, music }))
  assert.equal(storage.writes.length, 0)
})

test('backup size limit rejects oversized JSON before parsing its payload', () => {
  assert.throws(() => previewFullAtlasBackup(' '.repeat(fullAtlasBackupByteLimit + 1)), /64 МБ/)
})

test('English errors translate constant phrases while preserving storage keys and failure details', async () => {
  const json = await fixtureJson()
  setInterfaceLanguage('en')
  try {
    const invalid = edit(json, backup => { backup.storage.find(entry => entry.key === worldKey).value = '{}' })
    assert.throws(() => previewFullAtlasBackup(invalid), error =>
      error.message.startsWith(t('Не удалось проверить запись')) && error.message.includes(worldKey))
    const storage = memoryStorage(new Map([['arena-atlas:future:v2', 'raw value']]))
    await assert.rejects(exportFullAtlasBackup({ storage, music: memoryMusic() }), error =>
      error.message.startsWith(t('Неподдерживаемый ключ')) && error.message.includes('arena-atlas:future:v2'))
    const music = memoryMusic(track()); music.beforeFailure = true
    await assert.rejects(restoreFullAtlasBackup(json, { storage: memoryStorage(values()), music }), error =>
      error.message.startsWith(t('Не удалось восстановить Атлас. Исходные данные сохранены.')) && error.message.includes('Audio put failed'))
  } finally { setInterfaceLanguage('ru') }
})
