import { isStamp, type MapFeature, type MapStyle, type MountainKind, type PlacePart } from '../domain/cartographer.ts'
import { drawStamp } from './mapStamps.ts'
import { type ArtContext as Context, type Ink, inks, shape, ellipse } from './mapArt.ts'
import { drawRidge } from './mapRidges.ts'
import { drawForest, type ForestTerrain } from './mapForests.ts'
import { profileRivers, riverPath } from '../domain/mapRivers.ts'
import { drawBuilding } from './mapBuildings.ts'
import { drawDeck, drawRoad } from './mapRoadArt.ts'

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

function crags(ctx: Context, ink: Ink) {
  shape(ctx, 'M-45 28L-32 10 -27 -17 -20 -23 -17 -9 -8 -33 1 -46 8 -31 11 -6 21 -29 27 -21 33 7 45 27 28 25 20 31 6 27 -5 32 -23 26Z',
    ink.spire, ink.outline, 2.4)
  shape(ctx, 'M-42 26L-31 11 -26 -16 -20 -22 -23 3 -13 -15 -8 -31 1 -44 -4 -13 -10 -3 -9 4 -25 23 -18 9 -31 22Z', ink.glint)
  shape(ctx, 'M-12 28L-2 4 4 -6 3 7 9 1 20 -27 19 -5 15 3 17 9 9 23 11 14 1 25 -3 19Z', ink.glint)
  shape(ctx, 'M-31 15L-26 -15 -21 -20 -27 -3ZM-22 8L-9 -28 0 -43 -7 -18 -10 -14 -12 -5ZM7 10L20 -25 15 -5ZM-12 26L3 -4 -3 16Z', ink.sun)
  shape(ctx, 'M-34 26L-22 16 -15 4M-17 26L-3 1 2 -17M4 -30L7 -8M20 -18L23 5 34 22M19 15L25 26M-6 32L-17 31M28 30L39 31',
    '', ink.outline, 1.5)
}

function green(ctx: Context, ink: Ink) {
  shape(ctx, 'M-46 26C-37 19 -37 4 -24 -2S-13 -34 1 -34C15 -34 13 -9 24 -5S32 13 46 24Q31 32 17 28Q6 34 -10 29Q-26 33 -46 26Z',
    ink.evergreen, ink.outline, 2.3)
  shape(ctx, 'M-44 25C-31 11 -38 7 -21 -2S-12 -34 2 -33C-4 -19 15 -8 10 6Q19 -2 28 9L39 24Q25 19 15 26Q5 30 -9 26T-44 25Z', ink.pine)
  shape(ctx, 'M-42 25Q-34 8 -24 3C-4 -6 -16 -28 1 -32Q-6 -26 -4 -13C-3 4 -21 3 -26 17Q-36 19 -42 25Z', ink.needles)
  shape(ctx, 'M-27 24C-13 18 -15 10 -2 4Q3 1 3 -7Q7 12 -5 17T-27 24ZM1 26Q12 19 15 7Q19 2 26 9Q20 7 16 16T1 26Z', ink.needles)
  shape(ctx, 'M-31 13Q-26 5 -21 4M-15 -4Q-9 -11 -9 -17M-17 20L-10 14M12 22L16 18', '', ink.sun, 1.5)
  shape(ctx, 'M-25 31Q-9 26 0 32M15 31Q29 33 36 29M22 24L26 11 30 24ZM29 24L32 16 36 25Z', ink.evergreen)
}

function hills(ctx: Context, ink: Ink) {
  shape(ctx, 'M-46 19C-29 15 -28 -16 -9 -18C6 -20 10 -2 19 4Q34 16 46 17Q18 27 -17 24Z', ink.pine, ink.outline, 2)
  shape(ctx, 'M-42 19C-27 14 -25 -15 -9 -16C-3 -16 1 -12 5 -6C-9 -9 -8 11 -24 15Z', ink.needles)
  shape(ctx, 'M-17 24C-2 20 4 -6 18 -7C33 -8 30 12 46 19Q23 30 -17 24Z', ink.pine, ink.outline, 2)
  shape(ctx, 'M-12 23C-1 18 7 -4 18 -5Q25 -6 28 3C15 -4 21 15 3 20Z', ink.needles)
  shape(ctx, 'M23 1Q27 12 41 19L28 21Z', ink.evergreen)
  shape(ctx, 'M-30 12Q-21 -6 -14 -9M1 16Q6 8 12 5', '', ink.sun, 2.2)
  shape(ctx, 'M-35 24l10 1m12 5 18 1m11 -1 10 -2M-8 8l2 4 3 -5M16 15l2 3 2 -6', '', ink.outline, 1.5)
}

