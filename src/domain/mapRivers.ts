import type { MapFeature, MapPoint, MapSize } from './cartographer.ts'
import { course, pointAt } from './mapPaths.ts'
import { followRelief, riverLevel, type RiverTerrain } from './mapRiverRelief.ts'

export function riverWidth(route: MapFeature, at: number) {
  const [start, end] = route.riverWidths ?? [route.size, route.size]
  if (!route.profile) return start + (end - start) * at
  const reversed = route.mouth === 0
  const position = 100 * (reversed ? 1 - at : at)
  const plateau = 100 - route.profile.mouthLength
  const outlet = reversed ? start : end
  if (position >= plateau) return outlet
  let before = 0, width = reversed ? end : start
  for (const stop of route.profile.widths) {
    if (position <= stop.at) return width + (stop.width - width) * (position - before) / (stop.at - before)
    before = stop.at
    width = stop.width
  }
  return width + (outlet - width) * (position - before) / (plateau - before)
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
export function profileRivers(routes: MapFeature[], map: MapSize, water?: RiverTerrain) {
  const result = routes.map(route => ({ ...route, riverWidths: [0, 0] as [number, number] }))
  const pending = new Set(result)
  const queue: typeof result = []
  function orient(r: typeof result[number], mouth: number, width = r.size) {
    r.mouth = mouth
    if (r.profile) width = r.size
    r.riverWidths[mouth] = width
    r.riverWidths[1 - mouth] = r.profile?.mouthLength === 100 ? width : r.profile?.sourceWidth ?? width * .2
    pending.delete(r)
    queue.push(r)
  }
  function end(r: MapFeature, side: number) {
    const i = side ? r.points.length - 2 : 0
    return { x: r.points[i], y: r.points[i + 1] }
  }
  const level = (p: MapPoint) => water ? riverLevel(map, water, p.x, p.y) : 1
  const wet = (p: MapPoint) => !level(p)
  const lowerEnd = (r: MapFeature) => water?.heights && level(end(r, 0)) < level(end(r, 1)) ? 0 : 1
  for (const r of result) {
    const first = wet(end(r, 0)), last = wet(end(r, 1))
    if (first && last && !r.profile && !r.source) r.profile = { mouthLength: 100, widths: [] }
    if (r.source) orient(r, r.source === 'last' ? 0 : 1)
    else if (first || last) orient(r, first && !last ? 0 : 1)
  }
  // A distributary starts on a second sea-bound channel. Keep its entire
  // course and the main channel downstream of the fork at their outlet widths.
  const outlets = queue.filter(r => wet(end(r, r.mouth!)))
  const forks = new Map<typeof result[number], number>()
  for (const arm of outlets) {
    const origin = end(arm, 1 - arm.mouth!)
    if (wet(origin)) continue
    for (const trunk of outlets) {
      if (trunk === arm) continue
      const join = projectRiver(trunk, origin, arm.size / 2)
      if (!join) continue
      const length = Math.round(100 * (trunk.mouth ? 1 - join.at : join.at))
      forks.set(arm, 100)
      forks.set(trunk, Math.max(length, forks.get(trunk) ?? 0))
    }
  }
  for (const [r, length] of forks) if (!r.profile && length) {
    r.profile = { mouthLength: length, widths: [] }
    if (length === 100) r.riverWidths[1 - r.mouth!] = r.size
  }
  let next = 0
  while (pending.size) {
    // An inland network drains towards its lowest endpoint. Equal elevations
    // retain the old widest-channel and drawing-order tie breakers.
    if (next === queue.length) {
      let main = pending.values().next().value!
      let lowest = Infinity
      for (const r of pending) {
        const h = water?.heights ? Math.min(level(end(r, 0)), level(end(r, 1))) : 0
        if (h < lowest || (h === lowest && r.size > main.size)) {
          main = r
          lowest = h
        }
      }
      orient(main, lowerEnd(main))
    }
    const downstream = queue[next++]
    const source = 1 - downstream.mouth!
    const tip = end(downstream, source)
    for (const r of pending) {
      const a = projectRiver(downstream, end(r, 0), r.size / 2)
      const b = projectRiver(downstream, end(r, 1), r.size / 2)
      if (!a && !b) continue
      const mouth = a && (!b || a.distance < b.distance) ? 0 : 1
      if (water?.heights && level(end(r, mouth)) > level(end(r, 1 - mouth))) {
        orient(r, 1 - mouth)
        continue
      }
      const join = end(r, mouth)
      const distance = Math.hypot(tip.x - join.x, tip.y - join.y)
      if (distance <= (downstream.size + r.size) / 2) {
        // Two end-to-end strokes share a width and a centre at their junction.
        const width = downstream.profile ? downstream.riverWidths[source]
          : r.profile ? r.size : Math.min(r.size, downstream.riverWidths[1 - source] * .65)
        downstream.riverWidths[source] = width
        if (distance > 0) r.points = mouth ? [...r.points, tip.x, tip.y] : [tip.x, tip.y, ...r.points]
        orient(r, mouth, width)
      } else {
        orient(r, mouth, Math.min(r.size, riverWidth(downstream, (mouth ? b : a)!.at)))
      }
    }
  }
  if (!water?.heights) return result
  return result.map(r => {
    const points = followRelief(r, map, water, () => {
      const fixed: number[] = []
      const length = course(r).at(-1)!.distance
      for (const other of result) if (other !== r) {
        for (const side of [0, 1]) {
          const join = projectRiver(r, end(other, side), other.size / 2)
          if (join) fixed.push(join.at * length)
        }
      }
      return fixed
    })
    return points ? { ...r, points, reshaped: true } : r
  })
}

// A single non-zero fill joins the rounded segments even on tight bends. Width
// follows distance along the smoothed channel, independent of pointer speed.
export function riverPath(route: MapFeature, factor = 1, minimum = 0) {
  const samples = course(route), total = samples.at(-1)!.distance
  let path = samples
  if (route.profile) {
    const stops = [...route.profile.widths.map(w => w.at), 100 - route.profile.mouthLength]
    const extra = stops.filter(at => at > 0 && at < 100).map(at => {
      const distance = total * (route.mouth === 0 ? 100 - at : at) / 100
      return { ...pointAt(samples, distance), distance }
    })
    if (extra.length) path = [...samples, ...extra].sort((a, b) => a.distance - b.distance)
  }
  const round = (n: number) => Math.round(n * 100) / 100
  const radius = (d: number) => Math.max(minimum, riverWidth(route, d / total)) * factor / 2
  let d = ''
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = b.distance - a.distance
    if (length < 1e-6) continue
    const nx = (a.y - b.y) / length, ny = (b.x - a.x) / length
    const ra = radius(a.distance), rb = radius(b.distance)
    const side = (p: MapPoint, r: number) => round(p.x + nx * r) + ' ' + round(p.y + ny * r)
    const arc = (r: number) => 'A' + round(r) + ' ' + round(r) + ' 0 0 0 '
    d += 'M' + side(a, ra) + 'L' + side(b, rb) + arc(rb) + side(b, -rb) +
      'L' + side(a, -ra) + arc(ra) + side(a, ra) + 'Z'
  }
  return d
}
