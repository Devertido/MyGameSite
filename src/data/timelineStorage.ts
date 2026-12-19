import { itemMaterials, parseDamageFormula } from '../domain/itemDamage.ts'
import { validLocationMapPlan } from '../domain/locationMapPlan.ts'
import { validPopulation } from '../domain/population.ts'
import { validTrade } from '../domain/trade.ts'
import { validLovers, validSpouses } from '../domain/houseTree.ts'
import { t } from '../i18n.ts'
import { validAbilityScores } from '../domain/abilities.ts'
import { validClassLevel, validFamily, validLore, validRaceTraits } from '../domain/lore.ts'
import { validateMonths, validateWeek } from '../domain/calendar.ts'
import { validateCalendarEra } from '../domain/calendarYear.ts'
import { isAtlasColor, isCharacterDate, isCharacterLifeOrderValid, validateOrganization, validateEvent, type Organization, type ArchiveEntry, type Timeline, type TimelineCalendar, type TimelineCharacter, type TimelineEvent } from '../domain/timeline.ts'

const keyPrefix = 'arena-atlas:timeline:v1:'
export const timelineYearPrefix = 'arena-atlas:timeline-year:'

export type SavedTimeline = { id: string; timeline: Timeline }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function validEventSides(sides: unknown, participants: unknown): boolean {
  if (!Array.isArray(sides)) return false
  const allowed = new Set(Array.isArray(participants) ? participants : [])
  const assigned = new Set<string>()
  const ids = new Set<string>()

  for (const side of sides as unknown[]) {
    if (!isRecord(side) || typeof side.id !== 'string' || !side.id.trim() ||
        side.id === 'unassigned' || ids.has(side.id) ||
        typeof side.name !== 'string' || !side.name.trim() || !Array.isArray(side.characterIds)) return false
    if ('organizationId' in side && (typeof side.organizationId !== 'string' || !side.organizationId.trim())) return false
    ids.add(side.id)
    for (const id of side.characterIds as unknown[]) {
      if (typeof id !== 'string' || !allowed.has(id) || assigned.has(id)) return false
      assigned.add(id)
    }
  }
  return true
}

