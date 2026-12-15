import type { Point } from './wall.ts'

export const wallObjectsKey = 'arena-atlas:wall:objects:v1'
export const wallCardWidth = 190
export const compactWallCardWidth = wallCardWidth / 3
export const maxWallCardWidth = wallCardWidth * 3

export function clampWallCardWidth(width: number) {
  return Math.min(maxWallCardWidth, Math.max(compactWallCardWidth, width))
}

export type WallObject = Point & { id: string } & (
  | { kind: 'note'; text: string }
  | { kind: 'character'; width?: number; character: { id: string; worldId: string; name: string } }
  | { kind: 'link'; width?: number; link: { key: string; name: string; summary: string; chart?: 'ring' | 'bar' } }
  | { kind: 'pen' | 'arrow' | 'rect'; points: Point[] }
)
export type WallLinkTarget = Pick<Extract<WallObject, { kind: 'character' }>, 'kind' | 'character'>
  | Pick<Extract<WallObject, { kind: 'link' }>, 'kind' | 'link'>

function hasCoordinates(value: unknown): value is Record<string, unknown> & Point {
  return typeof value === 'object' && value !== null && 'x' in value && 'y' in value &&
    Number.isFinite(value.x) && Number.isFinite(value.y)
}

export function isWallObject(value: unknown): value is WallObject {
  if (!hasCoordinates(value) ||
      typeof value.id !== 'string' || !value.id.trim()) return false
  const hasWidth = (value.kind === 'character' || value.kind === 'link') && 'width' in value
  if (Object.keys(value).length !== (hasWidth ? 6 : 5) ||
      hasWidth && (typeof value.width !== 'number' || !Number.isFinite(value.width) || clampWallCardWidth(value.width) !== value.width)) return false
  if (value.kind === 'note') return typeof value.text === 'string'
  if (value.kind === 'link') {
    const link = value.link
    return typeof link === 'object' && link !== null
      && 'key' in link && typeof link.key === 'string' && !!link.key.trim()
      && ('chart' in link
        ? Object.keys(link).length === 4 && link.key.startsWith('tasks:') && (link.chart === 'bar' || link.chart === 'ring')
        : Object.keys(link).length === 3)
      && 'name' in link && typeof link.name === 'string' && !!link.name.trim()
      && 'summary' in link && typeof link.summary === 'string'
  }
  if (value.kind === 'character') {
    const character = value.character
    return typeof character === 'object' && character !== null && Object.keys(character).length === 3
      && 'id' in character && typeof character.id === 'string' && !!character.id.trim()
      && 'worldId' in character && typeof character.worldId === 'string' && !!character.worldId.trim()
      && 'name' in character && typeof character.name === 'string' && !!character.name.trim()
  }
  if (value.kind !== 'pen' && value.kind !== 'arrow' && value.kind !== 'rect') return false
  return Array.isArray(value.points) && (value.kind === 'pen' ? value.points.length > 0 : value.points.length === 2) &&
    value.points.every(point => hasCoordinates(point) && Object.keys(point).length === 2)
}

export function parseWallObjects(raw: string): WallObject[] {
  const data: unknown = JSON.parse(raw)
  if (typeof data !== 'object' || !data || Object.keys(data).length !== 2 ||
      !('version' in data) || data.version !== 1 || !('objects' in data) || !Array.isArray(data.objects)) {
    throw new Error('Не удалось прочитать объекты стены.')
  }
  const ids = new Set<string>()
  for (const item of data.objects) {
    if (!isWallObject(item) || ids.has(item.id)) throw new Error('Не удалось прочитать объекты стены.')
    ids.add(item.id)
  }
  return data.objects
}
