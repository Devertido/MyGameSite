import { biomes, emblems, isProvince, plants, stampById, type AreaStroke, type MapAsset, type Region, type RegionEdit, type RegionFill } from './mapCatalog.ts'
import { applyLabelEdit, emptyLabels, isLabelEdit, type LabelEdit } from './mapLabels.ts'
import { course, hitPath, ridgeWidthAt } from './mapPaths.ts'
import { projectRiver } from './mapRivers.ts'
import { validCoastline, type Coastline } from './mapCoast.ts'
import { validHeightEdit, type HeightEdit } from './mapHeight.ts'
import { validTrade } from './trade.ts'
import { datePoliticalEdit, politicalEdits, validationOrder, type MapView } from './mapHistory.ts'
import type { TerritorialEvent } from './territorialEvents.ts'
import { applyRelation, mapThemes, removeRelations, type MapAgreement, type MapTheme, type Relation } from './mapRelations.ts'

export const mapStyles = [['atlas', 'Атлас'], ['paper', 'Пергамент'], ['frost', 'Иней']] as const
export const buildingTools = [
  ['city', 'Город'], ['village', 'Деревня'], ['castle', 'Замок'], ['ruins', 'Руины'], ['bridge', 'Мост'],
] as const
export const mountainTypes = [
  ['snow', 'Снежные пики'], ['crags', 'Острые скалы'], ['green', 'Зелёные горы'],
  ['mesa', 'Столовые горы'], ['volcano', 'Вулканы'], ['hills', 'Холмы'],
] as const
export type MountainKind = typeof mountainTypes[number][0]
export const forestTypes = [
  ['mixed', 'Смешанный лес'], ['fir', 'Хвойный лес'], ['oak', 'Дубрава'], ['birch', 'Берёзовая роща'],
] as const
export type ForestKind = typeof forestTypes[number][0]

export const featureTools = [
  ['mountain', 'Горы'], ['forest', 'Лес'], ['road', 'Дорога'], ['river', 'Река'], ...buildingTools, ['stamp', 'Библиотека объектов'],
] as const
export const roadTypes = [['classic', 'Обычная'], ['paved', 'Мощёная'], ['trail', 'Тропинка'], ['dirt', 'Грунтовая']] as const
export const bridgeTypes = [
  ['timber', 'Деревянный'], ['stone', 'Каменный'], ['rope', 'Подвесной'],
  ['timber-broken', 'Деревянный разрушенный'], ['stone-broken', 'Каменный разрушенный'], ['rope-broken', 'Подвесной разрушенный'],
] as const
export type RoadType = typeof roadTypes[number][0]
export type BridgeType = typeof bridgeTypes[number][0]
export type Paving = { kind: 'paving'; target: number; from: number; to: number; surface: RoadType }
type BridgeChange = { kind: 'bridgeStyle'; target: number; at: number; design: BridgeType | 'none' | 'reset'; scale?: number }
export const featureLayers = { stamp: true, biomes: true, vegetation: true, structures: true, bridge: true, road: true, forest: true, mountain: true, river: true,
  borders: true, provinces: true, relief: true }
export const mapLayers = [
  ['places', 'Локации'], ['stamp', 'Объекты библиотеки'], ['structures', 'Строения'], ['bridge', 'Мосты'], ['road', 'Дороги'],
  ['forest', 'Леса'], ['mountain', 'Горные хребты'], ['river', 'Реки'],
  ['borders', 'Границы'], ['provinces', 'Провинции'],
  ['vegetation', 'Низкая растительность'], ['biomes', 'Покрытие биомов'], ['relief', 'Рельеф высот'], ['grid', 'Сетка'], ['coast', 'Береговая линия'], ['land', 'Суша'], ['ocean', 'Океан'],
] as const
export const mapSize = { min: 256, max: 8192, width: 1600, height: 1000 }
export const mapScopes = [['world', 'Карта мира'], ['region', 'Карта региона'], ['location', 'Карта локации']] as const
export type MapScope = typeof mapScopes[number][0]
export const mapPresets = [
  { title: '8K UHD', width: 7680, height: 4320 },
  { title: '8K × 8K', width: mapSize.max, height: mapSize.max },
]
export type MapSize = { width: number; height: number }

