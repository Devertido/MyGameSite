import { stampById, type CatalogGroup, type MapAsset } from '../domain/mapCatalog.ts'
import type { ArtContext, Ink } from './mapArt.ts'
import { createPen, type Plate } from './stamps/pen.ts'
import { tree, grove } from './stamps/botany.ts'
import { peak } from './stamps/terrain.ts'
import { sea } from './stamps/water.ts'
import { town, keep } from './stamps/settlements.ts'
import { hamlet, house } from './stamps/village.ts'
import { temple, relic } from './stamps/monuments.ts'

const plates = { town, keep, hamlet, house, temple, relic, tree, grove, peak, sea } satisfies Record<CatalogGroup, Plate>

export async function loadAssets(assets: MapAsset[] = []) {
  const images = new Map<string, ImageBitmap>()
  for (const { id, src } of assets) {
    try {
      const bytes = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), c => c.charCodeAt(0))
      images.set(id, await createImageBitmap(new Blob([bytes], { type: src.slice(5, src.indexOf(';')) })))
    } catch {
      images.forEach(image => image.close())
      throw new Error('Не удалось открыть изображение карты.')
    }
  }
  return images
}

// A miniature is a collection of ink paths in a 100 × 100 local frame.
// The same motifs are composed into larger scenes in each category.
export function drawStamp(ctx: ArtContext, ink: Ink, id: string, image?: ImageBitmap) {
  if ('image' in ctx && id.startsWith('custom:')) return ctx.image(id)
  if (image?.width && 'drawImage' in ctx) {
    const k = 98 / Math.max(image.width, image.height)
    ctx.drawImage(image, -image.width * k / 2, -image.height * k / 2, image.width * k, image.height * k)
    return
  }
  const entry = stampById.get(id)
  if (!entry) return
  ctx.save()
  ctx.translate(-50, -50)
  plates[entry.group](createPen(ctx, ink), entry.index)
  ctx.restore()
}
