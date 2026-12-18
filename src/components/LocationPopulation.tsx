import { useMemo, useState } from 'react'
import { populationKey, populationTotal, worldPopulation, type Population } from '../domain/population'
import { referenceCards } from '../domain/referenceCards'
import type { Timeline } from '../domain/timeline'
import { t } from '../i18n'
import { CreationDialog } from './CreationDialog'
import { BestiaryCard } from './BestiaryCard'
import { RaceCard } from './RaceCard'
import { WikiCardPreview } from './WikiCardPreview'
import './LocationPopulation.css'

const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 2 })
const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' })

export function LocationPopulation({ timeline, initial = [], editing, navigate }: {
  timeline: Timeline; initial?: Population; editing?: boolean; navigate?: (hash: string) => void
}) {
  const [draft, setDraft] = useState(() => initial.map(row => ({ ...row, count: String(row.count) })))
  const [opened, open] = useState('')
  const cards = useMemo(() => new Map(referenceCards(timeline)
    .filter(card => card.type === 'race' || card.type === 'creature')
    .map(card => [card.type + ':' + card.entryId, card])), [timeline])
  const rows = editing ? draft : initial
  const available = [...cards].filter(([key]) => !rows.some(row => populationKey(row) === key))
  const total = populationTotal(rows.map(row => ({ race: row.race, count: Number(row.count) })))
  const selected = cards.get(opened)
  const beast = selected?.type === 'creature' && timeline.lore?.bestiary?.find(item => item.id === selected.entryId)
  const controls = <button type="button" onClick={() => open('')}>{t('Закрыть')}</button>
  function showCard(key: string) {
    if (editing) return open(key)
    const card = cards.get(key)!
    const hash = '#lore?section=' + (card.type === 'race' ? 'races' : 'bestiary') + '&entry=' + encodeURIComponent(card.entryId)
    if (navigate) navigate(hash)
    else window.location.hash = hash
  }
  if (!editing && !rows.length) return null
  return <fieldset className="location-population">
    <legend>{t('Население')}</legend>
    <WikiCardPreview previews={cards}>
      {rows.map((row, index) => {
        const key = populationKey(row)
        const card = cards.get(key)
        const name = card?.title ?? row.race
        const count = Number(row.count)
        return <div className="population-row" key={key}>
          {card ? <button type="button" className="population-name" data-card-preview={key}
            aria-description={t('Двойной щелчок откроет карточку')}
            onDoubleClick={() => showCard(key)} onClick={event => { if (!event.detail) showCard(key) }}>
            {name}
          </button> : <span>{name} · {t('Карточка удалена')}</span>}
          <span className="population-share">{total > 0 && Number.isSafeInteger(total) && count >= 0 && row.count !== ''
            ? percent.format(count / total) : '—'}</span>
          {editing ? <>
            <input name="populationRace" type="hidden" value={name} />
            <input name="populationCreature" type="hidden" value={row.creatureId ?? ''} />
            <input name="populationCount" type="number" required min="0" step="1" max={Number.MAX_SAFE_INTEGER}
              aria-label={t('Численность') + ' · ' + name} value={row.count}
              onChange={e => setDraft(draft.map((item, i) => i === index ? { ...item, count: e.target.value } : item))} />
            <button type="button" aria-label={t(row.creatureId ? 'Убрать существо' : 'Убрать расу') + ' · ' + name}
              onClick={() => setDraft(draft.filter((_, i) => i !== index))}>×</button>
          </> : <span className="population-count">{number.format(count)}</span>}
        </div>
      })}
    </WikiCardPreview>
    {editing && (['race', 'creature'] as const).map(type => {
      const options = available.filter(([, card]) => card.type === type)
      const label = t(type === 'race' ? 'Добавить расу' : 'Добавить существо')
      return options.length > 0 && <select key={type} aria-label={label} value="" onChange={e => {
        const id = e.target.value
        setDraft([...draft, { race: cards.get(type + ':' + id)!.title, creatureId: type === 'creature' ? id : undefined, count: '' }])
      }}>
        <option value="" disabled>+ {label}</option>
        {options.map(([key, card]) => <option key={key} value={card.entryId}>{card.title}</option>)}
      </select>
    })}
    {editing && !cards.size && <small>{t('Сначала создайте расу или существо в справочнике.')}</small>}
    <div className="population-total"><strong>{t('Всего')}</strong>
      <output>{Number.isSafeInteger(total) && total >= 0 ? number.format(total) : '—'}</output>
    </div>
    {selected && timeline.lore && <CreationDialog titleId="population-race-title" onCancel={() => open('')}>
      {beast ? <BestiaryCard lore={timeline.lore} beast={beast} titleId="population-race-title" controls={controls}
        population={worldPopulation(timeline.locations)(beast.name, beast.id)} /> :
        <RaceCard lore={timeline.lore} name={selected.entryId} titleId="population-race-title" controls={controls}
          population={worldPopulation(timeline.locations)(selected.entryId)} />}
    </CreationDialog>}
  </fieldset>
}