// Use UHD for 16:9 documents and the longest supported edge for other ratios.
export function map8kSize({ width, height }: MapSize): MapSize {
  const long = Math.max(width, height), short = Math.min(width, height)
  const target = long * 9 === short * 16 ? 7680 : mapSize.max
  const scale = Math.max(1, target / long)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}
export type MapStyle = typeof mapStyles[number][0]
export type Layer = typeof mapLayers[number][0]
export type MapPoint = { x: number; y: number }
export type BrushStroke = { kind: 'land' | 'water'; size: number; points: number[] }
export type FeatureKind = typeof featureTools[number][0]
export type BuildingKind = typeof buildingTools[number][0]
// Positions and mouth length are percentages measured along the smoothed river.
export type RiverProfile = { sourceWidth?: number; mouthLength: number; widths: { at: number; width: number }[] }
type FeatureOptions = { source?: 'first' | 'last'; forest?: ForestKind; profile?: RiverProfile
  density?: number; treeSize?: number; ridgeWidths?: number[] }
export type FeatureStroke = FeatureOptions & { kind: FeatureKind; size: number; points: number[]; angle?: number; stamp?: string; mountain?: MountainKind; surface?: RoadType; closed?: boolean; spline?: boolean }
type Crossing = { road: number; at: number }
export type MapFeature = FeatureStroke & { id: number; card?: string; reshaped?: boolean; sections?: Paving[]; design?: BridgeType
  crossing?: Crossing; bridgeScale?: number; spans?: { from: number; to: number }[]; roadPass?: 'edge' | 'body'
  bridges?: BridgeChange[]; riverWidths?: [number, number]; mouth?: number }
type FeatureChange = FeatureOptions & { kind: 'adjust'; target: number; x: number; y: number; size: number; angle?: number; mountain?: MountainKind; points?: number[] }
  | { kind: 'erase'; target: number }
// Coordinates and diameters are percentages of the square location icon.
export type PlacePart = MapPoint & { stamp: string; size: number }
export type Place = MapPoint & { kind: 'place'; key: string; name: string; stamp?: string; size?: number; parts?: PlacePart[] }
export type PlaceEdit = Place & { replaces?: string }
export type MapEdit = (BrushStroke | FeatureStroke | FeatureChange | AreaStroke | RegionEdit | LabelEdit | PlaceEdit | Paving | BridgeChange | { kind: 'remove'; key: string } | { kind: 'islands' } | { kind: 'plain' } | Coastline
  | { kind: 'regionLabel'; key: string; position: MapPoint | null }
  | MapAgreement | HeightEdit
  | { kind: 'featureCard'; target: number; card: string | null }
  | { kind: 'eraseGroup'; targets: number[]; crossings?: Crossing[] }) & { year?: number; changed?: string[] }
export type WorldMap = {
  id: string
  timelineId?: string
  territorialEvents?: TerritorialEvent[]
  theme?: MapTheme
  name: string
  width: number
  height: number
  style: MapStyle
  scope?: MapScope
  layers: Record<Layer, boolean>
  locked: boolean
  political?: boolean
  assets?: MapAsset[]
  edits: MapEdit[]
  cursor: number
}

export function createWorldMap(name: string, width: number, height: number, islands = false, scope: MapScope = 'world'): WorldMap {
  const edits: MapEdit[] = islands ? [{ kind: 'islands' }] : scope === 'location' ? [{ kind: 'plain' }] : []
  return {
    id: crypto.randomUUID(), name: name.trim(), width, height, style: 'atlas', scope,
    layers: { ...featureLayers, land: true, ocean: true, coast: true, places: true, grid: scope === 'location' },
    locked: false, edits, cursor: edits.length,
  }
}

export function appendEdit(map: MapView, edit: MapEdit): WorldMap {
  const dated = datePoliticalEdit(map, edit, () => mapRegions(map))
  if (map.cursor < map.edits.length && map.territorialEvents?.some(e => e.after > map.cursor)) {
    map = { ...map, territorialEvents: map.territorialEvents.map(e => ({ ...e, after: Math.min(e.after, map.cursor) })) }
  }
  return { ...map, edits: [...map.edits.slice(0, map.cursor), dated], cursor: map.cursor + 1 }
}

