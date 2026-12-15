import type { WorldMap, Place, MapSize } from '../domain/cartographer'
import { mapPng } from './mapSurface'

self.onmessage = async ({ data }: MessageEvent<{ map: WorldMap; places: Place[]; size: MapSize; terrainOnly?: boolean }>) => {
  try {
    const canvas = new OffscreenCanvas(data.size.width, data.size.height)
    self.postMessage(await mapPng(canvas, data.map, data.places, data.size, data.terrainOnly))
  } catch {
    self.postMessage(null)
  }
}
