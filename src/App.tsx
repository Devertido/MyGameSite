import { TimelineLocationMap } from './components/TimelineLocationMap'
import { rememberCardNames, applyLoreRename } from './domain/loreRename'
import { t } from './i18n.ts'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { StatusFilter } from './components/entryMetadata'
import { TrashIcon } from './components/TrashIcon'
import { displayCalendarName, displayMonthName, displayWeekdayName, standardYear, validateMonths, validateWeek } from './domain/calendar'
import { ArchivePage } from './components/ArchivePage'
import type { LocationLink, LocationLinks } from './domain/locationLinks'
import { OrganizationsPage } from './components/OrganizationsPage'
import { CharactersPage } from './components/CharactersPage'
import { EventsPage } from './components/EventsPage'
import { useTimelineYear } from './components/useTimelineYear'
import { readWorldMaps } from './data/cartographer'
import { saveEventTimeline } from './data/territorialEvents'
import type { WorldMap } from './domain/cartographer'
import type { EventMapChange } from './domain/territorialEvents'
import { WikiLinksProvider } from './components/WikiText'
import { TimelineScale } from './components/TimelineScale'
import { LorePage } from './components/LorePage'
import { removeMissingLoreLinks } from './domain/lore'
import { withTimelineCharacters } from './domain/timelineCharacters'
import { readReference, writeReference, referenceId } from './data/referenceStorage'
import { loadWorldLibrary, notifyWorldLibrary } from './data/worldLibrary'
import { validateCalendarEra } from './domain/calendarYear'
import { validateCalendarSettings } from './domain/calendarSettings'
import { calendarDay, validateTimelineBounds, type Timeline, type TimelineCalendar, type TimelineEvent, type TimelineCharacter } from './domain/timeline'
import { deleteTimeline, loadTimelines, rememberSelection, restoreSelection, saveTimeline, timelineSnapshot } from './data/timelineStorage'

