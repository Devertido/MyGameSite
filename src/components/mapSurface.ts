import { mapFeatures, type MapFeature, type MapSize, type MapStyle, type Place, type WorldMap } from '../domain/cartographer.ts'
import { paintCoast } from '../domain/mapCoast.ts'
import { hasHeights, heightField, heightSize } from '../domain/mapHeight.ts'
import { paintHeightCoast, reliefPainter } from './mapRelief.ts'
import { drawGroundCover } from './mapGroundCover.ts'
import type { ForestTerrain } from './mapForests.ts'
import { drawFeature, drawParts } from './mapSymbols.ts'
import { placeCenterY, placeSize } from '../domain/mapPlaces.ts'
import { roadLayers, withBridges } from '../domain/mapRoads.ts'
import { drawLocationPin, drawStroke, inkText, type Context, type ArtContext } from './mapArt.ts'
import { landscape } from './mapLandscape.ts'
import { drawRegionLabels } from './mapHeraldry.ts'
import { drawOverlay } from './mapOverlay.ts'
import { mapLabels, visibleLabels } from '../domain/mapLabels.ts'
import { drawMapLabels } from './mapLettering.ts'
import { loadAssets } from './mapStamps.ts'


// Ocean, shallow water, ink, sand, grass and engraving.
export const palettes = {
  atlas: ['#16475a', '#56a5a2', '#54462d', '#f1d79a', '#a3ac68', '#fde4a7'],
  paper: ['#bf9e6d', '#e0c596', '#634226', '#fff1ca', '#e8d3a0', '#53371f'],
  frost: ['#283f62', '#6796b6', '#44576b', '#f9fcf2', '#bfd1cf', '#e2f6ff'],
} as const

// Stable, multi-scale noise in map coordinates. Export and preview share the same coastline.
export function mapTexture(map: MapSize, output?: MapSize) {
  const { width, height } = output ?? heightSize(map)
  // Cache the entire interactive preview. Use a fixed scratch space for full-size PNGs.
  const rows = output ? Math.min(height, Math.floor(2 ** 21 / width)) : height
  const unit = Math.min(width, height) / 1000
  let seed = 6173
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return seed / 2147483648
  }
  function noise(spacing: number, strength: number) {
    // Use the document dimensions so rounding the thumbnail cannot change the random seed sequence.
    const step = spacing * Math.min(map.width, map.height) / 1000
    const stepX = step * width / map.width, stepY = step * height / map.height
    const cols = Math.ceil(map.width / step) + 1
    const grid = new Float32Array(cols * (Math.ceil(map.height / step) + 1))
    for (let i = 0; i < grid.length; i++) grid[i] = random() * strength
    const columns = Int32Array.from({ length: width }, (_, x) => Math.floor(x / stepX))
    const fractions = Float64Array.from(columns, (col, x) => x / stepX - col)
    return (target: Int16Array, top: number) => {
      const end = Math.min(top + rows, height)
      for (let y = top; y < end; y++) {
        const row = Math.floor(y / stepY), fy = y / stepY - row
        const offset = (y - top) * width
        for (let x = 0; x < width; x++) {
          const i = row * cols + columns[x], fx = fractions[x]
          target[offset + x] += Math.round((grid[i] * (1 - fx) + grid[i + 1] * fx) * (1 - fy)
            + (grid[i + cols] * (1 - fx) + grid[i + cols + 1] * fx) * fy)
        }
      }
    }
  }
  function field(layers: number[][], grain = false) {
    // Displacements on an 8192-pixel map can exceed the signed 8-bit range.
    const values = new Int16Array(width * rows)
    const passes = layers.map(([spacing, amplitude]) => noise(spacing, amplitude))
    let cachedTop = -1
    return (top: number) => {
      if (cachedTop !== top) {
        values.fill(0)
        for (const add of passes) add(values, top)
        if (grain) for (let i = 0; i < values.length; i++) values[i] += Math.round(random() * 10)
        cachedTop = top
      }
      return values
    }
  }
  const warp = [[32, 12], [11, 7], [4, 4], [2, 2]].map(([spacing, strength]) => [spacing, strength * unit])
  const padding = warp.reduce((sum, [, amplitude]) => sum + Math.ceil(amplitude), 0)
  const light = field([[200, 20], [60, 13], [18, 8], [6, 5]], true)
  // Keep single clicks visible when a fine brush covers less than a pixel of the preview.
  const minStroke = output ? 0 : 2 * Math.max(map.width / width, map.height / height)
  return { width, height, unit, rows, padding, minStroke, light, dx: field(warp), dy: field(warp) }
}

