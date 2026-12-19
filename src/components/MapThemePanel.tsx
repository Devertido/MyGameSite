import { useId, useState, type FormEvent } from 'react'
import type { Place } from '../domain/cartographer'
import { isProvince, type Region } from '../domain/mapCatalog'
import { applyRelation, mapThemes, pairId, relations, routeId,
  type MapAgreement, type MapTheme, type Relation, type RelationStatus } from '../domain/mapRelations'
import { countText, focusColor, unknownColor, type ThemeData } from '../domain/mapThemes'
import { t } from '../i18n'

type Props = {
  data: ThemeData
  theme: MapTheme
  regions: Region[]
  places: Place[]
  goods: string[]
  setFocus: (id: string) => void
  setFilter: (id: string) => void
  record: (edit: MapAgreement | Region) => boolean
  year?: number
}

function Swatch({ color }: { color: string }) {
  return <i className="map-theme-swatch" style={{ background: color }} />
}

export function MapThemePanel(props: Props) {
  const { data, theme, regions, setFilter, year } = props
  const list = theme === 'diplomacy' ? data.countries : regions
  const title = mapThemes.find(([key]) => key === theme)![1]
  return <section className="map-theme" aria-label={t(title)}>
    <h3>{t(title)}{year !== undefined && <small>{t('Год')} {year}</small>}</h3>
    {theme === 'diplomacy' ? <Diplomacy {...props} /> : theme === 'trade' ? <TradeRoutes {...props} /> : <>
      {theme !== 'population' && data.options.size > 0 && <label>{t('Показать на карте')}
        <select value={data.filter} onChange={e => setFilter(e.target.value)}>
          <option value="">{t('Все группы')}</option>
          {[...data.options].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
      <small>{t(theme === 'population' ? 'Сумма жителей отмеченных локаций. Чем темнее территория, тем больше жителей.'
        : theme === 'races' ? 'Цвет показывает самую многочисленную расу. Выберите расу, чтобы увидеть все места её проживания.'
        : theme === 'cultures' ? 'Учитываются связи культур с локациями, государствами и расами жителей.'
        : 'Учитываются связи религий с локациями и государствами.')}</small>
      {theme !== 'population' && !data.legend.size && <small>{t(theme === 'races'
        ? 'Укажите население в карточках локаций на карте.' : 'Добавьте связи в справочнике или назначьте группу территории.')}</small>}
      {theme === 'population' && !data.locationText.size && <small>{t('Укажите население в карточках локаций на карте.')}</small>}
      {data.legend.size > 0 && <div className="map-theme-list">
        {[...data.legend].map(([id, row]) => <div key={id}><Swatch color={row.color} />
          <span>{id === ':mixed' ? t(row.name) : row.name}</span>
          {row.count !== undefined && <b>{countText(row.count)}</b>}</div>)}
      </div>}
      {(theme === 'cultures' || theme === 'faiths') && !!regions.length && <Traditions {...props} />}
    </>}
    {theme !== 'trade' && !!list.length && <>
      <small className="map-theme-key"><Swatch color={unknownColor} />{t(data.filter ? 'Нет совпадений' : 'Нет данных')}</small>
      {theme !== 'diplomacy' && <details open={list.length <= 6}>
        <summary>{t('Территории')}</summary>
        <div className="map-theme-list">{list.map(region => <div key={region.key}>
          <Swatch color={data.overlay.colors.get(region.key)!} /><span>{region.name}</span>
          <b>{data.territoryText.get(region.key) ?? '—'}</b>
        </div>)}</div>
      </details>}
    </>}
  </section>
}

function Traditions({ data, regions, theme, record }: Props) {
  const [key, select] = useState('')
  const region = regions.find(r => r.key === key) ?? regions[0]
  const field = theme === 'cultures' ? 'cultureId' : 'faithId'
  return <details className="map-theme-editor" open={!data.legend.size}>
    <summary>{t('Назначить территории')}</summary>
    <label>{t('Государство или провинция')}<select value={region.key} onChange={e => select(e.target.value)}>
      {regions.map(r => <option key={r.key} value={r.key}>{isProvince(r) ? '↳ ' : ''}{r.name}</option>)}
    </select></label>
    <label>{t(theme === 'cultures' ? 'Основная культура' : 'Основная религия')}
      <select value={region[field] ?? ''} onChange={e => record({ ...region, [field]: e.target.value || undefined })}>
        <option value="">{t('По связям из карточек')}</option>
        {region[field] && !data.options.has(region[field]!) && <option value={region[field]} disabled>{t('Карточка удалена')}</option>}
        {data.traditions.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
    </label>
    {!data.traditions.length && <small>{t(theme === 'cultures' ? 'Создайте карточку «Культура».' : 'Создайте карточку «Религия».')}</small>}
  </details>
}

function Diplomacy({ data, setFocus, record }: Props) {
  const { countries, diplomacy, focus } = data
  const [target, select] = useState('')
  if (!focus || countries.length < 2) return <small>{t('Для дипломатии создайте два государства в разделе «Территории».')}</small>
  const others = countries.filter(r => r !== focus)
  const other = others.find(r => r.key === target) ?? others[0]
  const current = diplomacy.get(pairId(focus.key, other.key))
  return <>
    <small>{t('Выберите государство в списке или щёлкните по его территории на карте.')}</small>
    <label>{t('От лица государства')}
      <select value={focus.key} onChange={e => setFocus(e.target.value)}>
        {countries.map(r => <option key={r.key} value={r.key}>{r.name}</option>)}
      </select>
    </label>
    <div className="map-theme-list">
      <div><Swatch color={focusColor} /><span>{focus.name}</span></div>
      {others.map(r => <button type="button" key={r.key} aria-pressed={r === other} onClick={() => select(r.key)}>
        <Swatch color={data.overlay.colors.get(r.key)!} /><span>{r.name}</span>
        <b>{data.territoryText.get(r.key) ?? '—'}</b>
      </button>)}
    </div>
    <RelationEditor key={JSON.stringify([focus.key, other.key, current])} data={data} a={focus} b={other} current={current} record={record} />
  </>
}

function RelationEditor({ data, a, b, current, record }: Pick<Props, 'data' | 'record'> & { a: Region; b: Region; current?: Relation }) {
  const [error, warn] = useState('')
  const [status, setStatus] = useState<RelationStatus | 'lord' | ''>(current?.status === 'vassal' && current.from === a.key ? 'lord' : current?.status ?? '')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!status) return
    const score = String(new FormData(e.currentTarget).get('score'))
    const relation: Relation = { kind: 'relation', from: status === 'vassal' ? b.key : a.key,
      to: status === 'vassal' ? a.key : b.key, status: status === 'lord' ? 'vassal' : status,
      score: score ? Number(score) : undefined }
    if (!applyRelation(new Map(data.diplomacy), relation, new Map(data.countries.map(c => [c.key, c])))) {
      warn('У вассала может быть только один сюзерен. Подчинение по кругу невозможно.')
      return
    }
    warn('')
    record(relation)
  }
  return <form className="map-theme-editor" onSubmit={submit}>
    <strong>{a.name} ↔ {b.name}</strong>
    <label>{t('Отношения')}<select required value={status} onChange={e => { setStatus(e.target.value as typeof status); warn('') }}>
      <option value="" disabled>{t('Выберите отношения')}</option>
      {relations.map(([key, name]) => <option key={key} value={key}>{key === 'vassal' ? t('Вассал') + ' · ' + b.name : t(name)}</option>)}
      <option value="lord">{t('Вассал')} · {a.name}</option>
    </select></label>
    {(status === 'lord' || status === 'vassal') && <small>{t('Сюзерен')} · {status === 'lord' ? b.name : a.name}</small>}
    <label>{t('Отношение от −100 до +100')}
      <input name="score" type="number" step="1" min="-100" max="100" placeholder={t('Не указано')} defaultValue={current?.score} />
    </label>
    {error && <small role="alert">{t(error)}</small>}
    <button className="map-theme-apply" type="submit" disabled={!status}>{t('Сохранить отношения')}</button>
    {current && <button type="button" className="map-theme-remove" onClick={() => record({ kind: 'relation', from: a.key, to: b.key, status: null })}>
      {t('Убрать связь')}</button>}
  </form>
}

function TradeRoutes({ data, places, goods, record, setFilter }: Props) {
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const from = places.find(p => p.key === start) ?? places[0]
  const to = places.find(p => p.key === end && p !== from) ?? places.find(p => p !== from)
  const current = from && to && data.routes.get(routeId(from.key, to.key))
  const suggestions = useId()
  const exported = data.siteData.get(from?.key)?.trade?.exports ?? []
  const imports = data.siteData.get(to?.key ?? '')?.trade?.imports ?? []
  const matches = exported.filter(name => imports.some(entry => name.toLocaleLowerCase() === entry.toLocaleLowerCase()))
  const [error, warn] = useState(false)
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!to) return
    const names = String(new FormData(e.currentTarget).get('goods')).split(/[,;\n]/).map(s => s.trim()).filter(Boolean)
    warn(!names.length)
    if (names.length && record({ kind: 'tradeRoute', from: from.key, to: to.key, goods: [...new Set(names)] })) setFilter('')
  }
  return <>
    {!!data.goods.size && <label>{t('Фильтр по товару')}<select value={data.filter} onChange={e => setFilter(e.target.value)}>
      <option value="">{t('Все товары')}</option>
      {[...data.goods].map(name => <option key={name}>{name}</option>)}
    </select></label>}
    {Array.from(data.routes.entries()).map(([id, route]) => {
      if (data.filter && !route.goods?.includes(data.filter)) return null
      const a = data.byPlace.get(route.from), b = data.byPlace.get(route.to)
      return <div key={id} className="map-trade-item">
        <button type="button" disabled={!a || !b} aria-pressed={route === current} onClick={() => {
          if (a && b) { setStart(a.key); setEnd(b.key) }
        }}><span>{a?.name ?? '—'} → {b?.name ?? '—'}</span><small>{route.goods?.join(', ')}</small></button>
        <button type="button" className="map-theme-remove" aria-label={t('Удалить путь') + ' · ' + (a?.name ?? '—') + ' → ' + (b?.name ?? '—')}
          title={t('Удалить путь')} onClick={() => record({ ...route, goods: null })}>×</button>
      </div>
    })}
    {!from || !to ? <small>{t('Разместите на карте хотя бы две локации.')}</small> :
      <form className="map-theme-editor" onSubmit={save}>
        <label>{t('Откуда')}<select value={from.key} onChange={e => setStart(e.target.value)}>
          {places.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
        </select></label>
        <button type="button" className="map-trade-swap" title={t('Поменять местами')} aria-label={t('Поменять местами')}
          onClick={() => { setStart(to.key); setEnd(from.key) }}>⇅</button>
        <label>{t('Куда')}<select value={to.key} onChange={e => setEnd(e.target.value)}>
          {places.filter(p => p !== from).map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
        </select></label>
        <label>{t('Товары через запятую')}<input name="goods" list={suggestions} required key={JSON.stringify([from.key, to.key, current])}
          defaultValue={(current?.goods ?? matches).join(', ')} onChange={() => warn(false)} /></label>
        <datalist id={suggestions}>{[...new Set([...matches, ...exported, ...imports, ...goods])].map(name => <option key={name} value={name} />)}</datalist>
        {!!matches.length && <small>{t('Совпадают экспорт и импорт')} · {matches.join(', ')}</small>}
        {error && <small role="alert">{t('Укажите товар.')}</small>}
        <button className="map-theme-apply" type="submit">{t(current ? 'Обновить путь' : 'Добавить путь')}</button>
      </form>}
  </>
}
