import type { LocationMapPlan } from './locationMapPlan.ts'
import type { Population } from './population.ts'
import type { Trade } from './trade.ts'
import { isBanner, type Banner } from './banner.ts'
import { t } from '../i18n.ts'
import type { AbilityScores } from './abilities.ts'
import type { WorldLore, RaceTraits } from './lore.ts'
import { displayMonthName, type CalendarMonth } from './calendar.ts'
import type { CalendarEra } from './calendarYear'

export type EntryStatus = 'draft' | 'canon'
export type GalleryImage = { image: string; caption: string }
export type EntryMetadata = { status?: EntryStatus; gallery?: GalleryImage[] }

export type Timeline = {
  cardAliases?: { section: string; id: string; names: string[] }[]
  catalogCovers?: { key: string; image: string }[]
  lore?: WorldLore
  name: string
  startYear: number
  endYear: number
  daysPerYear: number
  events?: TimelineEvent[]
  characters?: TimelineCharacter[]
  organizations?: Organization[]
  chronicles?: ArchiveEntry[]
  items?: ArchiveEntry[]
  goods?: ArchiveEntry[]
  locations?: ArchiveEntry[]
  calendars: [TimelineCalendar, ...TimelineCalendar[]]
}

export type TimelineCalendar = {
  name: string
  months: CalendarMonth[]
  weekdayNames: string[]
  firstWeekday: number
  epochWeekday: number
  era: CalendarEra
}

export function validateTimelineBounds(
  startYear: number,
  endYear: number,
  original?: Pick<Timeline, 'startYear' | 'endYear'>,
): string | null {
  if (!Number.isSafeInteger(startYear) || !Number.isSafeInteger(endYear)) {
    return t('Введите целые годы от −9 007 199 254 740 991 до 9 007 199 254 740 991.')
  }

  if (endYear < startYear) {
    return t('Конечный год должен быть не раньше начального.')
  }

  if (original && (startYear > original.startYear || endYear < original.endYear)) {
    return t('Новые границы должны включать весь текущий диапазон таймлайна.')
  }

  return null
}

export const eventTypes = {
  battle: { label: 'Битва', icon: '⚔' },
  other: { label: 'Другое', icon: '◆' },
} as const

export type EventType = keyof typeof eventTypes

export type TimelineEvent = EntryMetadata & {
  type?: EventType
  color?: string
  id: string
  year: number
  title: string
  description: string
  characterIds?: string[]
  sides?: EventSide[]
  onTimeline?: boolean
  date?: EventDays
  end?: EventEndpoint
}

export function validateEvent(
  event: Omit<TimelineEvent, 'id'>,
  bounds: Pick<Timeline, 'startYear' | 'endYear' | 'daysPerYear'>,
): string | null {
  if (!event.title.trim()) return t('Введите название события.')
  if (!isEventEndpoint(event, bounds) || (event.end !== undefined && !isEventEndpoint(event.end, bounds))) {
    return t('Укажите допустимые даты в пределах таймлайна.')
  }
  if (event.end && (event.end.year < event.year ||
      (event.end.year === event.year && (event.end.date?.last ?? bounds.daysPerYear) < (event.date?.first ?? 1)))) {
    return t('Конец периода должен быть не раньше начала.')
  }
  return null
}

export type EventDays = { first: number; last: number }
export type EventEndpoint = { year: number; date?: EventDays }

function isEventEndpoint(value: unknown, bounds: Pick<Timeline, 'startYear' | 'endYear' | 'daysPerYear'>): value is EventEndpoint {
  if (typeof value !== 'object' || value === null) return false
  const { year, date } = value as Partial<EventEndpoint>
  if (typeof year !== 'number' || !Number.isSafeInteger(year) || year < bounds.startYear || year > bounds.endYear) return false
  return date === undefined || (date !== null && Number.isSafeInteger(date.first) &&
    Number.isSafeInteger(date.last) && date.first >= 1 && date.last >= date.first && date.last <= bounds.daysPerYear)
}

export function eventDays(months: readonly CalendarMonth[], month: number, day?: number): EventDays | null {
  if (!Number.isSafeInteger(month) || month < 1) return null
  const selected = months[month - 1]
  if (!selected || (day !== undefined && (!Number.isSafeInteger(day) || day < 1 || day > selected.days))) return null
  const offset = months.slice(0, month - 1).reduce((sum, item) => sum + item.days, 0)
  return { first: offset + (day ?? 1), last: offset + (day ?? selected.days) }
}