function islands(ctx: Context, w: number, h: number) {
  ctx.save()
  ctx.scale(w / 1000, h / 620)
  const shapes = [
    'M110 250L157 226 134 206 182 191 189 152 238 121 256 145 274 128 249 89 324 68 306 110 371 103 411 65 459 92 448 130 406 160 423 190 489 171 524 213 484 229 532 274 519 304 490 289 459 344 438 331 416 364 375 367 353 407 307 398 288 435 246 402 256 356 189 322 211 294 174 271 123 295Z',
    'M560 344L596 300 637 326 651 296 615 259 627 207 663 201 686 173 715 185 728 149 781 143 799 185 773 211 817 216 873 167 844 251 872 297 832 342 781 339 794 382 758 403 736 369 725 413 675 457 656 416 615 424 604 386 567 400Z',
    'M420 473L469 430 499 453 529 438 553 485 528 529 461 549 411 522 387 543 347 508Z',
    'M794 486L843 440 905 454 887 489 921 520 847 544 833 518 772 525Z',
    'M518 99L554 60 603 79 620 147 586 130 572 166 549 119Z',
    'M80 175L119 125 143 136 108 186Z M108 350L140 325 153 375 121 416 94 403Z',
  ]
  for (const path of shapes) ctx.fill(new Path2D(path))
  for (const [x, y, r] of [[69,230,9],[160,135,10],[195,99,13],[390,407,13],[353,452,21],
    [461,396,12],[557,233,19],[597,204,10],[572,288,9],[682,99,18],[644,77,8],[927,315,17],
    [899,356,10],[944,379,12],[759,450,17],[618,502,28],[655,535,13],[559,554,8],[211,461,12]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill(new Path2D('M247 240L298 203 321 218 306 244 337 274 296 285 287 252Z M732 285L749 242 774 289 747 307Z'))
  ctx.restore()
}

// Two passes approximate distance to the nearest shore, including inland lakes.
function coastDistance(land: Uint8Array, w: number, distance = new Uint16Array(land.length)) {
  distance.fill(65535)
  for (const step of [1, -1]) {
    for (let i = step === 1 ? 0 : land.length - 1; i >= 0 && i < land.length; i += step) {
      const row = i - step * w, side = i - step
      const x = i % w
      const hasSide = x - step >= 0 && x - step < w
      const hasOther = x + step >= 0 && x + step < w
      if (hasSide) distance[i] = land[side] !== land[i] ? 0 : Math.min(distance[i], distance[side] + 3)
      if (row < 0 || row >= land.length) continue
      distance[i] = land[row] !== land[i] ? 0 : Math.min(distance[i], distance[row] + 3,
        hasSide ? distance[row - step] + 4 : 65535, hasOther ? distance[row + step] + 4 : 65535)
    }
  }
  return distance
}

function shoreColors(style: MapStyle, foamLines = true) {
  const [ocean, shallow, ink, beach, grass] = palettes[style].map(hex =>
    [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16)))
  const blend = (a: number[], b: number[], k: number) => a.map((c, i) => c + (b[i] - c) * k)
  return Array.from({ length: 512 }, (_, index) => {
    const d = (index % 256) / 2
    if (index >= 256) {
      if (d < 1.15) return ink
      return blend(grass, beach, Math.exp(-Math.max(0, d - 4) / 9))
    }
    const sea = blend(ocean, shallow, Math.exp(-d / 26))
    const foam = d < 2 ? .85 : Math.abs(d - 8) < .85 ? .45 : Math.abs(d - 15) < .7 ? .23 : 0
    return foamLines ? blend(sea, [255, 254, 225], foam) : sea
  })
}

export function renderTerrain(canvas: HTMLCanvasElement | OffscreenCanvas, map: WorldMap, texture: ReturnType<typeof mapTexture>, skipRiver?: number) {
  const { width, height, unit, rows, padding } = texture
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as Context
  ctx.save()
  ctx.scale(width / map.width, height / map.height)
  const fineSize = Math.min(map.width, map.height) / 30
  const land = new Uint8Array(width * height)
  let base = -1
  if (map.layers.land) {
    for (let i = map.cursor - 1; i >= 0; i--) {
      const edit = map.edits[i]
      if (edit.kind !== 'plain' && edit.kind !== 'coastline') continue
      if (edit.kind === 'plain') land.fill(1)
      else paintCoast(land, width, edit)
      base = i
      break
    }
  }
  let firstFine = base >= 0 && base + 1 < map.cursor ? base + 1 : -1
  if (map.layers.land && base < 0) {
    for (let i = 0; i < map.cursor; i++) {
      const edit = map.edits[i]
      if (edit.kind === 'islands') islands(ctx, map.width, map.height)
      if (edit.kind === 'heightmap' && edit.coast && firstFine < 0) firstFine = i
      if (edit.kind === 'land' || edit.kind === 'water') {
        if (edit.size < fineSize) {
          if (firstFine === -1) firstFine = i
          continue
        }
        ctx.globalCompositeOperation = edit.kind === 'land' ? 'source-over' : 'destination-out'
        drawStroke(ctx, edit)
      }
    }
  }
  ctx.restore()
  // Include neighbouring rows so a displaced coastline crosses bands without seams.
  if (map.layers.land && base < 0 && map.cursor) for (let top = 0; top < height; top += rows) {
    const from = Math.max(0, top - padding), end = Math.min(height, top + rows)
    const pixels = ctx.getImageData(0, from, width, Math.min(height, end + padding) - from).data
    const dx = texture.dx(top), dy = texture.dy(top)
    for (let y = top; y < end; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y - top) * width + x
        const u = Math.min(width - 1, Math.max(0, x + dx[i]))
        const v = Math.min(height - 1, Math.max(0, y + dy[i]))
        land[y * width + x] = pixels[((v - from) * width + u) * 4 + 3] > 127 ? 1 : 0
      }
    }
  }
  // Narrow strokes need exact positions. Keep the natural edge distortion on broad strokes only.
  if (firstFine !== -1) {
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    ctx.scale(width / map.width, height / map.height)
    for (let i = firstFine; i < map.cursor; i++) {
      const edit = map.edits[i]
      if (edit.kind === 'heightmap' && edit.coast) paintHeightCoast(ctx, map, edit.coast)
      if (edit.kind !== 'land' && edit.kind !== 'water') continue
      ctx.globalCompositeOperation = base >= 0 || edit.size < fineSize ? 'source-over' : 'destination-out'
      ctx.fillStyle = ctx.strokeStyle = edit.kind === 'land' ? 'white' : 'black'
      drawStroke(ctx, edit, texture.minStroke)
    }
    ctx.restore()
    for (let top = 0; top < height; top += rows) {
      const details = ctx.getImageData(0, top, width, Math.min(rows, height - top)).data
      for (let i = 0; i < details.length; i += 4) {
        if (details[i + 3] > 127) land[top * width + i / 4] = details[i] > 127 ? 1 : 0
      }
    }
  }
  const rivers = mapFeatures(map).filter(f => f.kind === 'river' && f.id !== skipRiver)
  // Hiding the relief tint must not move the rivers or their bridges.
  const heights = hasHeights(map) ? heightField(map) : undefined
  const ground = landscape(map, texture, land, rivers, heights)
  const relief = reliefPainter(map, width, height, heights)
  const colors = shoreColors(map.style)
  const streamColors = rivers.length ? shoreColors(map.style, false) : colors
  const distanceScale = 2 / (3 * unit)
  const distance = (map.layers.coast || rivers.length) && land.includes(1) ? coastDistance(land, width) : null
  const dry = distance && ground.cutChannels()
  // Keep the original distance for the inland style. Reuse the large distance buffer
  // for the continuous shoreline shared by the ocean, lakes and river mouths.
  let inland: Uint8Array | undefined
  if (distance && dry && map.layers.coast) {
    inland = new Uint8Array(land.length)
    for (let i = 0; i < land.length; i++) inland[i] = Math.min(255, Math.round(distance[i] * distanceScale))
    coastDistance(dry, width, distance)
  }
  const image = ctx.createImageData(width, rows)
  const pixels = image.data
  // The first stretch matches the water brush exactly. Fade to inland ink over
  // the next few widths of a typical channel, measured in map units.
  const estuary = Array.from({ length: 256 }, (_, index) => {
    const t = Math.min(1, Math.max(0, (66 - index / 2) / 45))
    return t * t * (3 - 2 * t)
  })
  for (let top = 0; top < height; top += rows) {
    const count = Math.min(rows, height - top) * width
    const compose = ground.band(top)
    const light = texture.light(top)
    for (let k = 0; k < count; k++) {
      const i = top * width + k
      const d = distance ? Math.min(255, Math.round(distance[i] * distanceScale)) : 255
      const shore = land[i] && inland ? inland[i] : d
      const c = colors[land[i] * 256 + (map.layers.coast ? shore : 255)]
      const grain = light[k] * (land[i] ? 1.3 : .82)
      const j = k * 4
      pixels[j] = c[0] + grain
      pixels[j + 1] = c[1] + grain
      pixels[j + 2] = c[2] + grain * .8
      pixels[j + 3] = land[i] || map.layers.ocean ? 255 : 0
      const channel = land[i] === 1 && dry?.[i] === 0
      const mix = channel || d < shore ? estuary[shore] : 0
      // Inside the channel switch from the finished inland river to open water.
      // Outside it, tint the ground first so biomes can follow the new banks.
      if (compose && channel) compose(pixels, j, i, shore / 2, grain, 0)
      if (mix) {
        // Ocean foam from both banks would cover the entire width of a narrow outlet.
        const bank = channel ? streamColors[d] : colors[256 + d]
        const noise = channel ? light[k] * .82 : grain
        for (let component = 0; component < 3; component++) {
          const value = bank[component] + noise * (component === 2 ? .8 : 1)
          pixels[j + component] += (value - pixels[j + component]) * mix
        }
      }
      if (compose && !channel) compose(pixels, j, i, (shore + (d - shore) * mix) / 2, grain, mix)
      if (relief && land[i] && !channel && d > 2) relief(pixels, j, i)
    }
    ctx.putImageData(image, 0, top)
  }
  ctx.scale(width / map.width, height / map.height)
  const terrain = { width, height, land, heights, dry: dry || land, labels: ground.labels, routes: ground.routes, biomeGrid: ground.biomeGrid }
  return terrain
}

