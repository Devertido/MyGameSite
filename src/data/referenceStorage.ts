import { standardYear } from '../domain/calendar.ts'
import type { Timeline } from '../domain/timeline.ts'
import { importTimeline, saveTimeline } from './timelineStorage.ts'

export const referenceId = 'independent-reference'
export const referenceKey = 'arena-atlas:reference:v1'
export function hasReference(storage: Pick<Storage, 'getItem'> = globalThis.localStorage) { return storage.getItem(referenceKey) !== null }
export function readReference(storage: Pick<Storage, 'getItem'> = globalThis.localStorage): Timeline {
  const json = storage.getItem(referenceKey)
  if (json) return importTimeline(json)
  return {
    name: 'Справочник', startYear: -1000000, endYear: 1000000, daysPerYear: 365,
    calendars: [{ name: 'Основной календарь', months: standardYear.months, weekdayNames: standardYear.weekdayNames,
      firstWeekday: 0, epochWeekday: 0, era: { systemAnchorYear: 0, calendarAnchorYear: 0, hasYearZero: true } }],
  }
}
export function writeReference(timeline: Timeline, storage: Pick<Storage, 'setItem'> = globalThis.localStorage) {
  saveTimeline(referenceId, timeline, { setItem: (_key, json) => storage.setItem(referenceKey, JSON.stringify({ version: 1, timeline: JSON.parse(json) })) })
}
