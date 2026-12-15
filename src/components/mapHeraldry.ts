import { isStamp, mapFeatures, mapPlaces, type MapSize, type WorldMap } from '../domain/cartographer.ts'
import type { Emblem, Region } from '../domain/mapCatalog.ts'
import { inkText, shape, type ArtContext } from './mapArt.ts'

export const crests: Record<Emblem, string> = {
  star: 'M0-12L3-3 11 0 3 3 0 12-3 3-11 0-3-3Z',
  oak: 'M-1 11V5Q-14 2-7-6Q-5-11 0-11Q5-11 7-6Q14 2 1 5V11Z',
  crown: 'M-10-7L-4-2 0-9 4-2 10-7 7 4H-7ZM-7 6H7V8H-7Z',
  sun: 'M0-12L3-7 8-9 7-3 11 0 7 3 8 9 3 7 0 12-3 7-8 9-7 3-11 0-7-3-8-9-3-7Z',
  moon: 'M5-10A11 11 0 1 0 9 7Q-8 8 5-10Z',
  peaks: 'M-11 6L-3-10 2 0 5-6 11 6Z',
  tower: 'M-8 9L-6-3H-8V-10H-5V-7H-2V-10H2V-7H5V-10H8V-3H6L8 9H2V4Q0 0-2 4V9Z',
  wave: 'M-11 0Q-5-13 8-6Q-2-5 2 0T11 0Q3 11-11 6Z',
}

export function drawShield(ctx: ArtContext, region: Region, x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 40, size / 40)
  if ('lineJoin' in ctx) ctx.lineJoin = 'round'
  const shield = 'M-16-18Q0-14 16-18V-2Q16 11 0 19Q-16 11-16-2Z'
  shape(ctx, shield, region.color, '#34271c', 4)
  shape(ctx, shield, '', '#fff0bd', 1.6)
  shape(ctx, 'M0-15L15-17V-2Q15 11 0 18Z', '#22120742')
  shape(ctx, crests[region.crest], '#ffebae', '#311e17', 1.25)
  ctx.restore()
}

export type RegionLabel = { region: Region; x: number; y: number; radius: number }

// Choose the widest interior point, even when a region is crescent-shaped or spans multiple islands.
export function regionCenters(grid: Uint16Array, width: number, regions: Region[], map: MapSize) {
  const height = grid.length / width
  const dist = new Uint16Array(grid.length).fill(65535)
  const centers = new Map<number, RegionLabel>()
  for (const step of [1, -1]) {
    for (let i = step > 0 ? 0 : grid.length - 1; i >= 0 && i < grid.length; i += step) {
      const id = grid[i]
      if (!id) continue
      const x = i % width
      if (!x || x === width - 1 || !grid[i - step * width]) dist[i] = 1
      else for (const delta of [1, width, width - 1, width + 1]) {
        const j = i - step * delta
        dist[i] = Math.min(dist[i], grid[j] === id ? dist[j] + (delta === 1 || delta === width ? 3 : 4) : 1)
      }
      if (step > 0 || (centers.get(id)?.radius ?? 0) >= dist[i]) continue
      centers.set(id, { region: regions[id - 1], x: (x + .5) / width * map.width,
        y: (Math.floor(i / width) + .5) / height * map.height, radius: dist[i] })
    }
  }
  return [...centers.values()].map(item => ({ ...item, radius: item.radius * map.width / (3 * width) }))
}

export type LabelLayout = { grid: Uint16Array; width: number; regions: Region[] }

// The coarse ownership grid stays cached with the terrain. Reflow labels as symbols move.
export function layoutRegions(map: WorldMap, { grid, width, regions }: LabelLayout) {
  const open = grid.slice()
  const height = grid.length / width
  const unit = Math.min(map.width, map.height) / 1000
  const exclude = (x: number, y: number, rx: number, ry: number) => {
    const left = Math.max(0, Math.floor((x - rx) * width / map.width))
    const right = Math.min(width, Math.ceil((x + rx) * width / map.width))
    const top = Math.max(0, Math.floor((y - ry) * height / map.height))
    const bottom = Math.min(height, Math.ceil((y + ry) * height / map.height))
    for (let row = top; row < bottom; row++) open.fill(0, row * width + left, row * width + right)
  }
  for (const { kind, size, points } of mapFeatures(map)) {
    if (isStamp(kind)) exclude(points[0], points[1], size * .5 + 19 * unit, size * .48)
    if (kind === 'mountain') {
      for (let i = 0; i < points.length; i += 2) exclude(points[i], points[i + 1], size * .27, size * .25)
    }
  }
  if (map.layers.places) for (const place of mapPlaces(map)) exclude(place.x, place.y - 20 * unit, 85 * unit, 30 * unit)
  const candidates = regionCenters(open, width, regions, map)
  if (candidates.length === regions.length) return candidates
  const visible = new Set(candidates.map(item => item.region.key))
  return [...candidates, ...regionCenters(grid, width, regions, map).filter(item => !visible.has(item.region.key))]
}

export function drawRegionLabels(pen: ArtContext, map: WorldMap, layout?: LabelLayout) {
  if (!layout) return
  const ctx = 'metrics' in pen ? pen.metrics : pen
  ctx.save()
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  for (const { region, x, y, radius } of layoutRegions(map, layout)) {
    const unit = Math.min(map.width, map.height) / 1000
    const size = Math.min(region.parent ? 23 : 31, Math.max(14, radius / unit * .46)) * unit
    ctx.font = (region.parent ? 'italic ' : '') + 'bold ' + size + 'px Georgia, serif'
    const width = Math.min(ctx.measureText(region.name).width, Math.max(radius * 2.6, size * 4), size * 11, map.width)
    const cx = Math.max(width / 2, Math.min(map.width - width / 2, x))
    const cy = Math.max(size * 1.55, Math.min(map.height - size * 1.45, y))
    drawShield(pen, region, cx, cy - size * .51, size * 1.75)
    ctx.lineWidth = size / 5
    ctx.strokeStyle = '#312012'
    ctx.fillStyle = '#fff4c9'
    inkText(pen, region.name, cx, cy + size * 1.27, width)
  }
  ctx.restore()
}
