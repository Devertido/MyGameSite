import { clamp, type MapPoint, type MapSize } from '../domain/cartographer.ts'
import type { MapLabel } from '../domain/mapLabels.ts'
import { inkText, shape, type ArtContext } from './mapArt.ts'

const lettering = {
  plain:    ['bold',        '#382b1c', '#fff1cc'],
  city:     ['bold',        '#561f15', '#fff2ce'],
  river:    ['italic bold', '#104768', '#dffbf7'],
  mountain: ['bold',        '#492e1a', '#ffedc4'],
  sea:      ['italic bold', '#e5f9ff', '#123951'],
  forest:   ['italic bold', '#123d24', '#f4f4c9'],
} as const

export type LabelBox = MapPoint & { label: MapLabel; angle: number; width: number; height: number }

// Use the same rotated bounds for edge fitting, hit testing and full-resolution export.
export function drawMapLabels(pen: ArtContext, map: MapSize, labels: MapLabel[], selected?: string) {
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
    const angle = label.rotation * Math.PI / 180
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle))
    const width = Math.max(size, ctx.measureText(text).width + size * .52)
    const height = size * 1.35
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
    inkText(pen, text, 0, 0)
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
  return boxes.findLast(box => {
    const x = point.x - box.x, y = point.y - box.y
    const cos = Math.cos(box.angle), sin = Math.sin(box.angle)
    return Math.abs(x * cos + y * sin) <= box.width / 2 + tolerance &&
      Math.abs(y * cos - x * sin) <= box.height / 2 + tolerance
  })
}
