import { WikiText } from './WikiText'
import { displayCalendarName, displayMonthName } from '../domain/calendar.ts'
import { t } from '../i18n.ts'
import { LoreLinks } from './LoreLinks'
import { EntryFields, EntryGallery, EntryStatusLabel } from './EntryMedia'
import { readEntryMetadata, useStatusMatch } from './entryMetadata'
import { CreationDialog } from './CreationDialog'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { useRef, useState, type FormEvent } from 'react'
import { EventSideLink } from './EventSideLink'
import { EventParticipants } from './EventParticipants'
import { EventTerritories, TerritorySummary } from './EventTerritories'
import type { WorldMap } from '../domain/cartographer'
import { eventOnMap, type EventMapChange, type MapAction } from '../domain/territorialEvents'
import { toCalendarYear } from '../domain/calendarYear'
import type { Timeline, TimelineCalendar, TimelineCharacter, TimelineEvent } from '../domain/timeline'
import { calendarDay, eventDays, eventTypes, validateEvent, type EventType, type EventDays, type EventEndpoint } from '../domain/timeline'

export function EventsPage({ timeline, calendar, save, yearFilter, eventId, onCancelCreate, timelineDraft, timelineId, maps }: {
  timeline: Timeline
  timelineId: string
  maps: WorldMap[]
  calendar: TimelineCalendar
  yearFilter?: number
  eventId?: string
  onCancelCreate?: () => void
  timelineDraft?: { year: number; event?: TimelineEvent }
  save: (events: TimelineEvent[], change?: EventMapChange) => void
}) {
  const characterDialog = useRef<HTMLDialogElement>(null)
  const [activeCharacter, setActiveCharacter] = useState<TimelineCharacter | null>(null)
  const events = timeline.events ?? []
  const matchesStatus = useStatusMatch()
  const [draft, setDraft] = useState<TimelineEvent | 'new' | null>(timelineDraft?.event ?? (onCancelCreate ? 'new' : null))
  const [deleting, setDeleting] = useState<TimelineEvent | null>(null)
  const [period, setPeriod] = useState(!!timelineDraft?.event?.end)
  const [draftYear, setDraftYear] = useState<number>()
  const [changes, setChanges] = useState<MapAction[]>()
  const [error, setError] = useState('')
  const characters = timeline.characters ?? []
  const [selectedId, setSelectedId] = useState(eventId)
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const query = search.trim().toLocaleLowerCase('ru')
  const original = draft === 'new' ? null : draft
  const sorted = events
    .filter((entry) => matchesStatus(entry) || entry.id === eventId)
    .filter(({ year, end }) => yearFilter === undefined || (year <= yearFilter && (end?.year ?? year) >= yearFilter))
    .filter(({ title, description }) => [title, description].some((text) => text.toLocaleLowerCase('ru').includes(query)))
    .filter(({ year, end }) => (!from || (end?.year ?? year) >= Number(from)) && (!to || year <= Number(to)))
    .sort((left, right) => left.year - right.year || (left.date?.first ?? 1) - (right.date?.first ?? 1))
  const selected = sorted.find(({ id }) => id === selectedId) ?? sorted[0]
  const initialYear = original?.year ?? timelineDraft?.year ??
    (yearFilter !== undefined && yearFilter >= timeline.startYear && yearFilter <= timeline.endYear
      ? yearFilter
      : undefined)

  const actions = changes ?? (original ? maps.flatMap(map => eventOnMap(map, timelineId, original.id)?.actions
    .map(action => ({ mapId: map.id, action })) ?? []) : [])

  function resetDraft() {
    setDraft(null)
    setDraftYear(undefined)
    setChanges(undefined)
    setError('')
  }

  function persist(next: TimelineEvent[], id: string) {
    try {
      save(next, maps.length ? { maps, eventId: id, actions: deleting ? [] : actions } : undefined)
      resetDraft()
      setDeleting(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Не удалось сохранить изменения.'))
    }
  }

  function cancelDraft() {
    resetDraft()
    if (draft === 'new' || timelineDraft) onCancelCreate?.()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const year = Number(fields.get('year'))
    const title = String(fields.get('title') ?? '').trim()
    const description = String(fields.get('description') ?? '').trim()
    function readDays(prefix: string, previous?: EventDays) {
      const month = String(fields.get(prefix + 'Month') ?? '')
      const day = String(fields.get(prefix + 'Day') ?? '')
      if (!month) return day ? null : previous
      if (month === 'year') return undefined
      return eventDays(calendar.months, Number(month), day ? Number(day) : undefined)
    }

    const date = readDays('start', original?.date)
    const endDate = period ? readDays('end', original?.end?.date) : undefined
    if (date === null || endDate === null) {
      setError(t('Выберите месяц и укажите допустимый день или оставьте день пустым.'))
      return
    }
    const end = period ? { year: Number(fields.get('endYear')), date: endDate } : undefined
    const type: EventType = fields.get('type') === 'battle' ? 'battle' : 'other'
    const details = { year, title, description, date, end, type, color: String(fields.get('color')) }
    const issue = validateEvent(details, timeline)
    if (issue) {
      setError(issue)
      return
    }
    if (actions.some(({ action }) => (action.kind === 'transfer' || action.kind === 'split') && !action.provinces.length)) {
      setError(t('Выберите хотя бы одну провинцию для передачи или разделения.'))
      return
    }

    const assignments = characters.map(({ id }) => ({ id, side: String(fields.get('participant-' + id) ?? '') }))
    const characterIds = assignments.filter(({ side }) => side).map(({ id }) => id)
    const sides = fields.getAll('sideId').map(String).map((id) => ({
      id,
      organizationId: timeline.organizations?.find((organization) =>
        organization.id === fields.get('side-organization-' + id)
      )?.id,
      name: String(fields.get('side-name-' + id) ?? '').trim(),
      characterIds: assignments.filter(({ side }) => side === id).map(({ id: characterId }) => characterId),
    }))
    if (sides.some(({ name }) => !name)) {
      setError(t('Введите название каждой стороны.'))
      return
    }
    const entry = { id: original?.id ?? crypto.randomUUID(), ...details, ...readEntryMetadata(fields), characterIds, sides, onTimeline: original ? original.onTimeline !== false : !!timelineDraft }
    persist(original ? events.map((item) => item.id === original.id ? entry : item) : [...events, entry], entry.id)
  }

  function renderParticipants(ids: string[], unassigned = false) {
    const participants = characters.filter(({ id }) => ids.includes(id))
    if (!participants.length) return null

    return (
      <>
        {unassigned && <h3>{t("Участники без стороны")}</h3>}
        <ul className="event-people">
          {participants.map((character) => (
            <li key={character.id}>
              <button type="button" onClick={() => {
                setActiveCharacter(character)
                characterDialog.current?.showModal()
              }}>{character.name}</button>
            </li>
          ))}
        </ul>
      </>
    )
  }

  const editor = draft !== null && (
    <CreationDialog onCancel={cancelDraft}>
      <form onSubmit={submit} onInput={() => setError('')}>
        <h2 id="creation-dialog-title">{original ? t('Редактировать событие') : t('Новое событие')}</h2>
        <p><label>{t("Название")}<br /><input className="event-title-input" name="title" size={32} defaultValue={original?.title} required /></label></p>
        <p>
          <label>{t("Системный год")}<br />
            <input name="year" type="number" step={1} min={timeline.startYear}
              max={timeline.endYear} defaultValue={initialYear} required onChange={e => setDraftYear(e.target.valueAsNumber)} />
          </label>
        </p>
        <DateFields prefix="start" months={calendar.months} previous={original?.date} />
        <p><label><input type="checkbox" checked={period} onChange={(event) => setPeriod(event.currentTarget.checked)} />{t(" Указать конец периода")}</label></p>
        {period && (
          <fieldset>
            <legend>{t("Конец периода")}</legend>
            <p><label>{t("Конечный системный год ")}<input name="endYear" type="number" step={1}
              min={timeline.startYear} max={timeline.endYear} defaultValue={original?.end?.year ?? initialYear} required /></label></p>
            <DateFields prefix="end" months={calendar.months} previous={original?.end?.date} />
          </fieldset>
        )}
        <p><label>{t("Тип события ")}<select name="type" defaultValue={original?.type ?? "other"}>
          {Object.entries(eventTypes).map(([key, type]) => <option key={key} value={key}>{t(type.label)}</option>)}
        </select></label></p>
        <p><label>{t("Описание")}<br /><textarea name="description" defaultValue={original?.description} rows={4} /></label></p>
        {maps.length > 0 && <EventTerritories maps={maps} timelineId={timelineId} eventId={original?.id ?? ''}
          year={draftYear ?? initialYear} actions={actions} onChange={next => { setChanges(next); setError('') }} />}
        <EntryFields entry={original} beforeStatus={
          <label>{t("Цвет события ")}<input name="color" type="color" defaultValue={original?.color ?? '#174b43'} /></label>
        } />
        <EventParticipants characters={characters} organizations={timeline.organizations ?? []} original={original} />
        {error && !deleting && <p role="alert">{error}</p>}
        <button type="submit">{t("Сохранить")}</button>{' '}
        <button type="button" onClick={cancelDraft}>{t("Отмена")}</button>
        {timelineDraft && original && <button className="event-delete" type="button"
          onClick={() => { setDeleting(original); setError('') }}>{t('Удалить событие')}</button>}
      </form>
    </CreationDialog>
  )
  const confirmation = deleting && (
    <CreationDialog titleId="delete-event-heading" onCancel={() => { setDeleting(null); setError('') }}>
      <h2 id="delete-event-heading">{t("Удалить событие «")}{deleting.title}»?</h2>
      {maps.some(map => eventOnMap(map, timelineId, deleting.id)) &&
        <p>{t('Изменения территорий этого события тоже будут отменены.')}</p>}
      {error && <p role="alert">{error}</p>}
      <button type="button" autoFocus onClick={() => { setDeleting(null); setError('') }}>{t("Отмена")}</button>{' '}
      <button type="button" onClick={() => persist(events.filter(({ id }) => id !== deleting.id), deleting.id)}>{t("Удалить")}</button>
    </CreationDialog>
  )
  if (timelineDraft) return <>{editor}{confirmation}</>
  return (
    <main className="section-page atlas-events-page">
      <h1>{yearFilter === undefined ? t('События') : `${t("События за системный год ")}${yearFilter}`}</h1>
      {(yearFilter !== undefined || eventId !== undefined) && <p><a href="#events">{t("Все события")}</a></p>}
      <p>{timeline.name}{t(" · системные годы ")}{timeline.startYear} — {timeline.endYear}</p>
      {editor}

      {confirmation}

      {draft === null && deleting === null && error && <p role="alert">{error}</p>}
      <div className="directory-layout">
        <div>
          {selected ? [selected].map((entry) => (
            <article key={entry.id} className="directory-card atlas-event-card">
              <header className="event-article-heading">
                <h2>{entry.color && <span className="atlas-color" style={{ backgroundColor: entry.color }} aria-hidden="true" />}{entry.title}</h2>
                <p className="event-article-dates"><span>{entry.year}{entry.end && ` — ${entry.end.year}`} · {displayCalendarName(calendar.name)} · {formatEndpoint(entry, calendar)}{entry.end && ` → ${formatEndpoint(entry.end, calendar)}`}</span><span className="event-article-type"><EventTypeMark battle={entry.type === 'battle'} />{t(eventTypes[entry.type ?? 'other'].label)}</span></p>
              </header>
              <EntryStatusLabel entry={entry} />
              <TerritorySummary maps={maps} timelineId={timelineId} event={entry} />
              <div className="event-hero-gallery"><EntryGallery key={entry.id} entry={entry} /></div>
              {entry.description && <p className="atlas-event-description"><WikiText text={entry.description} /></p>}
              {(entry.sides?.length ?? 0) > 0 && (
                <div className="event-sides" aria-label={t("Стороны события")}>
                  {entry.sides?.map((side) => (
                    <section key={side.id}>
                      <h3><EventSideLink side={side} organizations={timeline.organizations} /></h3>
                      {side.characterIds.length ? renderParticipants(side.characterIds) : <p>{t("Нет участников.")}</p>}
                    </section>
                  ))}
                </div>
              )}
              {renderParticipants((entry.characterIds ?? []).filter((id) =>
                !entry.sides?.some((side) => side.characterIds.includes(id))
              ), true)}
              <LoreLinks timeline={timeline} kind="events" id={entry.id} />
              {timeline.chronicles?.some(({ eventIds }) => eventIds?.includes(entry.id)) && (
                <section>
                  <h3>{t("Связанные летописи")}</h3>
                  <ul>{timeline.chronicles.filter(({ eventIds }) => eventIds?.includes(entry.id)).map(({ id, title }) => (
                    <li key={id}><a href={'#chronicles?entry=' + encodeURIComponent(id)}>{title}</a></li>
                  ))}</ul>
                </section>
              )}
              <button className="event-action" type="button" disabled={draft !== null || deleting !== null} onClick={() => { setPeriod(Boolean(entry.end)); setDraft(entry) }} aria-label={t("Редактировать")} title={t("Редактировать")}><EditIcon /></button>{' '}
              <button className="event-action" type="button" disabled={draft !== null || deleting !== null} onClick={() => setDeleting(entry)} aria-label={t("Удалить событие")} title={t("Удалить событие")}>
                <TrashIcon />
              </button>
            </article>
          )) : <p>{t("События по этим условиям не найдены.")}</p>}
        </div>
        <section className="directory-table" aria-label={t("Список событий")}>
          <h2>{t('События')}</h2>
          <div className="directory-actions">
            {deleting === null && <button type="button" onClick={() => { setPeriod(false); setDraft('new') }}>{t("Добавить событие")}</button>}
            <fieldset className="catalog-filters">
        <legend>{t("Фильтры событий")}</legend>
        <label>{t("Поиск ")}<input type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} /></label>
        <label>{t("С года ")}<input type="number" value={from} onChange={(event) => setFrom(event.currentTarget.value)} /></label>
        <label>{t("По год ")}<input type="number" value={to} onChange={(event) => setTo(event.currentTarget.value)} /></label>
      </fieldset>
          </div>
          <div className="directory-table-scroll">
            <table>
              <thead><tr><th scope="col">{t("Событие")}</th><th scope="col">{t("Системные годы")}</th></tr></thead>
              <tbody>{sorted.map((entry) => {
                const type = eventTypes[entry.type ?? 'other']
                return (
                <tr key={entry.id} data-selected={entry.id === selected?.id}>
                  <td><button className="directory-select" type="button" aria-pressed={entry.id === selected?.id}
                    onClick={() => setSelectedId(entry.id)}><span className="event-directory-title">{entry.gallery?.[0] ? <img className="event-table-image" src={entry.gallery[0].image} alt="" loading="lazy" /> : <span className="event-type-icon" role="img" aria-label={t(type.label)} title={t(type.label)}><EventTypeMark battle={entry.type === 'battle'} /></span>}<span>{entry.title}</span></span></button></td>
                  <td>{entry.year}{entry.end && ' — ' + entry.end.year}</td>
                </tr>
              )})}</tbody>
            </table>
          </div>
        </section>
      </div>
      <dialog ref={characterDialog} aria-labelledby="event-character-name">
        <h2 id="event-character-name">{activeCharacter?.name}</h2>
        <p className="event-character-description">{activeCharacter?.description || t('Описание пока не добавлено.')}</p>
        {activeCharacter && <p><a href={`#characters?character=${encodeURIComponent(activeCharacter.id)}`}>{t("Открыть карточку персонажа")}</a></p>}
        <button type="button" onClick={() => characterDialog.current?.close()}>{t("Закрыть")}</button>
      </dialog>
    </main>
  )
}

