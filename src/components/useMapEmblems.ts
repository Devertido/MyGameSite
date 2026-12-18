import { useEffect, useMemo, useState } from 'react'
import { bannerUrl } from '../domain/bannerArt'
import { symbolPng } from '../domain/bannerBitmap'
import type { MapAsset, Region } from '../domain/mapCatalog'
import { isProvince } from '../domain/mapCatalog'
import type { ReferenceCard } from '../domain/referenceCards'

// Older maps can have matching state names without a saved link. Never guess between namesakes.
export function linkBanner(region: Region, cards: ReferenceCard[]): Region {
  if (region.organization || region.localCrest || isProvince(region) || !region.name.trim()) return region
  const name = region.name.trim().toLocaleLowerCase('ru')
  const matches = cards.filter(card => [card.title, ...card.aliases].some(s => s.trim().toLocaleLowerCase('ru') === name))
  return matches.length === 1 && matches[0].banner ? { ...region, organization: matches[0].id } : region
}

// Resolve the current card artwork at display time. History stores only the card ID.
// Rasterize generated banners once so the PNG worker can use them without a DOM.
async function emblem(card: ReferenceCard): Promise<MapAsset> {
  let src = card.image
  if (card.banner) {
    const image = new Image()
    image.src = bannerUrl(card.banner, await symbolPng(card.banner))
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    src = canvas.toDataURL()
  }
  if (!src) throw new Error('Нет изображения')
  return { id: card.id, name: card.title, src }
}

export function useMapEmblems(regions: Region[], organizations: ReferenceCard[], assets?: MapAsset[]) {
  const keys = JSON.stringify([...new Set(regions.flatMap(r => r.organization && r.showShield !== false ? [r.organization] : []))])
  const requested = useMemo(() => {
    const ids = new Set<string>(JSON.parse(keys))
    return organizations.filter(card => ids.has(card.id) && (card.image || card.banner))
  }, [keys, organizations])
  const [result, setResult] = useState<{ requested: ReferenceCard[]; images: MapAsset[] }>()
  useEffect(() => {
    if (!requested.length) return
    let live = true
    Promise.allSettled(requested.map(emblem)).then(values => {
      if (live) setResult({ requested, images: values.flatMap(v => v.status === 'fulfilled' ? [v.value] : []) })
    })
    return () => { live = false }
  }, [requested])
  const images = result?.requested === requested ? result.images : undefined
  const combined = useMemo(() => images?.length ? [...(assets ?? []), ...images] : assets, [assets, images])
  return { assets: combined, pending: requested.length > 0 && !images, failed: images && images.length < requested.length }
}
