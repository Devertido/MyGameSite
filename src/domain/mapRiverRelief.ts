import type { MapFeature, MapPoint, MapSize } from './cartographer.ts'
import { course, pointAt, type Sample } from './mapPaths.ts'
import type { WaterMask } from './mapRoads.ts'

export type RiverTerrain = Pick<WaterMask, 'width' | 'height' | 'land' | 'heights'>

function cell(grid: MapSize, map: MapSize, x: number, y: number) {
  return Math.min(grid.height - 1, Math.floor(y * grid.height / map.height)) * grid.width +
    Math.min(grid.width - 1, Math.floor(x * grid.width / map.width))
}

export function riverLevel(map: MapSize, water: RiverTerrain, x: number, y: number) {
  if (!water.land[cell(water, map, x, y)]) return 0
  const h = water.heights
  return h ? h.levels[cell(h, map, x, y)] : 1
}

// Only bend a stroke that actually crosses an uphill section. Work in map
// coordinates on the height grid, independent of the canvas / export scale.
function ascent(path: Sample[], step: number, direction: number, level: (x: number, y: number) => number) {
  let previous = level(path[0].x, path[0].y), rise = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]
    const count = Math.ceil((b.distance - a.distance) / step)
    for (let j = 1; j <= count; j++) {
      const next = level(a.x + (b.x - a.x) * j / count, a.y + (b.y - a.y) * j / count)
      rise += Math.max(0, (next - previous) * direction)
      previous = next
    }
  }
  return rise
}

// Find a low pass within a ribbon around the drawn course. Each row is a
// cross-section normal to the stroke. Costs favour downhill travel first,
// then the shortest smooth detour. A closed basin still has a finite solution.
export function followRelief(route: MapFeature, map: MapSize, water: RiverTerrain, junctions: () => number[]) {
  const field = water.heights
  if (!field) return
  const path = course(route), length = path.at(-1)!.distance
  const cellSize = map.width / field.width
  if (length < cellSize * 4) return
  const direction = route.mouth === 0 ? -1 : 1
  const level = (x: number, y: number) => riverLevel(map, water, x, y)
  const before = ascent(path, cellSize, direction, level)
  if (!before) return
  const reach = Math.min(length * .35, Math.min(map.width, map.height) * .16, 120 * cellSize)
  const steps = Math.min(1600, Math.ceil(length / cellSize))
  const spacing = length / steps
  const radius = Math.min(80, Math.ceil(reach / spacing))
  const stride = 2 * radius + 1
  // Confluences, manually edited knots and the ends of the stroke are fixed.
  const fixed = new Set([0, length, ...junctions()])
  if (route.reshaped) for (let i = 0, j = 0; i < path.length; i++) {
    if (route.points[j] === path[i].x && route.points[j + 1] === path[i].y) {
      fixed.add(path[i].distance)
      j += 2
    }
  }
  const distances = [...fixed]
  for (let i = 1; i < steps; i++) if (!fixed.has(i * spacing)) distances.push(i * spacing)
  // Walk downstream so equal-cost detours do not switch banks when a line is drawn backwards.
  distances.sort((a, b) => direction * (a - b))
  const rows = distances.map(d => {
    const center = pointAt(path, d)
    const a = pointAt(path, d - 3 * spacing), b = pointAt(path, d + 3 * spacing)
    const scale = direction * spacing / (Math.hypot(b.x - a.x, b.y - a.y) || 1)
    return { ...center, nx: (a.y - b.y) * scale, ny: (b.x - a.x) * scale,
      fixed: fixed.has(d), wet: !level(center.x, center.y) }
  })
  const back = new Int8Array(rows.length * stride)
  let cost = new Float64Array(stride).fill(Infinity), next = new Float64Array(stride)
  let heights = new Uint8Array(stride), levels = new Uint8Array(stride)
  cost[radius] = 0
  heights[radius] = level(rows[0].x, rows[0].y)
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]
    next.fill(Infinity)
    for (let j = 0; j < stride; j++) {
      const offset = j - radius
      if (offset && (row.fixed || row.wet)) continue
      const x = row.x + offset * row.nx, y = row.y + offset * row.ny
      if (x < 0 || y < 0 || x > map.width || y > map.height) continue
      const h = level(x, y)
      if (offset && !h) continue // do not take shortcuts across a lake
      levels[j] = h
      for (let k = Math.max(0, j - 2); k <= Math.min(stride - 1, j + 2); k++) {
        if (!Number.isFinite(cost[k])) continue
        const climb = Math.max(0, h - heights[k])
        const score = cost[k] + climb * 1000 + (j - k) ** 2 + .35 * Math.abs(offset) / radius
        if (score < next[j]) {
          next[j] = score
          back[i * stride + j] = k - j
        }
      }
    }
    const old = cost
    cost = next
    next = old
    const previous = heights
    heights = levels
    levels = previous
  }
  if (!Number.isFinite(cost[radius])) return
  const offsets = new Int8Array(rows.length)
  for (let i = rows.length - 1, j = radius; i >= 0; i--) {
    offsets[i] = j - radius
    j += back[i * stride + j]
  }
  // Smooth only the offsets, never the original guide. Try a narrower filter
  // for tight passes, checking the finished cubic curve against the terrain.
  let best = before, result: number[] | undefined
  const wide = Math.min(32, Math.ceil(radius / 2))
  for (const [span, clearance] of [[wide, wide * .2], [wide, wide * .45], [9, 3], [2, 0]]) {
    const knots: MapPoint[] = []
    const interval = Math.max(4, Math.ceil(span / 2))
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      if (row.fixed) { knots.push(row); continue }
      if (i % interval) continue
      let sum = 0, weight = 0
      for (let k = Math.max(0, i - span); k <= Math.min(rows.length - 1, i + span); k++) {
        const w = span + 1 - Math.abs(k - i)
        sum += offsets[k] * w
        weight += w
      }
      // A small clearance keeps the smoothed bend off the inside hillside.
      const average = sum / weight
      const offset = Math.max(-radius, Math.min(radius, average + clearance * Math.tanh(average / 10)))
      const x = row.x + offset * row.nx, y = row.y + offset * row.ny
      if (!row.wet && x >= 0 && y >= 0 && x <= map.width && y <= map.height && level(x, y)) knots.push({ x, y })
      else knots.push(row)
    }
    if (direction < 0) knots.reverse()
    const points = knots.flatMap(({ x, y }) => [x, y])
    const rise = ascent(course({ points, reshaped: true }), cellSize, direction, level)
    if (rise < best) {
      result = points
      best = rise
      if (!best) break
    }
  }
  return result
}
