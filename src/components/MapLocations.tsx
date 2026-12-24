import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { Place, PlacePart, WorldMap } from '../domain/cartographer'
import { stampById } from '../domain/mapCatalog'
import type { ReferenceCard } from '../domain/referenceCards'
import { t } from '../i18n'
import { LibraryPicker, StampIcon } from './MapPalettes'
import { LocationNameField } from './LocationNameField'
import { locationPin } from './mapArt'
import { drawPlaces } from './mapSurface'
import { fitPart, maxPlaceSize, minPlaceSize, placeCenterY, placeSize } from '../domain/mapPlaces'
import { SvgPen } from './mapVector'

function LocationPinIcon() {
  return <svg aria-hidden="true" className="map-pin-icon" viewBox="0 0 100 100">
    {locationPin.map(({ d, fill }) => <path key={d} d={d} fill={fill} />)}
  </svg>
}

function IconBuilder({ map, parts, update }: { map: WorldMap; parts: PlacePart[]; update: (parts: PlacePart[]) => void }) {
  const [index, select] = useState(Math.max(0, parts.length - 1))
  const drag = useRef<{ x: number; y: number; part: PlacePart } | null>(null)
  const picked = parts[index]
  const title = (part: PlacePart) => map.assets?.find(item => item.id === part.stamp)?.name ?? t(stampById.get(part.stamp)?.name ?? 'Объект')
  function edit(next: PlacePart) {
    update(parts.map((part, i) => i === index ? fitPart(next) : part))
  }
  function reorder(delta: number) {
    const next = parts.slice()
    next.splice(index, 1)
    next.splice(index + delta, 0, picked)
    select(index + delta)
    update(next)
  }
  return <>
    <div className="map-icon-builder">
      <div className="map-icon-stage">
        {parts.map((part, i) => <button type="button" key={i} aria-label={title(part)} aria-pressed={index === i}
          style={{ width: part.size + '%', left: part.x + '%', top: part.y + '%' }}
          onClick={() => select(i)} onPointerDown={e => {
            select(i)
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, part }
          }} onPointerMove={e => {
            const start = drag.current
            if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return
            const factor = 100 / e.currentTarget.parentElement!.clientWidth
            edit({ ...start.part, x: start.part.x + (e.clientX - start.x) * factor, y: start.part.y + (e.clientY - start.y) * factor })
          }} onLostPointerCapture={() => { drag.current = null }}
          onKeyDown={e => {
            if (!e.key.startsWith('Arrow')) return
            e.preventDefault()
            select(i)
            const x = part.x + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
            const y = part.y + Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
            update(parts.map((p, j) => i === j ? fitPart({ ...part, x, y }) : p))
          }}>
          <StampIcon kind="stamp" theme={map.style} stamp={part.stamp} assets={map.assets} />
        </button>)}
      </div>
      {picked ? <div className="map-icon-controls">
        <select aria-label={t('Детали значка')} value={index} onChange={e => select(Number(e.target.value))}>
          {parts.map((p, i) => <option value={i} key={i}>{i + 1} · {title(p)}</option>)}
        </select>
        <label>{t('Размер детали')} · {picked.size}%
          <input aria-label={t('Размер детали')} type="range" min="8" max="100" value={picked.size}
            onChange={e => edit({ ...picked, size: e.target.valueAsNumber })} /></label>
        <div className="map-modes">
          <button type="button" disabled={!index} onClick={() => reorder(-1)}>{t('Ниже')}</button>
          <button type="button" disabled={index === parts.length - 1} onClick={() => reorder(1)}>{t('Выше')}</button>
        </div>
        <button type="button" onClick={() => {
          update(parts.filter((_, i) => i !== index))
          select(Math.max(0, index - 1))
        }}>{t('Убрать деталь')}</button>
      </div> : <p>{t('Выберите объекты в библиотеке и перетащите их внутри значка.')}</p>}
    </div>
    <LibraryPicker theme={map.style} assets={map.assets} selected={picked?.stamp}
      recolor={stamp => edit({ ...picked, stamp })}
      choose={stamp => {
        select(parts.length)
        update([...parts, { stamp, x: parts.length ? 68 : 50, y: parts.length ? 65 : 50, size: parts.length ? 42 : 78 }])
      }} />
  </>
}

