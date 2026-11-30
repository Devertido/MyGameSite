export type NameEntry = {
  name: string
  people?: string
  gender?: 'male' | 'female' | 'unisex'
  kind?: 'given' | 'surname' | 'place' | 'prefix' | 'suffix' | 'other'
  note?: string
}
export type NameLibrary = { version: 2; entries: NameEntry[] }

export const nameLibraryLimit = 20_000
export const nameLengthLimit = 120
export const nameImportByteLimit = 16 * 1024 * 1024
export const nameExportSizeError = 'База имён превышает 16 МБ. Сохраните её через полную копию Атласа: Настройки → Данные.'
const peopleLengthLimit = 240
const noteLengthLimit = 4000
const entryFields = ['name', 'people', 'gender', 'kind', 'note'] as const
const genders = ['male', 'female', 'unisex'] as const
const kinds = ['given', 'surname', 'place', 'prefix', 'suffix', 'other'] as const
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function rejectControls(value: string, label: string) {
  if ([...value].some(character => {
    const code = character.charCodeAt(0)
    return (code < 32 && !/\s/u.test(character)) || code === 127
  })) throw new Error(`В ${label} есть недопустимые управляющие символы.`)
}

function normalizeName(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Каждое имя должно быть текстом.')
  rejectControls(value, 'имени')
  const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ')
  if (!name) throw new Error('В базе найдено пустое имя.')
  if ([...name].length > nameLengthLimit) throw new Error(`Имя не может быть длиннее ${nameLengthLimit} символов.`)
  return name
}

function nameKey(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g, 'е')
}

function normalizeText(value: unknown, label: string, limit: number, multiline = false): string {
  if (typeof value !== 'string') throw new Error(`${label} должно быть текстом.`)
  rejectControls(value, label.toLocaleLowerCase('ru'))
  const text = value.normalize('NFC').trim()
  const normalized = multiline ? text.replace(/\r\n?/gu, '\n') : text.replace(/\s+/gu, ' ')
  if ([...normalized].length > limit) throw new Error(`${label} не может быть длиннее ${limit} символов.`)
  return normalized
}

function normalizeEntry(value: unknown): NameEntry {
  if (!record(value)) throw new Error('Каждая запись базы имён должна быть объектом.')
  if (Object.keys(value).some(key => !(entryFields as readonly string[]).includes(key))) {
    throw new Error('В записи базы имён есть неподдерживаемые поля.')
  }
  const entry: NameEntry = { name: normalizeName(value.name) }
  if (Object.hasOwn(value, 'people') && value.people !== undefined) {
    const people = normalizeText(value.people, 'Название народа', peopleLengthLimit)
    if (people) entry.people = people
  }
  if (Object.hasOwn(value, 'gender') && value.gender !== undefined) {
    if (!(genders as readonly unknown[]).includes(value.gender)) throw new Error('Неподдерживаемый пол в базе имён.')
    entry.gender = value.gender as NameEntry['gender']
  }
  if (Object.hasOwn(value, 'kind') && value.kind !== undefined) {
    if (!(kinds as readonly unknown[]).includes(value.kind)) throw new Error('Неподдерживаемый тип записи в базе имён.')
    entry.kind = value.kind as NameEntry['kind']
  }
  if (Object.hasOwn(value, 'note') && value.note !== undefined) {
    const note = normalizeText(value.note, 'Примечание', noteLengthLimit, true)
    if (note) entry.note = note
  }
  return entry
}

function normalizedEntryKey(entry: NameEntry): string {
  return JSON.stringify([nameKey(entry.name), nameKey(entry.people ?? ''), entry.gender ?? '', entry.kind ?? '', entry.note ?? ''])
}

export function entryKey(entry: NameEntry): string {
  return normalizedEntryKey(normalizeEntry(entry))
}

export function mergeNameEntries(existing: NameEntry[], incoming: NameEntry[]) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) throw new Error('База должна содержать список записей имён.')
  const entries: NameEntry[] = []
  const known = new Set<string>()
  let added = 0
  let duplicates = 0
  for (const [source, values] of [existing, incoming].entries()) {
    for (const value of values) {
      const entry = normalizeEntry(value)
      const key = normalizedEntryKey(entry)
      if (known.has(key)) { if (source === 1) duplicates++; continue }
      known.add(key)
      entries.push(entry)
      if (source === 1) added++
      if (entries.length > nameLibraryLimit) throw new Error(`В базе может быть не больше ${nameLibraryLimit.toLocaleString('ru')} записей.`)
    }
  }
  return { entries, added, duplicates }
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
  return { version: 2, entries: mergeNameEntries([], libraryEntries(value)).entries }
}

export function serializeNameExport(entries: NameEntry[]): string {
  if (!Array.isArray(entries)) throw new Error('База должна содержать список записей имён.')
  // Combined exports include the bundled catalog in addition to the personal
  // limit. Keep every entry and its metadata, and check bytes before download.
  const json = JSON.stringify({ version: 2, entries: entries.map(normalizeEntry) })
  if (new TextEncoder().encode(json).byteLength > nameImportByteLimit) throw new Error(nameExportSizeError)
  return json
}

