import type { Point } from './wall.ts'

export const wallObjectsKey = 'arena-atlas:wall:objects:v1'

export type WallObject = Point & { id: string } & (
  | { kind: 'note'; text: string }
  | { kind: 'character'; character: { id: string; worldId: string; name: string } }
  | { kind: 'pen' | 'arrow' | 'rect'; points: Point[] }
)

function hasCoordinates(value: unknown): value is Record<string, unknown> & Point {
  return typeof value === 'object' && value !== null && 'x' in value && 'y' in value &&
    Number.isFinite(value.x) && Number.isFinite(value.y)
}

export function isWallObject(value: unknown): value is WallObject {
  if (!hasCoordinates(value) || Object.keys(value).length !== 5 ||
      typeof value.id !== 'string' || !value.id.trim()) return false
  if (value.kind === 'note') return typeof value.text === 'string'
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