function drawGrid(ctx: Context, map: WorldMap) {
  const step = 100
  ctx.strokeStyle = '#f5ecd955'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = step; x < map.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, map.height) }
  for (let y = step; y < map.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(map.width, y) }
  ctx.stroke()
}

export function drawPlaces(pen: ArtContext, map: WorldMap, places: Place[], images?: Map<string, ImageBitmap>) {
  if (!map.layers.places) return
  const ctx = 'metrics' in pen ? pen.metrics : pen
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const place of places) {
    const { x, y, name, stamp } = place
    const size = placeSize(map, place)
    if (place.parts) drawParts(pen, place.parts, x, y, size, map.style, images)
    else if (stamp) drawFeature(pen, { id: 0, kind: 'stamp', stamp, points: [x, y], size }, map.style, images)
    else drawLocationPin(pen, x, y, size)
    const font = Math.max(9, size * (stamp || place.parts ? .27 : .48))
    ctx.font = 'bold ' + font + 'px Georgia, serif'
    ctx.lineWidth = font * .18
    ctx.strokeStyle = '#fff0c8'
    ctx.fillStyle = '#392618'
    const limit = Math.max(1, map.width - font * .5)
    const margin = Math.min(map.width / 2, (Math.min(ctx.measureText(name).width, limit) + font * .5) / 2)
    const labelX = Math.max(margin, Math.min(x, map.width - margin))
    const gap = size * .52 + font * .65
    const cy = placeCenterY(place, size)
    const labelY = cy > gap + font * .6 ? cy - gap : Math.min(map.height - font * .6, cy + gap)
    inkText(pen, name, labelX, labelY, limit)
  }
  ctx.restore()
}

