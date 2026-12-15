import type { Pen, Plate } from './pen.ts'
import { architecture } from './architecture.ts'
import { plant } from './botany.ts'
import { cliff } from './terrain.ts'
import { skiff } from './water.ts'

export const hamlet: Plate = (a, n) => {
  const { cottage, tent, pier, dome } = architecture(a)
  const { p, f, l, o, at, tuft, rock, meadow, shade, sun, sand, stone, slate, tile, roof, tileShade, water, river } = a
  if (n === 3 || n === 9) a.ripples()
  else if (n === 8) shade()
  else meadow()
  if (n === 0) {
    plant(a, 9, 73, 67, .59)
    cottage(40, 76, 1.23)
    l('M11 72l6 6 18 5M13 68v9M21 74v8M31 77v8M62 79l25-5M65 75v8M75 72v9M84 69v10', 2.5, tileShade)
    tuft(18, 76, .69); tuft(58, 82, .54)
  } else if (n === 1) {
    cottage(44, 50, .8); cottage(67, 58, .76, true)
    cottage(24, 67, .77, true); cottage(49, 76, .84); cottage(78, 80, .67)
    tuft(17, 78, .87); tuft(54, 83, .63)
  } else if (n === 2) {
    for (const [x, y, s] of [[24, 65, .55], [40, 61, .66], [61, 62, .52], [74, 71, .64]]) plant(a, 0, x, y, s)
    cottage(40, 75, .98); cottage(65, 81, .79, true)
    plant(a, 0, 19, 83, .43); tuft(82, 82, .72)
  } else if (n === 3) {
    plant(a, 5, 25, 63, .53)
    cottage(43, 60, .96, true)
    pier(43, 76, 1.09)
    a.pennant(75, 64, 1)
    skiff(a, 65, 83, .64)
  } else if (n === 4) {
    cliff(a, 45, 61, .92)
    cliff(a, 39, 37, .64)
    cottage(36, 76, .86, true); cottage(68, 73, .83)
    rock(17, 76, 1.15); rock(23, 81, .87); rock(75, 81, .74)
  } else if (n === 5) {
    tent(48, 54, .96); tent(27, 74, .74); tent(75, 74, .7)
    l('M37 85l24-6M41 79l17 6', 3.6, tileShade)
    p('M42 78Q36 71 45 64L44 71Q51 65 49 58Q64 71 55 79Q48 83 42 78Z', roof)
    f('M44 78L51 67L54 78Z', tile)
    o(49, 77, 3, 3, sand)
  } else if (n === 6) {
    plant(a, 9, 32, 63, .63)
    for (const [x, y, s] of [[64, 59, 1], [29, 77, .92], [55, 82, .91], [79, 78, .78]]) {
      at(x, y, s, () => {
        p('M-13-2Q-14-26 0-28Q14-26 13-2Q0 3-13-2Z', sand)
        f('M0-27Q9-21 4 0L12-3Q13-22 0-27Z', stone)
        l('M-9-20Q0-17 9-20M-11-15Q0-12 11-15M-12-10Q0-7 12-10M-14-4Q0-1 14-4', 1.3)
        o(0, -6, 3, 3, slate, 1.4)
      })
    }
    l('M76 34l3 1M62 25l2-2M53 31l-2-1', 2.8)
  } else if (n === 7) {
    p('M10 70Q33 52 54 43Q77 35 94 70L71 77L25 81Z', a.pine)
    f('M33 90Q70 70 49 64Q32 58 66 52Q49 57 55 61Q83 70 56 90Z', sun)
    cottage(66, 50, .66, true); plant(a, 7, 80, 52, .41)
    cottage(26, 74, .78); tuft(22, 79, .74); tuft(79, 72, .85)
  } else if (n === 8) {
    p('M5 78Q40 46 66 52L95 78Q49 95 5 78Z', sand)
    o(49, 76, 32, 7, river); o(47, 76, 28, 5, water)
    plant(a, 4, 32, 71, .72, -6)
    dome(61, 66, .67)
    tent(77, 72, .53)
    tuft(21, 74, .64); tuft(71, 78, .68)
  } else {
    pier(39, 72, .92)
    cottage(26, 57, .73); cottage(52, 58, .86, true)
    l('M69 70L67 29M91 70L89 36', 2.5)
    p('M67 36Q78 45 89 41Q89 84 67 36Z', a.glint)
    l('M72 40l13 14M79 41l9 8M77 42l-2 5M86 43l-7 9M88 49l-5 7')
    skiff(a, 40, 82, .58)
    skiff(a, 76, 87, .41, -14)
  }
}

function wheel(a: Pen, x: number, y: number, s: number) {
  a.at(x, y, s, () => {
    a.o(0, 0, 21, 21, a.tileShade, 2)
    a.o(0, 0, 16, 16, a.slate, 1.6)
    for (let r = 0; r < 360; r += 30) a.at(0, 0, 1, () => {
      a.p('M-1-18H1V0H-1ZM-3-24H3V-19H-3Z', a.stone, 1)
    }, r)
    a.o(0, 0, 5, 5, a.sand, 2)
  })
}