function parseTimeline(value: unknown): Timeline | null {
  if (!isRecord(value)) return null
  const { name, startYear, endYear, daysPerYear } = value
  if (typeof name !== 'string' || !name.trim() ||
      typeof startYear !== 'number' || !Number.isSafeInteger(startYear) ||
      typeof endYear !== 'number' || !Number.isSafeInteger(endYear) || endYear < startYear ||
      typeof daysPerYear !== 'number') return null

  // Старые записи содержат один календарь без названия.
  const legacy = !('calendars' in value) && isRecord(value.calendar)
  const calendars: unknown = legacy
    ? [{ ...value.calendar as Record<string, unknown>, name: 'Основной календарь' }]
    : value.calendars

  if (!Array.isArray(calendars) || !calendars.length ||
      !calendars.every((calendar: unknown) => isCalendar(calendar, daysPerYear))) return null

  const [first, ...rest] = calendars
  if (!first) return null
  const timeline: Timeline = { name, startYear, endYear, daysPerYear, calendars: [first, ...rest] }
  const characterIds = new Set<string>()
  if ('characters' in value) {
    const characters = value.characters
    if (!Array.isArray(characters)) return null
    const parsed: TimelineCharacter[] = []
    for (const character of characters as unknown[]) {
      if (!isRecord(character) || typeof character.id !== 'string' || !character.id.trim() ||
          characterIds.has(character.id) || typeof character.name !== 'string' || !character.name.trim() ||
          typeof character.description !== 'string' || ('color' in character && !isAtlasColor(character.color)) ||
          ('biography' in character && typeof character.biography !== 'string')) return null
      if (!validMetadata(character)) return null
      const { status, gallery } = character as TimelineCharacter
      const { surname, race, raceTraits, sex, birth, death, portrait, parentIds, dynasty, characterClass, backgroundId, level, abilities, abilityNames, spouseId, loverIds, bornOutsideMarriage } = character
      if ((parentIds !== undefined && !isIdList(parentIds)) ||
          (abilities !== undefined && !validAbilityScores(abilities)) ||
          (raceTraits !== undefined && (!race || !validRaceTraits(raceTraits))) ||
          (abilityNames !== undefined && !isIdList(abilityNames)) ||
          (level !== undefined && !validClassLevel(level)) ||
          (characterClass !== undefined && typeof characterClass !== 'string') ||
          (backgroundId !== undefined && typeof backgroundId !== 'string') ||
          (loverIds !== undefined && !isIdList(loverIds)) ||
          (bornOutsideMarriage !== undefined && typeof bornOutsideMarriage !== 'boolean') ||
          (spouseId !== undefined && typeof spouseId !== 'string') ||
          (dynasty !== undefined && typeof dynasty !== 'string') ||
          (surname !== undefined && typeof surname !== 'string') ||
          (race !== undefined && typeof race !== 'string') ||
          (sex !== undefined && typeof sex !== 'string') ||
          (birth !== undefined && !isCharacterDate(birth, daysPerYear)) ||
          (death !== undefined && !isCharacterDate(death, daysPerYear)) ||
          (portrait !== undefined && !isStoredPortrait(portrait)) ||
          !isCharacterLifeOrderValid(birth, death)) return null
      characterIds.add(character.id)
      parsed.push({ id: character.id, name: character.name, description: character.description,
        ...(status !== undefined ? { status } : {}),
        ...(gallery !== undefined ? { gallery } : {}),
        ...(parentIds !== undefined ? { parentIds } : {}),
        ...(abilities !== undefined ? { abilities } : {}),
        ...(raceTraits !== undefined ? { raceTraits } : {}),
        ...(abilityNames !== undefined ? { abilityNames } : {}),
        ...(level !== undefined ? { level } : {}),
        ...(characterClass !== undefined ? { characterClass } : {}),
        ...(backgroundId !== undefined ? { backgroundId } : {}),
        ...(spouseId !== undefined ? { spouseId } : {}),
        ...(loverIds !== undefined ? { loverIds } : {}),
        ...(bornOutsideMarriage !== undefined ? { bornOutsideMarriage } : {}),
        ...(dynasty !== undefined ? { dynasty } : {}),
        ...(surname !== undefined ? { surname } : {}),
        ...(race !== undefined ? { race } : {}),
        ...(sex !== undefined ? { sex } : {}),
        ...(birth !== undefined ? { birth } : {}),
        ...(death !== undefined ? { death } : {}),
        ...(portrait !== undefined ? { portrait } : {}),
        ...(isAtlasColor(character.color) ? { color: character.color } : {}),
        ...(typeof character.biography === 'string' ? { biography: character.biography } : {}),
      })
    }
    if (!validFamily(parsed) || !validSpouses(parsed) || !validLovers(parsed)) return null
    timeline.characters = parsed
  }

  if ('events' in value) {
    const events = value.events
    if (!Array.isArray(events) || !events.every((event: unknown): event is TimelineEvent =>
      isRecord(event) && typeof event.id === 'string' && Boolean(event.id.trim()) &&
      validMetadata(event) && typeof event.year === 'number' && typeof event.title === 'string' &&
      typeof event.description === 'string' && (!('color' in event) || isAtlasColor(event.color)) &&
      (event.type === undefined || event.type === 'battle' || event.type === 'other') &&
      (!('onTimeline' in event) || typeof event.onTimeline === 'boolean') &&
      (!('characterIds' in event) || (Array.isArray(event.characterIds) &&
        new Set(event.characterIds).size === event.characterIds.length &&
        event.characterIds.every((id: unknown) => typeof id === 'string' && characterIds.has(id)))) &&
      (!('sides' in event) || validEventSides(event.sides, event.characterIds)) &&
      validateEvent({ year: event.year, title: event.title, description: event.description,
        date: event.date as TimelineEvent['date'], end: event.end as TimelineEvent['end'] }, timeline) === null
    )) return null

    if (new Set(events.map(({ id }) => id)).size !== events.length) return null
    timeline.events = events
  }
  if ('organizations' in value) {
    const organizations = value.organizations
    if (!Array.isArray(organizations) || !organizations.every((item: unknown): item is Organization =>
      isRecord(item) && typeof item.id === 'string' && Boolean(item.id.trim()) &&
      validMetadata(item) && typeof item.name === 'string' && typeof item.type === 'string' &&
      (!('startYear' in item) || typeof item.startYear === 'number') && (!('endYear' in item) || typeof item.endYear === 'number') &&
      (!('government' in item) || typeof item.government === 'string') &&
      (item.trade === undefined || validTrade(item.trade)) &&
      (!('memberCount' in item) || typeof item.memberCount === 'number') &&
      Array.isArray(item.memberIds) && item.memberIds.every((id: unknown) => typeof id === 'string') &&
      (!('emblem' in item) || isStoredImage(item.emblem)) &&
      (!('description' in item) || typeof item.description === 'string') &&
      (!('onTimeline' in item) || typeof item.onTimeline === 'boolean') &&
      (!('locationIds' in item) || isIdList(item.locationIds)) &&
      validateOrganization(item as Organization, timeline) === null
    ) || new Set(organizations.map(({ id }) => id)).size !== organizations.length) return null
    timeline.organizations = organizations
  }
  const organizationIds = new Set(timeline.organizations?.map(({ id }) => id))
  if (timeline.events?.some((event) => event.sides?.some((side) =>
    side.organizationId !== undefined && !organizationIds.has(side.organizationId)
  ))) return null

  for (const field of ['chronicles', 'items', 'goods', 'locations'] as const) {
    if (!(field in value)) continue
    const entries = value[field]
    if (!Array.isArray(entries) || !entries.every(isArchiveEntry) ||
        new Set(entries.map(({ id }) => id)).size !== entries.length) return null
    if (entries.some((entry) =>
      entry.chronicleIds?.some((id) => field !== 'chronicles' || id === entry.id || !entries.some((note) => note.id === id)) ||
      entry.characterIds?.some((id) => !characterIds.has(id)) ||
      (field !== 'items' && (entry.material !== undefined || entry.massKg !== undefined || entry.requiredSkill !== undefined || entry.damageFormula !== undefined)) ||
      ((entry.mapImage !== undefined || entry.mapPlan !== undefined || entry.population !== undefined) && field !== 'locations') ||
      (entry.ownerId !== undefined && !characterIds.has(entry.ownerId)) ||
      entry.eventIds?.some((id) => !timeline.events?.some((event) => event.id === id))
    )) return null
    timeline[field] = entries
  }

  const locationIds = new Set(timeline.locations?.map(({ id }) => id))
  if (timeline.organizations?.some(({ locationIds: linked }) => linked?.some((id) => !locationIds.has(id)))) return null

  if (value.catalogCovers !== undefined) {
    if (!Array.isArray(value.catalogCovers) || !value.catalogCovers.every(entry =>
      isRecord(entry) && typeof entry.key === 'string' && entry.key.trim() && isStoredImage(entry.image)) ||
      new Set(value.catalogCovers.map(entry => entry.key)).size !== value.catalogCovers.length) return null
    timeline.catalogCovers = value.catalogCovers
  }
  if (value.cardAliases !== undefined) {
    if (!Array.isArray(value.cardAliases) || !value.cardAliases.every(entry => entry &&
      typeof entry.section === 'string' && typeof entry.id === 'string' && Array.isArray(entry.names) &&
      entry.names.every((name: unknown) => typeof name === 'string' && name.trim()))) return null
    timeline.cardAliases = value.cardAliases
  }
  if ('lore' in value) {
    if (!validLore(value.lore, timeline)) return null
    timeline.lore = value.lore
  }
  const abilityNames = new Set(timeline.lore?.abilities)
  const spellNames = new Set(timeline.lore?.spells)
  const cultureIds = new Set(timeline.lore?.cultures.map(item => item.id))
  if (timeline.characters?.some(person => person.raceTraits?.abilityNames?.some(name => !abilityNames.has(name)) ||
    person.raceTraits?.cultureIds?.some(id => !cultureIds.has(id)) ||
    person.raceTraits?.spellNames?.some(name => !spellNames.has(name)))) return null
  const backgroundIds = new Set(timeline.lore?.backgrounds?.map(entry => entry.id))
  if (timeline.characters?.some(person => person.backgroundId !== undefined && !backgroundIds.has(person.backgroundId))) return null
  if (timeline.characters?.some((person) => person.abilityNames?.some((name) => !abilityNames.has(name)))) return null
  return timeline
}

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id: unknown) => typeof id === 'string' && Boolean(id.trim())) &&
    new Set(value).size === value.length
}

