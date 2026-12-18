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

const colors = ['#357561', '#bf703c', '#496991', '#c39b37', '#8e4d62', '#668b99', '#8b8b44', '#6e5895']
function sliceColor(index: number) {
  return colors[index] ?? `hsl(${Math.round(index * 137.508) % 360} 45% 44%)`
}

function PopulationChart({ entries, total }: { entries: { name: string; count: number }[]; total: number }) {
  const offsets = [0]
  for (const entry of entries) offsets.push(offsets[offsets.length - 1] + entry.count)
  const point = (n: number) => {
    const angle = 2 * Math.PI * n / total
    return [50 + 48 * Math.sin(angle), 50 - 48 * Math.cos(angle)].join(' ')
  }
  return <svg className="population-chart" viewBox="0 0 100 100" role="img" aria-label={t('Круговая диаграмма населения')}>
    {entries.map(({ name, count }, index) => {
      if (!count) return null
      const start = point(offsets[index])
      const tip = <title>{name} · {number.format(count)} · {percent.format(count / total)}</title>
      return count === total ? <circle key={index} cx="50" cy="50" r="48" fill={sliceColor(index)}>{tip}</circle> :
        <path key={index} fill={sliceColor(index)}
          d={`M50 50 L${start} A48 48 0 ${count > total / 2 ? 1 : 0} 1 ${point(offsets[index + 1])} Z`}>{tip}</path>
    })}
  </svg>
}

export function LocationPopulation({ timeline, initial = [], editing, navigate }: {
  timeline: Timeline; initial?: Population; editing?: boolean; navigate?: (hash: string) => void
}) {
  const [draft, setDraft] = useState(() => initial.map(row => ({ ...row, count: String(row.count) })))
  const [chart, setChart] = useState(false)
  const [opened, open] = useState('')
  const cards = useMemo(() => new Map(referenceCards(timeline)
    .filter(card => card.type === 'race' || card.type === 'creature')
    .map(card => [card.type + ':' + card.entryId, card])), [timeline])
  const rows = editing ? draft : initial
  const available = [...cards].filter(([key]) => !rows.some(row => populationKey(row) === key))
  const total = populationTotal(rows.map(row => ({ race: row.race, count: Number(row.count) })))
  const hasData = Number.isSafeInteger(total) && total > 0 && rows.every(row =>
    Number.isSafeInteger(Number(row.count)) && Number(row.count) >= 0)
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
  const chartLabel = t(chart ? 'Скрыть диаграмму' : 'Круговая диаграмма')
  if (!editing && !rows.length) return null
  return <fieldset className="location-population">
    <legend>{t('Население')}{rows.length > 0 &&
      <button type="button" className="population-chart-toggle" aria-pressed={chart} aria-label={chartLabel} title={chartLabel}
        disabled={!hasData && !chart} onClick={() => setChart(!chart)}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M9 2a8 8 0 1 0 9 9H9Z" />
          <path d="M11 1v8h8a8 8 0 0 0-8-8Z" />
        </svg>
      </button>}</legend>
    <div className="population-breakdown">
      {chart && hasData && <PopulationChart entries={rows.map(row => ({
        name: cards.get(populationKey(row))?.title ?? row.race, count: Number(row.count),
      }))} total={total} />}
      <div className="population-list">
        <WikiCardPreview previews={cards}>
          {rows.map((row, index) => {
            const key = populationKey(row)
            const card = cards.get(key)
            const name = card?.title ?? row.race
            const count = Number(row.count)
            return <div className="population-row" key={key}>
              {chart && hasData && <i className="population-dot" style={{ backgroundColor: sliceColor(index) }} aria-hidden="true" />}
              {card ? <button type="button" className="population-name" data-card-preview={key}
                aria-description={t('Двойной щелчок откроет карточку')}
                onDoubleClick={() => showCard(key)} onClick={event => { if (!event.detail) showCard(key) }}>
                {name}
              </button> : <span>{name} · {t('Карточка удалена')}</span>}
              <span className="population-share">{hasData && row.count !== ''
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
      </div>
    </div>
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
