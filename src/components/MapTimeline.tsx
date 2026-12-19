import type { SavedTimeline } from '../data/timelineStorage'
import type { TerritorialEvent } from '../domain/territorialEvents'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'

type Props = {
  timelines: SavedTimeline[]
  active?: SavedTimeline
  id?: string
  year?: number
  dates: number[]
  changes?: TerritorialEvent[]
  selectYear: (year: number) => void
  link: (id: string) => void
  open: (id: string) => void
}

export function MapTimeline({ timelines, active, id, year, dates, changes, selectYear, link, open }: Props) {
  const bounds = active?.timeline
  const events = bounds?.events?.filter(e => e.year === year && changes?.some(c => c.timelineId === id && c.eventId === e.id))
  const steps = bounds ? dates.filter(d => d >= bounds.startYear && d <= bounds.endYear) : []
  const previous = year === undefined ? undefined : steps.filter(d => d < year).at(-1) ??
    (bounds && bounds.startYear < year ? bounds.startYear : undefined)
  const next = year === undefined ? undefined : steps.find(d => d > year)
  const last = dates.at(-1)
  return <section className="map-timeline" aria-label={t('История карты')}>
    <label>
      <strong><StudyIcon name="hourglass" />{t('Таймлайн')}</strong>
      <select aria-label={t('Привязка к таймлайну')} value={id ?? ''} onChange={e => link(e.currentTarget.value)}>
        <option value="">{t('Без привязки')}</option>
        {id && !active && <option value={id} disabled>{t('Таймлайн недоступен')}</option>}
        {timelines.map(({ id, timeline }) => <option key={id} value={id} title={timeline.name}>{timeline.name}</option>)}
      </select>
    </label>
    {!timelines.length && <button type="button" onClick={() => open('new')}>＋ {t('Создать таймлайн')}</button>}
    {bounds && year !== undefined && active ? <>
      <div className="map-year-jump">
        <button type="button" title={t('Предыдущее изменение на карте')} aria-label={t('Предыдущее изменение на карте')}
          disabled={previous === undefined} onClick={() => previous !== undefined && selectYear(previous)}>‹</button>
        <label>{t('Год')}
          <input key={year} aria-label={t('Год карты')} type="number" step="1" min={bounds.startYear} max={bounds.endYear}
            defaultValue={year} onBlur={e => {
              const value = e.currentTarget.valueAsNumber
              if (e.currentTarget.validity.valid && Number.isSafeInteger(value)) selectYear(value)
              else e.currentTarget.value = String(year)
            }} onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') { e.currentTarget.value = String(year); e.currentTarget.blur() }
            }} />
        </label>
        <button type="button" title={t('Следующее изменение на карте')} aria-label={t('Следующее изменение на карте')}
          disabled={next === undefined} onClick={() => next !== undefined && selectYear(next)}>›</button>
      </div>
      <input type="range" min={bounds.startYear} max={bounds.endYear} step={1} value={year} disabled={bounds.startYear === bounds.endYear}
        aria-label={t('Год на таймлайне карты')} onChange={e => selectYear(e.currentTarget.valueAsNumber)} />
      <div className="map-year-bounds"><span>{bounds.startYear}</span><span>{bounds.endYear}</span></div>
      {events?.map(event => <div className="map-year-event" key={event.id}>{event.title}</div>)}
      <small>{t('Границы, владельцы, связи и торговые пути меняются с выбранного года.')}</small>
      {last !== undefined && last > bounds.endYear && <small>{t('Есть изменения за пределами таймлайна. Последний год')} · {last}</small>}
      <button type="button" onClick={() => open(active.id)}>{t('Открыть таймлайн рядом')}</button>
    </> : last !== undefined && <small>{t('История сохранена. Показан последний год изменений')} · {last}</small>}
  </section>
}
