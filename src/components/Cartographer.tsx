import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { changeYears, mapAtYear, mapDocument, politicalEdits, type MapView } from '../domain/mapHistory'
import { linkMapTimeline } from '../domain/territorialEvents'
import type { SavedTimeline } from '../data/timelineStorage'
import type { Timeline } from '../domain/timeline'
import { MapTimeline } from './MapTimeline'
import { MapThemePanel } from './MapThemePanel'
import { mapThemes, type MapTheme } from '../domain/mapRelations'
import { themeData } from '../domain/mapThemes'
import { drawOverlay } from './mapOverlay'
import { useTimelineYear } from './useTimelineYear'
import { appendEdit, clamp, featureBounds, featureLayer, featureTools, fillRegion, hitFeature, isBuilding,
  countryForPlace, isFeatureTool, isStamp, map8kSize, mapFeatures, mapLayers, mapPlaces, mapPoint, mapRegions, mapStyles, moveFeature, placeBuilding,
  mountainTypes, forestTypes, sweepFeatures, type ForestKind, type MountainKind, type BrushStroke, type BuildingKind, type FeatureStroke, type MapFeature,
  mapScopes, type MapScope, type Layer, type MapPoint, type MapSize, type MapStyle, type Place, type WorldMap } from '../domain/cartographer'
import type { MiniCardPreview, ReferenceCard } from '../domain/referenceCards'
import { cardTypeName, type AtlasCard } from '../domain/atlasCards'
import { LocationIcon, LocationPicker, type IconDraft } from './MapLocations'
import { linkBanner, useMapEmblems } from './useMapEmblems'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { WikiCardPreview } from './WikiCardPreview'
import { drawObjects, drawPlaces, mapPng, mapTexture, palettes, renderTerrain } from './mapSurface'
import { drawGroundCover } from './mapGroundCover'
import { maxPlaceSize, minPlaceSize, movePlace, placeCenterY, placeSize, resizedPlace, resizeFromCorner } from '../domain/mapPlaces'
import { drawStroke } from './mapArt'
import { areaPath, biomeColor } from './mapLandscape'
import { drawRegionLabels, hitRegion, paintRegions, regionAt, regionBoxes, regionPosition, type RegionBox } from './mapHeraldry'
import { labelSize, mapLabels, visibleLabels, type LabelEdit, type MapLabel } from '../domain/mapLabels'
import { bindRiver, nearestRiver, riverPoint } from '../domain/mapRiverNames'
import { bridgeTypes, roadTypes, type BridgeType, type RoadType, type Paving } from '../domain/cartographer'
import { roadSections, roadSlice, snapRoad, withBridges } from '../domain/mapRoads'
import { course, pointAt } from '../domain/mapPaths'
import { RiverEditor } from './RiverEditor'
import { TradeSummary } from './TradeGoods'
import { drawFeature } from './mapSymbols'
import { drawMapLabels, hitLabel, type LabelBox } from './mapLettering'
import { LabelEditor, NameLayers, VisibilityIcon } from './MapNames'
import { loadAssets } from './mapStamps'
import { MapCoastImport } from './MapCoastImport'
import { MapHeightEditor } from './MapHeightEditor'
import { biomes, isProvince, planHouse, plants, type Plant, stampById, type AreaStroke, type Biome, type Region, type RegionFill } from '../domain/mapCatalog'
import { BiomePicker, LibraryPicker, MountainPicker, RegionPicker, StampIcon } from './MapPalettes'
import { forestArtwork } from './mapForests'
import { exportSvg, placeImage, SvgPen } from './mapVector'
import { MapGrid, MapObjects, PlacementPreview } from './MapIllustration'
import { controlPath, hitPath, insertRidgeWidth, pathGuide, setPathPoint } from '../domain/mapPaths'
import './Cartographer.css'

const icons = {
  relief: 'M2 15C2 10 6 11 8 5S19 1 21 9S21 22 12 21S2 20 2 15ZM6 15C6 12 10 12 11 7S18 6 18 12S15 18 11 17S6 17 6 15ZM11 13Q13 11 14 9Q17 15 11 13Z',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2',
  nodes: 'M3 15h5v5H3zM10 3h5v5h-5zM17 14h5v5h-5zM6 15l5-7m3 0 5 6',
  eraser: 'M3 13 13 3a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L11 21H8l-5-5a2 2 0 0 1 0-3ZM7 9l8 8M10 21h11',
  label: 'M4 7V4h16v3M12 4v16M8 20h8',
  vegetation: 'M2 20h20M6 20Q6 13 2 9Q9 10 11 20Q10 9 7 4Q14 6 14 20Q15 9 22 7Q18 13 18 20',
  biome: 'M4 17Q0 5 20 3Q22 23 6 19M3 22L16 9M9 16l-1-5m4 2h5',
  stamp: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm14.5-1 4.5 4.5-4.5 4.5-4.5-4.5Z',
  territory: 'M5 22V3M5 4Q9 1 13 4T21 4V15Q17 18 13 15T5 15',
  house: 'M2 11 12 2l10 9M5 8v13h14V8M10 21v-8h4v8',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
  location: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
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
  ...featureTools, ['location', 'Добавить локацию'], ['label', 'Названия'], ['eraser', 'Ластик'], ['biome', 'Биомы'], ['vegetation', 'Низкая растительность'], ['territory', 'Территории']] as const
const eraserModes = [
  ['objects', 'Объекты и линии'], ...mapLayers.filter(([id]) => !['coast', 'grid', 'ocean', 'borders', 'provinces', 'relief'].includes(id)),
  ['water', 'Вода'], ['territory', 'Территории'], ['label', 'Названия'],
] as const
type EraserMode = typeof eraserModes[number][0]
type Tool = typeof tools[number][0]
type Palette = false | 'biome' | 'vegetation' | 'territory' | 'stamp' | 'mountain' | 'forest' | 'label' | 'eraser' | 'road' | 'location'
type Paint = BrushStroke | FeatureStroke | AreaStroke
const lineTool = (kind: Tool) => kind === 'road' || kind === 'river'
const toolName = (kind: Tool) => t(tools.find(([id]) => id === kind)![1])
const bridgeHint = 'Нажмите, чтобы поставить мост, или проведите от берега до берега.'
const fit = { zoom: 1, x: .5, y: .5 }