function isStoredPortrait(value: unknown): value is string {
  return isStoredImage(value) || (typeof value === 'string' && value.length <= 900_000 &&
    /^data:image\/gif;base64,R0lGOD[dl]h[A-Za-z0-9+/]*={0,2}$/.test(value))
}

function isStoredImage(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 900_000 &&
    /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
}

function validMetadata(entry: Record<string, unknown>): boolean {
  return (entry.status === undefined || entry.status === 'draft' || entry.status === 'canon') &&
    (entry.gallery === undefined || (Array.isArray(entry.gallery) && entry.gallery.every((image: unknown) =>
      isRecord(image) && isStoredImage(image.image) && typeof image.caption === 'string')))
}

function isArchiveEntry(entry: unknown): entry is ArchiveEntry {
  return isRecord(entry) &&
    typeof entry.id === 'string' && Boolean(entry.id.trim()) &&
    typeof entry.title === 'string' && Boolean(entry.title.trim()) &&
    validMetadata(entry) && (!('chronicleIds' in entry) || isIdList(entry.chronicleIds)) &&
    typeof entry.summary === 'string' && typeof entry.body === 'string' &&
    (!('eventIds' in entry) || isIdList(entry.eventIds)) &&
    (!('characterIds' in entry) || isIdList(entry.characterIds)) &&
    (!('ownerId' in entry) || typeof entry.ownerId === 'string') &&
    (!('type' in entry) || typeof entry.type === 'string') &&
    (!('image' in entry) || isStoredImage(entry.image)) &&
    (entry.mapImage === undefined || isStoredImage(entry.mapImage)) &&
    (entry.population === undefined || validPopulation(entry.population)) &&
    (entry.trade === undefined || validTrade(entry.trade)) &&
    (entry.mapPlan === undefined || (isStoredImage(entry.mapImage) && validLocationMapPlan(entry.mapPlan))) &&
    (entry.material === undefined || itemMaterials.some((material) => material === entry.material)) &&
    (entry.massKg === undefined || (typeof entry.massKg === 'number' && Number.isFinite(entry.massKg) && entry.massKg >= 0)) &&
    (entry.requiredSkill === undefined || (typeof entry.requiredSkill === 'string' && entry.requiredSkill.length <= 120)) &&
    (entry.damageFormula === undefined || (entry.type === 'Оружие' && typeof entry.damageFormula === 'string' && Boolean(parseDamageFormula(entry.damageFormula)))) &&
    (!('rarity' in entry) || typeof entry.rarity === 'string')
}

