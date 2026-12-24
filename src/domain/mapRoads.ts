import { hitFeature, type MapFeature, type MapPoint, type MapSize, type RoadType, type WorldMap } from './cartographer.ts'
import { course, pointAt, type Sample } from './mapPaths.ts'
import type { HeightField } from './mapHeight.ts'

export type WaterMask = MapSize & {
  land: Uint8Array; dry: Uint8Array; biomeGrid?: MapSize & { cells: Uint8Array }; heights?: HeightField
}
type Section = { from: number; to: number; surface: RoadType }

// Draw all casings first, so roads join without a ring or a seam through the junction.
export function roadLayers(features: MapFeature[]) {
  const start = features.findIndex(f => f.kind === 'road')
  if (start < 0) return features
  const end = features.findLastIndex(f => f.kind === 'road') + 1
  const roads = features.slice(start, end)
  return [...features.slice(0, start), ...roads.map(f => ({ ...f, roadPass: 'edge' as const })),
    ...roads.map(f => ({ ...f, roadPass: 'body' as const })), ...features.slice(end)]
}

// Project onto the displayed spline between knots, skipping the spans occupied by bridges.
export function snapRoad(features: MapFeature[], p: MapPoint, radius: number, exclude?: number) {
  let best = Infinity, match: MapPoint | undefined
  for (const road of features) {
    if (road.kind !== 'road' || road.id === exclude) continue
    const path = course(road), length = path.at(-1)!.distance
    const reach = Math.min(best, radius + road.size / 2)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      if (p.x < Math.min(a.x, b.x) - reach || p.x > Math.max(a.x, b.x) + reach ||
        p.y < Math.min(a.y, b.y) - reach || p.y > Math.max(a.y, b.y) + reach) continue
      const dx = b.x - a.x, dy = b.y - a.y
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
      const x = a.x + t * dx, y = a.y + t * dy
      const distance = Math.hypot(x - p.x, y - p.y)
      if (distance >= best || distance > reach) continue
      const at = (a.distance + (b.distance - a.distance) * t) / length
      if (road.spans?.some(s => at > s.from && at < s.to)) continue
      best = distance
      match = { x: Math.round(x), y: Math.round(y) }
    }
  }
  return match
}

// Arc fractions survive moving the road, adjusting its knots and undoing edits.
export function roadSections(road: MapFeature) {
  let result: Section[] = [{ from: 0, to: 1, surface: road.surface ?? 'classic' }]
  for (const { from, to, surface } of road.sections ?? []) {
    const next: Section[] = []
    for (const section of result) {
      if (section.to <= from || section.from >= to) next.push(section)
      else {
        if (section.from < from) next.push({ ...section, to: from })
        if (section.from <= from && section.to > from) next.push({ from, to, surface })
        if (section.to > to) next.push({ ...section, from: to })
      }
    }
    result = []
    for (const part of next) {
      const last = result.at(-1)
      if (last?.surface === part.surface) last.to = part.to
      else result.push(part)
    }
  }
  return result
}

export function roadSlice(path: Sample[], from: number, to: number) {
  const length = path.at(-1)!.distance
  const a = pointAt(path, from * length), b = pointAt(path, to * length)
  const points = [a.x, a.y]
  for (const p of path) if (p.distance > from * length && p.distance < to * length) points.push(p.x, p.y)
  points.push(b.x, b.y)
  return points
}

// Don't draw the curved road under a straight deck or across a ruined span.
export function visibleRoadSections(road: MapFeature) {
  let sections = roadSections(road)
  for (const gap of road.spans ?? []) {
    sections = sections.flatMap(s => {
      if (s.to <= gap.from || s.from >= gap.to) return [s]
      const parts: Section[] = []
      if (s.from < gap.from) parts.push({ ...s, to: gap.from })
      if (s.to > gap.to) parts.push({ ...s, from: gap.to })
      return parts
    })
  }
  return sections
}

