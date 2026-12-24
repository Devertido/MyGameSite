import { ellipse, shape, type ArtContext, type Ink, type Paint } from '../mapArt.ts'
import type { TowerRoof } from '../../domain/mapCatalog.ts'

// Plates occupy 100 × 100 units. Reusable motifs are anchored at the foot of the object.
export function createPen(ctx: ArtContext, ink: Ink) {
  const { outline, snow, stone, slate, sun, sand, tile, roof, pine, evergreen, needles, river, water } = ink
  const p = (d: string, fill: Paint, width = 1.7) => shape(ctx, d, fill, outline, width)
  const f = (d: string, fill: Paint) => shape(ctx, d, fill)
  const l = (d: string, width = 1.1, color = outline) => shape(ctx, d, '', color, width)
  const o = (x: number, y: number, a: number, b: number, fill: string, width = 0) =>
    ellipse(ctx, x, y, a, b, fill, width ? outline : '', width)
  function at(x: number, y: number, scale: number, draw: () => void, degrees = 0, height = scale) {
    ctx.save()
    ctx.translate(x, y)
    if (degrees) ctx.rotate(degrees * Math.PI / 180)
    ctx.scale(scale, height)
    draw()
    ctx.restore()
  }
  function shade(x = 50, y = 82, rx = 40) {
    o(x, y, rx, 5, '#34261936')
    o(x - 2, y, rx * .72, 2.6, '#34261945')
  }
  function meadow() {
    f('M5 78Q12 67 28 67L73 62L92 76L96 81L82 84L85 88L61 88L48 92L26 88L9 85L17 82Z', pine)
    f('M7 77L26 69L76 67L86 75L65 79L41 78L53 81L17 83Z', needles)
    l('M7 77l14-6M11 85l18 3M38 90l9 1 11-2M76 88l9-1M87 83l8-3', 1.3)
    l('M19 81l4-1m5 5 10 1m22 0 7-2m10-5 5 1', 1.4, sand)
  }
  function tuft(x: number, y: number, size = 1) {
    at(x, y, size, () => {
      p('M-12 0Q-14-7-9-6Q-7-13-3-9Q2-17 5-8Q12-10 10-5Q15-5 13-1L4-2L-1 1Z', evergreen, 1.3)
      f('M-11-2Q-12-7-8-5Q-6-11-3-7Q3-14 4-6L1-7L-3-3Z', needles)
    })
  }
  function rock(x: number, y: number, s = 1) {
    at(x, y, s, () => {
      p('M-9-2L-5-9L2-11L9-5L10 0L-3 1Z', slate, 1.3)
      f('M-8-2L-5-8L2-10L0-5L-4 0Z', stone)
      l('M-5-7l5-2', 1.6, sun)
    })
  }
  function pennant(x: number, y: number, s = 1) {
    at(x, y, s, () => {
      l('M0 0V-22', 1.8)
      p('M0-20C8-24 12-15 21-19L16-14L20-10Q14-8 9-11Q5-14 0-12Z', roof, 1.4)
      l('M2-19Q6-20 11-16', 1.7, tile)
      o(0, -22, 1.8, 1.8, sand, 1)
    })
  }
  function ripples() {
    f('M5 74Q23 66 48 70L86 70L95 76L76 80L87 83L63 85L57 91L28 88L32 84L7 82L15 78Z', water)
    l('M5 76l10-1M8 82l17 1m9 5 18 2M66 86l13-2M83 80l11-3M16 71l6-2', 1.7, river)
    l('M15 77q7 3 15 0m3 6 8 1m11-6q10 3 19-1m-7 5 8-1m5-6 10 1', 2, snow)
    l('M26 80l11 1m6 5 14-1m18-6 6-1', 1, river)
  }
  return { ...ink, p, f, l, o, at, shade, meadow, tuft, rock, pennant, ripples }
}
export type Pen = ReturnType<typeof createPen>
export type Plate = (pen: Pen, index: number, roof?: TowerRoof) => void