function App({ page, eventYear, eventId, characterId, organizationId, entryId, loreSection, familyOpen, chronicle = false, worldId, onWorldChange, embeddedReference, embeddedTimeline }: {
  page: 'timeline' | 'events' | 'characters' | 'organizations' | 'chronicles' | 'lore'
  loreSection?: string; familyOpen?: boolean; eventYear?: number; eventId?: string; characterId?: string; organizationId?: string; entryId?: string
  chronicle?: boolean; worldId?: string; onWorldChange?: (id: string) => void
  embeddedReference?: { timeline: Timeline | null; onCancelCreate?: () => void; navigate: (hash: string) => void; onSave: (timeline: Timeline) => void; startWithBanner?: boolean; locationLinks?: LocationLinks }
  embeddedTimeline?: { create: boolean; onClose: () => void; mapYears?: Map<number, string[]>
    maps: WorldMap[]; onMapsChange: (maps: WorldMap[]) => void }
}) {
  const [deleteError, setDeleteError] = useState('')
  const eventPickerRef = useRef<HTMLDialogElement>(null)
  const [eventPickerError, setEventPickerError] = useState('')
  const currentYear = useRef(0)
  const [timelineDraft, setTimelineDraft] = useState<{ year: number; event?: TimelineEvent }>()
  const deleteDialogRef = useRef<HTMLDialogElement>(null)
  const createButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const calendarMessageRef = useRef<HTMLParagraphElement>(null)
  const nextId = useRef(2)
  const [yearMode, setYearMode] = useState<'standard' | 'custom'>('standard')
  const [daysPerYearDraft, setDaysPerYearDraft] = useState('')
  const [monthIds, setMonthIds] = useState([1])
  const [weekdays, setWeekdays] = useState([{ id: 1, name: '' }])
  const [library, setLibrary] = useState(() => {
    try {
      const { entries, skipped } = loadWorldLibrary()
      const warning = skipped ? `${t("Не удалось прочитать записей: ")}${skipped}.` : ''
      return { entries, warning }
    } catch {
      return { entries: [], warning: t('Локальное хранилище недоступно.') }
    }
  })
  const [selection, setSelection] = useState(() => {
    const saved = restoreSelection(library.entries)
    if (embeddedTimeline?.create) return { id: '', calendarIndex: 0 }
    return worldId !== undefined ? { id: worldId, calendarIndex: saved.id === worldId ? saved.calendarIndex : 0 } : saved
  })
  const { id: selectedId, calendarIndex } = selection
  const selected = embeddedReference?.timeline
    ? { id: referenceId, timeline: embeddedReference.timeline }
    : library.entries.find(({ id }) => id === selectedId)
  const { selectYear } = useTimelineYear(embeddedTimeline && selected?.id, selected?.timeline)
  const [catalogMaps, setCatalogMaps] = useState(() => {
    if (page === 'events' && !embeddedReference) {
      try { return readWorldMaps() } catch { return [] }
    }
    return []
  })
  const linkedMaps = (embeddedTimeline?.maps ?? catalogMaps).filter(map => map.timelineId === selectedId)
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<typeof selected>(undefined)
  const [formVersion, setFormVersion] = useState(0)
  const original = editing?.timeline
  const [editCalendarIndex, setEditCalendarIndex] = useState(0)
  const originalCalendar = original?.calendars[editCalendarIndex]
  const addingCalendar = Boolean(original && !originalCalendar)
  const enteredYearLength = yearMode === 'standard' ? standardYear.daysPerYear : Number(daysPerYearDraft)
  const yearLengthChanged = Boolean(original && Number.isSafeInteger(enteredYearLength) && enteredYearLength > 0 && enteredYearLength !== original.daysPerYear)
  const otherCalendars = original?.calendars.flatMap((calendar, index) => index !== editCalendarIndex ? [{ calendar, index }] : []) ?? []
  useEffect(() => {
    if (message) calendarMessageRef.current?.scrollIntoView({ block: 'nearest' })
  }, [message])
  const createTimeline = embeddedTimeline?.create
  useEffect(() => {
    const dialog = dialogRef.current
    if (createTimeline && dialog && !dialog.open) dialog.showModal()
  }, [createTimeline])

  function selectTimeline(id: string, calendarIndex = 0) {
    const selection = { id, calendarIndex }
    setSelection(selection)
    rememberSelection(selection)
    onWorldChange?.(id)
  }

  function openForm(entry?: NonNullable<typeof selected>, index = calendarIndex) {
    const calendar = entry?.timeline.calendars[index]
    setEditCalendarIndex(index)
    setEditing(entry)
    setYearMode(entry ? 'custom' : 'standard')
    setDaysPerYearDraft(entry ? String(entry.timeline.daysPerYear) : '')
    setMonthIds(calendar?.months.map((_, index) => index + 1) ?? [1])
    setWeekdays(calendar?.weekdayNames.map((name, index) => ({ id: index + 1, name })) ?? [{ id: 1, name: '' }])
    nextId.current = Math.max(calendar?.months.length ?? 1, calendar?.weekdayNames.length ?? 1) + 1
    setMessage('')
    setFormVersion((version) => version + 1)
    dialogRef.current?.showModal()
  }

  function submitTimeline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = String(fields.get('name') ?? '').trim()
    const startYear = Number(fields.get('startYear'))
    const endYear = Number(fields.get('endYear'))
    const useStandardYear = yearMode === 'standard'
    const daysPerYear = useStandardYear ? standardYear.daysPerYear : Number(fields.get('daysPerYear'))
    const enteredCalendarName = String(fields.get('calendarName') ?? '').trim()
    const previousName = originalCalendar?.name ?? (addingCalendar ? '' : 'Основной календарь')
    const calendarName = enteredCalendarName === displayCalendarName(previousName) ? previousName : enteredCalendarName
    if (!calendarName) {
      setMessage(t('Введите название календаря.'))
      return
    }

    if (!name) {
      setMessage(t('Введите название таймлайна.'))
      return
    }

    const boundsError = validateTimelineBounds(startYear, endYear, original)
    if (boundsError) {
      setMessage(boundsError)
      return
    }

    // Идентификаторы строк сохраняют введённые значения при удалении соседней строки.
    const months = useStandardYear ? standardYear.months : monthIds.map((id) => {
      const enteredName = String(fields.get('month-name-' + id) ?? '')
      const previousName = originalCalendar?.months[id - 1]?.name ?? ''
      return {
        name: enteredName === displayMonthName(previousName) ? previousName : enteredName,
        days: Number(fields.get('month-days-' + id)),
      }
    })
    const monthError = validateMonths(months, daysPerYear)
    if (monthError) {
      setMessage(monthError)
      return
    }

    const weekdayNames = useStandardYear ? standardYear.weekdayNames : weekdays.map(({ name }) => name.trim())
    const firstWeekday = useStandardYear ? standardYear.firstWeekday : weekdays.findIndex(({ id }) => String(id) === fields.get('firstWeekday'))
    const epochWeekday = useStandardYear ? standardYear.epochWeekday : weekdays.findIndex(({ id }) => String(id) === fields.get('epochWeekday'))
    const weekError = validateWeek(weekdayNames, firstWeekday, epochWeekday)

    if (weekError) {
      setMessage(weekError)
      return
    }

    const era = {
      systemAnchorYear: Number(fields.get('systemAnchorYear')),
      calendarAnchorYear: Number(fields.get('calendarAnchorYear')),
      hasYearZero: fields.has('hasYearZero'),
    }
    const eraError = validateCalendarEra(era)
    if (eraError) {
      setMessage(eraError)
      return
    }

    const calendar: TimelineCalendar = { name: calendarName, months, weekdayNames, firstWeekday, epochWeekday, era }
    const calendars: Timeline['calendars'] = original ? [...original.calendars] : [calendar]
    if (original) calendars[editCalendarIndex] = calendar
    if (yearLengthChanged) {
      for (const { calendar: other, index } of otherCalendars) {
        calendars[index] = { ...other, months: other.months.map((month, monthIndex) => ({
          ...month, days: Number(fields.get(`other-month-days-${index}-${monthIndex}`)),
        })) }
      }
    }

    const timeline: Timeline = {
      ...original,
      name,
      startYear,
      endYear,
      daysPerYear,
      calendars,
    }

    const calendarChangeError = validateCalendarSettings(timeline)
    if (calendarChangeError) {
      setMessage(calendarChangeError)
      return
    }

    let id: string
    try {
      id = editing?.id ?? crypto.randomUUID()
      if (editing) {
        const latest = id === referenceId ? { id, timeline: readReference() } : loadTimelines().entries.find((entry) => entry.id === id)
        if (!latest || timelineSnapshot(latest.timeline) !== timelineSnapshot(editing.timeline)) {
          setMessage(t('Таймлайн изменился в другой вкладке. Обновите страницу перед сохранением.'))
          return
        }
      }
      if (id === referenceId) writeReference(timeline)
      else saveTimeline(id, timeline)
    } catch {
      setMessage(t('Не удалось сохранить таймлайн. Проверьте доступ к локальному хранилищу браузера и повторите попытку.'))
      return
    }

    const entry = { id, timeline }
    setLibrary((current) => ({
      ...current,
      entries: editing
        ? current.entries.map((item) => item.id === id ? entry : item)
        : [...current.entries, entry],
    }))
    selectTimeline(id, original ? editCalendarIndex : 0)
    setMessage('')
    dialogRef.current?.close()
    notifyWorldLibrary()
  }

  function deleteSelectedTimeline() {
    if (!selected || selected.id === referenceId) return

    try {
      deleteTimeline(selected.id)
    } catch {
      setDeleteError(t('Не удалось удалить таймлайн из локального хранилища.'))
      return
    }

    const entries = library.entries.filter(({ id }) => id !== selected.id)
    setLibrary({ ...library, entries })
    selectTimeline(entries[0]?.id ?? '')
    setDeleteError('')
    deleteDialogRef.current?.close()
    createButtonRef.current?.focus()
    notifyWorldLibrary()
  }

  function saveSelectedContent(update: (timeline: Timeline) => Timeline, link?: LocationLink, change?: EventMapChange) {
    if (!selected) throw new Error(t('Выберите таймлайн.'))
    const { id } = selected
    const latest = id === referenceId ? { id, timeline: readReference() } : loadTimelines().entries.find((item) => item.id === id)
    if (!latest || timelineSnapshot(latest.timeline) !== timelineSnapshot(selected.timeline)) {
      throw new Error(t('Таймлайн изменился в другой вкладке. Обновите страницу.'))
    }

    const timeline = removeMissingLoreLinks(update(latest.timeline))
    try {
      if (id === referenceId && link && embeddedReference?.locationLinks) embeddedReference.locationLinks.save(timeline, link)
      else if (id === referenceId) writeReference(timeline)
      else if (change) {
        const maps = saveEventTimeline(id, timeline, change)
        if (maps) (embeddedTimeline?.onMapsChange ?? setCatalogMaps)(maps)
      }
      else saveTimeline(id, timeline)
    } catch (error) {
      if (error instanceof DOMException) throw new Error(t('Не удалось записать изменения в хранилище браузера.'))
      if (link && error instanceof Error) throw new Error(t(error.message))
      throw error
    }
    setLibrary((current) => ({
      ...current,
      entries: current.entries.map((item) => item.id === id ? { id, timeline } : item),
    }))
    notifyWorldLibrary()
    embeddedReference?.onSave(timeline)
  }

  function saveEvents(events: TimelineEvent[], change?: EventMapChange) {
    const ids = new Set(events.map(({ id }) => id))
    saveSelectedContent(timeline => ({
      ...timeline, events,
      chronicles: timeline.chronicles?.map(entry => ({
        ...entry, eventIds: entry.eventIds?.filter(id => ids.has(id)),
      })),
    }), undefined, change)
    if (timelineDraft) {
      const saved = events.find(e => e.id === change?.eventId)
      if (saved) selectYear(saved.year)
      setTimelineDraft(undefined)
    }
  }

  function placeEvent(id: string) {
    try {
      saveSelectedContent((timeline) => ({
        ...timeline,
        events: timeline.events?.map((event) => event.id === id ? { ...event, onTimeline: true } : event),
      }))
      setEventPickerError('')
    } catch (error) {
      setEventPickerError(error instanceof Error ? error.message : t('Не удалось добавить событие на шкалу.'))
    }
  }

  function saveCharacters(characters: TimelineCharacter[]) {
    saveSelectedContent(timeline => withTimelineCharacters(timeline, characters))
  }

  function addMonth() {
    const id = nextId.current++
    setMonthIds((ids) => [...ids, id])
    setMessage('')
  }

  function removeMonth(id: number) {
    setMonthIds((ids) => ids.filter((monthId) => monthId !== id))
    setMessage('')
  }

  function addWeekday() {
    const id = nextId.current++
    setWeekdays((days) => [...days, { id, name: '' }])
    setMessage('')
  }

  function removeWeekday(id: number) {
    setWeekdays((days) => days.filter((day) => day.id !== id))
    setMessage('')
  }

  function renameWeekday(id: number, name: string) {
    setWeekdays((days) => days.map((day) => day.id === id ? { id, name } : day))
  }

  function renderPage() {
    if (page !== 'timeline') {
      if (!selected) {
        return (
          <main className="section-page">
            <h1>{page === 'lore' ? t('Справочник мира') : page === 'chronicles' ? t('Летописи') : page === 'events' ? t('События') : page === 'organizations' ? t('Фракции и организации') : t('Персонажи')}</h1>
            <p>{t("Сначала создайте или импортируйте таймлайн.")}</p>
            <a href="#timeline">{t("К таймлайну")}</a>
          </main>
        )
      }

      if (page === 'lore') {
        const kind = loreSection === 'items' || loreSection === 'goods' || loreSection === 'locations' ? loreSection : undefined
        return <LorePage key={JSON.stringify([selected.id, loreSection, entryId ?? null])} initialSection={loreSection} initialEntry={entryId} saveCharacters={saveCharacters}
          onCancelCreate={embeddedReference?.onCancelCreate} navigate={embeddedReference?.navigate}
          archive={kind && <ArchivePage embedded timeline={selected.timeline} kind={kind} entryId={entryId}
            onCancelCreate={embeddedReference?.onCancelCreate} navigate={embeddedReference?.navigate}
            entries={selected.timeline[kind] ?? []} mapLocations={embeddedReference?.locationLinks?.index}
            save={(entries, link) => {
              const ids = new Set(entries.map(({ id }) => id))
              saveSelectedContent((timeline) => {
                if (kind === 'goods') {
                  const renamed = entries.find(entry => timeline.goods?.some(old => old.id === entry.id && old.title !== entry.title))
                  const old = timeline.goods?.find(entry => entry.id === renamed?.id)
                  const next = { ...timeline, goods: entries }
                  return renamed && old ? rememberCardNames(next, kind, renamed.id, [old.title], renamed.title) : next
                }
                return {
                  ...timeline,
                  [kind]: kind === 'locations' ? entries.map((entry) => {
                    const plan = entry.mapPlan
                    if (!plan?.markers?.some(({ locationId }) => locationId && !ids.has(locationId))) return entry
                    return { ...entry, mapPlan: { ...plan, markers: plan.markers.map((marker) =>
                      marker.locationId && !ids.has(marker.locationId) ? { ...marker, locationId: undefined } : marker) } }
                  }) : entries,
                  ...(kind === 'locations' && timeline.organizations ? {
                    organizations: timeline.organizations.map((organization) => organization.locationIds ? {
                      ...organization, locationIds: organization.locationIds.filter((id) => ids.has(id)),
                    } : organization),
                  } : {}),
                }
              }, link)
            }} />}
          timeline={selected.timeline} save={(lore, rename) => saveSelectedContent((timeline) => applyLoreRename({
            ...timeline,
            lore,
          }, rename))} />
      }

      if (page === 'chronicles') {
        return <ArchivePage key={selected.id}
          timeline={selected.timeline} kind="chronicles" entryId={entryId} entries={selected.timeline.chronicles ?? []}
          save={(entries) => {
            const ids = new Set(entries.map(({ id }) => id))
            saveSelectedContent((timeline) => ({
              ...timeline,
              chronicles: entries.map((entry) => entry.chronicleIds ? {
                ...entry, chronicleIds: entry.chronicleIds.filter((id) => ids.has(id)),
              } : entry),
            }))
          }} />
      }

      if (page === 'organizations') {
        return <OrganizationsPage key={JSON.stringify([selected.id, organizationId])} organizationId={organizationId} timeline={selected.timeline}
          startWithBanner={embeddedReference?.startWithBanner}
          onCancelCreate={embeddedReference?.onCancelCreate} navigate={embeddedReference?.navigate}
          save={(organizations) => {
            const remaining = new Set(organizations.map(({ id }) => id))
            saveSelectedContent((timeline) => ({
              ...timeline,
              organizations,
              events: timeline.events?.map((event) => ({
                ...event,
                sides: event.sides?.map((side) => {
                  if (!side.organizationId || remaining.has(side.organizationId)) return side
                  const name = timeline.organizations?.find(({ id }) => id === side.organizationId)?.name ?? side.name
                  return { ...side, name, organizationId: undefined }
                }),
              })),
            }))
          }} />
      }

      if (page === 'characters') {
        return <CharactersPage key={selected.id} characterId={characterId} familyOpen={familyOpen} timeline={selected.timeline} save={saveCharacters} />
      }

      return (
        <EventsPage
          key={JSON.stringify([selected.id, eventYear, eventId])}
          yearFilter={eventYear}
          eventId={eventId}
          onCancelCreate={embeddedReference?.onCancelCreate}
          timeline={selected.timeline}
          calendar={selected.timeline.calendars[calendarIndex] ?? selected.timeline.calendars[0]}
          timelineId={selected.id} maps={linkedMaps} save={saveEvents}
        />
      )
    }
    const calendarControl = selected && <label className="timeline-select">
              <span>{t("Календарь")}</span>
              <select value={calendarIndex} onChange={(event) => selectTimeline(selectedId, Number(event.currentTarget.value))}>
                {selected.timeline.calendars.map((calendar, index) => (
                  <option key={index} value={index}>{index + 1}. {displayCalendarName(calendar.name)}</option>
                ))}
              </select>
            </label>
    const addCalendarControl = selected && <button className="calendar-action" type="button" title={t("Создать календарь в текущем таймлайне")} onClick={() => openForm(selected, selected.timeline.calendars.length)}>{t("Добавить календарь")}</button>
    const addEventControl = selected && <button className="calendar-action chronicle-add-event" type="button" title={t("Выбрать событие для шкалы")} onClick={() => {
              setEventPickerError('')
              if (embeddedTimeline && !selected.timeline.events?.length) setTimelineDraft({ year: currentYear.current })
              else eventPickerRef.current?.showModal()
            }}>{t("Добавить событие")}</button>
    const managementControls = <>
          {selected && !embeddedTimeline && (
            <label className="timeline-select">
              <span>{t("Таймлайн")}</span>
              <select value={selectedId} onChange={(event) => selectTimeline(event.currentTarget.value)}>
                {library.entries.map(({ id, timeline }) => (
                  <option key={id} value={id}>
                    {timeline.name} ({timeline.startYear} — {timeline.endYear})
                  </option>
                ))}
              </select>
            </label>
          )}
          {!embeddedTimeline && <button ref={createButtonRef} type="button" title={t("Создать новый таймлайн")} onClick={() => openForm()}>{t("Создать таймлайн")}</button>}
          {selected && (
            <button type="button" title={t("Изменить настройки текущего таймлайна")} onClick={() => openForm(selected)}>{t("Настройки таймлайна")}</button>
          )}
          {selected && selected.id !== referenceId && !embeddedTimeline && (
            <button className="timeline-delete" type="button" aria-label={t("Удалить текущий таймлайн")} title={t("Удалить текущий таймлайн")} onClick={() => {
              setDeleteError('')
              deleteDialogRef.current?.showModal()
            }}>
              <TrashIcon />
            </button>
          )}
    </>

    return (
      <main className={selected ? 'timeline-library' : 'start-screen'}>
        <div className={selected ? "timeline-toolbar calendar-toolbar" : "timeline-toolbar"}>
          {chronicle ? <>
            <div className="chronicle-toolbar-main">{calendarControl}{addEventControl}</div>
            <details className="chronicle-management">
              <summary>{t('Управление миром')}</summary>
              <div className="chronicle-management-controls">{managementControls}{addCalendarControl}</div>
            </details>
          </> : <>{calendarControl}{addCalendarControl}{addEventControl}{managementControls}</>}
          {library.warning && <p role="status">{library.warning}</p>}
        </div>

        {selected && (
          <>
            <TimelineScale
              chronicle={chronicle}
              timelineId={embeddedTimeline ? selected.id : undefined}
              mapYears={embeddedTimeline?.mapYears}
              onYearChange={embeddedTimeline && (year => { currentYear.current = year })}
              editEvent={embeddedTimeline && (id => {
                const event = selected.timeline.events?.find(item => item.id === id)
                if (event) setTimelineDraft({ year: event.year, event })
              })}
              key={selected.id}
              timeline={selected.timeline}
              calendar={selected.timeline.calendars[calendarIndex] ?? selected.timeline.calendars[0]}
            />
            {timelineDraft && <EventsPage timelineDraft={timelineDraft} timeline={selected.timeline}
              calendar={selected.timeline.calendars[calendarIndex] ?? selected.timeline.calendars[0]}
              onCancelCreate={() => setTimelineDraft(undefined)}
              timelineId={selected.id} maps={linkedMaps} save={saveEvents} />}
            <div className="timeline-maps">
              
              <TimelineLocationMap key={selected.id} locations={selected.timeline.locations} />
            </div>
          </>
        )}

        <dialog ref={eventPickerRef} aria-labelledby="event-picker-title">
          <h2 id="event-picker-title">{t("События таймлайна")}</h2>
          {selected && (selected.timeline.events?.length ? (
            <ul className="event-list">
              {[...selected.timeline.events].sort((left, right) =>
                left.year - right.year || (left.date?.first ?? 1) - (right.date?.first ?? 1)
              ).map((event) => (
                <li key={event.id}>
                  <strong>{event.title}</strong>
                  <p>{t("Системный год ")}{event.year}
                    {event.date && ` · ${calendarDay(
                      (selected.timeline.calendars[calendarIndex] ?? selected.timeline.calendars[0]).months,
                      event.date.first,
                    )}`}
                  </p>
                  {event.onTimeline === false ? (
                    <button type="button" onClick={() => placeEvent(event.id)}>{t("Добавить на таймлайн")}</button>
                  ) : <span>{t("Уже на таймлайне")}</span>}
                  {embeddedTimeline && <button type="button" onClick={() => {
                    eventPickerRef.current?.close()
                    selectYear(event.year)
                    setTimelineDraft({ year: event.year, event })
                  }}>{t('Редактировать')}</button>}
                </li>
              ))}
            </ul>
          ) : !embeddedTimeline && <p className="event-picker-empty">{t("Перейдите во вкладку «События».")}</p>)}
          {embeddedTimeline && <button type="button" onClick={() => {
            eventPickerRef.current?.close()
            setTimelineDraft({ year: currentYear.current })
          }}>{t('Новое событие')}</button>}
          {eventPickerError && <p role="alert">{eventPickerError}</p>}
          <button type="button" onClick={() => eventPickerRef.current?.close()}>{t("Закрыть")}</button>
        </dialog>

        <dialog ref={deleteDialogRef} aria-labelledby="delete-title" aria-describedby="delete-description">
          <h2 id="delete-title">{t("Удалить таймлайн?")}</h2>
          <p id="delete-description">{t("Таймлайн «")}{selected?.timeline.name}{t("» вместе с календарями, событиями и персонажами будет удалён без возможности восстановления.")}</p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <button type="button" autoFocus onClick={() => deleteDialogRef.current?.close()}>{t("Отмена")}</button>{' '}
          <button type="button" onClick={deleteSelectedTimeline}>{t("Удалить")}</button>
        </dialog>

        <dialog ref={dialogRef} className={embeddedTimeline ? 'creation-dialog' : undefined} aria-labelledby="timeline-form-title"
          onClose={createTimeline ? embeddedTimeline?.onClose : undefined}>
          <h1 id="timeline-form-title">{addingCalendar ? t('Добавить календарь') : editing ? t('Настройки таймлайна') : t('Создать таймлайн')}</h1>

          <form key={formVersion} onSubmit={submitTimeline} onInput={() => setMessage('')}>
            <p>
              <label>{t("Название таймлайна")}<br /><input name="name" defaultValue={original?.name} required /></label>
            </p>
            <p>
              <label>{t("Начальный год")}<br /><input name="startYear" defaultValue={original?.startYear} type="number" step={1} required /></label>
            </p>
            <p>
              <label>{t("Конечный год")}<br /><input name="endYear" defaultValue={original?.endYear} type="number" step={1} required /></label>
            </p>
            {editing && <p>{t("Начальный год можно сдвинуть назад, конечный — вперёд.")}</p>}
            <p>
              <label>{t("Название календаря")}<br />
                <input name="calendarName" defaultValue={originalCalendar ? displayCalendarName(originalCalendar.name) : (addingCalendar ? '' : t('Основной календарь'))} required />
              </label>
            </p>
            {original && <p>{t("Общая продолжительность года: ")}{original.daysPerYear}{t(" дней.")}</p>}
            <fieldset>
              <legend>{t("Тип года")}</legend>
              <label>
                <input
                  type="radio"
                  name="yearMode"
                  checked={yearMode === 'standard'}
                  onChange={() => setYearMode('standard')}
                />
                {' '}{t("Стандартный год")}</label>
              <br />
              <label>
                <input
                  type="radio"
                  name="yearMode"
                  checked={yearMode === 'custom'}
                  onChange={() => setYearMode('custom')}
                />
                {' '}{editing ? t('Свой календарь') : t('Создать свой')}
              </label>
              {yearMode === 'standard' && (
                <p>{t("365 дней, 12 месяцев, 7 дней в неделе. Первый день недели и начало системного года 0 — понедельник.")}</p>
              )}
            </fieldset>

            <fieldset hidden={yearMode !== 'custom'} disabled={yearMode !== 'custom'}>
              <legend>{t("Свой календарь")}</legend>
              <p>
                <label>{t("Дней в году")}<br /><input name="daysPerYear" value={daysPerYearDraft} onChange={event => setDaysPerYearDraft(event.currentTarget.value)} type="number" min={1} max={Number.MAX_SAFE_INTEGER} step={1} required /></label>
                {original && <small>{t('Длина года общая для всех календарей мира. Даты записей сохраняют свой порядковый день.')}</small>}
              </p>

              <fieldset>
                <legend>{t("Месяцы календаря (")}{monthIds.length})</legend>
                {monthIds.map((id, index) => (
                  <fieldset key={id}>
                    <legend>{t("Месяц ")}{index + 1}</legend>
                    <p>
                      <label>{t("Название месяца")}<br />
                        <input name={`month-name-${id}`} defaultValue={displayMonthName(originalCalendar?.months[id - 1]?.name ?? '')} required />
                      </label>
                    </p>
                    <p>
                      <label>{t("Дней в месяце")}<br />
                        <input name={`month-days-${id}`} defaultValue={originalCalendar?.months[id - 1]?.days} type="number" min={1} step={1} required />
                      </label>
                    </p>
                    {monthIds.length > 1 && (
                      <button type="button" onClick={() => removeMonth(id)}>{t("Удалить месяц ")}{index + 1}
                      </button>
                    )}
                  </fieldset>
                ))}
                <p><button type="button" onClick={addMonth}>{t("Добавить месяц")}</button></p>
              </fieldset>

              <fieldset>
                <legend>{t("Дни недели (")}{weekdays.length})</legend>
                {weekdays.map(({ id, name }, index) => (
                  <p key={id}>
                    <label>{t("Название дня ")}{index + 1}<br />
                      <input value={displayWeekdayName(name)} onChange={(event) => renameWeekday(id, event.currentTarget.value)} required />
                    </label>{' '}
                    {weekdays.length > 1 && (
                      <button type="button" onClick={() => removeWeekday(id)}>{t("Удалить день ")}{index + 1}
                      </button>
                    )}
                  </p>
                ))}
                <p><button type="button" onClick={addWeekday}>{t("Добавить день недели")}</button></p>

                {[
                  { field: 'firstWeekday', label: t('Первый день недели') },
                  { field: 'epochWeekday', label: t('День недели в первый день системного года 0') },
                ].map(({ field, label }) => (
                  <p key={field}>
                    <label>
                      {label}<br />
                      <select name={field} defaultValue={originalCalendar ? (field === 'firstWeekday' ? originalCalendar.firstWeekday : originalCalendar.epochWeekday) + 1 : 1} onChange={() => setMessage('')}>
                        {weekdays.map(({ id, name }, index) => (
                          <option key={id} value={id}>{index + 1}. {displayWeekdayName(name.trim()) || t('Без названия')}</option>
                        ))}
                      </select>
                    </label>
                  </p>
                ))}
              </fieldset>
            </fieldset>

            {otherCalendars.length > 0 && <fieldset hidden={!yearLengthChanged} disabled={!yearLengthChanged}>
              <legend>{t('Дни в остальных календарях')}</legend>
              <p>{t('Вы изменили общую длину года. Укажите длину месяцев остальных календарей, чтобы сумма дней в каждом совпадала с новым годом.')}</p>
              {otherCalendars.map(({ calendar, index }) => <fieldset key={index}>
                <legend>{displayCalendarName(calendar.name)}</legend>
                {calendar.months.map((month, monthIndex) => <p key={monthIndex}><label>
                  {displayMonthName(month.name)}<br />
                  <input name={`other-month-days-${index}-${monthIndex}`} aria-label={`${displayCalendarName(calendar.name)}: ${displayMonthName(month.name)}`} type="number" min={1} max={Number.MAX_SAFE_INTEGER} step={1} defaultValue={month.days} required />
                </label></p>)}
              </fieldset>)}
            </fieldset>}

            <fieldset>
              <legend>{t("Летосчисление календаря")}</legend>
              <p>
                <label>{t("Системный год точки отсчёта")}<br />
                  <input name="systemAnchorYear" type="number" step={1} defaultValue={originalCalendar?.era.systemAnchorYear ?? 0} required />
                </label>
              </p>
              <p>
                <label>{t("Соответствующий год в календаре")}<br />
                  <input name="calendarAnchorYear" type="number" step={1} defaultValue={originalCalendar?.era.calendarAnchorYear ?? 0} required />
                </label>
              </p>
              <p>
                <label>
                  <input name="hasYearZero" type="checkbox" defaultChecked={originalCalendar?.era.hasYearZero ?? true} />
                  {' '}{t("В календаре есть год 0")}</label>
              </p>
            </fieldset>

            <p ref={calendarMessageRef} role="status">{message}</p>
            <button type="submit">{addingCalendar ? t('Добавить календарь') : editing ? t('Сохранить изменения') : t('Создать таймлайн')}</button>{' '}
            <button type="button" onClick={() => dialogRef.current?.close()}>{t("Закрыть")}</button>
          </form>
        </dialog>
      </main>
    )
  }

  return (
    <StatusFilter.Provider value="all">
      <WikiLinksProvider timeline={selected?.timeline} miniCards={Boolean(embeddedReference)}>{renderPage()}</WikiLinksProvider>
    </StatusFilter.Provider>
  )
}

export default App
