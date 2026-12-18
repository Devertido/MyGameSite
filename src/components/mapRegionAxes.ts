import type { MapSize } from '../domain/cartographer.ts'
import type { LabelLayout } from './mapHeraldry.ts'

type Axis = { x: number; y: number; angle: number; length: number; bend: number }
const cache = new WeakMap<Uint16Array, Map<number, Axis>>()

// Measure the major axis of each territory. Sample cross-sections along it so
// the lettering can follow a crescent without visiting every cell on every drag.
export function regionAxes(map: MapSize, { grid, width }: LabelLayout) {
  const cached = cache.get(grid)
  if (cached) return cached
  const dx = map.width / width, dy = map.height * width / grid.length
  const cells = new Map<number, number[]>()
  for (let i = 0; i < grid.length; i++) if (grid[i]) {
    const list = cells.get(grid[i])
    if (list) list.push(i)
    else cells.set(grid[i], [i])
  }
  const axes = new Map<number, Axis>()
  for (const [id, list] of cells) {
    let x = 0, y = 0, xx = 0, xy = 0, yy = 0
    for (const i of list) {
      const u = (i % width + .5) * dx, v = (Math.floor(i / width) + .5) * dy
      x += u; y += v; xx += u * u; xy += u * v; yy += v * v
    }
    x /= list.length; y /= list.length
    xx -= list.length * x * x; xy -= list.length * x * y; yy -= list.length * y * y
    const angle = Math.hypot(xx - yy, 2 * xy) < .09 * (xx + yy) ? 0 : Math.atan2(2 * xy, xx - yy) / 2
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const bins = new Map<number, { count: number; sum: number }>()
    const step = Math.max(dx, dy) * 2
    for (const i of list) {
      const u = (i % width + .5) * dx - x, v = (Math.floor(i / width) + .5) * dy - y
      const key = Math.round((u * cos + v * sin) / step)
      const bin = bins.get(key) ?? { count: 0, sum: 0 }
      bin.count++
      bin.sum += v * cos - u * sin
      bins.set(key, bin)
    }
    // Use the largest contiguous stretch, avoiding gaps between distant islands.
    let best = 0, low = 0, high = 0, start = 0, count = 0
    for (const k of [...bins.keys()].sort((a, b) => a - b)) {
      if (!bins.has(k - 1)) { start = k; count = 0 }
      count += bins.get(k)!.count
      if (count > best) { best = count; low = start; high = k }
    }
    const mid = (low + high) / 2, length = Math.max(step, (high - low) * step)
    function across(fraction: number) {
      const center = Math.round(low + fraction * (high - low)), reach = Math.round((high - low) * .09)
      let sum = 0, n = 0
      for (let i = center - reach; i <= center + reach; i++) {
        const bin = bins.get(i)
        if (bin) { sum += bin.sum; n += bin.count }
      }
      return sum / Math.max(1, n)
    }
    const offset = across(.5)
    const bend = Math.max(-20, Math.min(20, Math.round(((across(.1) + across(.9)) / 2 - offset) * 125 / length)))
    axes.set(id, { angle: Math.round(angle * 180 / Math.PI), length, bend,
      x: x + mid * step * cos - offset * sin, y: y + mid * step * sin + offset * cos })
  }
  cache.set(grid, axes)
  return axes
}
