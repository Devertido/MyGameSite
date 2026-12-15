import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { appendEdit, buildingTools, clamp, featureBounds, featureLayer, featureTools, hitFeature, isBuilding,
  isFeatureTool, map8kSize, mapFeatures, mapLayers, mapPlaces, mapPoint, mapStyles, moveFeature, placeBuilding,
  type BrushStroke, type BuildingKind, type FeatureStroke, type MapFeature,
  type MapPoint, type MapSize, type MapStyle, type Place, type WorldMap } from '../domain/cartographer'
import type { ReferenceCard } from '../domain/referenceCards'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { WikiCardPreview } from './WikiCardPreview'
import { drawStroke, mapPng, mapTexture, palettes, renderTerrain } from './mapSurface'
import { drawFeature } from './mapSymbols'
import './Cartographer.css'

const icons = {
  select: 'M4 3l16 9-7 1.5L10 21Z',
  land: 'M2 16l5-6 4 1 5-7 6 12ZM2 20q2 2 5 0t5 0 5 0 5 0',
  mountain: 'M2 19 10 5l4 7 3-5 5 12Zm5-9 3 2 2-2m2 2 2 4',
  forest: 'M8 3l-5 8h2l-4 6h14l-4-6h2ZM8 17v4m7-12 2-5 4 7h-2l4 6h-6m1 0v4',
  road: 'M8 3 2 21M16 3l6 18M12 3v3m0 4v3m0 4v4',
  river: 'M17 2Q-2 8 13 12T5 22M21 3Q6 8 17 11T12 22',
  structures: 'M2 21h20M4 21V9h6v12M3 9l4-7 4 7M14 21V9h6v12M13 9l4-7 4 7M10 13h4M7 12v2m10-2v2',
  city: 'M2 21h20M3 21V11l4-4 4 4v10M10 10V6l3-4 3 4v5M14 21V11l3-3 4 3v10M7 21v-5m10-2v2',
  village: 'M2 11l7-7 7 7M4 9v12h10V9M8 21v-6h3v6M14 10l3-3 5 5m-2-2v9h-6',
  castle: 'M3 21V4h3v3h3V4h2v6h2V4h2v3h3V4h3v17ZM9 21v-5a3 3 0 0 1 6 0v5M6 11v2m12-2v2',
  ruins: 'M2 21h20M4 21V8l5-4 1 3 4-2 5 2v5M8 21v-7a4 4 0 0 1 8 0v2l4-1v6M14 5l-2 3',
  bridge: 'M2 9q10-8 20 0M3 18v-6q9-7 18 0v6M2 19q2 2 5 0t5 0 5 0 5 0M6 7v3m6-5v3m6-1v3',
  rotate: 'M20 4v6h-6m6 0a8.5 8.5 0 1 0 0 5',
  water: 'M2 6q2 3 5 0t5 0 5 0 5 0M2 12q2 3 5 0t5 0 5 0 5 0M2 18q2 3 5 0t5 0 5 0 5 0',
  undo: 'M9 5 3 11l6 6M3 11h10q8 0 8 8',
  redo: 'm15 5 6 6-6 6m6-6H11q-8 0-8 8',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6M3 15v6h6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  layers: 'm2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  eye: 'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hidden: 'M3 3l18 18M5 8l-3 4q6 9 15 6M9 5q7-2 13 7l-2 3',
  locked: 'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0v4m-4 4v3',
  unlocked: 'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0m-4 8v3',
  check: 'm4 12 5 5L21 5',
}
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

const tools = [['select', 'Выбор'], ['hand', 'Перемещение'], ['land', 'Суша'], ['water', 'Вода'], ...featureTools] as const
type Tool = typeof tools[number][0]
const lineTool = (kind: Tool) => kind === 'road' || kind === 'river'
const toolName = (kind: Tool) => t(tools.find(([id]) => id === kind)![1])
const bridgeHint = 'Нажмите, чтобы поставить мост, или проведите от берега до берега.'
const fit = { zoom: 1, x: .5, y: .5 }

