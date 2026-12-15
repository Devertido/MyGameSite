import type { Pen, Plate } from './pen.ts'
import { architecture } from './architecture.ts'
import { plant } from './botany.ts'

function pillar(a: Pen, x: number, y: number, s: number, broken = false, tilt = 0) {
  a.at(x, y, s, () => {
    a.p(broken ? 'M-7-29L-2-26L0-31L7-34V-6H-7Z' : 'M-7-52H7V-5H-7Z', a.sun)
    a.f(broken ? 'M2-31L6-33V-7H2Z' : 'M2-51H6V-6H2Z', a.stone)
    a.l('M-4-23V-8M0-24V-8M4-24V-8', 1.2, a.slate)
    if (!broken) {
      a.l('M-4-45V-23M0-45V-24M4-45V-24', 1.2, a.slate)
      a.p('M-11-54H11V-49H8V-46H-8V-49H-11Z', a.stone)
    }
    a.p('M-11 0V-5H-8V-8H8V-5H11V0Z', a.stone)
    a.l('M-9-4H8', 1.6, a.snow)
  }, tilt)
}

export const temple: Plate = (a, n) => {
  const { p, f, l, o, at, sun, snow, stone, slate, tile, roof, tileShade, outline, spire, glint, sand, tuft, rock } = a
  const { tower, cottage, dome, arch, gate } = architecture(a)
  if ([0, 2, 3, 7].includes(n)) a.meadow()
  else a.shade(50, 84)
  if (n === 0) {
    plant(a, 7, 75, 78, .62)
    cottage(50, 80, 1.25, true)
    tower(34, 81, .88)
    arch(34, 81, 1)
    l('M34 21V8M28 13H40', 2.8)
    tuft(71, 82, .75)
  } else if (n === 1) {
    tower(49, 68, .89)
    tower(26, 83, 1.05, 'blue', .88)
    tower(74, 83, 1.05, 'blue', .88)
    p('M32 84V48L50 28L68 48V84Z', sun)
    p('M28 48L50 23L72 48L67 49L50 32L33 49Z', spire)
    o(50, 49, 9, 9, glint, 1.7)
    for (let i = 0; i < 180; i += 45) at(50, 49, 1, () => l('M0-9V9', 1.4), i)
    o(50, 49, 3, 3, sand, 1)
    arch(50, 84, 1.62)
    l('M35 54V80M65 54V80M49 12V5M45 8h8', 2.2)
  } else if (n === 2) {
    plant(a, 7, 17, 64, .55); plant(a, 7, 84, 64, .49)
    dome(47, 53, .77, roof, tile)
    tower(66, 65, .63, 'red')
    cottage(26, 74, .8); cottage(75, 76, .76)
    gate(51, 80, .85)
    p('M26 52L51 43L76 52L71 56H33Z', roof)
    tuft(14, 80, .71); tuft(86, 82, .66)
  } else if (n === 3) {
    l('M50 27V6', 2.5)
    o(50, 12, 3, 3, sand, 1.5)
    for (const [y, s] of [[32, .62], [47, .79], [65, 1]]) at(50, y, s, () => {
      p('M-25 14V-2H25V14Z', roof)
      p('M-41-7Q-26 1 0-18Q25 0 41-7Q34 5 0 4Q-34 5-41-7Z', spire)
      f('M-31-3Q-14-5 0-16L-6-5L17-3Z', glint)
      l('M-33 0Q0 4 33 0', 1.6, sand)
      l('M-18 5v8M-10 5v8M10 5v8M18 5v8', 3, sun)
    })
    arch(50, 80, .83)
    p('M21 79H79L85 84H15Z', stone)
  } else if (n === 4) {
    plant(a, 7, 17, 77, .55); plant(a, 7, 83, 77, .55)
    p('M27 80L31 23H40L36 80ZM64 80L60 23H69L73 80Z', roof)
    p('M15 39H85V45H15ZM43 23H57V39H43Z', tile)
    p('M9 16Q50 28 91 16L86 26Q50 34 14 26Z', tileShade)
    l('M17 22Q50 30 84 22', 2, sand)
    p('M20 85L25 78H75L80 85Z', stone)
    l('M38 49Q51 57 63 49', 1.6)
    for (const x of [41, 50, 59]) at(x, x===50 ? 53 : 51, 1, () => p('M-2 0L-1 5L-3 6L0 12L2 6L1 5L2 1Z', snow, 1))
  } else if (n === 5) {
    p('M5 74L51 14L95 74L59 85Z', sun)
    p('M51 14L95 74L59 85Z', slate)
    f('M52 19L91 73L80 74Z', stone)
    p('M51 14L63 30L53 33L39 30Z', sand, 1.5)
    l('M18 58l38 6 24-9M29 44l25 4 15-5M10 69l47 9 32-10M27 60l-6 10M41 47l-4 13M54 33l2 15M47 65l-1 11M68 61l5 12')
    p('M27 78L32 63L43 65L42 81Z', stone)
    f('M32 78L35 68L40 69L39 80Z', outline)
    rock(78, 82, .5)
  } else if (n === 6) {
    for (let i = 0; i < 360; i += 22.5) at(50, 30, 1, () => p('M-2-15L0-25L2-15Z', tile, 1.25), i)
    o(50, 30, 14, 14, sand, 1.8); o(50, 30, 9, 9, tile, 1.3)
    for (const x of [23, 41, 59, 77]) pillar(a, x, 79, .72)
    p('M9 45L50 27L91 45V49H9ZM13 79H87L94 85H6Z', sun)
    p('M24 42L50 32L76 42Z', tileShade, 1.3)
    l('M42 40l8-5 8 5M17 46H83M16 82H84', 1.6, sand)
  } else if (n === 7) {
    for (const [x, y, s, r] of [[50, 45, .62, 3], [30, 51, .67, 4], [71, 51, .67, -6], [17, 64, .74, 7], [82, 64, .8, 8], [27, 78, .93, -7], [71, 78, .87, 6], [49, 88, .95, 4]]) {
      at(x, y, s, () => {
        p('M-10 0L-7-41L2-45L9-40L11-2Z', stone)
        f('M1-43L8-40L10-3L4-2Z', slate)
        l('M-5-37L-7-11M-4-39L0-41', 1.8, snow)
      }, r)
    }
    p('M14 39L34 33L35 41L14 47ZM60 42L82 36L87 44L62 50Z', slate)
    rock(63, 87, .58)
  } else if (n === 8) {
    for (const [y, s] of [[37, .38], [52, .57], [67, .76], [82, 1]]) at(50, y, s, () => {
      p('M-44 0L-38-19H38L44 0Z', stone)
      f('M-42-1L-37-18H36L30-1Z', sun)
      l('M-39-15H39M-34-10h9m44 5h10m-6-4h8', 1.5)
    })
    p('M36 30V16H64V30ZM43 30H57L66 84H34Z', tileShade)
    p('M33 17L38 10H62L67 17Z', tile)
    l('M39 22h6m10 0h6M44 30L34 84M56 30L66 84', 2, a.water)
    for (let i = 0; i < 10; i++) at(50, 34+i*5, .54+i*.05, () => l('M-12 0H12', 1.7, sand))
  } else {
    p('M36 74L41 22L50 5L59 22L64 74Z', stone)
    p('M36 74L41 22L52 25V74Z', sun, 1.4)
    p('M41 22L50 5L59 22L52 25Z', sand)
    l('M50 6L52 24L59 22M46 32l-3 4 3 4 3-4ZM42 45h7l-4 6-3-6M45 55v9m-3-5h6', 1.5)
    p('M31 70H69V77H76V84H24V77H31Z', stone)
    l('M31 77H69M34 73H58', 1.6, snow)
    tuft(76, 85, .64); rock(25, 85, .63)
  }
}

