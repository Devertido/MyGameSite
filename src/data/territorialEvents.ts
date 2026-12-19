import { validWorldMap } from '../domain/cartographer.ts'
import { eventOnMap, withTerritorialEvent, type EventMapChange } from '../domain/territorialEvents.ts'
import type { Timeline } from '../domain/timeline.ts'
import { t } from '../i18n.ts'
import { cartographerKey, parseWorldMaps } from './cartographer.ts'
import { saveTimeline } from './timelineStorage.ts'

export function saveEventTimeline(id: string, timeline: Timeline, change: EventMapChange,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const { eventId, maps, actions } = change
  const event = timeline.events?.find(e => e.id === eventId)
  const affected = new Set(actions.map(a => a.mapId))
  for (const map of maps) if (eventOnMap(map, id, eventId)) affected.add(map.id)
  const previous = storage.getItem(cartographerKey)
  const current = parseWorldMaps(previous ?? '[]')
  for (const map of current) {
    if (map.timelineId === id && eventOnMap(map, id, eventId)) affected.add(map.id)
  }
  if (!affected.size) {
    saveTimeline(id, timeline, storage)
    return
  }
  const conflict = t('Карта или её привязка изменилась. Обновите страницу перед сохранением.')
  if (!previous || (!event && actions.length)) throw new Error(conflict)
  const next = current.map(map => {
    if (!affected.delete(map.id)) return map
    const original = maps.find(item => item.id === map.id)
    if (map.timelineId !== id || JSON.stringify(map) !== JSON.stringify(original)) throw new Error(conflict)
    const steps = actions.filter(a => a.mapId === map.id).map(({ action }) =>
      'name' in action ? { ...action, name: action.name.trim() } : action)
    const updated = withTerritorialEvent(map, id, eventId, event?.year ?? 0, steps)
    if (!validWorldMap(updated)) {
      throw new Error(`«${map.name}» — ${t('проверьте территории на дату события и зависимые изменения в другие годы.')}`)
    }
    return updated
  })
  if (affected.size) throw new Error(conflict)

  // Validate both documents before writing. Roll the maps back if the timeline exceeds the quota.
  saveTimeline(id, timeline, { setItem(key, json) {
    storage.setItem(cartographerKey, JSON.stringify(next))
    try { storage.setItem(key, json) }
    catch (error) {
      storage.setItem(cartographerKey, previous)
      throw error
    }
  } })
  return next
}
