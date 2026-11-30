import source from './nameCatalog.json' with { type: 'json' }
import { entryKey, mergeNameEntries, type NameEntry } from '../domain/nameLibrary.ts'

export const nameCatalogSource = source.source
export const nameCatalogEntries = mergeNameEntries([], source.entries as NameEntry[]).entries
export const nameCatalogKeys = new Set(nameCatalogEntries.map(entryKey))

export function combinedNameEntries(personal: NameEntry[]): NameEntry[] {
  // The personal library has its own limit; the bundled catalog uses no browser storage quota.
  return [...new Map([...nameCatalogEntries, ...personal].map(entry => [entryKey(entry), entry])).values()]
}

export function isCharacterName(entry: NameEntry): boolean {
  return !entry.kind || entry.kind === 'given' || entry.kind === 'other'
}

export const nameGenderLabels = { male: 'Мужское', female: 'Женское', unisex: 'Универсальное' } as const
export const nameKindLabels = {
  given: 'Имя', surname: 'Фамилия', place: 'Поселение', prefix: 'Первая часть имени',
  suffix: 'Вторая часть имени', other: 'Без категории',
} as const
