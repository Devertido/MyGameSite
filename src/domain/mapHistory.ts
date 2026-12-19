import type { MapEdit, WorldMap } from './cartographer.ts'
import type { Region } from './mapCatalog.ts'
import type { MapOverlay } from './mapThemes.ts'
import { actionChanges, eventOnMap, validTerritorialEvents, type TerritorialEvent } from './territorialEvents.ts'

// The year belongs to the viewer. It is shared between panes, never written into the map.
export type MapView = WorldMap & { asOf?: number; overlay?: MapOverlay }
export type PoliticalEdit = Extract<MapEdit, { kind: 'region' | 'retire' | 'territory' | 'regionLabel' | 'relation' | 'tradeRoute' }>
function political(edit: MapEdit): edit is PoliticalEdit {
  return edit.kind === 'region' || edit.kind === 'territory' || edit.kind === 'retire' || edit.kind === 'regionLabel' ||
    edit.kind === 'relation' || edit.kind === 'tradeRoute'
}

export function mapAtYear(map: MapView, year?: number): MapView {
  if (year === undefined) return map.asOf === undefined ? map : mapDocument(map)
  return { ...map, asOf: year }
}

export function mapDocument(view: MapView): WorldMap {
  const { asOf: _year, overlay: _overlay, ...map } = view
  return map
}

export function changeYears(map: WorldMap): number[] {
  const years = new Set(map.territorialEvents?.map(e => e.year))
  for (let i = 0; i < map.cursor; i++) {
    const year = map.edits[i].year
    if (year !== undefined) years.add(year)
  }
  return [...years].sort((a, b) => a - b)
}

const fields: (keyof Region)[] = ['name', 'color', 'parent', 'province', 'crest', 'organization', 'localCrest',
  'trade', 'cultureId', 'faithId', 'fontSize', 'labelAngle', 'labelBend', 'labelSpan', 'showShield']

export function datePoliticalEdit(map: MapView, edit: MapEdit, regions: () => Region[]): MapEdit {
  if (!political(edit)) return edit
  // Unlinked maps with a history continue from the most recent state without rewriting the past.
  const year = map.asOf ?? changeYears(map).at(-1)
  if (year === undefined) return edit
  if (edit.kind !== 'region') return { ...edit, year }
  const previous = regions().find(r => r.key === edit.key)
  if (!previous) return { ...edit, year }
  // An earlier transfer must survive a later rename, label edit or change of goods.
  const changed = fields.filter(key => JSON.stringify(previous[key]) !== JSON.stringify(edit[key]))
  if (changed.includes('parent') && !changed.includes('color')) changed.push('color')
  return { ...edit, year, changed }
}

// Sort only political edits. Index-based links to rivers, roads, stamps and bridges stay intact.
// Undated edits form the original map. Stable sort preserves drawing order within each year.
export function politicalEdits(map: MapView): PoliticalEdit[] {
  return resolveHistory(map) ?? []
}

// Editing a founding event must not offer its own state (or a later state) as a source.
export function regionsBeforeEvent(map: WorldMap, timelineId: string, eventId: string, year: number) {
  const previous = eventOnMap(map, timelineId, eventId)
  const stop = { timelineId, eventId, year, after: previous?.after ?? map.cursor, actions: [] }
  const events = map.territorialEvents ?? []
  const regions = new Map<string, Region>()
  resolveHistory({ ...map, asOf: year, territorialEvents: previous
    ? events.map(e => e === previous ? stop : e) : [...events, stop] }, false, regions, stop)
  return regions
}

function resolveHistory(map: MapView, validating = false, regions = new Map<string, Region>(), stop?: TerritorialEvent) {
  const events = map.territorialEvents?.filter(e => map.asOf === undefined || e.year <= map.asOf)
    .sort((a, b) => a.after - b.after) ?? []
  const edits: (PoliticalEdit | TerritorialEvent)[] = []
  let dated = events.length > 0
  let event = 0
  for (let i = 0; i < map.cursor; i++) {
    while (event < events.length && events[event].after <= i) edits.push(events[event++])
    const edit = map.edits[i]
    if (!political(edit)) continue
    if (edit.year !== undefined) {
      if (map.asOf !== undefined && edit.year > map.asOf) continue
      dated = true
    }
    edits.push(edit)
  }
  if (!dated) return edits as PoliticalEdit[]
  while (event < events.length) edits.push(events[event++])
  edits.sort((a, b) => (a.year ?? -Infinity) - (b.year ?? -Infinity))
  const result: PoliticalEdit[] = []
  function apply(edit: PoliticalEdit) {
    if (edit.kind === 'retire') {
      regions.delete(edit.key)
      for (const child of regions.values()) if (child.parent === edit.key) regions.delete(child.key)
    }
    if (edit.kind !== 'region') return edit
    const { year: _year, changed, ...values } = edit
    const previous = regions.get(edit.key)
    const region = changed && previous ? { ...previous } : values
    if (changed && previous) for (const key of fields) {
      if (changed.includes(key)) Object.assign(region, { [key]: values[key] })
    }
    regions.set(region.key, region)
    // For validation, distinguish an update of a retired region from a newly created region.
    return validating && changed ? { ...region, changed } : region
  }
  for (const step of edits) {
    if (step === stop) break
    if ('kind' in step) {
      result.push(apply(step))
      continue
    }
    for (const action of step.actions) {
      const changes = actionChanges(action, regions)
      if (!changes) return
      // Keep the original stacking order of strokes and erasers, including detached islands.
      // During validation the old strokes must still reference the state that drew them.
      if (!validating && action.kind === 'merge') {
        for (let i = 0; i < result.length; i++) {
          const edit = result[i]
          if (edit.kind === 'territory' && edit.region === action.source) result[i] = { ...edit, region: action.target }
        }
      }
      for (const change of changes) result.push(apply(change))
    }
  }
  return result
}

// Check dependencies in world order (including redo), not the order the author entered the dates.
export function validationOrder(map: WorldMap): MapEdit[] | undefined {
  if (!validTerritorialEvents(map)) return
  let dated = !!map.territorialEvents?.length
  for (const edit of map.edits) {
    if (!edit || typeof edit !== 'object') return
    if (edit.year !== undefined) {
      if (!Number.isSafeInteger(edit.year) || !political(edit)) return
      dated = true
    }
    if (edit.changed !== undefined && (edit.year === undefined || edit.kind !== 'region' ||
      !Array.isArray(edit.changed) || !edit.changed.every(key => fields.some(field => field === key)))) return
  }
  if (!dated) return map.edits
  const history = resolveHistory({ ...map, asOf: undefined, cursor: map.edits.length }, true)
  if (!history || (map.territorialEvents?.length && map.cursor < map.edits.length &&
    !resolveHistory({ ...map, asOf: undefined }, true))) return
  let slot = 0
  const ordered = map.edits.map(edit => political(edit) ? history[slot++] : edit)
  return ordered.concat(history.slice(slot))
}