export function mapPlaces(map: WorldMap) {
  const places = new Map<string, Place>()
  for (let i = 0; i < map.cursor; i++) {
    const edit = map.edits[i]
    if (edit.kind === 'place') {
      // Linking a standalone pin to a card is one undoable action. Later moves keep only the new key.
      if (edit.replaces) {
        const { replaces, ...place } = edit
        places.delete(replaces)
        places.set(place.key, place)
      } else places.set(edit.key, edit)
    }
    if (edit.kind === 'remove') places.delete(edit.key)
  }
  return [...places.values()]
}

function updateRegions(regions: Map<string, Region>, edit: RegionEdit) {
  if (edit.kind === 'region') regions.set(edit.key, edit)
  else {
    regions.delete(edit.key)
    for (const region of regions.values()) if (region.parent === edit.key) regions.delete(region.key)
  }
}

// Label moves belong to the edit history, independently of the ownership grid.
export function regionLabelPositions(map: WorldMap) {
  const positions = new Map<string, MapPoint>()
  for (const edit of politicalEdits(map)) {
    if (edit.kind === 'retire') positions.delete(edit.key)
    if (edit.kind !== 'regionLabel') continue
    if (edit.position) positions.set(edit.key, edit.position)
    else positions.delete(edit.key)
  }
  return positions
}

export function mapRegions(map: WorldMap) {
  const regions = new Map<string, Region>()
  for (const edit of politicalEdits(map)) {
    if (edit.kind === 'region' || edit.kind === 'retire') updateRegions(regions, edit)
  }
  return [...regions.values()]
}

// Change the region record, not the strokes: disconnected parts and islands change together.
export function fillRegion(map: WorldMap, key: string, fill: RegionFill): WorldMap {
  const regions = mapRegions(map)
  const region = regions.find(r => r.key === key)
  if (!region) return map
  const owner = regions.find(r => r.key === fill.owner && !isProvince(r))
  if (fill.owner && (!owner || !isProvince(region))) return map
  const color = owner?.color ?? fill.color
  const parent = owner?.key ?? region.parent
  return color === region.color && parent === region.parent ? map : appendEdit(map, { ...region, color, parent })
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export function isFeatureTool(kind: string): kind is FeatureKind {
  return featureTools.some(([id]) => id === kind)
}

export function isBuilding(kind: string): kind is BuildingKind {
  return buildingTools.some(([id]) => id === kind)
}

export function isStamp(kind: string): kind is BuildingKind | 'stamp' {
  return kind === 'stamp' || isBuilding(kind)
}

export function featureLayer(kind: FeatureKind) {
  return isBuilding(kind) && kind !== 'bridge' ? 'structures' : kind
}

// A drag repositions one stamp. For bridges, the two banks define its length and direction.
export function placeBuilding(kind: BuildingKind, size: number, start: MapPoint, end: MapPoint, scale: number): FeatureStroke {
  const dx = end.x - start.x, dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  if (kind === 'bridge' && length * scale >= 5) {
    const angle = (Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360
    return { kind, size: clamp(Math.round(length), 8, 1024), angle,
      points: [Math.round((start.x + end.x) / 2), Math.round((start.y + end.y) / 2)] }
  }
  return { kind, size, points: [end.x, end.y] }
}

export function featureBounds({ points }: { points: number[] }) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i])
    top = Math.min(top, points[i + 1])
    right = Math.max(right, points[i])
    bottom = Math.max(bottom, points[i + 1])
  }
  return { left, top, right, bottom }
}

export function moveFeature(map: MapSize, feature: MapFeature, dx: number, dy: number): MapFeature {
  const bounds = featureBounds(feature)
  const x = clamp(dx, -bounds.left, map.width - bounds.right)
  const y = clamp(dy, -bounds.top, map.height - bounds.bottom)
  return { ...feature, points: feature.points.map((n, i) => n + (i % 2 ? y : x)) }
}

