import { towers, towerRoofs } from '../../domain/mapCatalog.ts'
import { wash } from '../mapArt.ts'
import type { Plate } from './pen.ts'

// The projecting galleries, parapets and roofs share an eave line. The light
// comes from the upper left on both the cylindrical and the three-quarter view.
export const tower: Plate = (a, index, roof = towerRoofs[0]) => {
  const { round, wood, engraved: cut, covered } = towers[index]
  const { p, f, l, o, at, outline: ink, snow, stone, slate, sand, sun } = a
  const { color, light, dark } = roof
  const black = cut ? '#241d1a' : '#291c22'
  const grain = cut ? ink : '#60311f'
  const glint = cut ? snow : wood ? '#ffcf83' : snow
  const warm = cut ? sun : wood ? '#c77b3c' : stone
  const bright = cut ? snow : wood ? '#eea45a' : snow
  const mid = cut ? stone : wood ? '#9f552a' : stone
  const shade = cut ? ink : wood ? '#552d20' : slate
  const shadow = '#26161966'
  const beam = wash(0, 46, 0, 55, bright, warm, shade)
  const wall = wash(24, 58, 55, 86, bright, cut ? snow : warm, mid)
  const flank = wash(61, 55, 78, 83, black, shade, cut ? ink : mid)
  const cylinder = wash(26, 0, 72, 0, mid, bright, cut ? snow : warm, mid, shade)
  const gold = wash(-3, 0, 3, 0, snow, '#f7bd47', '#b36121')
  const step = covered ? 0 : -7

  function pennant(x: number) {
    at(x, 11, .85, () => {
      l('M0 0V29', 2.1)
      p('M0 2C11-3 16 10 30 4L24 10 28 15C15 18 11 5 0 11Z', wash(0, 0, 26, 7, a.tile, a.roof, a.tileShade, a.roof), 1.6)
      l('M2 3Q6 1 13 6M19 10L23 10', 1.1, sand)
      o(0, 0, 1.8, 1.8, sand, 1.2)
    })
  }
  function finial(x: number) {
    at(x, 7, 1, () => {
      p('M-3 3L0-4 3 3Z', gold, 1.3)
      o(0, 1, 2.3, 2.3, sand, 1)
      o(-.7, .4, .8, .8, snow)
    })
  }
  function windowAt(x: number, y: number, s = 1) {
    at(x, y, s, () => {
      f('M-3.6 5V-2Q-3.6-5 0-7Q3.6-5 3.6-2V5Z', black)
      f('M-1.6 5V-1L0-4 1-2V5Z', cut ? snow : '#ffb53d')
      l('M-4 6H3', 1.25, glint)
      l('M-4 7H4', 1.15)
    })
  }
  function entrance(x: number, y: number) {
    at(x, y, 1, () => {
      if (wood) {
        p('M-10 0V-21H10V0Z', shade, 1.6)
        p('M-12-19V-23H12V-19Z', bright, 1.4)
        l('M-9-18V-1M9-17V-1', 1.3, warm)
      } else {
        p('M-11 0V-12Q-11-21 0-26Q11-21 11-12V0Z', wash(-10, -8, 11, -5, mid, snow, sun, shade), 1.6)
        l('M-11-10H11M-9-18L-5-15M9-18L5-15', 1.35)
        p('M-3-26H3L2-21H-2Z', sun, 1.3)
      }
      const opening = wood ? 'M-7 0V-18H7V0Z' : 'M-7 0V-12Q-7-18 0-21Q7-18 7-12V0Z'
      p(opening, wash(0, -16, 0, 0, black, cut ? ink : '#853b24'), 1.6)
      l('M-5-1V-13M-1-2V-16M3-2V-15', .85, cut ? stone : '#bf7142')
      l('M-7-5H6M-7-13H6', 1.75, black)
      o(3, -9, 1.3, 1.3, sand, .75)
      p('M-9 0H9L12 3H-12Z', stone, 1.1)
      l('M-8 1H5', 1, snow)
    })
  }
  function barrel() {
    p('M29 37H71L72 80 77 86V90Q50 97 23 90V86L28 80Z', cylinder, 2.2)
    if (wood) {
      // Upright palisade timbers, iron straps and the flared stone footing.
      l('M32 42L31 83M37 44L36 83M43 45V84M50 43V84M57 43V84M64 42L65 84M68 43L69 83', 1.2, grain)
      l('M33 63L32 75M38 54V66M39 71V73M45 56V64M52 58V64M59 60V69M66 70V79', 1.25, glint)
      l('M35 55L34 68M41 74L40 81M47 60V67M62 67V76M67 58V64', .85, grain)
      p('M27 80Q50 86 73 80L77 86V90Q50 97 23 90V86Z', wash(24, 75, 76, 75, stone, snow, stone, slate), 1.6)
      p('M28 59Q50 65 72 59V63Q50 69 28 63Z', wash(29, 60, 70, 60, slate, snow, slate, ink), 1.4)
      for (const x of [31, 38, 50, 62, 69]) o(x, 64 - (x - 50) ** 2 / 169, .9, .9, ink)
    } else {
      l('M29 57Q34 59 43 59M34 59V64M28 68L38 69V74M52 62H64V67M62 69L72 68M31 76H40M67 74V81M36 81V85', 1.15, '#55402fac')
      l('M31 69L36 70M35 76H39M46 60H52M62 70H66', 1.45, snow)
      p('M28 79Q50 85 72 79L77 86Q51 93 23 86Z', cylinder, 1.35)
      l('M28 81L37 83M27 86L39 88', 1.3, snow)
    }
    f('M29 44H71V67Q59 59 29 56Z', shadow)
    if (cut) {
      f('M64 56L71 53 72 81 76 89 59 92 64 82Z', ink)
      l('M46 61L56 52M51 62L61 53M55 63L65 54M57 66L65 58M59 69L65 63M60 73L65 68M61 77L65 73M62 81L65 78M60 87L65 82', 1.2)
      l('M65 63L70 58M65 68L70 63M65 73L70 68M65 78L70 73M64 84L70 78M63 89L72 82', 1, sun)
    }
    entrance(48, 92)
  }
  function roundGallery() {
    at(0, step, 1, () => {
      for (let i = -2; i <= 2; i++) {
        const x = i * 10
        at(50 + x, 52 - i * i * .8, 1, () => {
          p('M-4-3H4V3L1 8H-2L-4 3Z', shade, 1.45)
          l('M-2 0V3L0 6', 1.2, warm)
        })
      }
      if (covered) {
        p('M22 32H78V48Q50 56 22 48Z', wood ? black : cylinder, 2.1)
        f('M23 34H77V47Q56 39 23 39Z', shadow)
        if (wood) {
          for (const x of [23, 34, 48, 62, 74]) {
            p('M' + x + ' 33h3v17h-3Z', warm, 1.3)
          }
          p('M22 43Q50 51 78 43V50Q50 58 22 50Z', cylinder, 1.5)
          l('M25 46Q48 53 73 46', 1.1, glint)
        } else {
          windowAt(31, 43, .63)
          windowAt(49, 45, .75)
          windowAt(68, 43, .63)
        }
      } else {
        p('M21 30V22L31 19V26L42 25V18H56V25L67 26V20L78 22V34Z', mid)
        o(50, 33, 29, 6, black, 1.5)
        pennant(41)
        if (wood) {
          for (let i = -3; i <= 3; i++) {
            at(50 + 8 * i, 34 - i ** 2 * .5, 1, () => {
              p('M-4 15V-3L0-9 4-3V15Z', i > 1 ? shade : i < 0 ? bright : warm, 1.5)
              l('M-2-2V8', 1, glint)
            })
          }
          p('M20 37Q50 46 80 37V42Q50 50 20 42Z', cylinder, 1.5)
        } else {
          p('M20 47V27L29 29V36L37 37V30L46 31V38H54V31L63 30V37L71 36V29L80 27V47Q51 57 20 47Z', cylinder, 2.15)
          l('M22 30L27 31M39 32H44M56 33H61M27 42L37 43V47M45 45H56M63 44L76 42', 1.15, glint)
          l('M30 40V45M50 42V48M70 40V45', 2.4)
        }
      }
      if (cut) l('M58 50L65 43M63 50L76 37M69 49L78 40M74 48L78 44', 1.15)
      p('M20 47Q50 55 80 47V51Q50 59 20 51Z', beam, 1.7)
      l('M23 49Q34 52 46 52', 1.2, glint)
    })
  }
  function keep() {
    p('M22 36L78 32V85L58 92 22 87Z', wall, 2.2)
    p('M58 44L78 37V85L58 92Z', flank, 1.7)
    if (wood) {
      l('M24 55L58 59M24 62L58 66M24 69L58 73M24 76L58 80M24 83L58 87M59 60L77 53M59 68L77 61M59 76L77 69M59 84L77 77', 1.3, grain)
      l('M25 64L36 65M31 72L40 73M29 79L42 81M39 59L51 60M51 75L55 76', 1.1, glint)
      p('M22 52L27 54 54 80V88L48 84 22 59Z', mid)
      p('M25 80L53 56 57 58 56 62 25 87Z', warm)
      l('M26 80L50 60M31 59L49 78', 1.4, glint)
      p('M60 77L76 54V62L60 85Z', mid, 1.35)
      for (const x of [20, 54, 74]) {
        at(x, x === 54 ? 92 : 87, 1, () => {
          p('M0 0V-42H6V0Z', wash(0, 0, 6, 0, warm, mid, shade))
          l('M1-30V-16M1-12V-5', 1, glint)
          o(3, -4, 1, 1, black)
        })
      }
      p('M19 84L58 89 81 82V87L58 94 19 89Z', shade)
      l('M21 86L55 90', 1.2, warm)
      windowAt(39, 61, .76)
    } else {
      l('M22 63L30 64V70M22 72L32 73M26 72V77M37 60L48 61V65M52 70H58M49 77H58M60 61L76 56M62 70L72 67V62M68 74L78 70M66 79L75 76', 1.15, '#32272199')
      l('M24 65L28 66M24 74H30M49 79H54M48 70H51', 1.45, snow)
      p('M23 79L58 84 78 77 82 83V87L58 94 18 89V85Z', wall)
      f('M58 85L78 78 81 83V86L58 93Z', shade)
      l('M18 85L58 90 82 83M58 84V93', 1.6)
      l('M22 84L32 85M47 87L56 88', 1.35, snow)
      windowAt(69, 64, .87)
      entrance(38, 90)
    }
    f('M23 42H77V57L59 68 23 57Z', shadow)
    if (cut) {
      l('M35 61L45 51M39 63L50 52M43 64L55 53M46 66L57 55M49 68L57 60M50 72L57 65M51 76L57 70M51 81L57 75M52 85L57 80', 1.1)
      l('M60 61L75 48M60 66L67 60M60 71L65 66M61 76L65 72M69 71L76 65M60 81L76 69M60 86L76 74M60 91L77 78', 1.15, stone)
    }
  }
  function squareGallery() {
    at(0, step, 1, () => {
      p('M16 43L84 39 77 51 58 61 23 56Z', shade, 2)
      l('M19 48L25 55M30 49L33 57M43 51L45 58M58 53V60M70 50L67 56M81 46L77 51', 2.5)
      l('M23 49L26 54M33 51L35 55M46 53L47 57', 1.5, bright)
      if (covered) {
        p('M17 29L83 26V45L58 55 17 49Z', wood ? black : wall, 1.9)
        if (wood) {
          for (const x of [17, 30, 43, 56, 69, 79]) {
            const y = x <= 56 ? 29 + (x - 17) / 7 : 35 - (x - 56) / 3
            p('M' + x + ' ' + y + 'h4v17h-4Z', x > 56 ? mid : bright, 1.25)
          }
          p('M16 41L58 47 84 38V46L58 55 16 49Z', wall)
          l('M18 44L56 49M60 49L81 42', 1.25, glint)
        } else {
          f('M58 34L83 27V45L58 54Z', flank)
          f('M18 31L59 36 82 29V37L58 45 18 36Z', shadow)
          windowAt(27, 41, .64)
          windowAt(46, 44, .64)
          windowAt(71, 41, .64)
        }
      } else {
        p('M16 27L16 20 24 18V24L32 22V16L43 14V21L55 22V16L66 18V24L75 25V20L84 22V32L57 42Z', mid, 1.8)
        p('M16 28L41 22 84 28 58 39Z', black)
        pennant(38)
        if (wood) {
          for (let i = 0; i < 9; i++) {
            const x = 16 + i * 7.5
            const y = i < 6 ? 29 + i : 33 - (i - 5) * 2.6
            at(x, y, 1, () => {
              p('M0 19V0L3.6-6 7.5 0V20Z', i >= 6 ? shade : i % 2 ? warm : bright, 1.3)
              l('M2 1V9', 1.1, glint)
            })
          }
          p('M15 36L59 42 85 33V39L59 48 15 42Z', beam)
        } else {
          p('M15 47V27L24 28V35L32 36V29L41 30V37L49 38V31L59 32 65 30V37L72 35V28L84 24V46L58 54Z', wall, 2)
          f('M58 33L64 31V39L74 36V29L83 26V46L58 53Z', flank)
          l('M18 29L22 30M34 31H39M51 33L57 34M18 41L29 42M34 44H44M47 46L56 47', 1.5, snow)
          l('M27 40V45M44 42V47M68 40V45', 2.4)
        }
      }
      f('M58 47L84 38V46L58 55Z', shadow)
      p('M14 46L58 52 85 43V48L58 57 14 51Z', beam, 1.9)
      l('M17 48L54 53M58 53V56', 1.35, glint)
      if (cut) l('M42 49L51 40M47 50L56 41M52 51L57 46M58 51L64 45M72 46L82 36M77 45L82 40', 1.3)
    })
  }
  function cone() {
    p('M16 34Q34 27 50 6Q63 25 84 34V37Q50 47 16 37Z', shade, 1.9)
    p('M14 34Q33 23 49 6H51Q65 23 86 34Q54 44 14 34Z',
      wash(20, 22, 76, 34, color, light, color, dark, black), 2.1)
    f('M21 34Q38 21 49 8L36 35Z', '#fff5be39')
    l('M23 30Q51 37 78 30M32 23Q50 29 68 23M40 16Q51 19 60 16', 1.2, dark)
    l('M27 31L37 33M38 24L43 25M36 27L45 15M47 29L49 28', 1.35, cut ? snow : light)
    l('M30 37L33 33M45 38L46 34M61 37L59 33M38 32L40 26M52 33L52 27M65 32L62 26M45 25L46 19M58 25L56 19', .95, ink)
    if (cut) {
      l('M26 32L41 18M32 33L48 11M38 34L48 17M45 35L49 23M50 35V20M54 35L53 25M58 34L54 17M64 33L57 19M70 33L62 22', 1.1, snow)
      l('M18 34Q51 42 82 34', 1.6)
    }
    finial(50)
  }
  function hip() {
    p('M13 30L49 7 87 28V33L58 42 13 35Z', shade, 1.8)
    p('M11 31L48 6 89 28 58 39Z', wash(35, 14, 48, 39, light, color, dark), 2.1)
    p('M48 6L58 39 89 28Z', wash(63, 12, 73, 34, color, dark, black), 1.6)
    f('M16 30L47 8 27 31Z', '#fff6d834')
    l('M21 24L55 30 78 23M32 17L52 21 67 17M41 12L50 14 58 12M26 26L21 32M39 28L36 35M50 29L50 37M34 25L38 19M46 27L47 20M62 28L66 35M70 26L77 32M61 19L66 26', 1.1)
    l('M15 30L54 36M20 27L43 12M47 10L54 34', 1.5, cut ? snow : light)
    if (cut) l('M26 30L43 14M31 31L44 17M36 32L45 19M42 33L48 23M48 34L50 27M59 35L52 12M64 33L55 14M69 32L61 18M74 30L67 20M79 29L73 24', 1.1, sun)
    finial(48)
  }
  function fir(x: number, y: number, s: number) {
    at(x, y, s, () => {
      f('M0-45L-6-29-3-31-10-19-6-21-14-8-8-10-16-2-2-4-1 1H2L2-5 14-2 8-12 12-10 5-24 9-22 3-33 5-31Z', ink)
      l('M-9-6L-4-10M-3-17L0-20M-5-14L-1-18M-2-27L0-30', 1.35, snow)
    })
  }

  a.shade(55, 91, 39)
  if (cut) {
    fir(18, 91, .96)
    fir(9, 92, .55)
    fir(83, 90, .8)
    fir(91, 92, .48)
    l('M4 92L30 90M20 95L43 93M62 96L95 91M70 97L83 96M41 98H57', 1.25)
  } else {
    f('M5 91L21 85 72 82 94 90 81 91 88 93 59 96 24 95Z', a.pine)
    f('M12 91L22 88 31 91 20 93Z M63 94L77 90 84 91Z', a.needles)
    o(54, 91, 32, 3.7, shadow)
  }
  if (round) {
    barrel()
    roundGallery()
    if (covered) cone()
  } else {
    keep()
    squareGallery()
    if (covered) hip()
  }
  if (!cut) {
    a.tuft(21, 91, .76)
    a.tuft(78, 90, .7)
    a.rock(72, 92, .49)
    l('M15 94L26 95M50 97H66M76 95L87 93', 1.2)
  }
}
