import { appendEdit, mapPlaces, type WorldMap } from '../domain/cartographer.ts'
import type { LocationLink } from '../domain/locationLinks.ts'
import { cardKey } from '../domain/referenceCards.ts'
import type { Timeline } from '../domain/timeline.ts'
import { cartographerKey, saveWorldMap } from './cartographer.ts'
import { writeReference } from './referenceStorage.ts'

export function saveLinkedLocation(timeline: Timeline, maps: WorldMap[], link: LocationLink,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const map = maps.find(item => item.id === link.mapId)
  const pin = map && mapPlaces(map).find(place => place.key === link.placeKey)
  const entry = timeline.locations?.find(item => item.id === link.entryId)
  const key = cardKey('location', link.entryId)
  const changed = 'Связь с локацией изменилась. Обновите страницу.'
  if (!map || !pin || !entry || timeline.locations?.some(item => cardKey('location', item.id) === pin.key)) {
    throw new Error(changed)
  }
  const next = appendEdit(map, { ...pin, replaces: pin.key, key, name: entry.title })
  // Stage the map write so conflicts or a full store cannot leave a card without its pin.
  const previous = storage.getItem(cartographerKey)
  let updated = ''
  const saved = saveWorldMap(next, map, { getItem: () => previous, setItem: (_, value) => { updated = value } })
  if (!previous || saved.some(other => other.id !== map.id && mapPlaces(other).some(p => p.key === key))) {
    throw new Error(changed)
  }
  storage.setItem(cartographerKey, updated)
  try { writeReference(timeline, storage) }
  catch (error) {
    storage.setItem(cartographerKey, previous)
    throw error
  }
  return saved
}
