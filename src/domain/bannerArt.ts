import { isBanner, type Banner } from './banner.ts'

// All marks use the same 100 × 100 drawing area, including their cut-outs.
const path = (d: string) => '<path fill-rule="evenodd" d="' + d + '"/>'
const mirror = (d: string) => path(d) + '<g transform="translate(100 0) scale(-1 1)">' + path(d) + '</g>'
const radial = (count: number, d: string) => Array.from({ length: count }, (_, i) =>
  '<g transform="rotate(' + (i * 360 / count) + ' 50 50)">' + path(d) + '</g>').join('')

const marks: Record<Banner['symbol'], string> = {
  stag: mirror('M46 46C40 38 24 38 16 29Q7 19 10 4Q4 12 7 23L1 20Q4 30 17 34L8 35Q12 39 22 38L42 48ZM21 34Q13 20 21 9Q18 24 26 33Q27 20 34 16Q28 28 32 37L33 38L26 36ZM24 21Q23 8 31 2Q28 10 29 15ZM37 39Q34 30 43 24Q39 32 43 41ZM41 51Q28 42 16 44Q21 56 36 56L26 48L40 54ZM37 63L34 75L39 71L38 82L43 78L50 98V85L42 76Z') +
    path('M50 40L63 50L62 65L55 78L50 82L45 78L38 65L37 50ZM50 44L54 53L50 63L46 53ZM39 56L46 60L46 64L41 61ZM61 56L54 60L54 64L59 61ZM46 73L54 73L50 78Z M50 14L54 23L50 32L46 23Z'),
  eagle: mirror('M46 40L33 30Q24 25 3 4Q7 22 27 32L2 20Q8 36 29 40L4 35Q12 49 30 47L8 50Q14 58 33 53L16 62Q28 66 43 53ZM42 52L32 66L21 70L16 76L24 73L23 79L29 72L36 75L33 70L48 62ZM49 54L33 86L42 82L50 98V65Z') +
    path('M39 33L50 38L64 33L57 58L50 66L42 57ZM44 42L50 49L56 42L50 56ZM45 39L45 26L39 21L53 22L60 24L64 30L55 28L56 39ZM50 25L54 25L52 27ZM39 9L45 13L50 5L55 13L61 9L58 18H42Z'),
  lily: mirror('M44 60C41 13 0 22 6 46Q8 55 19 58Q15 48 24 46Q34 44 38 60ZM38 69Q36 81 23 78Q35 91 44 69Z') +
    path('M50 2Q31 22 42 40L47 60H53L58 40Q69 22 50 2ZM50 14L53 28L50 42L47 28ZM34 62H66V67H34ZM47 69L43 87L50 98L57 87L53 69Z'),
  crown: path('M6 30L27 49L30 23L41 44L50 11L59 44L70 23L73 49L94 30L83 72H17ZM50 45L57 56L50 67L43 56ZM24 55L32 59L28 65ZM76 55L68 59L72 65ZM17 76H83L86 83H14ZM50 1L55 7L50 13L45 7Z') +
    mirror('M5 20L10 25L5 30L0 25ZM29 13L33 18L29 23L25 18Z'),
  fortress: mirror('M7 32H13V39H18V32H24V39H29V32H35V46L31 50V75H11V50L7 46ZM18 56V66H24V56Q21 49 18 56ZM7 78H33V87H5Z') +
    path('M32 16H40V23H46V16H54V23H60V16H68V31L64 36V88H57V73Q50 58 43 73V88H36V36L32 31ZM47 45V57H53V45Q50 37 47 45ZM50 1L54 7L50 13L46 7Z'),
  tree: mirror('M49 84L29 90L40 81L14 82L38 76L44 69L42 58Q23 53 13 43L34 51L24 34L42 49L37 20L50 43V86ZM35 42Q14 32 21 15Q33 16 35 42ZM15 38Q2 35 3 20Q16 21 15 38ZM20 53Q5 55 1 42Q13 40 20 53ZM35 62Q18 73 8 62Q22 53 35 62ZM32 23Q29 11 39 8L39 21Z') +
    path('M50 1Q64 13 50 33Q36 13 50 1ZM50 84L55 89L50 98L45 89Z'),
  sun: radial(12,'M50 1L55 22L50 26L45 22Z') + path('M50 28a22 22 0 1 1 0 44a22 22 0 1 1 0-44M50 34a16 16 0 1 1 0 32a16 16 0 1 1 0-32M50 38L56 50L50 62L44 50Z'),
  moon: path('M63 5A46 46 0 1 0 91 72A39 39 0 0 1 63 5ZM68 16L72 33L89 38L72 43L68 60L64 43L47 38L64 33ZM45 49L48 56L55 59L48 62L45 69L42 62L35 59L42 56Z'),
  star: radial(4,'M50 0L59 38L50 48L41 38ZM62 36L83 17L64 38Z') + path('M50 20a30 30 0 1 1 0 60a30 30 0 1 1 0-60M50 23a27 27 0 1 1 0 54a27 27 0 1 1 0-54'),
  mountain: path('M1 78L25 34L32 44L49 13L67 45L77 32L99 78L76 46L80 63L68 54L55 38L61 60L48 48L30 70L35 53L24 44L25 58ZM17 80L48 57L84 80L48 71ZM39 82L50 77L61 82L50 88Z'),
  rose: radial(5,'M48 30Q39 30 31 22L36 9L50 4L64 9L69 22Q61 30 52 30L50 17ZM67 23L79 10L75 30Z') +
    path('M50 32a18 18 0 1 1 0 36a18 18 0 1 1 0-36M50 38a12 12 0 1 1 0 24a12 12 0 1 1 0-24M50 42L58 50L50 58L42 50Z'),
  none: '',
}