function libraryEntries(value: unknown): NameEntry[] {
  if (!record(value)) throw new Error('Файл не содержит базу имён версии 1 или 2.')
  if (value.version === 1 && Array.isArray(value.names)) return value.names.map(name => ({ name: normalizeName(name) }))
  if (value.version === 2 && Array.isArray(value.entries)) {
    if (Object.keys(value).length !== 2 || Object.keys(value).some(key => key !== 'version' && key !== 'entries')) {
      throw new Error('В базе имён версии 2 есть неподдерживаемые поля.')
    }
    return value.entries.map(normalizeEntry)
  }
  throw new Error('Файл не содержит базу имён версии 1 или 2.')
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

function csvHeader(value: string): typeof entryFields[number] | undefined {
  const key = nameKey(value.trim().replace(/\s+/gu, ' '))
  if (/^(?:names?|имя|имена)$/u.test(key)) return 'name'
  if (/^(?:people|peoples|race|races|culture|ancestry|народ|народы|раса|расы)$/u.test(key)) return 'people'
  if (/^(?:gender|sex|пол)$/u.test(key)) return 'gender'
  if (/^(?:kind|type|category|тип|категория)$/u.test(key)) return 'kind'
  if (/^(?:notes?|comments?|примечани[ея]|заметк[аи]|комментарий|комментарии)$/u.test(key)) return 'note'
  return undefined
}

function csvGender(value: string): NameEntry['gender'] {
  const key = nameKey(value.trim()).replace(/\.$/u, '')
  if (!key) return undefined
  if (['male', 'm', 'man', 'men', 'м', 'муж', 'мужской', 'мужское', 'мужские'].includes(key)) return 'male'
  if (['female', 'f', 'woman', 'women', 'ж', 'жен', 'женский', 'женское', 'женские'].includes(key)) return 'female'
  if (['unisex', 'both', 'унисекс', 'универсальное', 'универсальный', 'общий', 'общие', 'оба'].includes(key)) return 'unisex'
  throw new Error(`Не удалось распознать пол «${value}». Используйте male, female или unisex.`)
}

function csvKind(value: string): NameEntry['kind'] {
  const key = nameKey(value.trim().replace(/\s+/gu, ' '))
  if (!key) return undefined
  if (['given', 'given name', 'first name', 'имя', 'имена', 'личное имя'].includes(key)) return 'given'
  if (['surname', 'surnames', 'last name', 'lastname', 'фамилия', 'фамилии'].includes(key)) return 'surname'
  if (['place', 'location', 'название', 'названия', 'место', 'места', 'топоним', 'топонимы', 'поселение', 'поселения'].includes(key)) return 'place'
  if (['prefix', 'префикс', 'приставка', 'первая часть имени'].includes(key)) return 'prefix'
  if (['suffix', 'суффикс', 'окончание', 'вторая часть имени'].includes(key)) return 'suffix'
  if (['other', 'другое', 'прочее', 'без категории'].includes(key)) return 'other'
  throw new Error(`Не удалось распознать тип записи «${value}».`)
}

export function parseNameEntryImport(text: string, filename: string): NameEntry[] {
  const content = text.replace(/^\uFEFF/u, '')
  const extension = filename.split('.').pop()?.toLocaleLowerCase('en')
  let entries: NameEntry[]
  if (extension === 'json') {
    const json = readJson(content)
    if (Array.isArray(json)) entries = json.map(value => typeof value === 'string' ? { name: normalizeName(value) } : normalizeEntry(value))
    else entries = libraryEntries(json)
  } else if (extension === 'txt') {
    entries = content.split(/\r\n|\n|\r/u).filter(line => line.trim() !== '').map(name => ({ name: normalizeName(name) }))
  } else if (extension === 'csv' || extension === 'tsv') {
    const rows = csvRows(content, extension === 'tsv' ? '\t' : csvDelimiter(content))
    if (!rows.length) return []
    const columns = rows[0].map(csvHeader)
    for (const field of entryFields) {
      if (columns.filter(column => column === field).length > 1) throw new Error(`В CSV найдено несколько колонок «${field}». Оставьте одну.`)
    }
    if (columns.includes('name')) {
      entries = rows.slice(1).map(row => {
        if (row.length !== rows[0].length) throw new Error('В строках CSV должно быть одинаковое количество колонок.')
        const entry: Record<string, unknown> = {}
        columns.forEach((field, index) => {
          if (!field) return
          const value = row[index]
          if (field === 'gender') { const gender = csvGender(value); if (gender) entry.gender = gender }
          else if (field === 'kind') { const kind = csvKind(value); if (kind) entry.kind = kind }
          else entry[field] = value
        })
        return normalizeEntry(entry)
      })
    } else {
      if (rows.some(row => row.length !== 1)) throw new Error('Для CSV с несколькими колонками нужен заголовок «Имя» или «Name».')
      entries = rows.map(row => ({ name: normalizeName(row[0]) }))
    }
  } else throw new Error('Поддерживаются файлы TXT, CSV, TSV и JSON.')
  // Validate all rows before returning; the caller can count duplicates while merging.
  return entries
}

export function parseNameImport(text: string, filename: string): string[] {
  return parseNameEntryImport(text, filename).map(entry => entry.name)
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

export function matchNameEntries(entries: NameEntry[], query: string, limit = 12): NameEntry[] {
  const key = nameKey(query.trim().replace(/\s+/gu, ' '))
  if (!key || !Number.isInteger(limit) || limit < 1) return []
  const prefix: NameEntry[] = []
  const contains: NameEntry[] = []
  const context: NameEntry[] = []
  const known = new Set<string>()
  for (const entry of entries) {
    const candidate = nameKey(entry.name)
    const contextual = nameKey(`${entry.people ?? ''} ${entry.note ?? ''}`)
    const identity = entryKey(entry)
    if (known.has(identity) || (!candidate.includes(key) && !contextual.includes(key))) continue
    known.add(identity)
    if (candidate.startsWith(key)) prefix.push(entry)
    else if (candidate.includes(key)) contains.push(entry)
    else context.push(entry)
  }
  return [...prefix, ...contains, ...context].slice(0, limit)
}
