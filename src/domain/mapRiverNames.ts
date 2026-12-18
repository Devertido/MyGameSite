import { clamp, type MapFeature, type MapPoint, type MapSize } from './cartographer.ts'
import type { MapLabel } from './mapLabels.ts'
import { appendSample, course, pointAt, type Sample } from './mapPaths.ts'
import { projectRiver, riverWidth } from './mapRivers.ts'

type Binding = NonNullable<MapLabel['river']>

export function riverPoint(route: MapFeature, at: number) {
  const path = course(route)
  const p = pointAt(path, at * path.at(-1)!.distance)
  return { x: Math.round(p.x), y: Math.round(p.y) }
}

export function nearestRiver(routes: MapFeature[], point: MapPoint, tolerance = Infinity) {
  let best = Infinity, match: { route: MapFeature; at: number } | undefined
  for (const route of routes) {
    const projection = projectRiver(route, point, tolerance)
    if (projection && projection.distance < best) {
      best = projection.distance
      match = { route, at: projection.at }
    }
  }
  return match
}

export function bindRiver(label: MapLabel, { route, at }: { route: MapFeature; at: number }): MapLabel {
  const offset = label.river?.offset ?? -Math.round(riverWidth(route, at) / 2 + label.size * .85)
  return { ...label, ...riverPoint(route, at), style: 'river', river: { id: route.id, at, offset } }
}

// Fit the title on a local section, keeping it upright even if the river was drawn backwards.
// Remeasure the offset bank so the letters don't bunch up on the inside of a bend.
export function riverLettering(map: MapSize, route: MapFeature, binding: Binding, size: number, advances: number[]) {
  const path = course(route), length = path.at(-1)!.distance
  if (length < 1 || !advances.length) return
  const width = advances.reduce((sum, advance) => sum + advance, 0)
  const half = Math.min(length / 2, width / 2 + size * .3)
  const center = clamp(binding.at * length, half, length - half)
  const start = pointAt(path, center - half), end = pointAt(path, center + half)
  const sign = end.x < start.x || (end.x === start.x && end.y > start.y) ? -1 : 1
  const bank: Sample[] = []
  const step = Math.max(1, size / 5), radius = Math.max(size, Math.abs(binding.offset) * 1.6)
  const count = Math.ceil((half + radius) / step)
  let middle = 0
  for (let i = -count; i <= count; i++) {
    const d = clamp(center + sign * i * step, 0, length)
    const a = pointAt(path, d - radius), b = pointAt(path, d + radius)
    // Average over the width of a letter to remove pen jitter and sharp inside corners.
    const p = pointAt(path, d)
    const reach = Math.min(radius, d, length - d)
    const left = pointAt(path, d - reach), right = pointAt(path, d + reach)
    const angle = Math.atan2(b.y - a.y, b.x - a.x)
    appendSample(bank, (left.x + 4 * p.x + right.x) / 6 - sign * binding.offset * Math.sin(angle),
      (left.y + 4 * p.y + right.y) / 6 + sign * binding.offset * Math.cos(angle))
    if (!i) middle = bank.at(-1)!.distance
  }
  const span = bank.at(-1)!.distance
  if (span < 1) return
  const scale = Math.min(1, span / (width + size * .6))
  const margin = (width + size * .6) * scale / 2
  middle = clamp(middle, margin, span - margin)
  let cursor = middle - width * scale / 2
  const glyphs = advances.map(advance => {
    const w = advance * scale, at = cursor + w / 2
    cursor += w
    const p = pointAt(bank, at), r = size * scale * .5
    const a = pointAt(bank, at - r), b = pointAt(bank, at + r)
    return { x: p.x, y: p.y, angle: Math.atan2(b.y - a.y, b.x - a.x), width: w, height: size * scale * 1.35 }
  })
  // A title on the outside bank can otherwise end up entirely beyond the canvas.
  const padding = size * scale * .72
  function shift(axis: 'x' | 'y', limit: number) {
    const values = glyphs.map(g => g[axis])
    return clamp(0, padding - Math.min(...values), limit - padding - Math.max(...values))
  }
  const dx = shift('x', map.width), dy = shift('y', map.height)
  for (const g of glyphs) { g.x += dx; g.y += dy }
  const p = pointAt(bank, middle)
  return { x: p.x + dx, y: p.y + dy, scale, glyphs }
}
