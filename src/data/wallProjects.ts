import { isWallObject, parseWallObjects, wallObjectsKey, type WallObject } from '../domain/wallObjects.ts'

export type WallProject = { id: string; name: string; updatedAt: string | null }
export const defaultProject: WallProject = { id: 'default', name: 'Моя стена', updatedAt: null }
export const activeWallProjectKey = 'arena-atlas:wall:active:v1'
const prefix = 'arena-atlas:wall:project:v1:'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const fileError = 'Не удалось прочитать проект. Проверьте JSON-файл.'
const openError = 'Не удалось открыть проект.'
type StorageReader = Pick<Storage, 'getItem'>
type ProjectStorage = Pick<Storage, 'getItem' | 'setItem'>

export function isWallProjectKey(key: string) {
  return key.startsWith(prefix) && uuid.test(key.slice(prefix.length))
}

export function wallProjectKey(id: string) {
  if (id === defaultProject.id) return wallObjectsKey
  if (!uuid.test(id)) throw new Error(openError)
  return prefix + id
}

function validName(name: unknown): name is string {
  return typeof name === 'string' && !!name.trim() && name.length <= 120
}

function validObjects(objects: unknown): objects is WallObject[] {
  return Array.isArray(objects) && objects.every(isWallObject) && new Set(objects.map(item => item.id)).size === objects.length
}

export function parseWallProject(raw: string) {
  let data: Record<string, unknown>
  try { data = JSON.parse(raw) }
  catch { throw new Error(fileError) }
  if (!data || data.kind !== 'arena-atlas-project' || data.version !== 1 || Object.keys(data).length !== 5 ||
      !validName(data.name) || typeof data.updatedAt !== 'string' || !Number.isFinite(Date.parse(data.updatedAt)) ||
      new Date(data.updatedAt).toISOString() !== data.updatedAt || !validObjects(data.objects)) throw new Error(fileError)
  return { name: data.name, updatedAt: data.updatedAt, objects: data.objects }
}

export function encodeWallProject(name: string, objects: WallObject[], updatedAt = new Date().toISOString()) {
  return JSON.stringify({ kind: 'arena-atlas-project', version: 1, name, updatedAt, objects })
}

export function readStoredWall(id: string, storage: StorageReader) {
  const raw = storage.getItem(wallProjectKey(id))
  if (id === defaultProject.id) {
    return { raw, project: defaultProject, objects: raw === null ? [] : parseWallObjects(raw) }
  }
  if (raw === null) throw new Error(openError)
  const { name, updatedAt, objects } = parseWallProject(raw)
  return { raw, project: { id, name, updatedAt }, objects }
}

export function activeWallProject(storage?: StorageReader): WallProject | null {
  try {
    const source = storage ?? localStorage
    const id = source.getItem(activeWallProjectKey)
    if (id === null) return null
    const saved = readStoredWall(id, source)
    return saved.raw === null ? null : saved.project
  } catch { return null }
}

export function listWallProjects(storage?: Pick<Storage, 'length' | 'key' | 'getItem'>): WallProject[] {
  const projects: WallProject[] = []
  try {
    const source = storage ?? localStorage
    const selected = source.getItem(activeWallProjectKey)
    const ids = new Set<string>()
    for (let index = 0; index < source.length; index++) {
      const key = source.key(index)
      if (key === wallObjectsKey) ids.add(defaultProject.id)
      else if (key && isWallProjectKey(key)) ids.add(key.slice(prefix.length))
    }
    for (const id of ids) {
      try { projects.push(readStoredWall(id, source).project) }
      catch { /* A damaged project must not hide the others. */ }
    }
    return projects.sort((a, b) => Number(b.id === selected) - Number(a.id === selected) ||
      (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
  } catch { return [] }
}

export function deleteWallProject(project: WallProject, storage?: Pick<Storage, 'getItem' | 'removeItem'>) {
  try {
    const target = storage ?? localStorage
    const key = wallProjectKey(project.id)
    if (target.getItem(activeWallProjectKey) === project.id) target.removeItem(activeWallProjectKey)
    target.removeItem(key)
  } catch { throw new Error('Не удалось удалить проект.') }
}

export function activateWallProject(project: WallProject, storage?: ProjectStorage) {
  try {
    const target = storage ?? localStorage
    const { raw } = readStoredWall(project.id, target)
    // Keep the empty default wall in the list after switching to a named project.
    if (raw === null) target.setItem(wallObjectsKey, JSON.stringify({ version: 1, objects: [] }))
    target.setItem(activeWallProjectKey, project.id)
  } catch { throw new Error(openError) }
}

export function createWallProject(name: string, objects: WallObject[] = [], storage?: ProjectStorage): WallProject {
  if (!validName(name)) throw new Error('Введите название проекта.')
  if (!validObjects(objects)) throw new Error(fileError)
  try {
    const target = storage ?? localStorage
    const project = { id: crypto.randomUUID(), name: name.trim(), updatedAt: new Date().toISOString() }
    const key = wallProjectKey(project.id)
    if (target.getItem(key) !== null) throw new Error('Duplicate project ID')
    target.setItem(key, encodeWallProject(project.name, objects, project.updatedAt))
    return project
  } catch { throw new Error('Не удалось сохранить проект.') }
}

export function renameWallProject(id: string, name: string, storage: ProjectStorage = localStorage): WallProject {
  if (!validName(name)) throw new Error('Введите название стены.')
  if (id === defaultProject.id) throw new Error('Не удалось переименовать стену.')
  const { project, objects } = readStoredWall(id, storage)
  const title = name.trim()
  if (title === project.name) return project
  const updatedAt = new Date().toISOString()
  storage.setItem(wallProjectKey(id), encodeWallProject(title, objects, updatedAt))
  return { ...project, name: title, updatedAt }
}

export function importWallProject(json: string, fallbackName: string, storage?: ProjectStorage): WallProject {
  const raw = json.replace(/^\uFEFF/u, '')
  let contents
  try { contents = parseWallProject(raw) }
  catch {
    try { contents = { name: fallbackName, objects: parseWallObjects(raw) } }
    catch { throw new Error(fileError) }
  }
  return createWallProject(contents.name, contents.objects, storage)
}

export function exportWallProject(project: WallProject, storage?: StorageReader): string {
  try {
    const saved = readStoredWall(project.id, storage ?? localStorage)
    return saved.project.id === defaultProject.id || saved.raw === null
      ? encodeWallProject(defaultProject.name, saved.objects) : saved.raw
  } catch { throw new Error(openError) }
}
