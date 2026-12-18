import type { MapFeature, MapPoint } from '../domain/cartographer.ts'
import { course, hitPath, ridgeWidthAt, sampleRange } from '../domain/mapPaths.ts'
import { shape, type ArtContext, type Ink } from './mapArt.ts'

const xy = (p: MapPoint) => Math.round(p.x * 100) / 100 + ',' + Math.round(p.y * 100) / 100
const line = (...points: MapPoint[]) => 'M' + points.map(xy).join('L')
const mix = (a: MapPoint, b: MapPoint, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

// Project a continuous ribbon of foothills and connected spurs along the spine.
// Work in map units, with deterministic variation independent of zoom or pointer frequency.
export function drawRidge(ctx: ArtContext, ink: Ink, feature: MapFeature,
  detail: (ctx: ArtContext, ink: Ink, main: boolean) => void) {
  const { size, mountain = 'snow' } = feature
  const path = sampleRange(hitPath(feature), size)
  if (!path.length) return false
  const last = path.length - 1
  const total = feature.reshaped ? course(feature).at(-1)!.distance : 0
  const snow = mountain === 'snow', green = mountain === 'green', mesa = mountain === 'mesa'
  const lava = mountain === 'volcano', crags = mountain === 'crags'
  const base = green ? ink.pine : mesa ? ink.tile : lava || crags ? ink.slate : ink.stone
  const light = green ? ink.needles : mesa ? ink.sand : lava || crags ? ink.glint : ink.sun
  const dark = green ? ink.evergreen : mesa ? ink.tileShade : lava ? ink.outline : ink.spire
  let seed = Math.imul(141 + feature.id, 2654435761)
  function noise() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
  if (mountain === 'hills') {
    // Rounded silhouettes follow the ridge without the angular base of rocky peaks.
    const hills = []
    for (let i = 0; i <= last;) {
      const local = ridgeWidthAt(feature, total * i / last)
      const scale = local * (.75 + .25 * noise()) / 100
      hills.push({ ...path[i], scale })
      if (i === last) break
      i = Math.min(last, i + Math.max(1, Math.round(6 * local / size)))
    }
    for (const { x, y, scale } of hills.sort((a, b) => a.y - b.y)) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      detail(ctx, ink, true)
      ctx.restore()
    }
    return true
  }
  const sections = path.map((p, i) => {
    const local = ridgeWidthAt(feature, total * i / last)
    const a = path[Math.max(0, i - 3)], b = path[Math.min(last, i + 3)]
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const nx = (a.y - b.y) / length, ny = (b.x - a.x) / length
    const taper = Math.min(1, Math.sqrt(Math.min(i, last - i) / 5))
    const foot = (side: number) => {
      const w = side * local * taper * (.1 + noise() * .14 + Math.sin(i * .4) * .04)
      return { x: p.x + nx * w, y: p.y + ny * w + .12 * local * taper }
    }
    return { p, local, feet: [foot(-1), foot(1)] }
  })
  const edge = [...sections.map(s => s.feet[0]), ...sections.map(s => s.feet[1]).reverse()]
  const outline = line(...edge) + 'Z'
  ctx.save()
  ctx.translate(size * .035, size * .04)
  shape(ctx, outline, '#291d1740')
  ctx.restore()
  shape(ctx, outline, base, ink.outline, size * .012)
  let hatch = ''
  for (const { p, feet } of sections) {
    for (const f of feet) hatch += line(p, mix(p, f, .78))
  }
  shape(ctx, hatch, '', dark + '9e', size * .012)

  // Each high point feeds several sloping facets down to the same lowlands.
  // The front slopes overlap the far peaks even on a north-south or looping range.
  const spurs: { x: number; y: number; h: number; w: number; main: boolean }[] = []
  for (let i = 2; i <= last - 2;) {
    const { p, feet, local } = sections[i]
    const scale = local * Math.min(1, .58 + Math.min(i, last - i) * .09)
    const gap = (crags ? 4 : 5) + Math.floor(noise() * 4)
    const width = scale * (.39 + gap * .023)
    const height = scale * ((green ? .41 : .57) + noise() * .36)
    const offset = noise() * .18 - .09
    spurs.push({ x: p.x + offset * local, y: p.y + local * (.2 + noise() * .08), w: width, h: height, main: true })
    const side = feet[noise() > .5 ? 1 : 0]
    const next = path[Math.min(last, i + Math.floor(gap / 2))]
    spurs.push({ x: next.x + side.x - p.x, y: next.y + local * (.18 + noise() * .17),
      w: width * .68, h: height * (.42 + noise() * .28), main: false })
    i += Math.max(1, Math.round(gap * Math.min(1.35, local / size)))
  }
  for (const { x, y, h, w, main } of spurs.sort((a, b) => a.y - b.y)) {
    if (mesa || lava || green) {
      ctx.save()
      ctx.translate(x, y - h * .4)
      ctx.scale(w / 49, h / 75)
      detail(ctx, ink, main)
      ctx.restore()
      continue
    }
    const skew = noise() * .42 - .21
    const point = (u: number, v: number) => ({ x: x + w * (u + v * skew), y: y - h * v })
    const top = point(0, 1), left = point(-1, .03), right = point(1, 0)
    function slope(sign: number) {
      return [point(sign * .77, .17 + noise() * .17), point(sign * .49, .36 + noise() * .22),
        point(sign * .41, .38 + noise() * .08), point(sign * .23, .7 + noise() * .14)]
    }
    const l = slope(-1), r = slope(1)
    const silhouette = line(left, ...l, top, ...r.reverse(), right)
    const heel = point(-.05, noise() * .1)
    shape(ctx, silhouette + 'L' + xy(point(.42, .08)) + 'L' + xy(heel) + 'L' + xy(point(-.5, .04)) + 'Z', base)
    const seam = [point(-.07, .73), point(.07, .54), point(-.08, .39), point(.05, .41), heel]
    shape(ctx, line(top, ...r, right, point(.43, .1), heel, ...seam.slice(0, -1).reverse()) + 'Z', dark)
    shape(ctx, line(top, ...l.reverse(), left, point(-.36, .41), point(-.47, .24), point(-.14, .54)) + 'Z', light)
    shape(ctx, line(top, point(.12, .55), point(.29, .48), point(.7, .12), point(.35, .32), point(.39, .19)) + 'Z', ink.slate)
    let ribs = ''
    for (let n = 0; n < 7; n++) {
      const t = noise() * .5 + .15, side = n % 2 ? -1 : 1
      const u = side * (1 - t) * (.14 + noise() * .59)
      ribs += line(point(u, t), point(u + side * .12, t - .13), point(u + side * .09, t - .12),
        point(u + side * .22, Math.max(.08, t - .31)))
    }
    shape(ctx, ribs, '', ink.outline, size * .008)
    if (snow && (main || h > size * .48)) {
      shape(ctx, line(top, r[0], point(.33, .57), point(.15, .68), point(.12, .56), point(.02, .72),
        point(-.13, .51), point(-.12, .67), point(-.33, .54), l[0]) + 'Z', ink.snow)
    }
    shape(ctx, silhouette, '', ink.outline, size * (main ? .019 : .012))
    shape(ctx, line(point(-.81, .03), point(-.57, .09), point(-.39, .06)) +
      line(point(.19, .07), point(.34, .11), point(.53, .08)), '', ink.outline, size * .01)
  }
  return true
}
