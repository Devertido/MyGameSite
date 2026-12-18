export const foldersKey = 'arena-atlas:home:folders:v1'
export const defaultFolderColor = '#527561'
export type HomeFolder = { id: string; name: string; parentId?: string; color?: string; objects?: string[]; expanded?: boolean }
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
  return parseHomeFolders(storage.getItem(foldersKey) ?? '[]')
}

export function parseHomeFolders(raw: string): HomeFolder[] {
  const folders: unknown = JSON.parse(raw)
  if (!Array.isArray(folders) || !folders.every(folder => folder && typeof folder.id === 'string'
    && typeof folder.name === 'string' && (!folder.parentId || typeof folder.parentId === 'string')
    && (!folder.color || /^#[0-9a-f]{6}$/i.test(folder.color))
    && (folder.expanded === undefined || typeof folder.expanded === 'boolean')
    && (folder.objects === undefined || Array.isArray(folder.objects) && folder.objects.every((item: unknown) => typeof item === 'string')))
    || new Set(folders.map(folder => folder.id)).size !== folders.length
    || !folders.every(folder => canNestFolder(folders, folder.id, folder.parentId))) throw new Error('Не удалось сохранить папки.')
  return folders
}

export function updateHomeFolders(update: (folders: HomeFolder[]) => HomeFolder[], storage: FolderStorage = localStorage) {
  const next = update(readHomeFolders(storage))
  storage.setItem(foldersKey, JSON.stringify(next))
  return next
}

export function setFolderExpanded(folders: HomeFolder[], id: string, expanded: boolean) {
  return folders.map(folder => folder.id === id ? { ...folder, expanded } : folder)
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
  const objects = folder?.objects ?? []
  return folders.filter(item => item.id !== id).map(item => item.parentId === id
    ? { ...item, parentId: folder?.parentId }
    : item.id === folder?.parentId && objects.length
      ? { ...item, objects: [...(item.objects ?? []), ...objects] } : item)
}

export function moveHomeObject(folders: HomeFolder[], object: string, destination?: string) {
  if (destination && !folders.some(folder => folder.id === destination)) {
    throw new Error('Папка назначения не найдена.')
  }
  return folders.map(folder => {
    const objects = folder.objects ?? []
    if (folder.id === destination) return objects.includes(object) ? folder : { ...folder, objects: [...objects, object] }
    return objects.includes(object) ? { ...folder, objects: objects.filter(item => item !== object) } : folder
  })
}
