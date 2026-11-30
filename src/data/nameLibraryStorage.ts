import { parseNameLibrary, type NameLibrary } from '../domain/nameLibrary.ts'

export const nameLibraryStorageKey = 'arena-atlas:names:v1'
export const nameLibraryChangeEvent = 'atlas-name-library-change'

type NameStorage = Pick<Storage, 'getItem' | 'setItem'>

export function readNameLibrary(storage: Pick<NameStorage, 'getItem'> = globalThis.localStorage): NameLibrary {
  const json = storage.getItem(nameLibraryStorageKey)
  return json === null ? { version: 2, entries: [] } : parseNameLibrary(json)
}

export function writeNameLibrary(library: NameLibrary, storage: Pick<NameStorage, 'setItem'> = globalThis.localStorage): void {
  const valid = parseNameLibrary(JSON.stringify(library))
  storage.setItem(nameLibraryStorageKey, JSON.stringify(valid))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(nameLibraryChangeEvent))
}
