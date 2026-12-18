import type { MapFeature, MapPoint, MapSize } from './cartographer.ts'
import { course } from './mapPaths.ts'
import type { WaterMask } from './mapRoads.ts'

export function riverWidth(route: MapFeature, at: number) {
  const [start, end] = route.riverWidths ?? [route.size, route.size]
  return start + (end - start) * at
}

export function projectRiver(route: MapFeature, point: MapPoint, tolerance = Infinity) {
  const path = course(route), total = path.at(-1)!.distance
  let match: { at: number; distance: number } | undefined
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = b.distance - a.distance
    const x = point.x - a.x, y = point.y - a.y, dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (length * length)))
    const distance = Math.hypot(x - dx * t, y - dy * t)
    const at = Math.min(1, (a.distance + t * length) / total)
    if ((!match || distance < match.distance) && distance <= tolerance + riverWidth(route, at) / 2) match = { at, distance }
  }
  return match
}

// Work from outlets upstream. Keep the original point order for labels, handles and undo.
export function profileRivers(routes: MapFeature[], map: MapSize, water?: Pick<WaterMask, 'width' | 'height' | 'land'>) {
  const result = routes.map(route => ({ ...route, riverWidths: [0, 0] as [number, number] }))
  const pending = new Set(result)
  const queue: typeof result = []
  function orient(r: typeof result[number], mouth: number, width = r.size) {
    r.riverWidths[mouth] = width
    r.riverWidths[1 - mouth] = width * .2
    pending.delete(r)
    queue.push(r)
  }
  function end(r: MapFeature, side: number) {
    const i = side ? r.points.length - 2 : 0
    return { x: r.points[i], y: r.points[i + 1] }
  }
  function wet(p: MapPoint) {
    if (!water) return false
    const x = Math.min(water.width - 1, Math.floor(p.x * water.width / map.width))
    const y = Math.min(water.height - 1, Math.floor(p.y * water.height / map.height))
    return !water.land[y * water.width + x]
  }
  for (const r of result) {
    const first = wet(end(r, 0)), last = wet(end(r, 1))
    if (r.source) orient(r, r.source === 'last' ? 0 : 1)
    else if (first || last) orient(r, first && !last ? 0 : 1)
  }
  let next = 0
  while (pending.size) {
    // For isolated inland strokes, assume drawing from source to mouth.
    if (next === queue.length) {
      let main = pending.values().next().value!
      for (const r of pending) if (r.size > main.size) main = r
      orient(main, 1)
    }
    const downstream = queue[next++]
    const source = downstream.riverWidths[0] < downstream.riverWidths[1] ? 0 : 1
    const tip = end(downstream, source)
    for (const r of pending) {
      const a = projectRiver(downstream, end(r, 0), r.size / 2)
      const b = projectRiver(downstream, end(r, 1), r.size / 2)
      if (!a && !b) continue
      const mouth = a && (!b || a.distance < b.distance) ? 0 : 1
      const join = end(r, mouth)
      const distance = Math.hypot(tip.x - join.x, tip.y - join.y)
      if (distance <= (downstream.size + r.size) / 2) {
        // Two end-to-end strokes share a width and a centre at their junction.
        const width = Math.min(r.size, downstream.riverWidths[1 - source] * .65)
        downstream.riverWidths[source] = width
        if (distance > 0) r.points = mouth ? [...r.points, tip.x, tip.y] : [tip.x, tip.y, ...r.points]
        orient(r, mouth, width)
      } else {
        orient(r, mouth, Math.min(r.size, riverWidth(downstream, (mouth ? b : a)!.at)))
      }
    }
  }
  return result
}

// A single non-zero fill joins the rounded segments even on tight bends. Width
// follows distance along the smoothed channel, independent of pointer speed.
export function riverPath(route: MapFeature, factor = 1, minimum = 0) {
  const path = course(route), total = path.at(-1)!.distance
  const round = (n: number) => Math.round(n * 100) / 100
  const radius = (d: number) => Math.max(minimum, riverWidth(route, d / total)) * factor / 2
  let d = ''
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = b.distance - a.distance
    const nx = (a.y - b.y) / length, ny = (b.x - a.x) / length
    const ra = radius(a.distance), rb = radius(b.distance)
    const side = (p: MapPoint, r: number) => round(p.x + nx * r) + ' ' + round(p.y + ny * r)
    const arc = (r: number) => 'A' + round(r) + ' ' + round(r) + ' 0 0 0 '
    d += 'M' + side(a, ra) + 'L' + side(b, rb) + arc(rb) + side(b, -rb) +
      'L' + side(a, -ra) + arc(ra) + side(a, ra) + 'Z'
  }
  return d
}
