import { t } from '../i18n.ts'
import { displayCalendarName, validateMonths, validateWeek } from './calendar.ts'
import { validateCalendarEra } from './calendarYear.ts'
import { isCharacterDate, isCharacterLifeOrderValid, validateEvent, type Timeline } from './timeline.ts'

/** A world shares one year length. Changing it must preserve every stored date. */
export function validateCalendarSettings(timeline: Timeline): string | null {
  if (!timeline.calendars.length) return t('Добавьте хотя бы один календарь.')

  for (const calendar of timeline.calendars) {
    const error = validateMonths(calendar.months, timeline.daysPerYear) ??
      validateWeek(calendar.weekdayNames, calendar.firstWeekday, calendar.epochWeekday) ??
      validateCalendarEra(calendar.era)
    if (error) return `${t('Календарь')} «${displayCalendarName(calendar.name)}»: ${error}`
  }

  for (const event of timeline.events ?? []) {
    const error = validateEvent(event, timeline)
    if (error) return `${t('Событие')} «${event.title}»: ${error}`
  }

  for (const character of timeline.characters ?? []) {
    const prefix = `${t('Персонаж')} «${character.name}»: `
    if (character.birth && !isCharacterDate(character.birth, timeline.daysPerYear)) {
      return prefix + t('Дата рождения выходит за пределы нового года.')
    }
    if (character.death && !isCharacterDate(character.death, timeline.daysPerYear)) {
      return prefix + t('Дата смерти выходит за пределы нового года.')
    }
    if (!isCharacterLifeOrderValid(character.birth, character.death)) {
      return prefix + t('Дата смерти должна быть не раньше даты рождения.')
    }
  }
  return null
}
