import type { Pen, Plate } from './pen.ts'
import { plant } from './botany.ts'

export function ship(a: Pen, x: number, y: number, s: number) {
  const { p, f, l, o, outline, roof, tile, tileShade, sun, stone, snow, sand } = a
  a.at(x, y, s, () => {
    l('M-6-10V-69M17-13V-52M-29-16l23-48M17-51L37-17', 1.8)
    p('M-6-68Q3-72 16-63L6-63L9-59L-6-62Z', roof, 1.4)
    p('M-9-59Q-36-41-34-21Q-18-29-9-21Z', sun)
    f('M-11-55Q-27-42-32-23L-20-27Q-19-43-11-55', snow)
    p('M-4-59Q14-53 21-54Q30-38 21-23Q10-29-4-21Q3-42-4-59Z', snow)
    f('M-2-56Q14-46 21-51Q28-37 20-25L14-27Q8-46-2-56', sun)
    p('M25-45L38-22L26-24Q30-34 25-45Z', stone, 1.3)
    l('M-9-60L24-54M-6-18L24-24M-6-19L-36-21', 1.5)
    l('M9-46Q14-40 12-29M15-45q4 7 2 15', 1.2, stone)
    p('M-40-21L-25-19L-20-14L21-15L39-21L30-6L15 0L-28-2Z', tileShade, 2)
    f('M-37-19L-26-17L-20-12L26-13L36-19L30-10L-31-8Z', tile)
    l('M-32-7Q6-3 31-9', 2, sand)
    for (let i=-23; i<=25; i += 8) o(i, -10, 1.45, 1.45, outline)
  })
}

export function skiff(a: Pen, x: number, y: number, s: number, tilt = 0) {
  const { p, f, l, tileShade, tile, sand, stone } = a
  a.at(x, y, s, () => {
    p('M-38-28Q-6-29 38-12Q31 6 5 1Q-25-3-38-28Z', tileShade)
    f('M-33-22L4-9L36-12Q18 10-33-22', tile)
    p('M-38-28Q-10-40 38-12Q10-3-38-28Z', stone)
    f('M-32-28Q-9-33 31-13Q13-10-32-28Z', tileShade)
    l('M-15-28l-5 6M-2-26l-7 8M11-21l-6 8M25-17l-4 5', 3, sand)
    l('M-18-39L8 5L11 5L13 11L9 13L5 6L6 4L-18-39M10-23L26-39L28-43L34-47L35-44L30-38L28-38L11-21', 2)
    l('M-17-37L11 10M14-25L33-45', 1.5, sand)
  }, tilt)
}