function isCalendar(calendar: unknown, daysPerYear: number): calendar is TimelineCalendar {
  if (!isRecord(calendar) || typeof calendar.name !== 'string' || !calendar.name.trim()) return false
  const { months, weekdayNames, firstWeekday, epochWeekday, era } = calendar
  if (!Array.isArray(months) || !months.every((month: unknown) =>
    isRecord(month) && typeof month.name === 'string' && typeof month.days === 'number'
  )) return false
  if (!Array.isArray(weekdayNames) || !weekdayNames.every((name: unknown) => typeof name === 'string') ||
      typeof firstWeekday !== 'number' || typeof epochWeekday !== 'number' || !isRecord(era)) return false

  const { systemAnchorYear, calendarAnchorYear, hasYearZero } = era
  if (typeof systemAnchorYear !== 'number' || typeof calendarAnchorYear !== 'number' ||
      typeof hasYearZero !== 'boolean') return false

  return validateMonths(months, daysPerYear) === null &&
    validateWeek(weekdayNames, firstWeekday, epochWeekday) === null &&
    validateCalendarEra({ systemAnchorYear, calendarAnchorYear, hasYearZero }) === null
}

export function timelineSnapshot(timeline: Timeline): string {
  // Сравниваем данные в том же виде, в котором они загружаются из хранилища.
  return JSON.stringify(parseTimeline(JSON.parse(JSON.stringify(timeline))))
}

export function saveTimeline(
  id: string,
  timeline: Timeline,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  if (!id.trim()) throw new Error(t('Для сохранения нужен идентификатор таймлайна.'))

  // Каждый таймлайн записывается отдельно.
  const json = JSON.stringify(timeline)
  if (!parseTimeline(JSON.parse(json))) throw new Error(t('Данные таймлайна не прошли проверку.'))
  storage.setItem(keyPrefix + id, json)
}

