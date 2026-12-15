import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { appendEdit, buildingTools, clamp, featureBounds, featureLayer, featureTools, hitFeature, isBuilding,
  isFeatureTool, isStamp, map8kSize, mapFeatures, mapLayers, mapPlaces, mapPoint, mapRegions, mapStyles, moveFeature, placeBuilding,
  mountainTypes, sweepFeatures, type MountainKind, type BrushStroke, type BuildingKind, type FeatureStroke, type MapFeature,
  type MapPoint, type MapSize, type MapStyle, type Place, type WorldMap } from '../domain/cartographer'
import type { ReferenceCard } from '../domain/referenceCards'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { WikiCardPreview } from './WikiCardPreview'
import { mapPng, mapTexture, palettes, renderTerrain } from './mapSurface'
import { drawStroke } from './mapArt'
import { areaPath, biomeColor } from './mapLandscape'
import { drawRegionLabels } from './mapHeraldry'
import { labelSize, mapLabels, visibleLabels, type LabelEdit, type MapLabel } from '../domain/mapLabels'
import { drawMapLabels, hitLabel, type LabelBox } from './mapLettering'
import { LabelEditor, NameLayers, VisibilityIcon } from './MapNames'
import { loadAssets } from './mapStamps'
import { biomes, stampById, type AreaStroke, type Biome } from '../domain/mapCatalog'
import { BiomePicker, LibraryPicker, MountainPicker, RegionPicker, StampIcon } from './MapPalettes'
import { drawFeature } from './mapSymbols'
import { exportSvg, SvgPen } from './mapVector'
import { MapGrid, MapObjects } from './MapIllustration'
import { controlPath, hitPath, pathGuide, setPathPoint } from '../domain/mapPaths'
import './Cartographer.css'

const icons = {
  nodes: 'M3 15h5v5H3zM10 3h5v5h-5zM17 14h5v5h-5zM6 15l5-7m3 0 5 6',
  eraser: 'M3 13 13 3a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L11 21H8l-5-5a2 2 0 0 1 0-3ZM7 9l8 8M10 21h11',
  label: 'M4 7V4h16v3M12 4v16M8 20h8',
  biome: 'M4 17Q0 5 20 3Q22 23 6 19M3 22L16 9M9 16l-1-5m4 2h5',
  stamp: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm14.5-1 4.5 4.5-4.5 4.5-4.5-4.5Z',
  territory: 'M5 22V3M5 4Q9 1 13 4T21 4V15Q17 18 13 15T5 15',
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
  locked: 'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0v4m-4 4v3',
  unlocked: 'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0m-4 8v3',
  check: 'm4 12 5 5L21 5',
}
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

const tools = [['select', 'Выбор'], ['hand', 'Перемещение'], ['land', 'Суша'], ['water', 'Вода'],
  ...featureTools, ['label', 'Названия'], ['eraser', 'Ластик'], ['biome', 'Биомы'], ['territory', 'Территории']] as const
const eraserModes = [
  ['objects', 'Объекты и линии'], ...mapLayers.filter(([id]) => !['coast', 'grid', 'ocean'].includes(id)),
  ['water', 'Вода'], ['territory', 'Территории'], ['label', 'Названия'],
] as const
type EraserMode = typeof eraserModes[number][0]
type Tool = typeof tools[number][0]
type Palette = false | 'buildings' | 'biome' | 'territory' | 'stamp' | 'mountain' | 'label' | 'eraser'
type Paint = BrushStroke | FeatureStroke | AreaStroke
const lineTool = (kind: Tool) => kind === 'road' || kind === 'river'
const toolName = (kind: Tool) => t(tools.find(([id]) => id === kind)![1])
const bridgeHint = 'Нажмите, чтобы поставить мост, или проведите от берега до берега.'
const fit = { zoom: 1, x: .5, y: .5 }

// River mouths, unlike stamps, are composited with the actual shoreline.
function sameTerrain(a: WorldMap, b: WorldMap) {
  if (a.width !== b.width || a.height !== b.height || a.style !== b.style ||
    a.political !== b.political || a.layers.river !== b.layers.river || a.layers.biomes !== b.layers.biomes ||
    a.layers.land !== b.layers.land || a.layers.ocean !== b.layers.ocean ||
    a.layers.grid !== b.layers.grid || a.layers.coast !== b.layers.coast) return false
  const terrain = (map: WorldMap, i: number) => {
    if (i >= map.cursor) return
    const edit = map.edits[i]
    if (['land', 'water', 'islands', 'biome', 'region', 'retire', 'territory', 'river'].includes(edit.kind)) return edit
    if ((edit.kind === 'adjust' || edit.kind === 'erase') && map.edits[edit.target].kind === 'river') return edit
    if (edit.kind === 'eraseGroup' && edit.targets.some(id => map.edits[id].kind === 'river')) return edit
  }
  for (let i = 0; i < Math.max(a.cursor, b.cursor); i++) {
    if (terrain(a, i) !== terrain(b, i)) return false
  }
  return true
}

async function preparePng(map: WorldMap, places: Place[], size: MapSize, terrainOnly = false) {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    return mapPng(document.createElement('canvas'), map, places, size, terrainOnly)
  }
  const worker = new Worker(new URL('./mapExport.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Blob>((resolve, reject) => {
      worker.onmessage = event => event.data instanceof Blob ? resolve(event.data) : reject()
      worker.onerror = worker.onmessageerror = reject
      worker.postMessage({ map, places, size, terrainOnly })
    })
  } finally { worker.terminate() }
}

type Gesture = { pointer: number; start: MapPoint } & (
  | { kind: 'pan'; left: number; top: number }
  | { kind: 'paint'; stroke: Paint; from?: Place }
  | { kind: 'erase'; candidates: MapFeature[]; targets: Set<number>; last: MapPoint; radius: number }
  | { kind: 'unpin'; edit: { kind: 'remove' | 'removeLabel'; key: string } }
  | { kind: 'building'; building: BuildingKind | 'stamp'; size: number; anchor: MapPoint }
  | { kind: 'drag'; feature: MapFeature; anchor: MapPoint }
  | { kind: 'knot'; feature: MapFeature; points: number[]; index: number; insert: boolean }
  | { kind: 'move'; place: Place }
  | { kind: 'label'; label: MapLabel; anchor: MapPoint }
)

