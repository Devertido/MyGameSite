import type { Pen, Plate } from './pen.ts'

export function ridge(a: Pen, x: number, y: number, s: number) {
  const { p, f, l, slate, stone, snow, sun, glint } = a
  a.at(x, y, s, () => {
    p('M-45-2L-32-18L-27-30L-21-33L-8-62L1-76L9-53L15-48L23-28L29-25L34-14L45-1L28-5L19 0L-4-5L-17-1L-22-5Z', stone)
    f('M1-74L7-50L14-47L22-27L28-24L33-13L42-3L28-6L19-1L10-16L2-21L5-25L-2-35L1-44L-5-51Z', slate)
    f('M-42-4L-30-18L-25-29L-20-31L-6-62L-12-36L-8-40L-19-23L-16-23L-27-10Z', sun)
    p('M-21-33L-8-62L1-76L9-53L15-48L19-37L8-44L9-37L-1-47L-6-40L-7-46Z', snow, 1.3)
    f('M2-69L8-52L14-47L17-40L5-49L7-42L0-50L3-55Z', glint)
    l('M-11-9L-2-25L-3-33L5-25L3-21L12-14L18-3M-13-29l-11 16M-26-18l-5 8M-5-37l-9 15M0-25l6 8M-3-19l-6 11')
    l('M4-39l12 10M5-34l12 10M8-28l12 9M8-24l15 11M17-14l8 6', 1, stone)
  })
}

export function cliff(a: Pen, x: number, y: number, s: number) {
  const { p, f, l, slate, stone, sun } = a
  a.at(x, y, s, () => {
    p('M-43-2L-36-14L-33-31L-14-38L28-36L38-31L37-18L44-3L19-5L10 0L-2-6L-18-1Z', slate)
    f('M-40-4L-35-13L-32-30L-5-25L-9-9L-19-3L-15-22L-26-6Z', stone)
    p('M-33-31L-14-38L28-36L38-31L14-24L-8-25Z', sun, 1.2)
    f('M4-24L10-23L6-5L0-9ZM24-25L32-28L27-14L25-20L20-9Z', stone)
    l('M-30-16l3-11M-25-18l2-8M-14-7l4-13M-2-22l-3 12M17-20l-3 12M31-13l4 6')
  })
}

