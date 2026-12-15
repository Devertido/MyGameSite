const foldersKey = 'arena-atlas:home:folders:v1'
export const defaultFolderColor = '#527561'
export type HomeFolder = { id: string; name: string; parentId?: string; color?: string }
type FolderStorage = Pick<Storage, 'getItem' | 'setItem'>

export function canNestFolder(folders: HomeFolder[], id: string, destination: string | undefined) {
  const seen = new Set([id])
  while (destination) {
    const parent = folders.find(folder => folder.id === destination)
    if (!parent || seen.has(destination)) return false
    seen.add(destination)
    destination = parent.parentId
  }
  return true
}

export function readHomeFolders(storage: Pick<Storage, 'getItem'> = localStorage): HomeFolder[] {
  const folders: unknown = JSON.parse(storage.getItem(foldersKey) ?? '[]')
  if (!Array.isArray(folders) || !folders.every(folder => folder && typeof folder.id === 'string'
    && typeof folder.name === 'string' && (!folder.parentId || typeof folder.parentId === 'string')
    && (!folder.color || /^#[0-9a-f]{6}$/i.test(folder.color)))
    || new Set(folders.map(folder => folder.id)).size !== folders.length
    || !folders.every(folder => canNestFolder(folders, folder.id, folder.parentId))) throw new Error('Не удалось сохранить папки.')
  return folders
}

export function updateHomeFolders(update: (folders: HomeFolder[]) => HomeFolder[], storage: FolderStorage = localStorage) {
  const next = update(readHomeFolders(storage))
  storage.setItem(foldersKey, JSON.stringify(next))
  return next
}

export function saveHomeFolder(folders: HomeFolder[], folder: HomeFolder) {
  const name = folder.name.trim()
  if (!name || name.length > 120) throw new Error('Введите название папки.')
  if (!canNestFolder(folders, folder.id, folder.parentId)) throw new Error('Нельзя переместить папку в неё саму или в её подпапку.')
  const next = { ...folder, name }
  return folders.some(item => item.id === folder.id)
    ? folders.map(item => item.id === folder.id ? next : item) : [...folders, next]
}

export function deleteHomeFolder(folders: HomeFolder[], id: string) {
  const folder = folders.find(item => item.id === id)
  return folders.filter(item => item.id !== id).map(item => item.parentId === id
    ? { ...item, parentId: folder?.parentId } : item)
}
