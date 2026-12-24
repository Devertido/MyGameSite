import type { SvgPen } from './mapVector.ts'

export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type ArtContext = Context | SvgPen

// The ring is centred at (50, 76) in this 100-unit icon. All renderers share these paths.
export const locationPin = [
  { d: 'M20 65C2 69 1 79 23 84C39 88 61 88 77 84C99 79 98 69 80 65C105 71 105 83 78 89C62 93 38 93 22 89C-5 83-5 71 20 65Z', fill: '#39393b' },
  { d: 'M34 76a16 4 0 1 0 32 0a16 4 0 1 0-32 0Z', fill: '#39393b' },
  { d: 'M50 75C45 68 28 41 28 30a22 22 0 1 1 44 0C72 41 55 68 50 75Z', fill: '#c12526' },
  { d: 'M38 29a12 12 0 1 0 24 0a12 12 0 1 0-24 0Z', fill: '#fff' },
]

export function drawLocationPin(pen: ArtContext, x: number, y: number, size: number) {
  pen.save()
  pen.translate(x - size / 2, y - size * .76)
  pen.scale(size / 100, size / 100)
  for (const { d, fill } of locationPin) shape(pen, d, fill)
  pen.restore()
}

export function drawStroke(ctx: Context, stroke: { size: number; points: number[] }, minStroke = 0) {
  const { points } = stroke
  ctx.lineWidth = Math.max(stroke.size, minStroke)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  if (points.length === 2) {
    ctx.arc(points[0], points[1], ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
}
export const inks = {
  atlas: {
    roof: '#9d3924', tile: '#e47f46', tileShade: '#6c3025', spire: '#344960', glint: '#7696a6',
    outline: '#41392b', stone: '#c8ae7e', slate: '#645f52', sun: '#e6d09c', snow: '#fff8e1',
    evergreen: '#204236', pine: '#46764a', needles: '#99ac54', road: '#8b4224', sand: '#f9dc99',
    river: '#265c69', water: '#75c2be',
  },
  paper: {
    roof: '#8f4927', tile: '#c98245', tileShade: '#663516', spire: '#775637', glint: '#bc9059',
    outline: '#5d3b24', stone: '#d2a971', slate: '#957046', sun: '#f2d8a4', snow: '#fff1cb',
    evergreen: '#544624', pine: '#897538', needles: '#ddbd72', road: '#864827', sand: '#fff0bf',
    river: '#5f6f63', water: '#abb5a0',
  },
  frost: {
    roof: '#7e4050', tile: '#cc7a67', tileShade: '#573647', spire: '#283e62', glint: '#80a8be',
    outline: '#28384c', stone: '#abc0c9', slate: '#536c80', sun: '#e0eaeb', snow: '#fff',
    evergreen: '#1a4050', pine: '#47757a', needles: '#c0d8d3', road: '#704029', sand: '#ffedd0',
    river: '#284669', water: '#8ad9ee',
  },
}
export type Ink = typeof inks.atlas

// Local coordinates keep the light on the same surfaces at every scale in both renderers.
export function wash(x1: number, y1: number, x2: number, y2: number, ...colors: [string, string, ...string[]]) {
  return { x1, y1, x2, y2, colors }
}
export type Paint = string | ReturnType<typeof wash>

// Reuse the same paths on the editor canvas and in the full-resolution export worker.
const paths = new Map<string, Path2D>()
export function shape(ctx: ArtContext, path: string, fill: Paint, line?: string, width = 1) {
  if ('path' in ctx) return ctx.path(path, fill, line, width)
  let cached = paths.get(path)
  if (!cached) {
    cached = new Path2D(path)
    if (path.length < 800 && paths.size < 1200) paths.set(path, cached)
  }
  if (fill) {
    if (typeof fill === 'string') ctx.fillStyle = fill
    else {
      const gradient = ctx.createLinearGradient(fill.x1, fill.y1, fill.x2, fill.y2)
      fill.colors.forEach((color, i) => gradient.addColorStop(i / (fill.colors.length - 1), color))
      ctx.fillStyle = gradient
    }
    ctx.fill(cached)
  }
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke(cached) }
}

export function ellipse(ctx: ArtContext, x: number, y: number, a: number, b: number, fill: string, line?: string, width = 1) {
  const arc = 'a' + a + ' ' + b + ' 0 1 0 '
  shape(ctx, 'M' + (x - a) + ' ' + y + arc + (2 * a) + ' 0' + arc + (-2 * a) + ' 0Z', fill, line, width)
}

export function inkText(ctx: ArtContext, value: string, x: number, y: number, maxWidth?: number) {
  if ('text' in ctx) return ctx.text(value, x, y, maxWidth)
  ctx.strokeText(value, x, y, maxWidth)
  ctx.fillText(value, x, y, maxWidth)
}
