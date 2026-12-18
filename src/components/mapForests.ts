import { featureBounds, type MapFeature, type MapSize, type MapStyle } from '../domain/cartographer.ts'
import { biomes, type Biome } from '../domain/mapCatalog.ts'
import type { WaterMask } from '../domain/mapRoads.ts'
import { drawStroke, shape, type ArtContext } from './mapArt.ts'

export type ForestTerrain = MapSize & { water?: WaterMask }

// Shade, undergrowth, three canopy tones, and two sunlit edges.
const woods = {
  atlas: ['#241f1749', '#293c22', '#354a25', '#465a2d', '#526637', '#728346', '#98a757'],
  paper: ['#42251144', '#50401e', '#62522a', '#786435', '#8b783d', '#ac9556', '#d1ae65'],
  frost: ['#15263e49', '#142e37', '#1b4049', '#2b5458', '#42676a', '#639193', '#afccca'],
}
const canopies = {
  mixed: woods.atlas,
  fir: ['#15241a49', '#1a392e', '#244934', '#30583c', '#426e48', '#619052', '#99b769'],
  oak: ['#30230c49', '#35431b', '#445825', '#5c7030', '#70833a', '#92a645', '#b7c561'],
  birch: ['#31301849', '#48552c', '#607536', '#738f45', '#89a84c', '#b4cb6a', '#dfdf8b'],
}

const biomeWoods: Record<Biome, string[]> = {
  meadow: ['#253b1744', '#294324', '#3d612e', '#517b38', '#668e3e', '#95b956', '#c3d978'],
  hills: ['#2d341544', '#263e22', '#385531', '#4f6c38', '#698643', '#93a95c', '#bfca74'],
  steppe: ['#43280b44', '#514022', '#75602a', '#927636', '#ac8b39', '#c7a858', '#f1d67c'],
  desert: ['#4b230f44', '#603d23', '#87612f', '#a9783c', '#ba9551', '#dfbc6a', '#f8e1a2'],
  marsh: ['#172d2449', '#143832', '#194c3e', '#2b6150', '#3e7764', '#65a180', '#96bb83'],
  snow: ['#19344a46', '#294759', '#537685', '#698b98', '#83a5ae', '#d4e7ec', '#fbffff'],
  lava: ['#25131756', '#312027', '#472c2c', '#603832', '#784734', '#ae6042', '#de8f55'],
}

export function noise(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return (n ^ (n >>> 16)) >>> 0
}