function BuildingIcon({ kind, theme }: { kind: BuildingKind; theme: MapStyle }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.clearRect(0, 0, 160, 160)
    drawFeature(ctx, { id: 0, kind, size: 160, points: [80, 80] }, theme)
  }, [kind, theme])
  return <canvas ref={ref} width={160} height={160} aria-hidden="true" />
}

// Symbol and pin changes leave the expensive background and its coastline untouched.
function sameTerrain(a: WorldMap, b: WorldMap) {
  if (a.width !== b.width || a.height !== b.height || a.style !== b.style ||
    a.layers.land !== b.layers.land || a.layers.ocean !== b.layers.ocean ||
    a.layers.grid !== b.layers.grid || a.layers.coast !== b.layers.coast) return false
  const terrain = (map: WorldMap, i: number) => {
    if (i >= map.cursor) return
    const edit = map.edits[i]
    if (edit.kind === 'land' || edit.kind === 'water' || edit.kind === 'islands') return edit
  }
  for (let i = 0; i < Math.max(a.cursor, b.cursor); i++) {
    if (terrain(a, i) !== terrain(b, i)) return false
  }
  return true
}

async function preparePng(map: WorldMap, places: Place[], size: MapSize) {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    return mapPng(document.createElement('canvas'), map, places, size)
  }
  const worker = new Worker(new URL('./mapExport.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Blob>((resolve, reject) => {
      worker.onmessage = event => event.data instanceof Blob ? resolve(event.data) : reject()
      worker.onerror = worker.onmessageerror = reject
      worker.postMessage({ map, places, size })
    })
  } finally { worker.terminate() }
}

type Gesture = { pointer: number; start: MapPoint } & (
  | { kind: 'pan'; left: number; top: number }
  | { kind: 'paint'; stroke: BrushStroke | FeatureStroke; from?: Place }
  | { kind: 'building'; building: BuildingKind; size: number; anchor: MapPoint }
  | { kind: 'drag'; feature: MapFeature; anchor: MapPoint }
  | { kind: 'move'; place: Place }
)

