import type { MapFeature, MapPoint } from './cartographer.ts'

// Use the most significant bends first. Never discard the endpoints of an existing line.
export function controlPath(feature: MapFeature) {
  const { points, size, kind } = feature
  const tolerance = Math.max(1, size * (kind === 'road' || kind === 'river' ? .3 : .07))
  const keep = [0, points.length - 2]
  while (keep.length < 48) {
    let best = tolerance, which = -1, at = 0
    for (let i = 1; i < keep.length; i++) {
      const a = keep[i - 1], b = keep[i]
      const dx = points[b] - points[a], dy = points[b + 1] - points[a + 1]
      for (let j = a + 2; j < b; j += 2) {
        const x = points[j] - points[a], y = points[j + 1] - points[a + 1]
        const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)))
        const distance = Math.hypot(x - t * dx, y - t * dy)
        if (distance > best) { best = distance; which = j; at = i }
      }
    }
    if (which < 0) break
    keep.splice(at, 0, which)
  }
  return keep.flatMap(i => [points[i], points[i + 1]])
}

export function setPathPoint(path: number[], index: number, point: MapPoint, insert = false) {
  const next = path.slice()
  next.splice(index, insert ? 0 : 2, point.x, point.y)
  return next
}

// A freehand stroke is smoothed through midpoints. After editing, each handle must
// instead lie ON the curve. Limit the tangent on each axis to keep it inside the map.
export function routeCubics(p: number[], segment: (ax: number, ay: number, bx: number, by: number, x: number, y: number) => void) {
  function tangent(i: number) {
    const before = p[i] - p[i - 2], after = p[i + 2] - p[i]
    if (i < 2) return after / 3
    if (i + 2 >= p.length) return before / 3
    return before * after <= 0 ? 0 : 2 * before * after / (3 * (before + after))
  }
  for (let i = 2; i < p.length; i += 2) {
    segment(p[i - 2] + tangent(i - 2), p[i - 1] + tangent(i - 1),
      p[i] - tangent(i), p[i + 1] - tangent(i + 1), p[i], p[i + 1])
  }
}

// Place insertion handles on the actual bend, even when the chord lies outside the road.
export function pathGuide(p: number[], curved: boolean) {
  let d = 'M' + p[0] + ' ' + p[1]
  const midpoints: MapPoint[] = []
  if (curved) {
    routeCubics(p, (ax, ay, bx, by, x, y) => {
      const i = midpoints.length * 2
      d += 'C' + [ax, ay, bx, by, x, y].join(' ')
      midpoints.push({ x: (p[i] + 3 * (ax + bx) + x) / 8, y: (p[i + 1] + 3 * (ay + by) + y) / 8 })
    })
  } else {
    for (let i = 2; i < p.length; i += 2) {
      d += 'L' + p[i] + ' ' + p[i + 1]
      midpoints.push({ x: (p[i] + p[i - 2]) / 2, y: (p[i + 1] + p[i - 1]) / 2 })
    }
  }
  return { d, midpoints }
}

// Reuse the same curve for picking and the eraser, which can test one stroke many times.
const samples = new WeakMap<number[], number[]>()
export function hitPath({ kind, points, reshaped }: MapFeature) {
  if (!reshaped || (kind !== 'road' && kind !== 'river') || points.length <= 4) return points
  const cached = samples.get(points)
  if (cached) return cached
  const path = points.slice(0, 2)
  routeCubics(points, (ax, ay, bx, by, x, y) => {
    const x0 = path.at(-2)!, y0 = path.at(-1)!
    const steps = Math.max(4, Math.ceil(Math.sqrt(Math.hypot(x - x0, y - y))))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t
      path.push(u ** 3 * x0 + 3 * u * t * (u * ax + t * bx) + t ** 3 * x,
        u ** 3 * y0 + 3 * u * t * (u * ay + t * by) + t ** 3 * y)
    }
  })
  samples.set(points, path)
  return path
}

// Resample along arc length instead of using the number of pointer events as a measure of distance.
export function sampleRange(points: number[], size: number) {
  const lengths = [0]
  for (let i = 2; i < points.length; i += 2) {
    lengths.push(lengths.at(-1)! + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]))
  }
  const total = lengths.at(-1)!
  if (total < size * .23) return []
  const steps = Math.min(1800, Math.max(8, Math.ceil(total / (size * .085))))
  const path: MapPoint[] = []
  let segment = 1
  for (let i = 0; i <= steps; i++) {
    const d = total * (i / steps)
    while (segment < lengths.length - 1 && lengths[segment] < d) segment++
    const k = (segment - 1) * 2
    const f = (d - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1] || 1)
    path.push({ x: points[k] + (points[k + 2] - points[k]) * f, y: points[k + 1] + (points[k + 3] - points[k + 1]) * f })
  }
  // Smooth only the spine, so tremor in a hand-drawn line cannot flip the ridge normals.
  return path.map((p, i) => {
    if (!i || i === steps) return p
    const a = path[i - 1], b = path[i + 1]
    return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 }
  })
}
