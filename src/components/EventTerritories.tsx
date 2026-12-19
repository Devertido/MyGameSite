import { useMemo } from 'react'
import type { WorldMap } from '../domain/cartographer'
import { isProvince, type Region } from '../domain/mapCatalog'
import { regionsBeforeEvent } from '../domain/mapHistory'
import { actionChanges, eventOnMap, type MapAction, type TerritorialAction } from '../domain/territorialEvents'
import type { TimelineEvent } from '../domain/timeline'
import { t } from '../i18n'

const kinds = {
  transfer: 'Передать провинции', create: 'Создать государство',
  merge: 'Объединить государства', split: 'Разделить государство',
}

function freshAction(kind: TerritorialAction['kind'], old?: TerritorialAction): TerritorialAction {
  if (kind === 'transfer') return { kind, target: '', provinces: [] }
  if (kind === 'merge') return { kind, source: '', target: '' }
  const country = old && 'key' in old ? { key: old.key, name: old.name, color: old.color }
    : { key: crypto.randomUUID(), name: '', color: '#427d68' }
  return kind === 'split' ? { kind, ...country, source: '', provinces: [] } : { kind, ...country, provinces: [] }
}

function describe(action: TerritorialAction, regions: Map<string, Region>) {
  const name = (key: string) => regions.get(key)?.name ?? t('Без государства')
  if (action.kind === 'merge') return `${name(action.source)} → ${name(action.target)} · ${t('Вся территория и провинции')}`
  const target = action.kind === 'transfer' ? name(action.target) : action.name.trim() || t('Новое государство')
  if (!action.provinces.length) return `${target} · ${t('Границы можно нарисовать в Картографе.')}`
  return action.provinces.map(key => `${name(key)} · ${name(regions.get(key)?.parent ?? '')} → ${target}`).join('\n')
}

// Each row sees the results of preceding rows in the same event, without editing the map.
function advance(regions: Map<string, Region>, action: TerritorialAction) {
  const changes = actionChanges(action, regions)
  if (!changes) return
  const next = new Map(regions)
  for (const change of changes) {
    if (change.kind === 'region') next.set(change.key, change)
    else next.delete(change.key)
  }
  return next
}

type Context = { maps: WorldMap[]; timelineId: string }
export function TerritorySummary({ maps, timelineId, event }: Context & { event: TimelineEvent }) {
  return maps.map(map => {
    const record = eventOnMap(map, timelineId, event.id)
    if (!record) return null
    let regions = regionsBeforeEvent(map, timelineId, event.id, event.year)
    const lines = record.actions.map(action => {
      const description = describe(action, regions)
      regions = advance(regions, action) ?? regions
      return description
    })
    return <section key={map.id} className="territory-summary"><strong>{map.name}</strong>
      <div>{lines.join('\n')}</div></section>
  })
}

