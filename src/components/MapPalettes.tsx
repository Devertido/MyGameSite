import { useLayoutEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { biomes, catalogGroups, emblems, stampCatalog, type Biome, type MapAsset, type Region } from '../domain/mapCatalog'
import { mountainTypes, type BuildingKind, type MapStyle, type MountainKind } from '../domain/cartographer'
import { drawShield } from './mapHeraldry'
import { drawFeature } from './mapSymbols'
import { SvgPen } from './mapVector'
import { prepareImage } from './prepareImage'
import './MapPalettes.css'

let metrics: CanvasRenderingContext2D | undefined
function iconPen(group: SVGGElement) {
  group.replaceChildren()
  metrics ??= document.createElement('canvas').getContext('2d')!
  return new SvgPen(group, metrics)
}

export function StampIcon({ kind, theme, stamp, assets, mountain }: {
  kind: BuildingKind | 'stamp' | 'mountain'; theme: MapStyle; stamp?: string; assets?: MapAsset[]; mountain?: MountainKind
}) {
  const ref = useRef<SVGGElement>(null)
  const uploaded = assets?.find(a => a.id === stamp)
  useLayoutEffect(() => {
    if (!ref.current) return
    drawFeature(iconPen(ref.current), { id: 0, kind, size: kind === 'mountain' ? 144 : 160, points: [80, 80], stamp, mountain }, theme)
  }, [kind, theme, stamp, mountain, uploaded])
  if (uploaded) return <img src={uploaded.src} alt="" draggable={false} />
  return <svg className="map-stamp-art" viewBox="0 0 160 160" strokeLinecap="round" strokeLinejoin="round"
    preserveAspectRatio={kind === 'bridge' ? 'xMidYMid slice' : 'xMidYMid meet'} aria-hidden="true"><g ref={ref} /></svg>
}

export function MountainPicker({ value, theme, select }: {
  value: MountainKind; theme: MapStyle; select: (id: MountainKind) => void
}) {
  return <div className="map-mountains" role="group" aria-label={t('Вид гор')}>
    {mountainTypes.map(([id, name]) => <button type="button" key={id}
      aria-pressed={id === value} onClick={() => select(id)}>
      <StampIcon kind="mountain" mountain={id} theme={theme} />{t(name)}
    </button>)}
  </div>
}

export function BiomePicker({ value, select }: { value?: Biome | ''; select: (id: Biome | '') => void }) {
  return <>
    <div className="map-biomes">
      {biomes.map(([key, name, color]) => <button key={key} type="button" aria-pressed={key === value}
        onClick={() => select(key)}><i style={{ backgroundColor: color }} />{t(name)}</button>)}
    </div>
    <button className="map-wide" type="button" onClick={() => select('')} aria-pressed={value === ''}>{t('Стереть биом')}</button>
    <p>{t('Проведите кистью по суше. Вода останется незакрашенной.')}</p>
  </>
}

export function LibraryPicker({ theme, assets = [], selected, choose, upload, report }: {
  theme: MapStyle; assets?: MapAsset[]; selected?: string; choose: (id: string) => void
  upload: (asset: MapAsset) => void; report: (reason: string) => void
}) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(selected?.startsWith('custom:') ? 'custom' : '')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const items = [...assets.map(a => ({ ...a, group: 'custom' })), ...stampCatalog]
    .filter(item => (!group || item.group === group) && t(item.name).toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="map-find">
      <input type="search" placeholder={t('Поиск объекта')} aria-label={t('Поиск объекта')} value={query}
        onChange={e => setQuery(e.target.value)} />
      <select aria-label={t('Категория объектов')} value={group} onChange={e => setGroup(e.target.value)}>
        <option value="">{t('Все')} · {stampCatalog.length + assets.length}</option>
        {catalogGroups.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
        <option value="custom">{t('Свои')} · {assets.length}</option>
      </select>
    </div>
    <div className="map-catalog">
      {items.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id}
        title={t(item.name)} onClick={() => choose(item.id)}>
        <StampIcon kind="stamp" theme={theme} stamp={item.id} assets={assets} />
        <span>{t(item.name)}</span>
      </button>)}
      {!items.length && <p>{t('Нет объектов')}</p>}
    </div>
    <input type="file" accept="image/png,image/webp,image/jpeg" ref={file} hidden onChange={async event => {
      const source = event.target.files?.[0]
      if (!source) return
      event.target.value = ''
      setBusy(true)
      try {
        const src = await prepareImage(source)
        const name = source.name.replace(/\.[^.]+$/, '').trim().slice(0, 120) || t('Изображение')
        const match = assets.find(a => a.src === src)
        if (match) choose(match.id)
        else upload({ id: 'custom:' + crypto.randomUUID(), name, src })
      } catch (e) { report(e instanceof Error ? e.message : t('Не удалось обработать изображение.')) }
      finally { setBusy(false) }
    }} />
    <button type="button" className="map-wide" disabled={busy} onClick={() => file.current?.click()}
      title={t('PNG, JPEG или WebP до 10 МБ. Изображение сохранится в этой карте.')}>
      ＋ {t('Загрузить изображение')}
    </button>
  </>
}

