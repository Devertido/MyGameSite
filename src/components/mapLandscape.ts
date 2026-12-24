import { biomes, isProvince, type AreaStroke } from '../domain/mapCatalog.ts'
import { mapRegions, type MapFeature, type MapSize, type WorldMap } from '../domain/cartographer.ts'
import { politicalEdits, type MapView } from '../domain/mapHistory.ts'
import { drawStroke, inks, type Context } from './mapArt.ts'
import type { mapTexture } from './mapSurface.ts'
import type { LabelLayout } from './mapHeraldry.ts'
import { profileRivers, riverPath } from '../domain/mapRivers.ts'
import type { HeightField } from '../domain/mapHeight.ts'
import { riverLevel } from '../domain/mapRiverRelief.ts'

type Texture = ReturnType<typeof mapTexture>
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const smooth = (n: number) => n < 0 ? 0 : n > 1 ? 1 : n * n * (3 - 2 * n)
export const biomeColor = (id: string) => biomes.find(([key]) => key === id)?.[2]

export function areaPath(ctx: Context, stroke: AreaStroke, minStroke: number) {
  const p = stroke.points
  if (stroke.kind === 'territory' && stroke.outline && p.length >= 6) {
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
    ctx.closePath()
    ctx.fill()
  } else drawStroke(ctx, stroke, minStroke)
}

// Search a fan facing away from the last segment. Never snap an upstream point backwards.
// Extra points are derived at render time so moving a lake also moves the mouth.
export function joinedRiver(points: number[], size: number, map: MapSize, bounds: MapSize, land: Uint8Array,
  heights?: HeightField, source?: MapFeature['source']) {
  const sx = bounds.width / map.width, sy = bounds.height / map.height
  const short = Math.min(map.width, map.height)
  const reach = Math.min(short * .05, Math.max(2.2 * size, short * .018))
  function extend(i: number, step: number) {
    const x = points[i], y = points[i + 1]
    let j = i + step
    while (j + step >= 0 && j + step < points.length &&
      Math.hypot(x - points[j], y - points[j + 1]) < size * .65) j += step
    const direction = Math.atan2(y - points[j + 1], x - points[j])
    const wet = (u: number, v: number) => u >= 0 && u < map.width && v >= 0 && v < map.height &&
      !land[Math.floor(v * sy) * bounds.width + Math.floor(u * sx)]
    // Bury the round cap beyond the shoreline.
    function outlet(dx: number, dy: number, d: number) {
      const limit = d + short * .012
      while (d + 1 / sx < limit && wet(x + dx * (d + 1 / sx), y + dy * (d + 1 / sx))) d += 1 / sx
      return d ? [x + dx * d, y + dy * d] : []
    }
    if (wet(x, y)) return outlet(Math.cos(direction), Math.sin(direction), 0)
    let best = Infinity, extra: number[] = []
    for (let k = -12; k <= 12; k++) {
      const rad = direction + k * Math.PI / 24, dx = Math.cos(rad), dy = Math.sin(rad)
      for (let d = .5 / sx; d <= reach && d < best; d += .8 / sx) {
        if (!wet(x + d * dx, y + d * dy)) continue
        const cost = d * (1 + Math.abs(k) / 9)
        if (cost < best) {
          best = cost
          extra = outlet(dx, dy, d)
        }
        break
      }
    }
    return extra
  }
  // A spring on a high coastal bluff must not be pulled down to a nearby
  // beach before profileRivers gets to compare the original endpoints.
  if (heights) {
    const water = { width: bounds.width, height: bounds.height, land, heights }
    const first = riverLevel(map, water, points[0], points[1])
    const last = riverLevel(map, water, points.at(-2)!, points.at(-1)!)
    if (source === 'first' || (!source && first > last)) return [...points, ...extend(points.length - 2, -2)]
    if (source === 'last' || (!source && last > first)) return [...extend(0, 2), ...points]
  }
  return [...extend(0, 2), ...points, ...extend(points.length - 2, -2)]
}

function scratch(width: number, height: number) {
  const c = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width, height)
  c.width = width
  c.height = height
  return c.getContext('2d', { willReadFrequently: true }) as Context
}

// A low-resolution, unblurred biome index for tree crowns, independent of the pixel size of an export.
function forestBiomes(map: WorldMap, paints: AreaStroke[]) {
  if (!paints.length) return
  const scale = Math.min(1, 1024 / Math.max(map.width, map.height))
  const width = Math.ceil(map.width * scale), height = Math.ceil(map.height * scale)
  const ctx = scratch(width, height)
  ctx.scale(width / map.width, height / map.height)
  for (const stroke of paints) {
    if (stroke.kind !== 'biome') continue
    const index = biomes.findIndex(([id]) => id === stroke.biome) + 1
    ctx.strokeStyle = ctx.fillStyle = 'rgb(' + (index * 32) + ',0,0)'
    areaPath(ctx, stroke, 0)
  }
  const pixels = ctx.getImageData(0, 0, width, height).data
  const cells = new Uint8Array(width * height)
  for (let i = 0; i < cells.length; i++) if (pixels[i * 4 + 3] > 127) cells[i] = Math.round(pixels[i * 4] / 32)
  return { width, height, cells }
}

