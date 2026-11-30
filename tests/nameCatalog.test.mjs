import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { extractNameCatalog, parseSourceCsv } from '../scripts/import-name-catalog.mjs'

test('Исходный CSV сохраняет пустые ячейки, переносы и кавычки', () => {
  assert.deepEqual(parseSourceCsv('\uFEFFa,,"b\r\nc","d""e"\r\n1,2,3,4'), [
    ['a', '', 'b\r\nc', 'd"e'], ['1', '2', '3', '4'],
  ])
  assert.throws(() => parseSourceCsv('"unfinished'))
  assert.throws(() => parseSourceCsv('"closed"extra'))
})

test('Перенос сохраняет исходные группы, значения, пояснения и неопределённые поля', () => {
  const rows = Array.from({ length: 6 }, () => Array(70).fill(''))
  rows[4][3] = '2'
  rows[4][4] = ' Август  '
  rows[5][4] = 'Август'
  rows[4][8] = 'Ахиллини\r\n(Герои Троянской\r\nвойны)'
  rows[4][13] = 'Оберон'
  rows[4][35] = '{1} Ael: рыцарь'
  rows[4][36] = '{1} -ae (-nae) : шепот, шепчущий'
  rows[4][43] = 'Дверг'
  rows[4][44] = 'Аи'
  const { entries, audit } = extractNameCatalog(rows)
  assert.deepEqual(entries, [
    { name: 'Август', people: 'Люди Имперцы', gender: 'male', kind: 'given' },
    { name: 'Ахиллини', people: 'Люди Имперцы', kind: 'surname', note: 'Герои Троянской войны' },
    { name: 'Оберон', people: 'Люди Запада', kind: 'surname' },
    { name: 'Ael', people: 'Эльфы', kind: 'prefix', note: 'рыцарь' },
    { name: '-ae (-nae)', people: 'Эльфы', kind: 'suffix', note: 'шепот, шепчущий' },
    { name: 'Дверг', people: 'Гномы', kind: 'place' },
    { name: 'Аи', people: 'Гномы', kind: 'other' },
  ])
  assert.equal(audit.rawDataCells, 8)
  assert.equal(audit.numericIndexCells, 1)
  assert.equal(audit.duplicateCount, 1)
  assert.deepEqual(audit.duplicates.map(value => [value.cell, value.firstCell]), [['E6', 'E5']])
  assert.deepEqual(audit.ambiguousColumns.map(value => value.column), ['N', 'AS'])
  assert.equal(audit.sourceCells.length, audit.retainedEntries + audit.duplicateCount)
})

test('Неразмеченные исходные данные и повреждённые эльфийские части не пропускаются молча', () => {
  const rows = Array.from({ length: 5 }, () => Array(70).fill(''))
  rows[4][6] = 'Неизвестное значение'
  assert.throws(() => extractNameCatalog(rows), /Unmapped source value at G5/u)
  rows[4][6] = ''
  rows[4][35] = 'Имя без значения'
  assert.throws(() => extractNameCatalog(rows), /Unrecognized elven component at AJ5/u)
})

test('Встроенная база соответствует контрольным итогам пользовательской таблицы', async () => {
  const catalog = JSON.parse(await readFile(new URL('../src/data/nameCatalog.json', import.meta.url), 'utf8'))
  assert.equal(catalog.source.sheet, 'Имена/Названия')
  assert.match(catalog.source.url, /1zilxlRz9XnqyGDwE9i4KCO_qTWb1LxgOzhy4xSVCQpU/u)
  assert.equal(catalog.entries.length, 1353)
  const people = {}, kinds = {}, exact = new Set()
  for (const entry of catalog.entries) {
    assert.ok(entry.name.length > 0 && [...entry.name].length <= 120)
    assert.equal(entry.name, entry.name.normalize('NFC').trim().replace(/\s+/gu, ' '))
    assert.ok(!exact.has(JSON.stringify(entry)), `Duplicate: ${entry.name}`)
    exact.add(JSON.stringify(entry))
    people[entry.people] = (people[entry.people] ?? 0) + 1
    kinds[entry.kind] = (kinds[entry.kind] ?? 0) + 1
  }
  assert.deepEqual(people, { 'Люди Имперцы': 112, 'Люди Запада': 579, 'Люди Севера': 307, 'Эльфы': 200, 'Гномы': 155 })
  assert.deepEqual(kinds, { given: 847, surname: 136, place: 17, prefix: 100, suffix: 100, other: 153 })
})
