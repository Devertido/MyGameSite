import { bannerSymbols, symbolFinish, type Banner } from './banner.ts'

export function symbolUrl(symbol: Banner['symbol']) {
  if (symbol === 'none' || !Object.hasOwn(bannerSymbols, symbol)) throw new TypeError('Invalid emblem')
  return import.meta.env.BASE_URL + 'banner-symbols/' + symbol + '.png'
}

// Images carry stitch or relief detail in the grayscale channel and cutouts in alpha.
export function tintPixels(pixels: Uint8ClampedArray, ink: string, finish: ReturnType<typeof symbolFinish>) {
  const [red, green, blue] = [1, 3, 5].map(offset => {
    const base = parseInt(ink.slice(offset, offset + 2), 16)
    return Uint8ClampedArray.from({ length: 256 }, (_, level) => {
      if (finish === 'flat') return base
      // Matte thread has a much lighter midtone and softer glints than metal.
      if (finish === 'thread') {
        if (level <= 208) return base * (level / 208) ** 1.55
        return base + (255 - base) * .36 * ((level - 208) / 47) ** 1.3
      }
      if (level <= 180) return base * (level / 180) ** 1.35
      return base + (255 - base) * .86 * ((level - 180) / 75) ** 1.6
    })
  })
  for (let i = 0; i < pixels.length; i += 4) {
    const level = pixels[i]
    pixels[i] = red[level]
    pixels[i + 1] = green[level]
    pixels[i + 2] = blue[level]
  }
}

async function paintSymbol(symbol: Banner['symbol'], ink: string) {
  const source = new Image()
  source.src = symbolUrl(symbol)
  await source.decode()
  const canvas = document.createElement('canvas')
  canvas.width = source.naturalWidth
  canvas.height = source.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.drawImage(source, 0, 0)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  tintPixels(image.data, ink, symbolFinish(symbol))
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

// Reuse the same PNG across preview, cards and download. Never put pixels in saves.
const cache = new Map<string, Promise<string>>()

export function symbolPng({ symbol, ink }: Banner) {
  if (symbol === 'none') return Promise.resolve('')
  const key = symbol + ink
  const cached = cache.get(key)
  if (cached) return cached
  const png = paintSymbol(symbol, ink).catch(error => {
    cache.delete(key)
    throw error
  })
  if (cache.size >= 12) cache.delete(cache.keys().next().value!)
  cache.set(key, png)
  return png
}
