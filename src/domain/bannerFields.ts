import type { Banner } from './banner.ts'

type Layout = { x: number; y: number; bottom: number; fit?: number; width?: number; height?: number }

// Position the emblem and lower ornament on solid fabric, above splits and cut-outs.
export const layouts: Record<Banner['shape'], Layout> = {
  pointed: { x: 150, y: 175, bottom: 332 },
  forked: { x: 150, y: 155, bottom: 280 },
  straight: { x: 150, y: 210, bottom: 396 },
  shield: { x: 150, y: 175, bottom: 332 },
  rounded: { x: 150, y: 190, bottom: 378 },
  keel: { x: 150, y: 176, bottom: 324 },
  steps: { x: 150, y: 168, bottom: 308 },
  bevel: { x: 150, y: 196, bottom: 390 },
  tails: { x: 150, y: 144, bottom: 263, fit: .9 },
  triple: { x: 150, y: 167, bottom: 302 },
  scallops: { x: 150, y: 181, bottom: 352 },
  notched: { x: 150, y: 167, bottom: 314 },
  square: { x: 150, y: 150, bottom: 276, height: 300 },
  flag: { x: 225, y: 150, bottom: 276, width: 450, height: 300 },
  swallow: { x: 162, y: 150, bottom: 276, width: 450, height: 300 },
  pennant: { x: 106, y: 150, bottom: 0, width: 450, height: 300, fit: .58 },
}

export function bannerSize(shape: Banner['shape']) {
  const { width = 300, height = 420 } = layouts[shape]
  return { width, height }
}

export function outlinePath(shape: Banner['shape'], inset = 0) {
  const { width, height } = bannerSize(shape)
  const right = width - inset
  const bottom = height - inset
  const top = 'M' + inset + ' ' + inset + 'H' + right
  switch (shape) {
    case 'pointed': return top + `V${320 - inset / 2}L150 ${420 - inset * 1.2}L${inset} ${320 - inset / 2}Z`
    case 'forked': return top + `V${420 - inset * 2}L150 ${308 - inset * 1.25}L${inset} ${420 - inset * 2}Z`
    case 'shield': return top + `V218Q${right} ${350 - inset} 150 ${420 - inset * 1.1}Q${inset} ${350 - inset} ${inset} 218Z`
    case 'rounded': return top + `V270A${150 - inset} ${150 - inset} 0 0 1 ${inset} 270Z`
    case 'keel': return top + `V${333 - inset}Q206 ${336 - inset} 150 ${420 - 1.7 * inset}Q94 ${336 - inset} ${inset} ${333 - inset}Z`
    case 'steps': return top + `V${326 - inset}H${248 - inset}V${374 - inset}H${198 - inset}V${bottom}H${102 + inset}V${374 - inset}H${52 + inset}V${326 - inset}H${inset}Z`
    case 'bevel': return top + `V${339 - .4 * inset}L${219 - .4 * inset} ${bottom}H${81 + .4 * inset}L${inset} ${339 - .4 * inset}Z`
    case 'tails': return top + `V${396 - inset}H${226 + inset}V${284 - inset}H${196 - inset}V${bottom}H${104 + inset}V${284 - inset}H${74 - inset}V${396 - inset}H${inset}Z`
    case 'triple': return top + `V${408 - 2 * inset}L${222 + .5 * inset} ${326 - 1.5 * inset}L150 ${420 - 1.65 * inset}L${78 - .5 * inset} ${326 - 1.5 * inset}L${inset} ${408 - 2 * inset}Z`
    case 'scallops': {
      const r = 50 - inset
      const arc = `a${r} ${r} 0 0 1 ${-2 * r} 0`
      const notch = `v${-inset}h${-2 * inset}v${inset}`
      return top + 'V370' + arc + notch + arc + notch + arc + 'Z'
    }
    case 'notched': return top + `V${bottom}H${240 + inset}V${348 - inset}H${180 - inset}V${bottom}H${120 + inset}V${348 - inset}H${60 - inset}V${bottom}H${inset}Z`
    case 'swallow': return `M${inset} ${inset}H${450 - inset * 2.1}L${325 - inset * 1.3} 150L${450 - inset * 2.1} ${bottom}H${inset}Z`
    case 'pennant': return `M${inset} ${inset * 1.4}L${450 - inset * 3.16} 150L${inset} ${300 - inset * 1.4}Z`
    case 'flag': case 'straight': case 'square': return top + `V${bottom}H${inset}Z`
  }
}

// Each path is painted over the previous one. Uncovered fabric is the first colour.
type Layers = [] | [string] | [string, string] | [string, string, string]
const wave = (y: number) => `M0 ${y}q12.5-14 25 0t25 0t25 0t25 0V100H0Z`
export const divisions: Record<Banner['pattern'], Layers> = {
  plain: [],
  split: ['M50 0H100V100H50Z'],
  coupe: ['M0 50H100V100H0Z'],
  quartered: ['M50 0H100V50H50Z', 'M0 50H50V100H0Z', 'M50 50H100V100H50Z'],
  pale: ['M31 0H69V100H31Z'],
  fess: ['M0 32H100V68H0Z'],
  bend: ['M0 0H23L100 77V100H77L0 23Z'],
  sinister: ['M77 0H100V23L23 100H0V77Z'],
  cross: ['M38 0H62V38H100V62H62V100H38V62H0V38H38Z'],
  saltire: ['M0 0H14L50 36L86 0H100V14L64 50L100 86V100H86L50 64L14 100H0V86L36 50L0 14Z'],
  chevron: ['M0 62L50 32L100 62V84L50 54L0 84Z'],
  perBend: ['M0 0L100 100H0Z'],
  tricolorH: ['M0 33.33H100V100H0Z', 'M0 66.67H100V100H0Z'],
  tricolorV: ['M33.33 0H100V100H33.33Z', 'M66.67 0H100V100H66.67Z'],
  bars: ['M0 25H100V100H0Z', 'M0 50H100V100H0Z', 'M0 75H100V100H0Z'],
  pales: ['M25 0H100V100H25Z', 'M50 0H100V100H50Z', 'M75 0H100V100H75Z'],
  canton: ['M0 12.5H100V25H0ZM0 37.5H100V50H0ZM0 62.5H100V75H0ZM0 87.5H100V100H0Z', 'M0 0H45V50H0Z'],
  pile: ['M50 0H100V100H50Z', 'M0 0H100L50 90Z'],
  lozenge: ['M0 50H100V100H0Z', 'M50 0L100 50L50 100L0 50Z', 'M50 16L84 50L50 84L16 50Z'],
  check: ['M0 0H25V25H0ZM50 0H75V25H50ZM25 25H50V50H25ZM75 25H100V50H75ZM0 50H25V75H0ZM50 50H75V75H50ZM25 75H50V100H25ZM75 75H100V100H75Z'],
  gyronny: ['M50 50L50 0H100ZM50 50V100H0Z', 'M50 50L100 0V50ZM50 50L0 100V50Z', 'M50 50H100V100ZM50 50H0V0Z'],
  waves: [wave(24), wave(47), wave(70)],
  zigzag: ['M0 38L25 21L50 38L75 21L100 38V100H0Z', 'M0 61L25 44L50 61L75 44L100 61V100H0Z', 'M0 84L25 67L50 84L75 67L100 84V100H0Z'],
  rays: ['M50 100L0 30V0H18ZM50 100L82 0H100V30Z', 'M50 100L34 0H66Z', 'M50 100L0 68V50ZM50 100L100 68V50Z'],
}
