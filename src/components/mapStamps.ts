import { planHouse, roofByStamp, stampById, type CatalogGroup, type MapAsset } from '../domain/mapCatalog.ts'
import type { ArtContext, Ink } from './mapArt.ts'
import { createPen, type Plate } from './stamps/pen.ts'
import { tree, grove } from './stamps/botany.ts'
import { peak } from './stamps/terrain.ts'
import { sea } from './stamps/water.ts'
import { town, keep } from './stamps/settlements.ts'
import { hamlet, house } from './stamps/village.ts'
import { temple, relic } from './stamps/monuments.ts'
import { miniature } from './stamps/miniature.ts'
import { engraving } from './stamps/engraving.ts'
import { tower } from './stamps/tower.ts'

const plates = { miniature, engraving, tower, town, keep, hamlet, house, temple, relic, tree, grove, peak, sea } satisfies Record<CatalogGroup, Plate>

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

const topDownHouse: Plate = ({ p, f, l, roof, tile, snow, stone, sun, outline }) => {
  f('M14 23H96V88H66V97H43V88H14Z', '#38281555')
  p('M12 23H88V82H12Z', stone, 3)
  p('M38 80H62V93H38Z', stone, 2)
  l('M39 86H61M39 90H61')
  p('M6 14H94V78H6Z', roof, 3)
  f('M8 16H92L75 45H25Z', tile)
  f('M8 18L24 46L8 74Z', sun)
  f('M92 18L76 46L92 74Z', '#2d181b55')
  for (let x = 29; x <= 73; x += 7) l('M' + x + ' 16v60', 1, '#38281580')
  l('M7 15L25 46L7 77M93 15L75 46L93 77M25 46H75', 3)
  l('M26 44H74M9 17H90', 2, sun)
  p('M58 21H71V34H58Z', stone, 2)
  f('M61 24H68V31H61Z', outline)
  l('M58 21H71', 2, snow)
  p('M38 78V66L50 56L62 66V78Z', tile, 2)
  l('M50 57V77', 2)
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
  const draw = id === planHouse.id ? topDownHouse : plates[entry.group]
  draw(createPen(ctx, ink), entry.index, roofByStamp.get(id))
  ctx.restore()
}
