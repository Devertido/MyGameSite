import { featureLayers, validWorldMap, type WorldMap } from '../domain/cartographer.ts'

export const cartographerKey = 'arena-atlas:home:cartographer:v1'
type MapStorage = Pick<Storage, 'getItem' | 'setItem'>

export function parseWorldMaps(raw: string): WorldMap[] {
  const maps: unknown = JSON.parse(raw)
  // Enable only layers missing from older documents, preserving explicit visibility settings.
  if (Array.isArray(maps)) for (const map of maps) {
    if (map?.layers) map.layers = { ...featureLayers, ...map.layers }
  }
  if (!Array.isArray(maps) || !maps.every(validWorldMap) || new Set(maps.map(map => map.id)).size !== maps.length) {
    throw new Error('Не удалось прочитать карты.')
  }
  return maps
}

export function readWorldMaps(storage: Pick<MapStorage, 'getItem'> = localStorage) {
  return parseWorldMaps(storage.getItem(cartographerKey) ?? '[]')
}

export function saveWorldMap(map: WorldMap, original?: WorldMap, storage: MapStorage = localStorage) {
  if (!validWorldMap(map)) {
    const last = map.edits[map.cursor - 1]
    if (last?.kind === 'retire' && last.year !== undefined) {
      throw new Error('В более поздние годы эта территория или её провинции ещё используются. Удаление отменено.')
    }
    if (last?.kind === 'relation' && last.year !== undefined) {
      throw new Error('Связь противоречит истории государств. Проверьте вассалитет в последующие годы.')
    }
    if (original?.territorialEvents?.length && (map.cursor !== original.cursor || map.timelineId !== original.timelineId)) {
      throw new Error('Правка затрагивает территории, связанные с событиями. Проверьте порядок изменений на таймлайне.')
    }
    throw new Error('Проверьте название, размер и содержимое карты.')
  }
  const maps = readWorldMaps(storage)
  const previous = maps.find(item => item.id === map.id)
  if (JSON.stringify(previous) !== JSON.stringify(original)) {
    throw new Error('Карта изменилась в другой вкладке. Обновите страницу.')
  }
  const next = previous ? maps.map(item => item === previous ? map : item) : [...maps, map]
  try { storage.setItem(cartographerKey, JSON.stringify(next)) }
  catch { throw new Error('Карта не сохранена. Проверьте свободное место в хранилище браузера.') }
  return next
}