export const peak: Plate = (a, n) => {
  const { p, f, l, o, at, shade, tuft, rock, slate, stone, sun, snow, sand, outline, glint, spire, water, river, pine, needles, evergreen, tile, roof } = a
  shade(50, 82, 39)
  if (n === 0) {
    ridge(a, 49, 85, 1.02)
    rock(22, 84, .67)
    rock(77, 84, .42)
    tuft(83, 83, .46)
  } else if (n === 1) {
    p('M49 43Q46 35 38 32Q25 28 33 21Q30 9 44 12Q48 2 60 10Q75 6 76 17Q86 25 68 26Q53 22 53 42Z', slate)
    f('M34 26Q29 21 36 20Q35 10 45 15Q50 4 61 13Q73 8 73 18Q68 14 63 20Q51 16 47 22Q37 20 34 26', stone)
    p('M7 82L29 58L39 36H60L71 59L94 83L60 79L41 85Z', slate)
    f('M11 81L30 59L40 39L48 40L32 69L34 61Z', stone)
    p('M38 37Q50 29 61 37L58 41L71 70L55 51L53 59L59 76L46 58L48 42L28 70L40 41Z', roof, 1.2)
    o(49, 37, 10, 2, sand)
    l('M47 38L37 52M53 40L51 55L54 66M56 41L64 59', 2.6, tile)
    l('M60 70l5 6M38 69l-7 8M67 56l15 19M56 24l5-2M24 63l-10 8')
    rock(24, 84, .68)
  } else if (n === 2) {
    p('M8 80L16 67L15 52L26 35L34 43L43 16L54 9L66 20L69 49L78 41L85 51L83 68L94 80L61 83L38 79L27 85Z', slate)
    f('M11 80L19 67L16 53L26 37L25 63ZM30 70L44 17L54 11L48 38L51 48L39 59L41 68ZM59 78L67 60L78 43L74 62Z', stone)
    f('M39 42L45 17L52 13L46 34ZM16 61L17 53L24 41Z', sun)
    l('M26 36L27 59L20 76M56 19L53 43L58 49L54 62M61 29L60 41M78 50L74 67M39 69L46 55M30 47L29 55')
    rock(55, 82, 1.21)
    tuft(79, 84, .94)
  } else if (n === 3) {
    a.meadow()
    p('M7 74Q23 31 45 44Q70 4 94 72L64 78L36 80Z', pine)
    f('M46 45Q65 16 78 42Q66 30 58 53ZM9 73Q22 37 42 45Q28 48 24 66Z', needles)
    p('M19 78Q48 21 79 77Q50 87 19 78Z', evergreen)
    f('M21 77Q47 30 68 64Q46 48 34 79Z', needles)
    l('M43 71q8-11 14-8M47 73l6-5M69 44q8 1 13 11M72 49l5 5')
    tuft(19, 81, .76)
    tuft(79, 81, .9)
  } else if (n === 4) {
    ridge(a, 34, 73, .68)
    ridge(a, 70, 72, .57)
    f('M47 50Q65 52 52 61C26 72 90 69 57 90L36 90C78 73 22 76 50 59Q58 53 47 50', sand)
    l('M47 50Q65 52 52 61C26 72 90 69 57 90M36 90C78 73 22 76 50 59')
    ridge(a, 22, 82, .4)
    ridge(a, 80, 83, .37)
  } else if (n === 5) {
    ridge(a, 39, 59, .6)
    ridge(a, 68, 63, .56)
    p('M8 49L28 40L46 45L60 39L91 48L88 71L76 76L74 84L37 80L29 86L15 77Z', glint)
    f('M10 50L29 55L34 78L29 84L26 65L22 79L16 76ZM40 58L49 56L48 73L46 68L42 77ZM65 52L81 54L73 82L73 60L64 72Z', water)
    p('M8 49L28 40L46 45L60 39L91 48L77 57L62 53L59 66L52 54L39 61L30 56L24 62L20 54Z', snow, 1.3)
    l('M30 56l7 23M52 54l1 21M59 66l-1 12M77 57l6-6M16 58l3 11', 1.5, river)
    l('M37 49l14 2 10-5M16 74l4 3M44 64l1 8M69 59l-4 7M68 79l3-8', 2, snow)
  } else if (n === 6) {
    p('M6 80L16 56L29 34L55 21L78 35L87 62L95 81L69 76L62 58L47 50L32 77Z', slate)
    f('M8 78L30 35L54 22L40 43L28 50L19 75ZM55 28L76 36L81 48L64 40Z', stone)
    p('M21 77L31 52L47 40L61 43L74 57L78 78Q54 85 21 77Z', outline)
    f('M25 76L34 56L48 43L39 58L36 60L31 72L35 78Z', slate)
    f('M32 79Q47 72 58 77L72 86L52 83L40 89L22 86Z', sun)
    l('M37 48l-5 12M47 41l-5 9M65 48l8 14M42 78h10M46 81l16 3')
    rock(15, 82, .87); rock(78, 82, 1.28); tuft(28, 42, .67)
  } else if (n === 7) {
    p('M5 67Q26 60 42 31Q70 37 93 66L62 78L35 69Z', stone)
    f('M10 66Q28 56 42 32Q36 54 52 61Z', sand)
    p('M6 81Q33 74 62 45Q72 66 95 79L73 76L52 84L32 80Z', sun)
    f('M61 49Q66 62 89 77L74 75L52 83Q67 67 61 49', stone)
    f('M15 79Q36 73 60 49Q43 75 31 78Z', sand)
    l('M17 65q17-5 24-18M69 56q7 11 15 13M68 62l7 8M66 66l4 4M26 87l12-1M55 87l14-3')
  } else if (n === 8) {
    cliff(a, 49, 81, 1.03)
    cliff(a, 47, 56, .79)
    f('M22 32L36 27L66 29L73 32L57 36L36 35Z', needles)
    tuft(38, 32, .72)
    rock(15, 82, .73); rock(74, 82, .47)
  } else {
    for (const [x, y, s, r] of [[43, 81, .72, -32], [57, 79, .81, 26], [46, 84, 1, 4], [56, 86, .53, 34], [39, 87, .43, -21]]) {
      at(x, y, s, () => {
        p('M-11-58L0-78L14-56L10-6L0 0L-13-5Z', glint)
        f('M-10-57L-1-74L2-48L-2-3L-12-6Z', water)
        f('M-10-58L-1-74L2-48Z', snow)
        f('M3-48L13-55L9-7L0-2Z', spire)
        l('M-11-58L2-48L14-56M2-48L-1-1')
        l('M-6-49L-8-14M-2-42v10', 2, snow)
      }, r)
    }
    rock(23, 87, .57); rock(77, 87, .75)
  }
}
