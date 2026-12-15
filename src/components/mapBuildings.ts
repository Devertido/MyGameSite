import type { BuildingKind } from '../domain/cartographer'
import { shape, type Context, type Ink } from './mapArt.ts'

// Each emblem occupies a 100-unit square around the map point.
export function drawBuilding(ctx: Context, kind: BuildingKind, ink: Ink) {
  const { outline, stone, sun, slate, snow, tile, tileShade, roof, spire, glint, pine, evergreen, needles } = ink
  const draw = (path: string, fill: string, line = outline, width = 1.9) => shape(ctx, path, fill, line, width)
  const tint = (path: string, color: string) => shape(ctx, path, color)
  const line = (path: string, color = outline, width = 1.25) => shape(ctx, path, '', color, width)
  function at(x: number, y: number, size: number, motif: () => void) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    motif()
    ctx.restore()
  }

  if (kind === 'bridge') {
    // Viewed from above so the deck aligns with roads at either end.
    tint('M-48 -12H48V20H-48Z', '#291c1f55')
    draw('M-49 -14H49V14H-49Z', tileShade, outline, 2.5)
    tint('M-47 -10H47V10H-47Z', stone)
    for (let x = -33; x <= 33; x += 6) {
      at(x, 0, 1, () => {
        line('M0 -10V10', tileShade, 1.5)
        line('M1 -9V8', sun)
      })
    }
    draw('M-44 -15H44V-10H-44ZM-44 10H44V15H-44Z', slate, outline, 1.5)
    line('M-43 -13H43M-43 11H43', sun, 1.6)
    for (const x of [-42, -17, 17, 42]) for (const y of [-13, 13]) {
      at(x, y, Math.abs(x) > 40 ? 1.25 : .84, () => {
        draw('M-4 -4H4V4H-4Z', stone)
        tint('M-3 3V-3H3Z', snow)
      })
    }
    return
  }

  ctx.beginPath()
  ctx.ellipse(2, 29, 46, 11, 0, 0, 2 * Math.PI)
  ctx.fillStyle = '#241e1880'
  ctx.fill()
  function house() {
    draw('M-20 -3L-7 -19 20 -1V14L-7 19 -20 14Z', sun, outline, 2.5)
    tint('M-6 -3H19V13L-6 18Z', stone)
    draw('M-24 0L-10 -20 10 -23 24 -4 -5 1 -11 -11 -19 1Z', roof, outline, 2.5)
    tint('M-22 0L-10 -19 9 -22 11 -19 -8 -16 -18 -1Z', tile)
    tint('M-7 -10L20 -14 23 -4 -4 0Z', tileShade)
    line('M-9 -19L-1 -3M-5 1V17M-18 6H-6M-2 9L17 6', outline, 1.6)
    tint('M-16 16V8Q-13 4 -10 8V17ZM1 3H5V8H1ZM11 1H15V6H11Z', outline)
    line('M-14 10V15M3 4V6M13 2V4', ink.sand, 1.3)
  }
  function fir() {
    line('M0 6V18', outline, 4)
    draw('M0 -21L-9 -3 -5 -4 -13 11 -3 9 0 13 12 11 5 -3 9 -2Z', evergreen)
    tint('M0 -17L-7 -5 -3 -7 -10 9 0 3Z', pine)
    line('M-1 -13L-4 -7M-3 -2L-7 6', needles, 1.8)
  }
  function tower() {
    draw('M-10 1V-29H10V1L0 5Z', sun)
    tint('M1 -27H9V1L1 4Z', slate)
    line('M-9 -20H9M-9 -24H9M-5 -16V-9M5 -16V-9', outline, 2.1)
    draw('M-14 -26L-7 -34 0 -52 7 -34 14 -26Z', spire)
    tint('M-11 -28L-6 -34 0 -49 -2 -33 0 -28Z', glint)
    line('M-11 -27H11', ink.sand, 1.4)
  }
  function flag() {
    line('M0 0V-14', outline, 2)
    draw('M0 -13Q7 -16 16 -11L10 -8 14 -5Q6 -8 0 -5Z', roof, outline, 1.4)
    line('M1 -12L8 -11', tile)
  }
  function gate() {
    draw('M-14 15V-14H-9V-9H-4V-14H3V-9H8V-14H14V15Z', sun)
    tint('M9 -8H13V14H9Z', slate)
    line('M-13 -6H13M-12 0H-7M-12 7H-9M7 7H12')
    draw('M-7 15V6Q-7 -1 0 -3Q7 -1 7 6V15Z', tileShade)
    line('M-3 4V14M2 2V14M-6 6H6', outline, 1.8)
  }

  if (kind === 'village') {
    tint('M-46 27Q-42 16 -20 12L16 8 43 19 40 30 22 36 -9 32 -27 37Z', pine)
    at(-25, -4, 1.26, fir)
    at(25, -3, 1.53, fir)
    at(37, 12, .88, fir)
    at(0, -6, 1.06, house)
    at(20, 16, .97, house)
    at(-18, 14, 1.21, house)
    at(-39, 18, .76, fir)
  } else if (kind === 'city') {
    at(-25, 3, .68, tower)
    at(22, 4, .72, tower)
    at(-3, 10, .95, tower)
    at(-3, -39, .66, flag)
    draw('M-43 20V2L-20 -6H24L42 3V24L0 40Z', stone)
    for (const [x, y, s] of [[-12,-6,.52],[9,-3,.56],[29,5,.6],[-31,7,.58],[-4,8,.69],[14,11,.57],[-17,14,.56]]) {
      at(x, y, s, house)
    }
    draw('M-44 10L-12 22H12L44 10V25L13 37H-13L-44 25Z', stone)
    tint('M13 25L43 13V24L13 35Z', slate)
    line('M-43 14L-14 25M14 25L43 14', sun, 3)
    line('M-32 22V27M-22 25V30M22 25V30M32 22V27', outline, 2.5)
    at(-39, 25, .53, tower)
    at(39, 25, .53, tower)
    at(0, 24, .98, gate)
  } else if (kind === 'castle') {
    at(0, -37, .89, flag)
    draw('M-19 16V-36H-11V-30H-5V-36H4V-30H11V-36H19V16Z', sun, outline, 2.5)
    tint('M7 -27H18V13H7Z', stone)
    line('M-18 -25H18M-10 -19V-9M0 -19V-9M10 -19V-9', outline, 3)
    draw('M-34 30V-4L0 1 34 -4V30L0 38Z', stone)
    line('M-33 1L0 6 33 1', sun, 3)
    at(-30, 25, 1.18, tower)
    at(30, 25, 1.18, tower)
    at(0, 18, 1.38, gate)
    line('M-30 13V19M30 13V19', outline, 2.5)
    tint('M-43 27L-36 21 -26 27 -18 27 -15 34 -42 31ZM18 31L26 24 31 27 36 20 45 28 40 32Z', evergreen)
  } else {
    draw('M-40 28L-38 -15 -30 -20 -26 -14 -20 -22 -13 -19 -14 -32 0 -35 6 -31 6 -21 17 -17 13 -9Q-6 -23 -12 4L-14 28Z', stone, outline, 2.5)
    tint('M-38 24L-36 -14 -30 -17 -27 -11 -28 21ZM-13 -30L-1 -33 3 -30 -10 -25Z', sun)
    tint('M-22 25L-21 -2 -13 -18 -5 -18Q-15 -8 -14 25Z', slate)
    draw('M14 26V-3L19 -10 27 -5 32 -13 34 21 41 26 34 32Z', stone, outline, 2.5)
    tint('M25 -4L31 -10 33 22 27 26Z', slate)
    line('M-37 -5H-22M-36 6H-14M-38 18H-14M-27 6V18M-20 -17L-12 -10M-12 -27L-4 -17M4 -21L3 -14M17 1H31M17 14H32M23 1V14', outline, 1.8)
    draw('M-43 29L-36 21 -25 25 -20 20 -9 27 -13 32 -32 33ZM-9 32L-3 21 8 24 10 33ZM13 34L23 22 36 26 42 33 27 36Z', slate)
    line('M-37 25L-31 27M-20 23L-14 26M-2 24L6 26M22 26L33 29', sun, 2.5)
    tint('M-40 -13L-36 -22 -25 -19 -17 -26 -10 -21 -17 -12 -24 -15 -28 2 -34 -9 -40 4ZM20 -5L30 -15 36 -13 37 7 32 1 30 10 27 -4Z', pine)
    line('M-36 -17L-28 -16 -20 -22M31 -11L34 -5', needles, 2.2)
  }
}
