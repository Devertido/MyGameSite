import { isBuilding, type MapFeature, type MapStyle } from '../domain/cartographer.ts'
import { type Context, type Ink, inks, shape } from './mapArt.ts'
import { drawBuilding } from './mapBuildings.ts'

function peak(ctx: Context, ink: Ink) {
  shape(ctx, 'M-44 30L-32 16 -21 1 -16 -1 -8 -19 0 -42 8 -26 14 -20 22 -2 28 1 36 18 46 29 24 27 14 31 4 27 -6 32 -18 26 -27 30Z',
    ink.stone, ink.outline, 2.3)
  shape(ctx, 'M0 -40L8 -25 13 -19 21 -1 27 2 35 18 44 28 25 25 18 27 12 19 8 23 1 11 5 9 -2 -6 3 -10Z', ink.slate)
  shape(ctx, 'M-39 26L-20 2 -15 1 -1 -35 -5 -5 -11 3 -9 1 -23 18 -15 13 -29 25Z', ink.sun)
  shape(ctx, 'M-16 -1L-8 -19 0 -41 8 -25 13 -20 19 -7 10 -14 11 -8 5 -15 1 -6 -2 -16 -8 -9 -7 -15Z', ink.snow)
  shape(ctx, 'M-44 30L-32 16 -21 1 -16 -1 -8 -19 0 -42 8 -26 14 -20 22 -2 28 1 36 18 46 29',
    '', ink.outline, 2.1)
  shape(ctx, 'M-23 22L-10 7 -13 16 -4 2M-8 27L1 12 3 18M-16 24L-9 17M-27 13L-35 23M6 -9L11 1 10 -3 20 12M4 -4L13 12M11 15L17 24M18 6L32 23M24 8L30 15M-39 34L-27 32M-20 31L-14 33M25 31L37 32',
    '', ink.outline, 1.2)
}

function tree(ctx: Context, ink: Ink) {
  shape(ctx, 'M-6 22L-6 37 5 37 5 20Z', ink.outline)
  shape(ctx, 'M0 -47L-12 -21 -7 -22 -19 -4 -12 -6 -25 13 -17 11 -30 25 -12 23 1 29 27 25 17 12 24 14 12 -6 18 -4 7 -22 12 -20Z',
    ink.evergreen, ink.outline, 2.6)
  shape(ctx, 'M-1 -43L-10 -23 -4 -24 -15 -7 -9 -9 -20 10 -14 7 -25 22 -11 19 -5 22 4 17 -2 9 6 9 0 -5 5 -4 0 -20 3 -16Z', ink.pine)
  shape(ctx, 'M0 -41L-9 -24 -3 -27 -15 -9 -6 -15 -18 7 -7 -2 -9 5 -21 19 -10 15 -3 9 -6 9 -2 -3 -5 -2 0 -19 -3 -17Z', ink.needles)
}

function stamp(ctx: Context, ink: Ink, feature: MapFeature, x: number, y: number, index: number) {
  const mountain = feature.kind === 'mountain'
  let seed = Math.imul(feature.id + 11, 73856093) ^ Math.imul(index + 7, 19349663)
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(feature.size / 100, feature.size / 100)
  if (index) ctx.translate(random() * 12 - 6, random() * 20 - 10)
  ctx.fillStyle = '#2c230f38'
  ctx.beginPath()
  ctx.ellipse(0, mountain ? 26 : 10, 47, mountain ? 11 : 27, 0, 0, 2 * Math.PI)
  ctx.fill()
  if (mountain) {
    for (const side of [-1, 1, 0]) {
      ctx.save()
      const size = side ? .4 + random() * .27 : .78 + random() * .28
      ctx.translate(side * 26, 27 - size * 29)
      ctx.scale(size * (.75 + random() * .18), size)
      peak(ctx, ink)
      ctx.restore()
    }
  } else {
    for (let row = 0; row < 3; row++) {
      const count = row === 1 ? 4 : (random() < .5 ? 2 : 3)
      for (let col = 0; col < count; col++) {
        ctx.save()
        ctx.translate((col - (count - 1) / 2) * 21 + random() * 10 - 5, row * 18 - 22 + random() * 12)
        const size = .32 + random() * .27
        ctx.scale(size * (1 + random() * .33), size)
        tree(ctx, ink)
        ctx.restore()
      }
    }
  }
  ctx.restore()
}

function route(ctx: Context, ink: Ink, { kind, points: p, size }: MapFeature) {
  const river = kind === 'river'
  ctx.beginPath()
  ctx.moveTo(p[0], p[1])
  for (let i = 2; i + 3 < p.length; i += 2) {
    ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)
  }
  ctx.lineTo(p[p.length - 2], p[p.length - 1])
  function stroke(color: string, width: number) {
    ctx.lineWidth = size * width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  stroke(river ? ink.river : ink.road, 1)
  stroke(river ? ink.water : ink.sand, .68)
  if (!river) ctx.setLineDash([size * 1.25, size * .88])
  stroke(river ? '#ffffff75' : ink.road, river ? .15 : .29)
}

export function drawFeature(ctx: Context, feature: MapFeature, style: MapStyle) {
  const { kind, points: p, size } = feature
  const ink = inks[style]
  ctx.save()
  ctx.lineJoin = ctx.lineCap = 'round'
  if (isBuilding(kind)) {
    ctx.translate(p[0], p[1])
    ctx.scale(size / 100, size / 100)
    if (kind === 'bridge') ctx.rotate((feature.angle ?? 0) * Math.PI / 180)
    drawBuilding(ctx, kind, ink)
  } else if (kind === 'road' || kind === 'river') {
    route(ctx, ink, feature)
  } else {
    // Space symbols by distance along the stroke, independent of pointer sampling rate.
    const gap = size * (kind === 'mountain' ? .64 : .58)
    let remaining = gap, count = 1
    stamp(ctx, ink, feature, p[0], p[1], 0)
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2], y = p[i - 1], dx = p[i] - x, dy = p[i + 1] - y
      const distance = Math.hypot(dx, dy)
      while (remaining <= distance) {
        stamp(ctx, ink, feature, x + dx * remaining / distance, y + dy * remaining / distance, count++)
        remaining += gap
      }
      remaining -= distance
    }
  }
  ctx.restore()
}
