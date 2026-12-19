import { t } from '../i18n.ts'
import { useStatusMatch } from './entryMetadata'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { toCalendarYear } from '../domain/calendarYear'
import { centerChronicleWindow, chronicleLabelSide, chroniclePosition, chronicleRows, chronicleScaleWindow, chronicleYearTicks, initialChronicleWindow, nearestChronicleEvent } from '../domain/chronicle'
import { defaultOrganizationColor, type Organization, type Timeline, type TimelineCalendar, type TimelineEvent } from '../domain/timeline'
import { WikiText } from './WikiText'
import { EventSideLink } from './EventSideLink'
import { useTimelineYear } from './useTimelineYear'

const zoomLevels = [1, 2, 4, 8, 16, 32, 64, 128]
const baseIntervals = 4
const chronicleEventRowRem = 5.25

export function TimelineScale({ timeline, timelineId, mapYears, calendar, chronicle = false, onYearChange, editEvent }: {
  timelineId?: string; mapYears?: Map<number, string[]>
  timeline: Timeline; calendar: TimelineCalendar; chronicle?: boolean
  onYearChange?: (year: number) => void; editEvent?: (id: string) => void
}) {
  const matchesStatus = useStatusMatch()
  const { year: sharedYear, selectYear } = useTimelineYear(timelineId, timeline)
  const dates = [...(mapYears ?? [])].filter(([year]) => year >= timeline.startYear && year <= timeline.endYear)
    .sort(([a], [b]) => a - b)
  const visibleEvents = (timeline.events ?? []).filter(event => event.onTimeline !== false && matchesStatus(event))
  const initialYear = Math.max(timeline.startYear, Math.min(timeline.endYear, 0))
  const initialEvent = chronicle ? nearestChronicleEvent(visibleEvents, initialYear) : undefined
  const [eventId, setEventId] = useState(initialEvent?.id ?? '')
  const datedOrganizations = (timeline.organizations ?? []).filter((org): org is Organization & { startYear: number } =>
    !!org.onTimeline && org.startYear !== undefined && matchesStatus(org))
  const authoredDates = [...visibleEvents.flatMap(event => event.end ? [event.year, event.end.year] : [event.year]),
    ...(timeline.characters ?? []).filter(matchesStatus).flatMap(character => [character.birth?.year, character.death?.year].filter((year): year is number => year !== undefined)),
    ...datedOrganizations.flatMap(organization => organization.endYear === undefined ? [organization.startYear] : [organization.startYear, organization.endYear])]
  const fullBounds = { startYear: timeline.startYear, endYear: timeline.endYear }
  const initialWindow = initialChronicleWindow(fullBounds, authoredDates)
  const initialFocusYear = initialEvent?.year ?? Math.max(initialWindow.startYear, Math.min(initialWindow.endYear, initialYear))
  const [displayWindow, setDisplayWindow] = useState(initialWindow)
  const [scaleInterval, setScaleInterval] = useState<10 | 50 | 100>()
  const [zoomIndex, setZoomIndex] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const axisRef = useRef<HTMLOListElement>(null)
  const [measuredAxisWidthRem, setMeasuredAxisWidthRem] = useState<number>()
  const [markerYear, setMarkerYear] = useState<number>()
  const [target, setTarget] = useState<{ year: number; day?: number } | null>(() => chronicle
    ? { year: initialFocusYear, day: initialEvent ? (initialEvent.date?.first ?? 1) - 1 : undefined }
    : null)
  const zoom = zoomLevels[zoomIndex]!
  const scaleStart = chronicle ? displayWindow.startYear : timeline.startYear
  const start = BigInt(scaleStart)
  const scaleEnd = chronicle ? displayWindow.endYear : timeline.endYear
  const span = BigInt(scaleEnd) - start
  const daysPerYear = BigInt(timeline.daysPerYear)
  const totalDays = (span + 1n) * daysPerYear
  const bounds = { startYear: scaleStart, endYear: scaleEnd, daysPerYear: timeline.daysPerYear }
  const selectedYear = sharedYear ?? Math.max(timeline.startYear, Math.min(timeline.endYear, markerYear ?? target?.year ?? timeline.startYear))
  const externalYear = sharedYear !== (markerYear ?? target?.year) ? sharedYear : undefined
  const selectedDay = externalYear === undefined && markerYear === undefined ? target?.day : undefined
  useLayoutEffect(() => { onYearChange?.(selectedYear) }, [onYearChange, selectedYear])
  const selectedEvent = visibleEvents.find(event => event.id === eventId && externalYear === undefined) ?? (chronicle ? nearestChronicleEvent(visibleEvents, selectedYear) : undefined)

  function positionOf(year: bigint, elapsedDays = 0) {
    return chroniclePosition(bounds, year, elapsedDays)
  }

  function chooseYear(year: number, day?: number) {
    selectYear(year)
    if (!chronicle) setEventId('')
    setMarkerYear(undefined)
    setTarget({ year, day })
    if (chronicle) setDisplayWindow(current => centerChronicleWindow(fullBounds, current, year))
    if (chronicle) setEventId(nearestChronicleEvent(visibleEvents, year)?.id ?? '')
  }

  function chooseEvent(event: TimelineEvent) {
    selectYear(event.year)
    setEventId(event.id)
    setMarkerYear(undefined)
    setTarget({ year: event.year, day: (event.date?.first ?? 1) - 1 })
    if (chronicle) setDisplayWindow(current => centerChronicleWindow(fullBounds, current, event.year))
  }

  function changeZoom(index: number) {
    // A dragged year is the focus as well; do not jump back to the previous event.
    setTarget({ year: selectedYear, day: selectedDay })
    setMarkerYear(undefined)
    setZoomIndex(index)
    setScaleInterval(undefined)
  }

  function chooseScale(interval: 10 | 50 | 100) {
    setDisplayWindow(chronicleScaleWindow(fullBounds, selectedYear, interval))
    setTarget({ year: selectedYear, day: selectedDay })
    setMarkerYear(undefined)
    setZoomIndex(0)
    setScaleInterval(interval)
  }

  function selectAt(clientX: number) {
    const box = axisRef.current?.getBoundingClientRect()
    if (!box?.width) return
    const fraction = Math.max(0, Math.min(1, (clientX - box.left) / box.width))
    const offset = BigInt(Math.floor(fraction * Number(span + 1n)))
    const year = Number(start + (offset > span ? span : offset))
    selectYear(year)
    if (!chronicle) setEventId('')
    setMarkerYear(year)
    if (chronicle) setEventId(nearestChronicleEvent(visibleEvents, year)?.id ?? '')
  }

  useEffect(() => {
    const scroll = scrollRef.current
    if (!scroll) return
    function scrollWithWheel(event: WheelEvent) {
      if (!scroll || event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      if (scroll.scrollWidth <= scroll.clientWidth) return
      event.preventDefault()
      const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientWidth : 1
      scroll.scrollLeft += event.deltaY * step
    }
    scroll.addEventListener('wheel', scrollWithWheel, { passive: false })
    return () => scroll.removeEventListener('wheel', scrollWithWheel)
  }, [])

  useLayoutEffect(() => {
    const axis = axisRef.current
    if (!axis || !chronicle) return
    const measure = () => {
      const fontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      const width = axis.getBoundingClientRect().width / fontSize
      if (!Number.isFinite(width) || width <= 0) return
      setMeasuredAxisWidthRem(current => current !== undefined && Math.abs(current - width) < .05 ? current : width)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(axis)
    window.addEventListener('resize', measure)
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure) }
  }, [chronicle, zoom, displayWindow.startYear, displayWindow.endYear])

  useLayoutEffect(() => {
    const scroll = scrollRef.current
    const axis = axisRef.current
    const focus = externalYear ?? target?.year
    if (focus === undefined || !scroll || !axis) return
    const offset = (BigInt(focus) - start) * daysPerYear + BigInt(externalYear === undefined ? target?.day ?? 0 : 0)
    const fraction = Number(offset) / Number(totalDays)
    const axisBox = axis.getBoundingClientRect()
    const viewportBox = scroll.getBoundingClientRect()
    scroll.scrollLeft += axisBox.left - viewportBox.left + axisBox.width * fraction - scroll.clientWidth / 2
  }, [externalYear, target, zoom, start, daysPerYear, totalDays])

  function jumpToYear(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const year = Number(new FormData(event.currentTarget).get('year'))
    if (Number.isSafeInteger(year) && year >= timeline.startYear && year <= timeline.endYear) chooseYear(year)
  }

  const maxIntervals = BigInt(zoom >= 32 ? 20 * zoom : baseIntervals * zoom)
  const yearStep = span === 0n ? 1n : (span + maxIntervals - 1n) / maxIntervals
  const ticks = chronicle ? chronicleYearTicks(displayWindow, 10 * zoom, scaleInterval).map(year => ({ year, position: positionOf(year) })) : Array.from({ length: Number(span / yearStep) + 1 }, (_, index) => {
    const year = start + BigInt(index) * yearStep
    return { year, position: positionOf(year) }
  })
  if (start < 0n && scaleEnd >= 0 && !ticks.some(({ year }) => year === 0n)) {
    const afterZero = ticks.findIndex(({ year }) => year > 0n)
    ticks.splice(afterZero < 0 ? ticks.length : afterZero, 0, { year: 0n, position: positionOf(0n) })
  }
  const currentScale = scaleInterval ?? (ticks.length > 1 ? Number(ticks[1]!.year - ticks[0]!.year) : undefined)

  // Shared lane widths make the year, event, period and character positions agree.
  const axisMinWidth = chronicle ? measuredAxisWidthRem ?? 42 * zoom - 10 : 36 * zoom - 11
  const labelSideAt = (position: number, widthRem: number, insetRem = 0) =>
    chronicleLabelSide(position, axisMinWidth, widthRem, insetRem)
  const eventPositions = visibleEvents.filter(event => !chronicle || event.year <= scaleEnd && (event.end?.year ?? event.year) >= scaleStart).map(event => {
    const position = positionOf(BigInt(event.year), (event.date?.first ?? 1) - 1)
    const endPosition = event.end ? positionOf(BigInt(event.end.year), event.end.date?.last ?? timeline.daysPerYear) : position
    return { ...event, position, width: Math.max(0, endPosition - position) }
  })
  const markers = chronicleRows(chronicle ? eventPositions.filter(event => !event.end).map(event => ({ ...event, width: 0,
    labelSide: labelSideAt(event.position, 9, .6) })) : eventPositions, axisMinWidth, 9, !chronicle, .6)
  const periodMarkers = chronicleRows(eventPositions.filter(event => event.end), axisMinWidth, chronicle ? 0 : 5, false, 0, chronicle ? 0 : .5)
  const currentPeriod = visibleEvents.filter(event => event.end && event.year <= selectedYear && event.end.year >= selectedYear)
    .sort((left, right) => (left.end!.year - left.year) - (right.end!.year - right.year))[0]
  const organizationPeriods = chronicleRows(datedOrganizations.filter(organization => organization.startYear <= scaleEnd && (organization.endYear ?? timeline.endYear) >= scaleStart).map(organization => {
    const position = positionOf(BigInt(organization.startYear))
    const end = positionOf(BigInt(organization.endYear ?? timeline.endYear) + 1n)
    return { ...organization, position, width: Math.max(0, end - position) }
  }), axisMinWidth, 7)
  const characters = (timeline.characters ?? []).filter(matchesStatus)
  const datedCharacters = chronicleRows(characters.filter(character => (character.birth || character.death) && (character.birth?.year ?? character.death!.year) <= scaleEnd && (character.death?.year ?? timeline.endYear) >= scaleStart).map(character => {
    const position = positionOf(BigInt(character.birth?.year ?? character.death!.year), (character.birth?.dayOfYear ?? character.death?.dayOfYear ?? 1) - 1)
    const end = positionOf(BigInt(character.death?.year ?? timeline.endYear), character.death?.dayOfYear ?? timeline.daysPerYear)
    return { ...character, position, width: character.birth ? Math.max(0, end - position) : 0,
      labelSide: labelSideAt(position, 11) }
  }), axisMinWidth, 11)
  const undatedCharacters = characters.filter(character => !character.birth && !character.death)
  const highlightedYear = sharedYear ?? markerYear ?? target?.year
  const markerPosition = positionOf(BigInt(selectedYear), selectedDay ?? 0)
  const rowCount = (entries: { row: number }[]) => Math.max(1, ...entries.map(entry => entry.row + 1))
  const axis = <ol ref={axisRef} className="timeline-axis">{ticks.map(({ year, position }) => <li key={String(year)} className={year === 0n ? 'timeline-zero' : undefined} data-edge={year === start ? 'start' : year === BigInt(scaleEnd) ? 'end' : undefined} style={{ left: `${position}%` }}>{String(year)}</li>)}</ol>
  const slider = <div className="timeline-position">
    {dates.map(([year, names]) => {
      const label = `${t('Изменения на карте')} · ${year} · ${names.join(', ')}`
      return <button type="button" key={year} className="timeline-border-change" title={label} aria-label={label}
        style={{ left: `${positionOf(BigInt(year))}%` }} onClick={() => chooseYear(year)} />
    })}
    <div className="timeline-year-marker" tabIndex={0} role="slider"
    aria-label={t('Маркер года')} aria-orientation="horizontal" aria-valuemin={timeline.startYear} aria-valuemax={timeline.endYear} aria-valuenow={selectedYear}
    title={t('Маркер года') + ' · ' + selectedYear} style={{ left: `${markerPosition}%` }}
    onPointerDown={event => { if (event.isPrimary && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId) }}
    onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) selectAt(event.clientX) }}
    onKeyDown={event => {
      const year = { ArrowLeft: selectedYear - 1, ArrowDown: selectedYear - 1, ArrowRight: selectedYear + 1, ArrowUp: selectedYear + 1, Home: timeline.startYear, End: timeline.endYear }[event.key]
      if (year === undefined) return
      event.preventDefault()
      chooseYear(Math.max(timeline.startYear, Math.min(timeline.endYear, year)))
    }} /></div>
  const yearPlaque = <div className="timeline-year-selection">
    {chronicle && <button type="button" aria-label={t('Предыдущий год')} disabled={selectedYear <= timeline.startYear} onClick={() => chooseYear(Math.max(timeline.startYear, selectedYear - 1))}>‹</button>}
    <div className="chronicle-year-caption"><span>{t(chronicle ? 'Год' : 'Выбранный год')}</span><output aria-label={t('Выбранный год')} aria-live="polite">{selectedYear}</output>
      {chronicle && <small>{currentPeriod?.title ?? calendar.name} · {t('местный год')} {String(toCalendarYear(selectedYear, calendar.era))}</small>}</div>
    {chronicle && <button type="button" aria-label={t('Следующий год')} disabled={selectedYear >= timeline.endYear} onClick={() => chooseYear(Math.min(timeline.endYear, selectedYear + 1))}>›</button>}
  </div>
  const zoomTools = <>
    <button className="timeline-zoom-icon" type="button" aria-label={t('Уменьшить')} title={t('Уменьшить')} disabled={zoomIndex === 0} onClick={() => changeZoom(zoomIndex - 1)}><ZoomIcon /></button>
    <output aria-live="polite">{zoom}×</output>
    <button className="timeline-zoom-icon" type="button" aria-label={t('Увеличить')} title={t('Увеличить')} disabled={zoomIndex === zoomLevels.length - 1} onClick={() => changeZoom(zoomIndex + 1)}><ZoomIcon plus /></button>
  </>
  const zoomControls = <div className="timeline-zoom" role="group" aria-label={t('Масштаб шкалы')}>
    {chronicle ? <><span>{t('Масштаб')}</span><div className="chronicle-scale-presets">{([{ interval: 100, label: 'Век' }, { interval: 50, label: '50 лет' }, { interval: 10, label: '10 лет' }] as const).map(({ interval, label }) => <button type="button" key={interval} aria-pressed={currentScale === interval} title={`${t('Шаг шкалы')}: ${interval} ${t('лет')}`} onClick={() => chooseScale(interval)}>{t(label)}</button>)}</div></> : zoomTools}
    {chronicle && <div className="chronicle-window-actions"><button type="button" aria-pressed={displayWindow.startYear === timeline.startYear && displayWindow.endYear === timeline.endYear} onClick={() => { setDisplayWindow(fullBounds); changeZoom(0) }}>{t('Весь диапазон')}</button><button type="button" onClick={() => { setDisplayWindow(initialWindow); setZoomIndex(0); setScaleInterval(undefined); const nearest = nearestChronicleEvent(visibleEvents, initialYear); chooseYear(nearest?.year ?? initialFocusYear) }}>{t('К событиям')}</button></div>}
  </div>
  const navigation = <div className="timeline-controls timeline-navigation">
    <p className="timeline-years">{t('Системные годы: ')}{timeline.startYear} — {timeline.endYear}<br />{t('Местные годы: ')}{String(toCalendarYear(timeline.startYear, calendar.era))} — {String(toCalendarYear(timeline.endYear, calendar.era))}</p>
    {!chronicle && zoomControls}
    {chronicle && <div className="chronicle-scale-tools" role="group" aria-label={t('Масштаб шкалы')}>{zoomTools}</div>}
    <form onSubmit={jumpToYear}><label>{t('Системный год')} <input name="year" type="number" step={1} min={timeline.startYear} max={timeline.endYear} required /></label> <button type="submit">{t('Перейти к году')}</button></form>
    {dates.length > 0 && <label>{t('Изменения на карте')} <select value={mapYears?.has(selectedYear) ? selectedYear : ''}
      onChange={event => chooseYear(Number(event.currentTarget.value))}>
      <option value="" disabled>{t('Выберите год')}</option>
      {dates.map(([year, names]) => <option key={year} value={year}>{year} · {names.join(', ')}</option>)}
    </select></label>}
    {visibleEvents.length > 0 && <label>{t('Перейти к событию')} <select value={selectedEvent?.id ?? ''} onChange={event => {
      const selected = visibleEvents.find(({ id }) => id === event.currentTarget.value)
      if (selected) chooseEvent(selected)
    }}><option value="" disabled>{t('Выберите событие')}</option>{[...visibleEvents].sort((left, right) => left.year - right.year).map(({ id, year, title }) => <option key={id} value={id}>{year} · {title}</option>)}</select></label>}
  </div>

  if (!chronicle) return <section className="timeline-view" aria-labelledby="timeline-title">
    <h1 id="timeline-title">{timeline.name}</h1>{navigation}{yearPlaque}
    <div ref={scrollRef} className="timeline-scroll" tabIndex={0} role="region" aria-label={t('Шкала системных лет')}><div className="timeline-track" style={{ width: `${100 * zoom}%`, minWidth: `${36 * zoom}rem` }}>
      {markers.length > 0 && <ul className="timeline-markers" style={{ height: `${rowCount(markers) * 2.5}rem` }} aria-label={t('События на шкале')}>
        {markers.map(({ id, year, title, position, width, row, end, color }) =>
          <li key={id} className={end ? 'timeline-period' : undefined} style={{ width: end ? `${width}%` : undefined, left: `${position}%`, bottom: `${row * 2.5 + .4}rem` }}>
            <a href={`#events?event=${encodeURIComponent(id)}`} data-highlighted={year === highlightedYear}
              onClick={editEvent && (e => { e.preventDefault(); chooseYear(year); editEvent(id) })}
              style={color ? { backgroundColor: color, color: markerTextColor(color) } : undefined}
              aria-label={`${title}${t(', системный год ')}${year}`}>{title}</a>
          </li>)}
      </ul>}
      {axis}{slider}{organizationPeriods.length > 0 && <ul className="timeline-organizations" aria-label={t('Периоды существования организаций')}>{organizationPeriods.map(({ id, name, startYear, endYear, color = defaultOrganizationColor, position, width }) => <li key={id}><a href={'#organizations?organization=' + encodeURIComponent(id)} style={{ left: `${position}%`, width: `${width}%`, backgroundColor: color, color: markerTextColor(color) }}>{name} · {startYear} — {endYear ?? '…'}</a></li>)}</ul>}
    </div></div>
  </section>

  const participants = (selectedEvent?.characterIds ?? []).flatMap(id => {
    const character = timeline.characters?.find(character => character.id === id)
    return character ? [character] : []
  })
  const relatedLocations = selectedEvent
    ? (timeline.locations ?? []).filter(location => matchesStatus(location) && location.eventIds?.includes(selectedEvent.id))
    : []
  const eventImage = selectedEvent?.gallery?.[0]
  return <section className="timeline-view chronicle-scale" aria-labelledby="timeline-title">
    <div className="chronicle-scale-heading"><div className="chronicle-world-title"><span>{timeline.name}</span><h2 id="timeline-title">{t('Хроника мира')}</h2><p>{t('Главные события, периоды и судьбы мира на одной временной шкале.')}</p></div>{yearPlaque}{zoomControls}</div>
    <details className="chronicle-navigation"><summary>{t('Перейти к году или событию')}</summary>{navigation}</details><p className="chronicle-window-summary">{t('На шкале')}: {scaleStart} — {scaleEnd}</p>
    <div ref={scrollRef} className="timeline-scroll chronicle-scroll" tabIndex={0} role="region" aria-label={t('Шкала системных лет')}>
      <div className="timeline-track chronicle-track" style={{ width: `${100 * zoom}%`, minWidth: `${Math.max(42, Math.max(String(scaleStart).length, String(scaleEnd).length) * 5.5 + 10) * zoom}rem`, '--chronicle-ribbon-height': `${periodMarkers.length ? rowCount(periodMarkers) * 2.35 : 0}rem` } as CSSProperties}>
        <div className="chronicle-guide-field" aria-hidden="true"><span className="chronicle-guide" style={{ left: `${markerPosition}%` }} /></div>
        {periodMarkers.length > 0 && <div className="chronicle-lane chronicle-era-row" data-wiki-preview="off"><h3 aria-hidden="true" /><div className="chronicle-lane-body"><ul className="chronicle-era-ribbons" style={{ height: `${rowCount(periodMarkers) * 2.35}rem` }} aria-label={t('Исторические периоды')}>{periodMarkers.map(event => <li key={event.id} style={{ left: `${event.position}%`, width: `${event.width}%`, top: `${event.row * 2.35 + .25}rem` }}><a href={`#events?event=${encodeURIComponent(event.id)}`} title={`${event.title} · ${event.year} — ${event.end!.year}`} style={{ backgroundColor: event.color ?? '#7a8764', color: markerTextColor(event.color ?? '#7a8764') }} onClick={click => { click.preventDefault(); chooseEvent(event) }}>{event.title}</a></li>)}</ul></div></div>}
        <div className="chronicle-lane chronicle-axis-row"><h3>{t('Годы')}</h3><div className="chronicle-lane-body">{axis}{slider}</div></div>
        <div className="chronicle-lane chronicle-events-row" data-wiki-preview="off"><h3><ChronicleIcon name="event" />{t('События')}</h3><div className="chronicle-lane-body">
          {markers.length ? <ul className="timeline-markers" style={{ height: `${rowCount(markers) * chronicleEventRowRem + .5}rem` }} aria-label={t('События на шкале')}>{markers.map(event => <li key={event.id} data-side={labelSideAt(event.position, 9, .6)} style={{ left: `${event.position}%`, top: `${event.row * chronicleEventRowRem + .5}rem` }}>
            <a href={`#events?event=${encodeURIComponent(event.id)}`} data-highlighted={event.id === selectedEvent?.id} aria-label={`${event.title}${t(', системный год ')}${event.year}`} title={`${event.title} · ${event.year}`} style={{ '--chronicle-accent': event.color ?? '#426049', '--chronicle-marker-text': markerTextColor(event.color ?? '#426049') } as CSSProperties} onClick={click => { click.preventDefault(); chooseEvent(event) }}>
              <span className="chronicle-marker-diamond" aria-hidden="true" /><span className="chronicle-marker-label"><strong>{event.title}</strong><small>({event.year})</small></span>
            </a></li>)}</ul> : <p className="chronicle-lane-empty">{t('Событий на шкале пока нет.')} <a href="#events">{t('Открыть события')} →</a></p>}
        </div></div>
        {periodMarkers.length > 0 && <div className="chronicle-lane chronicle-periods-row" data-wiki-preview="off"><h3><ChronicleIcon name="period" />{t('Периоды')}</h3><div className="chronicle-lane-body"><ul className="timeline-periods" style={{ height: `${rowCount(periodMarkers) * 2.8}rem` }} aria-label={t('Исторические периоды')}>{periodMarkers.map(event => <li key={event.id} style={{ left: `${event.position}%`, width: `${event.width}%`, top: `${event.row * 2.8 + .25}rem` }}><a href={`#events?event=${encodeURIComponent(event.id)}`} data-highlighted={event.id === selectedEvent?.id} title={`${event.title} · ${event.year} — ${event.end!.year}`} style={{ backgroundColor: event.color ?? '#7a8764', color: markerTextColor(event.color ?? '#7a8764') }} onClick={click => { click.preventDefault(); chooseEvent(event) }}>{event.title}<small> ({event.year} — {event.end!.year})</small></a></li>)}</ul></div></div>}
        {organizationPeriods.length > 0 && <div className="chronicle-lane chronicle-organizations-row"><h3><ChronicleIcon name="flag" />{t('Организации')}</h3><div className="chronicle-lane-body"><ul className="timeline-organizations" style={{ height: `${rowCount(organizationPeriods) * 2.8}rem` }} aria-label={t('Периоды существования организаций')}>{organizationPeriods.map(organization => <li key={organization.id} style={{ left: `${organization.position}%`, width: `${organization.width}%`, top: `${organization.row * 2.8 + .25}rem` }}><a href={'#organizations?organization=' + encodeURIComponent(organization.id)} style={{ backgroundColor: organization.color ?? defaultOrganizationColor, color: markerTextColor(organization.color ?? defaultOrganizationColor) }} title={`${organization.name} · ${organization.startYear} — ${organization.endYear ?? '…'}`}>{organization.name}<small> ({organization.startYear} — {organization.endYear ?? '…'})</small></a></li>)}</ul></div></div>}
        <div className="chronicle-lane chronicle-characters-row"><h3><ChronicleIcon name="person" />{t('Персонажи')}</h3><div className="chronicle-lane-body">
          {datedCharacters.length > 0 && <ul className="chronicle-life-lines" style={{ height: `${rowCount(datedCharacters) * 4.5}rem` }} aria-label={t('Годы жизни персонажей')}>{datedCharacters.map(character => <li key={character.id} style={{ left: `${character.position}%`, width: `${character.width}%`, top: `${character.row * 4.5 + .4}rem` }}><a data-side={character.labelSide} href={'#characters?character=' + encodeURIComponent(character.id)}>{character.portrait ? <img src={character.portrait} alt="" /> : <span className="chronicle-portrait-placeholder" aria-hidden="true">{character.name.slice(0, 1)}</span>}<span><strong>{character.name} {character.surname}</strong><small>({character.birth?.year ?? '?'} — {character.death?.year ?? '…'})</small></span></a>{character.birth && <span className="chronicle-life-bar" style={{ backgroundColor: character.color ?? '#8d9c72' }} />}</li>)}</ul>}
          {undatedCharacters.length > 0 && <div className="chronicle-undated-characters">{undatedCharacters.map(character => <a key={character.id} href={'#characters?character=' + encodeURIComponent(character.id)}>{character.portrait ? <img src={character.portrait} alt="" /> : <span className="chronicle-portrait-placeholder" aria-hidden="true">{character.name.slice(0, 1)}</span>}<span><strong>{character.name} {character.surname}</strong><small>{t('Даты не указаны')}</small></span></a>)}</div>}
          {!characters.length && <p className="chronicle-lane-empty">{t('Персонажи пока не добавлены.')}</p>}
        </div></div>
      </div>
    </div>
    {selectedEvent ? <article className={`chronicle-event-preview${eventImage ? ' chronicle-event-with-image' : ''}`} aria-labelledby="chronicle-event-title">
      <figure className="chronicle-event-art">{eventImage ? <><img src={eventImage.image} alt={eventImage.caption || selectedEvent.title} />{eventImage.caption && <figcaption>{eventImage.caption}</figcaption>}</> : <span className="chronicle-event-seal" aria-hidden="true"><ChronicleSeal battle={selectedEvent.type === 'battle'} /></span>}</figure>
      <div className="chronicle-event-story"><p className="chronicle-event-eyebrow">{(selectedYear < selectedEvent.year || selectedYear > (selectedEvent.end?.year ?? selectedEvent.year)) && <>{t('Ближайшее событие')} · </>}{t(selectedEvent.type === 'battle' ? 'Битва' : selectedEvent.end ? 'Исторический период' : 'Событие')}</p><h2 id="chronicle-event-title">{selectedEvent.title}</h2><p className="chronicle-event-year">{t('Год')} {selectedEvent.year}{selectedEvent.end ? ` — ${selectedEvent.end.year}` : ''} <span>· {calendar.name}</span></p>{selectedEvent.description ? <p className="chronicle-event-description"><WikiText text={selectedEvent.description} /></p> : <p className="chronicle-event-description chronicle-muted">{t('Описание события пока не добавлено.')}</p>}<a className="chronicle-open-article" data-wiki-preview="off" href={`#events?event=${encodeURIComponent(selectedEvent.id)}`}>{t('Открыть статью')} →</a></div>
      <aside className="chronicle-event-facts"><h3>{t('Факты')}</h3><dl>
        <div><dt><ChronicleIcon name="calendar" />{t('Местный год')}</dt><dd>{String(toCalendarYear(selectedEvent.year, calendar.era))}{selectedEvent.end ? ` — ${String(toCalendarYear(selectedEvent.end.year, calendar.era))}` : ''}</dd></div>
        {selectedEvent.sides?.length ? <div><dt><ChronicleIcon name="flag" />{t('Стороны')}</dt><dd>{selectedEvent.sides.map((side, index) => <span key={side.id}>{index > 0 && ', '}<EventSideLink side={side} organizations={timeline.organizations} /></span>)}</dd></div> : null}
        {participants.length ? <div><dt><ChronicleIcon name="person" />{t('Участники')}</dt><dd>{participants.map((character, index) => <span key={character.id}>{index > 0 && ', '}<a href={'#characters?character=' + encodeURIComponent(character.id)}>{character.name} {character.surname}</a></span>)}</dd></div> : null}
        {!!relatedLocations.length && <div><dt><ChronicleIcon name="pin" />{t('Локации')}</dt><dd>{relatedLocations.map((location, index) => <span key={location.id}>{index > 0 && ', '}<a href={'#lore?section=locations&entry=' + encodeURIComponent(location.id)}>{location.title}</a></span>)}</dd></div>}
        <div><dt><ChronicleIcon name={selectedEvent.type === 'battle' ? 'battle' : selectedEvent.end ? 'period' : 'event'} />{t('Тип')}</dt><dd>{t(selectedEvent.type === 'battle' ? 'Битва' : selectedEvent.end ? 'Период' : 'Событие')}</dd></div>
      </dl></aside>
    </article> : <div className="chronicle-event-empty"><ChronicleIcon name="period" /><h2>{t('История мира начинается здесь')}</h2><p>{t('Добавьте события на шкалу, чтобы открыть их историю и участников.')}</p><a href="#events">{t('Открыть события')} →</a></div>}
  </section>
}