type CrossingRange = { from: number; to: number }
// When dragging a knot, only the edited road needs a fresh scan of the water.
const crossingCache = new WeakMap<MapFeature, { mask: WaterMask; ocean: boolean; ranges: CrossingRange[] }>()
function roadCrossings(map: WorldMap, road: MapFeature, mask: WaterMask) {
  const cached = crossingCache.get(road)
  const ocean = map.layers.ocean
  if (cached?.mask === mask && cached.ocean === ocean) return cached.ranges
  const ranges: CrossingRange[] = []
  const sx = mask.width / map.width, sy = mask.height / map.height
  const path = course(road), length = path.at(-1)!.distance
  if (!length) return ranges
  const count = Math.ceil(length * Math.max(sx, sy) * 2)
  let start = -1
  for (let i = 0; i <= count; i++) {
    const p = pointAt(path, length * i / count)
    const index = Math.min(mask.height - 1, Math.floor(p.y * sy)) * mask.width + Math.min(mask.width - 1, Math.floor(p.x * sx))
    if (!mask.dry[index] && (ocean || mask.land[index])) {
      if (start < 0) start = i
      continue
    }
    if (start > 0) {
      const from = (start - .5) / count, to = (i - .5) / count
      const previous = ranges.at(-1)
      if (previous && (from - previous.to) * length < road.size) previous.to = to
      else ranges.push({ from, to })
    }
    start = -1
  }
  crossingCache.set(road, { mask, ocean, ranges })
  return ranges
}

// Require dry ground at both ends, so a pier or offshore route does not become a bridge.
// Use the rendered water mask, including river mouths and water painted after the road.
export function withBridges(map: WorldMap, features: MapFeature[], mask: WaterMask) {
  if (!map.layers.bridge || !map.layers.road || !map.layers.land) return features
  const automatic: MapFeature[] = []
  const spans = new Map<number, CrossingRange[]>()
  const manual = features.filter(f => f.kind === 'bridge' && !f.crossing)
  let nextId = -1
  for (const road of features) {
    if (road.kind !== 'road') continue
    const path = course(road), length = path.at(-1)!.distance
    if (!length) continue
    const ranges = roadCrossings(map, road, mask)
    for (const [i, { from, to }] of ranges.entries()) {
      const at = (from + to) / 2
      const before = i ? (ranges[i - 1].to + from) / 2 : 0
      const after = i + 1 < ranges.length ? (ranges[i + 1].from + to) / 2 : 1
      const override = road.bridges?.find(b => b.at >= Math.max(before, from - .025) && b.at < Math.min(after, to + .025))
      const id = nextId--
      if (override?.design === 'none') continue
      // A bridge placed by hand takes precedence, including on older maps.
      if (manual.length && hitFeature(manual, pointAt(path, at * length), road.size / 2)) continue
      const design = override && override.design !== 'reset' ? override.design : 'timber'
      const bridgeScale = override?.scale ?? 100
      const width = Math.max(road.size * 1.6, Math.min(12, map.width * .009, map.height * .009)) * bridgeScale / 100
      const margin = width * .85 / length
      const span = { from: Math.max(before, from - margin), to: Math.min(after, to + margin) }
      const a = pointAt(path, span.from * length), b = pointAt(path, span.to * length)
      const points = [a.x, a.y, b.x, b.y]
      const gaps = spans.get(road.id) ?? []
      gaps.push(span)
      spans.set(road.id, gaps)
      automatic.push({ id, kind: 'bridge', points, size: width, design, bridgeScale, crossing: { road: road.id, at } })
    }
  }
  if (!automatic.length) return features
  const after = features.findLastIndex(f => f.kind === 'road') + 1
  const roads = features.slice(0, after).map(f => spans.has(f.id) ? { ...f, spans: spans.get(f.id) } : f)
  return [...roads, ...automatic, ...features.slice(after)]
}
