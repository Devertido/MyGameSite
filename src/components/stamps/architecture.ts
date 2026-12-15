import type { Pen } from './pen.ts'

// Roofs and masonry share a light source from the upper left at every scale.
export function architecture(a: Pen) {
  const { p, f, l, o, at, outline, sun, stone, slate, spire, glint, tile, roof, tileShade, snow, sand } = a
  function arch(x: number, y: number, s = 1) {
    at(x, y, s, () => {
      p('M-5 0V-8Q-5-12 0-14Q5-12 5-8V0Z', outline, 1)
      f('M-4 0V-7Q-4-11 0-12Q2-11 2-7V0Z', tileShade)
      l('M-2-8V-1M0-9V-1', 1, stone)
      l('M-7-6Q-8-13 0-16Q7-13 7-7', 1.3, snow)
    })
  }
  function cottage(x: number, y: number, s: number, cool = false) {
    at(x, y, s, () => {
      p('M6-26V-37H11V-23Z', stone)
      p('M-20-1V-18L-9-32L20-18V-4L1 0Z', sun, 1.9)
      p('M1 0V-18H20V-4Z', stone, 1.3)
      p('M-24-17L-11-35L10-34L24-19L1-16L-10-30L-20-17Z', cool ? spire : roof, 1.9)
      f('M-10-34L9-33L17-25L-2-24Z', cool ? glint : tile)
      l('M-8-32L5-32M-14-27l-5 7', 1.3, sand)
      l('M-4-22l8-1M6-26l6-1M2-30l6 0M8-20l9-1', 1.3, cool ? glint : tileShade)
      l('M-17-17H-1M-10-24v6M-18-15V-2M-2-14V-1M3-14v12', 1.6, tileShade)
      f('M6-12h3v5H6Zm7-1h3v5h-3Z', outline)
      arch(-10, -1, .83)
    })
  }
  function tower(x: number, y: number, s: number, top: 'blue' | 'red' | 'flat' = 'blue', h = s) {
    at(x, y, s, () => {
      p('M-11-2L-9-8V-37L-12-41V-48H12V-41L9-37V-8L11-2Q0 2-11-2Z', sun, 1.9)
      f('M1-47H11V-41L8-37V-8L10-3L1-1Z', stone)
      f('M7-47H11V-41L7-36V-8L10-3L6-2Z', slate)
      l('M-11-41Q0-38 11-41M-9-37Q0-35 9-37M-9-8Q0-6 9-8M-9-15h5m-3-3h4M3-24h5M-8-34h4', 1.2)
      f('M-5-26V-32Q-4-35-2-33V-26ZM2-26V-32Q4-35 5-32V-26ZM-1-13V-20H2V-13Z', outline)
      if (top === 'flat') {
        p('M-12-43V-51H-7V-47H-3V-51H3V-47H7V-51H12V-43Q0-40-12-43Z', sun, 1.6)
        f('M8-50h3v6l-4 1Z', slate)
      } else {
        p('M-14-46Q-7-52 0-70Q7-51 14-46Q0-42-14-46Z', top === 'red' ? roof : spire, 1.9)
        f('M-11-46L0-66L-2-45Z', top === 'red' ? tile : glint)
        l('M-7-49L-1-50M-3-54h3', 1, snow)
        o(0, -69, 1.8, 1.8, sand, 1.2)
      }
    }, 0, h)
  }
  function gate(x: number, y: number, s: number) {
    at(x, y, s, () => {
      p('M-21 0V-23L-24-27V-35H-17V-31H-12V-35H-4V-31H4V-35H12V-31H17V-35H24V-27L21-22V0Z', stone, 2)
      f('M-20-24H12V-1H-20Z', sun)
      f('M16-24H20V-1H17ZM-20-25H21V-22H-20Z', slate)
      l('M-23-27H23M-19-7h6m-4 3h4m23-13h6m-3-3h4M-16-18v5M15-12v5', 1.5)
      p('M-11 0V-10Q-11-17 0-22Q11-17 11-10V0Z', stone, 1.4)
      arch(0, 0, 1.44)
      l('M-10-11l3 1M7-10l3-1M0-21v3', 1.2)
    })
  }
  function dome(x: number, y: number, s: number, color = a.river, light = a.water) {
    at(x, y, s, () => {
      p('M-20 0V-25H20V0Z', sun, 1.9)
      f('M10-24H19V-1H10Z', stone)
      l('M-20-22H20M-18-18h5m25 13h7M0-43v-13', 1.4)
      p('M-22-25C-21-41-8-39 0-49C8-39 21-41 22-25Z', color, 1.9)
      f('M-20-26Q-17-37 0-46Q-7-38-7-26Z', light)
      l('M-15-29q2-6 9-10', 1.5, snow)
      o(0, -52, 2.5, 2.5, sand, 1.4)
      arch(0, 0, 1.22)
      arch(-13, -7, .55); arch(13, -7, .55)
    })
  }
  function wall(x: number, y: number, s: number) {
    at(x, y, s, () => {
      p('M-34-24H34V-4Q0 4-34-4Z', stone)
      f('M-32-20H2V-1L-32-5Z', sun)
      for (let i=-32; i<=24; i += 8) {
        at(i, 0, 1, () => p('M0-22V-29H5V-22', sun, 1.4))
      }
      l('M-33-20H33M-31-17h7m-2 3h6M11-12h6m-3-4h6M21-8h6')
      for (let i=-25; i<=25; i += 10) at(i, 0, 1, () => l('M0-16v6', 2.5))
    })
  }
  function pier(x: number, y: number, s: number) {
    at(x, y, s, () => {
      p('M-36-16H36V-10H-36Z', tileShade)
      l('M-34-14H34', 2, sun)
      for (const i of [-31, -14, 7, 30]) at(i, 0, 1, () => {
        p('M-2 0V-19H2V0Z', stone, 1.3)
        l('M-4 1H5', 1.9, a.river)
      })
    })
  }
  function tent(x: number, y: number, s: number) {
    at(x, y, s, () => {
      p('M-27-1Q-11-24-10-36L8-33Q13-14 28-3L7 0Z', sun)
      p('M-10-36Q-6-20 7 0L28-3Q14-16 8-33Z', stone, 1.3)
      f('M-19-2L-10-25L0-1Z', outline)
      f('M-15-2L-10-21L-11-3Z', roof)
      l('M-13-41L-10-36L-7-41M-10-36L-29-3M7-33L29-9', 1.6)
      l('M-2-31l13 26M4-29l12 22', 1.5, snow)
    })
  }
  return { cottage, tower, gate, wall, arch, dome, pier, tent }
}
