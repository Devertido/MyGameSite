import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { roofByStamp, stampById, towerRoofs, towers, towerStamp, type TowerRoof } from '../domain/mapCatalog'
import { biomes, catalogGroups, emblems, isProvince, planHouse, stampCatalog, type Biome, type MapAsset, type Region, type RegionFill } from '../domain/mapCatalog'
import { buildingTools, isBuilding, mountainTypes, type BuildingKind, type MapStyle, type MountainKind } from '../domain/cartographer'
import { drawShield, type RegionBox } from './mapHeraldry'
import type { ReferenceCard } from '../domain/referenceCards'
import { BannerImage } from './BannerImage'
import { linkBanner } from './useMapEmblems'
import { readTrade } from '../domain/trade'
import { TradeFields } from './TradeGoods'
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

export function LibraryPicker({ theme, plan, assets = [], selected, choose, recolor = choose, chooseBuilding, upload, report }: {
  theme: MapStyle; assets?: MapAsset[]; selected?: string; choose: (id: string) => void
  recolor?: (id: string) => void
  plan?: boolean
  chooseBuilding?: (id: BuildingKind) => void
  upload?: (asset: MapAsset) => void; report?: (reason: string) => void
}) {
  const [query, setQuery] = useState('')
  const current = stampById.get(selected ?? '')
  const [lastRoof, setLastRoof] = useState(towerRoofs[0])
  const selectedRoof = roofByStamp.get(selected ?? '')
  const roof = selectedRoof ?? lastRoof
  function paintRoof(next: TowerRoof) {
    setLastRoof(next)
    if (current && selectedRoof && next !== selectedRoof) recolor(towerStamp(current.index, next))
  }
  const [group, setGroup] = useState(selected?.startsWith('custom:') ? 'custom' :
    chooseBuilding && selected && isBuilding(selected) ? 'buildings' : current?.group === 'tower' ? 'tower' : '')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const buildings = chooseBuilding ? buildingTools.map(([id, name]) => ({ id, name, group: 'buildings' })) : []
  const catalog = plan ? [planHouse, ...stampCatalog] : stampCatalog
  const choices = catalog.map(item => item.group === 'tower' ? { ...item, id: towerStamp(item.index, roof) } : item)
  const items = [...assets.map(a => ({ ...a, group: 'custom' })), ...choices, ...buildings]
    .filter(item => (!group || item.group === group) && t(item.name).toLowerCase().includes(query.trim().toLowerCase()))
  const towerAt = (i: number) => items[i]?.group === 'tower' ? towers[stampById.get(items[i].id)!.index] : undefined
  const showRoofs = group === 'tower' || (!group && (current?.group === 'tower' || query && items.some(i => i.group === 'tower')))
  return <>
    <div className="map-find">
      <input type="search" placeholder={t('Поиск объекта')} aria-label={t('Поиск объекта')} value={query}
        onChange={e => setQuery(e.target.value)} />
      <select aria-label={t('Категория объектов')} value={group} onChange={e => setGroup(e.target.value)}>
        <option value="">{t('Все')} · {catalog.length + assets.length + buildings.length}</option>
        {chooseBuilding && <option value="buildings">{t('Постройки')}</option>}
        {catalogGroups.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
        <option value="custom">{t('Свои')} · {assets.length}</option>
      </select>
    </div>
    {showRoofs &&
      <div className="map-roof-colors" role="group" aria-label={t('Цвет крыши')}>
        <span>{t('Цвет крыши')}</span>
        {towerRoofs.map(r => <button key={r.key} type="button" title={t(r.name)} aria-label={t(r.name)}
          aria-pressed={r === roof} onClick={() => paintRoof(r)} style={{ backgroundColor: r.color }}>
          {r === roof && '✓'}
        </button>)}
      </div>}
    <div className="map-catalog">
      {items.map((item, i) => {
        const tower = towerAt(i), prev = towerAt(i - 1)
        const heading = tower && (prev?.engraved !== tower.engraved || prev?.covered !== tower.covered)
        return <Fragment key={item.id}>
          {heading && <strong>{t(tower.engraved ? 'Гравюра' : 'Миниатюра')} · {t(tower.covered ? 'С крышей' : 'Без крыши')}</strong>}
          <button type="button" aria-pressed={selected === item.id} aria-label={t(item.name)}
            title={t(item.name)} onClick={() => chooseBuilding && isBuilding(item.id) ? chooseBuilding(item.id) : choose(item.id)}>
            <StampIcon kind={isBuilding(item.id) ? item.id : 'stamp'} theme={theme} stamp={item.id} assets={assets} />
            <span>{tower ? t(tower.round ? 'Круглая' : 'Квадратная') + ' ' + t(tower.wood ? 'деревянная' : 'каменная') : t(item.name)}</span>
          </button>
        </Fragment>
      })}
      {!items.length && <p>{t('Нет объектов')}</p>}
    </div>
    {upload && report && <><input type="file" accept="image/png,image/webp,image/jpeg" ref={file} hidden onChange={async event => {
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
    </button></>}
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
function CardEmblem({ card }: { card: ReferenceCard }) {
  return card.banner ? <BannerImage className="map-crest" banner={card.banner} alt={card.title} />
    : card.image ? <img className="map-crest" src={card.image} alt={card.title} /> : null
}

export function RegionPicker({ regions, value, outline, setOutline, select, update, retire, organizations, goods, edit, labels, extent, fill, startFill, preview }: {
  goods: string[]
  preview: (draft?: Region) => void
  fill?: RegionFill; startFill: (value: RegionFill) => void
  organizations: ReferenceCard[]; edit?: Region; labels: RegionBox[]; extent: number
  regions: Region[]; value?: string; outline: boolean; setOutline: (outline: boolean) => void
  select: (id: string) => void; update: (region: Region) => void; retire: (key: string) => void
}) {
  const countries = regions.filter(r => !isProvince(r))
  const selectedCountry = countries.find(r => r.key === value)
  const fresh = (province = false): Region => ({ kind: 'region', key: crypto.randomUUID(),
    parent: province ? selectedCountry?.key ?? '' : '',
    ...(province && { province: true, showShield: false }),
    color: province && selectedCountry ? selectedCountry.color : colors[regions.length % colors.length],
    name: '', crest: emblems[regions.length % emblems.length] })
  const [draft, setDraft] = useState<Region | undefined>(edit)
  const [filling, setFilling] = useState(!!fill)
  const [paint, setPaint] = useState<RegionFill>(fill ?? { color: colors[0] })
  const existing = draft && regions.some(r => r.key === draft.key)
  useLayoutEffect(() => {
    if (!draft || !existing) return
    preview(linkBanner(draft, organizations))
    return () => preview(undefined)
  }, [draft, existing, preview, organizations])
  const linked = draft && linkBanner(draft, organizations)
  const organization = organizations.find(card => card.id === linked?.organization)
  const artwork = organization && (organization.image || organization.banner)
  const box = labels.find(box => box.region.key === draft?.key)
  const angle = draft?.labelAngle ?? Math.round((box?.angle ?? 0) * 180 / Math.PI)
  const bend = draft?.labelBend ?? (box ? Math.round(100 * box.bend / box.width) : 0)
  const size = draft?.fontSize ?? Math.round(box?.size ??
    extent * (draft && isProvince(draft) ? .023 : .031))
  if (draft) return <form className="map-region-form" onSubmit={e => {
    e.preventDefault()
    if (!existing && isProvince(draft)) setOutline(true)
    if (draft.name.trim()) update(linkBanner({ ...draft, name: draft.name.trim(), trade: readTrade(new FormData(e.currentTarget)) }, organizations))
  }}>
    <label>{t(isProvince(draft) ? 'Название провинции' : 'Название государства')}
      <input value={draft.name} required maxLength={60} onChange={e => setDraft({ ...draft, name: e.target.value })} />
    </label>
    {isProvince(draft) && <label>{t('Государство')}
      <select value={draft.parent} onChange={e => {
        const parent = e.target.value
        const owner = countries.find(r => r.key === parent)
        const inherit = !existing || countries.find(r => r.key === draft.parent)?.color === draft.color
        setDraft({ ...draft, province: true, parent, color: owner && inherit ? owner.color : draft.color })
      }}>
        <option value="">{t('Без государства')}</option>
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
    <div className="map-color">
      <span>{t('Размер текста')} · {size} {t('пкс')}</span>
      <button type="button" aria-pressed={!draft.fontSize}
        onClick={() => setDraft({ ...draft, fontSize: undefined })}>{t('Авто')}</button>
    </div>
    <input type="range" aria-label={t('Размер текста')} min={4} max={Math.floor(extent / 10)} value={size}
      onChange={e => setDraft({ ...draft, fontSize: e.target.valueAsNumber })} />
    <div className="map-modes">
      <button type="button" aria-pressed={draft.labelAngle === undefined && draft.labelBend === undefined}
        onClick={() => setDraft({ ...draft, labelAngle: undefined, labelBend: undefined, labelSpan: undefined })}>{t('Вдоль территории')}</button>
      <button type="button" aria-pressed={draft.labelAngle === 0 && draft.labelBend === 0}
        onClick={() => setDraft({ ...draft, labelAngle: 0, labelBend: 0 })}>{t('По горизонтали')}</button>
    </div>
    <label>{t('Наклон')} · {angle}°
      <input type="range" aria-label={t('Наклон')} min="-90" max="90" value={angle}
        onChange={e => setDraft({ ...draft, labelAngle: e.target.valueAsNumber })} /></label>
    <label>{t('Изгиб')} · {bend}%
      <input type="range" aria-label={t('Изгиб')} min="-35" max="35" value={bend}
        onChange={e => setDraft({ ...draft, labelBend: e.target.valueAsNumber })} /></label>
    <label>{t('Длина надписи')} · {draft.labelSpan ?? 82}%
      <input type="range" aria-label={t('Длина надписи')} min="10" max="100" value={draft.labelSpan ?? 82}
        onChange={e => setDraft({ ...draft, labelSpan: e.target.valueAsNumber })} /></label>
    <label className="map-shield-toggle">
      <input type="checkbox" checked={draft.showShield !== false}
        onChange={e => setDraft({ ...draft, showShield: e.target.checked })} />{t('Значок над названием')}
    </label>
    <label>{t('Государство или фракция')}
      <select value={linked?.organization ?? ''} onChange={e => {
        const card = organizations.find(item => item.id === e.target.value)
        setDraft({ ...draft, organization: card?.id, localCrest: !card,
          name: draft.name.trim() || !card ? draft.name : card.title.slice(0, 60) })
      }}>
        <option value="">{t('Обычный щит')}</option>
        {draft.organization && !organization && <option value={draft.organization}>{t('Карточка не найдена.')}</option>}
        {organizations.map(card => <option key={card.id} value={card.id}>{card.title}</option>)}
      </select>
    </label>
    {organization && !artwork && <p>{t('Добавьте эмблему или знамя в карточку государства.')}</p>}
    {draft.showShield !== false && (artwork ? <div className="map-card-emblem">
      <CardEmblem card={organization} />{organization.title}
    </div> : <div className="map-crests">
      {emblems.map((crest,i) => <button type="button" key={crest} title={t(heraldry[i])} aria-label={t(heraldry[i])}
        aria-pressed={crest === draft.crest} onClick={() => setDraft({ ...draft, crest })}><Crest region={{ ...draft, crest }} /></button>)}
    </div>)}
    <details><summary>{t('Товары')}</summary>
      <TradeFields initial={draft.trade} options={goods} />
    </details>
    <button className="map-wide" disabled={!draft.name.trim()}>{t(existing ? 'Сохранить' : 'Создать и рисовать')}</button>
    <button type="button" onClick={() => setDraft(undefined)}>{t('Назад')}</button>
    {existing && <button type="button" className="map-remove" onClick={() => {
      if (confirm(t('Удалить территорию вместе с её провинциями?'))) retire(draft.key)
    }}>{t('Удалить территорию')}</button>}
  </form>
  return <>
    <div className="map-modes map-territory-tools">
      <button type="button" aria-pressed={!filling && !outline} onClick={() => { setFilling(false); setOutline(false) }}>{t('Кисть')}</button>
      <button type="button" aria-pressed={!filling && outline} onClick={() => { setFilling(false); setOutline(true) }}>{t('Контур')}</button>
      <button type="button" aria-pressed={filling} onClick={() => setFilling(true)}>{t('Заливка')}</button>
    </div>
    {filling ? <div className="map-region-form">
      <label>{t('Заливка')}
        <select value={paint.owner ?? ''} onChange={e => {
          const country = countries.find(item => item.key === e.target.value)
          setPaint({ color: country?.color ?? paint.color, owner: country?.key })
        }}>
          <option value="">{t('Только цвет')}</option>
          {countries.map(country => <option key={country.key} value={country.key}>{t('Передать')} · {country.name}</option>)}
        </select>
      </label>
      {!paint.owner && <>
        <div className="map-color">{t('Цвет заливки')}
          <input type="color" aria-label={t('Цвет заливки')} value={paint.color} onChange={e => setPaint({ color: e.target.value })} />
        </div>
        <div className="map-swatches">
          {colors.map(color => <button type="button" key={color} aria-label={color} style={{ backgroundColor: color }}
            aria-pressed={color === paint.color} onClick={() => setPaint({ color })} />)}
        </div>
      </>}
      <p>{t(paint.owner ? 'Нажмите на провинцию, чтобы передать её государству.' : 'Нажмите внутри территории, чтобы залить её целиком.')}</p>
      <button className="map-wide" type="button" disabled={!regions.length} onClick={() => startFill(paint)}>{t('Заливать на карте')}</button>
    </div> : <>
    <p>{t(!regions.length ? 'Создайте государство или провинцию.' : outline ? 'Обведите территорию. При отпускании контур замкнётся.' : 'Выберите территорию и закрасьте её на карте.')}</p>
    <div className="map-region-list">
      {regions.filter(r => !r.parent).flatMap(country => [country, ...regions.filter(r => r.parent === country.key)]).map(region =>
        <div key={region.key} className={isProvince(region) ? 'map-province' : ''}>
          <button type="button" onClick={() => select(region.key)} aria-pressed={value === region.key}>
            {region.showShield !== false ? <RegionCrest region={region} cards={organizations} /> :
              <i className="map-region-swatch" style={{ backgroundColor: region.color }} />}{region.name}
          </button>
          <button type="button" title={t('Изменить') + ' ' + region.name} aria-label={t('Изменить') + ' ' + region.name}
            onClick={() => setDraft(region)}>✎</button>
        </div>)}
    </div>
    </>}
    <div className="map-modes">
      <button type="button" onClick={() => setDraft(fresh())}>＋ {t('Государство')}</button>
      <button type="button" onClick={() => setDraft(fresh(true))}>＋ {t('Провинция')}</button>
    </div>
    {!filling && regions.length > 0 && <button type="button" className="map-wide" aria-pressed={value === ''} onClick={() => select('')}>{t('Стереть территорию')}</button>}
  </>
}

function RegionCrest({ region, cards }: { region: Region; cards: ReferenceCard[] }) {
  const owner = cards.find(card => card.id === region.organization)
  return owner && (owner.image || owner.banner) ? <CardEmblem card={owner} /> : <Crest region={region} />
}
