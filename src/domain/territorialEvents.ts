import type { WorldMap } from './cartographer.ts'
import type { TimelineEvent } from './timeline.ts'
import { isProvince, type Region, type RegionEdit } from './mapCatalog.ts'

export type TerritorialAction =
  | { kind: 'transfer'; target: string; provinces: string[] }
  | { kind: 'create'; key: string; name: string; color: string; provinces: string[] }
  | { kind: 'split'; source: string; key: string; name: string; color: string; provinces: string[] }
  | { kind: 'merge'; source: string; target: string }

export type TerritorialEvent = {
  timelineId: string
  eventId: string
  year: number
  // Index between manual edits, so later drawing in the founding year can use the new state.
  after: number
  actions: TerritorialAction[]
}

export type MapAction = { mapId: string; action: TerritorialAction }
export type EventMapChange = { eventId: string; maps: WorldMap[]; actions: MapAction[] }

export function eventOnMap(map: WorldMap, timelineId: string, eventId: string) {
  return map.territorialEvents?.find(e => e.timelineId === timelineId && e.eventId === eventId)
}

// An unlinked map stays at its last state. Reconcile moved or removed events only on reconnect.
export function linkMapTimeline(map: WorldMap, id: string, events: TimelineEvent[] = []): WorldMap {
  if (!id) return { ...map, timelineId: undefined }
  const dates = new Map(events.map(e => [e.id, e.year]))
  const history = map.territorialEvents?.flatMap(change => {
    if (change.timelineId !== id) return [change]
    const year = dates.get(change.eventId)
    return year === undefined ? [] : [{ ...change, year }]
  })
  return { ...map, timelineId: id, territorialEvents: history?.length ? history : undefined,
    political: true, layers: { ...map.layers, land: true, borders: true, provinces: true } }
}

export function withTerritorialEvent(map: WorldMap, timelineId: string, eventId: string, year: number,
  actions: TerritorialAction[]): WorldMap {
  const previous = eventOnMap(map, timelineId, eventId)
  const events = map.territorialEvents ?? []
  if (!actions.length) {
    if (!previous) return map
    const remaining = events.filter(e => e !== previous)
    return { ...map, territorialEvents: remaining.length ? remaining : undefined }
  }
  const entry = { timelineId, eventId, year, actions, after: previous?.after ?? map.cursor }
  return { ...map, territorialEvents: previous ? events.map(e => e === previous ? entry : e) : [...events, entry] }
}

const text = (s: unknown): s is string => typeof s === 'string' && !!s.trim()
export function validTerritorialEvents(map: WorldMap) {
  if (map.territorialEvents === undefined) return true
  if (!Array.isArray(map.territorialEvents)) return false
  const ids = new Set<string>()
  return map.territorialEvents.every(e => {
    if (!e || typeof e !== 'object' || 'kind' in e || !text(e.timelineId) || !text(e.eventId) || !Number.isSafeInteger(e.year) ||
      !Number.isInteger(e.after) || e.after < 0 || e.after > map.edits.length ||
      !Array.isArray(e.actions) || !e.actions.length) return false
    const id = JSON.stringify([e.timelineId, e.eventId])
    if (ids.has(id)) return false
    ids.add(id)
    return e.actions.every(a => {
      if (!a) return false
      if (a.kind === 'merge') return text(a.source) && text(a.target) && a.target !== a.source
      if (!Array.isArray(a.provinces) || !a.provinces.every(text) ||
        new Set(a.provinces).size !== a.provinces.length || (!a.provinces.length && a.kind !== 'create')) return false
      if (a.kind === 'transfer') return text(a.target)
      return (a.kind === 'create' || (a.kind === 'split' && text(a.source))) &&
        text(a.key) && text(a.name) && a.name.length <= 60 && typeof a.color === 'string' && /^#[\da-f]{6}$/i.test(a.color)
    })
  })
}

// Resolve against the owners at the time of the event, including any backdated edits.
export function actionChanges(action: TerritorialAction, regions: Map<string, Region>): RegionEdit[] | undefined {
  const changes: RegionEdit[] = []
  if ('source' in action) {
    const source = regions.get(action.source)
    if (!source || isProvince(source)) return
  }
  let owner: Region
  if ('target' in action) {
    const target = regions.get(action.target)
    if (!target || isProvince(target) || (action.kind === 'merge' && action.source === action.target)) return
    owner = target
  } else {
    if (regions.has(action.key)) return
    owner = { kind: 'region', key: action.key, name: action.name, color: action.color, crest: 'star', parent: '' }
    changes.push(owner)
  }
  const keys = action.kind === 'merge'
    ? [...regions.values()].filter(r => r.parent === action.source).map(r => r.key)
    : action.provinces
  for (const key of keys) {
    const province = regions.get(key)
    if (!province || !isProvince(province) || (action.kind === 'split' && province.parent !== action.source)) return
    changes.push({ ...province, parent: owner.key, color: owner.color })
  }
  if (action.kind === 'merge') changes.push({ kind: 'retire', key: action.source })
  return changes
}
