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

type RoutePen = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'quadraticCurveTo' | 'lineTo' | 'bezierCurveTo'>

export function traceRoute(ctx: RoutePen, p: number[], reshaped = false) {
  ctx.beginPath()
  ctx.moveTo(p[0], p[1])
  if (reshaped) return routeCubics(p, (a, b, c, d, x, y) => ctx.bezierCurveTo(a, b, c, d, x, y))
  for (let i = 2; i + 3 < p.length; i += 2) {
    ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)
  }
  ctx.lineTo(p[p.length - 2], p[p.length - 1])
}

export type Sample = MapPoint & { distance: number }
const cache = new WeakMap<number[], { count: number; reshaped?: boolean; path: Sample[] }>()
const knotDistances = new WeakMap<Sample[], number[]>()

export function appendSample(path: Sample[], x: number, y: number) {
  const last = path.at(-1)
  if (!last) path.push({ x, y, distance: 0 })
  else {
    const step = Math.hypot(x - last.x, y - last.y)
    if (step > 0) path.push({ x, y, distance: last.distance + step })
  }
}

// Measure the same quadratic or cubic curves as the brush, not the control polygon.
export function course(route: Pick<MapFeature, 'points' | 'reshaped'>) {
  const cached = cache.get(route.points)
  // A live stroke appends to the same array until pointer-up.
  if (cached?.count === route.points.length && cached.reshaped === route.reshaped) return cached.path
  const path: Sample[] = []
  const knots = [0]
  function cubic(a: number, b: number, c: number, d: number, x: number, y: number) {
    const start = path.at(-1)!
    const steps = Math.max(4, Math.ceil(Math.sqrt(Math.hypot(a - start.x, b - start.y) +
      Math.hypot(c - a, d - b) + Math.hypot(x - c, y - d))))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t
      appendSample(path, u ** 3 * start.x + 3 * u * t * (u * a + t * c) + t ** 3 * x,
        u ** 3 * start.y + 3 * u * t * (u * b + t * d) + t ** 3 * y)
    }
    if (route.reshaped) knots.push(path.at(-1)!.distance)
  }
  traceRoute({
    beginPath() {},
    moveTo(x, y) { appendSample(path, x, y) },
    lineTo(x, y) { appendSample(path, x, y) },
    bezierCurveTo: cubic,
    quadraticCurveTo(a, b, x, y) {
      const start = path.at(-1)!
      cubic((start.x + 2 * a) / 3, (start.y + 2 * b) / 3, (x + 2 * a) / 3, (y + 2 * b) / 3, x, y)
    },
  }, route.points, route.reshaped)
  cache.set(route.points, { count: route.points.length, reshaped: route.reshaped, path })
  if (route.reshaped) knotDistances.set(path, knots)
  return path
}

export function ridgeWidthAt(feature: MapFeature, distance: number) {
  const widths = feature.ridgeWidths
  if (!widths || !feature.reshaped) return feature.size
  const knots = knotDistances.get(course(feature))!
  let low = 0, high = knots.length - 1
  while (high - low > 1) {
    const mid = (high + low) >> 1
    if (knots[mid] > distance) high = mid
    else low = mid
  }
  const t = Math.max(0, Math.min(1, (distance - knots[low]) / (knots[high] - knots[low] || 1)))
  return feature.size * ((widths[low] ?? 100) + ((widths[high] ?? 100) - (widths[low] ?? 100)) * t * t * (3 - 2 * t)) / 100
}

export function insertRidgeWidth(widths: number[] | undefined, index: number) {
  if (!widths) return
  const result = widths.slice()
  const i = index / 2
  result.splice(i, 0, Math.round(((widths[i - 1] ?? 100) + (widths[i] ?? 100)) / 2))
  return result
}

export function pointAt(path: Sample[], d: number): MapPoint {
  let low = 0, high = path.length - 1
  if (d <= 0) return path[0]
  if (d >= path[high].distance) return path[high]
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (path[mid].distance < d) low = mid
    else high = mid
  }
  const a = path[low], b = path[high], t = (d - a.distance) / (b.distance - a.distance)
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }
}

// Place insertion handles on the actual bend, even when the chord lies outside the road.
export function pathGuide(p: number[], curved: boolean, closed = false) {
  if (closed && p.length >= 6) p = [...p, p[0], p[1]]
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
const samples = new WeakMap<Sample[], number[]>()
export function hitPath({ kind, points, reshaped }: MapFeature) {
  if ((kind !== 'road' && !((kind === 'river' || kind === 'mountain') && reshaped)) ||
    (points.length <= 4 && kind !== 'mountain')) return points
  const line = course({ points, reshaped })
  const cached = samples.get(line)
  if (cached) return cached
  const path = line.flatMap(p => [p.x, p.y])
  samples.set(line, path)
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