function mesa(ctx: Context, ink: Ink) {
  shape(ctx, 'M-45 27L-34 15 -31 -6 -24 -8 -21 -30 -12 -33 16 -33 23 -29 26 -2 33 2 36 16 46 26 24 28 12 31 -18 30 -25 27Z',
    ink.tile, ink.outline, 2.3)
  shape(ctx, 'M-21 -29L-11 -32 15 -32 22 -29 10 -25 -13 -26Z', ink.sand)
  shape(ctx, 'M10 -25L22 -29 25 -1 32 3 35 17 44 25 11 30 6 17 1 15 5 -1 11 -3Z', ink.tileShade)
  shape(ctx, 'M-24 -6L-21 -27 -15 -26 -16 -6 -12 -2 -8 -25 -5 -25 -6 -10 -3 1 -16 3 -20 15 -32 21 -28 -4Z', ink.roof)
  shape(ctx, 'M-31 -5L-20 -9 -11 -5 9 -7 10 -3 -13 0ZM-42 26L-23 16 5 14 -5 20 -26 21ZM-20 -23L8 -21 -13 -19Z', ink.sun)
  shape(ctx, 'M-18 -18L-19 -10M-11 -19V-9M1 -18L0 -10M-24 2L-28 14M-15 5L-18 13M-7 4L-9 12M-29 25L-5 24M12 -20L22 -23M14 -2L16 13M20 5L31 3M19 20L35 18M-22 34H5',
    '', ink.outline, 1.5)
}

function volcano(ctx: Context, ink: Ink, main: boolean) {
  if (main) {
    shape(ctx, 'M-5 -15Q-2 -22 -10 -27C-22 -35 -9 -44 -2 -40Q3 -51 13 -45Q26 -43 21 -34Q18 -28 9 -31Q2 -29 3 -16Z', ink.slate, ink.outline, 1.4)
    shape(ctx, 'M-11 -30Q-17 -39 -3 -37Q2 -48 13 -43Q19 -42 19 -37Q12 -41 10 -37Q4 -41 1 -34Q-6 -37 -11 -30Z', ink.stone)
  }
  shape(ctx, 'M-46 27Q-21 7 -12 -19Q0 -24 12 -19Q25 12 46 27L23 26 14 31 -1 28 -13 32 -20 27Z', ink.slate, ink.outline, 2.4)
  shape(ctx, 'M-4 -16L11 -19Q24 11 43 26L29 23 18 17 23 25 13 29 5 24 2 7 -3 15 -12 26 -5 6 -10 10Z', ink.outline)
  shape(ctx, 'M-41 25Q-20 6 -12 -18L-8 -15 -19 8 -17 7 -27 20Z', ink.stone)
  if (!main) return
  shape(ctx, 'M-12 -19Q-1 -23 12 -19L16 -6 11 -10 18 4 12 0 19 13 7 4 2 -9 -4 0 -10 1 -10 7 -21 13 -26 23 -22 9 -15 5 -14 -3 -9 -4Z', ink.tile)
  shape(ctx, 'M-11 -19Q-2 -23 11 -19Q5 -13 -11 -19Z', ink.sand, ink.roof, 1.5)
  shape(ctx, 'M-3 -16L-7 -2 -12 0 -12 6 -20 11M4 -16L7 -5 12 2', '', ink.sand, 1.7)
}

const peaks: Record<MountainKind, (ctx: Context, ink: Ink, main: boolean) => void> = { snow: peak, crags, green, mesa, volcano, hills }

function river(ctx: Context, ink: Ink, feature: MapFeature, terrain?: ForestTerrain) {
  if (feature.points.length < 4) return
  const route = feature.riverWidths ? feature : profileRivers([feature], terrain ?? { width: 1, height: 1 }, terrain?.water)[0]
  shape(ctx, riverPath(route), ink.river)
  shape(ctx, riverPath(route, .69), ink.water)
}

export function drawParts(ctx: Context, parts: PlacePart[], x: number, y: number, size: number, style: MapStyle, images?: Map<string, ImageBitmap>) {
  for (const part of parts) {
    drawFeature(ctx, { kind: 'stamp', id: 0, stamp: part.stamp, size: part.size * size / 100,
      points: [x + (part.x - 50) * size / 100, y + (part.y - 50) * size / 100] }, style, images)
  }
}

export function drawFeature(ctx: Context, feature: MapFeature, style: MapStyle, images?: Map<string, ImageBitmap>, terrain?: ForestTerrain) {
  if (feature.kind === 'forest' && terrain) return drawForest(ctx, feature, style, terrain)
  const { kind, points: p, size } = feature
  const ink = inks[style]
  ctx.save()
  if ('lineJoin' in ctx) ctx.lineJoin = ctx.lineCap = 'round'
  if (kind === 'road') {
    if (p.length >= 4) drawRoad(ctx, feature, ink)
  } else if (feature.crossing) {
    drawDeck(ctx, p, size, feature.design ?? 'timber')
  } else if (isStamp(kind)) {
    ctx.translate(p[0], p[1])
    ctx.scale(size / 100, size / 100)
    ctx.rotate((feature.angle ?? 0) * Math.PI / 180)
    if (kind === 'stamp') drawStamp(ctx, ink, feature.stamp!, images?.get(feature.stamp!))
    else if (kind === 'bridge' && feature.design && feature.design !== 'timber') drawDeck(ctx, [-47, 0, 47, 0], 27, feature.design)
    else drawBuilding(ctx, kind, ink)
  } else if (kind === 'river') {
    river(ctx, ink, feature, terrain)
  } else if (kind === 'mountain') {
    const drawPeak = peaks[feature.mountain ?? 'snow']
    if (!drawRidge(ctx, ink, feature, drawPeak)) {
      ctx.translate(p[0], p[1])
      ctx.scale(size / 100, size / 100)
      ellipse(ctx, 0, 26, 47, 11, '#2c230f38')
      drawPeak(ctx, ink, true)
    }
  }
  ctx.restore()
}