export const relic: Plate = (a, n) => {
  const { p, f, l, o, at, sun, snow, stone, slate, outline, spire, glint, water, river, tuft, rock } = a
  if (n === 9) a.ripples()
  else if ([0, 1, 2, 4, 7].includes(n)) a.meadow()
  else a.shade()
  if (n === 0) {
    p('M20 78L29 57V19L38 25L44 12L47 22L54 18L51 38L60 44L57 51L71 47L74 73L85 78L66 83Z', stone)
    f('M32 26L39 28L44 19L39 63L25 75L31 53Z', sun)
    f('M54 53L69 49L73 76L57 79Z', slate)
    p('M35 48V37Q39 28 43 37V48Z', outline)
    l('M30 54h15m-9 1v6m5 0h13M29 28l7 1M44 78l4-13-4-6 7-8-3-10M55 57h12m-6 1v5m3 0h8', 1.4)
    rock(24, 80, 1.16); tuft(61, 83, .98); rock(82, 82, .65)
  } else if (n === 1) {
    for (const [x, y, s] of [[36, 57, .64], [67, 64, .71], [41, 81, 1]]) at(x, y, s, () => {
      p('M-36 0Q-28-34 0-33Q26-37 35 0Z', a.pine)
      f('M-33-2Q-15-47 21-24Q-7-33-19-2Z', a.needles)
      p('M-9 0L-7-16H8L10 0Z', stone)
      f('M-5-1V-12H4V-1Z', outline)
      l('M0-34v-9m-4 4h8', 2)
    })
    tuft(78, 78, .8)
  } else if (n === 2) {
    p('M10 81L16 49Q21 17 50 17Q79 17 85 49L90 81H66V53Q66 34 50 34Q34 34 34 53V81Z', stone)
    p('M25 80V50Q27 27 50 28Q74 28 75 52V80H66V53Q66 34 50 34Q34 34 34 53V81Z', slate)
    p('M41 14H59L55 36H45Z', sun)
    l('M17 46l15 3M24 29l12 8M83 46l-15 3M76 29l-12 8M15 57h18m-19 12h20M66 62h20M24 57l-1 11M78 63l-2 7 5 6')
    tuft(21, 80, 1.16); rock(77, 81, 1.15)
  } else if (n === 3) {
    p('M15 79L19 39H39L34 81ZM56 76L61 37L78 40L85 79Z', stone)
    f('M28 79L33 44H39L33 79ZM63 78L66 39L78 42L82 74Z', slate)
    p('M7 35L20 22L68 18L92 27L89 42L21 48L9 45Z', slate)
    p('M7 35L20 22L68 18L92 27L77 33L18 38Z', sun)
    l('M25 25l42-4M23 51l-2 20M68 48l2 17M42 36l12-9-5-2', 1.4)
    rock(45, 82, .72); tuft(82, 83, .9)
  } else if (n === 4) {
    plant(a, 8, 59, 71, .72)
    for (const [x, y, s, r] of [[22, 62, .7, -13], [43, 74, .86, 9], [74, 77, .72, -12], [24, 84, .85, 4], [55, 86, .62, 12]]) at(x, y, s, () => {
      p('M-10 0V-26Q0-40 10-26V0Z', stone)
      f('M5-29L9-25V-1H5Z', slate)
      l('M-1-26V-10M-6-21H4', 2)
      l('M-7-24V-6', 1.4, snow)
    }, r)
    tuft(73, 84, .77)
  } else if (n === 5) {
    p('M34 64L29 46L23 40L28 34L39 30L42 18L49 11L57 13L63 30L74 37L72 47L63 55L65 68Z', stone)
    f('M44 20L52 16L60 30L56 40L50 42L43 30Z', slate)
    p('M42 26L52 19L57 27L54 35L48 38L44 35Z', sun, 1.4)
    p('M27 36L41 31Q51 55 64 34L73 39L55 67L38 67Z', slate)
    f('M29 37L40 33L54 53L42 47L48 61Z', sun)
    l('M46 28h3M52 28h3M49 33h3M58 55l9-12M52 63l11-13M37 46l4 13', 1.5)
    p('M27 62H73V69H69V79H77V85H23V79H31V69H27Z', stone)
    l('M30 68H71M28 79H71M40 74H59', 1.7)
    tuft(23, 84, .84)
  } else if (n === 6) {
    o(50, 46, 30, 39, spire, 2)
    o(50, 46, 24, 33, river, 1.6)
    o(50, 46, 19, 29, water)
    o(50, 46, 13, 24, glint)
    p('M50 21L54 42L63 47L54 51L50 70L46 51L37 47L46 42Z', snow, 1.1)
    at(50, 46, 1, () => {
      for (let r = 0; r < 360; r += 30) at(0, 0, 1, () => p('M-2-35L0-39L2-35L0-32Z', a.sand, 1), r)
    }, 0, 1.08)
    p('M29 76H71L81 85H19Z', slate)
    l('M29 80h43', 1.6, stone)
    rock(19, 84, .94); rock(81, 84, .87)
  } else if (n === 7) {
    pillar(a, 18, 78, .99); pillar(a, 39, 80, 1)
    p('M6 26L8 16L52 18L48 22L54 28Z', stone)
    l('M12 20l30 2', 1.7, snow)
    pillar(a, 60, 81, 1, true, -7); pillar(a, 80, 77, .88, false, 6)
    rock(46, 84, .65); tuft(74, 84, .82)
  } else if (n === 8) {
    p('M27 70L36 50H64L73 70L82 74V83H18V74Z', slate)
    p('M26 71L34 49H55L62 72Z', stone)
    p('M13 38L63 33L85 40L82 52L27 56L13 51Z', slate)
    p('M13 38L63 33L85 40L29 45Z', sun)
    o(50, 38, 17, 4, a.tileShade, 1.3)
    p('M39 36Q33 28 45 20L43 28Q55 22 53 9Q70 30 59 37Z', a.roof)
    f('M42 36L54 23L55 30L60 27L56 36Z', a.tile)
    l('M21 76H78M30 50l47-4M41 59l6 8 6-9Z', 1.7, sun)
  } else {
    pillar(a, 62, 69, .95, false, 17)
    pillar(a, 29, 66, 1.18, true, -11)
    pillar(a, 46, 71, .85, true, 10)
    rock(81, 74, .89)
    l('M12 67q10-3 23 0M37 73l19 1M54 69l19 1', 3.1, snow)
    l('M20 71l13 1M60 74h10M44 78h9', 1.5, river)
  }
}
