import type { MapPoint, MapSize, WorldMap } from './cartographer.ts'

export const labelStyles = [
  ['plain', 'Обычная подпись', 28], ['city', 'Город', 26], ['river', 'Река', 24],
  ['mountain', 'Горы', 29], ['sea', 'Море', 38], ['forest', 'Лес', 27],
] as const
export type LabelStyle = typeof labelStyles[number][0]
export type LabelLayer = { kind: 'labelLayer'; key: string; name: string; visible: boolean }
export type MapLabel = MapPoint & {
  kind: 'label'; key: string; layer: string; name: string; style: LabelStyle; size: number; rotation: number
  river?: { id: number; at: number; offset: number }
}
export type LabelEdit = LabelLayer | MapLabel | { kind: 'removeLabel' | 'removeLabelLayer'; key: string }

export function isLabelEdit(edit: WorldMap['edits'][number]): edit is LabelEdit {
  return edit.kind === 'labelLayer' || edit.kind === 'removeLabelLayer' || edit.kind === 'label' || edit.kind === 'removeLabel'
}

export function labelSize(map: MapSize, style: LabelStyle) {
  const base = labelStyles.find(([id]) => style === id)![2]
  return Math.max(6, Math.round(base * Math.min(map.width, map.height) / 1000))
}

// This implicit empty layer also lets older maps accept labels without a data migration.
export function emptyLabels(defaultName = 'Основной') {
  const first: LabelLayer = { kind: 'labelLayer', key: 'names', name: defaultName, visible: true }
  return { layers: new Map([[first.key, first]]), labels: new Map<string, MapLabel>() }
}
export type LabelState = ReturnType<typeof emptyLabels>

const text = (value: string, limit: number) => typeof value === 'string' && !!value.trim() && value.length <= limit
const integer = (value: number, low: number, high: number) => Number.isInteger(value) && value >= low && value <= high

// Validate in history order so undoing a layer deletion brings back its labels and their positions.
export function applyLabelEdit(state: LabelState, edit: LabelEdit, map: MapSize) {
  const { layers, labels } = state
  if (!text(edit.key, 120)) return false
  switch (edit.kind) {
    case 'labelLayer':
      if (!text(edit.name, 60) || typeof edit.visible !== 'boolean') return false
      layers.set(edit.key, edit)
      return true
    case 'removeLabelLayer':
      if (!layers.delete(edit.key)) return false
      for (const [key, label] of labels) if (label.layer === edit.key) labels.delete(key)
      return true
    case 'label':
      if (edit.river !== undefined && (!edit.river || edit.style !== 'river' ||
        !integer(edit.river.id, 0, Number.MAX_SAFE_INTEGER) || !integer(edit.river.offset, -2048, 2048) ||
        !Number.isFinite(edit.river.at) || edit.river.at < 0 || edit.river.at > 1)) return false
      if (!layers.has(edit.layer) || !text(edit.name, 120) || !labelStyles.some(([id]) => id === edit.style) ||
        !integer(edit.x, 0, map.width) || !integer(edit.y, 0, map.height) ||
        !integer(edit.size, 4, 1024) || !integer(edit.rotation, -90, 90)) return false
      labels.set(edit.key, edit)
      return true
    case 'removeLabel':
      return labels.delete(edit.key)
  }
}

export function mapLabels(map: WorldMap, defaultName?: string) {
  const state = emptyLabels(defaultName)
  for (let index = 0; index < map.cursor; index++) {
    const edit = map.edits[index]
    if (isLabelEdit(edit)) applyLabelEdit(state, edit, map)
    if (edit.kind === 'erase' || edit.kind === 'eraseGroup') {
      const targets = new Set(edit.kind === 'erase' ? [edit.target] : edit.targets)
      for (const [key, label] of state.labels) {
        if (label.river && targets.has(label.river.id)) state.labels.delete(key)
      }
    }
  }
  return state
}

// Newer layers are on top. A draft replaces the saved label just for the editor preview.
export function visibleLabels(state: LabelState, draft?: MapLabel) {
  const groups = new Map<string, MapLabel[]>()
  for (const layer of state.layers.values()) if (layer.visible) groups.set(layer.key, [])
  for (const label of state.labels.values()) {
    if (label.key !== draft?.key) groups.get(label.layer)?.push(label)
  }
  if (draft) groups.get(draft.layer)?.push(draft)
  return [...groups.values()].flat()
}
