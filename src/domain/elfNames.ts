import type { NameEntry } from './nameLibrary.ts'

export type ElfNamePart = {
  id: string
  original: string
  name: string
  meaning: string
  source: string
  kind: 'prefix' | 'suffix'
}

const letterSounds: Readonly<Record<string, string>> = {
  ae: 'аэ', ai: 'ай', ei: 'эй', th: 'т', ph: 'ф', sh: 'ш', qu: 'кв', ch: 'ч',
  kh: 'х', dh: 'д', rh: 'р', gh: 'г', ya: 'я', yu: 'ю', yo: 'ё', ye: 'е',
  a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и',
  j: 'дж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р',
  s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'и', z: 'з',
}

/** A consistent project spelling, rather than a translation of the source language. */
export function transliterateElfName(value: string): string {
  if (!/[a-z]/iu.test(value)) return value
  const uppercase = /^[A-Z]/u.test(value)
  const sounds = value.normalize('NFC').toLocaleLowerCase('en')
    .replace(/ae|ai|ei|th|ph|sh|qu|ch|kh|dh|rh|gh|ya|yu|yo|ye|[a-z]/gu, token => letterSounds[token])
    .replace(/^е/u, 'э').replace(/л$/u, 'ль')
  return uppercase ? sounds.charAt(0).toLocaleUpperCase('ru') + sounds.slice(1) : sounds
}

function originalVariant(value: string): string {
  // The table contains the mixed-script spelling Arм. Keep it in `source`, but
  // use the corresponding Latin m in the composed original spelling.
  const original = /[a-z]/iu.test(value) ? value.replace(/м/gu, 'm').replace(/М/gu, 'M') : value
  if (!/^[a-z]+$/iu.test(original)) throw new Error('В эльфийской части имени есть неподдерживаемые символы.')
  return original
}

export function elfNameVariants(entry: NameEntry): ElfNamePart[] {
  if (entry.people !== 'Эльфы' || (entry.kind !== 'prefix' && entry.kind !== 'suffix')) return []
  const tokens = entry.name.match(/[a-zа-яё]+/giu) ?? []
  if (!tokens.length || entry.name.replace(/[a-zа-яё\s/;()-]+/giu, '')) {
    throw new Error('Не удалось прочитать варианты эльфийской части имени.')
  }
  const seen = new Set<string>()
  return tokens.flatMap(token => {
    const original = originalVariant(token)
    const key = original.toLocaleLowerCase('en')
    if (seen.has(key)) return []
    seen.add(key)
    return [{
      id: JSON.stringify([entry.kind, entry.name, entry.note ?? '', key]),
      original,
      name: transliterateElfName(original),
      meaning: entry.note ?? '',
      source: entry.name,
      kind: entry.kind as ElfNamePart['kind'],
    }]
  })
}

export function getElfNameParts(entries: NameEntry[]): { prefixes: ElfNamePart[]; suffixes: ElfNamePart[] } {
  const parts = entries.flatMap(elfNameVariants)
  return { prefixes: parts.filter(part => part.kind === 'prefix'), suffixes: parts.filter(part => part.kind === 'suffix') }
}

function validatePair(prefix: ElfNamePart, suffix: ElfNamePart) {
  if (prefix.kind !== 'prefix' || suffix.kind !== 'suffix' ||
    !/^[a-z]+$/iu.test(prefix.original) || !/^[a-z]+$/iu.test(suffix.original)) {
    throw new Error('Для имени нужны первая и вторая части из эльфийской таблицы.')
  }
}

export function elfNameOriginal(prefix: ElfNamePart, suffix: ElfNamePart): string {
  validatePair(prefix, suffix)
  const original = prefix.original + suffix.original.toLocaleLowerCase('en')
  return original.charAt(0).toLocaleUpperCase('en') + original.slice(1)
}

export function createElfName(prefix: ElfNamePart, suffix: ElfNamePart): NameEntry {
  const original = elfNameOriginal(prefix, suffix)
  return {
    name: transliterateElfName(original),
    people: 'Эльфы',
    kind: 'given',
    note: [
      `Латиница: ${original}`,
      `${prefix.source}${prefix.meaning ? ` — ${prefix.meaning}` : ''}`,
      `${suffix.source}${suffix.meaning ? ` — ${suffix.meaning}` : ''}`,
    ].join('\n'),
  }
}

function randomPart(parts: ElfNamePart[], random: () => number): ElfNamePart {
  if (!parts.length) throw new Error('В таблице нет частей для создания эльфийского имени.')
  const sample = random()
  if (!Number.isFinite(sample) || sample < 0 || sample > 1) throw new Error('Не удалось выбрать случайную часть имени.')
  return parts[Math.min(Math.floor(sample * parts.length), parts.length - 1)]
}

export function chooseRandomElfParts(prefixes: ElfNamePart[], suffixes: ElfNamePart[], random: () => number = Math.random) {
  return { prefix: randomPart(prefixes, random), suffix: randomPart(suffixes, random) }
}

export function displayElfNameEntry(entry: NameEntry): string {
  try {
    const variants = elfNameVariants(entry)
    return variants.length ? [...new Set(variants.map(part => part.name))].join(' / ') : entry.name
  } catch {
    // Personal entries can use Cyrillic or a spelling outside the source table.
    return entry.name
  }
}
