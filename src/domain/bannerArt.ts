import { bannerColors, isBanner, type Banner } from './banner.ts'
import { bannerSize, divisions, layouts, outlinePath } from './bannerFields.ts'

export { bannerSize }

const imageUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

// Embed the already tinted bitmap so the file works outside the app, even offline.
export function bannerSvg(banner: Banner, png = '') {
  if (!isBanner(banner)) throw new TypeError('Invalid banner')
  if (banner.symbol !== 'none' && !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(png)) {
    throw new TypeError('Invalid emblem bitmap')
  }
  const { shape, pattern, symbol, trim, scale, fabric } = banner
  const { field, accent, third, fourth, border } = bannerColors(banner)
  const { width, height } = bannerSize(shape)
  const { x: centerX, y: centerY, fit = 1, bottom } = layouts[shape]
  const outline = outlinePath(shape)
  const size = scale * 3 * fit
  const emblem = symbol === 'none' ? '' :
    `<image x="${centerX - size / 2}" y="${centerY - size / 2}" width="${size}" height="${size}" href="${png}"/>`
  const colors = [accent, third, fourth]
  const division = divisions[pattern].map((d, i) =>
    `<path fill="${colors[i]}" transform="scale(${width / 100} ${height / 100})" d="${d}"/>`).join('')
  const ornament = '<path d="M-54 0L-11 -1L-7 -4L-8 0L-7 4L-11 1Z M54 0L11 -1L7 -4L8 0L7 4L11 1Z M0 -7L5 0L0 7L-5 0Z"/>'
  const rim = trim === 'none' ? '' : `
    <g fill="none" stroke="${border}" stroke-linejoin="round">
      <path d="${outline}" stroke-width="10"/>
      ${trim === 'ornate' ? `<path d="${outlinePath(shape, 12)}" stroke-width="1.6"/>
        <path d="${outlinePath(shape, 8)}" stroke-width="1" stroke-dasharray="2 4"/>` : ''}
    </g>`
  const room = Math.min(centerY - 24, bottom - centerY)
  const ornaments = trim === 'ornate' && bottom && (symbol === 'none' || room > size / 2 + 7) ? `<g fill="${border}" transform="translate(${centerX} 0)">
    <g transform="translate(0 24)">${ornament}</g>
    <g transform="translate(0 ${bottom})">${ornament}</g>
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
    ${division}
    ${rim}${ornaments}${emblem}
    ${fabric ? '<path fill="url(#fold)" d="' + outline + '"/><path fill="url(#thread)" d="' + outline + '"/>' : ''}
  </g></svg>`
}

export const bannerUrl = (banner: Banner, png = '') => imageUrl(bannerSvg(banner, png))
