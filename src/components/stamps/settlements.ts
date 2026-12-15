import type { Plate } from './pen.ts'
import { architecture } from './architecture.ts'
import { plant } from './botany.ts'
import { cliff, ridge } from './terrain.ts'
import { ship, skiff } from './water.ts'

export const town: Plate = (a, n) => {
  const { cottage, tower, gate, wall, dome, pier } = architecture(a)
  const { p, f, l, shade, meadow, tuft, pennant, ripples, sun, stone, slate, tile, roof, sand, river, water, snow } = a
  if ([1, 7, 9].includes(n)) ripples()
  else if (n === 6) meadow()
  else shade(50, 84)
  if (n === 0) {
    pennant(51, 21, .7)
    tower(51, 68, 1.04, 'flat')
    tower(29, 66, .72); tower(73, 66, .72)
    dome(51, 66, .66, roof, tile)
    cottage(20, 74, .61); cottage(79, 74, .6)
    wall(50, 83, 1.12)
    tower(16, 81, .69); tower(84, 81, .69)
    gate(50, 86, .93)
    f('M46 54h8v8l-4 3-4-3Z', roof)
    l('M50 55v7m-3-4h6', 1.3, sand)
  } else if (n === 1) {
    tower(23, 61, .74, 'red')
    cottage(48, 52, .69, true); cottage(39, 63, .77)
    pier(34, 74, .82)
    ship(a, 69, 78, .7)
    a.rock(15, 72, .79)
  } else if (n === 2) {
    tower(49, 77, 1.06)
    tower(29, 72, .74); tower(74, 72, .9)
    tower(16, 80, .63); tower(86, 82, .48)
    wall(52, 83, .91)
    tower(40, 85, .68, 'red'); tower(62, 86, .68)
    gate(51, 87, .51)
  } else if (n === 3) {
    pennant(45, 33, 1.14)
    cottage(45, 61, 1.12, true)
    tower(62, 63, .68, 'flat')
    cottage(24, 73, .78); cottage(75, 75, .78)
    p('M30 81V52H68V81Z', sun)
    p('M24 57L35 43H63L73 57Z', roof)
    for (const x of [30, 44, 58]) {
      a.at(x, 57, 1, () => f('M0 0L8-13H14L7 0Z', snow))
    }
    l('M25 57H73M30 59H67', 1.8)
    for (const x of [37, 49, 61]) a.at(x, 80, 1, () => p('M-4 0V-12Q0-23 4-12V0Z', slate, 1.1))
    tuft(80, 82, .72); tuft(19, 79, .62)
  } else if (n === 4) {
    ridge(a, 35, 55, .62); ridge(a, 69, 61, .62)
    cliff(a, 50, 87, .97)
    tower(49, 52, .57)
    cottage(30, 56, .64); cottage(70, 57, .64)
    tower(18, 70, .6, 'flat'); tower(82, 70, .6, 'flat')
    wall(50, 70, .84); gate(50, 73, .8)
    p('M45 74H55L44 88H22Z', sun, 1.4)
    l('M42 77h10M37 80h12M31 84h15')
    a.rock(71, 84, .93)
  } else if (n === 5) {
    pennant(49, 23, .71)
    tower(49, 65, 1.13, 'flat', .9)
    wall(49, 67, .92)
    tower(25, 65, .84, 'flat'); tower(75, 65, .84, 'flat')
    p('M7 79L14 60L38 54L50 62L65 54L86 60L94 79L74 85L56 79L46 85L28 80L16 84Z', slate)
    p('M7 79L14 60L37 55L27 66L17 84Z', sun)
    p('M94 79L86 60L65 55L74 66L74 85Z', stone)
    gate(50, 85, .96)
    l('M16 65l-3 10M21 63l-3 10M84 65l5 11M78 65l4 13', 1.4)
  } else if (n === 6) {
    plant(a, 1, 53, 65, .68)
    plant(a, 7, 19, 70, .52); plant(a, 7, 82, 73, .58)
    dome(50, 73, .84, a.evergreen, a.needles)
    cottage(32, 79, .73); cottage(69, 80, .69)
    tuft(16, 81, .76); tuft(84, 81, .73); tuft(40, 83, .54)
  } else if (n === 7) {
    p('M7 73Q17 56 51 54Q86 51 93 72Q51 85 7 73Z', sun)
    plant(a, 4, 32, 66, .61, -13)
    tower(52, 59, .58, 'red')
    plant(a, 4, 70, 63, .44, 14)
    dome(48, 71, .68); dome(68, 70, .46); cottage(30, 71, .58)
    tuft(15, 72, .63); tuft(80, 72, .65)
    skiff(a, 68, 84, .29)
  } else if (n === 8) {
    cliff(a, 50, 86, 1)
    cliff(a, 48, 65, .74)
    dome(46, 44, .69)
    tower(26, 50, .49); tower(67, 51, .52)
    cottage(64, 64, .63, true); cottage(30, 64, .59)
    cottage(18, 80, .6, true); cottage(80, 81, .56)
    p('M44 61L56 61L64 86L33 86Z', sun)
    l('M43 64h14M41 68h17M39 72h21M37 77h24M36 82h26')
  } else {
    f('M35 31Q58 44 41 66L22 82L78 84Q54 63 60 54Q65 41 35 31Z', water)
    l('M35 31Q58 44 41 66L22 82M78 84Q54 63 60 54Q65 41 35 31', 1.4, river)
    tower(22, 56, .61); cottage(32, 62, .62)
    tower(80, 55, .53, 'red'); cottage(69, 59, .59, true)
    p('M11 61Q48 36 89 61V73H72Q49 42 28 73H11Z', sun)
    l('M12 64Q50 40 87 64M34 58l2 5M45 55l1 4M56 55l-1 4M67 58l-3 5', 1.5)
    tuft(16, 72, .76); tuft(83, 73, .71)
    l('M42 70l8-2M47 76l15-1', 1.8, snow)
  }
}

