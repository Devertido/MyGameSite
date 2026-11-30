import type { TimelineEvent } from './timeline.ts'

type ChronicleBounds = { startYear: number; endYear: number; daysPerYear: number }
type YearBounds = Pick<ChronicleBounds, 'startYear' | 'endYear'>

/** Presets show ten named intervals, preserving their size near either world edge. */
export function chronicleScaleWindow(bounds: YearBounds, year: number, interval: 10 | 50 | 100): YearBounds {
  const start = BigInt(bounds.startYear), end = BigInt(bounds.endYear)
  const requestedSpan = BigInt(interval) * 10n
  const span = end - start < requestedSpan ? end - start : requestedSpan
  let left = BigInt(year) - span / 2n
  if (left < start) left = start
  if (left + span > end) left = end - span
  return { startYear: Number(left), endYear: Number(left + span) }
}

/** Round divisions stay aligned to zero, even in negative or very large worlds. */
export function chronicleYearTicks(bounds: YearBounds, intervals = 10, fixedInterval?: 10 | 50 | 100): bigint[] {
  const start = BigInt(bounds.startYear), end = BigInt(bounds.endYear)
  if (start === end) return [start]
  const count = BigInt(Math.max(1, Math.floor(intervals)))
  const target = (end - start + count - 1n) / count
  let magnitude = 1n
  while (magnitude * 10n <= target) magnitude *= 10n
  const automaticStep = [1n, 2n, 5n, 10n].find(value => value * magnitude >= target)! * magnitude
  const step = fixedInterval !== undefined && BigInt(fixedInterval) >= target ? BigInt(fixedInterval) : automaticStep
  let first = start - start % step
  if (first < start) first += step
  const ticks: bigint[] = []
  for (let year = first; year <= end; year += step) ticks.push(year)
  return ticks.length ? ticks : [start]
}

/** A large, mostly empty world opens around authored dates without rewriting its bounds. */
export function initialChronicleWindow(bounds: YearBounds, anchors: readonly number[]): YearBounds {
  const start = BigInt(bounds.startYear), end = BigInt(bounds.endYear)
  if (end - start <= 10_000n) return { ...bounds }
  const dates = anchors.filter(year => Number.isSafeInteger(year) && year >= bounds.startYear && year <= bounds.endYear).map(BigInt)
  const focus = start > 0n ? start : end < 0n ? end : 0n
  const first = dates.reduce((value, year) => year < value ? year : value, dates[0] ?? focus)
  const last = dates.reduce((value, year) => year > value ? year : value, dates[0] ?? focus)
  const padding = dates.length ? (last - first) / 10n > 50n ? (last - first) / 10n : 50n : 500n
  return { startYear: Number(first - padding < start ? start : first - padding), endYear: Number(last + padding > end ? end : last + padding) }
}

export function centerChronicleWindow(bounds: YearBounds, current: YearBounds, year: number): YearBounds {
  if (year >= current.startYear && year <= current.endYear) return current
  const start = BigInt(bounds.startYear), end = BigInt(bounds.endYear)
  const span = BigInt(current.endYear) - BigInt(current.startYear)
  let left = BigInt(year) - span / 2n
  let right = left + span
  if (left < start) { left = start; right = start + span }
  if (right > end) { right = end; left = end - span }
  return { startYear: Number(left < start ? start : left), endYear: Number(right > end ? end : right) }
}

/** Inclusive years keep a period ending at the final day inside the shared axis. */
export function chroniclePosition(bounds: ChronicleBounds, year: bigint, elapsedDays = 0): number {
  const days = BigInt(bounds.daysPerYear)
  const total = (BigInt(bounds.endYear) - BigInt(bounds.startYear) + 1n) * days
  const offset = (year - BigInt(bounds.startYear)) * days + BigInt(elapsedDays)
  return Math.max(0, Math.min(100, Number(offset) / Number(total) * 100))
}

export function nearestChronicleEvent(events: readonly TimelineEvent[], year: number): TimelineEvent | undefined {
  const distance = (event: TimelineEvent) => {
    const target = BigInt(year)
    const first = BigInt(event.year), last = BigInt(event.end?.year ?? event.year)
    const difference = target < first ? first - target : target > last ? target - last : 0n
    return difference < 0n ? -difference : difference
  }
  return [...events].sort((left, right) => {
    const a = distance(left), b = distance(right)
    return a < b ? -1 : a > b ? 1 : Math.abs(left.year - year) - Math.abs(right.year - year) || left.year - right.year || (left.date?.first ?? 1) - (right.date?.first ?? 1)
  })[0]
}

/** Pack visible labels as well as bars, so short dates do not hide their neighbours. */
export function chronicleLabelSide(position: number, axisWidthRem: number, labelWidthRem: number, insetRem = 0): 'left' | 'right' {
  return position > 100 - (labelWidthRem - insetRem) / axisWidthRem * 100 ? 'left' : 'right'
}

export function chronicleRows<T extends { position: number; width: number; labelSide?: 'left' | 'right' }>(
  entries: readonly T[], axisWidthRem: number, minimumWidthRem: number, centered = false, anchorInsetRem = 0, gapRem = .5,
): (T & { row: number })[] {
  const ends: number[] = []
  // Adjacent bands share an edge; tolerate only rounding from percent-to-rem conversion.
  const edgeTolerance = gapRem === 0 ? Math.max(1, axisWidthRem) * Number.EPSILON * 8 : 0
  return [...entries].sort((left, right) => left.position - right.position).map(entry => {
    const offset = entry.position / 100 * axisWidthRem
    const barWidth = entry.width / 100 * axisWidthRem
    const width = Math.max(minimumWidthRem, barWidth)
    const left = entry.labelSide === 'left' ? offset - minimumWidthRem + anchorInsetRem
      : entry.labelSide === 'right' ? offset - anchorInsetRem
      : offset - (centered ? width / 2 : 0)
    const right = entry.labelSide === 'left' ? offset + Math.max(barWidth, anchorInsetRem)
      : entry.labelSide === 'right' ? offset + Math.max(barWidth, minimumWidthRem - anchorInsetRem)
      : left + width
    const free = ends.findIndex(end => left + edgeTolerance >= end + gapRem)
    const row = free < 0 ? ends.length : free
    ends[row] = right
    return { ...entry, row }
  })
}