export function calendarDay(months: readonly CalendarMonth[], offset: number): string {
  let day = offset
  for (const month of months) {
    if (day <= month.days) return `${day} · ${displayMonthName(month.name)}`
    day -= month.days
  }
  throw new RangeError(t('День вне календарного года.'))
}

export type CharacterDate = { year: number; dayOfYear: number }

export function isCharacterDate(value: unknown, daysPerYear: number): value is CharacterDate {
  if (typeof value !== 'object' || value === null) return false
  const { year, dayOfYear } = value as Partial<CharacterDate>
  return Number.isSafeInteger(year) && typeof dayOfYear === 'number' &&
    Number.isSafeInteger(dayOfYear) && dayOfYear >= 1 && dayOfYear <= daysPerYear
}

export function isCharacterLifeOrderValid(birth?: CharacterDate, death?: CharacterDate): boolean {
  return !birth || !death || birth.year < death.year ||
    (birth.year === death.year && birth.dayOfYear <= death.dayOfYear)
}

export type TimelineCharacter = EntryMetadata & {
  spouseId?: string
  loverIds?: string[]
  bornOutsideMarriage?: boolean
  abilities?: AbilityScores
  parentIds?: string[]
  dynasty?: string
  characterClass?: string
  backgroundId?: string
  abilityNames?: string[]
  level?: number
  surname?: string
  race?: string
  raceTraits?: RaceTraits
  sex?: string
  birth?: CharacterDate
  death?: CharacterDate
  portrait?: string
  color?: string
  biography?: string
  id: string
  name: string
  description: string
}

export type EventSide = {
  organizationId?: string
  id: string
  name: string
  characterIds: string[]
}

export const defaultOrganizationColor = '#805423'

export type Organization = EntryMetadata & {
  color?: string
  description?: string
  locationIds?: string[]
  onTimeline?: boolean
  emblem?: string
  banner?: Banner
  id: string
  name: string
  type: string
  government?: string
  trade?: Trade
  memberCount?: number
  startYear?: number
  endYear?: number
  memberIds: string[]
}

export function isAtlasColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

export function validateOrganization(organization: Organization, timeline: Timeline): string | null {
  if (organization.banner !== undefined && !isBanner(organization.banner)) return t('Проверьте параметры знамени.')
  if (organization.color !== undefined && !isAtlasColor(organization.color)) return t('Выберите допустимый цвет организации.')
  if (!organization.name.trim()) return t('Укажите название организации.')
  if (organization.memberCount !== undefined &&
      (!Number.isSafeInteger(organization.memberCount) || organization.memberCount < organization.memberIds.length)) {
    return t('Количество членов не может быть меньше числа выбранных персонажей.')
  }
  const { startYear, endYear } = organization
  const validYear = (year: number) => Number.isSafeInteger(year) && year >= timeline.startYear && year <= timeline.endYear
  if ((startYear !== undefined && !validYear(startYear)) || (endYear !== undefined && !validYear(endYear)) ||
      (startYear !== undefined && endYear !== undefined && endYear < startYear)) {
    return t('Укажите годы в пределах таймлайна. Окончание должно быть не раньше основания.')
  }
  const ids = new Set(timeline.characters?.map(({ id }) => id))
  if (new Set(organization.memberIds).size !== organization.memberIds.length ||
      organization.memberIds.some((id) => !ids.has(id))) return t('Проверьте список членов организации.')
  return null
}

export type ArchiveEntry = EntryMetadata & {
  material?: import('./itemDamage.ts').ItemMaterial
  massKg?: number
  requiredSkill?: string
  damageFormula?: string
  mapImage?: string
  mapPlan?: LocationMapPlan
  population?: Population
  trade?: Trade
  chronicleIds?: string[]
  image?: string
  eventIds?: string[]
  characterIds?: string[]
  ownerId?: string
  id: string
  title: string
  summary: string
  body: string
  type?: string
  rarity?: string
}

export const organizationTypes = ['Государство', 'Провинция', 'Банда', 'Орден', 'Клан', 'Гильдия', 'Союз', 'Фракция']
export const governments = ['Монархия', 'Абсолютная монархия', 'Конституционная монархия', 'Выборная монархия',
  'Республика', 'Парламентская республика', 'Президентская республика', 'Теократия', 'Олигархия', 'Диктатура', 'Племенной совет']

export function displayOrganizationType(type: string): string {
  return organizationTypes.includes(type) ? t(type) : type
}
