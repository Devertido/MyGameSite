export type NameLibrary = { version: 1; names: string[] }

export const nameLibraryLimit = 20_000
export const nameLengthLimit = 120
export const nameImportByteLimit = 2 * 1024 * 1024

function normalizeName(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Каждое имя должно быть текстом.')
  if ([...value].some(character => {
    const code = character.charCodeAt(0)
    return (code < 32 && !/\s/u.test(character)) || code === 127
  })) throw new Error('В имени есть недопустимые управляющие символы.')
  const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ')
  if (!name) throw new Error('В базе найдено пустое имя.')
  if ([...name].length > nameLengthLimit) throw new Error(`Имя не может быть длиннее ${nameLengthLimit} символов.`)
  return name
}

function nameKey(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g, 'е')
}

export function mergeNames(existing: string[], incoming: string[]) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) throw new Error('База должна содержать список имён.')
  const names: string[] = []
  const known = new Set<string>()
  let added = 0
  let duplicates = 0
  for (const [source, entries] of [existing, incoming].entries()) {
    for (const value of entries) {
      const name = normalizeName(value)
      const key = nameKey(name)
      if (known.has(key)) { if (source === 1) duplicates++; continue }
      known.add(key)
      names.push(name)
      if (source === 1) added++
      if (names.length > nameLibraryLimit) throw new Error(`В базе может быть не больше ${nameLibraryLimit.toLocaleString('ru')} имён.`)
    }
  }
  return { names, added, duplicates }
}

function readJson(text: string): unknown {
  try { return JSON.parse(text.replace(/^\uFEFF/u, '')) }
  catch { throw new Error('Не удалось прочитать JSON. Проверьте формат файла.') }
}

export function parseNameLibrary(json: string): NameLibrary {
  const value = readJson(json)
  if (typeof value !== 'object' || value === null || Array.isArray(value) ||
      !('version' in value) || value.version !== 1 || !('names' in value) || !Array.isArray(value.names)) {
    throw new Error('Файл не содержит базу имён версии 1.')
  }
  return { version: 1, names: mergeNames([], value.names).names }
}

function csvDelimiter(text: string): string {
  const counts = new Map([[',', 0], [';', 0], ['\t', 0]])
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (character === '"') {
      if (quoted && text[index + 1] === '"') { index++; continue }
      quoted = !quoted
    } else if (!quoted) {
      if (character === '\n' || character === '\r') break
      if (counts.has(character)) counts.set(character, counts.get(character)! + 1)
    }
  }
  return [...counts].sort((left, right) => right[1] - left[1])[0][0]
}

function csvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let closedQuote = false
  function finishRow() {
    row.push(field)
    if (row.some(value => value.trim() !== '')) rows.push(row)
    row = []; field = ''; closedQuote = false
  }
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') { field += '"'; index++ }
        else { quoted = false; closedQuote = true }
      } else field += character
      continue
    }
    if (character === delimiter) {
      row.push(field); field = ''; closedQuote = false
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++
      finishRow()
    } else if (character === '"' && field.trim() === '' && !closedQuote) {
      field = ''; quoted = true
    } else if (closedQuote) {
      if (character !== ' ') throw new Error('Некорректный CSV: символ после закрывающей кавычки.')
    } else if (character === '"') {
      throw new Error('Некорректный CSV: кавычки внутри поля нужно удвоить и заключить поле в кавычки.')
    } else field += character
  }
  if (quoted) throw new Error('Некорректный CSV: незакрытая кавычка.')
  finishRow()
  return rows
}

export function parseNameImport(text: string, filename: string): string[] {
  const content = text.replace(/^\uFEFF/u, '')
  const extension = filename.split('.').pop()?.toLocaleLowerCase('en')
  let values: unknown[]
  if (extension === 'json') {
    const json = readJson(content)
    if (Array.isArray(json)) values = json
    else {
      parseNameLibrary(content)
      values = (json as NameLibrary).names
    }
  } else if (extension === 'txt') {
    values = content.split(/\r\n|\n|\r/u).filter(line => line.trim() !== '')
  } else if (extension === 'csv' || extension === 'tsv') {
    const rows = csvRows(content, extension === 'tsv' ? '\t' : csvDelimiter(content))
    if (!rows.length) return []
    const headerColumns = rows[0].flatMap((value, index) => /^(?:names?|имя|имена)$/iu.test(value.trim()) ? [index] : [])
    if (headerColumns.length > 1) throw new Error('В CSV найдено несколько колонок имён. Оставьте одну колонку «Имя».')
    if (headerColumns.length === 1) {
      const column = headerColumns[0]
      values = rows.slice(1).map(row => {
        if (row.length !== rows[0].length) throw new Error('В строках CSV должно быть одинаковое количество колонок.')
        return row[column]
      })
    } else {
      if (rows.some(row => row.length !== 1)) throw new Error('Для CSV с несколькими колонками нужен заголовок «Имя» или «Name».')
      values = rows.map(row => row[0])
    }
  } else throw new Error('Поддерживаются файлы TXT, CSV, TSV и JSON.')
  // Validate all rows before returning; the caller can count duplicates while merging.
  return values.map(normalizeName)
}

export function matchNames(names: string[], query: string, limit = 12): string[] {
  const key = nameKey(query.trim().replace(/\s+/gu, ' '))
  if (!key || !Number.isInteger(limit) || limit < 1) return []
  const prefix: string[] = []
  const contains: string[] = []
  const known = new Set<string>()
  for (const name of names) {
    const candidate = nameKey(name)
    if (known.has(candidate) || !candidate.includes(key)) continue
    known.add(candidate)
    if (candidate.startsWith(key)) prefix.push(name)
    else contains.push(name)
  }
  return [...prefix, ...contains].slice(0, limit)
}