export default function Cartographer({ map, locations, dragType, onSave, onOpen }: {
  map: WorldMap; locations: ReferenceCard[]; dragType: string
  onSave: (next: WorldMap) => void; onOpen: (key: string) => void
}) {
  const root = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLCanvasElement>(null)
  const previousTerrain = useRef<WorldMap | undefined>(undefined)
  const symbols = useRef<HTMLCanvasElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const navigator = useRef<HTMLCanvasElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [tool, setTool] = useState<Tool>('land')
  const [palette, setPalette] = useState(false)
  const [placing, setPlacing] = useState<FeatureStroke>()
  const short = Math.min(map.width, map.height)
  const [sizes, setSizes] = useState(() => ({
    terrain: Math.round(short / 9), mountain: Math.round(short * .095), forest: Math.round(short * .088),
    road: Math.max(3, Math.round(short * .009)), river: Math.max(3, Math.round(short * .011)),
    city: Math.round(short * .104), village: Math.round(short * .077), castle: Math.round(short * .098),
    ruins: Math.round(short * .073), bridge: Math.round(short * .056),
  }))
  const [featureId, setFeatureId] = useState<number>()
  const [dragged, setDragged] = useState<MapFeature>()
  const [point, setPoint] = useState<MapPoint>()
  const [moving, setMoving] = useState<Place>()
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [space, setSpace] = useState(false)
  const [panel, setPanel] = useState<boolean>()
  const [narrow, setNarrow] = useState(false)
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [view, setView] = useState(fit)
  const { width, height } = map
  const large = map8kSize(map)
  const showPanel = panel ?? !narrow
  const scale = Math.max(.01, Math.min((area.width - 32) / width, (area.height - 32) / height)) * view.zoom
  const w = width * scale, h = height * scale
  const left = area.width / 2 - w * view.x, top = area.height / 2 - h * view.y
  const texture = useMemo(() => mapTexture({ width, height }), [width, height])
  const cards = useMemo(() => new Map(locations.map(card => [card.id, card])), [locations])
  const places = useMemo(() => mapPlaces(map).map(place => ({
    ...place, name: cards.get(place.key)?.title ?? place.name,
  })), [map, cards])
  const picked = map.layers.places && places.find(place => place.key === selected)
  const features = useMemo(() => mapFeatures(map), [map])
  const active = dragged ?? features.find(item => item.id === featureId)
  const bounds = active && featureBounds(active)
  const margin = active ? active.size * .53 * scale + 5 : 0
  const sizeKey = isFeatureTool(tool) ? tool : 'terrain'
  const brush = sizes[sizeKey]
  const sizeTitle = t(lineTool(tool) ? 'Ширина линии' : isFeatureTool(tool) ? 'Размер объекта' : 'Размер кисти')
  const maxSize = Math.min(1024, Math.round(short * (lineTool(tool) ? .06 : isFeatureTool(tool) ? .35 : .5)))
  const minSize = lineTool(tool) ? 1 : isFeatureTool(tool) ? Math.max(8, Math.round(short / 80)) : 4
  const blocked = isFeatureTool(tool) ? !map.layers[featureLayer(tool)] : (tool === 'land' || tool === 'water') && (map.locked || !map.layers.land)
  const pan = space || tool === 'hand'
  const ghost = placing ?? (point && isBuilding(tool) && !blocked && !pan && !moving && !palette &&
    (!active || Math.hypot(point.x - active.points[0], point.y - active.points[1]) * scale > 5)
    ? placeBuilding(tool, brush, point, point, scale) : undefined)

  useLayoutEffect(() => {
    const resize = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (entry.target === root.current) setNarrow(width < 760)
        else setArea({ width, height })
      }
    })
    resize.observe(root.current!)
    resize.observe(viewport.current!)
    return () => resize.disconnect()
  }, [])

  useLayoutEffect(() => {
    const previous = previousTerrain.current
    if (!previous || !sameTerrain(previous, map)) renderTerrain(surface.current!, map, texture)
    previousTerrain.current = map
  }, [map, texture])

  useLayoutEffect(() => {
    const layer = symbols.current!, mini = navigator.current!
    const ctx = layer.getContext('2d')!
    ctx.setTransform(layer.width / width, 0, 0, layer.height / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    for (const feature of features) {
      drawFeature(ctx, dragged?.id === feature.id ? dragged : feature, map.style)
    }
    const overview = mini.getContext('2d')!
    overview.clearRect(0, 0, mini.width, mini.height)
    overview.drawImage(surface.current!, 0, 0, mini.width, mini.height)
    overview.drawImage(layer, 0, 0, mini.width, mini.height)
  }, [map, features, dragged, width, height])

  function save(next: WorldMap) {
    try { onSave(next); setError(''); return true }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить карту.'); return false }
  }

  function chooseTool(id: Tool) {
    setTool(id)
    setPalette(false)
    setSelected('')
    setFeatureId(undefined)
    setPoint(undefined)
  }

  async function download(size: MapSize) {
    setExporting(true)
    try {
      const png = await preparePng(map, places, size)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(png)
      link.download = map.name + (size.width === width && size.height === height ? '' : '-8K') + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    } catch { setError('Не удалось создать PNG. Попробуйте ещё раз.') }
    finally { setExporting(false) }
  }

  function history(step: number) {
    const cursor = map.cursor + step
    if (!gesture.current && cursor >= 0 && cursor <= map.edits.length) {
      save({ ...map, cursor })
      setSelected('')
      setFeatureId(undefined)
    }
  }

  function adjust(feature: MapFeature, size = feature.size, angle = feature.angle) {
    save(appendEdit(map, { kind: 'adjust', target: feature.id, x: feature.points[0], y: feature.points[1], size, angle }))
  }

  function erase() {
    if (!active || gesture.current) return
    save(appendEdit(map, { kind: 'erase', target: active.id }))
    setFeatureId(undefined)
  }

  function center(x: number, y: number, zoom = view.zoom) {
    setView({ x: clamp(x, 0, 1), y: clamp(y, 0, 1), zoom })
  }

  function zoomAt(factor: number, x = area.width / 2, y = area.height / 2) {
    if (gesture.current) return
    const zoom = clamp(view.zoom * factor, .5, 20)
    const delta = 1 - view.zoom / zoom
    center(view.x + (x - area.width / 2) * delta / w, view.y + (y - area.height / 2) * delta / h, zoom)
    setPoint(undefined)
  }

  function position(event: { clientX: number; clientY: number }) {
    return mapPoint(map, surface.current!.getBoundingClientRect(), event.clientX, event.clientY)
  }

  function paint(stroke: BrushStroke | FeatureStroke, p: MapPoint) {
    if (stroke.kind === 'road' && map.layers.places) {
      const near = places.find(place => Math.hypot(place.x - p.x, place.y - p.y) * scale < 12)
      if (near) p = near
    }
    const coords = stroke.points
    const x = coords.at(-2), y = coords.at(-1)
    if (x === p.x && y === p.y) return
    coords.push(p.x, p.y)
    const ctx = preview.current!.getContext('2d')!
    ctx.setTransform(texture.width / width, 0, 0, texture.height / height, 0, 0)
    if (isFeatureTool(stroke.kind)) {
      ctx.clearRect(0, 0, width, height)
      drawFeature(ctx, { ...stroke, kind: stroke.kind, id: map.cursor }, map.style)
      return
    }
    ctx.fillStyle = ctx.strokeStyle = palettes[map.style][stroke.kind === 'land' ? 4 : 0]
    drawStroke(ctx, { kind: stroke.kind, size: stroke.size, points: coords.slice(-4) }, texture.minStroke)
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current || event.button > 1) return
    if (palette) { setPalette(false); return }
    const start = { x: event.clientX, y: event.clientY }
    const base = { pointer: event.pointerId, start }
    const target = event.target as Element
    const pin = target.closest<HTMLElement>('[data-place]')
    const place = pin && places.find(item => item.key === pin.dataset.place)
    setSelected(place?.key ?? '')
    setFeatureId(undefined)
    if (place && event.button === 0 && !space && tool === 'road' && !blocked) {
      gesture.current = { ...base, kind: 'paint', stroke: { kind: 'road', size: brush, points: [place.x, place.y] }, from: place }
    } else if (place && event.button === 0 && !space) {
      gesture.current = { ...base, kind: 'move', place }
    } else if (pan || event.button === 1) {
      gesture.current = { ...base, kind: 'pan', left: view.x, top: view.y }
    } else if (tool === 'select' && target === surface.current) {
      const anchor = position(event)
      const feature = hitFeature(features, anchor, 5 / scale)
      if (!feature) return
      setFeatureId(feature.id)
      gesture.current = { ...base, kind: 'drag', feature, anchor }
    } else if (isBuilding(tool) && target === surface.current && !blocked) {
      const anchor = position(event)
      gesture.current = { ...base, kind: 'building', building: tool, size: brush, anchor }
      setPlacing(placeBuilding(tool, brush, anchor, anchor, scale))
    } else if (tool !== 'select' && target === surface.current && !blocked) {
      const stroke: BrushStroke | FeatureStroke = { kind: tool, size: brush, points: [] }
      gesture.current = { ...base, kind: 'paint', stroke }
      paint(stroke, position(event))
    } else return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    const capture = pin && gesture.current.kind !== 'pan' ? pin : event.currentTarget
    capture.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (g && g.pointer !== event.pointerId) return
    const p = position(event)
    setPoint(g || event.target === surface.current ? p : undefined)
    if (!g) return
    if (g.kind === 'building') setPlacing(placeBuilding(g.building, g.size, g.anchor, p, scale))
    if (g.kind === 'paint' && (!g.from || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3)) {
      if (g.from) setSelected('')
      paint(g.stroke, p)
    }
    if (g.kind === 'drag') setDragged(moveFeature(map, g.feature, p.x - g.anchor.x, p.y - g.anchor.y))
    if (g.kind === 'pan') center(g.left + (g.start.x - event.clientX) / w, g.top + (g.start.y - event.clientY) / h)
    if (g.kind === 'move') setMoving({ ...g.place, ...p })
  }

  function finish(event?: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || (event && event.pointerId !== g.pointer)) return
    gesture.current = null
    if (g.kind === 'building') {
      setPlacing(undefined)
      if (event && save(appendEdit(map, placeBuilding(g.building, g.size, g.anchor, position(event), scale)))) {
        setFeatureId(map.cursor)
      }
    }
    if (g.kind === 'paint') {
      if (event && (!g.from || g.stroke.points.length > 2 || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3)) {
        paint(g.stroke, position(event))
        if ((g.stroke.kind === 'river' || g.stroke.kind === 'road') && g.stroke.points.length < 4) {
          setError('Проведите линию, удерживая кнопку мыши или палец на карте.')
        } else save(appendEdit(map, g.stroke))
      }
      preview.current!.getContext('2d')!.clearRect(0, 0, width, height)
    }
    if (g.kind === 'drag' && event) {
      const p = position(event)
      const next = moveFeature(map, g.feature, p.x - g.anchor.x, p.y - g.anchor.y)
      if (next.points[0] !== g.feature.points[0] || next.points[1] !== g.feature.points[1]) adjust(next)
    }
    if (g.kind === 'move' && event && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3) {
      save(appendEdit(map, { ...g.place, ...position(event) }))
    }
    setDragged(undefined)
    setMoving(undefined)
    setPoint(undefined)
  }

  return <section className="cartographer" ref={root} aria-label={t('Картограф')} data-panel={showPanel}
    onKeyDown={event => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if ((event.ctrlKey || event.metaKey) && ['KeyZ', 'KeyY'].includes(event.code)) {
        event.preventDefault()
        history(event.code === 'KeyY' || event.shiftKey ? 1 : -1)
      }
      if (event.code === 'Space' && event.target === viewport.current) { event.preventDefault(); setSpace(true) }
      if (event.code === 'Delete' && active) { event.preventDefault(); erase() }
      if (event.code === 'Escape') { finish(); setPalette(false); setSelected(''); setFeatureId(undefined); if (narrow) setPanel(false) }
    }} onKeyUp={event => { if (event.code === 'Space') setSpace(false) }} onBlur={() => setSpace(false)}>
    <div className="cartographer-bar">
      <strong><StudyIcon name="compass" /><span>{t('Картограф')}</span></strong>
      <button type="button" aria-label={t('Отменить действие')} title={t('Отменить действие') + ' (Ctrl+Z)'}
        disabled={!map.cursor} onClick={() => history(-1)}><Icon name="undo" /></button>
      <button type="button" aria-label={t('Повторить действие')} title={t('Повторить действие') + ' (Ctrl+Y)'}
        disabled={map.cursor === map.edits.length} onClick={() => history(1)}><Icon name="redo" /></button>
      <span className="cartographer-saved">{!error && <><Icon name="check" />{t('Сохранено')}</>}</span>
      <select aria-label={t('Стиль карты')} value={map.style} onChange={e => save({ ...map, style: e.target.value as MapStyle })}>
        {mapStyles.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}
      </select>
      <button type="button" aria-label={t('Скачать PNG')} title={t('Скачать PNG') + ' · ' + width + ' × ' + height}
        onClick={() => download({ width, height })}
        disabled={exporting} aria-busy={exporting}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}<span>PNG</span>
      </button>
      <button type="button" aria-expanded={showPanel} aria-label={t('Настройки карты')} title={t('Настройки карты')}
        onClick={() => { setPalette(false); setPanel(!showPanel) }}><Icon name="layers" /></button>
    </div>
    <div className="cartographer-stage">
      <div className="cartographer-viewport" ref={viewport} tabIndex={0} role="region" aria-label={t('Полотно карты')}
        data-mode={pan ? 'pan' : blocked ? 'blocked' : tool === 'select' ? 'select' : 'paint'}
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
        onPointerCancel={() => finish()} onLostPointerCapture={() => finish()} onPointerLeave={() => setPoint(undefined)}
        onWheel={event => {
          const rect = event.currentTarget.getBoundingClientRect()
          zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - rect.left, event.clientY - rect.top)
        }}
        onDragOver={event => {
          if (event.dataTransfer.types.includes(dragType)) {
            event.stopPropagation()
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={event => {
          if (!event.dataTransfer.types.includes(dragType)) return
          event.preventDefault()
          event.stopPropagation()
          const card = cards.get(event.dataTransfer.getData(dragType))
          if (!card) { setError('На карту можно перенести карточку локации.'); return }
          const bounds = surface.current!.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
            setError('Перетащите локацию внутрь карты.')
            return
          }
          const edit: Place = { kind: 'place', key: card.id, name: card.title, ...position(event) }
          save(appendEdit({ ...map, layers: { ...map.layers, places: true } }, edit))
          setFeatureId(undefined)
          setSelected(card.id)
        }}>
        <div className="cartographer-sheet" style={{ left, top, width: w, height: h }}>
          <canvas ref={surface} />
          <canvas ref={symbols} width={texture.width} height={texture.height} className="cartographer-symbols" />
          <canvas ref={preview} width={texture.width} height={texture.height} className="cartographer-preview" />
          {bounds && <i className="cartographer-selection" style={{
            left: bounds.left * scale - margin, top: bounds.top * scale - margin,
            width: (bounds.right - bounds.left) * scale + margin * 2,
            height: (bounds.bottom - bounds.top) * scale + margin * 2,
            ...(active?.kind === 'bridge' && {
              top: bounds.top * scale - active.size * scale * .22 - 5,
              height: active.size * scale * .44 + 10, transform: 'rotate(' + active.angle + 'deg)',
            }),
          }} />}
          <WikiCardPreview previews={cards}>
            {map.layers.places && places.map(place => {
              const p = moving?.key === place.key ? moving : place
              return <button key={p.key} type="button" data-place={p.key} data-card-preview={p.key}
                aria-pressed={selected === p.key} style={{ left: p.x * scale, top: p.y * scale }}
                onDoubleClick={() => { if (cards.has(p.key)) onOpen(p.key) }}
                onClick={event => { if (!event.detail) { setFeatureId(undefined); setSelected(p.key) } }}>
                <StudyIcon name="pin" />
                <span style={{
                  ...(p.y * scale < 40 ? { top: '90%', bottom: 'auto' } : {}),
                  ...(p.x * scale < 95 ? { left: 16 } : (width - p.x) * scale < 95 ? { right: 16 } : {}),
                  maxWidth: Math.min(180, w),
                }}>{p.name}</span>
              </button>
            })}
          </WikiCardPreview>
          {ghost && isBuilding(ghost.kind) && <i className="cartographer-ghost" style={{
            left: ghost.points[0] * scale, top: ghost.points[1] * scale, width: ghost.size * scale, height: ghost.size * scale,
            transform: 'translate(-50%, -50%) rotate(' + (ghost.angle ?? 0) + 'deg)',
          }}><BuildingIcon kind={ghost.kind} theme={map.style} /></i>}
          {point && !blocked && !pan && !moving && tool !== 'select' && !isBuilding(tool) && !palette && <i className="cartographer-brush"
            style={{ left: point.x * scale, top: point.y * scale, width: brush * scale, height: brush * scale }} />}
        </div>
      </div>
      <div className="cartographer-tools" role="group" aria-label={t('Инструменты карты')}>
        {tools.map(([id, title]) => isBuilding(id) ? null : <button key={id} type="button" title={t(title)} aria-label={t(title)}
          aria-pressed={tool === id} onClick={() => chooseTool(id)}>
          {id === 'hand' ? <StudyIcon name="hand" /> : <Icon name={id} />}
        </button>)}
        <button type="button" title={t('Постройки')} aria-label={t('Постройки')} aria-expanded={palette}
          aria-pressed={isBuilding(tool)} onClick={() => { setPalette(!palette); if (narrow) setPanel(false) }}>
          <Icon name={isBuilding(tool) ? tool : 'structures'} />
        </button>
      </div>
      {palette && <div className="cartographer-buildings" role="group" aria-label={t('Постройки')}>
        <div><strong>{t('Постройки')}</strong>
          <button type="button" aria-label={t('Закрыть')} onClick={() => setPalette(false)}>×</button>
        </div>
        {buildingTools.map(([kind, label]) => <button key={kind} type="button" aria-pressed={tool === kind}
          title={kind === 'bridge' ? t(bridgeHint) : undefined}
          onClick={() => chooseTool(kind)}><BuildingIcon kind={kind} theme={map.style} />{t(label)}</button>)}
      </div>}
      {active && <div className="cartographer-picked" role="group" aria-label={t('Выбранный объект')}>
        <Icon name={active.kind} /><span>{toolName(active.kind)}</span>
        <button type="button" aria-label={t('Уменьшить объект')} title={t('Уменьшить объект')}
          disabled={active.size <= (lineTool(active.kind) ? 1 : 8)}
          onClick={() => adjust(active, Math.max(lineTool(active.kind) ? 1 : 8, Math.floor(active.size / 1.2)))}>−</button>
        <output>{active.size} {t('пкс')}</output>
        <button type="button" aria-label={t('Увеличить объект')} title={t('Увеличить объект')}
          disabled={active.size >= 1024} onClick={() => adjust(active, Math.min(1024, Math.ceil(active.size * 1.2)))}>+</button>
        {active.kind === 'bridge' && <button type="button" aria-label={t('Повернуть мост')} title={t('Повернуть мост')}
          onClick={() => adjust(active, active.size, ((active.angle ?? 0) + 15) % 360)}>
          <Icon name="rotate" /><output>{active.angle}°</output>
        </button>}
        <button type="button" title={t('Удалить объект')} aria-label={t('Удалить объект')} onClick={erase}>
          <StudyIcon name="trash" />
        </button>
      </div>}
      {picked && <div className="cartographer-picked">
        <button type="button" disabled={!cards.has(picked.key)} onClick={() => onOpen(picked.key)}>
          <StudyIcon name="pin" /><span>{picked.name}</span> ↗
        </button>
        <button type="button" title={t('Удалить метку')} aria-label={t('Удалить метку')}
          onClick={() => { save(appendEdit(map, { kind: 'remove', key: picked.key })); setSelected('') }}>
          <StudyIcon name="trash" />
        </button>
      </div>}
      {error && <div className="cartographer-error" role="alert">{t(error)}
        <button type="button" aria-label={t('Закрыть')} onClick={() => setError('')}>×</button>
      </div>}
    </div>
    <aside className="cartographer-options" hidden={!showPanel}>
      <h2>{map.name}</h2>
      <button type="button" className="cartographer-navigator" aria-label={t('Обзор карты')}
        style={{ maxWidth: 158 * width / height + 2 }}
        onClick={event => {
          const rect = navigator.current!.getBoundingClientRect()
          if (event.detail) center((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height)
          else setView(fit)
        }}>
        <canvas ref={navigator} width={Math.round(460 * width / Math.max(width, height))}
          height={Math.round(460 * height / Math.max(width, height))} />
        <i style={{ left: -left / w * 100 + '%', top: -top / h * 100 + '%',
          width: area.width / w * 100 + '%', height: area.height / h * 100 + '%' }} />
      </button>
      {tool === 'select' || tool === 'hand'
        ? <p>{t(tool === 'select' ? 'Выберите объект на карте и перетащите его. Клавиша Delete удаляет выделение.'
          : 'Перетащите карту для перемещения. Колесо мыши меняет масштаб.')}</p>
        : <>
          <div className="cartographer-options-title">
            <h3>{sizeTitle}</h3><output>{brush} {t('пкс')}</output>
          </div>
          <input type="range" aria-label={sizeTitle} min={minSize} max={maxSize}
            value={brush} onChange={event => setSizes({ ...sizes, [sizeKey]: event.currentTarget.valueAsNumber })} />
          {isBuilding(tool) && <p className="cartographer-tool-hint">{t(tool === 'bridge' ? bridgeHint
            : 'Нажмите на карту, чтобы поставить объект. Для перемещения выберите стрелку.')}</p>}
        </>}
      <div className="cartographer-options-title">
        <h3>{t('Слои')}</h3>
        <button type="button" aria-pressed={map.locked} title={t(map.locked ? 'Разблокировать рельеф' : 'Заблокировать рельеф')}
          aria-label={t(map.locked ? 'Разблокировать рельеф' : 'Заблокировать рельеф')} onClick={() => save({ ...map, locked: !map.locked })}>
          <Icon name={map.locked ? 'locked' : 'unlocked'} />
        </button>
      </div>
      {mapLayers.map(([id, title]) => <button type="button" key={id} className="cartographer-layer"
        aria-pressed={map.layers[id]} onClick={() => {
          if (active && featureLayer(active.kind) === id) setFeatureId(undefined)
          save({ ...map, layers: { ...map.layers, [id]: !map.layers[id] } })
        }}>
        <Icon name={map.layers[id] ? 'eye' : 'hidden'} />
        {id === 'structures' || isFeatureTool(id) ? <Icon name={id} /> : id === 'places' ? <StudyIcon name="pin" /> : id === 'grid' ? <StudyIcon name="grid" />
          : <i style={{ backgroundColor: palettes[map.style][id === 'land' ? 4 : id === 'coast' ? 3 : 0] }} />}
        {t(title)}
      </button>)}
      {(large.width !== width || large.height !== height) && <button type="button" className="cartographer-export"
        disabled={exporting} aria-busy={exporting} onClick={() => download(large)}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}
        <span>{t('Скачать PNG')} 8K<small>{large.width} × {large.height}</small></span>
      </button>}
      {!isBuilding(tool) && <p>{t(tool === 'road' ? 'Ведите дорогу от метки до метки или нарисуйте свободный маршрут.'
        : tool === 'mountain' || tool === 'forest' ? 'Нажмите для одного объекта или проведите кистью. Стрелка позволяет перемещать объекты.'
          : 'Перетащите локацию из дерева объектов на карту.')}</p>}
    </aside>
    <div className="cartographer-footer">
      <span>{point ? 'X ' + point.x + '   Y ' + point.y : width + ' × ' + height}</span>
      <span>{pan ? t('Перемещение') : tool === 'select' ? t('Выбор')
        : isFeatureTool(tool) ? toolName(tool) + (blocked ? ' · ' + t('Слой скрыт') : '')
        : t(map.locked ? 'Рельеф заблокирован' : !map.layers.land ? 'Слой суши скрыт'
          : tool === 'land' ? 'Кисть суши' : 'Кисть воды')}</span>
      <button type="button" aria-label={t('Уменьшить масштаб')} disabled={view.zoom <= .5} onClick={() => zoomAt(.8)}>−</button>
      <output>{Math.round(scale * 100)}%</output>
      <button type="button" aria-label={t('Увеличить масштаб')} disabled={view.zoom >= 20} onClick={() => zoomAt(1.25)}>+</button>
      <button type="button" title={t('Вписать карту')} aria-label={t('Вписать карту')} onClick={() => setView(fit)}><Icon name="fit" /></button>
    </div>
  </section>
}