// The creation index stays stable when branching after undo. Each adjustment stores the complete transform.
export function mapFeatures(map: WorldMap): MapFeature[] {
  const changes = new Map<number, FeatureChange>()
  const cards = new Map<number, string | null>()
  const paving = new Map<number, Paving[]>()
  const designs = new Map<number, BridgeChange[]>()
  function rememberDesign(edit: BridgeChange) {
    const list = designs.get(edit.target) ?? []
    list.push(edit)
    designs.set(edit.target, list)
  }
  const result: MapFeature[] = []
  for (let id = map.cursor - 1; id >= 0; id--) {
    const edit = map.edits[id]
    if (edit.kind === 'featureCard') {
      if (!cards.has(edit.target)) cards.set(edit.target, edit.card)
      continue
    }
    if (edit.kind === 'paving') {
      const list = paving.get(edit.target) ?? []
      list.push(edit)
      paving.set(edit.target, list)
      continue
    }
    if (edit.kind === 'bridgeStyle') {
      rememberDesign(edit)
      continue
    }
    if (edit.kind === 'eraseGroup') {
      for (const { road, at } of edit.crossings ?? []) {
        rememberDesign({ kind: 'bridgeStyle', target: road, at, design: 'none' })
      }
      for (const target of edit.targets) if (!changes.has(target)) changes.set(target, { kind: 'erase', target })
      continue
    }
    if (edit.kind === 'adjust' || edit.kind === 'erase') {
      if (!changes.has(edit.target)) changes.set(edit.target, edit)
      continue
    }
    const change = changes.get(id)
    if (!('points' in edit) || !isFeatureTool(edit.kind) || !map.layers[featureLayer(edit.kind)] || change?.kind === 'erase') continue
    const feature: MapFeature = { id, kind: edit.kind, points: edit.points, size: change?.size ?? edit.size }
    const card = cards.get(id)
    if (card) feature.card = card
    if ('angle' in edit || change?.angle !== undefined || edit.kind === 'bridge') {
      feature.angle = change?.angle ?? ('angle' in edit ? edit.angle : undefined) ?? 0
    }
    if (edit.kind === 'stamp') feature.stamp = edit.stamp
    if (edit.kind === 'forest' && edit.closed) feature.closed = true
    if (edit.kind === 'forest' && (change?.forest || edit.forest)) feature.forest = change?.forest ?? edit.forest
    if (edit.kind === 'forest') {
      if (change?.density || edit.density) feature.density = change?.density ?? edit.density
      if (change?.treeSize || edit.treeSize) feature.treeSize = change?.treeSize ?? edit.treeSize
    }
    if (edit.kind === 'river') {
      const settings = change ?? edit
      if (settings.source) feature.source = settings.source
      if (settings.profile) feature.profile = settings.profile
    }
    if (edit.kind === 'road') {
      if (edit.spline) feature.reshaped = true
      if (edit.surface) feature.surface = edit.surface
      if (paving.has(id)) feature.sections = paving.get(id)!.reverse()
      const overrides = designs.get(id)
      if (overrides) {
        const reset = overrides.findIndex(change => change.design === 'reset')
        feature.bridges = overrides.filter((change, index) => change.design !== 'reset' &&
          (change.design !== 'none' || reset < 0 || index < reset))
      }
    }
    if (edit.kind === 'bridge') {
      const design = designs.get(id)?.[0]?.design
      if (design && design !== 'none' && design !== 'reset') feature.design = design
    }
    if (edit.kind === 'mountain') {
      if (edit.spline) feature.reshaped = true
      if (change?.ridgeWidths || edit.ridgeWidths) feature.ridgeWidths = change?.ridgeWidths ?? edit.ridgeWidths
      const mountain = change?.mountain ?? edit.mountain
      if (mountain) feature.mountain = mountain
    }
    if (change?.points) {
      feature.points = change.points
      feature.reshaped = true
    }
    result.push(change && !change.points ? moveFeature(map, feature, change.x - edit.points[0], change.y - edit.points[1]) : feature)
  }
  const order = ['river', 'forest', 'mountain', 'road', 'bridge', 'structures', 'stamp']
  return result.sort((a, b) => order.indexOf(featureLayer(a.kind)) - order.indexOf(featureLayer(b.kind)) || a.id - b.id)
}