function EventTypeMark({ battle }: { battle: boolean }) {
  return <svg className="atlas-event-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={battle
    ? 'm3 2 6 3-3 3-4-5 1-1Zm3 6 15 14m-7-17 6-3 1 1-4 5-3-3Zm3 3L3 22M2 17l5 5m10-5 5 5'
    : 'M12 2 15 9l7 3-7 3-3 7-3-7-7-3 7-3Z'} /></svg>
}

function formatEndpoint({ year, date }: EventEndpoint, calendar: TimelineCalendar) {
  const localYear = String(toCalendarYear(year, calendar.era))
  if (!date) return `${t("местный год ")}${localYear}`
  const first = calendarDay(calendar.months, date.first)
  const days = date.first === date.last ? first : `${first} — ${calendarDay(calendar.months, date.last)}`
  return `${days}${t(", местный год ")}${localYear}`
}

function DateFields({ prefix, months, previous }: {
  prefix: 'start' | 'end'
  months: TimelineCalendar['months']
  previous?: EventDays
}) {
  const [month, setMonth] = useState('')
  return (
    <p>
      <label>{t("Месяц")}{' '}
        <select name={prefix + 'Month'} value={month} onChange={(event) => setMonth(event.currentTarget.value)}>
          <option value="">{previous ? t('Сохранить дату') : t('Весь год')}</option>
          {previous && <option value="year">{t("Весь год")}</option>}
          {months.map(({ name }, index) => <option key={index} value={index + 1}>{displayMonthName(name)}</option>)}
        </select>
      </label>{' '}
      <label>{t("День")}{' '}
        <input name={prefix + 'Day'} type="number" min={1} step={1}
          max={months[Number(month) - 1]?.days} disabled={!months[Number(month) - 1]} />
      </label>
    </p>
  )
}
