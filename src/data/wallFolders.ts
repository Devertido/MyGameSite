export const wallFoldersKey = 'arena-atlas:wall:folders:v1'

export type WallFolder = { id: string; name: string; projectIds: string[]; parentId?: string }

function isWallFolder(value: unknown): value is WallFolder {
  return !!value && typeof value === 'object'
    && 'id' in value && typeof value.id === 'string' && !!value.id
    && 'name' in value && typeof value.name === 'string' && !!value.name.trim() && value.name.length <= 120
    && 'projectIds' in value && Array.isArray(value.projectIds) && value.projectIds.every(id => typeof id === 'string')
    && (!('parentId' in value) || typeof value.parentId === 'string' && !!value.parentId)
}

function checkFolderParent(folders: WallFolder[], folderId: string, parentId?: string) {
  const byId = new Map(folders.map(folder => [folder.id, folder]))
  const seen = new Set([folderId])
  let next = parentId
  while (next) {
    if (seen.has(next)) throw new Error('Нельзя переместить папку в неё саму или в её подпапку.')
    const parent = byId.get(next)
    if (!parent) throw new Error('Не удалось сохранить папки.')
    seen.add(next)
    next = parent.parentId
  }
}

export function moveWallFolder(folders: WallFolder[], id: string, parentId: string | null) {
  checkFolderParent(folders, id, parentId ?? undefined)
  return folders.map(folder => folder.id === id ? { ...folder, parentId: parentId ?? undefined } : folder)
}

export function removeWallFolder(folders: WallFolder[], id: string) {
  return folders.filter(folder => folder.id !== id).map(folder =>
    folder.parentId === id ? { ...folder, parentId: undefined } : folder)
}

export function parseWallFolders(raw: string): WallFolder[] {
  const folders: unknown = JSON.parse(raw)
  if (!Array.isArray(folders) || !folders.every(isWallFolder)
    || new Set(folders.map(folder => folder.id)).size !== folders.length) throw new Error('Invalid wall folders')
  const members = folders.flatMap(folder => folder.projectIds)
  if (new Set(members).size !== members.length) throw new Error('Invalid folder membership')
  for (const folder of folders) checkFolderParent(folders, folder.id, folder.parentId)
  return folders
}

export function readWallFolders() {
  return parseWallFolders(localStorage.getItem(wallFoldersKey) ?? '[]')
}

export function saveWallFolders(update: (current: WallFolder[]) => WallFolder[]) {
  const next = update(readWallFolders())
  const raw = JSON.stringify(next)
  parseWallFolders(raw)
  localStorage.setItem(wallFoldersKey, raw)
  return next
}