export function hitFeature(features: MapFeature[], point: MapPoint, tolerance: number, onLand?: (p: MapPoint) => boolean) {
  return features.findLast(feature => {
    const { size, kind, angle } = feature
    if (kind === 'forest' && onLand && !onLand(point)) return false
    if (kind === 'river' && feature.riverWidths) return !!projectRiver(feature, point, tolerance)
    const points = hitPath(feature)
    const ridge = kind === 'mountain' && feature.ridgeWidths ? course(feature) : undefined
    const radius = size / 2 + tolerance
    if (isStamp(kind) && !feature.crossing) {
      const rad = (angle ?? 0) * Math.PI / 180
      const x = point.x - points[0], y = point.y - points[1]
      const halfHeight = kind === 'bridge' ? size * .21 + tolerance : radius
      return Math.abs(x * Math.cos(rad) + y * Math.sin(rad)) <= radius &&
        Math.abs(y * Math.cos(rad) - x * Math.sin(rad)) <= halfHeight
    }
    const closed = kind === 'forest' && feature.closed && points.length >= 6
    return containsPath(points, point, radius, !!closed, ridge ? (index, t, length) =>
      ridge[index] ? tolerance + ridgeWidthAt(feature, ridge[index].distance + t * length) / 2 : radius : undefined)
  })
}

export function containsPath(points: number[], point: MapPoint, radius: number, closed: boolean,
  reachAt?: (index: number, t: number, length: number) => number) {
  let inside = false
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], y = points[i + 1]
    const dx = (points[i + 2] ?? (closed ? points[0] : x)) - x
    const dy = (points[i + 3] ?? (closed ? points[1] : y)) - y
    if (closed && (y > point.y) !== (y + dy > point.y) && point.x < x + dx * (point.y - y) / dy) inside = !inside
    const t = clamp(((point.x - x) * dx + (point.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    const reach = reachAt?.(i / 2, t, Math.hypot(dx, dy)) ?? radius
    if (Math.hypot(x + t * dx - point.x, y + t * dy - point.y) <= reach) return true
  }
  return inside
}

// Resolve both layers even on a physical map with the political overlays hidden.
// A province takes precedence over the underlying country until its paint is erased.
export function territoryForPlace(map: WorldMap, regions: Map<string, Region>, point: MapPoint, history = politicalEdits(map)) {
  if (!regions.size) return {}
  let country: Region | undefined
  let district: Region | undefined
  let borders = true, provinces = true
  for (let i = history.length - 1; i >= 0 && (borders || provinces); i--) {
    const edit = history[i]
    if (edit.kind !== 'territory') continue
    const region = regions.get(edit.region)
    if (edit.region && !region) continue
    const province = region && isProvince(region)
    if (region && !(province ? provinces : borders)) continue
    if (!containsPath(edit.points, point, edit.outline ? 0 : edit.size / 2, !!edit.outline)) continue
    if (!region) {
      if (edit.layer !== 'provinces') borders = false
      if (edit.layer !== 'borders') provinces = false
    } else if (province) {
      if (region.parent) return { country: regions.get(region.parent), district: region }
      district = region
      provinces = false
    } else {
      country = region
      borders = false
    }
  }
  return { country, district }
}

export function countryForPlace(map: WorldMap, regions: Map<string, Region>, point: MapPoint, history = politicalEdits(map)) {
  return territoryForPlace(map, regions, point, history).country
}

// Sample between pointer events so a quick sweep still hits narrow roads and rivers.
// Keep the original drawing order throughout the gesture to avoid erasing through stacked symbols.
export function sweepFeatures(features: MapFeature[], from: MapPoint, to: MapPoint, radius: number, targets: Set<number>, onLand?: (p: MapPoint) => boolean) {
  const dx = to.x - from.x, dy = to.y - from.y
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, radius)))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const hit = hitFeature(features, { x: from.x + t * dx, y: from.y + t * dy }, radius, onLand)
    if (hit) targets.add(hit.id)
  }
}

export function mapPoint(map: WorldMap, rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, x: number, y: number): MapPoint {
  return {
    x: clamp(Math.round((x - rect.left) / rect.width * map.width), 0, map.width),
    y: clamp(Math.round((y - rect.top) / rect.height * map.height), 0, map.height),
  }
}