function outlinePath(shape: Banner['shape'], inset = 0) {
  const { width, height } = bannerSize(shape)
  const right = width - inset
  const top = 'M' + inset + ' ' + inset + 'H' + right
  switch (shape) {
    case 'pointed': return top + `V${320 - inset / 2}L150 ${420 - inset * 1.2}L${inset} ${320 - inset / 2}Z`
    case 'forked': return top + `V${420 - inset * 2}L150 ${308 - inset * 1.25}L${inset} ${420 - inset * 2}Z`
    case 'shield': return top + `V218Q${right} ${350 - inset} 150 ${420 - inset * 1.1}Q${inset} ${350 - inset} ${inset} 218Z`
    default: return top + `V${height - inset}H${inset}Z`
  }
}
const divisions: Record<Banner['pattern'], string> = {
  plain: '', split: 'M50 0H100V100H50Z', quartered: 'M50 0H100V50H50ZM0 50H50V100H0Z',
  pale: 'M31 0H69V100H31Z', fess: 'M0 32H100V68H0Z', bend: 'M0 0H23L100 77V100H77L0 23Z',
  saltire: 'M0 0H14L50 36L86 0H100V14L64 50L100 86V100H86L50 64L14 100H0V86L36 50L0 14Z',
  chevron: 'M0 62L50 32L100 62V84L50 54L0 84Z',
}

const imageUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

export function symbolUrl(symbol: Banner['symbol']) {
  return imageUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#264c43">' + marks[symbol] + '</svg>')
}

export function bannerSize(shape: Banner['shape']) {
  return shape === 'flag' ? { width: 450, height: 300 } : { width: 300, height: 420 }
}

// Only local geometry, validated colours and numeric coordinates enter the SVG.
export function bannerSvg(banner: Banner) {
  if (!isBanner(banner)) throw new TypeError('Invalid banner')
  const { shape, pattern, symbol, field, accent, ink, trim, scale, fabric } = banner
  const { width, height } = bannerSize(shape)
  const centerX = width / 2
  const centerY = shape === 'forked' ? 155 : shape === 'pointed' || shape === 'shield' ? 175 : height / 2
  const outline = outlinePath(shape)
  const size = scale * 3
  const division = divisions[pattern]
  const ornament = '<path d="M-54 0L-11 -1L-7 -4L-8 0L-7 4L-11 1Z M54 0L11 -1L7 -4L8 0L7 4L11 1Z M0 -7L5 0L0 7L-5 0Z"/>'
  const rim = trim === 'none' ? '' : `
    <g fill="none" stroke="${ink}" stroke-linejoin="round">
      <path d="${outline}" stroke-width="10"/>
      ${trim === 'ornate' ? `<path d="${outlinePath(shape, 12)}" stroke-width="1.6"/>
        <path d="${outlinePath(shape, 8)}" stroke-width="1" stroke-dasharray="2 4"/>` : ''}
    </g>`
  const ornaments = trim === 'ornate' && (scale <= 78 || symbol === 'none' || (shape !== 'forked' && shape !== 'flag')) ? `<g fill="${ink}" transform="translate(${centerX} 0)">
    <g transform="translate(0 24)">${ornament}</g>
    <g transform="translate(0 ${shape === 'forked' ? 280 : height - (shape === 'straight' || shape === 'flag' ? 24 : 88)})">${ornament}</g>
  </g>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <clipPath id="cut"><path d="${outline}"/></clipPath>
    <linearGradient id="fold">
      <stop stop-opacity=".25"/><stop offset=".15" stop-color="#fff" stop-opacity=".07"/>
      <stop offset=".32" stop-opacity=".16"/><stop offset=".54" stop-color="#fff" stop-opacity=".09"/>
      <stop offset=".74" stop-opacity=".15"/><stop offset=".91" stop-color="#fff" stop-opacity=".06"/>
      <stop offset="1" stop-opacity=".24"/>
    </linearGradient>
    <pattern id="thread" width="3" height="3" patternUnits="userSpaceOnUse">
      <path stroke="#fff" stroke-opacity=".055" d="M0 0H3M0 0V3"/>
    </pattern>
  </defs>
  <g clip-path="url(#cut)">
    <path fill="${field}" d="${outline}"/>
    ${division ? `<path fill="${accent}" transform="scale(${width / 100} ${height / 100})" d="${division}"/>` : ''}
    ${rim}${ornaments}
    <g transform="translate(${centerX - size / 2} ${centerY - size / 2}) scale(${size / 100})" fill="${ink}">${marks[symbol]}</g>
    ${fabric ? '<path fill="url(#fold)" d="' + outline + '"/><path fill="url(#thread)" d="' + outline + '"/>' : ''}
  </g></svg>`
}

export const bannerUrl = (banner: Banner) => imageUrl(bannerSvg(banner))