export default function Cartographer({ map, locations, dragType, onSave, onOpen }: {
  map: WorldMap; locations: ReferenceCard[]; dragType: string
  onSave: (next: WorldMap) => void; onOpen: (key: string) => void
}) {
  const root = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLCanvasElement>(null)
  const ground = useRef<ReturnType<typeof renderTerrain> | undefined>(undefined)
  const previousTerrain = useRef<{ map: WorldMap; skipRiver?: number } | undefined>(undefined)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const lettering = useRef<SVGGElement>(null)
  const metrics = useMemo(() => document.createElement('canvas').getContext('2d')!, [])
  const preview = useRef<HTMLCanvasElement>(null)
  const navigator = useRef<HTMLCanvasElement>(null)
  const options = useRef<HTMLElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [tool, setTool] = useState<Tool>('land')
  const [eraser, setEraser] = useState<EraserMode>('objects')
  const [palette, setPalette] = useState<Palette>(false)
  const [stamp, setStamp] = useState('')
  const [mountain, setMountain] = useState<MountainKind>('snow')
  const [biome, setBiome] = useState<Biome | ''>('meadow')
  const [region, setRegion] = useState('')
  const [outline, setOutline] = useState(false)
  const [images, setImages] = useState<Map<string, ImageBitmap>>()
  const [placing, setPlacing] = useState<FeatureStroke>()
  const short = Math.min(map.width, map.height)
  const [sizes, setSizes] = useState(() => ({
    terrain: Math.round(short / 9), eraser: Math.round(short / 22), mountain: Math.round(short * .095), forest: Math.round(short * .088),
    biome: Math.min(1024, Math.round(short / 6)), territory: Math.min(1024, Math.round(short / 7)), stamp: Math.round(short * .1),
    road: Math.max(3, Math.round(short * .009)), river: Math.max(3, Math.round(short * .011)),
    city: Math.round(short * .104), village: Math.round(short * .077), castle: Math.round(short * .098),
    ruins: Math.round(short * .073), bridge: Math.round(short * .056),
  }))
  const [featureId, setFeatureId] = useState<number>()
  const [contour, setContour] = useState<{ id: number; index: number }>()
  const [dragged, setDragged] = useState<MapFeature>()
  const [point, setPoint] = useState<MapPoint>()
  const [moving, setMoving] = useState<Place>()
  const labelBoxes = useRef<LabelBox[]>([])
  const [labelLayer, setLabelLayer] = useState('names')
  const [editingLabel, setEditingLabel] = useState<MapLabel>()
  const [movingLabel, setMovingLabel] = useState<MapLabel>()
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
  const names = useMemo(() => mapLabels(map, t('Основной')), [map])
  const currentLayer = names.layers.get(labelLayer) ?? [...names.layers.values()].find(layer => layer.visible)
    ?? names.layers.values().next().value
  const labelPreview = movingLabel ?? editingLabel
  const regions = useMemo(() => mapRegions(map), [map])
  const currentRegion = regions.find(r => r.key === region)
  const skipRiver = dragged?.kind === 'river' ? dragged.id : undefined
  function stampName(id = '') {
    return map.assets?.find(a => a.id === id)?.name ?? t(stampById.get(id)?.name ?? 'Библиотека объектов')
  }
  function makeStamp(kind: BuildingKind | 'stamp', size: number, start: MapPoint, end: MapPoint): FeatureStroke {
    return kind === 'stamp' ? { kind, stamp, size, points: [end.x, end.y] } : placeBuilding(kind, size, start, end, scale)
  }
  const active = dragged ?? features.find(item => item.id === featureId)
  const editing = active && active.id === contour?.id
  const nodes = useMemo(() => editing && active ? active.reshaped ? active.points : controlPath(active) : undefined, [active, editing])
  const guide = nodes && active && pathGuide(nodes, lineTool(active.kind))
  const bounds = active && featureBounds(active)
  const margin = active ? active.size * .53 * scale + 5 : 0
  const sizeTool = palette === 'eraser' ? 'eraser' : tool
  const sizeKey = isFeatureTool(sizeTool) || sizeTool === 'biome' || sizeTool === 'territory' || sizeTool === 'eraser' ? sizeTool : 'terrain'
  const brush = sizes[sizeKey]
  const sizeTitle = t(lineTool(sizeTool) ? 'Ширина линии' : isFeatureTool(sizeTool) ? 'Размер объекта' : 'Размер кисти')
  const maxSize = Math.min(1024, Math.round(short * (lineTool(sizeTool) ? .06 : isFeatureTool(sizeTool) ? .35 : .5)))
  const minSize = lineTool(sizeTool) ? 1 : isFeatureTool(sizeTool) ? Math.max(8, Math.round(short / 80)) : 4
  const eraserName = t(eraserModes.find(([id]) => id === eraser)![1])
  const eraserTerrain = eraser === 'land' || eraser === 'water'
  const eraserClick = eraser === 'label' || eraser === 'places'
  const eraserBlocked = eraserTerrain ? map.locked || !map.layers.land
    : eraser === 'territory' ? !map.political || !map.layers.land
    : eraser === 'biomes' ? !map.layers.land || !map.layers.biomes
    : eraser === 'label' ? ![...names.layers.values()].some(layer => layer.visible)
    : eraser !== 'objects' && !map.layers[eraser]
  const eraserHint = eraserBlocked ? eraserTerrain && map.locked ? 'Рельеф заблокирован'
    : eraser === 'territory' && !map.political ? 'Включите политическую карту.' : 'Слой скрыт'
    : eraser === 'land' ? 'Стирайте сушу, чтобы открыть воду.'
    : eraser === 'water' ? 'Стирайте воду, чтобы вернуть сушу.'
    : eraser === 'label' ? 'Нажмите на название, чтобы убрать его с карты.'
    : eraser === 'places' ? 'Нажмите на метку. Карточка локации останется в справочнике.'
    : eraser === 'biomes' || eraser === 'territory' ? 'Проведите кистью по области, которую нужно очистить.'
    : 'Объекты и штрихи удаляются целиком. Одно движение можно отменить за один шаг.'
  const blocked = tool === 'eraser' ? eraserBlocked : isFeatureTool(tool) ? !map.layers[featureLayer(tool)]
    : tool === 'label' ? !currentLayer?.visible
    : tool === 'biome' ? !map.layers.land || !map.layers.biomes
    : tool === 'territory' ? !map.layers.land || !map.political || (!!region && !currentRegion)
    : (tool === 'land' || tool === 'water') && (map.locked || !map.layers.land)
  const toolLabel = tool === 'biome' ? t(biome ? biomes.find(([id]) => id === biome)![1] : 'Стереть биом')
    : tool === 'label' && currentLayer ? t('Названия') + ' · ' + currentLayer.name
    : tool === 'mountain' ? t(mountainTypes.find(([id]) => id === mountain)![1])
    : tool === 'territory' ? currentRegion?.name ?? t(region ? 'Выберите территорию' : 'Стереть территорию')
    : tool === 'stamp' ? stampName(stamp) : toolName(tool)
  const pan = space || tool === 'hand'
  const ghost = placing ?? (point && isStamp(tool) && !blocked && !pan && !moving && !palette &&
    (!active || Math.hypot(point.x - active.points[0], point.y - active.points[1]) * scale > 5)
    ? makeStamp(tool, brush, point, point) : undefined)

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
    if (!previous || previous.skipRiver !== skipRiver || !sameTerrain(previous.map, map)) {
      ground.current = renderTerrain(surface.current!, { ...map, layers: { ...map.layers, grid: false } }, texture, skipRiver)
      const { land } = ground.current
      const mask = maskRef.current ??= document.createElement('canvas')
      mask.width = texture.width
      mask.height = texture.height
      const ctx = mask.getContext('2d')!
      const alpha = ctx.createImageData(mask.width, mask.height)
      for (let i = 0; i < land.length; i++) alpha.data[i * 4 + 3] = land[i] * 255
      ctx.putImageData(alpha, 0, 0)
    }
    previousTerrain.current = { map, skipRiver }
  }, [map, texture, skipRiver])

  useLayoutEffect(() => {
    if (!map.assets?.length) return
    let live = true
    const promise = loadAssets(map.assets)
    promise.then(loaded => { if (live) setImages(loaded) }, () => { if (live) setError('Не удалось открыть изображение карты.') })
    return () => {
      live = false
      promise.then(loaded => loaded.forEach(image => image.close()), () => {})
    }
  }, [map.assets])

  useLayoutEffect(() => {
    const group = lettering.current!
    group.replaceChildren()
    const pen = new SvgPen(group, metrics)
    drawRegionLabels(pen, map, ground.current?.labels)
    labelBoxes.current = drawMapLabels(pen, map, visibleLabels(names, labelPreview), labelPreview?.key)
  }, [map, metrics, names, labelPreview, skipRiver])

  useLayoutEffect(() => {
    const mini = navigator.current!
    const overview = mini.getContext('2d')!
    overview.setTransform(mini.width / width, 0, 0, mini.height / height, 0, 0)
    overview.clearRect(0, 0, width, height)
    overview.drawImage(surface.current!, 0, 0, width, height)
    for (const feature of features) if (feature.kind !== 'river') drawFeature(overview, feature, map.style, images)
    drawRegionLabels(overview, map, ground.current?.labels)
    drawMapLabels(overview, map, visibleLabels(names))
  }, [map, features, width, height, images, names])

  function save(next: WorldMap) {
    try { onSave(next); setError(''); return true }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить карту.'); return false }
  }

  function chooseTool(id: Tool) {
    setContour(undefined)
    if (id === 'mountain' || id === 'label' || id === 'eraser') options.current?.scrollTo(0, 0)
    setTool(id)
    setPalette(false)
    setSelected('')
    setFeatureId(undefined)
    setPoint(undefined)
  }

  function togglePalette(next: Palette) {
    setPalette(palette === next ? false : next)
    setError('')
    if (narrow) setPanel(false)
  }

  function chooseEraser() {
    // Start on the last painted layer. Switching to the eraser on an existing map defaults to symbols.
    if (tool !== 'eraser') {
      const last = map.edits[map.cursor - 1]
      setEraser(last?.kind === tool && (tool === 'land' || tool === 'water' || tool === 'territory' || tool === 'label')
        ? tool : tool === 'biome' ? 'biomes' : 'objects')
    }
    if (showPanel) chooseTool('eraser')
    else togglePalette('eraser')
  }

  function selectLayer(key: string) {
    setLabelLayer(key)
    chooseTool('label')
    setError('')
    if (narrow) setPanel(false)
  }

  function commitName(edit: LabelEdit) {
    if (!save(appendEdit(map, edit))) return false
    if (edit.kind === 'label') setLabelLayer(edit.layer)
    return true
  }

  function addLabel(p: MapPoint) {
    if (!currentLayer?.visible) {
      setError(currentLayer ? 'Сначала покажите слой названий.' : 'Сначала создайте слой названий.')
      if (!showPanel) togglePalette('label')
      return
    }
    setError('')
    const previous = [...names.labels.values()].findLast(label => label.layer === currentLayer.key)
    const style = previous?.style ?? 'plain'
    setEditingLabel({ kind: 'label', key: crypto.randomUUID(), layer: currentLayer.key, name: '', style,
      size: previous?.size ?? labelSize(map, style), rotation: 0, ...p })
  }

  function moveLabel(g: Extract<Gesture, { kind: 'label' }>, p: MapPoint) {
    return { ...g.label, x: clamp(g.label.x + p.x - g.anchor.x, 0, width),
      y: clamp(g.label.y + p.y - g.anchor.y, 0, height) }
  }

  function pickStamp(id: string, next = map) {
    if (next !== map || !map.layers.stamp) {
      if (!save({ ...next, layers: { ...next.layers, stamp: true } })) return
    }
    setStamp(id)
    chooseTool('stamp')
  }

  function pickRegion(id: string, next = map) {
    if ((next !== map || !next.political) && !save({ ...next, political: true })) return
    setRegion(id)
    chooseTool('territory')
  }

  async function download(size: MapSize, format: 'png' | 'svg' | 'overlay' = 'png') {
    // Disabling the focused export button would otherwise send Ctrl+Z / Ctrl+Y outside the map.
    viewport.current?.focus({ preventScroll: true })
    setExporting(true)
    try {
      const file = format === 'png' ? await preparePng(map, places, size)
        : await exportSvg(map, places, ground.current!, format === 'overlay' ? undefined
          : preparePng({ ...map, layers: { ...map.layers, grid: false } }, [], size, true))
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = map.name + (format === 'overlay' ? '-layers.svg' : format === 'svg' ? '.svg'
        : size.width === width && size.height === height ? '.png' : '-8K.png')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    } catch { setError(format === 'png' ? 'Не удалось создать PNG. Попробуйте ещё раз.' : 'Не удалось создать SVG. Попробуйте ещё раз.') }
    finally { setExporting(false) }
  }

  function history(step: number) {
    const cursor = map.cursor + step
    if (!gesture.current && cursor >= 0 && cursor <= map.edits.length) {
      setContour(undefined)
      if (!cursor || cursor === map.edits.length) viewport.current?.focus({ preventScroll: true })
      save({ ...map, cursor })
      setSelected('')
      setFeatureId(undefined)
    }
  }

  function adjust(feature: MapFeature, size = feature.size, angle = feature.angle) {
    return save(appendEdit(map, { kind: 'adjust', target: feature.id, x: feature.points[0], y: feature.points[1],
      size, angle, mountain: feature.mountain, points: feature.reshaped ? feature.points : undefined }))
  }

  function changeContour(feature: MapFeature, points: number[], index: number) {
    if (points.every((value, i) => value === points[i % 2])) { setError('Разнесите точки контура.'); return }
    if (adjust({ ...feature, points, reshaped: true })) setContour({ id: feature.id, index })
  }

  function removePoint() {
    if (!active || !nodes || !contour || nodes.length <= 4 || gesture.current) return
    const next = nodes.slice()
    next.splice(contour.index, 2)
    changeContour(active, next, Math.min(contour.index, next.length - 2))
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

  function paint(stroke: Paint, p: MapPoint) {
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
    if (stroke.kind === 'biome' || stroke.kind === 'territory') {
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalAlpha = .68
      ctx.fillStyle = ctx.strokeStyle = (stroke.kind === 'biome' ? biomeColor(stroke.biome) : stroke.region ? currentRegion?.color : undefined) ?? '#fff8d9'
      areaPath(ctx, stroke, texture.minStroke)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(maskRef.current!, 0, 0, width, height)
      ctx.restore()
      return
    }
    if (isFeatureTool(stroke.kind)) {
      ctx.clearRect(0, 0, width, height)
      drawFeature(ctx, { ...stroke, kind: stroke.kind, id: map.cursor }, map.style)
      return
    }
    ctx.fillStyle = ctx.strokeStyle = palettes[map.style][stroke.kind === 'land' ? 4 : 0]
    drawStroke(ctx, { size: stroke.size, points: coords.slice(-4) }, texture.minStroke)
  }

  function sweep(g: Extract<Gesture, { kind: 'erase' }>, p: MapPoint) {
    const count = g.targets.size
    sweepFeatures(g.candidates, g.last, p, g.radius, g.targets)
    g.last = p
    if (count === g.targets.size) return
    const ctx = preview.current!.getContext('2d')!
    ctx.setTransform(texture.width / width, 0, 0, texture.height / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = ctx.strokeStyle = '#dc493d88'
    for (const item of g.candidates) if (g.targets.has(item.id)) drawStroke(ctx, { size: item.size, points: hitPath(item) }, 4 / scale)
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current || event.button > 1) return
    if (palette) { setPalette(false); return }
    const start = { x: event.clientX, y: event.clientY }
    const base = { pointer: event.pointerId, start }
    const target = event.target as Element
    if (active && nodes) {
      const handle = target.closest<HTMLElement>('[data-knot]')
      if (handle && !pan && event.button === 0) {
        const index = Number(handle.dataset.knot)
        const insert = handle.hasAttribute('data-insert')
        gesture.current = { ...base, kind: 'knot', feature: active, points: nodes, index, insert }
        if (!insert) setContour({ id: active.id, index })
      } else gesture.current = { ...base, kind: 'pan', left: view.x, top: view.y }
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }
    setContour(undefined)
    const pin = target.closest<HTMLElement>('[data-place]')
    const place = pin && places.find(item => item.key === pin.dataset.place)
    setSelected(tool === 'eraser' ? '' : place?.key ?? '')
    setFeatureId(undefined)
    if (tool === 'eraser' && !pan && event.button === 0) {
      if (blocked) { setError(eraserHint); return }
      if (target !== surface.current && !pin) return
      const p = position(event)
      if (eraser === 'label' || eraser === 'places') {
        const key = eraser === 'label' ? hitLabel(labelBoxes.current, p, 3 / scale)?.label.key : place?.key
        if (!key) return
        gesture.current = { ...base, kind: 'unpin', edit: { kind: eraser === 'label' ? 'removeLabel' : 'remove', key } }
      } else if (eraser === 'land' || eraser === 'water' || eraser === 'biomes' || eraser === 'territory') {
        const stroke: Paint = eraser === 'biomes' ? { kind: 'biome', biome: '', size: brush, points: [] }
          : eraser === 'territory' ? { kind: 'territory', region: '', size: brush, points: [] }
          : { kind: eraser === 'land' ? 'water' : 'land', size: brush, points: [] }
        gesture.current = { ...base, kind: 'paint', stroke }
        paint(stroke, p)
      } else {
        const candidates = eraser === 'objects' ? features : features.filter(item => featureLayer(item.kind) === eraser)
        gesture.current = { ...base, kind: 'erase', candidates, targets: new Set(), last: p, radius: brush / 2 }
        sweep(gesture.current, p)
      }
    } else if (place && event.button === 0 && !space && tool === 'road' && !blocked) {
      gesture.current = { ...base, kind: 'paint', stroke: { kind: 'road', size: brush, points: [place.x, place.y] }, from: place }
    } else if (place && event.button === 0 && !space) {
      gesture.current = { ...base, kind: 'move', place }
    } else if (pan || event.button === 1) {
      gesture.current = { ...base, kind: 'pan', left: view.x, top: view.y }
    } else if ((tool === 'select' || tool === 'label') && target === surface.current) {
      const anchor = position(event)
      const box = hitLabel(labelBoxes.current, anchor, 3 / scale)
      if (box) {
        gesture.current = { ...base, kind: 'label', label: box.label,
          anchor: { x: anchor.x + box.label.x - Math.round(box.x), y: anchor.y + box.label.y - Math.round(box.y) } }
      } else if (tool === 'label') {
        event.preventDefault()
        addLabel(anchor)
        return
      } else {
        const feature = hitFeature(features, anchor, 5 / scale)
        if (!feature) return
        setFeatureId(feature.id)
        gesture.current = { ...base, kind: 'drag', feature, anchor }
      }
    } else if (isStamp(tool) && target === surface.current && !blocked) {
      const anchor = position(event)
      gesture.current = { ...base, kind: 'building', building: tool, size: brush, anchor }
      setPlacing(makeStamp(tool, brush, anchor, anchor))
    } else if (tool !== 'select' && tool !== 'label' && tool !== 'eraser' && target === surface.current && !blocked) {
      const baseStroke = { size: brush, points: [] }
      const stroke: Paint = tool === 'biome' ? { ...baseStroke, kind: tool, biome }
        : tool === 'mountain' ? { ...baseStroke, kind: tool, mountain }
        : tool === 'territory' ? { ...baseStroke, kind: tool, region, outline }
        : { ...baseStroke, kind: tool }
      gesture.current = { ...base, kind: 'paint', stroke }
      paint(stroke, position(event))
    } else return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    const capture = pin && tool !== 'eraser' && gesture.current.kind !== 'pan' ? pin : event.currentTarget
    capture.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (g && g.pointer !== event.pointerId) return
    const p = position(event)
    setPoint(g || event.target === surface.current ? p : undefined)
    if (!g) return
    if (g.kind === 'erase') sweep(g, p)
    if (g.kind === 'building') setPlacing(makeStamp(g.building, g.size, g.anchor, p))
    if (g.kind === 'paint' && (!g.from || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3)) {
      if (g.from) setSelected('')
      paint(g.stroke, p)
    }
    if (g.kind === 'drag') setDragged(moveFeature(map, g.feature, p.x - g.anchor.x, p.y - g.anchor.y))
    if (g.kind === 'knot') setDragged({ ...g.feature, reshaped: true, points: setPathPoint(g.points, g.index, p, g.insert) })
    if (g.kind === 'pan') center(g.left + (g.start.x - event.clientX) / w, g.top + (g.start.y - event.clientY) / h)
    if (g.kind === 'move') setMoving({ ...g.place, ...p })
    if (g.kind === 'label') setMovingLabel(moveLabel(g, p))
  }

  function finish(event?: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || (event && event.pointerId !== g.pointer)) return
    gesture.current = null
    if (g.kind === 'unpin' && event && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) <= 5) {
      save(appendEdit(map, g.edit))
    }
    if (g.kind === 'erase') {
      if (event) {
        sweep(g, position(event))
        const targets = [...g.targets]
        if (targets.length) save(appendEdit(map, targets.length === 1
          ? { kind: 'erase', target: targets[0] } : { kind: 'eraseGroup', targets }))
      }
      preview.current!.getContext('2d')!.clearRect(0, 0, width, height)
    }
    if (g.kind === 'building') {
      setPlacing(undefined)
      if (event && save(appendEdit(map, makeStamp(g.building, g.size, g.anchor, position(event))))) {
        setFeatureId(map.cursor)
      }
    }
    if (g.kind === 'paint') {
      if (event && (!g.from || g.stroke.points.length > 2 || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3)) {
        paint(g.stroke, position(event))
        if ((g.stroke.kind === 'river' || g.stroke.kind === 'road') && g.stroke.points.length < 4) {
          setError('Проведите линию, удерживая кнопку мыши или палец на карте.')
        } else if (g.stroke.kind === 'territory' && g.stroke.outline && g.stroke.points.length < 6) {
          setError('Обведите территорию на карте.')
        } else save(appendEdit(map, g.stroke))
      }
      preview.current!.getContext('2d')!.clearRect(0, 0, width, height)
    }
    if (g.kind === 'knot' && event && (g.insert || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 2)) {
      changeContour(g.feature, setPathPoint(g.points, g.index, position(event), g.insert), g.index)
    }
    if (g.kind === 'drag' && event) {
      const p = position(event)
      const next = moveFeature(map, g.feature, p.x - g.anchor.x, p.y - g.anchor.y)
      if (next.points[0] !== g.feature.points[0] || next.points[1] !== g.feature.points[1]) adjust(next)
    }
    if (g.kind === 'move' && event && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3) {
      save(appendEdit(map, { ...g.place, ...position(event) }))
    }
    if (g.kind === 'label' && event) {
      if (Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3) {
        commitName(moveLabel(g, position(event)))
      } else {
        setError('')
        setEditingLabel(g.label)
      }
    }
    setMovingLabel(undefined)
    setDragged(undefined)
    setMoving(undefined)
    setPoint(undefined)
  }

  const nameLayers = <NameLayers state={names} current={tool === 'label' ? currentLayer?.key : undefined}
    select={selectLayer} commit={commitName} />
  const eraserControls = <div className="cartographer-eraser">
    <label>{t('Что стирать')}
      <select value={eraser} onChange={event => { setEraser(event.currentTarget.value as EraserMode); setError('') }}>
        {eraserModes.map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}
      </select>
    </label>
    <p className="cartographer-tool-hint">{t(eraserHint)}</p>
  </div>
  const brushSize = <>
    <div className="cartographer-options-title">
      <h3>{sizeTitle}</h3><output>{brush} {t('пкс')}</output>
    </div>
    <input type="range" aria-label={sizeTitle} min={minSize} max={maxSize}
      value={brush} onChange={event => setSizes({ ...sizes, [sizeKey]: event.currentTarget.valueAsNumber })} />
  </>
  return <section className="cartographer" ref={root} aria-label={t('Картограф')} data-panel={showPanel}
    onKeyDown={event => {
      if (event.code === 'Escape' && palette) { setPalette(false); return }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if ((event.ctrlKey || event.metaKey) && ['KeyZ', 'KeyY'].includes(event.code)) {
        event.preventDefault()
        history(event.code === 'KeyY' || event.shiftKey ? 1 : -1)
      }
      if (event.code === 'Space' && event.target === viewport.current) { event.preventDefault(); setSpace(true) }
      if (event.code === 'Delete' && active) { event.preventDefault(); if (editing) removePoint(); else erase() }
      if (event.code === 'Escape' && editing) { finish(); setContour(undefined); return }
      if (event.code === 'Escape') { finish(); setPalette(false); setSelected(''); setFeatureId(undefined); if (narrow) setPanel(false) }
    }} onKeyUp={event => { if (event.code === 'Space') setSpace(false) }} onBlur={() => setSpace(false)}>
    <div className="cartographer-bar">
      <strong><StudyIcon name="compass" /><span>{t('Картограф')}</span></strong>
      <button type="button" aria-label={t('Отменить действие')} title={t('Отменить действие') + ' (Ctrl+Z)'}
        disabled={!map.cursor} onClick={() => history(-1)}><Icon name="undo" /></button>
      <button type="button" aria-label={t('Повторить действие')} title={t('Повторить действие') + ' (Ctrl+Y)'}
        disabled={map.cursor === map.edits.length} onClick={() => history(1)}><Icon name="redo" /></button>
      <span className="cartographer-saved">{!error && <><Icon name="check" />{t('Сохранено')}</>}</span>
      <select aria-label={t('Вид карты')} value={map.political ? 'political' : 'physical'} onChange={e => {
        const political = e.target.value === 'political'
        if (!save({ ...map, political })) return
        if (!political && tool === 'territory') chooseTool('select')
        setPalette(political && !regions.length ? 'territory' : false)
        if (narrow) setPanel(false)
      }}>
        <option value="physical">{t('Физическая')}</option>
        <option value="political">{t('Политическая')}</option>
      </select>
      <select aria-label={t('Стиль карты')} value={map.style} onChange={e => save({ ...map, style: e.target.value as MapStyle })}>
        {mapStyles.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}
      </select>
      <button type="button" aria-label={t('Скачать PNG')} title={t('Скачать PNG') + ' · ' + width + ' × ' + height}
        onClick={() => download({ width, height })}
        disabled={exporting} aria-busy={exporting}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}<span>PNG</span>
      </button>
      <button type="button" className="cartographer-svg" aria-label={t('Скачать SVG')}
        title={t('Скачать SVG')} disabled={exporting} onClick={() => download({ width, height }, 'svg')}>
        SVG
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
          <svg viewBox={'0 0 ' + width + ' ' + height} className="cartographer-symbols"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {map.layers.grid && <MapGrid width={width} height={height} />}
            <MapObjects map={map} features={features} dragged={dragged} metrics={metrics} />
            <g ref={lettering} data-layer="labels" />
          </svg>
          <canvas ref={preview} width={texture.width} height={texture.height} className="cartographer-preview" />
          {bounds && !nodes && <i className="cartographer-selection" style={{
            left: bounds.left * scale - margin, top: bounds.top * scale - margin,
            width: (bounds.right - bounds.left) * scale + margin * 2,
            height: (bounds.bottom - bounds.top) * scale + margin * 2,
            ...(active && isStamp(active.kind) && { transform: 'rotate(' + (active.angle ?? 0) + 'deg)' }),
            ...(active?.kind === 'bridge' && {
              top: bounds.top * scale - active.size * scale * .22 - 5,
              height: active.size * scale * .44 + 10,
            }),
          }} />}
          <WikiCardPreview previews={cards}>
            {map.layers.places && places.map(place => {
              const p = moving?.key === place.key ? moving : place
              return <button key={p.key} type="button" data-place={p.key} data-card-preview={tool === 'eraser' ? undefined : p.key}
                aria-pressed={selected === p.key} style={{ left: p.x * scale, top: p.y * scale }}
                onDoubleClick={() => { if (tool !== 'eraser' && cards.has(p.key)) onOpen(p.key) }}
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
          {nodes && contour && active && guide && <>
            <svg className="cartographer-path" viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true">
              <path d={guide.d} fill="none" stroke="#16352a" strokeWidth={3 / scale} />
              <path d={guide.d} fill="none" stroke="#ffdf93" strokeWidth={1.5 / scale} strokeDasharray={5 / scale} />
            </svg>
            {nodes.map((x, i) => {
              if (i % 2) return null
              const y = nodes[i + 1], mid = guide.midpoints[i / 2]
              return <span key={i}>
                <button type="button" data-knot={i} aria-pressed={contour.index === i}
                  aria-label={t('Точка контура') + ' ' + (i / 2 + 1)}
                  style={{ left: x * scale, top: y * scale }}
                  onFocus={() => setContour({ id: active.id, index: i })}
                  onClick={e => { if (!e.detail) setContour({ id: active.id, index: i }) }}
                  onKeyDown={e => {
                    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
                    e.preventDefault()
                    const step = e.shiftKey ? 10 : 1
                    changeContour(active, setPathPoint(nodes, i, {
                      x: clamp(x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0), 0, width),
                      y: clamp(y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0), 0, height),
                    }), i)
                  }} />
                {mid && Math.hypot(nodes[i + 2] - x, nodes[i + 3] - y) * scale >= 48 && <button type="button" data-knot={i + 2} data-insert=""
                  aria-label={t('Добавить точку') + ' ' + (i / 2 + 2)} title={t('Добавить точку')}
                  style={{ left: mid.x * scale, top: mid.y * scale }}
                  onClick={e => {
                    if (!e.detail) changeContour(active, setPathPoint(nodes, i + 2,
                      { x: Math.round(mid.x), y: Math.round(mid.y) }, true), i + 2)
                  }}>+</button>}
              </span>
            })}
          </>}
          {ghost && isStamp(ghost.kind) && <i className="cartographer-ghost" style={{
            left: ghost.points[0] * scale, top: ghost.points[1] * scale, width: ghost.size * scale, height: ghost.size * scale,
            transform: 'translate(-50%, -50%) rotate(' + (ghost.angle ?? 0) + 'deg)',
          }}><StampIcon kind={ghost.kind} theme={map.style} stamp={ghost.stamp} assets={map.assets} /></i>}
          {point && !blocked && !pan && !moving && tool !== 'select' && tool !== 'label' && !isStamp(tool) && !palette &&
            !(tool === 'eraser' && eraserClick) && <i className="cartographer-brush" data-eraser={tool === 'eraser' || undefined}
            style={{ left: point.x * scale, top: point.y * scale,
              width: tool === 'territory' && outline ? 6 : brush * scale, height: tool === 'territory' && outline ? 6 : brush * scale }} />}
        </div>
      </div>
      <div className="cartographer-tools" role="group" aria-label={t('Инструменты карты')}>
        {tools.map(([id, title]) => isStamp(id) || id === 'biome' || id === 'territory' ? null : <button key={id} type="button" title={t(title)} aria-label={t(title)}
          aria-expanded={(id === 'mountain' || id === 'label' || id === 'eraser') && !showPanel ? palette === id : undefined}
          aria-pressed={tool === id} onClick={() => id === 'eraser' ? chooseEraser()
            : (id === 'mountain' || id === 'label') && !showPanel ? togglePalette(id) : chooseTool(id)}>
          {id === 'hand' ? <StudyIcon name="hand" /> : <Icon name={id} />}
        </button>)}
        <button type="button" title={t('Постройки')} aria-label={t('Постройки')} aria-expanded={palette === 'buildings'}
          aria-pressed={isBuilding(tool)} onClick={() => togglePalette('buildings')}>
          <Icon name={isBuilding(tool) ? tool : 'structures'} />
        </button>
        {(['biome', 'stamp', 'territory'] as const).map(id =>
          <button key={id} type="button" title={toolName(id)} aria-label={toolName(id)} aria-expanded={palette === id}
            aria-pressed={tool === id} onClick={() => togglePalette(id)}><Icon name={id} /></button>)}
      </div>
      {palette && palette !== 'buildings' && <section className={'map-picker map-picker-' + palette} aria-label={toolName(palette)}>
        <header><Icon name={palette} /><strong>{toolName(palette)}</strong>
          <button type="button" aria-label={t('Закрыть')} onClick={() => setPalette(false)}>×</button></header>
        {palette === 'eraser' && <>
          {eraserControls}
          {!eraserClick && brushSize}
          <button type="button" className="map-wide" onClick={() => chooseTool('eraser')}>{t('Применить')}</button>
        </>}
        {palette === 'label' && <>
          <p>{t('Выберите слой и нажмите на карту, чтобы добавить название.')}</p>
          {nameLayers}
        </>}
        {palette === 'mountain' && <MountainPicker value={mountain} theme={map.style} select={id => {
          setMountain(id)
          chooseTool('mountain')
        }} />}
        {palette === 'biome' && <BiomePicker value={tool === 'biome' ? biome : undefined} select={id => {
          if (!map.layers.biomes && !save({ ...map, layers: { ...map.layers, biomes: true } })) return
          setBiome(id)
          chooseTool('biome')
        }} />}
        {palette === 'stamp' && <LibraryPicker theme={map.style} assets={map.assets} selected={stamp}
          choose={pickStamp} report={setError} upload={asset => pickStamp(asset.id, { ...map, assets: [...(map.assets ?? []), asset] })} />}
        {palette === 'territory' && <RegionPicker regions={regions} value={tool === 'territory' ? region : undefined}
          outline={outline} setOutline={setOutline} select={pickRegion} update={r => pickRegion(r.key, appendEdit(map, r))}
          retire={key => {
            if (save(appendEdit(map, { kind: 'retire', key }))) chooseTool('select')
          }} />}
      </section>}
      {palette === 'buildings' && <div className="cartographer-buildings" role="group" aria-label={t('Постройки')}>
        <div><strong>{t('Постройки')}</strong>
          <button type="button" aria-label={t('Закрыть')} onClick={() => setPalette(false)}>×</button>
        </div>
        {buildingTools.map(([kind, label]) => <button key={kind} type="button" aria-pressed={tool === kind}
          title={kind === 'bridge' ? t(bridgeHint) : undefined}
          onClick={() => chooseTool(kind)}><StampIcon kind={kind} theme={map.style} />{t(label)}</button>)}
      </div>}
      {nodes && <div className="cartographer-picked cartographer-node-actions">
        <span>{t('Перетаскивайте точки. Нажмите + для добавления.')}</span>
        <button type="button" disabled={nodes.length <= 4} onClick={removePoint} title={t('Удалить точку')} aria-label={t('Удалить точку')}>
          <StudyIcon name="trash" />
        </button>
        <button type="button" onClick={() => setContour(undefined)}><Icon name="check" />{t('Готово')}</button>
      </div>}
      {active && !nodes && <div className="cartographer-picked" role="group" aria-label={t('Выбранный объект')}>
        <Icon name={active.kind} />
        {active.kind === 'mountain'
          ? <select aria-label={t('Вид гор')} value={active.mountain ?? 'snow'}
            onChange={event => adjust({ ...active, mountain: event.currentTarget.value as MountainKind })}>
            {mountainTypes.map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}
          </select>
          : <span>{active.stamp ? stampName(active.stamp) : toolName(active.kind)}</span>}
        <button type="button" aria-label={t('Уменьшить объект')} title={t('Уменьшить объект')}
          disabled={active.size <= (lineTool(active.kind) ? 1 : 8)}
          onClick={() => adjust(active, Math.max(lineTool(active.kind) ? 1 : 8, Math.floor(active.size / 1.2)))}>−</button>
        <output>{active.size} {t('пкс')}</output>
        <button type="button" aria-label={t('Увеличить объект')} title={t('Увеличить объект')}
          disabled={active.size >= 1024} onClick={() => adjust(active, Math.min(1024, Math.ceil(active.size * 1.2)))}>+</button>
        {!isStamp(active.kind) && active.points.length >= 4 && <button type="button"
          aria-label={t('Изменить контур')} title={t('Изменить контур')} onClick={() => setContour({ id: active.id, index: 0 })}>
          <Icon name="nodes" /><output>{t('Контур')}</output>
        </button>}
        {isStamp(active.kind) && <button type="button" aria-label={t(active.kind === 'bridge' ? 'Повернуть мост' : 'Повернуть объект')}
          title={t(active.kind === 'bridge' ? 'Повернуть мост' : 'Повернуть объект')}
          onClick={() => adjust(active, active.size, ((active.angle ?? 0) + 15) % 360)}>
          <Icon name="rotate" /><output>{active.angle ?? 0}°</output>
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
      {error && !editingLabel && <div className="cartographer-error" role="alert">{t(error)}
        <button type="button" aria-label={t('Закрыть')} onClick={() => setError('')}>×</button>
      </div>}
    </div>
    <aside className="cartographer-options" ref={options} hidden={!showPanel}>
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
      {showPanel && tool === 'mountain' && <>
        <div className="cartographer-options-title"><h3>{t('Вид гор')}</h3></div>
        <MountainPicker value={mountain} theme={map.style} select={setMountain} />
      </>}
      {tool === 'mountain' && <p className="cartographer-tool-hint">{t('Нажмите для одной вершины или проведите линию хребта. Форму можно изменить через «Выбор» → «Контур».')}</p>}
      {(tool === 'biome' || tool === 'territory' || tool === 'stamp') &&
        <button type="button" className="map-current" onClick={() => togglePalette(tool)}>
          {tool === 'stamp' ? <StampIcon kind="stamp" stamp={stamp} assets={map.assets} theme={map.style} />
            : <i style={{ backgroundColor: tool === 'biome' ? biomeColor(biome) : currentRegion?.color }} />}
          <span>{toolLabel}</span>⌄
        </button>}
      {tool === 'eraser' && showPanel && eraserControls}
      {tool === 'eraser' && eraserClick ? null
        : tool === 'label' ? <p>{t('Нажмите на карту, чтобы добавить название. Перетащите подпись или нажмите на неё для правки.')}</p>
        : tool === 'territory' && outline ? <p>{t('Обведите территорию. При отпускании контур замкнётся.')}</p>
        : editing ? <p>{t('Двигайте точки мышью или стрелками. Нажмите «+» между точками, чтобы добавить изгиб. Delete удаляет выбранную точку.')}</p>
        : tool === 'select' || tool === 'hand'
        ? <p>{t(tool === 'select' ? 'Выберите объект на карте и перетащите его. Клавиша Delete удаляет выделение.'
          : 'Перетащите карту для перемещения. Колесо мыши меняет масштаб.')}</p>
        : <>
          {brushSize}
          {isStamp(tool) && <p className="cartographer-tool-hint">{t(tool === 'bridge' ? bridgeHint
            : 'Нажмите на карту, чтобы поставить объект. Для перемещения выберите стрелку.')}</p>}
        </>}
      {showPanel && palette !== 'label' && nameLayers}
      <div className="cartographer-options-title">
        <h3>{t('Слои')}</h3>
        <button type="button" aria-pressed={map.locked} title={t(map.locked ? 'Разблокировать рельеф' : 'Заблокировать рельеф')}
          aria-label={t(map.locked ? 'Разблокировать рельеф' : 'Заблокировать рельеф')} onClick={() => save({ ...map, locked: !map.locked })}>
          <Icon name={map.locked ? 'locked' : 'unlocked'} />
        </button>
      </div>
      {mapLayers.map(([id, title]) => <button type="button" key={id} className="cartographer-layer"
        aria-pressed={map.layers[id]} onClick={() => {
          if (active && featureLayer(active.kind) === id) { setFeatureId(undefined); setContour(undefined) }
          save({ ...map, layers: { ...map.layers, [id]: !map.layers[id] } })
        }}>
        <VisibilityIcon visible={map.layers[id]} />
        {id === 'biomes' ? <Icon name="biome" /> : id === 'structures' || isFeatureTool(id) ? <Icon name={id} /> : id === 'places' ? <StudyIcon name="pin" /> : id === 'grid' ? <StudyIcon name="grid" />
          : <i style={{ backgroundColor: palettes[map.style][id === 'land' ? 4 : id === 'coast' ? 3 : 0] }} />}
        {t(title)}
      </button>)}
      {(large.width !== width || large.height !== height) && <button type="button" className="cartographer-export"
        disabled={exporting} aria-busy={exporting} onClick={() => download(large)}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}
        <span>{t('Скачать PNG')} 8K<small>{large.width} × {large.height}</small></span>
      </button>}
      <button type="button" className="cartographer-export" disabled={exporting}
        onClick={() => download({ width, height }, 'overlay')}>
        <Icon name="download" />{t('Скачать SVG без фона')}
      </button>
      {!isStamp(tool) && tool !== 'label' && tool !== 'eraser' && tool !== 'mountain' && <p>{t(tool === 'road' ? 'Ведите дорогу от метки до метки или нарисуйте свободный маршрут.'
        : tool === 'forest' ? 'Нажмите для одного объекта или проведите кистью. Стрелка позволяет перемещать объекты.'
          : 'Перетащите локацию из дерева объектов на карту.')}</p>}
    </aside>
    <div className="cartographer-footer">
      <span>{point ? 'X ' + point.x + '   Y ' + point.y : width + ' × ' + height}</span>
      <span>{pan ? t('Перемещение') : tool === 'select' ? t('Выбор')
        : tool === 'eraser' ? toolLabel + ' · ' + (blocked ? t(eraserHint) : eraserName)
        : isFeatureTool(tool) || tool === 'territory' || tool === 'biome' || tool === 'label' ? toolLabel + (blocked ? ' · ' + t('Слой скрыт') : '')
        : t(map.locked ? 'Рельеф заблокирован' : !map.layers.land ? 'Слой суши скрыт'
          : tool === 'land' ? 'Кисть суши' : 'Кисть воды')}</span>
      <button type="button" aria-label={t('Уменьшить масштаб')} disabled={view.zoom <= .5} onClick={() => zoomAt(.8)}>−</button>
      <output>{Math.round(scale * 100)}%</output>
      <button type="button" aria-label={t('Увеличить масштаб')} disabled={view.zoom >= 20} onClick={() => zoomAt(1.25)}>+</button>
      <button type="button" title={t('Вписать карту')} aria-label={t('Вписать карту')} onClick={() => setView(fit)}><Icon name="fit" /></button>
    </div>
    {editingLabel && <LabelEditor state={names} map={map} draft={editingLabel} change={setEditingLabel}
      error={error} commit={commitName} close={() => { setEditingLabel(undefined); setError('') }} />}
  </section>
}
