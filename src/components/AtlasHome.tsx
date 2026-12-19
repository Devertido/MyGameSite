import { lazy, Suspense, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { version } from '../../package.json'
import { archiveCabinetVersion, archiveWorkspaceHash, archiveWorkspaceVersion } from '../domain/atlasRoute'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { atlasCardTypes, cardTypeName, readAtlasCards, saveAtlasCard, type AtlasCard, type AtlasCardType } from '../domain/atlasCards'
import { AtlasCardPage } from './AtlasCardPage'
import { AtlasHomeCharacter as HomeCharacter } from './AtlasHomeCharacter'
import { AtlasHomeReference as HomeReference } from './AtlasHomeReference'
import { PageBoundary } from './PageBoundary'
import { AtlasHomeCatalog } from './AtlasHomeCatalog'
import { AtlasSkillTree } from './AtlasSkillTree'
import { AtlasStoryGraph } from './AtlasStoryGraph'
import { AtlasTaskList } from './AtlasTaskList'
import { readSkillTrees, saveSkillTree } from '../data/skillTrees'
import { readTaskLists, saveTaskList, taskProgress } from '../data/taskLists'
import { readWorldMaps, saveWorldMap } from '../data/cartographer'
import { saveLinkedLocation } from '../data/locationLinks'
import { locationIndex, type LocationLinks } from '../domain/locationLinks'
import { createWorldMap, mapPresets, mapScopes, mapSize } from '../domain/cartographer'
import type { WallSettingsProps } from './WallSettings'
import { createWallProject, deleteWallProject, listWallProjects, renameWallProject } from '../data/wallProjects'
import { readWallVaults, saveWallVaults } from '../data/wallVaults'
import { readReference, referenceId, writeReference } from '../data/referenceStorage'
import { loadTimelines, saveTimeline, timelineSnapshot } from '../data/timelineStorage'
import { changeYears } from '../domain/mapHistory'
import { notifyWorldLibrary, worldLibraryEvent } from '../data/worldLibrary'
import { withTimelineCharacters } from '../domain/timelineCharacters'
import type { Timeline, TimelineCharacter } from '../domain/timeline'
import { cardKey, characterMiniCard, findLinkedCard, homeCardTarget, previousNames, referenceCards, type MiniCardPreview, type ReferenceCardType } from '../domain/referenceCards'
import { renameCharacter, renameReferenceCard } from '../domain/renameCard'
import { HomeFolderSettings, TreeDeleteDialog, type TreeDeleteTarget } from './HomeFolderSettings'
import { HomeTreeRows } from './HomeTreeRows'
import { deleteHomeObject, homeMapVault, homeWallVault } from '../data/deleteHomeObject'
import { appearanceKey, backgrounds, panelStyles, readAppearance, themePresets, type Appearance } from '../domain/homeAppearance'
import { canNestFolder, deleteHomeFolder, moveHomeObject, readHomeFolders, saveHomeFolder, setFolderExpanded, updateHomeFolders, type HomeFolder } from '../domain/homeFolders'
import { WorkspacePanes } from './WorkspacePanes'
import { changePane, closeDocumentTabs, closePane, currentPaneItem, findPane, makePane, mapPaneItems, movePaneTab, openPaneItem, removePaneTab, renamePaneTab, splitPaneLayout, type PaneDirection, type PaneItem, type PaneLayout, type WorkspacePane } from '../domain/workspacePanes'
import './Wall.css'
import './AtlasHome.css'
import './AtlasHomeWorkspace.css'
import './AtlasThemes.css'

const archives = [
  { version: archiveWorkspaceVersion, name: 'Архивная стена', href: archiveWorkspaceHash, icon: 'desk' },
  { version: archiveCabinetVersion, name: 'Кабинет', href: '#cabinet', icon: 'library' },
] as const
const folderDragType = 'application/x-atlas-home-folder'
const objectDragType = 'application/x-atlas-home-object'
const documentOptions = [
  { id: 'wall', button: 'Создать стену', name: 'Название стены', icon: 'board' },
  { id: 'cartographer', button: 'Картограф', name: 'Название карты', icon: 'compass' },
  { id: 'skills', button: 'Создать дерево навыков', name: 'Название дерева навыков', icon: 'skills' },
  { id: 'tasks', button: 'Создать список задач', name: 'Название списка задач', icon: 'checklist' },
  { id: 'story', button: 'Создать ветки сюжета', name: 'Название сюжета', icon: 'storyFork' },
] as const
const HomeWall = lazy(() => import('./Wall').then(module => ({ default: module.WallWorkspace })))
const Cartographer = lazy(() => import('./Cartographer'))
const HomeTimeline = lazy(() => import('./AtlasHomeTimeline').then(module => ({ default: module.AtlasHomeTimeline })))
type ReferenceView = { type: ReferenceCardType; id?: string }
const catalogDocument: PaneItem = { kind: 'page', id: 'atlas-catalog' }
const timelinePrefix = 'timeline:'
const newTimeline: PaneItem = { kind: 'page', id: timelinePrefix + 'new' }

function readHomeTimelines() {
  try { return loadTimelines().entries } catch { return [] }
}

function readCanvases(vaultId: string) {
  try {
    const ids = readWallVaults().vaults.find(vault => vault.id === vaultId)?.wallIds
    return ids ? listWallProjects().filter(wall => ids.includes(wall.id)) : []
  } catch { return [] }
}

function dropBranch(event: DragEvent<HTMLElement>) {
  return (event.target as Element).closest<HTMLElement>('[data-folder-id]')
}

function startTreeDrag(event: DragEvent<HTMLElement>, type: string, id: string) {
  event.dataTransfer.setData(type, id)
  event.dataTransfer.effectAllowed = 'copyMove'
}

export function AtlasHome({ settings }: { settings: WallSettingsProps }) {
  // Restore only the workspace the user explicitly reloaded, never an older session.
  const [resume] = useState(() => window.history.state?.atlasReload as
    { treeOpen: boolean; layout: PaneLayout; activePane: string } | undefined)
  useEffect(() => {
    if (resume) window.history.replaceState({ ...window.history.state, atlasReload: undefined }, '')
  }, [resume])
  const [treeOpen, setTreeOpen] = useState(resume?.treeOpen ?? false)
  const [appearance, setAppearance] = useState(readAppearance)
  const [themesOpen, setThemesOpen] = useState(false)
  const [appearanceError, setAppearanceError] = useState(false)
  const [folders, setFolders] = useState(() => {
    try { return readHomeFolders() } catch { return [] }
  })
  const [folderError, setFolderError] = useState('')
  const [folderSettings, setFolderSettings] = useState<HomeFolder | null>(null)
  const [deleting, setDeleting] = useState<TreeDeleteTarget>()
  const [dropTarget, setDropTarget] = useState<string>()
  const draggedFolder = useRef('')
  const [treeError, setTreeError] = useState('')
  const [cards, setCards] = useState(() => {
    try { return readAtlasCards() } catch { return [] }
  })
  const [reference, setReference] = useState(() => {
    try { return readReference() } catch { return null }
  })
  const [walls, setWalls] = useState(() => readCanvases(homeWallVault))
  const [maps, setMaps] = useState(() => readCanvases(homeMapVault))
  const [worldMaps, setWorldMaps] = useState(() => { try { return readWorldMaps() } catch { return [] } })
  const [mapViews] = useState(() => new Map<string, { zoom: number; x: number; y: number }>())
  const locationLinks: LocationLinks = {
    index: useMemo(() => locationIndex(worldMaps, reference?.locations), [worldMaps, reference?.locations]),
    save: (timeline, link) => setWorldMaps(saveLinkedLocation(timeline, worldMaps, link)),
  }
  const [skillTrees, setSkillTrees] = useState(() => { try { return readSkillTrees() } catch { return [] } })
  const [taskLists, setTaskLists] = useState(() => { try { return readTaskLists() } catch { return [] } })
  const [layout, setLayout] = useState<PaneLayout>(() => resume?.layout ?? makePane('main'))
  const [activePane, setActivePane] = useState(resume?.activePane ?? 'main')
  const [creating, setCreating] = useState<AtlasCardType | 'banner' | null>(null)
  const creationType = creating === 'banner' ? 'organization' : creating
  const [catalogType, setCatalogType] = useState<AtlasCardType | ''>('')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [timelines, setTimelines] = useState(readHomeTimelines)
  const mapYears = useMemo(() => {
    const byTimeline = new Map<string, Map<number, string[]>>()
    for (const map of worldMaps) {
      if (!map.timelineId) continue
      const dates = byTimeline.get(map.timelineId) ?? new Map<number, string[]>()
      for (const year of changeYears(map)) dates.set(year, [...(dates.get(year) ?? []), map.name])
      byTimeline.set(map.timelineId, dates)
    }
    return byTimeline
  }, [worldMaps])
  useEffect(() => {
    function refresh() { setTimelines(readHomeTimelines()) }
    window.addEventListener(worldLibraryEvent, refresh)
    return () => window.removeEventListener(worldLibraryEvent, refresh)
  }, [])
  const activeItem = currentPaneItem(findPane(layout, activePane))
  const [plan, setPlan] = useState(false)
  const [documentError, setDocumentError] = useState('')
  const renameForm = useRef<HTMLFormElement>(null)
  const [renaming, setRenaming] = useState<{ key: string; name: string; surname?: string }>()
  const [renameError, setRenameError] = useState('')
  useEffect(() => {
    if (!renaming) return
    renameForm.current?.showPopover()
    renameForm.current?.querySelector('input')?.select()
  }, [renaming])
  const records = useMemo(() => referenceCards(reference), [reference])
  const characterCards: (AtlasCard & MiniCardPreview)[] = (reference?.characters ?? []).map(item => ({
    ...characterMiniCard(item),
    id: cardKey('character', item.id), type: 'character',
    summary: item.description, body: item.biography ?? '', aliases: previousNames(reference, 'characters', item.id), embeds: [],
  }))

  function updatePane(id: string, update: (pane: WorkspacePane) => WorkspacePane) {
    setLayout(current => changePane(current, id, pane => 'tabs' in pane ? update(pane) : pane))
  }

  function openDocument(item: PaneItem, paneId = activePane, addTab = false) {
    const tabId = crypto.randomUUID()
    setActivePane(paneId)
    updatePane(paneId, pane => openPaneItem(pane, item, tabId, addTab && Boolean(currentPaneItem(pane))))
  }

  function openObject(key: string, paneId = activePane) {
    const target = findLinkedCard(records, key)?.id ?? key
    const object = objects.find(item => item.key === target)
    if (!object) {
      setTreeOpen(true)
      setTreeError('Объект не найден. Проверьте ссылку.')
      return
    }
    setTreeError('')
    openDocument(object.document, paneId, true)
  }

  function openCard(id: string, paneId: string) {
    openObject(cards.some(card => card.id === id) ? 'card:' + id : id, paneId)
  }

  function split(id: string, direction: PaneDirection, tab?: string, source?: string) {
    const next = crypto.randomUUID()
    const group = crypto.randomUUID()
    setLayout(current => splitPaneLayout(current, id, direction, group, next, tab, source))
    setActivePane(next)
  }

  function showMapTimeline(pane: WorkspacePane, id: string) {
    const item: PaneItem = { kind: 'page', id: timelinePrefix + id }
    function existing(node: PaneLayout): WorkspacePane | undefined {
      if (!('tabs' in node)) return existing(node.first) ?? existing(node.second)
      if (node.id !== pane.id && node.tabs.some(tab => tab.item?.id === item.id)) return node
    }
    const open = existing(layout)
    if (open) return openDocument(item, open.id)
    const next = makePane(crypto.randomUUID(), { id: crypto.randomUUID(), item })
    const group = crypto.randomUUID()
    setLayout(current => changePane(current, pane.id, first =>
      ({ id: group, direction: 'down', ratio: .64, first, second: next })))
    setActivePane(next.id)
  }

  function navigateReference(hash: string, paneId: string) {
    const target = homeCardTarget(hash, referenceId)
    if (!target) return false
    if (target.key) openObject(target.key, paneId)
    else {
      setCatalogQuery('')
      setCatalogType(target.type)
      openDocument(catalogDocument, paneId, true)
    }
    return true
  }

  function updateCardLinks(key: string, replacement?: { key: string; document: PaneItem }) {
    const target = objects.find(object => object.key === key)?.document
    if (!target) return
    setLayout(current => replacement ? mapPaneItems(current, item =>
      item.kind === target.kind && item.id === target.id ? replacement.document : item) : closeDocumentTabs(current, target))
    if (!folders.some(folder => folder.objects?.includes(key))) return
    try {
      setFolders(updateHomeFolders(current => replacement ? current.map(folder => ({
        ...folder, objects: folder.objects?.map(id => id === key ? replacement.key : id),
      })) : moveHomeObject(current, key)))
    } catch { setTreeError('Не удалось обновить папку карточки.') }
  }

  function updateReference(next: Timeline, referenceView: ReferenceView, paneId: string, create = false) {
    setReference(next)
    if (create) setCreating(null)
    const nextRecords = referenceCards(next).filter(item => item.type === referenceView.type)
    const added = nextRecords.filter(item => !records.some(previous => previous.id === item.id))
    const entry = added.length === 1 ? added[0] : undefined
    if (referenceView.id && !nextRecords.some(item => item.entryId === referenceView.id)) {
      const previous = records.find(item => item.type === referenceView.type && item.entryId === referenceView.id)
      if (previous) updateCardLinks(previous.id, entry && {
        key: entry.id, document: { kind: 'lore', id: entry.id },
      })
    } else if (create && entry) {
      openDocument({ kind: 'lore', id: entry.id }, paneId, true)
      setTreeOpen(!window.matchMedia('(width < 760px)').matches)
    }
  }

  function saveCharacters(characters: TimelineCharacter[], characterId: string, paneId: string) {
    const latest = readReference()
    if (JSON.stringify(latest.characters ?? []) !== JSON.stringify(reference?.characters ?? [])) {
      throw new Error(t('Список персонажей изменился. Заново откройте Атлас перед сохранением.'))
    }
    const next = withTimelineCharacters(latest, characters)
    writeReference(next)
    // Keep the same field order as the next read in the concurrent-edit check.
    setReference(readReference())
    if (characterId === 'new') {
      setCreating(null)
      const created = characters.at(-1)
      if (created) openDocument({ kind: 'page', id: cardKey('character', created.id) }, paneId, true)
      setTreeOpen(true)
    } else if (!characters.some(item => item.id === characterId)) updateCardLinks('character:' + characterId)
  }

  const objects = [
    ...walls.map(item => ({ key: 'wall:' + item.id, name: item.name, icon: 'desk' as const,
      document: { kind: 'wall', id: item.id } as PaneItem })),
    ...maps.map(item => ({ key: 'map:' + item.id, name: item.name, icon: 'map' as const,
      document: { kind: 'page', id: 'map:' + item.id } as PaneItem })),
    ...worldMaps.map(item => ({ key: 'cartographer:' + item.id, name: item.name, icon: 'compass' as const,
      document: { kind: 'page', id: 'cartographer:' + item.id } as PaneItem })),
    ...skillTrees.map(item => ({ key: 'skills:' + item.id, name: item.name, icon: item.kind === 'story' ? 'tree' as const : 'skills' as const,
      document: { kind: 'page', id: 'skills:' + item.id } as PaneItem })),
    ...taskLists.map(item => ({ key: 'tasks:' + item.id, name: item.name, icon: 'archive' as const,
      document: { kind: 'page', id: 'tasks:' + item.id } as PaneItem })),
    ...timelines.map(({ id, timeline }) => ({ key: timelinePrefix + id, name: timeline.name, icon: 'hourglass' as const,
      document: { kind: 'page', id: timelinePrefix + id } as PaneItem })),
    ...[...cards, ...characterCards].map(item => ({ key: item.id.startsWith('character:') ? item.id : 'card:' + item.id,
      name: item.title, icon: item.type === 'character' ? 'person' as const : 'book' as const,
      document: { kind: 'page', id: item.id } as PaneItem })),
    ...records.map(item => ({ key: item.id, name: item.title, icon: 'book' as const,
      document: { kind: 'lore', id: item.id } as PaneItem })),
  ]
  function previewTreeDrop(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.some(type => type === folderDragType || type === objectDragType)) return
    const target = dropBranch(event)?.dataset.folderId
    if (draggedFolder.current && !canNestFolder(folders, draggedFolder.current, target)) {
      event.dataTransfer.dropEffect = 'none'
      setDropTarget(undefined)
      return
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDropTarget(target ?? '')
  }

  function endTreeDrag() {
    draggedFolder.current = ''
    setDropTarget(undefined)
  }

  function deleteTreeItem(target: TreeDeleteTarget) {
    if (target.folder) {
      setFolders(updateHomeFolders(current => {
        if (current.find(folder => folder.id === target.key)?.name !== target.name) throw new Error('Объект изменился. Обновите страницу.')
        return deleteHomeFolder(current, target.key)
      }))
    } else {
      const item = objects.find(object => object.key === target.key)
      if (!item || item.name !== target.name) throw new Error('Объект изменился. Обновите страницу.')
      const next = deleteHomeObject(target.key, { walls, maps, worldMaps, taskLists, skillTrees, timelines, reference, cards })
      setFolders(next.folders)
      if (next.walls) setWalls(next.walls)
      if (next.maps) setMaps(next.maps)
      if (next.worldMaps) setWorldMaps(next.worldMaps)
      if (next.skillTrees) setSkillTrees(next.skillTrees)
      if (next.taskLists) setTaskLists(next.taskLists)
      if (next.cards) setCards(next.cards)
      if (next.reference) setReference(next.reference)
      if (next.timelines || next.reference) notifyWorldLibrary()
      setLayout(current => closeDocumentTabs(current, item.document))
    }
    setTreeError('')
    setDeleting(undefined)
  }

  function toggleFolder(id: string, expanded: boolean) {
    const change = (current: HomeFolder[]) => setFolderExpanded(current, id, expanded)
    try {
      setFolders(updateHomeFolders(change))
      setTreeError('')
    } catch {
      setFolders(change)
      setTreeError('Не удалось сохранить состояние папки.')
    }
  }

  function moveTreeItem(event: DragEvent<HTMLElement>, parentId?: string) {
    const id = event.dataTransfer.getData(folderDragType)
    const object = event.dataTransfer.getData(objectDragType)
    if (!id && !objects.some(item => item.key === object)) return
    event.preventDefault()
    event.stopPropagation()
    setTreeError('')
    try {
      setFolders(updateHomeFolders(current => {
        const folder = id && current.find(item => item.id === id)
        if (id && !folder) return current
        const moved = folder ? saveHomeFolder(current, { ...folder, parentId }) : moveHomeObject(current, object, parentId)
        return parentId ? setFolderExpanded(moved, parentId, true) : moved
      }))
    } catch (issue) {
      setTreeError(issue instanceof Error ? issue.message : 'Не удалось сохранить папки.')
    }
  }

  function startRename(item: TreeDeleteTarget) {
    const person = reference?.characters?.find(entry => 'character:' + entry.id === item.key)
    setRenameError('')
    setRenaming({ key: item.key, name: person?.name ?? item.name, surname: person ? person.surname ?? '' : undefined })
  }

  function renameObject(key: string, name: string, surname: string) {
    const id = key.slice(key.indexOf(':') + 1)
    const changed = 'Объект изменился. Обновите страницу.'
    if (key.startsWith('wall:') || key.startsWith('map:')) {
      const updated = renameWallProject(id, name)
      const setProjects = key.startsWith('map:') ? setMaps : setWalls
      setProjects(current => current.map(item => item.id === id ? updated : item))
    } else if (key.startsWith('cartographer:')) {
      const map = worldMaps.find(item => item.id === id)
      if (!map) throw new Error(changed)
      setWorldMaps(saveWorldMap({ ...map, name }, map))
    } else if (key.startsWith('skills:')) {
      const tree = skillTrees.find(item => item.id === id)
      if (!tree) throw new Error(changed)
      setSkillTrees(saveSkillTree({ ...tree, name }, tree))
    } else if (key.startsWith('tasks:')) {
      const list = taskLists.find(item => item.id === id)
      if (!list) throw new Error(changed)
      setTaskLists(saveTaskList({ ...list, name }, list))
    } else if (key.startsWith(timelinePrefix)) {
      const timeline = loadTimelines().entries.find(item => item.id === id)?.timeline
      if (!timeline) throw new Error(changed)
      saveTimeline(id, { ...timeline, name })
      notifyWorldLibrary()
    } else if (key.startsWith('card:')) {
      const card = readAtlasCards().find(item => item.id === id)
      if (!card) throw new Error(changed)
      setCards(saveAtlasCard({ ...card, title: name }))
    } else {
      const latest = readReference()
      if (!reference || timelineSnapshot(latest) !== timelineSnapshot(reference)) throw new Error(changed)
      if (key.startsWith('character:')) {
        const next = renameCharacter(latest, id, name, surname)
        writeReference(next)
        setReference(readReference())
      } else {
        const record = records.find(item => item.id === key)
        if (!record) throw new Error(changed)
        writeReference(renameReferenceCard(latest, record, name))
        updateReference(readReference(), { type: record.type, id: record.entryId }, activePane)
      }
    }
  }

  function changeAppearance(next: Appearance) {
    setAppearance(next)
    setAppearanceError(false)
    try { localStorage.setItem(appearanceKey, JSON.stringify(next)) }
    catch { setAppearanceError(true) }
  }

  function documentLabel(item: PaneItem | null) {
    if (!item) return ''
    if (item.id === catalogDocument.id) return t('Справочник')
    if (item.id === newTimeline.id) return t('Создать таймлайн')
    const object = objects.find(object => object.document.kind === item.kind && object.document.id === item.id)
    if (object) return object.name
    if (item.kind === 'lore') return t('Карточка')
    return ''
  }

  function renderPane(pane: WorkspacePane) {
    const item = currentPaneItem(pane)
    if (!item) return null
    const close = () => updatePane(pane.id, current => currentPaneItem(current)?.id === item.id
      ? removePaneTab(current, pane.activeTab) : current)
    let content
    if (item.id.startsWith('cartographer:')) {
      const map = worldMaps.find(entry => 'cartographer:' + entry.id === item.id)
      if (!map) return null
      content = <Cartographer key={map.id} map={map} onSave={next => setWorldMaps(saveWorldMap(next, map))}
        timelines={timelines} reference={reference} openTimeline={id => showMapTimeline(pane, id)}
        records={records} linked={locationLinks.index.linked} dragType={objectDragType}
        views={mapViews} viewKey={pane.id + '/' + map.id}
        otherCards={[...characterCards, ...cards.map(card => ({ ...card, id: 'card:' + card.id }))]}
        onOpen={key => openObject(key, pane.id)} />
    } else if (item.id.startsWith('map:')) {
      const map = maps.find(map => 'map:' + map.id === item.id)
      if (!map) return null
      content = <section className="atlas-card-page atlas-wall atlas-home-wall atlas-map-canvas" data-color-scheme={appearance.wallTheme}>
        <div className="atlas-home-wall-canvas">
          <HomeWall settings={settings} project={map} active={activePane === pane.id} readOnly={false} mapCanvas showModules={false}
            onActivate={() => setActivePane(pane.id)} onSplit={() => split(pane.id, 'right')} />
        </div>
      </section>
    } else if (item.id.startsWith('skills:')) {
      const tree = skillTrees.find(tree => 'skills:' + tree.id === item.id)
      if (!tree) return null
      const save = (next: typeof tree) => setSkillTrees(saveSkillTree(next, tree))
      content = tree.kind === 'story'
        ? <AtlasStoryGraph key={tree.id} tree={tree} onSave={save} characters={characterCards.map(card => card.title)} />
        : <AtlasSkillTree key={tree.id} tree={tree} onSave={save} panelStyle={appearance.panels} />
    } else if (item.id.startsWith('tasks:')) {
      const list = taskLists.find(list => 'tasks:' + list.id === item.id)
      if (!list) return null
      content = <AtlasTaskList list={list} onSave={next => setTaskLists(saveTaskList(next, list))} />
    } else if (item.kind === 'wall') {
      const wall = walls.find(wall => wall.id === item.id)
      if (!wall) return null
      content = <section className="atlas-card-page atlas-wall atlas-home-wall" data-color-scheme={appearance.wallTheme}>
        <header>
          <select aria-label={t('Тема стены')} value={appearance.wallTheme} onChange={event =>
            changeAppearance({ ...appearance, wallTheme: event.currentTarget.value === 'dark' ? 'dark' : 'light' })}>
            <option value="light">{t('Светлая стена')}</option>
            <option value="dark">{t('Тёмная стена')}</option>
          </select>
        </header>
        {appearanceError && <p role="alert">{t('Не удалось сохранить настройку браузера. Она будет действовать до закрытия страницы.')}</p>}
        <div className="atlas-home-wall-canvas">
          <HomeWall settings={settings} project={wall} worldId={referenceId} active={activePane === pane.id} readOnly={false} showGrid showModules={false}
            findCharacter={(worldId, id) => worldId === referenceId ? reference?.characters?.find(item => item.id === id) : undefined}
            objectDrop={{
              type: objectDragType,
              preview: key => {
                if (key.startsWith('tasks:')) {
                  const list = taskLists.find(item => 'tasks:' + item.id === key)
                  if (list) return { title: list.name, progress: taskProgress(list) }
                }
                const card = findLinkedCard(records, key) ?? cards.find(item => 'card:' + item.id === key)
                if (card) return { ...card, summary: card.summary || t(cardTypeName(card.type)) }
                const object = objects.find(item => item.key === key)
                if (object) return { title: object.name, linkOnly: true }
              },
              resolve: key => {
                const object = objects.find(item => item.key === key)
                if (!object) return
                const character = characterCards.find(item => item.id === key)
                if (character) return { kind: 'character', character: {
                  id: character.id.slice('character:'.length), worldId: referenceId, name: character.title,
                } }
                const card = [...cards, ...records].find(item => item.id === key || 'card:' + item.id === key)
                return { kind: 'link', link: { key, name: object.name, summary: (card?.summary ?? '').slice(0, 240) } }
              },
              open: key => openObject(key, pane.id),
            }}
            onActivate={() => setActivePane(pane.id)} onSplit={() => split(pane.id, 'right')}
            onOpenCharacter={(worldId, id) => {
              if (worldId !== referenceId) return false
              openObject(cardKey('character', id), pane.id)
              return true
            }} />
        </div>
      </section>
    } else if (item.id.startsWith(timelinePrefix)) {
      content = <HomeTimeline key={documentLabel(item)} id={item.id === newTimeline.id ? undefined : item.id.slice(timelinePrefix.length)}
        maps={worldMaps} onMapsChange={setWorldMaps}
        mapYears={mapYears.get(item.id.slice(timelinePrefix.length))}
        onOpen={id => {
          openDocument({ kind: 'page', id: timelinePrefix + id }, pane.id)
          setTreeOpen(true)
        }} onClose={close} />
    } else if (item.id === catalogDocument.id) {
      content = <AtlasHomeCatalog cards={[...cards, ...characterCards, ...records]} type={catalogType} query={catalogQuery}
        covers={reference?.catalogCovers} onCover={(id, image) => {
          const latest = readReference()
          const list = referenceCards(latest)
          const catalogCovers = (latest.catalogCovers ?? []).filter(({ key }) => key !== id && findLinkedCard(list, key)?.id !== id)
          if (image) catalogCovers.push({ key: id, image })
          const next = { ...latest, catalogCovers }
          writeReference(next)
          setReference(next)
        }}
        view={appearance.catalogView ?? 'grid'} onView={catalogView => changeAppearance({ ...appearance, catalogView })}
        onType={setCatalogType} onQuery={setCatalogQuery} onOpen={id => openCard(id, pane.id)} />
    } else if (item.kind === 'lore') {
      const record = records.find(card => card.id === item.id)
      if (!record) return <p role="alert">{t('Карточка не найдена.')}</p>
      const view = { type: record.type, id: record.entryId }
      content = <HomeReference {...view} timeline={reference} locationLinks={locationLinks}
        onSave={next => updateReference(next, view, pane.id)} onNavigate={hash => navigateReference(hash, pane.id)} />
    } else if (item.id.startsWith('character:') && reference) {
      const id = item.id.slice('character:'.length)
      content = <HomeCharacter timeline={reference} id={id} onSave={characters => saveCharacters(characters, id, pane.id)}
        onOpen={id => openObject(cardKey('character', id), pane.id)} onClose={close}
        onNavigate={hash => navigateReference(hash, pane.id)} />
    } else {
      const card = cards.find(card => card.id === item.id)
      if (!card) return null
      content = <AtlasCardPage card={card} cards={[...cards, ...characterCards, ...records]}
        onOpen={id => openCard(id, pane.id)} onSave={next => setCards(saveAtlasCard(next))} />
    }
    return <PageBoundary key={pane.activeTab + '/' + item.id}>
      <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>{content}</Suspense>
    </PageBoundary>
  }

  function createDocument(form: HTMLFormElement, type: typeof documentOptions[number]['id']) {
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (!name) {
      setDocumentError('Введите название.')
      return
    }
    try {
      let document: PaneItem
      if (type === 'cartographer') {
        const data = new FormData(form)
        const scope = mapScopes.find(([key]) => key === data.get('scope'))?.[0]
        const map = createWorldMap(name, Number(data.get('width')), Number(data.get('height')), data.get('start') === 'islands', scope)
        setWorldMaps(saveWorldMap(map))
        document = { kind: 'page', id: 'cartographer:' + map.id }
      } else if (type === 'wall') {
        const vaultId = homeWallVault
        const created = createWallProject(name)
        try {
          saveWallVaults(catalog => {
            const vault = catalog.vaults.find(item => item.id === vaultId)
            const updated = vault ? { ...vault, wallIds: [...vault.wallIds, created.id] }
              : { id: vaultId, name: 'Атлас', wallIds: [created.id], folders: [] }
            return { ...catalog, vaults: [...catalog.vaults.filter(item => item.id !== vaultId), updated] }
          })
        } catch (issue) {
          deleteWallProject(created)
          throw issue
        }
        setWalls(current => [...current, created])
        document = { kind: 'wall', id: created.id }
      } else {
        const id = crypto.randomUUID()
        if (type === 'tasks') setTaskLists(saveTaskList({ id, name, tasks: [] }))
        else setSkillTrees(saveSkillTree({ id, name, nodes: [], kind: type === 'story' ? 'story' : undefined }))
        document = { kind: 'page', id: (type === 'tasks' ? 'tasks:' : 'skills:') + id }
      }
      setTreeOpen(type !== 'cartographer' || window.innerWidth >= 760)
      openDocument(document, activePane, true)
      form.reset()
      if (type === 'cartographer') setPlan(false)
      form.hidePopover()
    } catch (issue) {
      setDocumentError(type === 'cartographer' && issue instanceof Error ? issue.message : 'Не удалось сохранить элемент.')
    }
  }

  function reloadApp() {
    const editing = creating || document.querySelector('.atlas-home-workspace :is(textarea, [contenteditable="true"], form input[type="text"])')
    if (editing && !window.confirm(t('Несохранённые изменения будут потеряны. Перезагрузить приложение?'))) return
    window.history.replaceState({ ...window.history.state, atlasReload: { treeOpen, layout, activePane } }, '')
    window.location.reload()
  }

  return <main className="atlas-home" data-background={appearance.background} data-panel-style={appearance.panels}>
    <header className="atlas-home-bar">
      <h1><span className="atlas-home-star"><StudyIcon name="spark" /></span>{t('Атлас')}</h1>
      <small className="atlas-home-version" title={t('Текущая версия')}>{version}</small>
      <button type="button" className="atlas-home-settings" onClick={reloadApp}
        aria-label={t('Перезагрузить приложение')} title={t('Перезагрузить приложение')}>
        <StudyIcon name="reload" />
      </button>
      <button type="button" className="atlas-home-settings" popoverTarget="atlas-home-versions"
        aria-label={t('Настройки')} title={t('Настройки')} onClick={() => setThemesOpen(false)}>
        <StudyIcon name="gear" />
      </button>
    </header>
    <aside className="atlas-home-rail" aria-label={t('Боковая панель')}>
      <div className="atlas-home-rail-panel">
        <button type="button" className="atlas-home-tree-toggle"
          aria-label={t(treeOpen ? 'Свернуть дерево объектов' : 'Развернуть дерево объектов')}
          aria-expanded={treeOpen} aria-controls="atlas-home-object-tree" onClick={() => setTreeOpen(open => !open)}>
          <svg viewBox="2 2 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4.5" width="18" height="15" rx="2" />
            <path d="M9 5v14" />
            <path className="atlas-home-tree-arrow" d="m13 9 3 3-3 3" />
          </svg>
        </button>
      </div>
      <div className="atlas-home-rail-panel" role="group" aria-label={t('Инструменты')}>
        <button type="button" popoverTarget="atlas-home-new-folder" aria-label={t('Создать папку')}
          onClick={() => setFolderError('')}>
          <StudyIcon name="folderPlus" viewBox="2 3 20 20" />
        </button>
        <button type="button" popoverTarget="atlas-home-card-types" aria-label={t('Создать карточку')}>
          <StudyIcon name="newCard" />
        </button>
        {documentOptions.map(option => <button key={option.id} type="button" popoverTarget={`atlas-home-new-${option.id}`}
          aria-label={t(option.button)} onClick={() => setDocumentError('')}><StudyIcon name={option.icon} /></button>)}
        <button type="button" aria-label={t('Генератор знамени')} disabled={!reference}
          onClick={() => setCreating('banner')}><StudyIcon name="flag" /></button>
        <button type="button" aria-label={t('Создать таймлайн')}
          onClick={() => openDocument(newTimeline, activePane, true)}><StudyIcon name="hourglass" /></button>
        <button type="button" aria-label={t('Открыть справочник')}
          onClick={() => openDocument(catalogDocument, activePane, true)}><StudyIcon name="library" /></button>
      </div>
      <section id="atlas-home-object-tree" aria-label={t('Дерево объектов')} hidden={!treeOpen}
        data-drop-root={dropTarget === '' || undefined}
        onDragEnter={previewTreeDrop} onDragOver={previewTreeDrop} onDragEnd={endTreeDrag}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropTarget(undefined)
        }} onDrop={event => {
          endTreeDrag()
          moveTreeItem(event, dropBranch(event)?.dataset.folderId)
        }}>
        {folders.length || objects.length ? <HomeTreeRows folders={folders} objects={objects} active={activeItem}
          dropTarget={dropTarget} onStartDrag={(event, key, folder) => {
            draggedFolder.current = folder ? key : ''
            startTreeDrag(event, folder ? folderDragType : objectDragType, key)
          }}
          onOpen={key => {
            openObject(key)
            if (window.matchMedia('(width < 760px)').matches) setTreeOpen(false)
          }}
          onFolderToggle={toggleFolder} onRename={startRename} onSettings={setFolderSettings} onDelete={setDeleting} />
          : <p>{t('В дереве пока нет объектов.')}</p>}
        {treeError && <p role="alert">{t(treeError)}</p>}
      </section>
    </aside>
    {folderSettings && <HomeFolderSettings folder={folderSettings} folders={folders}
      onClose={() => setFolderSettings(null)}
      onSave={folder => setFolders(updateHomeFolders(current => saveHomeFolder(current, {
        ...folder, objects: current.find(item => item.id === folder.id)?.objects,
      })))}
      onDelete={() => {
        setFolderSettings(null)
        setDeleting({ key: folderSettings.id, name: folderSettings.name, folder: true })
      }} />}
    {deleting && <TreeDeleteDialog target={deleting} onCancel={() => setDeleting(undefined)}
      onDelete={() => deleteTreeItem(deleting)} />}
    <section id="atlas-home-card-types" popover="auto" aria-labelledby="atlas-home-card-types-heading">
      <header className="atlas-home-popover-header">
        <h2 id="atlas-home-card-types-heading">{t('Создать карточку')}</h2>
        <button type="button" className="atlas-home-popover-close" popoverTarget="atlas-home-card-types"
          popoverTargetAction="hide" aria-label={t('Закрыть')}>×</button>
      </header>
      <ul>{atlasCardTypes.map(([type, label]) => <li key={type}>
        <button type="button" disabled={!reference} onClick={event => {
          event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
          setCreating(type)
        }}>{t(label)}</button>
      </li>)}</ul>
      {!reference && <p role="alert">{t('Не удалось прочитать справочник.')}</p>}
    </section>
    <section className="atlas-home-workspace" aria-label={t('Рабочая область')}>
      {creationType && reference && <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
        <div className="atlas-home-draft">
          {creationType === 'character'
            ? <HomeCharacter timeline={reference} id="new" onSave={characters => saveCharacters(characters, 'new', activePane)}
              onOpen={id => openObject(cardKey('character', id))} onClose={() => setCreating(null)} onNavigate={() => true} />
            : <HomeReference type={creationType} startWithBanner={creating === 'banner'} locationLinks={locationLinks}
              timeline={reference} onCancelCreate={() => setCreating(null)}
              onSave={next => updateReference(next, { type: creationType }, activePane, true)}
              onNavigate={hash => {
                if (creating !== 'banner') return true
                if (window.matchMedia('(width < 760px)').matches) setTreeOpen(false)
                return navigateReference(hash, activePane)
              }} />}
        </div>
      </Suspense>}
      <WorkspacePanes layout={layout} active={activePane} label={documentLabel} render={renderPane} hideEmptyTabs
        onActivate={setActivePane} onSplit={split}
        onClose={id => {
          setLayout(current => closePane(current, id))
          if (activePane === id) setActivePane('main')
        }}
        onResize={(id, ratio) => setLayout(current => changePane(current, id, node => 'tabs' in node ? node : { ...node, ratio }))}
        onNewTab={id => {
          const tab = crypto.randomUUID()
          updatePane(id, pane => {
            const empty = pane.tabs.find(item => item.item === null)
            return empty ? { ...pane, activeTab: empty.id }
              : { ...pane, tabs: [...pane.tabs, { id: tab, item: null }], activeTab: tab }
          })
          setTreeOpen(true)
        }}
        onSelectTab={(id, tab) => updatePane(id, pane => ({ ...pane, activeTab: tab }))}
        onCloseTab={(id, tab) => updatePane(id, pane => removePaneTab(pane, tab))}
        onRenameTab={(id, tab, title) => updatePane(id, pane => renamePaneTab(pane, tab, title))}
        onMoveTab={(source, tab, target, before) => {
          setLayout(current => movePaneTab(current, source, tab, target, before))
          setActivePane(target)
        }}
        onDragOver={event => {
          if (event.dataTransfer.types.includes(objectDragType)) event.preventDefault()
        }}
        onDrop={(event, id) => {
          const object = objects.find(item => item.key === event.dataTransfer.getData(objectDragType))
          if (!object) return
          event.preventDefault()
          openDocument(object.document, id)
        }} />
    </section>
    <form ref={renameForm} className="atlas-home-create-form" popover="auto"
      onToggle={event => { if (event.newState === 'closed') setRenaming(undefined) }} onSubmit={event => {
      event.preventDefault()
      if (!renaming) return
      const form = event.currentTarget
      const data = new FormData(form)
      const name = String(data.get('name') ?? '').trim()
      if (!name) {
        setRenameError('Введите название.')
        return
      }
      try {
        renameObject(renaming.key, name, String(data.get('surname') ?? '').trim())
        form.hidePopover()
      } catch (issue) { setRenameError(issue instanceof Error ? issue.message : 'Не удалось переименовать объект.') }
    }}>
      {renaming && <label key={renaming.key}>{t(renaming.surname !== undefined ? 'Имя' : renaming.key.startsWith('wall:') ? 'Название стены' : 'Название')}
        <input name="name" defaultValue={renaming.name} required maxLength={120} /></label>}
      {renaming?.surname !== undefined && <label>{t('Фамилия')}<input name="surname" defaultValue={renaming.surname} maxLength={120} /></label>}
      <button type="submit">{t('Сохранить')}</button>
      <button type="button" onClick={() => renameForm.current?.hidePopover()}>{t('Отмена')}</button>
      {renameError && <p role="alert">{t(renameError)}</p>}
    </form>
    {documentOptions.map(option => {
      const id = 'atlas-home-new-' + option.id
      return <form key={id} id={id} className="atlas-home-create-form" popover="auto" onSubmit={event => {
        event.preventDefault()
        createDocument(event.currentTarget, option.id)
      }}>
        {option.id === 'cartographer' && <strong>{t('Картограф')}</strong>}
        <label>{t(option.name)}<input name="name" required maxLength={120} autoFocus /></label>
        {option.id === 'cartographer' && <>
          <label>{t('Тип карты')}<select name="scope" aria-label={t('Тип карты')} onChange={event => setPlan(event.target.value === 'location')}>
            {mapScopes.map(([key, title]) => <option key={key} value={key}>{t(title)}</option>)}
          </select></label>
          <div className="atlas-map-dimensions">
            <label>{t('Ширина, пкс')}<input type="number" name="width" defaultValue={mapSize.width} min={mapSize.min} max={mapSize.max} required /></label>
            <label>{t('Высота, пкс')}<input type="number" name="height" defaultValue={mapSize.height} min={mapSize.min} max={mapSize.max} required /></label>
            {mapPresets.map(preset => <button type="button" key={preset.title} onClick={event => {
              const form = event.currentTarget.form!
              form.querySelector<HTMLInputElement>('[name=width]')!.valueAsNumber = preset.width
              form.querySelector<HTMLInputElement>('[name=height]')!.valueAsNumber = preset.height
            }}>
              <b>{preset.title}</b><small>{preset.width} × {preset.height}</small>
            </button>)}
          </div>
          {plan ? <small>{t('Чистый план с сеткой. Дома можно разместить после создания карты.')}</small> :
          <label>{t('Основа карты')}<select name="start">
            <option value="ocean">{t('Чистый океан')}</option>
            <option value="islands">{t('Архипелаг')}</option>
          </select></label>}
        </>}
        <button type="submit">{t(option.id === 'cartographer' ? 'Создать карту' : option.button)}</button>
        <button type="button" popoverTarget={id} popoverTargetAction="hide">{t('Отмена')}</button>
        {documentError && <p role="alert">{t(documentError)}</p>}
      </form>
    })}
    <form id="atlas-home-new-folder" className="atlas-home-create-form" popover="auto" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const name = String(new FormData(form).get('name') ?? '').trim()
      if (!name) {
        setFolderError('Введите название папки.')
        return
      }
      try {
        const next = updateHomeFolders(current => saveHomeFolder(current, { id: crypto.randomUUID(), name }))
        setFolders(next)
        setTreeOpen(true)
        setFolderError('')
        form.reset()
        form.hidePopover()
      } catch { setFolderError('Не удалось сохранить папки.') }
    }}>
      <label>{t('Название папки')}<input name="name" required maxLength={120} autoFocus /></label>
      <button type="submit">{t('Создать папку')}</button>
      <button type="button" popoverTarget="atlas-home-new-folder" popoverTargetAction="hide">{t('Отмена')}</button>
      {folderError && <p role="alert">{t(folderError)}</p>}
    </form>
    <nav id="atlas-home-versions" popover="auto" aria-labelledby="atlas-home-versions-heading">
      <header className="atlas-home-popover-header">
        <div>
          <h2 id="atlas-home-versions-heading">{t(themesOpen ? 'Темы' : 'Настройки')}</h2>
          <small>{t('Текущая версия')} {version}</small>
        </div>
        <button type="button" className="atlas-home-popover-close" popoverTarget="atlas-home-versions"
          popoverTargetAction="hide" aria-label={t('Закрыть')}>×</button>
      </header>
      {themesOpen ? <div className="atlas-home-theme-options">
        <div className="atlas-theme-presets" role="group" aria-label={t('Готовые темы')}>
          {themePresets.map(([id, label]) => <button key={id} type="button" data-theme={id}
            aria-pressed={appearance.background === id && appearance.panels === id}
            onClick={() => changeAppearance({ ...appearance, panels: id, background: id, wallTheme: id === 'gallery' ? 'light' : 'dark' })}>
            <i aria-hidden="true" />{t(label)}</button>)}
        </div>
        <label>{t('Фон')}<select value={appearance.background} onChange={event => {
          const background = backgrounds.find(([id]) => id === event.target.value)?.[0]
          if (background) changeAppearance({ ...appearance, background })
        }}>
          {backgrounds.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
        </select></label>
        <label>{t('Оформление панелей')}<select value={appearance.panels} onChange={event => {
          const panels = panelStyles.find(([id]) => id === event.target.value)?.[0]
          if (panels) changeAppearance({ ...appearance, panels })
        }}>
          {panelStyles.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
        </select></label>
        <button type="button" onClick={() => setThemesOpen(false)}>{t('Назад')}</button>
        {appearanceError && <small role="alert">{t('Не удалось сохранить настройку браузера. Она будет действовать до закрытия страницы.')}</small>}
      </div> : <>
      <button className="atlas-home-theme-entry" type="button" onClick={() => setThemesOpen(true)}>
        <StudyIcon name="spark" />{t('Темы')}
      </button>
      <h3>{t('Прошлые версии')}</h3>
      <ul>
        {archives.map(archive => <li key={archive.version}>
          <a href={archive.href}>
            <StudyIcon name={archive.icon} />
            <span>{t(archive.name)}</span>
            <small>{archive.version}</small>
          </a>
        </li>)}
      </ul>
      </>}
    </nav>
  </main>
}
