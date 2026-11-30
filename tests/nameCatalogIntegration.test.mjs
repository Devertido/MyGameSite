import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combinedNameEntries, isCharacterName, nameCatalogEntries, nameCatalogKeys } from '../src/data/nameCatalog.ts'
import { entryKey, mergeNameEntries, matchNames, nameImportByteLimit, nameLibraryLimit, nameExportSizeError, parseNameEntryImport, serializeNameExport } from '../src/domain/nameLibrary.ts'

test('Каталог дополняет полную личную базу без потери записей и экспортируется обратно', () => {
  const personal = Array.from({length:nameLibraryLimit}, (_, index) => ({name:`Личное имя ${index}`}))
  const snapshot = JSON.stringify(personal)
  const combined = combinedNameEntries(personal)
  assert.equal(combined.length, personal.length + nameCatalogEntries.length)
  assert.equal(JSON.stringify(personal), snapshot)
  const imported = parseNameEntryImport(JSON.stringify({version:2,entries:combined}), 'atlas-names.json')
  const additions = imported.filter(entry => !nameCatalogKeys.has(entryKey(entry)))
  assert.deepEqual(mergeNameEntries([], additions).entries, personal)
})

test('Полная личная база с длинными именами помещается в допустимый файл и переносится без потерь', () => {
  const personal = Array.from({ length: nameLibraryLimit }, (_, index) => ({ name: String(index).padStart(5, '0') + 'А'.repeat(115) }))
  personal[0].note = 'Сохранённое примечание'
  const json = serializeNameExport(combinedNameEntries(personal))
  const bytes = new Blob([json]).size
  assert.ok(bytes > 2 * 1024 * 1024)
  assert.ok(bytes <= nameImportByteLimit)
  const imported = parseNameEntryImport(json, 'atlas-names.json')
  const additions = imported.filter(entry => !nameCatalogKeys.has(entryKey(entry)))
  assert.deepEqual(mergeNameEntries([], additions).entries, personal)
})

test('Слишком большой экспорт останавливается до скачивания без обрезания примечаний', () => {
  const entries = Array.from({ length: 2500 }, (_, index) => ({ name: `Имя ${index}`, note: 'А'.repeat(4000) }))
  const snapshot = JSON.stringify(entries)
  assert.throws(() => serializeNameExport(entries), { message: nameExportSizeError })
  assert.equal(JSON.stringify(entries), snapshot)
})

test('Импорт CSV понимает русские подписи категорий и пола из интерфейса', () => {
  const entries = parseNameEntryImport('Имя;Пол;Тип\nДверг;;Поселение\nГард;;Поселения\nAel;;Первая часть имени\n-ae;;Вторая часть имени\nАи;Универсальное;Без категории\nИнгви;Универсальный;Имя', 'names.csv')
  assert.deepEqual(entries.map(entry => entry.kind), ['place', 'place', 'prefix', 'suffix', 'other', 'given'])
  assert.deepEqual(entries.slice(4).map(entry => entry.gender), ['unisex', 'unisex'])
})

test('Совпавшая с каталогом личная запись остаётся личной и после удаления открывает исходную запись', () => {
  const entry = nameCatalogEntries[0]
  const personal = mergeNameEntries([], [entry]).entries
  const full = combinedNameEntries(personal)
  assert.equal(full.filter(value => entryKey(value) === entryKey(entry)).length, 1)
  assert.deepEqual(personal, [entry])
  assert.ok(combinedNameEntries([]).some(value => entryKey(value) === entryKey(entry)))
})

test('В подсказки готовых имён не попадают фамилии, поселения и эльфийские части', () => {
  const names = nameCatalogEntries.filter(isCharacterName)
  assert.ok(names.some(entry => entry.people === 'Гномы' && entry.kind === 'other'))
  assert.ok(names.every(entry => !['surname','place','prefix','suffix'].includes(entry.kind)))
  const northernMen = names.filter(entry => entry.people === 'Люди Севера' && entry.gender === 'male')
  assert.equal(matchNames(northernMen.map(entry => entry.name), 'Ас')[0], 'Асбьёрн')
  assert.ok(!matchNames(northernMen.map(entry => entry.name), 'Ас').includes('Асдис'))
})