export function EventTerritories({ maps, timelineId, eventId, year, actions, onChange }: Context & {
  eventId: string; year?: number; actions: MapAction[]; onChange: (next: MapAction[]) => void
}) {
  const validYear = year !== undefined && Number.isSafeInteger(year)
  const before = useMemo(() => {
    const starts = new Map<string, Map<string, Region>>()
    if (validYear && actions.length) for (const map of maps) {
      starts.set(map.id, regionsBeforeEvent(map, timelineId, eventId, year))
    }
    return starts
  }, [maps, timelineId, eventId, year, validYear, actions.length])
  const states = new Map(before)
  return <fieldset className="event-territories">
    <legend>{t('Изменения территорий')}</legend>
    {actions.length > 0 && <small>{validYear && <b>{t('Системный год')} {year} · </b>}{t('Действия применяются по порядку с года начала события.')}</small>}
    {actions.map(({ mapId, action }, i) => {
      const regions = states.get(mapId) ?? new Map<string, Region>()
      const list = [...regions.values()]
      const countries = list.filter(r => !isProvince(r))
      const provinces = list.filter(r => isProvince(r) && (action.kind !== 'split' || r.parent === action.source && !!action.source)
        && (action.kind !== 'transfer' || !action.target || r.parent !== action.target))
      const next = advance(regions, action)
      if (next) states.set(mapId, next)
      function set(value: TerritorialAction, map = mapId) {
        onChange(actions.map((row, index) => index === i ? { mapId: map, action: value } : row))
      }
      const selected = 'provinces' in action ? action.provinces : []
      const missing = selected.some(key => !provinces.some(r => r.key === key))
      const ready = validYear && next && !missing && (action.kind === 'merge' || action.kind === 'create' || selected.length > 0)
      const source = 'source' in action ? action.source : ''
      return <div key={i} className="territory-action">
        <div className="territory-controls">
          <label>{t('Карта события')}
            <select value={mapId} onChange={e => set(freshAction(action.kind), e.target.value)}>
              {maps.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label>{t('Действие на карте')}
            <select value={action.kind} onChange={e => set(freshAction(e.target.value as TerritorialAction['kind'], action))}>
              {Object.entries(kinds).map(([kind, name]) => <option key={kind} value={kind}>{t(name)}</option>)}
            </select>
          </label>
          {'source' in action && <label>{action.kind === 'merge' ? t('Присоединить государство') : t('Разделить государство')}
            <select required value={countries.some(c => c.key === source) ? source : ''} onChange={e => set(action.kind === 'split'
              ? { ...action, source: e.target.value, provinces: [] }
              : { ...action, source: e.target.value, target: action.target === e.target.value ? '' : action.target })}>
              <option value="">{t('Выберите государство')}</option>
              {countries.map(r => <option key={r.key} value={r.key}>{r.name}</option>)}
            </select>
          </label>}
          {'target' in action && <label>{t('Государство-получатель')}
            <select required value={countries.some(c => c.key === action.target) ? action.target : ''} onChange={e => set(action.kind === 'transfer'
              ? { ...action, target: e.target.value, provinces: selected.filter(key => regions.get(key)?.parent !== e.target.value) }
              : { ...action, target: e.target.value })}>
              <option value="">{t('Выберите государство')}</option>
              {countries.filter(r => r.key !== source).map(r => <option key={r.key} value={r.key}>{r.name}</option>)}
            </select>
          </label>}
          {'name' in action && <div className="territory-founding">
            <label>{t('Новое государство')}
              <input required maxLength={60} pattern=".*\S.*" value={action.name} onChange={e => set({ ...action, name: e.target.value })} />
            </label>
            <label title={t('Цвет территории')}><input type="color" aria-label={t('Цвет территории')}
              value={action.color} onChange={e => set({ ...action, color: e.target.value })} /></label>
          </div>}
        </div>
        {'provinces' in action && (action.kind !== 'split' || source) && <div className="territory-provinces">
          <strong>{t('Провинции')}{action.kind === 'create' && ` · ${t('По желанию')}`}</strong>
          {!provinces.length && <small>{t('Нет доступных провинций на этот год.')}</small>}
          {provinces.map(r => <label key={r.key}>
            <input type="checkbox" checked={selected.includes(r.key)} onChange={e => set({ ...action,
              provinces: e.target.checked ? [...selected, r.key] : selected.filter(key => key !== r.key) })} />
            <span style={{ backgroundColor: regions.get(r.parent)?.color ?? r.color }} />{r.name}
            <small>{regions.get(r.parent)?.name ?? t('Без государства')}</small>
          </label>)}
        </div>}
        {missing && 'provinces' in action && <button type="button" onClick={() =>
          set({ ...action, provinces: selected.filter(key => provinces.some(r => r.key === key)) })}>{t('Снять выбор недоступных провинций')}</button>}
        {ready && <div className="territory-summary" aria-live="polite">{describe(action, regions)}</div>}
        <button type="button" className="territory-remove" onClick={() => onChange(actions.filter((_, index) => index !== i))}>
          {t('Убрать действие')}</button>
      </div>
    })}
    <button type="button" onClick={() => onChange([...actions, { mapId: actions.at(-1)?.mapId ?? maps[0].id,
      action: freshAction('transfer') }])}>＋ {t('Добавить действие')}</button>
  </fieldset>
}
