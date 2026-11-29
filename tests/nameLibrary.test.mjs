import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeNames, parseNameImport, parseNameLibrary, matchNames, nameLibraryLimit } from '../src/domain/nameLibrary.ts'
import { readNameLibrary, writeNameLibrary, nameLibraryStorageKey } from '../src/data/nameLibraryStorage.ts'

test('База имён объединяется без дублей, сохраняя первое написание и нормализуя пробелы', () => {
  const existing = ['Фёдор', 'Ана Мария']
  const incoming = ['  федор ', 'Ана\tМария', 'Элира', 'элира', 'Zoe\u0308']
  assert.deepEqual(mergeNames(existing, incoming), { names: ['Фёдор', 'Ана Мария', 'Элира', 'Zoë'], added: 2, duplicates: 3 })
  assert.deepEqual(existing, ['Фёдор', 'Ана Мария'])
})

test('Импорт TXT, JSON, CSV и TSV понимает заголовки, кавычки и выбранную колонку', () => {
  assert.deepEqual(parseNameImport('\uFEFFАльрик\r\n\nЭлира\n', 'names.TXT'), ['Альрик', 'Элира'])
  assert.deepEqual(parseNameImport('["Элира","Альрик"]', 'names.json'), ['Элира', 'Альрик'])
  assert.deepEqual(parseNameImport('{"version":1,"names":["Элира"]}', 'names.json'), ['Элира'])
  assert.deepEqual(parseNameImport('{"version":1,"names":["Элира","элира"]}', 'names.json'), ['Элира', 'элира'])
  assert.deepEqual(parseNameImport('Name;Раса\r\n"Альрик, Старший";Человек\r\nЭлира;Эльф', 'names.csv'), ['Альрик, Старший', 'Элира'])
  assert.deepEqual(parseNameImport('Раса\tИмя\nЧеловек\tАльрик', 'names.tsv'), ['Альрик'])
  assert.deepEqual(parseNameImport('"Имя"\n"Элла ""Светлая"""', 'names.csv'), ['Элла "Светлая"'])
  assert.deepEqual(parseNameImport('Альрик\nЭлира', 'names.csv'), ['Альрик', 'Элира'])
})

test('Некорректный импорт не возвращает частичный список и не подменяет данные', () => {
  for (const [text, filename] of [
    ['["Элира",42]', 'names.json'], ['["Элира",""]', 'names.json'],
    ['["А\\u0000Б"]', 'names.json'], ['{bad}', 'names.json'],
    ['{"version":2,"names":[]}', 'names.json'],
    ['Имя,Раса\nЭлира', 'names.csv'], ['Элира,Эльф', 'names.csv'],
    ['Имя\n"Элира', 'names.csv'], ['Имя\n"Элира"текст', 'names.csv'],
    ['Элира', 'names.doc'],
  ]) assert.throws(() => parseNameImport(text, filename), `${filename}: ${text}`)
  assert.throws(() => mergeNames([], ['А'.repeat(121)]))
  assert.throws(() => parseNameLibrary('["Элира"]'))
})

test('Лимит базы применяется после удаления дублей', () => {
  const names = Array.from({ length: nameLibraryLimit }, (_, index) => `Имя ${index}`)
  assert.equal(mergeNames(names, ['Имя 0']).names.length, nameLibraryLimit)
  assert.throws(() => mergeNames(names, ['Новое имя']))
})

test('Подсказки ставят начало имени перед совпадением в середине и учитывают ё/е', () => {
  assert.deepEqual(matchNames(['Марина', 'Арина', 'Арий', 'Фёдор'], 'ари', 2), ['Арина', 'Арий'])
  assert.deepEqual(matchNames(['Фёдор'], 'фед'), ['Фёдор'])
  assert.deepEqual(matchNames(['Арина'], ' '), [])
  assert.deepEqual(matchNames(['Арина'], 'ари', 0), [])
})

test('Хранилище сохраняет базу; повреждение и отказ записи не уничтожают исходную копию', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  assert.deepEqual(readNameLibrary(storage), { version: 1, names: [] })
  writeNameLibrary({ version: 1, names: ['Фёдор', 'федор'] }, storage)
  assert.deepEqual(readNameLibrary(storage), { version: 1, names: ['Фёдор'] })
  const before = data.get(nameLibraryStorageKey)
  assert.throws(() => writeNameLibrary({ version: 1, names: [42] }, storage))
  assert.equal(data.get(nameLibraryStorageKey), before)
  assert.throws(() => writeNameLibrary({ version: 1, names: ['Элира'] }, { setItem: () => { throw new Error('quota') } }), /quota/)
  data.set(nameLibraryStorageKey, '{bad}')
  assert.throws(() => readNameLibrary(storage))
  assert.equal(data.get(nameLibraryStorageKey), '{bad}')
})
