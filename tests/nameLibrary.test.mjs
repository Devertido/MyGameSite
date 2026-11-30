import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryKey, mergeNameEntries, mergeNames, parseNameEntryImport, parseNameImport, parseNameLibrary,
  matchNameEntries, matchNames, nameLibraryLimit } from '../src/domain/nameLibrary.ts'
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
  assert.deepEqual(readNameLibrary(storage), { version: 2, entries: [] })
  writeNameLibrary({ version: 1, names: ['Фёдор', 'федор'] }, storage)
  assert.deepEqual(readNameLibrary(storage), { version: 2, entries: [{ name: 'Фёдор' }] })
  const before = data.get(nameLibraryStorageKey)
  assert.throws(() => writeNameLibrary({ version: 1, names: [42] }, storage))
  assert.equal(data.get(nameLibraryStorageKey), before)
  assert.throws(() => writeNameLibrary({ version: 1, names: ['Элира'] }, { setItem: () => { throw new Error('quota') } }), /quota/)
  data.set(nameLibraryStorageKey, '{bad}')
  assert.throws(() => readNameLibrary(storage))
  assert.equal(data.get(nameLibraryStorageKey), '{bad}')
})

test('Старая база читается в V2 без записи; преобразование сохраняется только при явном изменении', () => {
  const original = '{ "version": 1, "names": ["Фёдор", "Элира"] }'
  const data = new Map([[nameLibraryStorageKey, original]])
  const writes = []
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => { writes.push(value); data.set(key, value) } }
  const library = readNameLibrary(storage)
  assert.deepEqual(library, { version: 2, entries: [{ name: 'Фёдор' }, { name: 'Элира' }] })
  assert.equal(data.get(nameLibraryStorageKey), original)
  assert.equal(writes.length, 0)
  const entries = mergeNameEntries(library.entries, [{ name: 'Арен', people: 'Люди', gender: 'male', kind: 'given' }]).entries
  writeNameLibrary({ version: 2, entries }, storage)
  assert.equal(writes.length, 1)
  assert.deepEqual(readNameLibrary(storage), { version: 2, entries })
})

test('Структурированная база сохраняет народ, пол, тип и многострочное примечание при JSON roundtrip', () => {
  const library = { version: 2, entries: [
    { name: 'Арен', people: 'Люди', gender: 'male', kind: 'given', note: 'Полное имя\nСокращение — Ар' },
    { name: 'Лунный берег', people: 'Эльфы', kind: 'place' },
    { name: 'де', kind: 'prefix' }, { name: 'ион', kind: 'suffix' },
    { name: 'Светлолист', gender: 'unisex', kind: 'surname' },
  ] }
  const json = JSON.stringify(library)
  assert.deepEqual(parseNameLibrary(json), library)
  assert.deepEqual(parseNameEntryImport(json, 'names.json'), library.entries)
  assert.deepEqual(parseNameEntryImport(JSON.stringify(library.entries), 'names.json'), library.entries)
})

test('Объединение сохраняет одинаковые имена разных народов, полов, типов и примечаний', () => {
  const first = { name: 'Фёдор', people: 'Люди', gender: 'male', kind: 'given', note: 'Первое значение' }
  const variants = [
    { ...first, people: 'Эльфы' }, { ...first, gender: 'female' },
    { ...first, kind: 'surname' }, { ...first, note: 'Второе значение' }, { name: 'Фёдор' },
  ]
  const result = mergeNameEntries([first], [{ ...first, name: ' федор ', people: ' люди ' }, ...variants])
  assert.equal(result.added, variants.length)
  assert.equal(result.duplicates, 1)
  assert.deepEqual(result.entries, [first, ...variants])
  assert.notEqual(entryKey(first), entryKey(variants[0]))
  assert.equal(entryKey(first), entryKey({ ...first, name: 'федор' }))
})

test('CSV и TSV импортируют структурированные поля с русскими и английскими заголовками', () => {
  assert.deepEqual(parseNameEntryImport('Имя;Народ;Пол;Тип;Примечание\r\nАрен;Люди;Муж.;Имя;"Значение; пример"\r\nЭлира;Эльфы;Жен.;Фамилия;"Первая строка\nВторая строка"', 'names.csv'), [
    { name: 'Арен', people: 'Люди', gender: 'male', kind: 'given', note: 'Значение; пример' },
    { name: 'Элира', people: 'Эльфы', gender: 'female', kind: 'surname', note: 'Первая строка\nВторая строка' },
  ])
  assert.deepEqual(parseNameEntryImport('Name\tRace\tGender\tType\tNotes\nде\tЛюди\tunisex\tprefix\tПриставка\nион\t\t\tsuffix\t', 'names.tsv'), [
    { name: 'де', people: 'Люди', gender: 'unisex', kind: 'prefix', note: 'Приставка' },
    { name: 'ион', kind: 'suffix' },
  ])
  assert.deepEqual(parseNameEntryImport('Арен\nЭлира', 'names.txt'), [{ name: 'Арен' }, { name: 'Элира' }])
  assert.deepEqual(parseNameEntryImport('{"version":1,"names":["Арен","арен"]}', 'names.json'), [{ name: 'Арен' }, { name: 'арен' }])
})

test('Неизвестные поля V2 и недопустимые метаданные отклоняются без частичного результата', () => {
  for (const value of [
    { version: 2, entries: [], future: true },
    { version: 2, entries: [{ name: 'Арен', future: 'значение' }] },
    { version: 2, entries: [{ name: 'Арен', people: 42 }] },
    { version: 2, entries: [{ name: 'Арен', gender: 'other' }] },
    { version: 2, entries: [{ name: 'Арен', kind: 'unknown' }] },
    { version: 2, entries: [{ name: 'Арен', note: { text: 'заметка' } }] },
    { version: 2, entries: [{ name: 'Арен', note: 'А\u0000Б' }] },
    { version: 2, entries: [{ name: 'Арен', note: 'А'.repeat(4001) }] },
  ]) {
    assert.throws(() => parseNameLibrary(JSON.stringify(value)))
    assert.throws(() => parseNameEntryImport(JSON.stringify(value), 'names.json'))
  }
  assert.throws(() => parseNameEntryImport('Имя;Пол\nАрен;male\nЭлира;неизвестно', 'names.csv'))
  assert.throws(() => parseNameEntryImport('Имя;Тип\nАрен;неизвестно', 'names.csv'))
  assert.throws(() => parseNameEntryImport('Имя;Народ;Race\nАрен;Люди;Эльфы', 'names.csv'))
})

test('Поиск записей сохраняет контексты и учитывает народ и примечание после совпадений имени', () => {
  const entries = [
    { name: 'Марина' }, { name: 'Арина', people: 'Люди' }, { name: 'Арина', people: 'Эльфы' },
    { name: 'Арий' }, { name: 'Лира', people: 'Арии' }, { name: 'Элла', note: 'Ария — вариант имени' },
  ]
  assert.deepEqual(matchNameEntries(entries, 'ари', 6), [entries[1], entries[2], entries[3], entries[0], entries[4], entries[5]])
  assert.deepEqual(matchNameEntries(entries, 'эльф'), [entries[2]])
  assert.deepEqual(matchNameEntries(entries, ' '), [])
  assert.deepEqual(matchNameEntries(entries, 'ари', 0), [])
})