export function drawObjects(ctx: Context, features: MapFeature[], map: WorldMap, images: Map<string, ImageBitmap> | undefined, terrain: ForestTerrain) {
  const forests = features.filter(f => f.kind === 'forest')
  // Composite the whole canopy once, so overlapping trees never conceal a border.
  if (forests.length && map.political && map.layers.borders) {
    const { width, height } = ctx.canvas
    const band = Math.min(height, 1024)
    const buffer = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width, band)
    buffer.width = width
    buffer.height = band
    const forest = buffer.getContext('2d') as Context
    const { a, d } = ctx.getTransform()
    ctx.save()
    ctx.resetTransform()
    ctx.globalAlpha = .5
    for (let top = 0; top < height; top += band) {
      forest.resetTransform()
      forest.clearRect(0, 0, width, band)
      forest.setTransform(a, 0, 0, d, 0, -top)
      for (const f of forests) drawFeature(forest, f, map.style, images, terrain)
      ctx.drawImage(buffer, 0, top)
    }
    ctx.restore()
  } else for (const f of forests) drawFeature(ctx, f, map.style, images, terrain)
  for (const f of roadLayers(features)) if (f.kind !== 'river' && f.kind !== 'forest') drawFeature(ctx, f, map.style, images, terrain)
}

export async function mapPng(canvas: HTMLCanvasElement | OffscreenCanvas, map: WorldMap, places: Place[], size: MapSize, terrainOnly = false) {
  const ground = renderTerrain(canvas, map, mapTexture(map, size))
  const { labels, routes } = ground
  if (!terrainOnly) {
    const ctx = canvas.getContext('2d') as Context
    drawGroundCover(ctx, map, ground)
    if (map.layers.grid) drawGrid(ctx, map)
    const assets = await loadAssets(map.assets)
    try {
      const terrain = { width: map.width, height: map.height, water: ground }
      drawObjects(ctx, withBridges(map, mapFeatures(map), ground), map, assets, terrain)
      drawRegionLabels(ctx, map, labels, assets)
      drawMapLabels(ctx, map, visibleLabels(mapLabels(map)), routes)
      drawOverlay(ctx, map)
      drawPlaces(ctx, map, places, assets)
    } finally { assets.forEach(bitmap => bitmap.close()) }
  }
  if ('convertToBlob' in canvas) return canvas.convertToBlob()
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject()))
}