export const house: Plate = (a, n) => {
  const { cottage, arch, dome } = architecture(a)
  const { p, f, l, o, at, tuft, rock, sun, snow, sand, stone, slate, tile, roof, tileShade, outline } = a
  if (n === 1 || n === 7) a.ripples()
  else if (n === 0 || n === 9) a.meadow()
  else a.shade(50, 84)
  if (n === 0) {
    p('M31 78L39 28H60L69 78Q52 84 31 78Z', sun)
    f('M52 29H59L68 78L55 80Z', stone)
    p('M30 33Q33 14 49 11Q66 17 69 33Z', roof)
    f('M34 31Q39 16 50 13Q42 22 44 31Z', tile)
    arch(49, 81, 1)
    for (const angle of [35, 125, 215, 305]) at(49, 43, 1, () => {
      p('M-11-38H0V-9H-11Z', snow, 1.5)
      l('M-6-36V-10M-10-30H0M-10-23H0M-10-16H0', 1.1, stone)
      l('M0-40V0', 3)
    }, angle)
    o(49, 43, 5, 5, sand, 2); tuft(29, 80, .76)
  } else if (n === 1) {
    p('M30 74L40 30H60L70 74Z', snow)
    f('M54 32H60L69 73L57 74Z', stone)
    p('M37 43H63L66 55H34Z', roof)
    p('M36 30V17H64V30Z', sand)
    l('M43 18V29M57 18V29M31 30H69M33 33H67', 2.6)
    p('M32 18L50 6L68 18Z', roof)
    l('M29 21l-16-6m15 10-20 2m64-6 15-6m-15 10 20 2', 2, stone)
    arch(49, 73, .98)
    rock(29, 76, 1.32); rock(64, 75, 1.08); rock(79, 75, .81)
  } else if (n === 2) {
    cliff(a, 49, 76, 1)
    rock(41, 51, 2.87); rock(67, 49, 1.8)
    p('M29 77L34 42H66L71 77Z', outline)
    p('M23 76L28 38H72L77 76H67L63 48H37L33 76Z', tileShade)
    l('M30 43H70M33 49L29 74M68 49L72 74', 3, stone)
    p('M40 68L60 68L77 91L23 91Z', stone)
    l('M43 69L32 91M57 69L68 91M37 73H63M34 78H67M30 85H71', 2.8)
    rock(16, 79, 1.2); rock(82, 79, .87)
  } else if (n === 3) {
    cottage(43, 82, 1.53)
    p('M20 58V38L30 25L44 38V58Z', sun)
    p('M15 41L30 21L49 41L43 42L30 30L21 42Z', roof)
    l('M30 37V55M22 46H40M21 55H42M67 40H92M73 40V51M87 40V51', 2.6)
    p('M69 50H91V71H69Z', tileShade)
    p('M73 55H84V66H75ZM84 57Q95 59 84 64Z', sand, 1.3)
    l('M77 58v5m4-5v5', 1, roof)
    tuft(20, 85, .74)
  } else if (n === 4) {
    plant(a, 0, 68, 67, .67); plant(a, 0, 83, 68, .42)
    cottage(37, 76, 1.17, true)
    for (const [x, y] of [[47, 77], [63, 77], [55, 65]]) at(x, y, 1, () => {
      p('M-3-7L20-14L28-9V-2L1 7Z', tileShade)
      l('M2-5L20-11M8-2L24-8', 1.7, stone)
      o(0, 0, 7, 7, sun, 1.7); o(0, 0, 3, 3, stone, 1)
    })
  } else if (n === 5) {
    p('M16 43H84V83H16Z', tileShade)
    p('M22 44H78V67H22Z', slate)
    p('M10 43L24 20H76L90 43Z', roof)
    for (let i = 0; i < 7; i++) at(10+i*11.4, 43, 1, () => {
      if (i%2 === 0) f('M0 0l'+(14-4*i)+'-22h7.4L11 0Z', snow)
      p('M0 0H11.4V3Q6 12 0 3Z', i%2 === 0 ? snow : tile, 1.3)
    })
    for (let i = 0; i < 9; i++) o(25+i*6, 63-(i%2)*3, 4, 4, i < 4 ? a.needles : tile, 1.3)
    p('M14 65H86V70H14ZM17 72H83V81H17Z', stone)
    l('M23 76H62M67 76H76', 1.7)
  } else if (n === 6) {
    p('M54 61L61 15H76L81 64ZM57 20V12H79V20Z', slate)
    l('M63 25h8m-5 4h8M59 33h9M60 16h14', 2, sun)
    cottage(36, 75, 1.19, true)
    p('M47 77V50Q61 34 77 50V77Z', stone)
    p('M53 75V56Q61 43 71 56V75Z', outline)
    f('M55 74L57 59L61 65L65 55L69 74Z', tile)
    f('M58 74L63 64L66 74Z', sand)
    p('M54 84L59 79V74L45 73L40 66H90L82 73L71 74V79L77 84Z', slate)
    l('M45 68H84', 2, snow)
  } else if (n === 7) {
    cottage(43, 73, 1.51)
    wheel(a, 68, 60, 1.03)
    l('M45 80q8 4 15 0M72 80q7-5 17-1', 2.8, snow)
    rock(18, 77, .89)
  } else if (n === 8) {
    dome(45, 81, 1.22, a.spire, a.glint)
    p('M45 35L77 10L88 25L54 42Z', stone)
    p('M69 14L80 7L92 24L80 31Z', tileShade)
    l('M76 13l9 13M51 34l19-14', 2.6, sand)
    o(45, 39, 7, 7, a.spire, 2); o(45, 39, 4, 4, a.glint)
    p('M15 49H75V55H15Z', stone)
    l('M20 44v6m10-6v6m10-6v6m10-6v6m10-6v6m10-6v6', 1.9)
    rock(76, 82, .92)
  } else {
    plant(a, 0, 32, 73, .78); plant(a, 0, 71, 72, .67)
    cottage(50, 80, 1.28)
    p('M42 54V43L50 35L58 43V54Z', sun)
    l('M39 45L50 32L61 45M49 43v7M44 47h11', 2.3)
    tuft(20, 81, .88); tuft(80, 80, .9)
  }
}
