import { useSyncExternalStore } from 'react'
import { timelineYearPrefix } from '../data/timelineStorage.ts'
import type { Timeline } from '../domain/timeline.ts'

// A shared cursor for all open tabs and panes of one timeline. Scrubbing must never save the map.
const years = new Map<string, number>()
const listeners = new Set<() => void>()
const key = (id: string) => timelineYearPrefix + id
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function readYear(id: string) {
  if (years.has(id)) return years.get(id)
  try {
    const saved = localStorage.getItem(key(id))
    if (saved !== null && Number.isSafeInteger(Number(saved))) return Number(saved)
  } catch { /* The cursor still works in memory. */ }
}

export function useTimelineYear(id?: string, bounds?: Pick<Timeline, 'startYear' | 'endYear'>) {
  const selected = useSyncExternalStore(subscribe, () => id ? readYear(id) : undefined)
  const year = id && bounds ? Math.max(bounds.startYear, Math.min(bounds.endYear, selected ?? bounds.startYear)) : undefined
  function selectYear(next: number) {
    if (!id || !bounds || !Number.isSafeInteger(next) || next < bounds.startYear || next > bounds.endYear || next === year) return
    years.set(id, next)
    try { localStorage.setItem(key(id), String(next)) } catch { /* optional preference */ }
    for (const listener of listeners) listener()
  }
  return { year, selectYear }
}
