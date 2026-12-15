import { atlasCardsKey, readAtlasCards, type AtlasCard } from '../domain/atlasCards.ts'
import type { WorldMap } from '../domain/cartographer.ts'
import { deleteReferenceCard } from '../domain/deleteCard.ts'
import { foldersKey, moveHomeObject, readHomeFolders } from '../domain/homeFolders.ts'
import type { Timeline } from '../domain/timeline.ts'
import { cartographerKey, readWorldMaps } from './cartographer.ts'
import { readReference, writeReference } from './referenceStorage.ts'
import { parseSkillTrees, skillTreesKey, type SkillTree } from './skillTrees.ts'
import { parseTaskLists, taskListsKey, type TaskList } from './taskLists.ts'
import { deleteTimeline, loadTimelines, timelineSnapshot, type SavedTimeline } from './timelineStorage.ts'
import { deleteWallProject, readStoredWall, type WallProject } from './wallProjects.ts'
import { parseWallVaults, wallVaultsKey } from './wallVaults.ts'

export const homeWallVault = 'atlas-home'
export const homeMapVault = 'atlas-home-maps'
type HomeData = {
  walls: WallProject[]; maps: WallProject[]; worldMaps: WorldMap[]; skillTrees: SkillTree[]
  taskLists: TaskList[]; timelines: SavedTimeline[]; cards: AtlasCard[]; reference: Timeline | null
}
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'length' | 'key'>
const changed = 'Объект изменился. Обновите страницу.'

// Validate and prepare the entire change before writing. A failed write must not orphan a project or folder entry.
function commit(storage: Store, changes: Map<string, string | null>) {
  const written: [string, string | null][] = []
  function write(key: string, value: string | null) {
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, value)
  }
  try {
    for (const [key, value] of changes) {
      const previous = storage.getItem(key)
      write(key, value)
      written.push([key, previous])
    }
  } catch {
    for (const [key, value] of written.reverse()) write(key, value)
    throw new Error('Не удалось удалить объект. Проверьте хранилище браузера.')
  }
}

export function deleteHomeObject(key: string, state: HomeData, storage: Store = localStorage) {
  const id = key.slice(key.indexOf(':') + 1)
  const changes = new Map<string, string | null>()
  const pending = {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => { changes.set(key, value) },
    removeItem: (key: string) => { changes.set(key, null) },
  }
  const updates: Partial<HomeData> = {}
  function without<T extends { id: string }>(current: T[], previous: T[]) {
    const item = current.find(entry => entry.id === id)
    if (!item || JSON.stringify(item) !== JSON.stringify(previous.find(entry => entry.id === id))) throw new Error(changed)
    return current.filter(entry => entry.id !== id)
  }

  if (key.startsWith('wall:') || key.startsWith('map:')) {
    const wall = key.startsWith('wall:')
    const vaultId = wall ? homeWallVault : homeMapVault
    const projects = wall ? state.walls : state.maps
    const catalog = parseWallVaults(storage.getItem(wallVaultsKey) ?? 'null')
    const vault = catalog.vaults.find(entry => entry.id === vaultId)
    const { project } = readStoredWall(id, storage)
    if (!vault?.wallIds.includes(id) || projects.find(item => item.id === id)?.name !== project.name) throw new Error(changed)
    vault.wallIds = vault.wallIds.filter(member => member !== id)
    for (const folder of vault.folders) folder.projectIds = folder.projectIds.filter(member => member !== id)
    pending.setItem(wallVaultsKey, JSON.stringify(catalog))
    deleteWallProject(project, pending)
    updates[wall ? 'walls' : 'maps'] = projects.filter(item => item.id !== id)
  } else if (key.startsWith('cartographer:')) {
    updates.worldMaps = without(readWorldMaps(storage), state.worldMaps)
    pending.setItem(cartographerKey, JSON.stringify(updates.worldMaps))
  } else if (key.startsWith('skills:')) {
    updates.skillTrees = without(parseSkillTrees(storage.getItem(skillTreesKey) ?? '[]'), state.skillTrees)
    pending.setItem(skillTreesKey, JSON.stringify(updates.skillTrees))
  } else if (key.startsWith('tasks:')) {
    updates.taskLists = without(parseTaskLists(storage.getItem(taskListsKey) ?? '[]'), state.taskLists)
    pending.setItem(taskListsKey, JSON.stringify(updates.taskLists))
  } else if (key.startsWith('timeline:')) {
    updates.timelines = without(loadTimelines(storage).entries, state.timelines)
    deleteTimeline(id, pending)
  } else {
    const standalone = key.startsWith('card:')
    const cards = readAtlasCards(storage)
    if (!standalone) {
      const latest = readReference(storage)
      if (!state.reference || timelineSnapshot(latest) !== timelineSnapshot(state.reference)) throw new Error(changed)
      updates.reference = deleteReferenceCard(latest, key)
      writeReference(updates.reference, pending)
    }
    const target = standalone ? id : key
    if (standalone || cards.some(card => card.embeds.includes(target))) {
      updates.cards = (standalone ? without(cards, state.cards) : cards).map(card => ({
        ...card, embeds: card.embeds.filter(embed => embed !== target),
      }))
      pending.setItem(atlasCardsKey, JSON.stringify(updates.cards))
    }
  }
  const current = readHomeFolders(storage)
  const folders = moveHomeObject(current, key)
  if (current.some((folder, index) => folder !== folders[index])) pending.setItem(foldersKey, JSON.stringify(folders))
  commit(storage, changes)
  return { ...updates, folders }
}
