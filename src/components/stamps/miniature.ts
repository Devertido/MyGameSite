import { wash } from '../mapArt.ts'
import type { Plate } from './pen.ts'

// Light from the upper left. Keep the roof, cornice and arch edges distinct even at map scale.
export const miniature: Plate = (a, index) => {
  const { at, p, f, o, l, outline, snow, sun, stone, slate, roof, tile, tileShade, sand,
    pine, needles, evergreen, river, water, spire } = a
  const gold = '#ffc04d'
  const recess = '#22151d87'
  const cylinder = (left: number, right: number) => wash(left, 0, right, 0, stone, snow, sun, stone, slate)
  const enamel = wash(39, 23, 73, 46, water, river, spire)
  function ground(radius: number) {
    a.shade(64, 105, radius)
    at(60, 104, radius / 50, () => {
      p('M-50-2-40-7-23-7-12-10 27-9 43-5 50 0 33 1 23 4-14 3-32 1Z', pine, 1.4)
      f('M-43-3-30-5-16-4-30-2Z M21 1 36-3 42-2Z', needles)
      o(1, -3, 38, 5, '#23151760')
    })
  }
  function star(x: number, y: number, scale: number, border = false) {
    at(x, y, scale, () => {
      const rays = 'M0-11 2-3 7-7 3-2 11 0 3 2 7 7 2 3 0 11-2 3-7 7-3 2-11 0-3-2-7-7-2-3Z'
      if (border) p(rays, gold, 1.9)
      else f(rays, gold)
      f('M0-9V0H-8L-2-2Z', snow)
    })
  }
  function flag(x: number, y: number, scale: number) {
    at(x, y, scale, () => {
      l('M0 0V19', 2.6)
      p('M0 1Q7-2 13 2T27 3L21 8 24 13Q19 15 12 11T0 10Z', wash(0, 0, 24, 5, tile, roof, tileShade, roof))
      f('M2 2Q7 1 13 4L10 8 7 4 2 6Z', gold)
      o(0, 0, 1.7, 1.7, gold, 1.3)
    })
  }
  function slit(x: number, y: number, scale: number) {
    at(x, y, scale, () => {
      p('M-3 6V-3Q-3-6 0-8Q3-6 3-3V6Z', '#221924', 1)
      f('M-1.7 4V-3L0-5V4Z', gold)
      l('M-4 7H4', 1.8, snow)
    })
  }
  function door(x: number, y: number, scale: number) {
    at(x, y, scale, () => {
      p('M-13 0V-12Q-13-22 0-29Q13-22 13-12V0Z', cylinder(-13, 13), 1.8)
      p('M-9 0V-12Q-9-19 0-24Q9-19 9-12V0Z', wash(0, -22, 0, 0, '#251a20', '#82401f', tileShade))
      f('M-8 0V-13Q-8-19 0-23L5-19Q-5-18-5-10V0Z', recess)
      l('M0-23V0M-8-14H-3M3-14H8M-8-5H-4M4-5H8', 1.5)
      l('M-4-15V-2M4-18V-2', .9, tile)
      o(-2.8, -10, 1.3, 1.3, gold)
      p('M-3-30H3L2-25H-2Z', sand, 1.3)
    })
  }
  function cone(x: number, y: number, scale: number, height = scale) {
    at(x, y, scale, () => {
      p('M-29 0Q-11-17-2-42H2Q10-19 29 0Q1 10-29 0Z',
        wash(-21, -10, 22, 0, roof, tile, roof, tileShade, '#381f28'), 2.5)
      f('M-26 0Q-9-19-1-41L-7-4Z', '#ffac4844')
      f('M-26 0Q0 4 26 0Q3 8-26 0Z', recess)
      l('M-18-11Q-2-6 17-11M-11-22Q0-19 11-22M-26 0Q0 4 26 0', 1.45)
      l('M-12-16-4-32M-18-5-15-8M-13-10-5-9M-22 0-12 1', 1.6, sand)
      l('M7-28 11-22M10-14 12-10M14-5 17 1M-4-7-6 1', 1.1, tileShade)
      o(0, -42, 2.8, 2.8, gold, 1.7)
    }, 0, height)
  }
  function tower() {
    ground(41)
    flag(60, 8, .87)
    p('M39 57H81L82 89 87 96V103Q62 110 33 103V96L38 89Z', cylinder(36, 83), 2.3)
    f('M39 62H81V79Q53 71 39 70Z', recess)
    f('M39 88Q60 93 81 88L86 96Q59 101 34 96Z', cylinder(33, 86))
    l('M39 70H48V66M39 82H45M71 80H81M76 80V85M81 89Q60 93 38 89M34 97Q60 101 86 97', 1.3)
    l('M39 91 48 92M41 83H46M36 96 48 97M48 77V83', 1.3, snow)
    p('M32 51H88V60L82 66Q59 71 38 66L32 60Z', cylinder(33, 88), 2)
    f('M34 59Q60 64 86 59L81 65Q60 70 40 65Z', recess)
    l('M34 59Q59 64 86 59M41 60V65M50 61V67M70 61V67M79 60V65', 1.6)
    p('M33 40H87V56Q60 61 33 56Z', cylinder(32, 87), 2)
    f('M34 40H86V50Q53 45 34 44Z', recess)
    slit(44, 50, .72)
    slit(60, 51, .83)
    slit(76, 50, .72)
    cone(60, 40.5, 1.14, .62)
    door(59, 105, .92)
    a.tuft(32, 103, .83)
    a.tuft(86, 103, .66)
    a.tuft(94, 104, .41)
    l('M51 108H68M57 111H75', 1.5)
  }
  function house() {
    ground(53)
    p('M74 23H88V55H74Z', cylinder(74, 88))
    p('M72 21H91V28H72Z', stone)
    f('M75 29H87V34L75 30Z', recess)
    l('M78 34H88M79 28V34')
    p('M14 62 43 26 104 59V97L70 104 14 98Z', wash(20, 50, 60, 105, snow, sand, stone), 2.2)
    f('M69 65 103 59V96L69 103Z', wash(84, 66, 90, 105, outline, slate, stone))
    f('M15 71 41 30 69 66 104 58V73L70 80 43 47 16 81Z', recess)
    p('M43 25 89 36Q94 51 111 65L69 71Z', wash(72, 30, 80, 69, tile, roof, tileShade), 2.6)
    f('M46 27 87 37 90 42 53 35Z', '#ffc05670')
    l('M55 42 92 46M59 51 99 54M64 60 104 60M74 33 78 44M82 46 87 53M73 53 77 60M93 54 97 60', 1.25)
    l('M56 44 78 46M62 53 74 54M66 62H76M49 29 84 37', 1.2, tile)
    p('M7 69Q26 52 38 23L44 22Q56 47 77 69L68 75 41 37 15 73Z', wash(10, 62, 69, 62, roof, tile, roof, tileShade), 2.6)
    l('M12 67Q29 49 40 26M42 26 50 40', 1.8, sand)
    l('M41 39V70M21 65 65 68M19 70V96M66 73V100M101 70V95M15 91 30 92M57 94 67 95 99 91M23 63 33 55V67M54 65V56M22 69 31 77M62 70 54 78M81 71V98', 2.8)
    o(42, 58, 5, 5, spire, 1.7)
    l('M42 54V62M38 58H46', 1.2, gold)
    door(43, 101, .91)
    p('M84 76 97 75V87L84 88Z', wash(88, 75, 90, 88, tile, gold, snow), 1.5)
    l('M90 76V87M84 82H96', 1.4)
    l('M83 89 98 88', 1.6, sand)
    a.tuft(20, 101, .75)
    a.tuft(96, 100, .95)
    a.tuft(105, 101, .47)
    f('M36 102 49 103 59 110 32 108Z', stone)
    l('M31 103H50M30 107H44M48 109H55', 1.4)
  }
  function cave() {
    ground(53)
    p('M9 93 18 63 33 53 37 38 57 26 79 33 91 49 99 53 111 91 100 100 17 99Z',
      wash(31, 42, 77, 94, sun, stone, slate, outline), 2.5)
    f('M15 84 20 64 34 54 40 40 56 29 53 51 37 61Z', sun)
    f('M53 51 56 29 76 35 83 49 66 43Z', stone)
    f('M82 49 99 57 108 91 93 88 80 62 62 54Z', recess)
    f('M20 64 37 56 47 48 36 60Z M94 56 98 57 102 71Z', snow)
    p('M21 96 26 77 41 56 61 48 79 55 95 79 99 96Z', wash(33, 64, 83, 86, stone, sand, slate), 2)
    f('M27 77 42 57 61 49 77 56 60 53 44 61Z', snow)
    p('M30 98 35 78 48 62 62 58 76 65 87 81 90 98Z', wash(35, 96, 75, 69, tileShade, '#37282d', '#161521'), 2.2)
    f('M38 98 43 81 51 71 67 67 79 84 82 98Z', wash(60, 70, 60, 97, '#100f19', '#211a21', '#614135'))
    f('M46 62 50 74 54 59 57 61 59 68 63 58 61 54Z', stone)
    f('M46 62 50 74 49 63Z M57 61 59 68 59 60Z', sand)
    l('M29 70 37 75M39 59 44 65M76 58 73 63M86 68 81 73M94 81 87 84M60 32 66 41 71 43M27 66 35 59M21 72 19 82', 1.5)
    p('M32 46 37 35 53 25 60 27 69 24 83 33 86 41 72 38 66 43 55 37 43 46 40 43Z', wash(50, 27, 54, 44, needles, pine, evergreen), 1.5)
    f('M39 37 53 27 59 31 48 32 43 38Z M63 29 69 26 79 34Z', needles)
    f('M49 94 78 94 56 99 78 104 51 111 38 110 62 104 43 99Z', wash(60, 94, 60, 110, slate, stone, sand))
    p('M11 98 19 83 31 81 38 95 33 101Z M76 100 81 89 93 85 105 98 99 103Z', slate)
    f('M16 94 21 85 30 83 24 90Z M81 96 83 91 93 87 91 92Z', sand)
    a.tuft(17, 101, .78)
    a.tuft(99, 102, .7)
    a.tuft(104, 94, .6)
    l('M34 81 38 93', 2.4)
    o(35, 78, 10, 11, '#ff89262b')
    p('M34 83Q28 80 34 70Q34 77 38 76Q40 81 34 83Z', tile, 1.1)
    f('M34 82 34 77 37 81Z', gold)
  }
  function gate() {
    ground(55)
    f('M50 90H70L81 107 39 108Z', wash(0, 90, 0, 108, slate, stone, sand))
    p('M29 48H91V102H80V83Q80 63 60 62Q40 63 40 83V102H29Z', wash(51, 49, 59, 92, slate, stone, sun), 2)
    p('M41 102V82A19 19 0 0 1 79 82V102L71 95V84Q71 71 60 71Q49 71 49 84V95Z',
      wash(43, 78, 77, 90, '#251d20', outline, slate, stone), 1.5)
    f('M48 95V83Q48 70 60 70Q72 70 72 83V95Z', wash(0, 70, 0, 95, stone, sand, snow))
    for (let x = 48; x <= 72; x += 6) {
      const y = 66 + Math.abs(x - 60) / 2
      f('M' + (x - 1.4) + ' ' + y + 'h2.8V81l-1.4 4-1.4-4Z', '#261e21')
      l('M' + (x - .7) + ' ' + (y + 1) + 'V80', .65, stone)
    }
    l('M44 74H76M44 79H76', 2)
    p('M36 102V82A24 24 0 0 1 84 82V102H78V82A18 18 0 0 0 42 82V102Z', wash(44, 66, 77, 88, snow, sun, stone), 1.8)
    l('M41 68 46 71M49 61 52 66M71 61 68 66M79 68 74 71M40 85H42M78 85H80M41 92 48 90M78 92 73 90', 1.1)
    f('M38 98 49 94 71 94 76 99 62 97 49 101Z', '#51332062')
    p('M34 55V40H45V46H52V40H68V46H75V40H86V55Z', sun, 2)
    l('M36 56H84M39 60H81', 1.5)
    l('M53 42H66M45 48H51M69 48H75', 1.5, snow)
    for (const x of [27, 93]) {
      at(x, 0, 1, () => {
        p('M-11 49H11L12 93 15 98V104Q0 107-15 104V98L-12 93Z', cylinder(-13, 13), 2.2)
        f('M-10 58H10V70L-10 64Z', recess)
        l('M-14 98Q0 101 14 98M-12 93Q0 96 12 93M-11 81H-4V86M7 74H11M7 88H11', 1.3)
        l('M-10 94-3 95M-10 83H-5', 1.3, snow)
        slit(0, 74, .77)
        p('M-16 46H16V55L11 61H-11L-16 55Z', cylinder(-16, 16), 2)
        f('M-15 54Q0 57 15 54L11 60H-11Z', recess)
        l('M-15 54Q0 57 15 54M-9 55V59M0 55V60M9 55V60', 1.3)
        flag(0, 12, .58)
        cone(0, 48, .64)
      })
    }
    p('M52 48H68V57Q67 63 60 66Q53 63 52 57Z', wash(52, 48, 68, 60, tile, roof, tileShade), 1.6)
    star(60, 56, .54)
    a.tuft(14, 105, .54)
    a.tuft(105, 105, .6)
    l('M44 106H69M51 109H79M56 100H60M66 102H72', 1.5)
  }
  function temple() {
    ground(51)
    for (const x of [0, 120]) {
      at(x, 0, x ? -1 : 1, () => {
        p('M17 76 32 50 50 64V99H17Z', stone)
        p('M9 80 26 53 43 54 44 80Z', wash(23, 53, 30, 80, x ? river : water, river, spire))
        l('M14 76H40M19 69H37M24 62H40', 1.5, spire)
        p('M13 80H44V101H13Z', wash(12, 84, 38, 93, x ? stone : sun, stone, slate))
        f('M14 81H39V90L14 84Z', recess)
        slit(23, 91, .7)
      }, 0, 1)
    }
    p('M36 43H84V102H36Z', cylinder(36, 84), 2.2)
    f('M37 46H83V57L37 51Z', recess)
    slit(43, 58, .67)
    slit(77, 58, .67)
    l('M60 15V25', 2.6)
    star(60, 12, .8, true)
    p('M31 44Q33 29 60 20Q87 29 89 44Z', enamel, 2.5)
    f('M36 42Q40 27 58 23Q46 32 46 42Z', '#fffee466')
    f('M62 23Q86 32 87 42H75Z', '#12172e60')
    l('M59 23Q52 32 52 43M61 23Q69 33 69 43', 1.3, gold)
    p('M30 43H90V49H30Z', wash(31, 43, 90, 49, tile, sand, gold, tileShade), 1.8)
    f('M38 74H82V100H38Z', wash(0, 77, 0, 100, outline, slate, stone))
    p('M30 77 60 51 90 77V81H30Z', enamel, 2)
    p('M33 76 60 57 87 76V78H33Z', wash(60, 57, 60, 77, slate, sun, snow), 1.6)
    o(60, 69, 5.7, 5.7, spire, 1.4)
    star(60, 69, .47)
    for (const x of [41, 79]) {
      at(x, 0, 1, () => {
        p('M-5 79H5V100H-5Z', cylinder(-5, 5))
        f('M-4 81H4V87L-4 84Z', recess)
        p('M-8 78H8V82H-8Z M-7 96H7V99H-7Z', sun, 1.3)
      })
    }
    door(60, 100, .7)
    p('M36 99H84L92 109H28Z', cylinder(29, 92), 2)
    l('M34 102H86M31 105H89', 1.3)
    a.tuft(19, 103, .82)
    a.tuft(99, 103, .78)
  }
  at(0, 0, 100 / 120, [tower, house, cave, gate, temple][index])
}