export type IconDraft = Pick<Place, 'stamp' | 'parts' | 'size'>

export function LocationPicker({ map, cards, existing, apply, preview }: {
  map: WorldMap; cards: ReferenceCard[]; existing?: Place; apply: (place: Place) => void
  preview: (draft?: IconDraft) => void
}) {
  const linked = cards.find(card => card.id === existing?.key)
  const [key, setKey] = useState('')
  const [customName, setCustomName] = useState(existing?.name ?? '')
  const [stamp, setStamp] = useState(existing?.stamp)
  const [building, setBuilding] = useState(!!existing?.parts)
  const [parts, setParts] = useState<PlacePart[]>(existing?.parts ?? [])
  const [size, setSize] = useState(placeSize(map, existing))
  const editing = !!existing
  useLayoutEffect(() => {
    if (!editing) return
    preview({ size, stamp: building ? undefined : stamp, parts: building && parts.length ? parts : undefined })
    return () => preview(undefined)
  }, [editing, building, stamp, parts, size, preview])
  const name = linked?.title ?? (key ? cards.find(card => card.id === key)?.title : customName.trim())
  const submit = () => name && apply({ kind: 'place', key: key || existing?.key || 'map-location:' + crypto.randomUUID(),
    name, ...(building ? { parts } : { stamp }), size, x: existing?.x ?? 0, y: existing?.y ?? 0 })
  return <>
    {linked ? <p>{t('Карточка локации')} · {linked.title}</p> :
      <LocationNameField initial={existing?.name} suggestions={cards.map(card => ({
        id: card.id, title: card.title, detail: t(String(card.facts?.[0]?.[1] || 'Локация')),
      }))} onChange={(value, id) => { setCustomName(value); setKey(id) }} />}
    <div className="map-pin-options">
      <button type="button" aria-pressed={!building && !stamp} onClick={() => { setBuilding(false); setStamp(undefined) }}>
        <LocationPinIcon />{t('Красная метка')}
      </button>
      <label>{t('Размер объекта')} · {size} {t('пкс')}
        <input type="range" aria-label={t('Размер объекта')} min={minPlaceSize} max={maxPlaceSize(map)} value={size}
          onChange={e => setSize(e.target.valueAsNumber)} />
      </label>
    </div>
    <div className="map-modes">
      <button type="button" aria-pressed={!building} onClick={() => setBuilding(false)}>{t('Готовый значок')}</button>
      <button type="button" aria-pressed={building} onClick={() => {
        if (!parts.length && stamp) setParts([{ stamp, x: 50, y: 50, size: 78 }])
        setBuilding(true)
      }}>{t('Конструктор')}</button>
    </div>
    <button className="map-wide" type="button" disabled={!name || (building && !parts.length)} onClick={submit}>
      {t(existing ? 'Сохранить' : 'Разместить на карте')}
    </button>
    {building ? <IconBuilder map={map} parts={parts} update={setParts} />
      : <LibraryPicker theme={map.style} assets={map.assets} selected={stamp} choose={setStamp} />}
  </>
}

// Use the same vector drawing and label placement as export. Keep the accessible
// button for keyboard, drag, tooltip and double-click interaction.
export const LocationIcon = memo(function LocationIcon({ map, place, metrics }: {
  map: WorldMap; place: Place; metrics: CanvasRenderingContext2D
}) {
  const ref = useRef<SVGGElement>(null)
  const size = placeSize(map, place)
  useLayoutEffect(() => {
    const group = ref.current!
    group.replaceChildren()
    drawPlaces(new SvgPen(group, metrics, map.assets), map, [place])
  }, [place, map, metrics])
  return <svg className="map-location-icon" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round"
    viewBox={[place.x - size / 2, placeCenterY(place, size) - size / 2, size, size].join(' ')}>
    <g ref={ref} />
  </svg>
})
