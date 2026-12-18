import { mapPlaces, type WorldMap } from './cartographer.ts'
import { cardKey } from './referenceCards.ts'
import type { Timeline } from './timeline.ts'

export type LocationLink = { mapId: string; placeKey: string; entryId: string }
export type LocationLinks = {
  index: ReturnType<typeof locationIndex>
  save: (timeline: Timeline, link: LocationLink) => void
}

// Hidden layers still contain real pins. Removed pins and edits after undo must not reserve cards.
export function locationIndex(maps: WorldMap[], locations: { id: string }[] = []) {
  const cards = new Set(locations.map(entry => cardKey('location', entry.id)))
  const linked = new Map<string, string[]>()
  const free = []
  for (const map of maps) {
    for (const place of mapPlaces(map)) {
      if (cards.has(place.key)) {
        linked.set(place.key, [...(linked.get(place.key) ?? []), map.name])
      } else {
        free.push({
          id: JSON.stringify([map.id, place.key]), mapId: map.id, placeKey: place.key,
          title: place.name, detail: map.name + ' · ' + place.x + ', ' + place.y,
        })
      }
    }
  }
  return { linked, free }
}