function markerTextColor(color: string) {
  const channels = [1, 3, 5].map(offset => {
    const value = Number.parseInt(color.slice(offset, offset + 2), 16) / 255
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
  })
  const luminance = channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722
  return luminance > .179 ? '#000' : '#fff'
}

function ZoomIcon({ plus = false }: { plus?: boolean }) {
  return <span className="zoom-lens" aria-hidden="true">{plus ? '+' : '−'}</span>
}

function ChronicleIcon({ name }: { name: 'event' | 'period' | 'person' | 'flag' | 'calendar' | 'pin' | 'battle' }) {
  const paths = {
    event: 'm12 3 8 9-8 9-8-9Zm0 5v8m-4-4h8',
    period: 'M5 3h14M5 21h14M7 3c0 5 3 6 5 9-2 3-5 4-5 9M17 3c0 5-3 6-5 9 2 3 5 4 5 9M9 18h6',
    person: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-2a8 8 0 0 1 16 0v2Z',
    flag: 'M5 22V3m0 1h14l-3 5 3 5H5m5-10v10',
    calendar: 'M4 5h16v16H4ZM8 2v6m8-6v6M4 10h16M8 14h2m4 0h2m-8 4h2m4 0h2',
    pin: 'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13ZM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
    battle: 'm4 3 6 4-3 3-4-6 1-1Zm3 7 13 12m-7-15 6-4 1 1-4 6-3-3Zm3 3L3 22M2 17l5 5m10-5 5 5',
  }
  return <svg className="chronicle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

function ChronicleSeal({ battle }: { battle: boolean }) {
  return <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M50 3 83 20v36c0 19-19 33-33 41C36 89 17 75 17 56V20Z" /><path d="M50 10 76 24v32c0 13-12 25-26 33-14-8-26-20-26-33V24Z" />{battle ? <><path d="m30 31 36 41m3-43L34 72M25 66l15 13m22-8 13-13" /><path d="m29 27 9 5-5 8m37-14-9 5 5 8" /></> : <><path d="M36 28h28M36 73h28M40 29c0 20 20 23 20 43M60 29c0 20-20 23-20 43" /><path d="m42 68 8-10 8 10z" /></>}</svg>
}
