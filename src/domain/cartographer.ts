export const mapStyles = [['atlas', 'Атлас'], ['paper', 'Пергамент'], ['frost', 'Иней']] as const
export const buildingTools = [
  ['city', 'Город'], ['village', 'Деревня'], ['castle', 'Замок'], ['ruins', 'Руины'], ['bridge', 'Мост'],
] as const
export const featureTools = [
  ['mountain', 'Горы'], ['forest', 'Лес'], ['road', 'Дорога'], ['river', 'Река'], ...buildingTools,
] as const
export const featureLayers = { structures: true, bridge: true, road: true, forest: true, mountain: true, river: true }
export const mapLayers = [
  ['places', 'Локации'], ['structures', 'Строения'], ['bridge', 'Мосты'], ['road', 'Дороги'],
  ['forest', 'Леса'], ['mountain', 'Горные хребты'], ['river', 'Реки'],
  ['grid', 'Сетка'], ['coast', 'Береговая линия'], ['land', 'Суша'], ['ocean', 'Океан'],
] as const
export const mapSize = { min: 256, max: 8192, width: 1600, height: 1000 }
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
export type FeatureStroke = { kind: FeatureKind; size: number; points: number[]; angle?: number }
export type MapFeature = FeatureStroke & { id: number }
type FeatureChange = { kind: 'adjust'; target: number; x: number; y: number; size: number; angle?: number }
  | { kind: 'erase'; target: number }
export type Place = MapPoint & { kind: 'place'; key: string; name: string }
export type MapEdit = BrushStroke | FeatureStroke | FeatureChange | Place | { kind: 'remove'; key: string } | { kind: 'islands' }
export type WorldMap = {
  id: string
  name: string
  width: number
  height: number
  style: MapStyle
  layers: Record<Layer, boolean>
  locked: boolean
  edits: MapEdit[]
  cursor: number
}

export function createWorldMap(name: string, width: number, height: number, islands = false): WorldMap {
  return {
    id: crypto.randomUUID(), name: name.trim(), width, height, style: 'atlas',
    layers: { ...featureLayers, land: true, ocean: true, coast: true, places: true, grid: false },
    locked: false, edits: islands ? [{ kind: 'islands' }] : [], cursor: islands ? 1 : 0,
  }
}

export function appendEdit(map: WorldMap, edit: MapEdit): WorldMap {
  return { ...map, edits: [...map.edits.slice(0, map.cursor), edit], cursor: map.cursor + 1 }
}

export function mapPlaces(map: WorldMap) {
  const places = new Map<string, Place>()
  for (let i = 0; i < map.cursor; i++) {
    const edit = map.edits[i]
    if (edit.kind === 'place') places.set(edit.key, edit)
    if (edit.kind === 'remove') places.delete(edit.key)
  }
  return [...places.values()]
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

export function featureBounds({ points }: FeatureStroke) {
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
  const result: MapFeature[] = []
  for (let id = map.cursor - 1; id >= 0; id--) {
    const edit = map.edits[id]
    if (edit.kind === 'adjust' || edit.kind === 'erase') {
      if (!changes.has(edit.target)) changes.set(edit.target, edit)
      continue
    }
    const change = changes.get(id)
    if (!('points' in edit) || !isFeatureTool(edit.kind) || !map.layers[featureLayer(edit.kind)] || change?.kind === 'erase') continue
    const feature: MapFeature = { id, kind: edit.kind, points: edit.points, size: change?.size ?? edit.size }
    if (edit.kind === 'bridge') feature.angle = change?.angle ?? edit.angle ?? 0
    result.push(change ? moveFeature(map, feature, change.x - edit.points[0], change.y - edit.points[1]) : feature)
  }
  const order = ['river', 'mountain', 'forest', 'road', 'bridge', 'structures']
  return result.sort((a, b) => order.indexOf(featureLayer(a.kind)) - order.indexOf(featureLayer(b.kind)) || a.id - b.id)
}

export function hitFeature(features: MapFeature[], point: MapPoint, tolerance: number) {
  return features.findLast(({ points, size, kind, angle }) => {
    const radius = size / 2 + tolerance
    if (kind === 'bridge') {
      const rad = (angle ?? 0) * Math.PI / 180
      const x = point.x - points[0], y = point.y - points[1]
      return Math.abs(x * Math.cos(rad) + y * Math.sin(rad)) <= radius &&
        Math.abs(y * Math.cos(rad) - x * Math.sin(rad)) <= size * .21 + tolerance
    }
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i], y = points[i + 1]
      const dx = (points[i + 2] ?? x) - x, dy = (points[i + 3] ?? y) - y
      const t = clamp(((point.x - x) * dx + (point.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      if (Math.hypot(x + t * dx - point.x, y + t * dy - point.y) <= radius) return true
    }
    return false
  })
}

export function mapPoint(map: WorldMap, rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, x: number, y: number): MapPoint {
  return {
    x: clamp(Math.round((x - rect.left) / rect.width * map.width), 0, map.width),
    y: clamp(Math.round((y - rect.top) / rect.height * map.height), 0, map.height),
  }
}

const integer = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
const text = (s: unknown): s is string => typeof s === 'string' && Boolean(s.trim())

export function validWorldMap(map: WorldMap) {
  if (!map || !text(map.id) || !text(map.name) || map.name.length > 120 ||
    !integer(map.width, mapSize.min, mapSize.max) || !integer(map.height, mapSize.min, mapSize.max) ||
    !mapStyles.some(([key]) => map.style === key) || typeof map.locked !== 'boolean' ||
    !mapLayers.every(([key]) => typeof map.layers?.[key] === 'boolean') ||
    !Array.isArray(map.edits) || !integer(map.cursor, 0, map.edits.length)) return false
  return map.edits.every((edit, index) => {
    if (!edit) return false
    if (typeof edit !== 'object') return false
    if ('angle' in edit && edit.angle !== undefined &&
      (!integer(edit.angle, 0, 359) || !(edit.kind === 'bridge' ||
        (edit.kind === 'adjust' && map.edits[edit.target]?.kind === 'bridge')))) return false
    if (edit.kind === 'islands') return index === 0
    if (edit.kind === 'place' || edit.kind === 'remove') {
      return text(edit.key) && edit.key.startsWith('reference:location:') &&
        (edit.kind === 'remove' || text(edit.name) && integer(edit.x, 0, map.width) && integer(edit.y, 0, map.height))
    }
    if (edit.kind === 'adjust' || edit.kind === 'erase') {
      if (!integer(edit.target, 0, index - 1) || !isFeatureTool(map.edits[edit.target].kind)) return false
      return edit.kind === 'erase' || (integer(edit.size, 1, 1024) &&
        integer(edit.x, 0, map.width) && integer(edit.y, 0, map.height))
    }
    const minPoints = edit.kind === 'road' || edit.kind === 'river' ? 4 : 2
    if (isBuilding(edit.kind) && edit.points?.length !== 2) return false
    return (edit.kind === 'land' || edit.kind === 'water' || isFeatureTool(edit.kind)) && integer(edit.size, 1, 1024) &&
      Array.isArray(edit.points) && edit.points.length >= minPoints && edit.points.length % 2 === 0 &&
      edit.points.every((n, i) => integer(n, 0, i % 2 === 0 ? map.width : map.height))
  })
}