export const sea: Plate = (a, n) => {
  const { p, f, l, o, at, ripples, rock, tuft, slate, stone, sun, snow, sand, glint, spire, water, river, tile, tileShade } = a
  ripples()
  if (n === 0) {
    ship(a, 50, 78, 1.06)
    l('M16 78q12 4 33 1M63 79l16-1', 2, snow)
  } else if (n === 1) {
    for (const [x, y, s] of [[34, 51, .55], [71, 58, .58], [20, 71, .37], [51, 82, .65]]) {
      o(x, y, s*40, 3, water)
      ship(a, x, y, s)
    }
  } else if (n === 2) {
    o(52, 62, 42, 17, water)
    l('M18 52q-10 5-8 12M86 52l7 5M85 72l7-3', 1.7, river)
    skiff(a, 51, 71, 1.12, -10)
    l('M18 65q16 7 32 7M58 75l13-2', 2, snow)
  } else if (n === 3) {
    at(45, 73, .92, () => {
      l('M-5-4V-57L-2-66M0-41l23 4M-26-44l19 3', 3)
      p('M-22-43L20-36Q22-32 19-26L13-31L13-22L5-27L-2-23L-7-32L-12-27Z', sun)
      p('M-42-23L-18-15L-8-13L-11-7L-2-10L4 4L-30 2Z', tileShade)
      l('M-35-16L-16-10M-30-9L-14-6', 2, tile)
    }, 29)
    p('M54 74L60 67L54 63L72 64L89 55L82 72Z', tileShade)
    l('M60 69L82 65M21 81l13 3M62 80l12-2', 3, stone)
    rock(16, 73, 1); rock(73, 75, .8); rock(87, 73, .6)
    l('M19 74q8-3 17 1t19-2M69 76l11-1', 2, snow)
  } else if (n === 4) {
    o(50, 63, 42, 15, water)
    l('M10 65q6-5 14-5M81 56l10 4M20 73l5-1', 1.6, river)
    for (const [x, y, s] of [[36, 64, .9], [72, 59, .69], [54, 77, .98], [20, 80, .45]]) {
      at(x, y, s, () => {
        const branches='M0 0L-1-28M-1-9L-13-15L-15-24M-12-15L-8-25M0-16L11-23V-35M11-24L18-28M-1-23L-7-32M0-28L4-36'
        l(branches, 6.2, tileShade)
        l(branches, 3.5, tile)
        l('M-2-2L-3-13M9-25v-7M-14-17l-1-6', 1, sand)
        rock(0, 0, 1.2)
      })
    }
    l('M29 65q8 3 13-1M66 61l13-1M42 78q9 4 20 0', 2.2, snow)
  } else if (n === 5) {
    p('M7 51Q8 28 48 25Q75 24 71 30Q93 32 93 50L87 53Q92 72 63 74L69 80Q40 87 22 72L23 67Q7 65 5 50Z', water)
    f('M21 55C21 33 79 28 85 49C91 72 30 79 23 58C18 42 63 34 72 49C80 61 39 72 34 55Q35 46 55 47C43 52 53 59 61 52C57 39 19 51 33 60C51 71 81 56 73 46C59 28 25 44 21 55', river)
    o(50, 53, 9, 5, spire)
    l('M12 48C18 32 57 26 74 36M16 54Q22 74 57 71M40 64C64 69 93 51 70 44M32 50Q36 44 53 42M70 69q12-3 14-9M37 76l14 1', 2.4, snow)
  } else if (n === 6) {
    p('M9 73Q25 58 42 63Q63 50 90 73Q57 85 9 73Z', sun)
    f('M13 72Q41 59 75 67L87 73L47 72Z', sand)
    plant(a, 4, 44, 71, .76, -9); plant(a, 4, 57, 72, .55, 21)
    tuft(40, 73, .66); rock(61, 74, .71)
  } else if (n === 7) {
    p('M7 67L13 41L20 23L40 16L77 22L83 41L92 52L89 68Z', slate)
    f('M9 66L21 24L34 19L24 59L28 44L16 64ZM68 24L76 24L79 46L72 40L80 58Z', stone)
    p('M28 21L55 17L71 24Q64 40 75 70Q51 79 23 70Q37 49 28 21Z', water)
    f('M29 23L64 21L48 26L46 49L44 33L37 69L38 34L28 66Q36 47 29 23M60 28Q63 61 68 69L58 62Z', snow)
    l('M51 35l-1 26M66 26l-2 11M27 24l8-3 19-1M29 51l-3 7', 1.6, river)
    tuft(22, 27, 1); tuft(72, 26, .85); rock(17, 71, 1.2); rock(79, 74, 1.4)
    p('M18 74Q19 67 29 68Q30 58 42 65Q52 53 60 66Q74 62 73 72L80 77L50 75L32 79Z', snow, 1.2)
    l('M37 71q3-4 9-1M58 70l9 2M34 83h30', 2, water)
  } else if (n === 8) {
    p('M6 71L15 51L26 48L28 34L42 29L52 10L65 36L74 42L78 57L89 60L95 71L55 80Z', glint)
    f('M7 70L16 52L27 49L32 60L29 35L43 30L52 12L51 40L42 49L43 72L30 64Z', snow)
    f('M44 49L52 40L57 22L64 37L74 43L69 49L72 71L60 59L56 78L44 75Z', water)
    f('M67 70L74 44L77 58L88 61L93 69L79 64L80 72Z', snow)
    l('M16 61l1 7M34 39l6 10M41 29l-3 7M52 42l-4 26M61 45l6 12M54 51v10', 1, river)
    l('M19 75l31 5M57 78l26-4', 2.5, snow)
  } else {
    rock(45, 61, 2.25); tuft(74, 65, 1.25)
    o(51, 66, 39, 13, river, 1.6); o(51, 66, 35, 10, water)
    for (const x of [22, 35, 62, 79]) rock(x, 64, 1)
    f('M38 70Q45 62 43 45L36 37L45 40L49 23L55 44L67 38L57 51L59 69Z', water)
    l('M26 65Q51 13 46 68M49 64Q48 28 52 24M54 61Q57 35 70 49', 2.3, river)
    l('M30 68Q46 74 67 68M52 64Q49 45 53 34M55 61Q55 48 64 46', 2.2, snow)
    for (const [x, y] of [[40, 31], [66, 32], [51, 16], [76, 43], [29, 37]]) o(x, y, 2, 3, water, 1.1)
    rock(25, 78, .9); tuft(77, 79, 1.16)
  }
}
