import { placeCenterY, placeSize } from '../domain/mapPlaces.ts'
import type { MapView } from '../domain/mapHistory.ts'
import { ellipse, inkText, shape, type ArtContext } from './mapArt.ts'

// Paths and labels are shared by the live SVG, the overview, and the PNG/SVG exporters.
export function drawOverlay(pen: ArtContext, map: MapView) {
  if (!map.overlay) return
  const ctx = 'metrics' in pen ? pen.metrics : pen
  const unit = Math.min(map.width, map.height) / 850
  ctx.save()
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold ' + Math.max(6, 15 * unit) + 'px Georgia, serif'
  const caption = (label: string, x: number, y: number, width: number) => {
    ctx.fillStyle = '#fff1c1'
    ctx.strokeStyle = '#2c2318'
    ctx.lineWidth = 3.6 * unit
    const half = Math.min(width, ctx.measureText(label).width) / 2 + 3 * unit
    inkText(pen, label, Math.max(half, Math.min(map.width - half, x)), Math.max(12 * unit, Math.min(map.height - 12 * unit, y)), width)
  }
  for (const { from, to, label } of map.overlay.lines) {
    const dx = to.x - from.x, dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    if (!length) continue
    const bend = Math.min(length * .2, 110 * unit)
    const cx = (from.x + to.x) / 2 + dy / length * bend
    const cy = (from.y + to.y) / 2 - dx / length * bend
    const path = 'M' + from.x + ' ' + from.y + ' Q' + cx + ' ' + cy + ' ' + to.x + ' ' + to.y
    shape(pen, path, '', '#512f14', 7 * unit)
    shape(pen, path, '', '#ffca57', 3.7 * unit)
    const x = (from.x + 2 * cx + to.x) / 4, y = (from.y + 2 * cy + to.y) / 4
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(dy, dx))
    ctx.scale(unit, unit)
    shape(pen, 'M-9-9L12 0L-9 9L-5 0Z', '#fff0aa', '#512f14', 2.5)
    ctx.restore()
    caption(label, x + dy / length * 23 * unit, y - dx / length * 23 * unit, Math.max(75 * unit, length * .5))
  }
  for (const { place, magnitude, color, label } of map.overlay.dots) {
    const size = map.layers.places ? placeSize(map, place) : 0
    const y = placeCenterY(place, size)
    const radius = Math.max(size * .59, 10 * unit) + (magnitude ?? 0) * 26 * unit
    ellipse(pen, place.x, y, radius, radius, color + '73', '#27312d', 7 * unit)
    ellipse(pen, place.x, y, radius, radius, '', color, 4.8 * unit)
    if (label) caption(label, place.x, y + radius + 14 * unit, 175 * unit)
  }
  ctx.restore()
}
