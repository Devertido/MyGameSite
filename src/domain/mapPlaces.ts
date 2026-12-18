import { clamp, type MapPoint, type MapSize, type Place, type PlacePart } from './cartographer.ts'

export function fitPart(part: PlacePart): PlacePart {
  const radius = Math.ceil(part.size / 2)
  return { ...part, x: clamp(Math.round(part.x), radius, 100 - radius), y: clamp(Math.round(part.y), radius, 100 - radius) }
}

export const minPlaceSize = 8

export function maxPlaceSize(map: MapSize) {
  return Math.min(1024, Math.round(Math.min(map.width, map.height) * .35))
}

export function placeSize(map: MapSize, place?: Place) {
  return place?.size ?? Math.max(16, Math.round(Math.min(map.width, map.height) * (place?.stamp || place?.parts ? .09 : .045)))
}

// Illustrated locations sit at the centre. For pins the anchor is the ring under the tip.
export function placeCenterY(place: Place, size: number) {
  return place.y - (place.stamp || place.parts ? 0 : size * .26)
}

export function movePlace(map: MapSize, place: Place, anchor: MapPoint, p: MapPoint): Place {
  return { ...place, x: clamp(place.x + p.x - anchor.x, 0, map.width), y: clamp(place.y + p.y - anchor.y, 0, map.height) }
}

export function resizedPlace(map: MapSize, place: Place, size: number): Place {
  return { ...place, size: clamp(Math.round(size), minPlaceSize, maxPlaceSize(map)) }
}

// Project the drag onto the diagonal from the fixed anchor to the lower right corner.
export function resizeFromCorner(map: MapSize, place: Place, dx: number, dy: number): Place {
  const offset = place.stamp || place.parts ? .5 : .24
  const change = (.5 * dx + offset * dy) / (.25 + offset * offset)
  return resizedPlace(map, place, placeSize(map, place) + change)
}
