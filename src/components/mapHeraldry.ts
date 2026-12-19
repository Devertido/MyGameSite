import { clamp, isStamp, mapFeatures, mapPlaces, regionLabelPositions, type MapPoint, type MapSize, type WorldMap } from '../domain/cartographer.ts'
import { isProvince, type Emblem, type Region } from '../domain/mapCatalog.ts'
import { shape, type ArtContext, type Context } from './mapArt.ts'
import { regionAxes } from './mapRegionAxes.ts'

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

type RegionGrid = { grid: Uint16Array; width: number }
export type LabelLayout = RegionGrid & { regions: Region[]; hitGrid?: RegionGrid; countryGrid?: Uint16Array }

export function regionAt(layout: LabelLayout | undefined, map: MapSize, p: MapPoint) {
  if (!layout || p.x < 0 || p.y < 0 || p.x > map.width || p.y > map.height) return
  const { grid, width } = layout.hitGrid ?? layout
  const height = grid.length / width
  const x = Math.min(width - 1, Math.floor(p.x / map.width * width))
  const y = Math.min(height - 1, Math.floor(p.y / map.height * height))
  return layout.regions[grid[y * width + x] - 1]
}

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

export type RegionBox = MapPoint & { region: Region; width: number; size: number; fixed: boolean; angle: number; bend: number }

function regionFont(region: Region, size: number) {
  return (isProvince(region) ? 'italic ' : '') + 'bold ' + size + 'px Georgia, serif'
}

export function regionPosition(map: MapSize, { width, size, region, angle, bend }: Omit<RegionBox, 'x' | 'y' | 'fixed'>, p: MapPoint) {
  const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle))
  const hidden = region.showShield === false
  const depth = Math.abs(bend) + size * (hidden ? .65 : 1.65)
  const margin = Math.max(width / 2 * cos + depth * sin + size * .1, size * .85)
  const vertical = Math.max(size * (hidden ? .7 : 1.55), width / 2 * sin + depth * cos)
  return {
    x: clamp(Math.round(p.x), Math.ceil(margin), Math.floor(map.width - margin)),
    y: clamp(Math.round(p.y), Math.ceil(vertical), Math.floor(map.height - vertical)),
  }
}

// Compute sizes once per layout. A drag updates just the anchor, never the land grid.
export function regionBoxes(ctx: Context, map: WorldMap, layout?: LabelLayout): RegionBox[] {
  if (!layout) return []
  const positions = regionLabelPositions(map)
  const axes = regionAxes(map, layout)
  // Prefer uncovered land so the national title doesn't run through a provincial title.
  // Fall back to the union of provinces for a fully subdivided country.
  const national = layout.countryGrid && { ...layout, grid: layout.countryGrid, countryGrid: undefined }
  const centers = layoutRegions(map, layout)
  const exposed = new Set(centers.map(c => c.region.key))
  const covered = national ? layoutRegions(map, national).filter(c => !isProvince(c.region) && !exposed.has(c.region.key)) : []
  const placed = [...covered, ...centers]
  const unit = Math.min(map.width, map.height) / 1000
  ctx.save()
  const boxes = placed.map(({ region, x, y, radius }) => {
    const auto = Math.min(isProvince(region) ? 23 : 31, Math.max(14, radius / unit * .46)) * unit
    const country = !exposed.has(region.key) && national
    const axis = (country ? regionAxes(map, country) : axes).get(layout.regions.indexOf(region) + 1)!
    // Short, widely spaced names can obscure the new colours, totals and trade routes.
    const compact = map.theme && region.labelSpan === undefined && region.labelAngle === undefined && region.labelBend === undefined
    const angle = (region.labelAngle ?? (compact ? 0 : axis.angle)) * Math.PI / 180
    const curve = (region.labelBend ?? (compact ? 0 : axis.bend)) / 100
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle))
    const fixed = positions.get(region.key)
    const anchor = fixed ?? (!compact && regionAt({ ...(country || layout), hitGrid: undefined }, map, axis)?.key === region.key ? axis : { x, y })
    const roomX = fixed ? 2 * Math.min(fixed.x, map.width - fixed.x) : map.width
    const roomY = fixed ? 2 * Math.min(fixed.y, map.height - fixed.y) : map.height
    const width = Math.max(1, Math.min(axis.length * (region.labelSpan ?? 82) / 100,
      Math.max(1, roomX - auto * .3) / (cos + 2 * Math.abs(curve) * sin || 1e-6),
      Math.max(1, roomY - auto * .3) / (sin + 2 * Math.abs(curve) * cos || 1e-6)))
    ctx.font = regionFont(region, auto)
    const size = region.fontSize ? Math.min(region.fontSize, 100 * unit)
      : Math.min(auto, Math.max(4, auto * width / Math.max(ctx.measureText(region.name).width, 1)))
    ctx.font = regionFont(region, size)
    const span = compact ? Math.min(width, ctx.measureText(region.name).width * 1.12) : width
    const box = { region, size, width: Math.max(1, span), angle, bend: width * curve }
    const offset = !fixed && country ? -Math.min(size * 1.8, radius * .45)
      : !fixed && national && region.parent && !exposed.has(region.parent) ? Math.min(size, radius * .35) : 0
    return { ...box, fixed: !!fixed, ...regionPosition(map, box,
      { x: anchor.x - Math.sin(angle) * offset, y: anchor.y + Math.cos(angle) * offset }) }
  })
  ctx.restore()
  return boxes
}