export const keep: Plate = (a, n) => {
  const { tower, gate, wall, dome, arch } = architecture(a)
  const { p, f, l, shade, pennant, rock, tuft, sun, stone, slate, roof, tile, sand } = a
  if (n === 5) a.ripples()
  else shade(50, 84)
  if (n === 0) {
    pennant(48, 24, .84)
    gate(50, 83, 1.52)
    p('M21 82V44H79V82Z', sun)
    f('M68 45H78V81H68Z', stone)
    arch(50, 83, 1.56)
    l('M30 51v9M43 51v6M56 51v6M69 51v9', 3)
    l('M21 67h8m-5-4h9m32 11h9m-8 4h3M20 45h59', 1.5)
    p('M16 84L20 64H26L25 84ZM73 84L74 64H80L84 84Z', stone)
  } else if (n === 1) {
    p('M28 48Q50 36 72 48V65Q50 47 28 65Z', stone)
    l('M30 52Q50 41 70 52M45 44v12M55 44v12')
    tower(25, 84, 1.08); tower(75, 84, 1.08, 'red')
    tuft(39, 85, .67); rock(62, 85, .59)
  } else if (n === 2) {
    for (const x of [32, 60]) a.at(x, 82, 1, () => {
      p('M-6 0L-2-42H4L1 0Z', stone)
      l('M-2-3L0-35')
    })
    l('M30 78L61 46M34 46L60 79', 4)
    p('M23 44V25H69V44Z', sun)
    p('M17 29L44 8L76 29Z', a.spire)
    f('M22 27L44 10L37 27Z', a.glint)
    l('M26 33H65M18 43H73', 4)
    l('M26 39H65M68 44L79 82M73 44L85 82M71 52h5m-3 7h5m-3 7h6m-4 7h6', 2)
    pennant(69, 32, .85); tuft(20, 82, 1); rock(60, 84, .92)
  } else if (n === 3) {
    cliff(a, 49, 88, 1)
    tower(39, 56, .7); tower(65, 54, .73, 'flat')
    gate(53, 58, .66)
    rock(16, 85, .93); tuft(61, 87, .87)
  } else if (n === 4) {
    wall(50, 76, 1.22)
    tower(19, 78, .96, 'flat'); tower(81, 78, .96, 'flat')
    pennant(18, 32, .94)
    rock(40, 79, .55); tuft(66, 81, .67)
  } else if (n === 5) {
    pennant(55, 31, 1.02)
    tower(55, 60, .71, 'flat')
    p('M16 55L40 44L83 51L94 70L61 78L6 71Z', slate)
    p('M16 55L58 59L61 78L6 71Z', stone)
    l('M16 59L55 63M63 63l20-7', 1.8)
    l('M22 65l1-2M35 67v-3M47 69v-3M71 67v-3M82 63v-3', 3.6)
    tower(26, 59, .6, 'red'); tower(76, 57, .5, 'flat'); rock(13, 74, .61)
  } else if (n === 6) {
    dome(50, 69, 1.12, roof, tile)
    tower(18, 80, .72, 'red'); tower(82, 80, .72, 'red')
    dome(33, 81, .53); dome(67, 81, .53)
    dome(50, 84, .7, slate, sand)
  } else if (n === 7) {
    a.meadow()
    tower(30, 61, .73, 'red'); tower(70, 61, .73, 'red')
    for (let x = 11; x<=89; x += 6) a.at(x, 78, 1, () => p('M-3 0V-21L0-26L3-21V0Z', stone, 1.4))
    l('M9 64H91M9 73H91', 2.5, a.tileShade)
    gate(50, 83, .84)
    pennant(50, 50, .85)
  } else if (n === 8) {
    ridge(a, 51, 77, .94)
    tower(33, 81, .74, 'flat'); tower(69, 81, .67, 'flat')
    gate(51, 86, .8); rock(19, 84, 1.13); rock(79, 85, 1.06)
  } else {
    gate(50, 84, 1.22)
    tower(21, 85, .98, 'red'); tower(79, 85, .98, 'red')
    p('M41 41L50 36L59 41V52L50 60L41 52Z', roof)
    l('M50 41V54M44 47H56', 2.3, sand)
  }
}