export function loadTimelines(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'> = window.localStorage,
): { entries: SavedTimeline[]; skipped: number } {
  const entries: SavedTimeline[] = []
  let skipped = 0

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (!key?.startsWith(keyPrefix)) continue
    const id = key.slice(keyPrefix.length)
    const json = storage.getItem(key)
    if (json === null) continue

    let timeline: unknown
    try {
      timeline = JSON.parse(json)
    } catch {
      skipped += 1
      continue
    }

    const parsed = parseTimeline(timeline)
    if (id.trim() && parsed) {
      entries.push({ id, timeline: parsed })
    } else {
      skipped += 1
    }
  }

  return { entries, skipped }
}

export function deleteTimeline(
  id: string,
  storage: Pick<Storage, 'removeItem'> = window.localStorage,
): void {
  if (!id.trim()) throw new Error(t('Для удаления нужен идентификатор таймлайна.'))

  storage.removeItem(keyPrefix + id)
  storage.removeItem(timelineYearPrefix + id)
}

const selectionKey = 'arena-atlas:selection:v1'

type TimelineSelection = { id: string; calendarIndex: number }

export function restoreSelection(
  entries: readonly SavedTimeline[],
  storage?: Pick<Storage, 'getItem'>,
): TimelineSelection {
  const fallback = { id: entries[0]?.id ?? '', calendarIndex: 0 }

  try {
    const json = (storage ?? window.localStorage).getItem(selectionKey)
    if (json === null) return fallback

    const selection: unknown = JSON.parse(json)
    if (!isRecord(selection)) return fallback

    const entry = entries.find(({ id }) => id === selection.id)
    if (!entry) return fallback

    const index = selection.calendarIndex
    const calendarIndex = typeof index === 'number' && Number.isInteger(index) &&
      index >= 0 && index < entry.timeline.calendars.length ? index : 0

    return { id: entry.id, calendarIndex }
  } catch {
    return fallback
  }
}

export function rememberSelection(
  selection: TimelineSelection,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    (storage ?? window.localStorage).setItem(selectionKey, JSON.stringify(selection))
  } catch {
    // Выбор в открытой вкладке работает и при недоступном хранилище.
  }
}

export function exportTimeline(timeline: Timeline): string {
  return JSON.stringify({ version: 1, timeline }, null, 2)
}

export function importTimeline(json: string): Timeline {
  const backup: unknown = JSON.parse(json)
  const timeline = isRecord(backup) && backup.version === 1 ? parseTimeline(backup.timeline) : null
  if (!timeline) throw new Error(t('Файл не содержит корректной копии таймлайна.'))
  return timeline
}

export function exportAtlas(timelines: readonly Timeline[]): string {
  return JSON.stringify({ version: 1, kind: 'atlas', timelines }, null, 2)
}

export function previewBackup(json: string): Timeline[] {
  const backup: unknown = JSON.parse(json)
  if (isRecord(backup) && backup.kind === 'atlas' && backup.version === 1 && Array.isArray(backup.timelines)) {
    if (!backup.timelines.length) throw new Error(t('В копии нет таймлайнов.'))
    return backup.timelines.map((value: unknown) => {
      const timeline = parseTimeline(value)
      if (!timeline) throw new Error(t('В копии есть некорректный таймлайн.'))
      return timeline
    })
  }

  return [importTimeline(json)]
}

export function saveTimelineCopies(
  timelines: readonly Timeline[],
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = window.localStorage,
): SavedTimeline[] {
  const entries = timelines.map((timeline) => ({
    id: crypto.randomUUID(),
    timeline: { ...timeline, name: timeline.name + ' (копия)' },
  }))
  const keys = entries.map(({ id }) => keyPrefix + id)
  if (new Set(keys).size !== keys.length || keys.some((key) => storage.getItem(key) !== null)) {
    throw new Error(t('Не удалось выделить идентификаторы для копий.'))
  }

  const savedKeys: string[] = []
  try {
    for (const entry of entries) {
      saveTimeline(entry.id, entry.timeline, storage)
      savedKeys.push(keyPrefix + entry.id)
    }
  } catch (error) {
    for (const key of savedKeys) storage.removeItem(key)
    throw error
  }

  return entries
}