export function landscape(map: MapView, texture: Texture, land: Uint8Array, rivers: MapFeature[], heights?: HeightField) {
  const { width, height, rows, unit, minStroke } = texture
  const regions = map.political && (map.layers.borders || map.layers.provinces) ? mapRegions(map) : []
  const paints: AreaStroke[] = [], borders: AreaStroke[] = []
  for (let i = 0; i < map.cursor; i++) {
    const edit = map.edits[i]
    if (edit.kind === 'biome' && map.layers.biomes) paints.push(edit)
  }
  if (regions.length) for (const edit of politicalEdits(map)) {
    if (edit.kind === 'territory') borders.push(edit)
  }
  const routes = profileRivers(rivers.map(f => {
    // Remove dense pointer samples before fitting the curves. Preserve both endpoints.
    const p = f.points, path = [p[0], p[1]]
    const gap = f.reshaped ? 0 : Math.min(f.size * 1.3, Math.min(map.width, map.height) * .019)
    for (let i = 2; i < p.length - 2; i += 2) {
      if (Math.hypot(p[i] - path.at(-2)!, p[i + 1] - path.at(-1)!) >= gap) path.push(p[i], p[i + 1])
    }
    path.push(p.at(-2)!, p.at(-1)!)
    return { ...f, points: joinedRiver(path, f.size, map, texture, land, heights, f.source) }
  }), map, { width, height, land, heights })
  const ink = inks[map.style], banks = rgb(ink.river), water = rgb(ink.water)
  const blur = Math.max(.75, unit * 7), border = Math.max(1, Math.round(unit * 1.6))
  const pad = paints.length ? Math.ceil(blur * 4) : border + 2
  const enabled = map.layers.land && (paints.length || borders.length || routes.length)
  const ctx = enabled ? scratch(width, rows + pad * 2) : null
  const soft = paints.length ? scratch(width, rows) : null
  const scaleX = width / map.width, scaleY = height / map.height
  const ids = new Map(regions.map((r, i) => [r.key, i + 1]))
  const provinces = new Set(regions.filter(isProvince).map(r => r.key))
  const owner = [0, ...regions.map((r, i) => ids.get(r.parent) ?? i + 1)]
  // Draw independent masks so erasing a province exposes the country beneath it.
  const layerStrokes = (layer: 'borders' | 'provinces') => borders.filter(stroke =>
    stroke.kind === 'territory' && (stroke.region ? provinces.has(stroke.region) === (layer === 'provinces')
      : !stroke.layer || stroke.layer === layer))
  const countries = map.layers.borders ? layerStrokes('borders') : []
  const districts = provinces.size ? layerStrokes('provinces') : []
  if (!map.layers.provinces) for (const r of regions) {
    if (isProvince(r)) ids.set(r.key, ids.get(r.parent) ?? 0)
  }
  const theme = map.overlay
  const colors = regions.map(r => rgb(theme?.colors.get(r.key) ?? r.color))
  const gridW = Math.min(map.width, 480), gridH = Math.max(1, Math.round(gridW * map.height / map.width))
  const grid = new Uint16Array(gridW * gridH)
  const countryGrid = map.layers.borders && map.layers.provinces && regions.some(r => r.parent)
    ? new Uint16Array(grid.length) : undefined
  const labels: LabelLayout | undefined = borders.length ? { grid, width: gridW, regions, countryGrid } : undefined

  function prepare(ctx: Context, top: number) {
    ctx.resetTransform()
    ctx.clearRect(0, 0, width, rows + 2 * pad)
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, pad - top)
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = 'source-over'
  }

  // Reuse the vector outlines across all bands of a large export.
  const channels = routes.map(r => new Path2D(riverPath(r, 1, minStroke / 2)))
  const streams = routes.map(r => new Path2D(riverPath(r, .69, minStroke / 2)))
  function fillRivers(ctx: Context, paths: Path2D[], color: string) {
    ctx.fillStyle = color
    for (const path of paths) ctx.fill(path)
  }

  // Join all channels to the unmodified sea and lakes before computing shore contours.
  // Use the same smoothed paths for the cut and the inland ink, including edited bends.
  function cutChannels() {
    if (!ctx || !routes.length) return
    const dry = land.slice()
    for (let top = 0; top < height; top += rows) {
      prepare(ctx, top)
      fillRivers(ctx, channels, '#fff')
      const mask = ctx.getImageData(0, pad, width, Math.min(rows, height - top)).data
      for (let j = 3, i = top * width; j < mask.length; j += 4, i++) {
        if (mask[j] >= 128) dry[i] = 0
      }
    }
    return dry
  }

  function territoryMask(ctx: Context, top: number, strokes: AreaStroke[], area: Uint16Array) {
    if (!strokes.length) return
    prepare(ctx, top)
    const decode = new Map<number, number>()
    for (const stroke of strokes) {
      if (stroke.kind !== 'territory') continue
      const id = ids.get(stroke.region)
      if (stroke.region && !id) continue
      // Encode IDs rather than colors. Adjacent provinces may use the same paint.
      const key = ((id || 0) * 0x9e3779) & 0xffffff
      decode.set(key, id || 0)
      ctx.fillStyle = ctx.strokeStyle = '#' + key.toString(16).padStart(6, '0')
      areaPath(ctx, stroke, minStroke)
    }
    const data = ctx.getImageData(0, 0, width, rows + 2 * pad).data
    for (let i = 0; i < area.length; i++) {
      const k = i * 4
      if (data[k + 3] < 128 || !land[i + (top - pad) * width]) continue
      const code = data[k] * 65536 + data[k + 1] * 256 + data[k + 2]
      const id = decode.get(code) ?? area[i - 1]
      if (id) area[i] = id
    }
  }

  function territories(ctx: Context, top: number) {
    const area = new Uint16Array(width * (rows + 2 * pad))
    territoryMask(ctx, top, countries, area)
    territoryMask(ctx, top, districts, area)
    // Reuse the preview mask for precise clicks near borders. Keep only the coarse grid for tiled exports.
    if (labels && rows === height) labels.hitGrid = { width, grid: area.subarray(pad * width, (pad + height) * width) }
    for (let y = 0; y < gridH; y++) {
      const iy = Math.floor((y + .5) * height / gridH) - top
      if (iy < 0 || iy >= rows) continue
      for (let x = 0; x < gridW; x++) {
        grid[y * gridW + x] = area[(iy + pad) * width + Math.floor((x + .5) * width / gridW)]
        if (countryGrid) countryGrid[y * gridW + x] = owner[grid[y * gridW + x]]
      }
    }
    return area
  }

  function band(top: number) {
    if (!ctx) return
    let terrain: Uint8ClampedArray | undefined, riverPixels: Uint8ClampedArray | undefined
    const area = borders.length ? territories(ctx, top) : null
    if (soft) {
      prepare(ctx, top)
      for (const stroke of paints) {
        if (stroke.kind !== 'biome') continue
        ctx.globalCompositeOperation = stroke.biome ? 'source-over' : 'destination-out'
        ctx.fillStyle = ctx.strokeStyle = biomeColor(stroke.biome) ?? '#000'
        areaPath(ctx, stroke, minStroke)
      }
      soft.clearRect(0, 0, width, rows)
      soft.filter = 'blur(' + blur + 'px)'
      soft.drawImage(ctx.canvas, 0, -pad)
      terrain = soft.getImageData(0, 0, width, rows).data
    }
    if (routes.length) {
      prepare(ctx, top)
      fillRivers(ctx, channels, '#000')
      fillRivers(ctx, streams, '#fff')
      riverPixels = ctx.getImageData(0, pad, width, rows).data
    }
    return (pixels: Uint8ClampedArray, j: number, i: number, d: number, grain: number, estuary: number) => {
      if (land[i]) {
        if (terrain && terrain[j + 3]) {
          const strength = terrain[j + 3] / 255 * smooth((d - 1) / 8) * (map.style === 'paper' ? .72 : .94)
          for (let c = 0; c < 3; c++) pixels[j + c] += (terrain[j + c] + grain - pixels[j + c]) * strength
        }
        if (area) {
          const at = j / 4 + pad * width, id = area[at]
          if (id && d > 1) {
            const r = regions[id - 1]
            const x = at % width
            const province = isProvince(r)
            const external = map.layers.borders && (owner[area[at - border * width]] !== owner[id] ||
              owner[area[at + border * width]] !== owner[id] ||
              (x >= border && owner[area[at - border]] !== owner[id]) ||
              (x + border < width && owner[area[at + border]] !== owner[id]))
            const edge = external ? border : Math.max(1, Math.round(border / 2))
            const other = area[at - edge * width] !== id || area[at + edge * width] !== id ||
              (x >= edge && area[at - edge] !== id) || (x + edge < width && area[at + edge] !== id)
            const color = colors[id - 1]
            const strength = other ? (external ? .94 : .62) : theme ? .82 : province ? .48 : .59
            for (let c = 0; c < 3; c++) {
              const tone = other ? color[c] * .42 : color[c] + grain
              pixels[j + c] += (tone - pixels[j + c]) * strength
            }
          }
        }
      }
      if (land[i] && riverPixels && riverPixels[j + 3]) {
        const alpha = (1 - estuary) * riverPixels[j + 3] / 255
        const depth = riverPixels[j] / 255
        for (let c = 0; c < 3; c++) {
          const tone = banks[c] + (water[c] - banks[c]) * depth + grain * .4
          pixels[j + c] += (tone - pixels[j + c]) * alpha
        }
      }
    }
  }
  return { band, cutChannels, routes, labels, biomeGrid: forestBiomes(map, paints) }
}