export function hitRegion(boxes: RegionBox[], p: MapPoint, tolerance: number) {
  return boxes.findLast(({ x, y, width, size, region, angle, bend }) => {
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const dx = (p.x - x) * cos + (p.y - y) * sin, dy = (p.y - y) * cos - (p.x - x) * sin
    const icon = region.showShield !== false
    const baseline = (icon ? size * .95 : 0) + bend * (2 * dx / width) ** 2
    return (Math.abs(dx) <= width / 2 + tolerance && Math.abs(dy - baseline) <= size * .68 + tolerance) ||
      (icon && Math.abs(dx) <= size * .95 + tolerance && Math.abs(dy + .51 * size) <= size * .95 + tolerance)
  })
}

export function drawRegionLabels(pen: ArtContext, map: WorldMap, layout?: LabelLayout, images?: Map<string, ImageBitmap>) {
  paintRegions(pen, regionBoxes('metrics' in pen ? pen.metrics : pen, map, layout), undefined, images)
}

function drawEmblem(pen: ArtContext, region: Region, x: number, y: number, size: number, images?: Map<string, ImageBitmap>) {
  const id = region.organization
  if (id && 'image' in pen && pen.assets.some(asset => asset.id === id)) {
    pen.save()
    pen.translate(x, y)
    pen.scale(size / 98, size / 98)
    pen.image(id)
    pen.restore()
    return
  }
  const image = id && images?.get(id)
  if (image && image.width && 'drawImage' in pen) {
    const scale = size / Math.max(image.width, image.height)
    const w = image.width * scale, h = image.height * scale
    pen.drawImage(image, x - w / 2, y - h / 2, w, h)
  } else drawShield(pen, region, x, y, size)
}

const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
export function paintRegions(pen: ArtContext, boxes: RegionBox[], moving?: RegionBox, images?: Map<string, ImageBitmap>) {
  const ctx = 'metrics' in pen ? pen.metrics : pen
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const box of boxes) {
    const { region, size, width, angle, bend, x: cx, y: cy } = moving?.region.key === box.region.key ? moving : box
    ctx.font = regionFont(region, size)
    const shield = region.showShield !== false
    const cos = Math.cos(angle), sin = Math.sin(angle)
    if (shield) drawEmblem(pen, region, cx + sin * size * .51, cy - cos * size * .51, size * 1.75, images)
    ctx.lineWidth = size / 5
    ctx.strokeStyle = '#312012'
    ctx.fillStyle = '#fff4c9'
    const chars = Array.from(letters.segment(region.name), part => part.segment)
    const widths = chars.map(c => ctx.measureText(c).width)
    const natural = widths.reduce((sum, w) => sum + w, 0)
    const scale = Math.min(1, width / Math.max(1, natural))
    const gap = (width - natural * scale) / Math.max(1, chars.length - 1)
    let cursor = -width / 2
    const glyphs = widths.map(w => {
      const u = chars.length === 1 ? 0 : cursor + w * scale / 2
      cursor += w * scale + gap
      const v = (shield ? .95 * size : 0) + bend * (2 * u / width) ** 2
      return { x: cx + u * cos - v * sin, y: cy + u * sin + v * cos, angle: angle + Math.atan(8 * u * bend / (width * width)) }
    })
    if ('metrics' in pen) pen.curvedText(chars, glyphs, scale)
    else for (const method of ['strokeText', 'fillText'] as const) glyphs.forEach((g, i) => {
      ctx.save()
      ctx.translate(g.x, g.y)
      ctx.rotate(g.angle)
      ctx.scale(scale, 1)
      ctx[method](chars[i], 0, 0)
      ctx.restore()
    })
  }
  ctx.restore()
}
