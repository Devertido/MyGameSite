import { standardYear } from '../domain/calendar'
import type { Timeline } from '../domain/timeline'
import { importTimeline, saveTimeline } from './timelineStorage'

export const referenceId = 'independent-reference'
const referenceKey = 'arena-atlas:reference:v1'
export function hasReference() { return localStorage.getItem(referenceKey) !== null }
export function readReference(): Timeline {
  const json = localStorage.getItem(referenceKey)
  if (json) return importTimeline(json)
  return {
    name: 'Справочник', startYear: -1000000, endYear: 1000000, daysPerYear: 365,
    calendars: [{ name: 'Основной календарь', months: standardYear.months, weekdayNames: standardYear.weekdayNames,
      firstWeekday: 0, epochWeekday: 0, era: { systemAnchorYear: 0, calendarAnchorYear: 0, hasYearZero: true } }],
  }
}
export function writeReference(timeline: Timeline) {
  saveTimeline(referenceId, timeline, { setItem: (_key, json) => localStorage.setItem(referenceKey, JSON.stringify({ version: 1, timeline: JSON.parse(json) })) })
}