// River mouths, unlike stamps, are composited with the actual shoreline.
function sameTerrain(a: MapView, b: MapView) {
  if (a.territorialEvents !== b.territorialEvents || (a.territorialEvents?.length && a.asOf !== b.asOf)) return false
  if (a.overlay !== b.overlay && (!a.overlay || !b.overlay || a.overlay.colors.size !== b.overlay.colors.size ||
    [...a.overlay.colors].some(([key, color]) => b.overlay?.colors.get(key) !== color))) return false
  if (a.width !== b.width || a.height !== b.height || a.style !== b.style || a.scope !== b.scope ||
    a.political !== b.political || a.layers.river !== b.layers.river || a.layers.biomes !== b.layers.biomes ||
    a.layers.relief !== b.layers.relief ||
    a.layers.borders !== b.layers.borders || a.layers.provinces !== b.layers.provinces ||
    a.layers.land !== b.layers.land || a.layers.ocean !== b.layers.ocean ||
    a.layers.grid !== b.layers.grid || a.layers.coast !== b.layers.coast) return false
  const terrain = (map: MapView, i: number) => {
    if (i >= map.cursor) return
    const edit = map.edits[i]
    if (edit.year !== undefined && map.asOf !== undefined && edit.year > map.asOf) return
    if (['land', 'water', 'islands', 'plain', 'coastline', 'heightmap', 'biome', 'region', 'retire', 'territory', 'river'].includes(edit.kind)) return edit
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
  | { kind: 'pan'; left: number; top: number; inspect?: boolean; pin?: string }
  | { kind: 'paint'; stroke: Paint; from?: Place }
  | { kind: 'erase'; candidates: MapFeature[]; targets: Set<number>; last: MapPoint; radius: number }
  | { kind: 'unpin'; edit: { kind: 'remove' | 'removeLabel'; key: string } }
  | { kind: 'building'; building: BuildingKind | 'stamp'; size: number; anchor: MapPoint }
  | { kind: 'drag'; feature: MapFeature; anchor: MapPoint }
  | { kind: 'knot'; feature: MapFeature; points: number[]; index: number; insert: boolean }
  | { kind: 'move'; place: Place; anchor: MapPoint }
  | { kind: 'resizePlace'; place: Place }
  | { kind: 'regionLabel'; box: RegionBox; anchor: MapPoint }
  | { kind: 'label'; label: MapLabel; anchor: MapPoint }
)

export default function Cartographer({ map: savedMap, timelines, reference, openTimeline, records, linked, otherCards, views, viewKey, dragType, onSave, onOpen }: {
  reference: Timeline | null
  timelines: SavedTimeline[]; openTimeline: (id: string) => void
  map: WorldMap; records: ReferenceCard[]; dragType: string
  otherCards: AtlasCard[]; views: Map<string, typeof fit>; viewKey: string
  linked: ReadonlyMap<string, string[]>
  onSave: (next: WorldMap) => void; onOpen: (key: string) => void
}) {
  const timeline = timelines.find(item => item.id === savedMap.timelineId)
  const { year, selectYear } = useTimelineYear(timeline?.id, timeline?.timeline)
  const dates = useMemo(() => changeYears(savedMap), [savedMap])
  const map = useMemo(() => mapAtYear(savedMap, year), [savedMap, year])
  // Reuse the rendered landscape between milestones. New edits always use the actual selected year.
  const frameYear = year === undefined ? undefined : dates.findLast(date => date <= year) ?? timeline?.timeline.startYear
  const baseFrame = useMemo(() => mapAtYear(savedMap, frameYear), [savedMap, frameYear])
  const [focusCountry, setFocusCountry] = useState('')
  const [filter, setFilter] = useState('')
  const root = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLCanvasElement>(null)
  const cover = useRef<SVGGElement>(null)
  const ground = useRef<ReturnType<typeof renderTerrain> | undefined>(undefined)
  const previousTerrain = useRef<{ map: WorldMap; skipRiver?: number } | undefined>(undefined)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const lettering = useRef<SVGGElement>(null)
  const metrics = useMemo(() => document.createElement('canvas').getContext('2d')!, [])
  const preview = useRef<HTMLCanvasElement>(null)
  const navigator = useRef<HTMLCanvasElement>(null)
  const options = useRef<HTMLElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const plan = map.scope === 'location'
  const [importing, setImporting] = useState(false)
  const [heightEditor, setHeightEditor] = useState(false)
  const [tool, setTool] = useState<Tool>(plan ? 'select' : 'land')
  const [eraser, setEraser] = useState<EraserMode>('objects')
  const [palette, setPalette] = useState<Palette>(false)
  const [stamp, setStamp] = useState('')
  const [mountain, setMountain] = useState<MountainKind>('snow')
  const [forestArea, setForestArea] = useState(false)
  const [density, setDensity] = useState(80)
  const [treeSize, setTreeSize] = useState(100)
  const [ridgeSpline, setRidgeSpline] = useState(false)
  const [forest, setForest] = useState<ForestKind>('mixed')
  const [surfaceType, setSurfaceType] = useState<RoadType>('classic')
  const [section, setSection] = useState<Paving>()
  const [riverEdit, setRiverEdit] = useState<{ id: number; at: number }>()
  const [spline, setSpline] = useState(false)
  const [roadPoints, setRoadPoints] = useState<number[]>([])
  const [waterMask, setWaterMask] = useState<ReturnType<typeof renderTerrain>>()
  const [plant, setPlant] = useState<Plant | ''>('grass')
  const [biome, setBiome] = useState<Biome | ''>('meadow')
  const [region, setRegion] = useState('')
  const [outline, setOutline] = useState(false)
  const [fill, setFill] = useState<RegionFill>()
  const [images, setImages] = useState<Map<string, ImageBitmap>>()
  const [placing, setPlacing] = useState<FeatureStroke>()
  const [drawing, setDrawing] = useState(false)
  const short = Math.min(map.width, map.height)
  const [sizes, setSizes] = useState(() => ({
    terrain: 50, vegetation: 50, eraser: Math.round(short / 22), mountain: Math.round(short * .095), forest: Math.round(short * .088),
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
  const [iconDraft, setIconDraft] = useState<IconDraft>()
  const [placingLocation, setPlacingLocation] = useState<Place>()
  const labelBoxes = useRef<LabelBox[]>([])
  const [labelLayer, setLabelLayer] = useState('names')
  const [editingLabel, setEditingLabel] = useState<MapLabel>()
  const [movingLabel, setMovingLabel] = useState<MapLabel>()
  const [movingRegion, setMovingRegion] = useState<RegionBox>()
  const [regionDraft, previewRegion] = useState<Region>()
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [space, setSpace] = useState(false)
  const [panel, setPanel] = useState<boolean>()
  const [narrow, setNarrow] = useState(false)
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [view, setView] = useState(() => views.get(viewKey) ?? fit)
  const [viewing, setViewing] = useState(() => views.has(viewKey))
  const [info, setInfo] = useState<{ name: string; type: string; point: MapPoint; trade?: Region['trade']; card?: string }>()
  const [linking, setLinking] = useState<number>()
  const { width, height } = map
  const terrain = useMemo(() => ({ width, height, water: waterMask }), [width, height, waterMask])
  const large = map8kSize(map)
  const showPanel = !viewing && (panel ?? !narrow)
  const scale = Math.max(.01, Math.min((area.width - 32) / width, (area.height - 32) / height)) * view.zoom
  const w = width * scale, h = height * scale
  const left = area.width / 2 - w * view.x, top = area.height / 2 - h * view.y
  const texture = useMemo(() => mapTexture({ width, height }), [width, height])
  const locations = useMemo(() => records.filter(card => card.type === 'location'), [records])
  const organizations = useMemo(() => records.filter(card => card.type === 'organization')
    .map(card => card.factionBanner ? { ...card, banner: card.factionBanner } : card), [records])
  const cards = useMemo(() => new Map(locations.map(card => [card.id, card])), [locations])
  const directory = useMemo(() => new Map([...records, ...otherCards].map(card => [card.id, card])), [records, otherCards])
  const places = useMemo(() => mapPlaces(savedMap).map(place => ({
    ...place, name: cards.get(place.key)?.title ?? place.name,
  })), [savedMap, cards])
  const picked = map.layers.places && (moving ?? places.find(place => place.key === selected))
  const pickedSize = picked ? placeSize(map, picked) : 0
  const original = useMemo(() => mapFeatures(savedMap), [savedMap])
  const draggedRoad = dragged?.kind === 'road' ? dragged : undefined
  const features = useMemo(() => {
    const list = draggedRoad ? original.map(f => f.id === draggedRoad.id ? draggedRoad : f) : original
    return waterMask ? withBridges(savedMap, list, waterMask) : list
  }, [savedMap, original, waterMask, draggedRoad])
  const names = useMemo(() => mapLabels(savedMap, t('Основной')), [savedMap])
  const currentLayer = names.layers.get(labelLayer) ?? [...names.layers.values()].find(layer => layer.visible)
    ?? names.layers.values().next().value
  const labelPreview = movingLabel ?? editingLabel
  const regions = useMemo(() => mapRegions(baseFrame).map(r => linkBanner(r, organizations)), [baseFrame, organizations])
  const thematic = useMemo(() => baseFrame.theme
    ? themeData(baseFrame, regions, places, reference, focusCountry, filter) : undefined,
  [baseFrame, regions, places, reference, focusCountry, filter])
  const frame = useMemo(() => thematic ? { ...baseFrame, overlay: thematic.overlay } : baseFrame, [baseFrame, thematic])
  const locationPreviews = useMemo(() => {
    const result = new Map<string, MiniCardPreview>(cards)
    const byRegion = new Map(regions.map(region => [region.key, region]))
    const history = politicalEdits(frame)
    const byName = new Map<string, ReferenceCard | undefined>()
    for (const card of locations) {
      const name = card.title.trim().toLocaleLowerCase('ru')
      byName.set(name, byName.has(name) ? undefined : card)
    }
    for (const place of places) {
      // Older pins may have been placed by name, before a card was created.
      const card = cards.get(place.key) ?? byName.get(place.name.trim().toLocaleLowerCase('ru'))
      const fact = (name: string) => card?.facts?.find(([key]) => key === name)?.[1]
      const country = countryForPlace(frame, byRegion, place, history)
      result.set(place.key, { title: place.name, image: card?.image || placeImage(frame, place.stamp, place.parts),
        facts: [
          ['Локация', fact('Тип') || (place.stamp ? t(stampById.get(place.stamp)?.name ?? place.name) : place.name)],
          ['Население', fact('Население') ?? t('Нет данных')],
          ['Государство', country?.name || (frame.asOf === undefined || !dates.length ? fact('Государство') : undefined) || t('Не указано')],
          ...(thematic?.locationText.has(place.key) && frame.theme !== 'population'
            ? [[t(mapThemes.find(([key]) => key === frame.theme)![1]), thematic.locationText.get(place.key)] as const] : []),
        ],
      })
    }
    return result
  }, [cards, locations, places, frame, regions, dates, thematic])
  const emblems = useMapEmblems(regionDraft ? [...regions, regionDraft] : regions, organizations, map.assets)
  const ownership = useMemo(() => {
    // Grid cells index the region list from the previous paint until the layout effect runs.
    const layout = waterMask?.labels
    if (!layout || layout.regions.length !== regions.length || layout.regions.some((r, i) => r.key !== regions[i].key)) return
    return { ...layout, regions }
  }, [waterMask, regions])
  const regionLabels = useMemo(() => regionBoxes(metrics, frame, ownership), [metrics, frame, ownership])
  const shownLabels = useMemo(() => regionDraft && ownership
    ? regionBoxes(metrics, frame, { ...ownership, regions: regions.map(r => r.key === regionDraft.key ? regionDraft : r) })
    : regionLabels, [regionDraft, ownership, regions, regionLabels, metrics, frame])
  const pickedRegion = regionLabels.find(box => selected === 'region:' + box.region.key)
  const overRegion = point && (tool === 'select' || tool === 'label') && hitRegion(regionLabels, point, 3 / scale)
  const currentRegion = regions.find(r => r.key === region)
  const [previousFrame, setPreviousFrame] = useState({ year, changes: map.territorialEvents })
  if (previousFrame.year !== year || previousFrame.changes !== map.territorialEvents) {
    setPreviousFrame({ year, changes: map.territorialEvents })
    setInfo(undefined)
    previewRegion(undefined)
    if (fill?.owner && !regions.some(r => r.key === fill.owner)) {
      setFill(undefined)
      setTool('select')
    }
  }
  const draggedRiver = dragged?.kind === 'river' ? dragged : undefined
  const skipRiver = draggedRiver?.id
  function stampName(id = '') {
    return map.assets?.find(a => a.id === id)?.name ?? t(stampById.get(id)?.name ?? 'Библиотека объектов')
  }
  function makeStamp(kind: BuildingKind | 'stamp', size: number, start: MapPoint, end: MapPoint): FeatureStroke {
    return kind === 'stamp' ? { kind, stamp, size, points: [end.x, end.y] } : placeBuilding(kind, size, start, end, scale)
  }
  const active = dragged ?? features.find(item => item.id === featureId)
  const shownRiver = active?.kind === 'river' && !dragged ? waterMask?.routes.find(r => r.id === active.id) : undefined
  const selectedRiver = riverEdit?.id === active?.id ? shownRiver : undefined
  const channel = selectedRiver && course(selectedRiver)
  const widthPoint = channel && riverEdit && riverEdit.at > 0 && pointAt(channel, channel.at(-1)!.distance *
    (selectedRiver?.mouth === 0 ? 100 - riverEdit.at : riverEdit.at) / 100)
  const range = active?.kind === 'road' && section?.target === active.id ? section : undefined
  const segment = active && range ? roadSlice(course(active), range.from, range.to) : undefined
  const draftRoad = active && range ? { ...active, sections: [...(active.sections ?? []), range] } : undefined
  const editing = active && active.id === contour?.id
  const nodes = useMemo(() => editing && active ? active.reshaped ? active.points : controlPath(active) : undefined, [active, editing])
  const guide = nodes && active && pathGuide(nodes, lineTool(active.kind) || active.kind === 'mountain', active.closed)
  const bounds = active && featureBounds(shownRiver ?? active)
  const margin = active ? active.size * .53 * scale + 5 : 0
  const sizeTool = palette === 'eraser' || palette === 'forest' || palette === 'road' ? palette : tool
  const sizeKey = isFeatureTool(sizeTool) || sizeTool === 'biome' || sizeTool === 'vegetation' || sizeTool === 'territory' || sizeTool === 'eraser' ? sizeTool : 'terrain'
  const brush = sizes[sizeKey]
  const sizeTitle = t(sizeTool === 'river' ? 'Ширина устья' : sizeTool === 'road' ? 'Ширина линии' : isFeatureTool(sizeTool) && sizeTool !== 'forest' ? 'Размер объекта' : 'Размер кисти')
  const maxSize = Math.min(1024, Math.round(short * (lineTool(sizeTool) ? .06 : isFeatureTool(sizeTool) ? .35 : .5)))
  const minSize = lineTool(sizeTool) ? 1 : isFeatureTool(sizeTool) ? Math.max(8, Math.round(short / 80)) : 4
  const eraserName = t(eraserModes.find(([id]) => id === eraser)![1])
  const eraserTerrain = eraser === 'land' || eraser === 'water'
  const eraserClick = eraser === 'label' || eraser === 'places'
  const territoriesHidden = !map.political || !map.layers.land || !(map.layers.borders || map.layers.provinces)
  const eraserBlocked = eraserTerrain ? map.locked || !map.layers.land
    : eraser === 'territory' ? territoriesHidden
    : eraser === 'vegetation' ? !map.layers.land || !map.layers.vegetation
    : eraser === 'biomes' ? !map.layers.land || !map.layers.biomes
    : eraser === 'label' ? ![...names.layers.values()].some(layer => layer.visible)
    : eraser !== 'objects' && !map.layers[eraser]
  const eraserHint = eraserBlocked ? eraserTerrain && map.locked ? 'Рельеф заблокирован'
    : eraser === 'territory' && !map.political ? 'Включите политическую карту.' : 'Слой скрыт'
    : eraser === 'land' ? 'Стирайте сушу, чтобы открыть воду.'
    : eraser === 'water' ? 'Стирайте воду, чтобы вернуть сушу.'
    : eraser === 'label' ? 'Нажмите на название, чтобы убрать его с карты.'
    : eraser === 'places' ? 'Нажмите на метку. Карточка локации останется в справочнике.'
    : eraser === 'biomes' || eraser === 'vegetation' || eraser === 'territory' ? 'Проведите кистью по области, которую нужно очистить.'
    : 'Объекты и штрихи удаляются целиком. Одно движение можно отменить за один шаг.'
  const blocked = tool === 'eraser' ? eraserBlocked : tool === 'forest' ? !map.layers.forest || !map.layers.land
    : isFeatureTool(tool) ? !map.layers[featureLayer(tool)]
    : tool === 'label' ? !currentLayer?.visible
    : tool === 'vegetation' ? !map.layers.land || !map.layers.vegetation
    : tool === 'biome' ? !map.layers.land || !map.layers.biomes
    : tool === 'territory' ? territoriesHidden || (!!fill?.owner && !map.layers.provinces) ||
      (currentRegion ? !map.layers[isProvince(currentRegion) ? 'provinces' : 'borders'] : !!region)
    : (tool === 'land' || tool === 'water') && (map.locked || !map.layers.land)
  const toolLabel = tool === 'biome' ? t(biome ? biomes.find(([id]) => id === biome)![1] : 'Стереть биом')
    : tool === 'vegetation' ? t(plants.find(([id]) => id === plant)?.[1] ?? 'Стереть растительность')
    : tool === 'label' && currentLayer ? t('Названия') + ' · ' + currentLayer.name
    : tool === 'mountain' ? t(mountainTypes.find(([id]) => id === mountain)![1])
    : tool === 'territory' ? fill ? t('Заливка') : currentRegion?.name ?? t(region ? 'Выберите территорию' : 'Стереть территорию')
    : tool === 'stamp' ? stampName(stamp) : toolName(tool)
  const pan = viewing || space || tool === 'hand'
  const plotting = (tool === 'road' && spline || tool === 'mountain' && ridgeSpline) && !blocked && !viewing
  const snapping = !pan && !blocked && !palette && (tool === 'road' || (editing && active?.kind === 'road'))
  const snap = point && snapping ? roadTarget(point, active?.id) : undefined
  const cursor = snap ?? point
  const draftPoints = cursor && !pan && roadPoints.length ? [...roadPoints, cursor.x, cursor.y] : roadPoints
  const symbolBrush = tool === 'mountain' || tool === 'forest'
  function placementPreview(): FeatureStroke | undefined {
    if (placing) return placing
    if (!point || drawing || blocked || pan || moving || palette) return
    if (tool === 'mountain' && plotting && draftPoints.length >= 4)
      return { kind: tool, size: brush, points: draftPoints, mountain, spline: true }
    if (symbolBrush) return { kind: tool, size: brush, points: [point.x, point.y],
      ...(tool === 'mountain' ? { mountain } : { forest, density, treeSize }) }
    if (isStamp(tool) && (!active || Math.hypot(point.x - active.points[0], point.y - active.points[1]) * scale > 5)) {
      return makeStamp(tool, brush, point, point)
    }
  }
  const ghost = placementPreview()

  function toggleView() {
    finish()
    chooseTool('select')
    setInfo(undefined)
    setError('')
    setViewing(!viewing)
    if (viewing) views.delete(viewKey)
    else views.set(viewKey, view)
    viewport.current?.focus({ preventScroll: true })
  }

  function onLand(p: MapPoint) {
    if (!waterMask) return true
    const x = Math.min(waterMask.width - 1, Math.floor(p.x * waterMask.width / width))
    const y = Math.min(waterMask.height - 1, Math.floor(p.y * waterMask.height / height))
    return !!waterMask.dry[y * waterMask.width + x]
  }

  function openCard(key: string) {
    views.set(viewKey, view)
    onOpen(key)
  }

  function inspect(p: MapPoint, pin?: string) {
    setInfo(undefined)
    const place = places.find(item => item.key === pin)
    let region = !place ? hitRegion(regionLabels, p, 3 / scale)?.region : undefined
    const label = !place && !region ? hitLabel(labelBoxes.current, p, 3 / scale)?.label : undefined
    let feature = !place && !region ? hitFeature(features, p, 5 / scale, onLand) : undefined
    if (!place && !region && (label?.river || !feature || feature.kind === 'river')) {
      const id = label?.river?.id ?? nearestRiver(ground.current?.routes ?? [], p, 5 / scale)?.route.id
      feature = features.find(item => item.id === id)
    }
    if (!place && !region && !feature && !label) region = regionAt(ownership, map, p)
    const key = place?.key ?? (region ? region.organization : feature?.card)
    const card = key && directory.has(key) ? key : undefined
    if (card && !region?.trade && !(region && thematic)) return openCard(card)
    if (place) setInfo({ name: place.name, type: t('Локация'), point: place })
    else if (region) {
      const owner = regions.find(r => r.key === region.parent)
      const type = isProvince(region) ? t('Провинция') : t('Государство')
      const detail = thematic?.territoryText.get(region.key)
      setInfo({ name: region.name, type: [type, owner?.name, detail].filter(Boolean).join(' · '), point: p, trade: region.trade, card })
    } else if (feature) setInfo({ name: feature.stamp ? stampName(feature.stamp) : label ? label.name : toolName(feature.kind),
      type: t('Объект карты'), point: p })
    else if (label) setInfo({ name: label.name, type: t('Названия'), point: p })
  }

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
    if (!previous || previous.skipRiver !== skipRiver || !sameTerrain(previous.map, frame)) {
      ground.current = renderTerrain(surface.current!, frame, texture, skipRiver)
      const { land } = ground.current
      setWaterMask(ground.current)
      const mask = maskRef.current ??= document.createElement('canvas')
      mask.width = texture.width
      mask.height = texture.height
      const ctx = mask.getContext('2d')!
      const alpha = ctx.createImageData(mask.width, mask.height)
      for (let i = 0; i < land.length; i++) alpha.data[i * 4 + 3] = land[i] * 255
      ctx.putImageData(alpha, 0, 0)
    }
    previousTerrain.current = { map: frame, skipRiver }
  }, [frame, texture, skipRiver])

  useLayoutEffect(() => {
    const group = cover.current!
    group.replaceChildren()
    drawGroundCover(new SvgPen(group, metrics), frame, ground.current!)
  }, [frame, metrics, skipRiver])

  useLayoutEffect(() => {
    if (!emblems.assets?.length) return
    let live = true
    const promise = loadAssets(emblems.assets)
    promise.then(loaded => { if (live) setImages(loaded) }, () => { if (live) setError('Не удалось открыть изображение карты.') })
    return () => {
      live = false
      promise.then(loaded => loaded.forEach(image => image.close()), () => {})
    }
  }, [emblems.assets])

  useLayoutEffect(() => {
    const group = lettering.current!
    group.replaceChildren()
    const pen = new SvgPen(group, metrics, emblems.assets)
    paintRegions(pen, shownLabels, movingRegion)
    const routes = ground.current?.routes ?? []
    labelBoxes.current = drawMapLabels(pen, frame, visibleLabels(names, labelPreview),
      draggedRiver ? [...routes, draggedRiver] : routes, labelPreview?.key)
    drawOverlay(pen, frame)
  }, [frame, metrics, names, labelPreview, draggedRiver, shownLabels, movingRegion, emblems.assets])

  useLayoutEffect(() => {
    const mini = navigator.current!
    const overview = mini.getContext('2d')!
    overview.setTransform(mini.width / width, 0, 0, mini.height / height, 0, 0)
    overview.clearRect(0, 0, width, height)
    overview.drawImage(surface.current!, 0, 0, width, height)
    drawGroundCover(overview, frame, ground.current!)
    drawObjects(overview, features, frame, images, terrain)
    drawRegionLabels(overview, frame, ownership, images)
    drawMapLabels(overview, frame, visibleLabels(names), ground.current?.routes)
    drawOverlay(overview, frame)
    drawPlaces(overview, frame, places, images)
  }, [frame, features, width, height, images, names, places, terrain, ownership])

  function save(next: WorldMap) {
    if (viewing) return false
    try { onSave(mapDocument(next)); setError(''); return true }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить карту.'); return false }
  }

  function chooseTool(id: Tool) {
    setRiverEdit(undefined)
    setError('')
    setRoadPoints([])
    setFill(undefined)
    setLinking(undefined)
    if (id !== 'location') setPlacingLocation(undefined)
    setSection(undefined)
    setContour(undefined)
    if (id === 'mountain' || id === 'forest' || id === 'label' || id === 'eraser') options.current?.scrollTo(0, 0)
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

  function addLocation() {
    chooseTool('select')
    togglePalette('location')
  }

  const heightBlocked = map.locked || !map.layers.land || !waterMask
  function openHeights() {
    if (heightBlocked) return
    chooseTool('select')
    setHeightEditor(true)
  }

  function chooseEraser() {
    // Start on the last painted layer. Switching to the eraser on an existing map defaults to symbols.
    if (tool !== 'eraser') {
      const last = map.edits[map.cursor - 1]
      setEraser(last?.kind === tool && (tool === 'land' || tool === 'water' || tool === 'territory' || tool === 'label')
        ? tool : tool === 'biome' ? 'biomes' : tool === 'vegetation' ? 'vegetation' : 'objects')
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
    if (edit.kind === 'label' && edit.river) {
      const { id, at } = edit.river
      const route = ground.current?.routes.find(r => r.id === id)
      if (route) edit = { ...edit, ...riverPoint(route, at) }
    }
    if (!save(appendEdit(map, edit))) return false
    if (edit.kind === 'label') setLabelLayer(edit.layer)
    return true
  }

  function addLabel(p: MapPoint, match = nearestRiver(ground.current?.routes ?? [], p, 9 / scale)) {
    if (!currentLayer?.visible) {
      setError(currentLayer ? 'Сначала покажите слой названий.' : 'Сначала создайте слой названий.')
      if (!showPanel) togglePalette('label')
      return
    }
    setError('')
    const previous = [...names.labels.values()].findLast(label => label.layer === currentLayer.key)
    const style = match ? 'river' : previous?.style ?? 'plain'
    const label: MapLabel = { kind: 'label', key: crypto.randomUUID(), layer: currentLayer.key, name: '', style,
      size: previous?.style === style ? previous.size : labelSize(map, style), rotation: 0, ...p }
    setEditingLabel(match ? bindRiver(label, match) : label)
  }

  function nameRiver(id: number) {
    const route = ground.current?.routes.find(r => r.id === id)
    if (!route) return
    const existing = [...names.labels.values()].find(label => label.river?.id === id && label.layer === currentLayer?.key)
    if (existing && currentLayer?.visible) setEditingLabel({ ...existing, ...riverPoint(route, existing.river!.at) })
    else addLabel(riverPoint(route, .5), { route, at: .5 })
  }

  function toggleBinding(label: MapLabel) {
    if (label.river) {
      const box = labelBoxes.current.find(b => b.label.key === label.key)
      setEditingLabel({ ...label, river: undefined, x: clamp(Math.round(box?.x ?? label.x), 0, width),
        y: clamp(Math.round(box?.y ?? label.y), 0, height) })
    } else {
      const match = nearestRiver(ground.current?.routes ?? [], label)
      if (match) setEditingLabel(bindRiver(label, match))
    }
  }

  function moveLabel(g: Extract<Gesture, { kind: 'label' }>, p: MapPoint) {
    const moved = { ...g.label, x: clamp(g.label.x + p.x - g.anchor.x, 0, width),
      y: clamp(g.label.y + p.y - g.anchor.y, 0, height) }
    if (!g.label.river) return moved
    const route = ground.current?.routes.find(r => r.id === g.label.river!.id)
    const match = route && nearestRiver([route], moved)
    return match ? bindRiver(moved, match) : g.label
  }

  function pickStamp(id: string, next = map) {
    if (next !== map || !map.layers.stamp) {
      if (!save({ ...next, layers: { ...next.layers, stamp: true } })) return
    }
    setStamp(id)
    chooseTool('stamp')
  }

  function pickRegion(id: string, next = map) {
    const target = mapRegions(next).find(r => r.key === id)
    const layer = target && isProvince(target) ? 'provinces' : 'borders'
    if (target && !next.layers[layer]) next = { ...next, layers: { ...next.layers, [layer]: true } }
    if ((next !== map || !next.political) && !save({ ...next, political: true })) return
    setRegion(id)
    chooseTool('territory')
  }

  function startFill(value: RegionFill) {
    if (!map.political || (!map.layers.provinces && (!map.layers.borders || value.owner))) {
      const layers = { ...map.layers, provinces: true, borders: !map.political || !value.owner || map.layers.borders }
      if (!save({ ...map, political: true, layers })) return
    }
    setRegion('')
    chooseTool('territory')
    setFill(value)
  }

  function eraseLayer(p: MapPoint) {
    const hit = regionAt(ownership, map, p)
    return !map.layers.borders || (hit && isProvince(hit)) ? 'provinces' : 'borders'
  }

  function layerVisible(id: Layer) {
    return map.layers[id] && (id !== 'borders' && id !== 'provinces' || !!map.political)
  }

  function toggleLayer(id: Layer) {
    if ((id === 'borders' || id === 'provinces') && !map.political) {
      const layers = { ...map.layers, [id]: true }
      if (save({ ...map, political: true, layers }) && !regions.length) togglePalette('territory')
      return
    }
    if (active && (active.crossing || featureLayer(active.kind) === id)) {
      setFeatureId(undefined)
      setContour(undefined)
      setSection(undefined)
    }
    if (id === 'places' || id === 'borders' || id === 'provinces' || id === 'land') setSelected('')
    save({ ...map, layers: { ...map.layers, [id]: !map.layers[id] } })
  }

  async function download(size: MapSize, format: 'png' | 'svg' | 'overlay' = 'png') {
    if (emblems.pending) return
    // Disabling the focused export button would otherwise send Ctrl+Z / Ctrl+Y outside the map.
    viewport.current?.focus({ preventScroll: true })
    setExporting(true)
    try {
      const illustrated = { ...map, overlay: thematic?.overlay, assets: emblems.assets,
        edits: map.edits.map(e => e.kind === 'region' ? linkBanner(e, organizations) : e) }
      const file = format === 'png' ? await preparePng(illustrated, places, size)
        : await exportSvg(illustrated, places, { ...ground.current!, labels: ownership }, format === 'overlay' ? undefined
          : preparePng({ ...frame, layers: { ...map.layers, grid: false } }, [], size, true))
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = map.name + (year === undefined ? '' : ' - ' + year) + (format === 'overlay' ? '-layers.svg' : format === 'svg' ? '.svg'
        : size.width === width && size.height === height ? '.png' : '-8K.png')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    } catch { setError(format === 'png' ? 'Не удалось создать PNG. Попробуйте ещё раз.' : 'Не удалось создать SVG. Попробуйте ещё раз.') }
    finally { setExporting(false) }
  }

  function history(step: number) {
    setSection(undefined)
    const cursor = map.cursor + step
    if (!gesture.current && cursor >= 0 && cursor <= map.edits.length) {
      setContour(undefined)
      if (!cursor || cursor === map.edits.length) viewport.current?.focus({ preventScroll: true })
      const date = map.edits[Math.min(cursor, map.cursor)].year
      if (save({ ...map, cursor }) && date !== undefined) selectYear(date)
      setSelected('')
      setFeatureId(undefined)
    }
  }

  function sizeBridge(feature: MapFeature, delta: number) {
    if (!feature.crossing) return
    save(appendEdit(map, { kind: 'bridgeStyle', target: feature.crossing.road, at: feature.crossing.at,
      design: feature.design ?? 'timber', scale: clamp((feature.bridgeScale ?? 100) + delta, 50, 250) }))
  }

  function adjust(feature: MapFeature, size = feature.size, angle = feature.angle) {
    if (feature.kind === 'forest' && !forestArtwork({ ...feature, size }, terrain).visible) {
      setError('Рисуйте лес на суше.')
      return false
    }
    return save(appendEdit(map, { kind: 'adjust', target: feature.id, x: feature.points[0], y: feature.points[1],
      size, angle, mountain: feature.mountain, forest: feature.forest, source: feature.source,
      density: feature.density, treeSize: feature.treeSize, ridgeWidths: feature.ridgeWidths,
      profile: feature.profile, points: feature.reshaped ? feature.points : undefined }))
  }

  function changeContour(feature: MapFeature, points: number[], index: number) {
    if (points.every((value, i) => value === points[i % 2])) { setError('Разнесите точки контура.'); return }
    const ridgeWidths = feature.ridgeWidths && points.length > feature.ridgeWidths.length * 2
      ? insertRidgeWidth(feature.ridgeWidths, index) : feature.ridgeWidths
    if (adjust({ ...feature, ridgeWidths, points, reshaped: true })) setContour({ id: feature.id, index })
  }

  function finishRidgeWidth() {
    if (dragged?.kind === 'mountain' && !gesture.current) {
      adjust(dragged)
      setDragged(undefined)
    }
  }

  function removePoint() {
    if (!active || !nodes || !contour || nodes.length <= 4 || gesture.current) return
    const next = nodes.slice()
    next.splice(contour.index, 2)
    const ridgeWidths = active.ridgeWidths?.slice()
    ridgeWidths?.splice(contour.index / 2, 1)
    changeContour({ ...active, ridgeWidths }, next, Math.min(contour.index, next.length - 2))
  }

  function erase() {
    if (!active || gesture.current) return
    if (active.crossing) save(appendEdit(map, { kind: 'bridgeStyle', target: active.crossing.road, at: active.crossing.at, design: 'none' }))
    else save(appendEdit(map, { kind: 'erase', target: active.id }))
    setFeatureId(undefined)
  }

  function center(x: number, y: number, zoom = view.zoom) {
    setView({ x: clamp(x, 0, 1), y: clamp(y, 0, 1), zoom })
  }

  function zoomAt(factor: number, x = area.width / 2, y = area.height / 2) {
    if (gesture.current) return
    const zoom = clamp(view.zoom * factor, .5, 20)
    const delta = 1 - view.zoom / zoom
    const cx = clamp(view.x + (x - area.width / 2) * delta / w, 0, 1)
    const cy = clamp(view.y + (y - area.height / 2) * delta / h, 0, 1)
    center(cx, cy, zoom)
    if (point) {
      const px = cx + (x - area.width / 2) / w * view.zoom / zoom
      const py = cy + (y - area.height / 2) / h * view.zoom / zoom
      setPoint(px >= 0 && px <= 1 && py >= 0 && py <= 1
        ? { x: Math.round(px * width), y: Math.round(py * height) } : undefined)
    }
  }

  function position(event: { clientX: number; clientY: number }) {
    return mapPoint(map, surface.current!.getBoundingClientRect(), event.clientX, event.clientY)
  }

  function moveRegion(g: Extract<Gesture, { kind: 'regionLabel' }>, p: MapPoint) {
    return regionPosition(map, g.box, { x: g.box.x + p.x - g.anchor.x, y: g.box.y + p.y - g.anchor.y })
  }

  function changePlaceSize(size: number) {
    if (!picked || gesture.current) return
    const next = resizedPlace(map, picked, size)
    if (next.size !== pickedSize) save(appendEdit(map, next))
  }

  function resizePlace(g: Extract<Gesture, { kind: 'resizePlace' }>, e: PointerEvent) {
    return resizeFromCorner(map, g.place, (e.clientX - g.start.x) / scale, (e.clientY - g.start.y) / scale)
  }

  function roadTarget(p: MapPoint, exclude?: number) {
    const place = map.layers.places && places.find(place => Math.hypot(place.x - p.x, place.y - p.y) * scale < 12)
    return place || snapRoad(features, p, 10 / scale, exclude)
  }

  function finishSpline() {
    if (!plotting || roadPoints.length < 4) return
    const stroke: FeatureStroke = tool === 'mountain'
      ? { kind: 'mountain', spline: true, points: roadPoints, mountain, size: brush }
      : { kind: 'road', spline: true, points: roadPoints, surface: surfaceType, size: brush }
    if (save(appendEdit(map, stroke))) {
      chooseTool('select')
      setFeatureId(map.cursor)
      setContour({ id: map.cursor, index: 0 })
    }
  }

  function knotPosition(g: Extract<Gesture, { kind: 'knot' }>, p: MapPoint) {
    return g.feature.kind === 'road' ? roadTarget(p, g.feature.id) ?? p : p
  }

  function paint(stroke: Paint, p: MapPoint, end = false) {
    const coords = stroke.points
    const target = stroke.kind === 'road' ? roadTarget(p) : undefined
    if (target && (!coords.length || end)) {
      // Drop the pointer samples between the junction and a slightly overshooting cursor.
      const reach = Math.hypot(target.x - p.x, target.y - p.y)
      while (coords.length > 2 && Math.hypot(coords.at(-2)! - target.x, coords.at(-1)! - target.y) <= reach) {
        coords.length -= 2
      }
      p = target
    }
    const x = coords.at(-2), y = coords.at(-1)
    if (x === p.x && y === p.y) return
    coords.push(p.x, p.y)
    const ctx = preview.current!.getContext('2d')!
    ctx.setTransform(texture.width / width, 0, 0, texture.height / height, 0, 0)
    if (stroke.kind === 'biome' || stroke.kind === 'vegetation' || stroke.kind === 'territory') {
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalAlpha = .68
      ctx.fillStyle = ctx.strokeStyle = (stroke.kind === 'biome' ? biomeColor(stroke.biome)
        : stroke.kind === 'vegetation' ? plants.find(([id]) => id === stroke.plant)?.[2] : stroke.region ? currentRegion?.color : undefined) ?? '#fff8d9'
      areaPath(ctx, stroke, texture.minStroke)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(maskRef.current!, 0, 0, width, height)
      ctx.restore()
      return
    }
    if (isFeatureTool(stroke.kind)) {
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      if (stroke.kind === 'forest' && map.political && map.layers.borders) ctx.globalAlpha = .5
      drawFeature(ctx, { ...stroke, kind: stroke.kind, id: map.cursor,
        points: target && !end ? [...coords.slice(0, -2), target.x, target.y] : coords }, map.style, undefined, terrain)
      ctx.restore()
      return
    }
    ctx.fillStyle = ctx.strokeStyle = palettes[map.style][stroke.kind === 'land' ? 4 : 0]
    drawStroke(ctx, { size: stroke.size, points: coords.slice(-4) }, texture.minStroke)
  }

  function sweep(g: Extract<Gesture, { kind: 'erase' }>, p: MapPoint) {
    const count = g.targets.size
    sweepFeatures(g.candidates, g.last, p, g.radius, g.targets, onLand)
    g.last = p
    if (count === g.targets.size) return
    const ctx = preview.current!.getContext('2d')!
    ctx.setTransform(texture.width / width, 0, 0, texture.height / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = ctx.strokeStyle = '#dc493d88'
    for (const item of g.candidates) if (g.targets.has(item.id)) {
      drawStroke(ctx, { size: item.size, points: hitPath(item) }, 4 / scale)
      if (item.closed) { ctx.closePath(); ctx.fill('evenodd'); ctx.stroke() }
    }
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current || event.button > 1) return
    if (palette && !editingLabel) { setPalette(false); return }
    const start = { x: event.clientX, y: event.clientY }
    const base = { pointer: event.pointerId, start }
    const target = event.target as Element
    if (editingLabel || (!viewing && (tool === 'select' || tool === 'label') && !pan && event.button === 0 && target === surface.current)) {
      const anchor = position(event)
      const boxes = editingLabel ? labelBoxes.current.filter(box => box.label.key === editingLabel.key) : labelBoxes.current
      const box = hitLabel(boxes, anchor, 3 / scale)
      if (box && event.button === 0 && !pan) {
        const route = ground.current?.routes.find(r => r.id === box.label.river?.id)
        const label = route ? { ...box.label, ...riverPoint(route, box.label.river!.at) } : box.label
        gesture.current = { ...base, kind: 'label', label, anchor: route ? anchor :
          { x: anchor.x + label.x - Math.round(box.x), y: anchor.y + label.y - Math.round(box.y) } }
        if (!editingLabel) { setSelected(''); setFeatureId(undefined) }
        event.preventDefault()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        setDrawing(true)
        return
      }
      if (editingLabel && !pan && event.button !== 1) return
    }
    if (viewing) {
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      gesture.current = { ...base, kind: 'pan', left: view.x, top: view.y,
        inspect: event.button === 0, pin: target.closest<HTMLElement>('[data-place]')?.dataset.place }
      event.currentTarget.setPointerCapture(event.pointerId)
      setDrawing(true)
      return
    }
    if (fill && !pan && event.button === 0) {
      if (blocked || (target !== surface.current && !target.closest('[data-place]'))) return
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      const hit = regionAt(ownership, map, position(event))
      if (!hit || (fill.owner && !isProvince(hit))) {
        setError(fill.owner ? 'Нажмите на провинцию, чтобы передать её государству.' : 'Нажмите внутри территории, чтобы залить её целиком.')
        return
      }
      const next = fillRegion(map, hit.key, fill)
      if (next !== map) save(next)
      else setError('')
      return
    }
    setLinking(undefined)
    if (picked && target.closest('[data-place-resize]') && event.button === 0 && !pan) {
      gesture.current = { ...base, kind: 'resizePlace', place: picked }
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }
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
    setSection(undefined)
    setRiverEdit(undefined)
    const place = pin && places.find(item => item.key === pin.dataset.place)
    if (plotting && !pan && event.button === 0 && (target === surface.current || place)) {
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      const p = position(event)
      const to = tool === 'mountain' ? p : place || roadTarget(p) || p
      if (roadPoints.at(-2) !== to.x || roadPoints.at(-1) !== to.y) setRoadPoints([...roadPoints, to.x, to.y])
      else finishSpline()
      return
    }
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
      } else if (eraser === 'land' || eraser === 'water' || eraser === 'biomes' || eraser === 'vegetation' || eraser === 'territory') {
        const stroke: Paint = eraser === 'biomes' ? { kind: 'biome', biome: '', size: brush, points: [] }
          : eraser === 'vegetation' ? { kind: 'vegetation', plant: '', size: brush, points: [] }
          : eraser === 'territory' ? { kind: 'territory', region: '', layer: eraseLayer(p), size: brush, points: [] }
          : { kind: eraser === 'land' ? 'water' : 'land', size: brush, points: [] }
        gesture.current = { ...base, kind: 'paint', stroke }
        paint(stroke, p)
      } else {
        const candidates = (eraser === 'objects' ? features : features.filter(item => featureLayer(item.kind) === eraser))
          .map(item => item.kind === 'river' ? waterMask?.routes.find(r => r.id === item.id) ?? item : item)
        gesture.current = { ...base, kind: 'erase', candidates, targets: new Set(), last: p, radius: brush / 2 }
        sweep(gesture.current, p)
      }
    } else if (place && event.button === 0 && !space && tool === 'road' && !blocked) {
      gesture.current = { ...base, kind: 'paint', stroke: { kind: 'road', size: brush, points: [place.x, place.y], surface: surfaceType }, from: place }
    } else if (place && event.button === 0 && !space) {
      gesture.current = { ...base, kind: 'move', place, anchor: position(event) }
    } else if (pan || event.button === 1) {
      gesture.current = { ...base, kind: 'pan', left: view.x, top: view.y }
    } else if (tool === 'location') {
      if (target === surface.current && placingLocation) {
        const edit = { ...placingLocation, ...position(event) }
        if (save(appendEdit({ ...map, layers: { ...map.layers, places: true } }, edit))) {
          chooseTool('select')
          setSelected(edit.key)
        }
      }
      return
    } else if ((tool === 'select' || tool === 'label') && target === surface.current) {
      const anchor = position(event)
      const regionBox = hitRegion(regionLabels, anchor, 3 / scale)
      if (map.theme === 'diplomacy' && tool === 'select' && !regionBox && !hitFeature(features, anchor, 5 / scale, onLand)) {
        const hit = regionAt(ownership, map, anchor)
        if (hit && (hit.parent || !isProvince(hit))) {
          setFocusCountry(hit.parent || hit.key)
          setPanel(true)
          options.current?.scrollTo(0, 0)
          return
        }
      }
      if (regionBox) {
        gesture.current = { ...base, kind: 'regionLabel', box: regionBox, anchor }
      } else if (tool === 'label') {
        event.preventDefault()
        addLabel(anchor)
        return
      } else {
        let feature = hitFeature(features, anchor, 5 / scale, onLand)
        if (!feature || feature.kind === 'river') {
          const river = nearestRiver(ground.current?.routes ?? [], anchor, 5 / scale)
          feature = river && features.find(f => f.id === river.route.id)
        }
        if (!feature) return
        setFeatureId(feature.id)
        if (feature.crossing) return
        gesture.current = { ...base, kind: 'drag', feature, anchor }
      }
    } else if (isStamp(tool) && target === surface.current && !blocked) {
      const anchor = position(event)
      gesture.current = { ...base, kind: 'building', building: tool, size: brush, anchor }
      setPlacing(makeStamp(tool, brush, anchor, anchor))
    } else if (tool !== 'select' && tool !== 'label' && tool !== 'eraser' && target === surface.current && !blocked) {
      const baseStroke = { size: brush, points: [] }
      const stroke: Paint = tool === 'biome' ? { ...baseStroke, kind: tool, biome }
        : tool === 'vegetation' ? { ...baseStroke, kind: tool, plant }
        : tool === 'road' ? { ...baseStroke, kind: tool, surface: surfaceType }
        : tool === 'mountain' ? { ...baseStroke, kind: tool, mountain }
        : tool === 'forest' ? { ...baseStroke, kind: tool, closed: forestArea, forest, density, treeSize }
        : tool === 'territory' ? { ...baseStroke, kind: tool, region, outline, layer: region ? undefined : eraseLayer(position(event)) }
        : { ...baseStroke, kind: tool }
      gesture.current = { ...base, kind: 'paint', stroke }
      paint(stroke, position(event))
    } else return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    setDrawing(true)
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
    if (g.kind === 'knot') setDragged({ ...g.feature, reshaped: true,
      ridgeWidths: g.insert ? insertRidgeWidth(g.feature.ridgeWidths, g.index) : g.feature.ridgeWidths,
      points: setPathPoint(g.points, g.index, knotPosition(g, p), g.insert) })
    if (g.kind === 'pan') {
      if (g.inspect && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 4) g.inspect = false
      if (!g.inspect) center(g.left + (g.start.x - event.clientX) / w, g.top + (g.start.y - event.clientY) / h)
    }
    if (g.kind === 'move') setMoving(movePlace(map, g.place, g.anchor, p))
    if (g.kind === 'resizePlace') setMoving(resizePlace(g, event))
    if (g.kind === 'regionLabel') setMovingRegion({ ...g.box, ...moveRegion(g, p) })
    if (g.kind === 'label') setMovingLabel(moveLabel(g, p))
  }

  function finish(event?: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || (event && event.pointerId !== g.pointer)) return
    gesture.current = null
    setDrawing(false)
    if (viewing && g.kind === 'pan' && event && g.inspect &&
      Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) <= 4) {
      const rect = surface.current!.getBoundingClientRect()
      if (g.pin || (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom))
        inspect(position(event), g.pin)
      else setInfo(undefined)
    }
    if (g.kind === 'unpin' && event && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) <= 5) {
      save(appendEdit(map, g.edit))
    }
    if (g.kind === 'erase') {
      if (event) {
        sweep(g, position(event))
        // Automatic bridges only have temporary drawing IDs. Save their road and position instead.
        const targets = [...g.targets].filter(id => id >= 0)
        const crossings = g.candidates.flatMap(f => f.crossing && g.targets.has(f.id) ? [f.crossing] : [])
        if (crossings.length) save(appendEdit(map, { kind: 'eraseGroup', targets, crossings }))
        else if (targets.length) save(appendEdit(map, targets.length === 1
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
        paint(g.stroke, position(event), true)
        if ((g.stroke.kind === 'river' || g.stroke.kind === 'road') && g.stroke.points.length < 4) {
          setError('Проведите линию, удерживая кнопку мыши или палец на карте.')
        } else if (g.stroke.kind === 'forest' && !forestArtwork({ ...g.stroke, id: map.cursor }, terrain).visible) {
          setError('Рисуйте лес на суше.')
        } else if (g.stroke.kind === 'territory' && g.stroke.outline && g.stroke.points.length < 6) {
          setError('Обведите территорию на карте.')
        } else save(appendEdit(map, g.stroke))
      }
      preview.current!.getContext('2d')!.clearRect(0, 0, width, height)
    }
    if (g.kind === 'knot' && event && (g.insert || Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 2)) {
      changeContour(g.feature, setPathPoint(g.points, g.index, knotPosition(g, position(event)), g.insert), g.index)
    }
    if (g.kind === 'drag' && event) {
      const p = position(event)
      const next = moveFeature(map, g.feature, p.x - g.anchor.x, p.y - g.anchor.y)
      if (next.points[0] !== g.feature.points[0] || next.points[1] !== g.feature.points[1]) adjust(next)
    }
    if (g.kind === 'move' && event && Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3) {
      save(appendEdit(map, movePlace(map, g.place, g.anchor, position(event))))
    }
    if (g.kind === 'resizePlace' && event) {
      const next = resizePlace(g, event)
      if (next.size !== placeSize(map, g.place)) save(appendEdit(map, next))
    }
    if (g.kind === 'regionLabel' && event) {
      const key = g.box.region.key
      const next = moveRegion(g, position(event))
      if (Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3 &&
        (next.x !== g.box.x || next.y !== g.box.y)) {
        save(appendEdit(map, { kind: 'regionLabel', key, position: next }))
      }
      setSelected('region:' + key)
    }
    if (g.kind === 'label' && event) {
      if (Math.hypot(event.clientX - g.start.x, event.clientY - g.start.y) > 3) {
        const moved = moveLabel(g, position(event))
        if (editingLabel) setEditingLabel(moved)
        else commitName(moved)
      } else {
        setError('')
        setEditingLabel(g.label)
      }
    }
    setMovingRegion(undefined)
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
  const roadChoices = roadTypes.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)
  const roadOptions = <>
  <label className="map-road-type">{t('Построение дороги')}
    <select aria-label={t('Построение дороги')} value={spline ? 'spline' : 'free'} onChange={e => {
      setSpline(e.target.value === 'spline')
      setRoadPoints([])
    }}>
      <option value="free">{t('От руки')}</option>
      <option value="spline">{t('Сплайн по точкам')}</option>
    </select>
  </label>
  <label className="map-road-type">{t('Вид дороги')}
    <select aria-label={t('Вид дороги')} value={surfaceType} onChange={e => setSurfaceType(e.target.value as RoadType)}>{roadChoices}</select>
  </label>
  <p className="cartographer-tool-hint">{t(spline ? 'Ставьте точки щелчками. Enter завершает дорогу, Esc отменяет.'
    : 'Тяните от руки. Для правки выберите дорогу и нажмите «Сплайн».')}</p>
  </>
  const forestChoices = forestTypes.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)
  const ridgeOptions = <label className="map-road-type">{t('Построение хребта')}
    <select aria-label={t('Построение хребта')} value={ridgeSpline ? 'spline' : 'free'} onChange={e => {
      setRidgeSpline(e.target.value === 'spline')
      setRoadPoints([])
    }}>
      <option value="free">{t('От руки')}</option>
      <option value="spline">{t('Сплайн по точкам')}</option>
    </select>
  </label>
  const forestOptions = <>
    <label className="map-road-type">{t('Вид леса')}
      <select aria-label={t('Вид леса')} value={forest} onChange={e => setForest(e.target.value as ForestKind)}>
        {forestChoices}
      </select>
    </label>
    <label className="map-road-type">{t('Рисование леса')}
      <select aria-label={t('Рисование леса')} value={forestArea ? 'area' : 'brush'} onChange={e => setForestArea(e.target.value === 'area')}>
        <option value="area">{t('Область')}</option>
        <option value="brush">{t('Кисть')}</option>
      </select>
    </label>
    <label className="map-road-type">{t('Плотность леса')} · {density}%
      <input type="range" aria-label={t('Плотность леса')} min="1" max="100" value={density} onChange={e => setDensity(e.target.valueAsNumber)} /></label>
    <label className="map-road-type">{t('Размер деревьев')} · {treeSize}%
      <input type="range" aria-label={t('Размер деревьев')} min="40" max="250" value={treeSize} onChange={e => setTreeSize(e.target.valueAsNumber)} /></label>
    <p className="cartographer-tool-hint">{t(forestArea ? 'Обведите участок и отпустите кнопку мыши. Лес заполнит всю область.'
      : 'Проведите кистью по суше. Соседние штрихи образуют сплошной лес.')}</p>
  </>
  const brushSize = <>
    <div className="cartographer-options-title">
      <h3>{sizeTitle}</h3><output>{brush} {t('пкс')}</output>
    </div>
    <input type="range" aria-label={sizeTitle} min={minSize} max={maxSize}
      value={brush} onChange={event => setSizes({ ...sizes, [sizeKey]: event.currentTarget.valueAsNumber })} />
  </>
  return <section className="cartographer" ref={root} aria-label={t('Картограф')} data-panel={showPanel} data-viewing={viewing}
    onKeyDown={event => {
      if (editingLabel) {
        if (event.key === 'Escape') { finish(); setEditingLabel(undefined); setError('') }
        return
      }
      if (viewing) {
        if (event.code === 'Escape') { if (info) setInfo(undefined); else toggleView() }
        return
      }
      if (event.code === 'Escape' && linking !== undefined) { setLinking(undefined); return }
      if (event.code === 'Escape' && range) { setSection(undefined); return }
      if (event.code === 'Escape' && riverEdit) { setRiverEdit(undefined); return }
      if (event.code === 'Escape' && palette) { setPalette(false); return }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if (plotting && roadPoints.length && !(event.target instanceof HTMLButtonElement)) {
        if (event.key === 'Escape') { setRoadPoints([]); return }
        if (event.key === 'Enter') { event.preventDefault(); finishSpline(); return }
        if (event.key === 'Backspace' || ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ')) {
          event.preventDefault(); setRoadPoints(roadPoints.slice(0, -2)); return
        }
      }
      if ((event.ctrlKey || event.metaKey) && ['KeyZ', 'KeyY'].includes(event.code)) {
        event.preventDefault()
        history(event.code === 'KeyY' || event.shiftKey ? 1 : -1)
      }
      if (event.code === 'Space' && event.target === viewport.current) { event.preventDefault(); setSpace(true) }
      if (event.code === 'Delete' && active) { event.preventDefault(); if (editing) removePoint(); else erase() }
      if (event.code === 'Escape' && editing) { finish(); setContour(undefined); return }
      if (event.code === 'Escape') { finish(); setPalette(false); setSelected(''); setFeatureId(undefined); if (tool === 'location' || fill) chooseTool('select'); if (narrow) setPanel(false) }
    }} onKeyUp={event => { if (event.code === 'Space') setSpace(false) }} onBlur={() => setSpace(false)}>
    <div className="cartographer-bar" inert={!!editingLabel}>
      <strong><StudyIcon name="compass" /><span>{t('Картограф')}</span></strong>
      <button type="button" className="map-view-toggle" aria-pressed={viewing}
        aria-label={t(viewing ? 'Редактировать карту' : 'Просмотр')} title={t(viewing ? 'Редактировать карту' : 'Просмотр')}
        onClick={toggleView}>
        {viewing ? <StudyIcon name="pencil" /> : <VisibilityIcon visible />}
        <span>{t(viewing ? 'Редактировать карту' : 'Просмотр')}</span>
      </button>
      {viewing ? <b className="map-view-title">{map.name}</b> : <>
      <button type="button" aria-label={t('Отменить действие')} title={t('Отменить действие') + ' (Ctrl+Z)'}
        disabled={!map.cursor} onClick={() => history(-1)}><Icon name="undo" /></button>
      <button type="button" aria-label={t('Повторить действие')} title={t('Повторить действие') + ' (Ctrl+Y)'}
        disabled={map.cursor === map.edits.length} onClick={() => history(1)}><Icon name="redo" /></button>
      <span className="cartographer-saved">{!error && <><Icon name="check" />{t('Сохранено')}</>}</span>
      <select aria-label={t('Вид карты')} value={map.theme ?? (map.political ? 'political' : 'physical')} onChange={e => {
        if (e.target.value === 'heightmap') { openHeights(); return }
        const theme: MapTheme | undefined = mapThemes.find(([id]) => id === e.target.value)?.[0]
        const political = e.target.value !== 'physical'
        if (!save({ ...map, political, theme,
          layers: theme ? { ...map.layers, land: true, borders: true, provinces: true, places: true } : map.layers })) return
        setFilter('')
        if (theme || (!political && tool === 'territory')) chooseTool('select')
        setPalette(!theme && political && !regions.length ? 'territory' : false)
        if (theme) {
          setPanel(true)
          options.current?.scrollTo(0, 0)
        } else if (narrow) setPanel(false)
      }}>
        <option value="physical">{t('Физическая')}</option>
        <option value="heightmap" disabled={heightBlocked}>{t('Карта высот')}</option>
        <option value="political">{t('Политическая')}</option>
        {mapThemes.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
      </select>
      <select aria-label={t('Стиль карты')} value={map.style} onChange={e => save({ ...map, style: e.target.value as MapStyle })}>
        {mapStyles.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}
      </select>
      <button type="button" aria-label={t('Скачать PNG')} title={t('Скачать PNG') + ' · ' + width + ' × ' + height}
        onClick={() => download({ width, height })}
        disabled={exporting || emblems.pending} aria-busy={exporting}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}<span>PNG</span>
      </button>
      <button type="button" className="cartographer-svg" aria-label={t('Скачать SVG')}
        title={t('Скачать SVG')} disabled={exporting || emblems.pending} onClick={() => download({ width, height }, 'svg')}>
        SVG
      </button>
      <button type="button" aria-expanded={showPanel} aria-label={t('Настройки карты')} title={t('Настройки карты')}
        onClick={() => { setPalette(false); setPanel(!showPanel) }}><Icon name="layers" /></button>
      </>}
    </div>
    <div className="cartographer-stage">
      <div className="cartographer-viewport" ref={viewport} tabIndex={0} role="region" aria-label={t('Полотно карты')}
        data-mode={pan ? 'pan' : movingRegion || overRegion || movingLabel || editingLabel ? 'region' : blocked ? 'blocked' : tool === 'select' ? 'select' : 'paint'}
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
        onPointerCancel={() => finish()} onLostPointerCapture={() => finish()} onPointerLeave={() => setPoint(undefined)}
        onWheel={event => {
          const rect = event.currentTarget.getBoundingClientRect()
          zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - rect.left, event.clientY - rect.top)
        }}
        onDragOver={event => {
          if (viewing) return
          if (event.dataTransfer.types.includes(dragType)) {
            event.stopPropagation()
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={event => {
          if (viewing) { event.preventDefault(); event.stopPropagation(); return }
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
          const edit: Place = { ...places.find(p => p.key === card.id), kind: 'place', key: card.id, name: card.title, ...position(event) }
          save(appendEdit({ ...map, layers: { ...map.layers, places: true } }, edit))
          setFeatureId(undefined)
          setSelected(card.id)
        }}>
        <div className="cartographer-sheet" style={{ left, top, width: w, height: h }}>
          <canvas ref={surface} />
          <svg viewBox={'0 0 ' + width + ' ' + height} className="cartographer-symbols"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <g ref={cover} data-layer="vegetation" />
            {map.layers.grid && <MapGrid width={width} height={height} />}
            <MapObjects map={frame} features={features} dragged={draftRoad ?? (draggedRoad ? undefined : dragged)} metrics={metrics} terrain={terrain} />
            {widthPoint && <circle cx={widthPoint.x} cy={widthPoint.y} r={6 / scale} strokeWidth={2 / scale} fill="#ffcc61" stroke="#332411" />}
            {segment && <g data-layer="road-section" stroke="#ffe2a4" strokeWidth={2 / scale} fill="#17382d">
              <path d={'M' + segment.join(' ')} fill="none" strokeOpacity=".26" strokeWidth={active!.size + 8 / scale} />
              <circle cx={segment[0]} cy={segment[1]} r={6 / scale} />
              <circle cx={segment.at(-2)} cy={segment.at(-1)} r={6 / scale} />
            </g>}
            <g ref={lettering} data-layer="labels" />
            {ghost && <PlacementPreview map={map} stroke={ghost} metrics={metrics} terrain={terrain} />}
          </svg>
          <canvas ref={preview} width={texture.width} height={texture.height} className="cartographer-preview" />
          {(snapping || plotting && !pan) && (snap || roadPoints.length > 0) && <svg viewBox={'0 0 ' + width + ' ' + height}
            className="cartographer-symbols" data-layer="road-guide" aria-hidden="true">
            {plotting && tool === 'mountain' && draftPoints.length >= 4 &&
              <path d={pathGuide(draftPoints, true).d} stroke="#ffe2a4" strokeWidth={2 / scale} strokeDasharray={5 / scale} fill="none" />}
            {plotting && tool === 'road' && draftPoints.length >= 4 && <g fill="none" strokeLinejoin="round" strokeLinecap="round">
              <path d={pathGuide(draftPoints, true).d} stroke="#17382d" strokeWidth={brush + 3 / scale} opacity=".78" />
              <path d={pathGuide(draftPoints, true).d} stroke="#ffe2a4" strokeWidth={brush} opacity=".82" />
            </g>}
            {plotting && roadPoints.map((x, i) => i % 2 ? null : <circle key={i} cx={x} cy={roadPoints[i + 1]}
              r={5 / scale} fill="#ffe2a4" stroke="#17382d" strokeWidth={2 / scale} />)}
            {snap && <g transform={`translate(${snap.x} ${snap.y}) scale(${1 / scale})`} data-road-snap="">
              <circle r="10" stroke="#fff2c6" strokeWidth="2" fill="#183a31" />
              <path d="M-5 0H5M0-5V5" stroke="#ffd675" strokeWidth="2" strokeLinecap="round" />
            </g>}
          </svg>}
          {bounds && !nodes && <i className="cartographer-selection" style={{
            left: bounds.left * scale - margin, top: bounds.top * scale - margin,
            width: (bounds.right - bounds.left) * scale + margin * 2,
            height: (bounds.bottom - bounds.top) * scale + margin * 2,
              ...(active && isStamp(active.kind) && !active.crossing && { transform: 'rotate(' + (active.angle ?? 0) + 'deg)' }),
              ...(active?.kind === 'bridge' && !active.crossing && {
              top: bounds.top * scale - active.size * scale * .22 - 5,
              height: active.size * scale * .44 + 10,
            }),
          }} />}
          <WikiCardPreview previews={locationPreviews}>
            {map.layers.places && places.map(place => {
              const p = moving?.key === place.key ? moving
                : palette === 'location' && iconDraft && place.key === selected ? { ...place, ...iconDraft } : place
              const size = placeSize(map, p), pixels = size * scale
              return <button key={p.key} type="button" data-place={p.key} data-card-preview={tool === 'eraser' ? undefined : p.key}
                aria-label={p.name} aria-pressed={selected === p.key} style={{ left: p.x * scale, top: placeCenterY(p, size) * scale, width: pixels, height: pixels }}
                onDoubleClick={() => { if (!viewing && tool !== 'eraser' && cards.has(p.key)) onOpen(p.key) }}
                onClick={event => {
                  if (event.detail) return
                  if (viewing) inspect(p, p.key)
                  else { setFeatureId(undefined); setSelected(p.key) }
                }}>
                <LocationIcon map={map} place={p} metrics={metrics} />
              </button>
            })}
          </WikiCardPreview>
          {picked && !pan && !palette && <button type="button" data-place-resize=""
            aria-label={t('Изменить размер локации')} title={t('Изменить размер локации')}
            style={{ left: (picked.x + pickedSize / 2) * scale, top: (placeCenterY(picked, pickedSize) + pickedSize / 2) * scale }}
            onKeyDown={event => {
              const step = event.shiftKey ? 10 : 1
              if (['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(event.key)) {
                event.preventDefault()
                changePlaceSize(pickedSize + (['ArrowUp', 'ArrowRight'].includes(event.key) ? step : -step))
              }
            }} />}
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
                {mid && Math.hypot((nodes[i + 2] ?? nodes[0]) - x, (nodes[i + 3] ?? nodes[1]) - y) * scale >= 48 && <button type="button" data-knot={i + 2} data-insert=""
                  aria-label={t('Добавить точку') + ' ' + (i / 2 + 2)} title={t('Добавить точку')}
                  style={{ left: mid.x * scale, top: mid.y * scale }}
                  onClick={e => {
                    if (!e.detail) changeContour(active, setPathPoint(nodes, i + 2,
                      { x: Math.round(mid.x), y: Math.round(mid.y) }, true), i + 2)
                  }}>+</button>}
              </span>
            })}
          </>}
          {placingLocation && point && !drawing && !pan && !palette && <i className="cartographer-ghost"
            style={{ left: point.x * scale, top: placeCenterY({ ...placingLocation, ...point }, placeSize(map, placingLocation)) * scale, transform: 'translate(-50%, -50%)',
              width: placeSize(map, placingLocation) * scale, height: placeSize(map, placingLocation) * scale }}>
            <LocationIcon map={map} place={{ ...placingLocation, ...point }} metrics={metrics} />
          </i>}
          {point && !blocked && !pan && !moving && !fill && tool !== 'select' && tool !== 'label' && tool !== 'location' && !symbolBrush && !isStamp(tool) && !palette &&
            !(tool === 'eraser' && eraserClick) && <i className="cartographer-brush" data-eraser={tool === 'eraser' || undefined}
            style={{ left: point.x * scale, top: point.y * scale,
              width: tool === 'territory' && outline ? 6 : brush * scale, height: tool === 'territory' && outline ? 6 : brush * scale }} />}
        </div>
      </div>
      {viewing && info && <aside className="map-view-info" aria-live="polite">
        <button type="button" aria-label={t('Закрыть')} onClick={() => setInfo(undefined)}>×</button>
        <small>{info.type} · X {info.point.x} · Y {info.point.y}</small>
        <h3>{info.name}</h3>
        <TradeSummary trade={info.trade} products={records.filter(card => card.type === 'product')} onOpen={openCard} />
        {info.card ? <button type="button" onClick={() => info.card && openCard(info.card)}>{t('Открыть полную запись')} ↗</button>
          : <p>{t('Карточка не привязана.')}</p>}
      </aside>}
      {!viewing && <div className="cartographer-tools" inert={!!editingLabel} role="group" aria-label={t('Инструменты карты')}>
        {tools.map(([id, title]) => plan && id === 'mountain' ?
          <button key="house" type="button" title={t(planHouse.name)} aria-label={t(planHouse.name)}
            aria-pressed={tool === 'stamp' && stamp === planHouse.id} onClick={() => pickStamp(planHouse.id)}><Icon name="house" /></button>
          : isStamp(id) || id === 'biome' || id === 'vegetation' || id === 'territory' ? null : <button key={id} type="button" title={t(title)} aria-label={t(title)}
          aria-expanded={id === 'location' || ((id === 'mountain' || id === 'forest' || id === 'label' || id === 'road' || id === 'eraser') && !showPanel) ? palette === id : undefined}
          aria-pressed={tool === id} onClick={() => id === 'location' ? addLocation() : id === 'eraser' ? chooseEraser()
            : (id === 'mountain' || id === 'forest' || id === 'label' || id === 'road') && !showPanel ? togglePalette(id) : chooseTool(id)}>
          {id === 'hand' ? <StudyIcon name="hand" /> : <Icon name={id} />}
        </button>)}
        {(['biome', 'vegetation', 'stamp', 'territory'] as const).map(id =>
          <button key={id} type="button" title={toolName(id)} aria-label={toolName(id)} aria-expanded={palette === id}
            aria-pressed={tool === id || (id === 'stamp' && isBuilding(tool))} onClick={() => togglePalette(id)}><Icon name={id} /></button>)}
        <button type="button" aria-label={t('Редактор карт высот')} title={t('Карта высот')}
          disabled={heightBlocked} onClick={openHeights}><Icon name="relief" /></button>
      </div>}
      {palette && <section className={'map-picker map-picker-' + palette} aria-label={toolName(palette)}>
        <header><Icon name={palette} /><strong>{palette === 'location' && picked ? picked.name : toolName(palette)}</strong>
          <button type="button" aria-label={t('Закрыть')} onClick={() => setPalette(false)}>×</button></header>
        {palette === 'location' && <LocationPicker key={picked ? picked.key : 'new'} map={map} preview={setIconDraft}
          cards={locations.filter(card => !linked.has(card.id) || (picked && card.id === picked.key))}
          existing={picked || undefined} apply={place => {
          if (picked) {
            const edit = picked.key === place.key ? place : { ...place, replaces: picked.key }
            if (save(appendEdit(map, edit))) { setSelected(place.key); setPalette(false) }
          } else {
            setPlacingLocation(place)
            chooseTool('location')
          }
        }} />}
        {(palette === 'road' || palette === 'forest') && <>{palette === 'forest' ? forestOptions : roadOptions}{brushSize}
          <button type="button" className="map-wide" onClick={() => chooseTool(palette)}>{t('Применить')}</button>
        </>}
        {palette === 'eraser' && <>
          {eraserControls}
          {!eraserClick && brushSize}
          <button type="button" className="map-wide" onClick={() => chooseTool('eraser')}>{t('Применить')}</button>
        </>}
        {palette === 'label' && <>
          <p>{t('Выберите слой и нажмите на карту, чтобы добавить название.')}</p>
          {nameLayers}
        </>}
        {palette === 'mountain' && ridgeOptions}
        {palette === 'mountain' && <MountainPicker value={mountain} theme={map.style} select={id => {
          setMountain(id)
          chooseTool('mountain')
        }} />}
        {palette === 'vegetation' && <>
          <div className="map-biomes">
            {plants.map(([id, title, color]) => <button key={id} type="button" aria-pressed={plant === id && tool === 'vegetation'}
              onClick={() => {
                if (!map.layers.vegetation && !save({ ...map, layers: { ...map.layers, vegetation: true } })) return
                setPlant(id)
                chooseTool('vegetation')
              }}><i style={{ backgroundColor: color }} />{t(title)}</button>)}
          </div>
          <button className="map-wide" type="button" disabled={!map.layers.vegetation}
            onClick={() => { setPlant(''); chooseTool('vegetation') }}>{t('Стереть растительность')}</button>
          <p>{t('Проведите кистью по суше. Биом под растительностью сохранится.')}</p>
        </>}
        {palette === 'biome' && <BiomePicker value={tool === 'biome' ? biome : undefined} select={id => {
          if (!map.layers.biomes && !save({ ...map, layers: { ...map.layers, biomes: true } })) return
          setBiome(id)
          chooseTool('biome')
        }} />}
        {palette === 'stamp' && <LibraryPicker plan={plan} theme={map.style} assets={map.assets} selected={isBuilding(tool) ? tool : stamp}
          chooseBuilding={chooseTool}
          choose={pickStamp} report={setError} upload={asset => pickStamp(asset.id, { ...map, assets: [...(map.assets ?? []), asset] })} />}
        {palette === 'territory' && <RegionPicker key={year} regions={regions} value={tool === 'territory' ? region : undefined}
          fill={fill} startFill={startFill} preview={previewRegion}
          goods={records.filter(card => card.type === 'product' || card.type === 'item').map(card => card.title)}
          organizations={organizations} edit={pickedRegion?.region} labels={shownLabels} extent={Math.min(width, height)}
          outline={outline} setOutline={setOutline} select={pickRegion} update={r => pickRegion(r.key, appendEdit(map, r))}
          retire={key => {
            if (save(appendEdit(map, { kind: 'retire', key }))) chooseTool('select')
          }} />}
      </section>}
      {plotting && roadPoints.length > 0 && <div className="cartographer-picked cartographer-node-actions">
        <button type="button" onClick={() => setRoadPoints([])}>{t('Отмена')}</button>
        <button type="button" title={t('Удалить точку')} aria-label={t('Удалить точку')}
          onClick={() => setRoadPoints(roadPoints.slice(0, -2))}><StudyIcon name="trash" /></button>
        <button type="button" disabled={roadPoints.length < 4} onClick={finishSpline}><Icon name="check" />{t('Построить')}</button>
      </div>}
      {nodes && <div className="cartographer-picked cartographer-node-actions">
        {active?.kind === 'mountain' && contour ? <label className="map-ridge-width">
          {t('Толщина в точке')} · {active.ridgeWidths?.[contour.index / 2] ?? 100}%
          <input type="range" aria-label={t('Толщина в точке')} min="20" max="250"
            value={active.ridgeWidths?.[contour.index / 2] ?? 100}
            onChange={e => {
              const ridgeWidths = nodes.filter((_, i) => i % 2 === 0).map((_, i) => active.ridgeWidths?.[i] ?? 100)
              ridgeWidths[contour.index / 2] = e.target.valueAsNumber
              setDragged({ ...active, points: nodes, reshaped: true, ridgeWidths })
            }} onPointerUp={finishRidgeWidth} onKeyUp={finishRidgeWidth} onBlur={finishRidgeWidth}
            onPointerCancel={() => setDragged(undefined)} />
        </label> : <span>{t('Перетаскивайте точки. Нажмите + для добавления.')}</span>}
        <button type="button" disabled={nodes.length <= 4} onClick={removePoint} title={t('Удалить точку')} aria-label={t('Удалить точку')}>
          <StudyIcon name="trash" />
        </button>
        <button type="button" onClick={() => setContour(undefined)}><Icon name="check" />{t('Готово')}</button>
      </div>}
      {active && range && <div className="cartographer-picked map-road-range" role="group" aria-label={t('Участок дороги')}>
        <label>{t('Начало')} · {Math.round(range.from * 100)}%
          <input type="range" min="0" max="99" aria-label={t('Начало участка')} value={Math.round(range.from * 100)}
            onChange={e => setSection({ ...range, from: Math.min(e.target.valueAsNumber, Math.round(range.to * 100) - 1) / 100 })} />
        </label>
        <label>{t('Конец')} · {Math.round(range.to * 100)}%
          <input type="range" min="1" max="100" aria-label={t('Конец участка')} value={Math.round(range.to * 100)}
            onChange={e => setSection({ ...range, to: Math.max(e.target.valueAsNumber, Math.round(range.from * 100) + 1) / 100 })} />
        </label>
        <select aria-label={t('Покрытие участка')} value={range.surface}
          onChange={e => setSection({ ...range, surface: e.target.value as RoadType })}>{roadChoices}</select>
        <button type="button" onClick={() => setSection(undefined)}>{t('Отмена')}</button>
        <button type="button" onClick={() => { if (save(appendEdit(map, range))) setSection(undefined) }}>{t('Применить')}</button>
      </div>}
      {active && linking === active.id && !palette && <div className="cartographer-picked map-link-card">
        <label>{t('Связать с карточкой')}
          <select value={active.card ?? ''} onChange={e => {
            if (save(appendEdit(map, { kind: 'featureCard', target: active.id, card: e.target.value || null }))) setLinking(undefined)
          }}>
            <option value="">{t('Без привязки')}</option>
            {active.card && !directory.has(active.card) && <option value={active.card}>{t('Карточка не найдена.')}</option>}
            {[...directory.values()].map(card => <option key={card.id} value={card.id}>
              {card.title} · {t(cardTypeName(card.type))}
            </option>)}
          </select>
        </label>
        <button type="button" aria-label={t('Закрыть')} onClick={() => setLinking(undefined)}>×</button>
      </div>}
      {active && selectedRiver && riverEdit && <RiverEditor key={active.id} route={selectedRiver} at={riverEdit.at}
        mark={at => setRiverEdit({ id: active.id, at })} cancel={() => setRiverEdit(undefined)}
        apply={(size, profile) => { if (adjust({ ...active, profile }, size)) setRiverEdit(undefined) }} />}
      {active && !selectedRiver && !nodes && !range && linking !== active.id && <div className="cartographer-picked" role="group" aria-label={t('Выбранный объект')}>
        <Icon name={active.kind} />
        {active.kind === 'road' ? <>
          <select aria-label={t('Вид дороги')} value={roadSections(active).length === 1 ? roadSections(active)[0].surface : ''}
            onChange={event => save(appendEdit(map, { kind: 'paving', target: active.id, from: 0, to: 1, surface: event.target.value as RoadType }))}>
            <option value="" disabled>{t('Разные покрытия')}</option>{roadChoices}
          </select>
          <button type="button" aria-label={t('Участок дороги')} title={t('Участок дороги')}
            onClick={() => setSection({ kind: 'paving', target: active.id, from: .25, to: .75, surface: surfaceType })}>
            <Icon name="road" /><output>{t('Участок')}</output>
          </button>
          {active.bridges?.some(b => b.design === 'none') && <button type="button" aria-label={t('Восстановить мосты')}
            title={t('Восстановить мосты')} onClick={() => save(appendEdit(map, { kind: 'bridgeStyle', target: active.id, at: 0, design: 'reset' }))}>
            <Icon name="bridge" />
          </button>}
        </> : active.kind === 'forest' ?
          <select aria-label={t('Вид леса')} value={active.forest ?? 'mixed'}
            onChange={e => adjust({ ...active, forest: e.target.value as ForestKind })}>{forestChoices}</select>
          : active.kind === 'river' ?
          <select aria-label={t('Исток реки')} title={t('Исток реки')} value={active.source ?? ''}
            onChange={e => adjust({ ...active, source: e.target.value as 'first' | 'last' || undefined })}>
            <option value="">{t('Исток автоматически')}</option>
            <option value="first">{t('Исток в начале')}</option>
            <option value="last">{t('Исток в конце')}</option>
          </select> : active.kind === 'bridge' ?
          <select aria-label={t('Вид моста')} value={active.design ?? 'timber'}
            onChange={e => save(appendEdit(map, { kind: 'bridgeStyle', target: active.crossing?.road ?? active.id,
              at: active.crossing?.at ?? 0, design: e.target.value as BridgeType, scale: active.bridgeScale }))}>
            {bridgeTypes.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}
          </select> : active.kind === 'mountain'
          ? <select aria-label={t('Вид гор')} value={active.mountain ?? 'snow'}
            onChange={event => adjust({ ...active, mountain: event.currentTarget.value as MountainKind })}>
            {mountainTypes.map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}
          </select>
          : <span>{active.stamp ? stampName(active.stamp) : toolName(active.kind)}</span>}
        {active.crossing && <>
          <button type="button" aria-label={t('Уменьшить мост')} title={t('Уменьшить мост')}
            disabled={active.bridgeScale === 50} onClick={() => sizeBridge(active, -10)}>−</button>
          <output aria-label={t('Размер моста')}>{active.bridgeScale ?? 100}%</output>
          <button type="button" aria-label={t('Увеличить мост')} title={t('Увеличить мост')}
            disabled={active.bridgeScale === 250} onClick={() => sizeBridge(active, 10)}>+</button>
        </>}
        {!active.crossing && <><button type="button" aria-label={t('Уменьшить объект')} title={t('Уменьшить объект')}
          disabled={active.size <= (lineTool(active.kind) ? 1 : 8)}
          onClick={() => adjust(active, Math.max(lineTool(active.kind) ? 1 : 8, Math.floor(active.size / 1.2)))}>−</button>
        <output>{active.size} {t('пкс')}</output>
        <button type="button" aria-label={t('Увеличить объект')} title={t('Увеличить объект')}
          disabled={active.size >= 1024} onClick={() => adjust(active, Math.min(1024, Math.ceil(active.size * 1.2)))}>+</button>
        {!isStamp(active.kind) && active.points.length >= 4 && <button type="button"
          aria-label={t('Изменить контур')} title={t('Изменить контур')} onClick={() => setContour({ id: active.id, index: 0 })}>
          <Icon name="nodes" /><output>{t(active.kind === 'road' ? 'Сплайн' : 'Контур')}</output>
        </button>}
        {active.kind === 'river' && <button type="button" title={t('Ширина русла')} aria-label={t('Ширина русла')}
          onClick={() => {
            const length = waterMask?.routes.find(r => r.id === active.id)?.profile?.mouthLength ?? 0
            setRiverEdit({ id: active.id, at: clamp(99 - length, 0, 50) })
          }}><Icon name="river" /><output>{t('Ширина русла')}</output></button>}
        {active.kind === 'river' && <button type="button" title={t('Назвать реку')} aria-label={t('Назвать реку')}
          onClick={() => nameRiver(active.id)}><Icon name="label" /><output>{t('Назвать реку')}</output></button>}
        {isStamp(active.kind) && <button type="button" aria-label={t(active.kind === 'bridge' ? 'Повернуть мост' : 'Повернуть объект')}
          title={t(active.kind === 'bridge' ? 'Повернуть мост' : 'Повернуть объект')}
          onClick={() => adjust(active, active.size, ((active.angle ?? 0) + 15) % 360)}>
          <Icon name="rotate" /><output>{active.angle ?? 0}°</output>
        </button>}
        <button type="button" title={t('Связать с карточкой')} aria-label={t('Связать с карточкой')} aria-pressed={!!active.card}
          onClick={() => setLinking(active.id)}><Icon name="link" /><output>{t('Карточка')}</output></button>
        </>}
        <button type="button" title={t('Удалить объект')} aria-label={t('Удалить объект')} onClick={erase}>
          <StudyIcon name="trash" />
        </button>
      </div>}
      {pickedRegion && !palette && <div className="cartographer-picked" role="group" aria-label={pickedRegion.region.name}>
        <button type="button" onClick={() => togglePalette('territory')}><StudyIcon name="pencil" />{t('Изменить')}</button>
        <button type="button" onClick={() => save(appendEdit(map, { ...pickedRegion.region, showShield: pickedRegion.region.showShield === false }))}>
          {t(pickedRegion.region.showShield === false ? 'Показать значок' : 'Скрыть значок')}
        </button>
        {pickedRegion.fixed && <button type="button" onClick={() => {
          if (save(appendEdit(map, { kind: 'regionLabel', key: pickedRegion.region.key, position: null }))) setSelected('')
        }}><Icon name="undo" />{t('Вернуть название в центр')}</button>}
      </div>}
      {picked && !palette && <div className="cartographer-picked map-place-actions">
        <button type="button" disabled={!cards.has(picked.key)} onClick={() => onOpen(picked.key)}>
          <Icon name="location" /><span>{picked.name}</span> ↗
        </button>
        <button type="button" aria-label={t('Уменьшить локацию')} title={t('Уменьшить локацию')}
          disabled={pickedSize <= minPlaceSize} onClick={() => changePlaceSize(pickedSize / 1.2)}>−</button>
        <output>{pickedSize} {t('пкс')}</output>
        <button type="button" aria-label={t('Увеличить локацию')} title={t('Увеличить локацию')}
          disabled={pickedSize >= maxPlaceSize(map)} onClick={() => changePlaceSize(pickedSize * 1.2)}>+</button>
        <button type="button" title={t('Редактировать локацию')} aria-label={t('Редактировать локацию')}
          onClick={() => togglePalette('location')}><StudyIcon name="pencil" />{t('Изменить значок')}</button>
        <button type="button" title={t('Удалить метку')} aria-label={t('Удалить метку')}
          onClick={() => { save(appendEdit(map, { kind: 'remove', key: picked.key })); setSelected('') }}>
          <StudyIcon name="trash" />
        </button>
      </div>}
      {error && !editingLabel && <div className="cartographer-error" role="alert">{t(error)}
        <button type="button" aria-label={t('Закрыть')} onClick={() => setError('')}>×</button>
      </div>}
    </div>
    <aside className="cartographer-options" inert={!!editingLabel} ref={options} hidden={!showPanel}>
      <h2>{map.name}</h2>
      {map.theme && thematic && <MapThemePanel key={map.theme + '/' + year} data={thematic} theme={map.theme}
        regions={regions} places={places} goods={records.filter(card => card.type === 'product').map(card => card.title)}
        year={year} setFocus={setFocusCountry} setFilter={setFilter} record={edit => save(appendEdit(map, edit))} />}
      {emblems.failed && <p role="alert">{t('Не удалось загрузить герб. Показан обычный щит.')}</p>}
      <select className="cartographer-scope" aria-label={t('Тип карты')} title={t('Тип карты')}
        value={map.scope ?? 'world'} onChange={event => {
          if (save({ ...map, scope: event.target.value as MapScope })) chooseTool('select')
        }}>
        {mapScopes.map(([key, title]) => <option key={key} value={key}>{t(title)}</option>)}
      </select>
      <MapTimeline timelines={timelines} active={timeline} id={map.timelineId} year={year} dates={dates} changes={map.territorialEvents}
        selectYear={selectYear} open={openTimeline} link={id => {
          const next = timelines.find(item => item.id === id)
          if (save(linkMapTimeline(map, id, next?.timeline.events))) chooseTool('select')
        }} />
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
      {plan && <div className="map-plan-tools">
        <button type="button" onClick={() => pickStamp(planHouse.id)}><Icon name="house" />{t('Поставить дом')}</button>
        <button type="button" title={t('Заменить рельеф сплошной сушей, сохранив объекты')} disabled={map.locked || !map.layers.land}
          onClick={() => {
            if (save(appendEdit(map, { kind: 'plain' }))) chooseTool('select')
          }}>{t('Сплошная суша')}</button>
      </div>}
      <button type="button" className="map-import-open" disabled={heightBlocked}
        title={t(map.locked ? 'Рельеф заблокирован' : !map.layers.land ? 'Слой суши скрыт' : 'Редактор карт высот')}
        onClick={openHeights}><Icon name="relief" />{t('Карта высот')}</button>
      <button type="button" className="map-import-open" disabled={map.locked || !map.layers.land}
        title={t(map.locked ? 'Рельеф заблокирован' : !map.layers.land ? 'Слой суши скрыт' : 'Импорт границ суши')}
        onClick={() => { setError(''); setImporting(true) }}><Icon name="upload" />{t('Импорт границ суши')}</button>
      {showPanel && tool === 'road' && roadOptions}
      {showPanel && tool === 'forest' && forestOptions}
      {showPanel && tool === 'mountain' && <>
        {ridgeOptions}
        <div className="cartographer-options-title"><h3>{t('Вид гор')}</h3></div>
        <MountainPicker value={mountain} theme={map.style} select={setMountain} />
      </>}
      {tool === 'mountain' && <p className="cartographer-tool-hint">{t(ridgeSpline
        ? 'Ставьте точки щелчками. Нажмите Enter, выберите точку и настройте толщину хребта.'
        : 'Нажмите для одной вершины или проведите линию хребта. Форму можно изменить через «Выбор» → «Контур».')}</p>}
      {(tool === 'biome' || tool === 'vegetation' || tool === 'territory' || tool === 'stamp') &&
        <button type="button" className="map-current" onClick={() => togglePalette(tool)}>
          {tool === 'stamp' ? <StampIcon kind="stamp" stamp={stamp} assets={map.assets} theme={map.style} />
            : <i style={{ backgroundColor: tool === 'biome' ? biomeColor(biome) : tool === 'vegetation' ? plants.find(([id]) => id === plant)?.[2] : fill?.color ?? currentRegion?.color }} />}
          <span>{toolLabel}</span>⌄
        </button>}
      {tool === 'eraser' && showPanel && eraserControls}
      {tool === 'eraser' && eraserClick ? null
        : tool === 'location' ? <p>{t('Нажмите на карту, чтобы разместить локацию.')}</p>
        : tool === 'label' ? <p>{t('Нажмите на карту, чтобы добавить название. На реке подпись повторит изгибы русла. Перетащите её или нажмите для правки.')}</p>
        : fill ? <p>{t(fill.owner ? 'Нажмите на провинцию, чтобы передать её государству.' : 'Нажмите внутри территории, чтобы залить её целиком.')}</p>
        : tool === 'territory' && outline ? <p>{t('Обведите территорию. При отпускании контур замкнётся.')}</p>
        : editing ? <p>{t('Двигайте точки мышью или стрелками. Нажмите «+» между точками, чтобы добавить изгиб. Delete удаляет выбранную точку.')}</p>
        : tool === 'select' || tool === 'hand'
        ? <p>{t(tool === 'select' ? 'Перетащите объект, герб или название территории. Клавиша Delete удаляет выделенный объект.'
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
        aria-pressed={layerVisible(id)} onClick={() => toggleLayer(id)}>
        <VisibilityIcon visible={layerVisible(id)} />
        {id === 'provinces' || id === 'borders' ? <Icon name={id === 'borders' ? 'territory' : 'layers'} />
          : id === 'relief' ? <Icon name="relief" />
          : id === 'vegetation' ? <Icon name="vegetation" /> : id === 'biomes' ? <Icon name="biome" /> : id === 'structures' || isFeatureTool(id) ? <Icon name={id} /> : id === 'places' ? <Icon name="location" /> : id === 'grid' ? <StudyIcon name="grid" />
          : <i style={{ backgroundColor: palettes[map.style][id === 'land' ? 4 : id === 'coast' ? 3 : 0] }} />}
        {t(title)}
      </button>)}
      {(large.width !== width || large.height !== height) && <button type="button" className="cartographer-export"
        disabled={exporting || emblems.pending} aria-busy={exporting} onClick={() => download(large)}>
        {exporting ? <StudyIcon name="hourglass" /> : <Icon name="download" />}
        <span>{t('Скачать PNG')} 8K<small>{large.width} × {large.height}</small></span>
      </button>}
      <button type="button" className="cartographer-export" disabled={exporting || emblems.pending}
        onClick={() => download({ width, height }, 'overlay')}>
        <Icon name="download" />{t('Скачать SVG без фона')}
      </button>
      {!isStamp(tool) && tool !== 'location' && tool !== 'label' && tool !== 'eraser' && tool !== 'mountain' && tool !== 'forest' && <p>{t(tool === 'road' ? 'На воде появится мост. Выберите дорогу и нажмите «Участок», чтобы поменять часть покрытия.'
          : tool === 'river' && waterMask?.heights ? 'Река огибает возвышенности. Исток определяется по высоте, его можно выбрать вручную.'
          : tool === 'river' ? 'Река сужается к истоку. Вдали от воды начинайте линию с истока.'
          : 'Перетащите локацию из дерева объектов на карту.')}</p>}
    </aside>
    <div className="cartographer-footer">
      <span>{point ? 'X ' + point.x + '   Y ' + point.y : width + ' × ' + height}</span>
      <span>{viewing ? t('Тяните карту для перемещения. Нажмите на объект, чтобы открыть карточку.') : pan ? t('Перемещение') : tool === 'select' ? t('Выбор')
        : tool === 'eraser' ? toolLabel + ' · ' + (blocked ? t(eraserHint) : eraserName)
        : tool === 'location' ? t('Нажмите на карту, чтобы разместить локацию.')
        : fill && point && !blocked ? [toolLabel, regionAt(ownership, map, point)?.name].filter(Boolean).join(' · ')
        : isFeatureTool(tool) || tool === 'territory' || tool === 'biome' || tool === 'vegetation' || tool === 'label' ? toolLabel + (blocked ? ' · ' + t('Слой скрыт') : '')
        : t(map.locked ? 'Рельеф заблокирован' : !map.layers.land ? 'Слой суши скрыт'
          : tool === 'land' ? 'Кисть суши' : 'Кисть воды')}</span>
      {year !== undefined && <b className="map-year-status" title={timeline?.timeline.name}>{t('Год')} {year}</b>}
      <button type="button" aria-label={t('Уменьшить масштаб')} disabled={view.zoom <= .5} onClick={() => zoomAt(.8)}>−</button>
      <output>{Math.round(scale * 100)}%</output>
      <button type="button" aria-label={t('Увеличить масштаб')} disabled={view.zoom >= 20} onClick={() => zoomAt(1.25)}>+</button>
      <button type="button" title={t('Вписать карту')} aria-label={t('Вписать карту')} onClick={() => setView(fit)}><Icon name="fit" /></button>
    </div>
    {heightEditor && waterMask && <MapHeightEditor map={map} land={waterMask.land} error={error}
      close={() => { setHeightEditor(false); setError('') }} apply={edit => {
        if (!heightBlocked && save(appendEdit({ ...map, layers: { ...map.layers, relief: true } }, edit))) setHeightEditor(false)
      }} />}
    {importing && <MapCoastImport width={map.width} height={map.height} error={error}
      close={() => { setImporting(false); setError('') }} apply={coast => {
        if (save(appendEdit(map, coast))) { setImporting(false); chooseTool('select') }
      }} />}
    {editingLabel && <LabelEditor state={names} map={map} draft={editingLabel} change={setEditingLabel}
      canBind={features.some(f => f.kind === 'river')} toggleBinding={toggleBinding}
      error={error} commit={commitName} close={() => { setEditingLabel(undefined); setError('') }} />}
  </section>
}