const integer = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
function validRiverOptions(edit: FeatureOptions, river: boolean) {
  if (edit.source !== undefined && (!river || !['first', 'last'].includes(edit.source))) return false
  const p = edit.profile
  return p === undefined || (river && !!p && integer(p.mouthLength, 0, 100) &&
    (p.sourceWidth === undefined || integer(p.sourceWidth, 1, 1024)) &&
    Array.isArray(p.widths) && p.widths.length <= 99 && p.widths.every((stop, i) =>
      stop && integer(stop.at, 1, 99 - p.mouthLength) && integer(stop.width, 1, 1024) &&
      (!i || stop.at > p.widths[i - 1].at)))
}
const text = (s: unknown): s is string => typeof s === 'string' && Boolean(s.trim())

function validPlaceKey(key: string) {
  return text(key) && (key.startsWith('reference:location:') || key.startsWith('map-location:'))
}

export function validWorldMap(map: WorldMap) {
  if (!map || !text(map.id) || !text(map.name) || map.name.length > 120 ||
    (map.timelineId !== undefined && !text(map.timelineId)) ||
    (map.theme !== undefined && !mapThemes.some(([key]) => key === map.theme)) ||
    !integer(map.width, mapSize.min, mapSize.max) || !integer(map.height, mapSize.min, mapSize.max) ||
    !mapStyles.some(([key]) => map.style === key) || typeof map.locked !== 'boolean' ||
    (map.scope !== undefined && !mapScopes.some(([key]) => key === map.scope)) ||
    !mapLayers.every(([key]) => typeof map.layers?.[key] === 'boolean') ||
    !Array.isArray(map.edits) || !integer(map.cursor, 0, map.edits.length)) return false
  const assets = new Set<string>()
  if (map.political !== undefined && typeof map.political !== 'boolean') return false
  if (map.assets !== undefined) {
    if (!Array.isArray(map.assets)) return false
    for (const asset of map.assets) {
      if (!asset || !text(asset.id) || !asset.id.startsWith('custom:') || assets.has(asset.id) ||
        !text(asset.name) || asset.name.length > 120 || !text(asset.src) ||
        !/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(asset.src)) return false
      assets.add(asset.id)
    }
  }
  const regions = new Map<string, Region>()
  const labels = emptyLabels()
  const ordered = validationOrder(map)
  if (!ordered) return false
  const diplomacy = new Map<string, Relation>()
  return ordered.every((edit, index) => {
    if (!edit) return false
    if (typeof edit !== 'object') return false
    if (edit.kind === 'relation') return applyRelation(diplomacy, edit, regions)
    if (edit.kind === 'tradeRoute') return validPlaceKey(edit.from) && validPlaceKey(edit.to) && edit.from !== edit.to &&
      (edit.goods === null || (Array.isArray(edit.goods) && edit.goods.length > 0 && edit.goods.every(text)))
    if (edit.kind === 'featureCard') {
      return integer(edit.target, 0, index - 1) && isFeatureTool(map.edits[edit.target].kind) &&
        (edit.card === null || (text(edit.card) && /^(?:reference|card|character):.+/.test(edit.card)))
    }
    if (edit.kind === 'paving' || edit.kind === 'bridgeStyle') {
      if (!integer(edit.target, 0, index - 1)) return false
      const target = map.edits[edit.target].kind
      if (edit.kind === 'paving') return target === 'road' && Number.isFinite(edit.from) && Number.isFinite(edit.to) &&
        edit.from >= 0 && edit.from < edit.to && edit.to <= 1 && roadTypes.some(([id]) => id === edit.surface)
      return (target === 'road' || target === 'bridge') && Number.isFinite(edit.at) && edit.at >= 0 && edit.at <= 1 &&
        (edit.scale === undefined || integer(edit.scale, 50, 250)) &&
        (bridgeTypes.some(([id]) => id === edit.design) || (target === 'road' && (edit.design === 'none' || edit.design === 'reset')))
    }
    if ('surface' in edit && edit.surface !== undefined &&
      (edit.kind !== 'road' || !roadTypes.some(([id]) => id === edit.surface))) return false
    if ('ridgeWidths' in edit && edit.ridgeWidths !== undefined) {
      if (!(edit.kind === 'mountain' && edit.spline || edit.kind === 'adjust' && map.edits[edit.target]?.kind === 'mountain') ||
        !Array.isArray(edit.ridgeWidths) || !edit.points || edit.ridgeWidths.length * 2 !== edit.points.length ||
        !edit.ridgeWidths.every(n => integer(n, 20, 250))) return false
    }
    if (('density' in edit && edit.density !== undefined) || ('treeSize' in edit && edit.treeSize !== undefined)) {
      if (!(edit.kind === 'forest' || edit.kind === 'adjust' && map.edits[edit.target]?.kind === 'forest') ||
        (edit.density !== undefined && !integer(edit.density, 1, 100)) ||
        (edit.treeSize !== undefined && !integer(edit.treeSize, 40, 250))) return false
    }
    if ('mountain' in edit && edit.mountain !== undefined &&
      (!mountainTypes.some(([id]) => id === edit.mountain) || !(edit.kind === 'mountain' ||
        (edit.kind === 'adjust' && map.edits[edit.target]?.kind === 'mountain')))) return false
    if ('angle' in edit && edit.angle !== undefined &&
      (!integer(edit.angle, 0, 359) || !(isStamp(edit.kind) ||
        (edit.kind === 'adjust' && isStamp(map.edits[edit.target]?.kind))))) return false
    if (isLabelEdit(edit)) {
      if (edit.kind === 'label' && edit.river &&
        (!integer(edit.river.id, 0, index - 1) || map.edits[edit.river.id].kind !== 'river')) return false
      return applyLabelEdit(labels, edit, map)
    }
    if (edit.kind === 'regionLabel') {
      const p = edit.position
      return regions.has(edit.key) && (p === null ||
        !!p && integer(p.x, 0, map.width) && integer(p.y, 0, map.height))
    }
    if (edit.kind === 'region' || edit.kind === 'retire') {
      if (!text(edit.key)) return false
      if (edit.kind === 'retire') {
        if (!regions.has(edit.key)) return false
        removeRelations(diplomacy, edit.key)
      } else if ((edit.changed && !regions.has(edit.key)) ||
        (edit.cultureId !== undefined && !text(edit.cultureId)) || (edit.faithId !== undefined && !text(edit.faithId)) ||
        !text(edit.name) || edit.name.length > 60 || !/^#[\da-f]{6}$/i.test(edit.color) ||
        (edit.fontSize !== undefined && !integer(edit.fontSize, 4, 1024)) ||
        (edit.labelAngle !== undefined && !integer(edit.labelAngle, -90, 90)) ||
        (edit.labelBend !== undefined && !integer(edit.labelBend, -35, 35)) ||
        (edit.labelSpan !== undefined && !integer(edit.labelSpan, 10, 100)) ||
        (edit.trade !== undefined && !validTrade(edit.trade)) ||
        (edit.showShield !== undefined && typeof edit.showShield !== 'boolean') ||
        (edit.localCrest !== undefined && typeof edit.localCrest !== 'boolean') ||
        (edit.organization !== undefined && (!text(edit.organization) || !edit.organization.startsWith('reference:organization:'))) ||
        !emblems.includes(edit.crest) || typeof edit.parent !== 'string' ||
        (edit.province !== undefined && typeof edit.province !== 'boolean') ||
        (edit.parent && (edit.parent === edit.key || !regions.has(edit.parent) || isProvince(regions.get(edit.parent)!))) ||
        (regions.has(edit.key) && isProvince(regions.get(edit.key)!) !== isProvince(edit))) return false
      updateRegions(regions, edit)
      return true
    }
    if (edit.kind === 'islands') return index === 0
    if (edit.kind === 'plain') return true
    if (edit.kind === 'coastline') return validCoastline(edit)
    if (edit.kind === 'heightmap') return validHeightEdit(map, edit)
    if (edit.kind === 'place' || edit.kind === 'remove') {
      return validPlaceKey(edit.key) &&
        (edit.kind === 'remove' || text(edit.name) && integer(edit.x, 0, map.width) && integer(edit.y, 0, map.height) &&
          (edit.replaces === undefined || (validPlaceKey(edit.replaces) && edit.replaces !== edit.key)) &&
          (edit.size === undefined || integer(edit.size, 8, 1024)) &&
          (edit.parts === undefined || (!edit.stamp && Array.isArray(edit.parts) && edit.parts.length > 0 &&
            edit.parts.every(p => p && integer(p.size, 8, 100) && integer(p.x, p.size / 2, 100 - p.size / 2) &&
              integer(p.y, p.size / 2, 100 - p.size / 2) && (stampById.has(p.stamp) || assets.has(p.stamp))))) &&
          (edit.stamp === undefined || stampById.has(edit.stamp) || assets.has(edit.stamp)))
    }
    if (edit.kind === 'eraseGroup') {
      if (edit.crossings !== undefined && (!Array.isArray(edit.crossings) || !edit.crossings.every(c =>
        c && integer(c.road, 0, index - 1) && map.edits[c.road].kind === 'road' &&
        Number.isFinite(c.at) && c.at >= 0 && c.at <= 1))) return false
      return Array.isArray(edit.targets) && (edit.targets.length > 0 || !!edit.crossings?.length) && edit.targets.length <= index &&
        new Set(edit.targets).size === edit.targets.length &&
        edit.targets.every(id => integer(id, 0, index - 1) && isFeatureTool(map.edits[id].kind))
    }
    if (edit.kind === 'adjust' || edit.kind === 'erase') {
      if (!integer(edit.target, 0, index - 1) || !isFeatureTool(map.edits[edit.target].kind)) return false
      if (edit.kind === 'adjust' && !validRiverOptions(edit, map.edits[edit.target].kind === 'river')) return false
      if (edit.kind === 'adjust' && edit.forest !== undefined &&
        (map.edits[edit.target].kind !== 'forest' || !forestTypes.some(([id]) => id === edit.forest))) return false
      if (edit.kind === 'adjust' && edit.points !== undefined) {
        const points = edit.points
        if (isStamp(map.edits[edit.target].kind) || !Array.isArray(points) || points.length < 4 || points.length % 2 ||
          points[0] !== edit.x || points[1] !== edit.y || points.every((n, i) => n === points[i % 2]) ||
          !points.every((n, i) => integer(n, 0, i % 2 ? map.height : map.width))) return false
      }
      return edit.kind === 'erase' || (integer(edit.size, 1, 1024) &&
        integer(edit.x, 0, map.width) && integer(edit.y, 0, map.height))
    }
    const minPoints = edit.kind === 'territory' && edit.outline ? 6 : edit.kind === 'road' || edit.kind === 'river' ? 4 : 2
    if (edit.kind === 'river' && !validRiverOptions(edit, true)) return false
    if ((edit.kind === 'road' || edit.kind === 'mountain') && edit.spline !== undefined && typeof edit.spline !== 'boolean') return false
    if (edit.kind === 'forest' && edit.closed !== undefined && typeof edit.closed !== 'boolean') return false
    if (edit.kind === 'forest' && edit.forest !== undefined && !forestTypes.some(([id]) => id === edit.forest)) return false
    if (isStamp(edit.kind) && edit.points?.length !== 2) return false
    if (edit.kind === 'stamp' && (!edit.stamp || !(assets.has(edit.stamp) || stampById.has(edit.stamp)))) return false
    if (edit.kind === 'vegetation' && edit.plant !== '' && !plants.some(([id]) => id === edit.plant)) return false
    if (edit.kind === 'biome' && edit.biome !== '' && !biomes.some(([id]) => id === edit.biome)) return false
    if (edit.kind === 'territory' && ((edit.region !== '' && !regions.has(edit.region)) ||
      (edit.layer !== undefined && edit.layer !== 'borders' && edit.layer !== 'provinces') ||
      (edit.outline !== undefined && typeof edit.outline !== 'boolean'))) return false
    return (edit.kind === 'land' || edit.kind === 'water' || edit.kind === 'biome' || edit.kind === 'vegetation' || edit.kind === 'territory' ||
      isFeatureTool(edit.kind)) && integer(edit.size, 1, 1024) &&
      Array.isArray(edit.points) && edit.points.length >= minPoints && edit.points.length % 2 === 0 &&
      edit.points.every((n, i) => integer(n, 0, i % 2 === 0 ? map.width : map.height))
  })
}
