import { hasHeights, heightCoast, heightField, plainLevel, type HeightField } from '../domain/mapHeight.ts'
import type { MapSize, WorldMap } from '../domain/cartographer.ts'
import type { Context } from './mapArt.ts'

// Apply only pixels that crossed sea level, preserving the original full-resolution shore elsewhere.
export function paintHeightCoast(ctx: Context, map: MapSize, coast: string) {
  const { width, height, changes } = heightCoast(map, coast)
  const canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width, height)
  canvas.width = width
  canvas.height = height
  const mask = canvas.getContext('2d') as Context
  const image = mask.createImageData(width, height)
  for (let i = 0; i < changes.length; i++) {
    if (!changes[i]) continue
    image.data[i * 4] = changes[i] === 1 ? 255 : 0
    image.data[i * 4 + 3] = 255
  }
  mask.putImageData(image, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(canvas, 0, 0, map.width, map.height)
  ctx.restore()
}

const stops = [
  [0, 27, 69, 87], [1, 84, 145, 118], [15, 143, 172, 103], [40, 211, 202, 125],
  [75, 223, 174, 96], [120, 181, 112, 67], [165, 130, 90, 75], [210, 188, 179, 163], [255, 251, 250, 240],
]
const palette = Array.from({ length: 256 }, (_, v) => {
  const n = Math.max(1, stops.findIndex(s => s[0] >= v))
  const a = stops[n - 1], b = stops[n]
  const f = (v - a[0]) / (b[0] - a[0])
  return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * f)
})

// North-west light; ignore water samples so a flat shoreline does not look like a cliff.
function shade(field: HeightField, i: number, x: number) {
  const { width, levels: h } = field
  const v = h[i]
  const dx = (x + 1 < width && h[i + 1] || v) - (x && h[i - 1] || v)
  const dy = (h[i + width] || v) - (h[i - width] || v)
  return (dx + dy) * 52 / Math.sqrt(16 + dx * dx + dy * dy)
}

type Bounds = { left: number; top: number; right: number; bottom: number }
export function drawHeights(ctx: CanvasRenderingContext2D, field: HeightField, grey: boolean, contours: boolean, rect?: Bounds) {
  const { width, height, levels } = field
  const left = rect ? Math.max(0, rect.left - 1) : 0
  const top = rect ? Math.max(0, rect.top - 1) : 0
  const right = rect ? Math.min(width, rect.right + 2) : width
  const bottom = rect ? Math.min(height, rect.bottom + 2) : height
  if (right <= left || bottom <= top) return
  const image = ctx.createImageData(right - left, bottom - top)
  const data = image.data
  let j = 0
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = y * width + x, value = levels[i]
      const color = palette[value]
      let light = grey || !value ? 0 : shade(field, i, x)
      if (!grey && value) {
        const a = x ? levels[i - 1] : value, b = y ? levels[i - width] : value
        if (!a || !b) light += 36
        else if (contours && (Math.floor(value / 25) !== Math.floor(a / 25) ||
          Math.floor(value / 25) !== Math.floor(b / 25))) light -= 48
      }
      data[j++] = grey ? value : color[0] + light
      data[j++] = grey ? value : color[1] + light
      data[j++] = grey ? value : color[2] + light
      data[j++] = 255
    }
  }
  ctx.putImageData(image, left, top)
}

// Interpolate between neighbouring samples for exports larger than the edit grid.
function axis(source: number, size: number, stride: number) {
  return Array.from({ length: size }, (_, i) => {
    const position = Math.max(0, Math.min(source - 1, (i + .5) * source / size - .5))
    const a = Math.floor(position)
    return { a: a * stride, b: Math.min(source - 1, a + 1) * stride, fraction: position - a }
  })
}

export function reliefPainter(map: WorldMap, width: number, height: number, shared?: HeightField) {
  if (!map.layers.relief || !map.layers.land || (!shared && !hasHeights(map))) return
  const field = shared ?? heightField(map)
  const levels = field.levels
  const light = new Int8Array(levels.length)
  for (let i = 0; i < light.length; i++) light[i] = shade(field, i, i % field.width)
  function paint(pixels: Uint8ClampedArray, j: number, value: number, lighting: number) {
    if (value === plainLevel && !lighting) return
    const tint = map.political ? 0 : Math.min(.72, Math.abs(value - plainLevel) / 110)
    const shadow = lighting * (map.political ? .38 : .84)
    const color = palette[value]
    for (let c = 0; c < 3; c++) pixels[j + c] += (color[c] - pixels[j + c]) * tint + shadow
  }
  if (field.width === width && field.height === height) {
    return (pixels: Uint8ClampedArray, j: number, i: number) => paint(pixels, j, levels[i], light[i])
  }
  const columns = axis(field.width, width, 1), rows = axis(field.height, height, field.width)
  function interpolate(values: Uint8Array | Int8Array, x: typeof columns[number], y: typeof rows[number]) {
    const top = values[y.a + x.a] * (1 - x.fraction) + values[y.a + x.b] * x.fraction
    const bottom = values[y.b + x.a] * (1 - x.fraction) + values[y.b + x.b] * x.fraction
    return top * (1 - y.fraction) + bottom * y.fraction
  }
  return (pixels: Uint8ClampedArray, j: number, i: number) => {
    const x = columns[i % width], y = rows[Math.floor(i / width)]
    paint(pixels, j, Math.round(interpolate(levels, x, y)), interpolate(light, x, y))
  }
}
