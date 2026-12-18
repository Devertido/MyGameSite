import { containsPath, featureBounds, type WorldMap } from '../domain/cartographer.ts'
import { biomes, type Plant } from '../domain/mapCatalog.ts'
import type { WaterMask } from '../domain/mapRoads.ts'
import { inks, shape, type ArtContext } from './mapArt.ts'
import { noise } from './mapForests.ts'

type Patch = { x: number; y: number; plant: Plant }

// Each cell can hold one clump. Erasers check its actual position, including exact brush taps.
export function vegetationPatches(map: WorldMap, step: number) {
  const patches = new Map<number, Patch>()
  if (!map.layers.vegetation) return patches
  const stride = 1 + Math.floor(map.width / step)
  for (let i = 0; i < map.cursor; i++) {
    const stroke = map.edits[i]
    if (stroke.kind !== 'vegetation') continue
    const { plant, size, points } = stroke
    const radius = size / 2
    const bounds = featureBounds(stroke)
    let touched = false
    const right = Math.min(map.width, bounds.right + radius), bottom = Math.min(map.height, bounds.bottom + radius)
    for (let row = Math.floor(Math.max(0, bounds.top - radius) / step); row * step <= bottom; row++) {
      for (let col = Math.floor(Math.max(0, bounds.left - radius) / step); col * step <= right; col++) {
        const key = row * stride + col
        const previous = patches.get(key)
        if (!plant && !previous) continue
        const seed = noise(col - 17, row + 83)
        const x = previous?.x ?? (col + .09 + (seed & 255) / 310) * step
        const y = previous?.y ?? (row + .09 + ((seed >> 8) & 255) / 310) * step
        if (x >= map.width || y >= map.height || !containsPath(points, { x, y }, radius, false)) continue
        if (plant) patches.set(key, { x, y, plant })
        else patches.delete(key)
        touched = true
      }
    }
    if (!plant || (touched && size >= step * 1.5)) continue
    // A narrow stroke may pass between the scattered centres. Sample along it too.
    for (let j = 0; j < points.length; j += 2) {
      const x0 = points[j], y0 = points[j + 1]
      const dx = (points[j + 2] ?? x0) - x0, dy = (points[j + 3] ?? y0) - y0
      const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / step))
      for (let k = 0; k < count; k++) {
        const x = x0 + dx * k / count, y = y0 + dy * k / count
        const key = Math.floor(y / step) * stride + Math.floor(x / step)
        patches.set(key, { x, y, plant })
      }
    }
  }
  return patches
}

// Batch identical silhouettes into compound paths so even a full map only needs a few SVG elements.
export function drawGroundCover(ctx: ArtContext, map: WorldMap, terrain: WaterMask) {
  if (!map.layers.land || (!map.layers.biomes && !map.layers.vegetation)) return
  const { dry, width, height } = terrain
  const grid = map.layers.biomes ? terrain.biomeGrid : undefined
  const sx = width / map.width, sy = height / map.height
  const step = Math.max(25, Math.max(map.width, map.height) / 110)
  const patches = vegetationPatches(map, step)
  if (!grid && !patches.size) return
  const ink = inks[map.style]
  const groups = Array.from({ length: 8 }, (_, i) => {
    const scale = step / 58 * (.79 + (i % 4) * .15)
    return { scale, vertical: scale * (i < 4 ? .88 : 1.13),
      grass: [] as string[], glints: [] as string[], reeds: [] as string[], cattails: [] as string[],
      ripples: [] as string[], hills: [] as string[], slopes: [] as string[], crests: [] as string[] }
  })
  function draw(x: number, y: number, seed: number, plant: Plant | 'hill') {
    const mound = plant === 'hill', marsh = plant === 'reeds'
    const group = groups[(seed >>> 17) & 7]
    const { scale, vertical } = group
    // Test the whole footprint so reeds and hill strokes stop at coasts and riverbanks.
    const radius = (mound ? 27 : marsh ? 18 : 14) * scale
    const left = Math.floor((x - radius) * sx), right = Math.ceil((x + radius) * sx)
    const top = Math.floor((y - 26 * vertical) * sy), bottom = Math.ceil((y + 5 * vertical) * sy)
    if (left < 0 || right > width || top < 0 || bottom > height) return
    for (let v = top; v < bottom; v++) {
      for (let i = v * width + left; i < v * width + right; i++) if (!dry[i]) return
    }
    const m = 'M' + Math.round(x / scale * 10) / 10 + ' ' + Math.round(y / vertical * 10) / 10
    if (mound) {
      group.hills.push(m + 'm-24 0c12-4 13-21 25-21c12 0 11 15 23 19q-18-3-31 2Z')
      group.slopes.push(m + 'm-20-1c9-4 12-18 21-18q6 0 8 6c-9-4-9 7-18 9Z')
      group.crests.push(m + 'm-24 0c12-4 13-21 25-21c12 0 11 15 23 19m-18-8l5 5m0-4l5 4')
      return
    }
    if (marsh) group.ripples.push(m + 'm-17-1l13-1 18 1-4 2h-22Zm10 5l8-1 14 1Z')
    if (marsh && (seed & 65536)) {
      group.reeds.push(m + 'm-7 0q-2-8-6-11q7 2 9 8l-2-14h2l3 13 3-17h2l-2 18q4-11 9-11l-6 14Z')
      group.cattails.push(m + 'm-7-14l-1-7 3-1 1 8Zm8-3l1-8h3l-1 8Z')
      group.glints.push(m + 'm-7-2l-3-6 5 6Zm10 0l5-9-3 9Z')
    } else {
      group.grass.push(m + 'm-6 0q-3-5-6-7q5 0 8 4l-2-8q4 2 5 8q2-8 6-9l-2 8q3-4 8-3l-6 7Z')
      group.glints.push(m + 'm-6-1l-3-5 5 5Zm6-1l3-7-1 7Z')
    }
  }
  if (grid) for (let row = 0; row * step < map.height; row++) {
    for (let col = 0; col * step < map.width; col++) {
      const seed = noise(col + 13, row - 47)
      if ((seed >>> 24) > 98) continue
      const x = (col + .09 + (seed & 255) / 310) * step
      const y = (row + .09 + ((seed >> 8) & 255) / 310) * step
      if (x >= map.width || y >= map.height) continue
      const index = Math.floor(y * grid.height / map.height) * grid.width + Math.floor(x * grid.width / map.width)
      if (biomes[grid.cells[index] - 1]?.[0] === 'hills') draw(x, y, seed, 'hill')
    }
  }
  for (const { x, y, plant } of patches.values()) draw(x, y, noise(Math.round(x), Math.round(y)), plant)
  const alpha = map.political && map.layers.borders ? '70' : 'ee'
  for (const group of groups) {
    if (!group.hills.length && !group.glints.length) continue
    ctx.save()
    ctx.scale(group.scale, group.vertical)
    const paint = (paths: string[], fill: string, line?: string, weight?: number) => {
      if (paths.length) shape(ctx, paths.join(''), fill && fill + alpha, line && line + alpha, weight)
    }
    paint(group.hills, ink.pine)
    paint(group.slopes, ink.sun)
    paint(group.crests, '', ink.evergreen, 1.9)
    paint(group.ripples, ink.water, ink.river, .8)
    paint(group.grass, ink.pine, ink.evergreen, 1.4)
    paint(group.reeds, ink.pine, ink.evergreen, 1.5)
    paint(group.cattails, ink.tileShade, ink.outline, 1)
    paint(group.glints, ink.needles)
    ctx.restore()
  }
}
