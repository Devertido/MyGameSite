import { useMemo, useState } from 'react'
import { populationTotal, type Population } from '../domain/population'
import { referenceCards } from '../domain/referenceCards'
import type { Timeline } from '../domain/timeline'
import { t } from '../i18n'
import { CreationDialog } from './CreationDialog'
import { RaceCard } from './RaceCard'
import { WikiCardPreview } from './WikiCardPreview'
import './LocationPopulation.css'

const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' })

export function LocationPopulation({ timeline, initial = [], editing, navigate }: {
  timeline: Timeline; initial?: Population; editing?: boolean; navigate?: (hash: string) => void
}) {
  const [draft, setDraft] = useState(() => initial.map(row => ({ race: row.race, count: String(row.count) })))
  const [opened, open] = useState('')
  const cards = useMemo(() => new Map(referenceCards(timeline).filter(card => card.type === 'race')
    .map(card => [card.entryId, card])), [timeline])
  const rows = editing ? draft : initial
  const available = [...cards.keys()].filter(name => !rows.some(row => row.race === name))
  const total = populationTotal(rows.map(row => ({ race: row.race, count: Number(row.count) })))
  function showRace(race: string) {
    // Keep the unsaved location form mounted while inspecting a race.
    if (editing) return open(race)
    const hash = '#lore?section=races&entry=' + encodeURIComponent(race)
    if (navigate) navigate(hash)
    else window.location.hash = hash
  }
  if (!editing && !rows.length) return null
  return <fieldset className="location-population">
    <legend>{t('Население')}</legend>
    <WikiCardPreview previews={cards}>
      {rows.map(({ race, count }) => <div className="population-row" key={race}>
        {cards.has(race) ? <button type="button" className="population-name" data-card-preview={race}
          aria-description={t('Двойной щелчок откроет карточку расы')}
          onDoubleClick={() => showRace(race)} onClick={event => { if (!event.detail) showRace(race) }}>
          {race}
        </button> : <span>{race} · {t('Карточка удалена')}</span>}
        {editing ? <>
          <input name="populationRace" type="hidden" value={race} />
          <input name="populationCount" type="number" required min="0" step="1" max={Number.MAX_SAFE_INTEGER}
            aria-label={t('Численность') + ' · ' + race} value={count}
            onChange={e => setDraft(draft.map(row => row.race === race ? { race, count: e.target.value } : row))} />
          <button type="button" aria-label={t('Убрать расу') + ' · ' + race}
            onClick={() => setDraft(draft.filter(row => row.race !== race))}>×</button>
        </> : <span>{number.format(Number(count))}</span>}
      </div>)}
    </WikiCardPreview>
    {editing && (available.length ? <select aria-label={t('Добавить расу')} value=""
      onChange={e => setDraft([...draft, { race: e.target.value, count: '' }])}>
      <option value="" disabled>+ {t('Добавить расу')}</option>
      {available.map(name => <option key={name} value={name}>{name}</option>)}
    </select> : !cards.size && <small>{t('Сначала создайте карточку расы в справочнике.')}</small>)}
    <div className="population-total"><strong>{t('Всего')}</strong>
      <output>{Number.isSafeInteger(total) && total >= 0 ? number.format(total) : '—'}</output>
    </div>
    {opened && timeline.lore && <CreationDialog titleId="population-race-title" onCancel={() => open('')}>
      <RaceCard lore={timeline.lore} name={opened} titleId="population-race-title"
        controls={<button type="button" onClick={() => open('')}>{t('Закрыть')}</button>} />
    </CreationDialog>}
  </fieldset>
}
