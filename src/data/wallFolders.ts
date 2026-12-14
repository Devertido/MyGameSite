export const wallFoldersKey = 'arena-atlas:wall:folders:v1'

export type WallFolder = { id: string; name: string; projectIds: string[] }

function isWallFolder(value: unknown): value is WallFolder {
  return !!value && typeof value === 'object'
    && 'id' in value && typeof value.id === 'string' && !!value.id
    && 'name' in value && typeof value.name === 'string' && !!value.name.trim() && value.name.length <= 120
    && 'projectIds' in value && Array.isArray(value.projectIds) && value.projectIds.every(id => typeof id === 'string')
}

export function parseWallFolders(raw: string): WallFolder[] {
  const folders: unknown = JSON.parse(raw)
  if (!Array.isArray(folders) || !folders.every(isWallFolder)
    || new Set(folders.map(folder => folder.id)).size !== folders.length) throw new Error('Invalid wall folders')
  const members = folders.flatMap(folder => folder.projectIds)
  if (new Set(members).size !== members.length) throw new Error('Invalid folder membership')
  return folders
}

export function readWallFolders() {
  return parseWallFolders(localStorage.getItem(wallFoldersKey) ?? '[]')
}

export function saveWallFolders(update: (current: WallFolder[]) => WallFolder[]) {
  const next = update(readWallFolders())
  localStorage.setItem(wallFoldersKey, JSON.stringify(next))
  return next
}