// Work on a small coverage mask, one sample per crown. Only the resulting
// vector paths are drawn or exported. Neighbouring strokes share the same grid.
function canopy(feature: MapFeature, terrain: ForestTerrain) {
  const { points, size, closed, forest = 'mixed' } = feature
  const { width, height, water } = terrain
  const bounds = featureBounds(feature)
  const step = Math.max(Math.max(width, height) / 400, Math.min(width, height) / 220) * (feature.treeSize ?? 100) / 100
  const dx = Math.max(Math.min(step, size / 3), (bounds.right - bounds.left) / 450, (bounds.bottom - bounds.top) / 450)
  const dy = dx * .82
  const left = Math.floor(Math.max(0, bounds.left - size / 2) / dx) - 1
  const top = Math.floor(Math.max(0, bounds.top - size / 2) / dy) - 1
  const cols = Math.ceil(Math.min(width, bounds.right + size / 2) / dx) - left + 2
  const rows = Math.ceil(Math.min(height, bounds.bottom + size / 2) / dy) - top + 2
  const mask = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(cols, rows) : document.createElement('canvas')
  mask.width = cols
  mask.height = rows
  const ctx = mask.getContext('2d')!
  ctx.setTransform(1 / dx, 0, 0, 1 / dy, -left, -top)
  drawStroke(ctx, feature)
  if (closed && points.length >= 6) {
    ctx.closePath()
    ctx.fill('evenodd')
    ctx.stroke()
  }
  const alpha = ctx.getImageData(0, 0, cols, rows).data
  const groups = new Map<Biome | undefined, string[][]>()
  const grid = water?.biomeGrid
  const trunks: string[] = [], highlights: string[] = []
  const occupied = new Uint8Array(cols * rows)
  // Compact integer coordinates, with a staggered distribution and irregular fringe.
  for (let row = rows - 1; row >= 0; row--) {
    for (let col = 0; col < cols; col++) {
      const coverage = alpha[(row * cols + col) * 4 + 3]
      if (!coverage) continue
      const i = col + left, j = row + top
      const seed = noise(i, j)
      // Guarantee one tree for a small brush tap even at the lowest density.
      if (feature.density && (points.length > 2 || groups.size) &&
          noise(i + feature.id * 31, j - 19) % 100 >= feature.density) continue
      if (coverage < 22 + (seed & 0xcf)) continue
      const x = i * 16 + 5 + (j & 1) * 6 + ((seed >>> 8) & 7) - 3
      const y = Math.round((j + .5) * 16 * .82) + ((seed >>> 11) & 7) - 3
      const px = x * dx / 16, py = y * dx / 16
      if (px < 0 || px >= width || py < 0 || py >= height) continue
      if (water) {
        const wx = Math.floor(px * water.width / width), wy = Math.floor(py * water.height / height)
        const mx = Math.round(dx * .62 * water.width / width), my = Math.round(dx * .65 * water.height / height)
        const k = wy * water.width + wx
        if (!water.dry[k] || (wx >= mx && !water.dry[k - mx]) || (wx + mx < water.width && !water.dry[k + mx]) ||
          (wy >= my && !water.dry[k - my * water.width]) || (wy + my < water.height && !water.dry[k + my * water.width])) continue
      }
      const biome = grid && biomes[grid.cells[Math.floor(py * grid.height / height) * grid.width +
        Math.floor(px * grid.width / width)] - 1]?.[0]
      let paths = groups.get(biome)
      if (!paths) {
        paths = Array.from({ length: 7 }, () => [])
        groups.set(biome, paths)
      }
      const m = 'M' + x + ' ' + y
      const tone = (seed >>> 16) % 5 + (noise(i >> 2, j >> 2) % 3)
      const shade = tone < 3 ? 2 : tone < 5 ? 3 : 4
      occupied[row * cols + col] = 1
      const fringe = !occupied[(row + 1) * cols + col]
      if (fringe || alpha[(row * cols + col + 1) * 4 + 3] < 128) {
        paths[0].push(m + 'm-12 6q6-14 27-7q7 17-14 16q-12 1-13-9Z')
      }
      // Only the bases along the lower edge peek out from beneath the canopy.
      if (fringe) {
        trunks.push(m + 'm-2 5h4v9l1 2h-6l1-2Z')
        highlights.push(m + (forest === 'birch' ? 'm-1 8h2v4h-1v1h1v2h-2Z' : 'm-1 8h1v7h-1Z'))
      }
      const fir = forest === 'fir' || (forest === 'mixed' && (seed >>> 24) % 4 < (biome === 'snow' ? 3 : 1))
      paths[1].push(m + (fir ? 'm0-17l9 14h-3l7 8h-3l3 5q-11-3-13 1q-5-4-13-1l4-6h-4l8-8h-3Z'
        : forest === 'birch' ? 'm0-15q10 1 11 14q5 12-11 12q-15 0-11-12q0-10 11-14Z'
        : 'm-13 3q-1-9 7-11q7-10 13 0q9 2 6 13q-5 8-13 5q-9 4-13-7Z'))
      paths[shade].push(m + (fir ? 'm-9 7l4-7h-2l7-14l6 13h-2l4 7l-8-2Z'
        : forest === 'birch' ? 'm0-13q9 5 8 14q-1 7-9 5q-9 2-7-7q0-8 8-12Z'
        : 'm-9 2q-1-6 4-7q4-10 10-2q7 2 4 9q-4 5-10 1q-7 4-8-1Z'))
      if (biome === 'snow') {
        paths[5].push(m + (fir ? 'm0-15l7 11l-5-2l-2 3l-2-3l-5 3Zm-5 13l-5 7l6-2l3 2l2-2l8 2l-5-7l-4 3Z'
          : 'm-10 0q1-6 5-6q4-10 11-2q6 1 5 8l-5-1q-4 4-7 0q-3 3-9 1Z'))
        paths[6].push(m + (fir ? 'm0-15l3 6l-3-1l-4 3Zm-5 14l-3 4l6-2Z' : 'm-8-2q1-4 4-4q4-8 9-2l-5 1l-3 4Z'))
      } else paths[seed >>> 29 ? 5 : 6].push(m + (fir ? 'm-7 4l7-16l-1 8h-2l1 2Z'
        : (seed & 1) ? 'm-8 0q2-6 5-5q2-6 7-2l-5 1l-2 4Z' : 'm-6-2q3-8 8-6l-4 3Z'))
    }
  }
  return { visible: groups.size > 0, scale: dx / 16,
    groups: [...groups].map(([biome, paths]) => ({ biome, paths: paths.map(group => group.join('')) })),
    trunks: trunks.join(''), highlights: highlights.join('') }
}

type CachedForest = { count: number; size: number; closed?: boolean; forest?: MapFeature['forest']; density?: number; treeSize?: number; id: number; art: ReturnType<typeof canopy> }
// Editing the coast or a river replaces the mask. Never retain old terrain through saved strokes.
const forests = new WeakMap<WaterMask, WeakMap<number[], CachedForest>>()

export function forestArtwork(feature: MapFeature, terrain: ForestTerrain) {
  if (!terrain.water) return canopy(feature, terrain)
  let cache = forests.get(terrain.water)
  if (!cache) {
    cache = new WeakMap()
    forests.set(terrain.water, cache)
  }
  const { points, size, closed, forest, density, treeSize, id } = feature
  let entry = cache.get(points)
  if (!entry || entry.count !== points.length || entry.size !== size || entry.closed !== closed || entry.forest !== forest ||
      entry.density !== density || entry.treeSize !== treeSize || entry.id !== id) {
    entry = { count: points.length, size, closed, forest, density, treeSize, id, art: canopy(feature, terrain) }
    cache.set(points, entry)
  }
  return entry.art
}

export function drawForest(ctx: ArtContext, feature: MapFeature, style: MapStyle, terrain: ForestTerrain) {
  const { groups, scale, trunks, highlights } = forestArtwork(feature, terrain)
  const colors = style === 'atlas' ? canopies[feature.forest ?? 'mixed'] : woods[style]
  ctx.save()
  ctx.scale(scale, scale)
  const paint = (i: number) => {
    for (const { biome, paths } of groups) {
      if (paths[i]) shape(ctx, paths[i], (biome ? biomeWoods[biome] : colors)[i])
    }
  }
  paint(0)
  if (trunks) {
    shape(ctx, trunks, '#432f1e')
    shape(ctx, highlights, feature.forest === 'birch' ? '#f5e9c5' : '#ab7844')
  }
  for (let i = 1; i < colors.length; i++) paint(i)
  ctx.restore()
}
