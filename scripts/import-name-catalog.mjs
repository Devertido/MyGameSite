import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const sourcePath = resolve(project, process.argv[2] ?? 'output/name-import-0.1.142/names-source.csv')
const targetPath = resolve(project, process.argv[3] ?? 'src/data/nameCatalog.json')
const auditPath = resolve(project, process.argv[4] ?? 'output/name-import-0.1.142/catalog-audit.json')

// This is a source-specific extraction. The horizontal blocks and header rows
// belong to the user's original sheet, rather than a generic flat CSV schema.
const columns = [
  { column: 5, people: 'Люди Имперцы', gender: 'male', kind: 'given' },
  { column: 6, people: 'Люди Имперцы', gender: 'female', kind: 'given' },
  { column: 9, people: 'Люди Имперцы', kind: 'surname', annotation: true },
  { column: 12, people: 'Люди Запада', gender: 'male', kind: 'given' },
  { column: 13, people: 'Люди Запада', gender: 'female', kind: 'given' },
  { column: 14, people: 'Люди Запада', kind: 'surname', ambiguous: 'Сохранён тип «Фамилия» из заголовка исходной таблицы. В списке также встречаются значения, похожие на личные имена.' },
  { column: 18, people: 'Люди Севера', gender: 'male', kind: 'given' },
  { column: 19, people: 'Люди Севера', gender: 'female', kind: 'given' },
  { column: 21, people: 'Люди Севера', kind: 'place' },
  { column: 36, people: 'Эльфы', kind: 'prefix', component: true },
  { column: 37, people: 'Эльфы', kind: 'suffix', component: true },
  { column: 44, people: 'Гномы', kind: 'place' },
  { column: 45, people: 'Гномы', kind: 'other', ambiguous: 'У списка нет заголовка столбца. Сохранён в группе «Гномы» без предположения о поле или назначении.' },
]
const indexColumns = new Set([4, 11, 17, 23, 29, 35, 40, 46, 52, 58, 64, 70])

export function parseSourceCsv(text) {
  const rows = []
  let row = [], value = '', quoted = false, closed = false
  const finishRow = () => { row.push(value); rows.push(row); row = []; value = ''; closed = false }
  const source = text.replace(/^\uFEFF/u, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') { value += '"'; i++ }
        else { quoted = false; closed = true }
      } else value += ch
    } else if (ch === ',') {
      row.push(value); value = ''; closed = false
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++
      finishRow()
    } else if (ch === '"' && value === '' && !closed) {
      quoted = true
    } else if (closed) {
      if (ch !== ' ') throw new Error('Unexpected text after CSV quote')
    } else if (ch === '"') throw new Error('Unescaped CSV quote')
    else value += ch
  }
  if (quoted) throw new Error('Unclosed CSV quote')
  if (value !== '' || row.length) finishRow()
  return rows
}

const normalize = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ')
const excelColumn = number => {
  let result = ''
  for (let n = number; n > 0; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result
  return result
}

export function extractNameCatalog(rows) {
  const entries = [], seen = new Map(), duplicates = [], sourceCells = [], ambiguousColumns = []
  const coveredColumns = new Set(columns.map(value => value.column))
  let indexCells = 0
  for (let r = 4; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const value = normalize(rows[r][c])
      if (!value) continue
      if (indexColumns.has(c + 1)) {
        if (!/^\d+$/u.test(value)) throw new Error(`Unexpected non-index at ${excelColumn(c + 1)}${r + 1}`)
        indexCells++
      } else if (!coveredColumns.has(c + 1)) {
        throw new Error(`Unmapped source value at ${excelColumn(c + 1)}${r + 1}: ${value}`)
      }
    }
  }
  for (const definition of columns) {
    const cells = []
    for (let r = 4; r < rows.length; r++) {
      const raw = rows[r][definition.column - 1] ?? ''
      let name = normalize(raw)
      if (!name) continue
      const cell = `${excelColumn(definition.column)}${r + 1}`
      let note
      if (definition.component) {
        const component = name.match(/^\{\d+\}\s*([^:]+):\s*(.+)$/u)
        if (!component) throw new Error(`Unrecognized elven component at ${cell}: ${name}`)
        name = normalize(component[1]); note = normalize(component[2])
      } else if (definition.annotation) {
        const annotation = name.match(/^(.*?)\s*\(([^()]*)\)$/u)
        if (annotation) { name = normalize(annotation[1]); note = normalize(annotation[2]) }
      }
      if (!name || [...name].length > 120) throw new Error(`Invalid name length at ${cell}`)
      const entry = { name, people: definition.people }
      if (definition.gender) entry.gender = definition.gender
      entry.kind = definition.kind
      if (note) entry.note = note
      const key = JSON.stringify(entry)
      if (seen.has(key)) duplicates.push({ cell, firstCell: seen.get(key), entry })
      else { seen.set(key, cell); entries.push(entry) }
      cells.push(cell)
      sourceCells.push({ cell, raw, entry, duplicate: duplicates.at(-1)?.cell === cell })
    }
    if (definition.ambiguous) ambiguousColumns.push({ column: excelColumn(definition.column), people: definition.people, explanation: definition.ambiguous, cells })
  }
  const byPeople = {}, byKind = {}, byGender = {}
  for (const entry of entries) {
    byPeople[entry.people] = (byPeople[entry.people] ?? 0) + 1
    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1
    const gender = entry.gender ?? 'unspecified'
    byGender[gender] = (byGender[gender] ?? 0) + 1
  }
  return {
    entries,
    audit: {
      rows: rows.length, columns: Math.max(...rows.map(row => row.length)),
      rawDataCells: sourceCells.length, numericIndexCells: indexCells,
      retainedEntries: entries.length, duplicateCount: duplicates.length,
      byPeople, byKind, byGender,
      emptyGroups: ['Люди Востока', 'Люди Юга'],
      ambiguousColumns, duplicates, sourceCells,
    },
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = parseSourceCsv(await readFile(sourcePath, 'utf8'))
  const { entries, audit } = extractNameCatalog(rows)
  const source = {
    title: 'Old Game main',
    url: 'https://docs.google.com/spreadsheets/d/1zilxlRz9XnqyGDwE9i4KCO_qTWb1LxgOzhy4xSVCQpU/edit?gid=1209951429',
    sheet: 'Имена/Названия',
    importedAt: '2026-11-30',
  }
  await mkdir(dirname(targetPath), { recursive: true })
  await mkdir(dirname(auditPath), { recursive: true })
  await writeFile(targetPath, JSON.stringify({ source, entries }, null, 2) + '\n', 'utf8')
  await writeFile(auditPath, JSON.stringify({ source, ...audit }, null, 2) + '\n', 'utf8')
  console.log(JSON.stringify({ entries: entries.length, rawDataCells: audit.rawDataCells, duplicateCount: audit.duplicateCount, byPeople: audit.byPeople, byKind: audit.byKind }, null, 2))
}
