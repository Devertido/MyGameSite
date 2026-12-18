import { clamp, type MapFeature, type MapPoint, type MapSize } from '../domain/cartographer.ts'
import type { MapLabel } from '../domain/mapLabels.ts'
import { riverLettering } from '../domain/mapRiverNames.ts'
import { inkText, shape, type ArtContext } from './mapArt.ts'

const lettering = {
  plain:    ['bold',        '#382b1c', '#fff1cc'],
  city:     ['bold',        '#561f15', '#fff2ce'],
  river:    ['italic bold', '#104768', '#dffbf7'],
  mountain: ['bold',        '#492e1a', '#ffedc4'],
  sea:      ['italic bold', '#e5f9ff', '#123951'],
  forest:   ['italic bold', '#123d24', '#f4f4c9'],
} as const

type Bounds = MapPoint & { angle: number; width: number; height: number }
export type LabelBox = Bounds & { label: MapLabel; glyphs?: Bounds[] }

const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function drawRiverName(pen: ArtContext, map: MapSize, route: MapFeature, label: MapLabel, selected: boolean): LabelBox | undefined {
  const ctx = 'metrics' in pen ? pen.metrics : pen
  const chars = Array.from(letters.segment(label.name), item => item.segment)
  const widths = chars.map(c => ctx.measureText(c).width + label.size * .045)
  const layout = riverLettering(map, route, label.river!, label.size, widths)
  if (!layout) return
  const { x, y, glyphs, scale } = layout
  const size = label.size * scale
  ctx.save()
  ctx.font = lettering.river[0] + ' ' + size + 'px Georgia, serif'
  ctx.lineWidth = size * .16
  ctx.strokeStyle = lettering.river[2]
  ctx.fillStyle = lettering.river[1]
  if ('metrics' in pen) {
    pen.curvedText(chars, glyphs)
  } else {
    // Draw every halo first, so a later letter never paints over its neighbour.
    for (const method of ['strokeText', 'fillText'] as const) {
      glyphs.forEach((g, i) => {
        pen.save()
        pen.translate(g.x, g.y)
        pen.rotate(g.angle)
        pen[method](chars[i], 0, 0)
        pen.restore()
      })
    }
  }
  if (selected && glyphs.length) {
    const underline = glyphs.map(g => (g.x - Math.sin(g.angle) * size * .68) + ' ' + (g.y + Math.cos(g.angle) * size * .68))
    const line = 'M' + underline.join('L')
    shape(pen, line, '', '#372613', size * .08)
    ctx.setLineDash([size * .22, size * .15])
    shape(pen, line, '', '#ffe6a4', size * .06)
  }
  ctx.restore()
  return { x, y, glyphs, label, angle: 0, width: widths.reduce((n, w) => n + w, 0) * scale, height: size * 1.35 }
}

// Use the same rotated bounds for edge fitting, hit testing and full-resolution export.
export function drawMapLabels(pen: ArtContext, map: MapSize, labels: MapLabel[], routes: MapFeature[] = [], selected?: string) {
  const ctx = 'metrics' in pen ? pen.metrics : pen
  const boxes: LabelBox[] = []
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const label of labels) {
    const { style, size, name } = label
    const [weight, color, outline] = lettering[style]
    const wide = style === 'sea' || style === 'mountain'
    const text = wide ? name.toUpperCase() : name
    ctx.font = weight + ' ' + size + 'px Georgia, serif'
    if ('letterSpacing' in ctx) ctx.letterSpacing = (wide ? size * .1 : 0) + 'px'
    if (label.river) {
      const route = routes.find(r => r.id === label.river!.id)
      if (!route) continue
      const box = drawRiverName(pen, map, route, label, label.key === selected)
      if (box) {
        boxes.push(box)
        continue
      }
    }
    const angle = label.rotation * Math.PI / 180
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle))
    const lines = style === 'sea' ? text.split(/\r?\n/) : [text]
    const spacing = size * 1.2
    const width = Math.max(size, ...lines.map(line => ctx.measureText(line).width + size * .52))
    const height = size * 1.35 + spacing * (lines.length - 1)
    const spanX = width * cos + height * sin, spanY = width * sin + height * cos
    const scale = Math.min(1, map.width / spanX, map.height / spanY)
    const dx = spanX * scale / 2, dy = spanY * scale / 2
    const x = clamp(label.x, dx, map.width - dx), y = clamp(label.y, dy, map.height - dy)
    boxes.push({ x, y, label, angle, width: width * scale, height: height * scale })
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(scale, scale)
    ctx.lineWidth = size * .17
    ctx.strokeStyle = outline
    ctx.fillStyle = color
    lines.forEach((line, index) => inkText(pen, line, 0, (index - (lines.length - 1) / 2) * spacing))
    if (label.key === selected) {
      const rect = 'M' + (-width / 2) + ' ' + (-height / 2) + 'h' + width + 'v' + height + 'h' + (-width) + 'Z'
      shape(pen, rect, '', '#372613', size * .06)
      ctx.setLineDash([size * .22, size * .15])
      shape(pen, rect, '', '#ffe6a4', size * .06)
    }
    ctx.restore()
  }
  ctx.restore()
  return boxes
}

export function hitLabel(boxes: LabelBox[], point: MapPoint, tolerance: number) {
  function contains(box: Bounds) {
    const x = point.x - box.x, y = point.y - box.y
    const cos = Math.cos(box.angle), sin = Math.sin(box.angle)
    return Math.abs(x * cos + y * sin) <= box.width / 2 + tolerance &&
      Math.abs(y * cos - x * sin) <= box.height / 2 + tolerance
  }
  return boxes.findLast(box => box.glyphs ? box.glyphs.some(contains) : contains(box))
}