function Crest({ region }: { region: Region }) {
  const ref = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    drawShield(iconPen(ref.current!), region, 40, 40, 72)
  }, [region])
  return <svg className="map-crest" viewBox="0 0 80 80" aria-hidden="true"><g ref={ref} /></svg>
}

const colors = ['#ad4936', '#3579a5', '#428565', '#a376b1', '#d49c39', '#4e5699', '#b4597b', '#268586']
const heraldry = ['Звезда', 'Дерево', 'Корона', 'Солнце', 'Луна', 'Горы', 'Башня', 'Волны']
export function RegionPicker({ regions, value, outline, setOutline, select, update, retire }: {
  regions: Region[]; value?: string; outline: boolean; setOutline: (outline: boolean) => void
  select: (id: string) => void; update: (region: Region) => void; retire: (key: string) => void
}) {
  const countries = regions.filter(r => !r.parent)
  const fresh = (parent = ''): Region => ({ kind: 'region', key: crypto.randomUUID(), parent,
    color: colors[regions.length % colors.length], name: '', crest: emblems[regions.length % emblems.length] })
  const [draft, setDraft] = useState<Region | undefined>(() => regions.length ? undefined : fresh())
  const existing = draft && regions.some(r => r.key === draft.key)
  if (draft) return <form className="map-region-form" onSubmit={e => {
    e.preventDefault()
    if (draft.name.trim()) update({ ...draft, name: draft.name.trim() })
  }}>
    <label>{t(draft.parent ? 'Название провинции' : 'Название государства')}
      <input value={draft.name} required maxLength={60} onChange={e => setDraft({ ...draft, name: e.target.value })} />
    </label>
    {draft.parent && <label>{t('Государство')}
      <select value={draft.parent} onChange={e => setDraft({ ...draft, parent: e.target.value })}>
        {countries.map(r => <option value={r.key} key={r.key}>{r.name}</option>)}
      </select>
    </label>}
    <div className="map-color">{t('Цвет территории')}
      <input type="color" aria-label={t('Цвет территории')} value={draft.color} onChange={e => setDraft({ ...draft, color: e.target.value })} />
    </div>
    <div className="map-swatches">
      {colors.map(color => <button type="button" key={color} aria-label={color} style={{ backgroundColor: color }}
        aria-pressed={color === draft.color} onClick={() => setDraft({ ...draft, color })} />)}
    </div>
    <span>{t('Герб')}</span>
    <div className="map-crests">
      {emblems.map((crest,i) => <button type="button" key={crest} title={t(heraldry[i])} aria-label={t(heraldry[i])}
        aria-pressed={crest === draft.crest} onClick={() => setDraft({ ...draft, crest })}><Crest region={{ ...draft, crest }} /></button>)}
    </div>
    <button className="map-wide" disabled={!draft.name.trim()}>{t(existing ? 'Сохранить' : 'Создать и рисовать')}</button>
    {regions.length > 0 && <button type="button" onClick={() => setDraft(undefined)}>{t('Назад')}</button>}
    {existing && <button type="button" className="map-remove" onClick={() => {
      if (confirm(t('Удалить территорию вместе с её провинциями?'))) retire(draft.key)
    }}>{t('Удалить территорию')}</button>}
  </form>
  return <>
    <div className="map-modes">
      <button type="button" aria-pressed={!outline} onClick={() => setOutline(false)}>{t('Кисть')}</button>
      <button type="button" aria-pressed={outline} onClick={() => setOutline(true)}>{t('Контур')}</button>
    </div>
    <p>{t(outline ? 'Обведите территорию. При отпускании контур замкнётся.' : 'Выберите территорию и закрасьте её на карте.')}</p>
    <div className="map-region-list">
      {countries.flatMap(country => [country, ...regions.filter(r => r.parent === country.key)]).map(region =>
        <div key={region.key} className={region.parent ? 'map-province' : ''}>
          <button type="button" onClick={() => select(region.key)} aria-pressed={value === region.key}>
            <Crest region={region} />{region.name}
          </button>
          <button type="button" title={t('Изменить') + ' ' + region.name} aria-label={t('Изменить') + ' ' + region.name}
            onClick={() => setDraft(region)}>✎</button>
        </div>)}
    </div>
    <div className="map-modes">
      <button type="button" onClick={() => setDraft(fresh())}>＋ {t('Государство')}</button>
      <button type="button" onClick={() => setDraft(fresh(countries.find(c => c.key === value)?.key ?? countries[0].key))}>＋ {t('Провинция')}</button>
    </div>
    <button type="button" className="map-wide" aria-pressed={value === ''} onClick={() => select('')}>{t('Стереть территорию')}</button>
  </>
}
