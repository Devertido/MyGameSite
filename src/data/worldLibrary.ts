import { hasReference, readReference, referenceId } from './referenceStorage.ts'
import { loadTimelines, restoreSelection, type SavedTimeline } from './timelineStorage.ts'

type WorldStorage = Pick<Storage, 'getItem' | 'length' | 'key'>
export const activeWorldKey = 'arena-atlas:active-world:v1'
export const worldLibraryEvent = 'atlas-world-library-change'

/** Expose both storage families without rewriting or merging any authored data. */
export function loadWorldLibrary(storage: WorldStorage = globalThis.localStorage) {
  const library = loadTimelines(storage)
  try { library.entries.unshift({ id: referenceId, timeline: readReference(storage) }) }
  catch { library.skipped++ }
  return library
}

export function restoreActiveWorld(entries: SavedTimeline[], storage?: Pick<Storage, 'getItem'>) {
  try {
    const source = storage ?? globalThis.localStorage
    const preferred = source.getItem(activeWorldKey)
    if (entries.some(entry => entry.id === preferred)) return preferred!
    if (hasReference(source) && entries.some(entry => entry.id === referenceId)) return referenceId
    return restoreSelection(entries.filter(entry => entry.id !== referenceId), source).id || entries[0]?.id || ''
  } catch { return entries[0]?.id || '' }
}

export function notifyWorldLibrary() {
  window.dispatchEvent(new Event(worldLibraryEvent))
}
