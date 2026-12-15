import { memo, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, type DragEvent } from 'react'
import { useWallObjects } from '../data/useWallObjects'
import { appendMarkdownLink, linkMarkdownPages, moveMarkdownPage, readMarkdownPages, saveMarkdownPages, storeMarkdownPage, type MarkdownPage } from '../data/markdownPages'
import type { ObsidianNote } from '../domain/obsidian'
import { moveWallFolder, readWallFolders, removeWallFolder, saveWallFolders, type WallFolder } from '../data/wallFolders'
import { activateWallProject, activeWallProject, activeWallProjectKey, defaultProject, deleteWallProject, listWallProjects, type WallProject } from '../data/wallProjects'
import { legacyVaultId, readWallVaults, saveWallVaults, wallsInVault, type WallVaultCatalog } from '../data/wallVaults'
import { interfaceThemes, isInterfaceTheme, type InterfaceTheme } from '../domain/interfaceThemes'
import { referenceHref, type AtlasSection } from '../domain/atlasRoute'
import { wallModules, type WallModuleId } from '../domain/wallModules'
import { gridStep, initialView, maxZoom, minZoom, paneOffset, worldPoint, zoomView, type Point, type WallView } from '../domain/wall'
import { compactWallCardWidth, wallCardWidth, type WallLinkTarget } from '../domain/wallObjects'
import { t } from '../i18n'
import { NoteEditor, WallLayer, type Note, type WallCardLookup, type WallCharacterLookup } from './WallLayer'
import { WallProjects } from './WallProjects'
import { WallVaults } from './WallVaults'
import { WallSettings, type WallSettingsProps } from './WallSettings'
import { changePane, closePane, currentPaneItem, findPane, makePane, mapPaneItems, movePaneTab, openPaneItem,
  parsePaneLayout, removePaneTab, splitPaneLayout, type PaneDirection, type PaneItem, type PaneLayout, type WorkspacePane } from '../domain/workspacePanes'
import { WorkspacePanes } from './WorkspacePanes'
import { MarkdownPageEditor } from './MarkdownPageEditor'
import { MarkdownGraph } from './MarkdownGraph'
import { LoreOverview } from './LoreOverview'
import { useWallLayout } from './useWallLayout'
import { ContextTools, WallToolbar, type WallTool } from './WallToolbar'
import { WallCharacterPicker } from './WallCharacterPicker'
import { useWallGestures, type PaneProps } from './useWallGestures'
import './Wall.css'
import './LibraryTheme.css'

const wallDragType = 'application/x-atlas-wall'
const pageDragType = 'application/x-atlas-markdown'
const folderDragType = 'application/x-atlas-folder'
const referenceModules: Partial<Record<WallModuleId, AtlasSection>> = {
  timeline: 'timeline', spells: 'spells', bestiary: 'bestiary', factions: 'organizations',
  events: 'events', classes: 'classes', culture: 'cultures', items: 'items', 'map-editor': 'locations',
}
const paneStoragePrefix = 'arena-atlas:workspace:v1:'

function restorePanes(vaultId: string) {
  try { return parsePaneLayout(sessionStorage.getItem(paneStoragePrefix + vaultId) ?? '') }
  catch { return null }
}

function allowWallDrop(event: DragEvent<HTMLElement>, folders = false) {
  if (!event.dataTransfer.types.some(type => type === wallDragType || type === pageDragType || folders && type === folderDragType)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
}

function ConfirmElementDeletion({ caption, remove, close }: { caption: string; remove: () => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="wall-projects" aria-labelledby="wall-delete-title"
    onCancel={event => { event.preventDefault(); close() }}>
    <h2 id="wall-delete-title">{caption}?</h2>
    <button type="button" className="project-action" onClick={close} autoFocus>{t('Отмена')}</button>
    <button type="button" className="project-action project-danger" onClick={remove}>{t('Удалить')}</button>
  </dialog>
}

function ProjectSettings({ theme, onTheme, onClose }: {
  theme: InterfaceTheme | undefined; onTheme: (theme?: InterfaceTheme) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [failed, setFailed] = useState(false)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="wall-settings workspace-project-settings" aria-labelledby="workspace-settings-title"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <header>
      <h2 id="workspace-settings-title">{t('Настройки проекта')}</h2>
      <button onClick={onClose} aria-label={t('Закрыть')}>×</button>
    </header>
    <label>{t('Тема проекта')}<select value={theme ?? ''} onChange={event => {
      setFailed(false)
      const value = event.target.value
      try { onTheme(isInterfaceTheme(value) ? value : undefined) } catch { setFailed(true) }
    }}>
      <option value="">{t('Как в приложении')}</option>
      {interfaceThemes.map(item => <option key={item.id} value={item.id}>{t(item.name)}</option>)}
    </select></label>
    {failed && <p role="alert">{t('Не удалось сохранить проект.')}</p>}
  </dialog>
}

const WallGrid = memo(function WallGrid({ view, center, grid, axes }: { view: WallView; center: Point; grid: boolean; axes: boolean }) {
  const dots = useId()
  const step = gridStep(view.zoom) * view.zoom
  const x = center.x - view.x * view.zoom
  const y = center.y + view.y * view.zoom
  const showX = axes && y >= 0 && y <= center.y * 2
  const showY = axes && x >= 0 && x <= center.x * 2

  // Only the repeating tile moves. No document or SVG grows with the distance travelled.
  return <svg aria-hidden="true" className="wall-grid" width="100%" height="100%">
    {grid && <>
      <defs>
        <pattern id={dots} patternUnits="userSpaceOnUse" x={x % step - step / 2} y={y % step - step / 2}
          width={step} height={step}>
          <circle cx={step / 2} cy={step / 2} r="0.95" fill="#515765" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={'url(#' + dots + ')'} />
    </>}
    {showX && <>
      <line x2="100%" y1={y} y2={y} />
      <text x={center.x * 2 - 24} y={y - 10}>X</text>
    </>}
    {showY && <>
      <line x1={x} x2={x} y2="100%" />
      <text x={x + 10} y="26">Y</text>
    </>}
    {showX && showY && <circle cx={x} cy={y} r="3.5" stroke="#9baeee" strokeWidth="1.5" fill="#191d28" />}
  </svg>
})

function Coordinates({ point, center, onJump }: { point: Point; center: Point; onJump: (target: Point) => void }) {
  return <>
    <button className="wall-coordinates" popoverTarget="wall-jump" title={t('Перейти к координатам')} aria-label={t('Перейти к координатам')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M4 17h16m-3-3 3 3-3 3M7 20V4L4 7m3-3 3 3" />
      </svg>
      <span>X</span>{Math.round(point.x)}<span>Y</span>{Math.round(point.y)}
    </button>
    <form id="wall-jump" popover="auto" aria-label={t('Перейти к координатам')}
      onBeforeToggle={event => { if (event.newState === 'open') event.currentTarget.reset() }}
      onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        onJump({ x: Number(data.get('x')), y: Number(data.get('y')) })
        event.currentTarget.hidePopover()
      }}>
      <strong>{t('Перейти к координатам')}</strong>
      <label>X<input name="x" type="number" defaultValue={Math.round(center.x)} required min="-1000000000000" max="1000000000000" /></label>
      <label>Y<input name="y" type="number" defaultValue={Math.round(center.y)} required min="-1000000000000" max="1000000000000" /></label>
      <button type="submit">{t('Перейти')}</button>
    </form>
  </>
}

type WallObjectDrop = { type: string; resolve: (key: string) => WallLinkTarget | undefined; open: (key: string) => void; preview: WallCardLookup }

function WallViewport(props: PaneProps & { grid: boolean; axes: boolean; onTool: (tool: WallTool) => void; onSplit?: () => void
  onOpenCharacter?: (worldId: string, id: string) => boolean
  findCharacter?: WallCharacterLookup
  objectDrop?: WallObjectDrop
  mapCanvas?: boolean
  modules: Parameters<typeof WallToolbar>[0]['modules'] }) {
  const { grid, axes, center, left, view, active, tool, wall, setView } = props
  const { coordinates, handlers, layer, select } = useWallGestures(props)
  const item = wall.objects.find(object => object.id === layer.selected)
  const objectDrop = props.readOnly ? undefined : props.objectDrop
  return <>
    {active && !props.readOnly && (item ? <ContextTools title="Инструменты объекта" actions={[
      ...(item.kind === 'note' ? [{ icon: 'pen' as const, label: 'Изменить текст заметки', run: () => props.edit(item) }] : []),
      ...(item.kind === 'arrow' ? [{ icon: 'reverse' as const, label: 'Развернуть стрелку',
        run: () => wall.put({ ...item, points: [...item.points].reverse() }) }] : []),
      ...(item.kind === 'link' && objectDrop ? [{ icon: 'open' as const, label: 'Открыть элемент',
        run: () => objectDrop.open(item.link.key) }] : []),
      ...(item.kind === 'character' ? [
        { icon: 'open' as const, label: 'Открыть полную карточку', run: () => {
          const { worldId, id } = item.character
          if (!props.onOpenCharacter?.(worldId, id)) {
            window.open(referenceHref('characters', { world: worldId, character: id }), '_blank', 'noopener,noreferrer')
          }
        } },
      ] : []),
      ...(item.kind === 'character' || item.kind === 'link' ? [
        { icon: 'zoomOut' as const, label: 'Компактная карточка', pressed: item.width === compactWallCardWidth,
          run: () => wall.put({ ...item, width: compactWallCardWidth }) },
        { icon: 'restore' as const, label: 'Обычный размер карточки', pressed: (item.width ?? wallCardWidth) === wallCardWidth,
          run: () => wall.put({ ...item, width: wallCardWidth }) },
      ] : []),
      { icon: 'copy', label: 'Создать копию объекта', run: () => {
        const id = crypto.randomUUID()
        if (!wall.put({ ...item, id, x: item.x + 24 / view.zoom, y: item.y - 24 / view.zoom })) select(id)
      } },
      { icon: 'trash', label: 'Удалить объект со стены', run: () => { if (!wall.remove(item.id)) select(null) } },
      { icon: 'clear', label: 'Снять выделение', run: () => select(null) },
      { icon: 'undo', label: 'Отменить действие', disabled: !wall.canUndo, run: wall.undo },
      { icon: 'redo', label: 'Повторить действие', disabled: !wall.canRedo, run: wall.redo },
    ]} /> : <WallToolbar tool={tool} onTool={props.onTool} onSplit={props.onSplit} modules={props.modules} drawingOnly={props.mapCanvas}
      undo={wall.undo} redo={wall.redo} canUndo={wall.canUndo} canRedo={wall.canRedo} />)}
    <div className="wall-surface" {...handlers} tabIndex={0} role="region"
      aria-label={t(props.mapCanvas ? 'Полотно карты' : 'Стена')} data-tool={tool}
      style={{ left, width: center.x * 2 }}
      onDragOver={objectDrop && (event => {
        if (!event.dataTransfer.types.includes(objectDrop.type)) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'copy'
      })}
      onDrop={objectDrop && (event => {
        if (!event.dataTransfer.types.includes(objectDrop.type)) return
        event.preventDefault()
        event.stopPropagation()
        const target = objectDrop.resolve(event.dataTransfer.getData(objectDrop.type))
        if (!target) return
        const rect = event.currentTarget.getBoundingClientRect()
        const point = worldPoint(view, paneOffset({ x: event.clientX, y: event.clientY - rect.top }, rect.left, center))
        if (!wall.put({ ...point, ...target, id: crypto.randomUUID() })) props.activate()
      })}>
      <WallGrid view={view} center={center} grid={grid} axes={axes} />
      <WallLayer view={view} center={center} objects={wall.objects} findCharacter={props.findCharacter}
        findCard={props.objectDrop?.preview} {...layer}
        onToggleChart={props.readOnly ? undefined : item => {
          props.activate()
          wall.put({ ...item, link: { ...item.link, chart: item.link.chart === 'bar' ? 'ring' : 'bar' } })
        }}
        onRemove={props.readOnly ? undefined : id => {
          props.activate()
          if (!wall.remove(id) && layer.selected === id) select(null)
        }} />
    </div>
    {active && <>
      <Coordinates center={view} point={coordinates} onJump={target => setView(v => ({ ...target, zoom: v.zoom }))} />
      <div className="wall-panel wall-zoom" role="group" aria-label={t('Масштаб')}>
        <button disabled={view.zoom <= minZoom} onClick={() => setView(v => zoomView(v, v.zoom / 1.25))}
          aria-label={t('Уменьшить масштаб')} title={t('Уменьшить масштаб')}>−</button>
        <button className="wall-percent" onClick={() => setView(v => zoomView(v, 1))} title={t('Масштаб 100%')}>
          {Math.round(view.zoom * 100)}%
        </button>
        <button disabled={view.zoom >= maxZoom} onClick={() => setView(v => zoomView(v, v.zoom * 1.25))}
          aria-label={t('Увеличить масштаб')} title={t('Увеличить масштаб')}>+</button>
        <span className="wall-divider" />
        <button onClick={() => setView(() => initialView)} title={t('Вернуть начальный вид')} aria-label={t('Вернуть начальный вид')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
    </>}
  </>
}

export function WallWorkspace({ settings, project, worldId, active, readOnly, onActivate, onSplit, showGrid, showModules = true, onOpenCharacter, findCharacter, objectDrop, mapCanvas = false }: {
  settings: WallSettingsProps; project: WallProject; worldId?: string; active: boolean; readOnly: boolean
  onActivate: () => void; onSplit?: () => void; showGrid?: boolean
  showModules?: boolean
  onOpenCharacter?: (worldId: string, id: string) => boolean
  findCharacter?: WallCharacterLookup
  objectDrop?: WallObjectDrop
  mapCanvas?: boolean
}) {
  const { workspace, layout, setLayout, width, height } = useWallLayout(project.id, !readOnly)
  const [tool, setTool] = useState<WallTool>(mapCanvas ? 'pen' : 'pan')
  const [note, edit] = useState<Note | null>(null)
  const [pickCharacter, setPickCharacter] = useState(false)
  const wall = useWallObjects(project)
  const modules = wallModules.filter(([id]) => showModules && settings.preferences.checkedModules.includes(id)).map(([id, name, icon]) => {
    const section = referenceModules[id]
    let run: (() => void) | undefined
    if (id === 'character') run = () => setPickCharacter(true)
    else if (id === 'wall') run = () => setTool('pan')
    else if (section) run = () => { window.open(referenceHref(section, { world: worldId }), '_blank', 'noopener,noreferrer') }
    return { id, name: settings.preferences.moduleNames[id] ?? t(name), icon, run }
  })
  return <div ref={workspace} className="workspace-wall" data-narrow={width < 380}>
    <WallViewport active={active} activate={onActivate} readOnly={readOnly}
      left={0} center={{ x: width / 2, y: height / 2 }} view={layout.left}
      setView={update => setLayout(state => ({ ...state, left: update(state.left) }))}
      grid={!mapCanvas && (showGrid ?? settings.preferences.wallGrid)} axes={!mapCanvas && settings.preferences.wallAxes}
      wall={wall} tool={readOnly ? 'pan' : tool} edit={edit} onTool={setTool} onSplit={onSplit} modules={modules}
      onOpenCharacter={onOpenCharacter} findCharacter={findCharacter} objectDrop={objectDrop} mapCanvas={mapCanvas} />
    {pickCharacter && <WallCharacterPicker worldId={worldId} onClose={() => setPickCharacter(false)} onAdd={character => {
      const { x, y, zoom } = layout.left
      const error = wall.put({ kind: 'character', id: crypto.randomUUID(), x: x - 95 / zoom, y: y + 37 / zoom, character })
      if (!error) setTool('select')
      return error
    }} />}
    {note && <NoteEditor note={note} error={wall.error} onCancel={() => edit(null)} onSave={value => {
      if (wall.put(value)) return
      edit(null)
      setTool('select')
    }} />}
    {!note && wall.error && <p role="alert" className="wall-error">{t(wall.error)}</p>}
  </div>
}

export function Wall(settings: WallSettingsProps) {
  const [paneLayout, setPaneLayout] = useState<PaneLayout>(() => {
    try {
      const previous = restorePanes(readWallVaults().active ?? legacyVaultId)
      if (previous) return previous
    } catch { /* Open the last wall when the saved workspace is unavailable. */ }
    const wall = activeWallProject()
    return makePane('main', { id: 'main-initial', item: wall ? { kind: 'wall', id: wall.id } : null })
  })
  const [activePane, setActivePane] = useState('main')
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null)
  const [drafts, setDrafts] = useState<Record<string, { title: string; body: string }>>({})
  const [pages, setPages] = useState(() => {
    try { return readMarkdownPages() } catch { return [] }
  })
  const [menu, setMenu] = useState<'projects' | 'walls' | 'create' | 'project-settings' | null>(null)
  const [error, setError] = useState('')
  const [deletion, setDeletion] = useState<{ caption: string; remove: () => void } | null>(null)
  const [legacyFolders, setFolders] = useState(() => {
    try { return readWallFolders() } catch { return [] }
  })
  const [catalog, setCatalog] = useState<WallVaultCatalog>(() => {
    try { return readWallVaults() } catch { return { active: null, vaults: [] } }
  })
  const [, refreshCatalog] = useReducer((version: number) => version + 1, 0)
  const allWalls = listWallProjects()
  const wallIds = allWalls.map(wall => wall.id)
  const legacyWalls = wallsInVault(catalog, legacyVaultId, wallIds)
  const hasLegacy = legacyWalls.length > 0 || legacyFolders.length > 0 || catalog.active === legacyVaultId
  const vaultId = catalog.active ?? (hasLegacy ? legacyVaultId : null)
  const vault = catalog.vaults.find(item => item.id === vaultId)
  const vaultName = vault?.name ?? (vaultId === legacyVaultId ? t('Сохранённые стены') : t('Мои проекты'))
  const projectTheme = vaultId === legacyVaultId ? catalog.legacyTheme : vault?.theme
  const loreWorldId = vaultId === legacyVaultId ? catalog.legacyWorldId : vault?.worldId
  const theme = interfaceThemes.find(item => item.id === (projectTheme ?? settings.preferences.theme)) ?? interfaceThemes[0]
  const folders = vault?.folders ?? legacyFolders
  const owned = new Set(vaultId ? wallsInVault(catalog, vaultId, wallIds) : [])
  const projects = allWalls.filter(wall => owned.has(wall.id)).sort((a, b) => a.name.localeCompare(b.name, settings.preferences.language)
    || a.id.localeCompare(b.id))
  const projectPages = pages.filter(item => item.path.startsWith(`${vaultId}/`))
  const mainItem = currentPaneItem(findPane(paneLayout, 'main'))
  const focusedItem = currentPaneItem(findPane(paneLayout, activePane))
  const project = projects.find(wall => mainItem?.kind === 'wall' && wall.id === mainItem.id) ?? null

  useEffect(() => {
    if (!vaultId) return
    try { sessionStorage.setItem(paneStoragePrefix + vaultId, JSON.stringify(paneLayout)) }
    catch { /* Keep the workspace usable when session storage is unavailable. */ }
  }, [vaultId, paneLayout])

  function splitPane(id: string, direction: PaneDirection, tabId?: string, sourceId?: string) {
    const newId = crypto.randomUUID()
    const groupId = crypto.randomUUID()
    setPaneLayout(layout => splitPaneLayout(layout, id, direction, groupId, newId, tabId, sourceId))
    setActivePane(newId)
  }

  function updatePane(id: string, update: (pane: WorkspacePane) => WorkspacePane) {
    setPaneLayout(layout => changePane(layout, id, pane => 'tabs' in pane ? update(pane) : pane))
  }

  function showItem(paneId: string, item: PaneItem, newTab = false) {
    const id = crypto.randomUUID()
    updatePane(paneId, pane => openPaneItem(pane, item, id, newTab))
    setActivePane(paneId)
    setError('')
  }

  function selectVault(id: string, name?: string) {
    const next = saveWallVaults(current => ({
      ...current,
      active: id,
      vaults: name ? [...current.vaults, { id, name, wallIds: [], folders: [] }] : current.vaults,
    }))
    localStorage.removeItem(activeWallProjectKey)
    setCatalog(next)
    setPaneLayout(restorePanes(id) ?? makePane('main'))
    setActivePane('main')
    setError('')
    setMenu(null)
  }

  function openWall(next: WallProject, paneId = activePane, newTab = false) {
    try {
      if (paneId === 'main') activateWallProject(next)
      showItem(paneId, { kind: 'wall', id: next.id }, newTab)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Не удалось открыть проект.')
    }
  }

  function openPage(next: ObsidianNote, paneId = activePane, newTab = false) {
    showItem(paneId, { kind: 'page', id: next.path }, newTab)
  }

  function changeFolders(update: (current: WallFolder[]) => WallFolder[]) {
    setError('')
    try {
      if (vault) {
        setCatalog(saveWallVaults(current => ({
          ...current, vaults: current.vaults.map(item => item.id === vault.id ? { ...item, folders: update(item.folders) } : item),
        })))
      } else setFolders(saveWallFolders(update))
      return true
    } catch (issue) {
      setError(issue instanceof Error && issue.message === 'Нельзя переместить папку в неё саму или в её подпапку.'
        ? issue.message : 'Не удалось сохранить папки.')
      return false
    }
  }

  function dropInFolder(event: DragEvent<HTMLElement>, folderId: string | null) {
    const id = event.dataTransfer.getData(wallDragType)
    const path = event.dataTransfer.getData(pageDragType)
    const movedFolder = event.dataTransfer.getData(folderDragType)
    if (!id && !path && !movedFolder) return false
    event.preventDefault()
    event.stopPropagation()
    if (folderId && !folders.some(folder => folder.id === folderId)) return false
    if (movedFolder && folders.some(folder => folder.id === movedFolder)) {
      return changeFolders(current => moveWallFolder(current, movedFolder, folderId))
    }
    if (path && projectPages.some(page => page.path === path)) {
      try {
        setPages(moveMarkdownPage(path, folderId))
        setError('')
        return true
      } catch {
        setError('Не удалось сохранить страницу.')
        return false
      }
    }
    if (!projects.some(item => item.id === id)) return false
    return changeFolders(current => current.map(folder => ({
      ...folder,
      projectIds: [...folder.projectIds.filter(projectId => projectId !== id), ...(folder.id === folderId ? [id] : [])],
    })))
  }

  function pageRow(item: MarkdownPage) {
    return <li key={item.path} className="wall-element-row">
      <button type="button" title={item.title} aria-current={focusedItem?.kind === 'page' && focusedItem.id === item.path || undefined}
        draggable onDragStart={event => {
          event.dataTransfer.setData(pageDragType, item.path)
          event.dataTransfer.effectAllowed = 'move'
        }}
        onClick={event => openPage(item, activePane, event.ctrlKey || event.metaKey)}>{item.title}.md</button>
      {deleteButton('Удалить страницу', `${item.title}.md`, () => {
        const updated = readMarkdownPages().filter(existing => existing.path !== item.path)
        saveMarkdownPages(updated)
        setPages(updated)
        setPaneLayout(layout => mapPaneItems(layout, current => current.kind === 'page' && current.id === item.path ? null : current))
        clearDraft(item.path)
      })}
    </li>
  }

  function folderRow(folder: WallFolder) {
    return <li key={folder.id} className="wall-element-row wall-folder-row">
      <details onDragOver={event => allowWallDrop(event, true)} onDrop={event => {
        if (dropInFolder(event, folder.id)) event.currentTarget.open = true
      }}>
        <summary title={folder.name} draggable onDragStart={event => {
          event.dataTransfer.setData(folderDragType, folder.id)
          event.dataTransfer.effectAllowed = 'move'
        }}>{folder.name}</summary>
        <ul>
          {folders.filter(item => item.parentId === folder.id).map(folderRow)}
          {projects.filter(item => folder.projectIds.includes(item.id)).map(projectRow)}
          {projectPages.filter(item => item.folderId === folder.id).map(pageRow)}
        </ul>
      </details>
      {deleteButton('Удалить папку', folder.name, () => changeFolders(current => removeWallFolder(current, folder.id)))}
    </li>
  }

  function projectRow(item: WallProject) {
    const name = item.id === defaultProject.id ? t(item.name) : item.name
    return <li key={item.id} className="wall-element-row">
      <button type="button" title={name} aria-current={focusedItem?.kind === 'wall' && item.id === focusedItem.id || undefined}
        onClick={event => openWall(item, activePane, event.ctrlKey || event.metaKey)}
        draggable onDragStart={event => {
          event.dataTransfer.setData(wallDragType, item.id)
          event.dataTransfer.effectAllowed = 'move'
        }}>{name}</button>
      {deleteButton('Удалить стену', name, () => {
        deleteWallProject(item)
        afterWallDeletion(item)
      })}
    </li>
  }

  function afterWallDeletion(item: WallProject) {
    setPaneLayout(layout => mapPaneItems(layout, current => current.kind === 'wall' && current.id === item.id ? null : current))
    refreshCatalog()
  }

  function deleteButton(label: string, name: string, remove: () => void) {
    const caption = `${t(label)} «${name}»`
    return <button type="button" className="wall-element-delete" title={caption} aria-label={caption}
      onClick={() => setDeletion({ caption, remove })}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
      </svg>
    </button>
  }

  const grouped = new Set(folders.flatMap(folder => folder.projectIds))
  const folderIds = new Set(folders.map(folder => folder.id))
  function writePage(next: ObsidianNote, previousPath: string | null) {
    const updated = storeMarkdownPage(next, previousPath)
    setPages(updated)
    if (previousPath === null) openPage(next, 'main', true)
    else if (previousPath !== next.path) {
      setPaneLayout(layout => mapPaneItems(layout, item => item.kind === 'page' && item.id === previousPath
        ? { ...item, id: next.path } : item))
    }
    if (previousPath !== null) clearDraft(previousPath)
    setError('')
  }

  function clearDraft(path: string) {
    setDrafts(current => {
      const next = { ...current }
      delete next[path]
      return next
    })
  }

  function savePage(page: ObsidianNote) {
    const draft = drafts[page.path] ?? page
    const title = draft.title.trim().replace(/\.md$/i, '').trim()
    if (title !== page.title && (!title || /[\\/:[\]#|]/.test(title))) {
      setError('Недопустимое имя страницы.')
      return
    }
    const folder = page.path.slice(0, page.path.lastIndexOf('/') + 1)
    const path = title === page.title ? page.path : `${folder}${title}.md`
    try { writePage({ path, title, body: draft.body }, page.path) }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить страницу.') }
  }

  return <main className="atlas-wall" data-theme={theme.id} data-color-scheme={theme.scheme} data-surface={theme.surface}
    data-active-document={focusedItem?.kind} aria-label={t('Стена')}>
    <div ref={setToolbarHost} />
    <header className="wall-header">
      <h1 className="wall-title">
        <span className="wall-brand-star" aria-hidden="true"><svg viewBox="0 0 32 32">
          <path fill="#819bf8" d="M16 0 20 12 32 16 20 20 16 32 12 20 0 16 12 12Z" />
          <path fill="#d8e2ff" d="M16 0v16L12 12Zm0 16 4-4 12 4Zm0 0v16l4-12Zm0 0-4 4-12-4Z" />
        </svg></span>
        <button className="wall-project-trigger" onClick={() => setMenu('projects')} aria-haspopup="dialog"
          title={t('Мои проекты')} aria-label={t('Мои проекты')}>
          {vaultId !== legacyVaultId && <span>{vaultName}</span>}
          <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </h1>
      <nav className="wall-lore-nav" aria-label={t('Лор')}>
        <button className="wall-lore-trigger" type="button" aria-pressed={focusedItem?.kind === 'lore'}
          onClick={() => vaultId ? showItem(activePane, { kind: 'lore', id: vaultId }, true) : setMenu('projects')}>{t('Лор')}</button>
        <a className="wall-lore-trigger" href={referenceHref('', { world: loreWorldId })} target="_blank" rel="noreferrer">{t('Справочник')}</a>
      </nav>
      <WallSettings {...settings} onProjects={() => setMenu('projects')} onWalls={vaultId ? () => setMenu('walls') : undefined}
        onProjectSettings={vaultId ? () => setMenu('project-settings') : undefined} />
    </header>
    {vaultId && <aside className="wall-elements" aria-labelledby="wall-elements-title">
      <div className="wall-elements-heading" onDragOver={event => allowWallDrop(event, true)} onDrop={event => dropInFolder(event, null)}>
        <h2 id="wall-elements-title">{t('Элементы')}</h2>
        <div className="wall-elements-actions">
          <button type="button" aria-label={t('Граф связей')} title={t('Граф связей')}
            onClick={() => showItem(activePane, { kind: 'graph', id: vaultId }, true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m7 8 8 2M7 16l8-4" /><circle cx="5" cy="7" r="2" /><circle cx="5" cy="17" r="2" />
              <circle cx="17" cy="11" r="2" />
            </svg>
          </button>
          <button type="button" aria-label={t('Создать Markdown-страницу')} title={t('Создать Markdown-страницу')}
            popoverTarget="wall-page-create">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M13 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8M10 14l4-1 7-7-3-3-7 7z" />
            </svg>
          </button>
          <button type="button" aria-label={t('Создать стену')} title={t('Создать стену')}
            aria-haspopup="dialog" onClick={() => setMenu('create')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 8v8m-4-4h8" />
            </svg>
          </button>
          <button type="button" aria-label={t('Создать папку')} title={t('Создать папку')} popoverTarget="wall-folder-create">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M3 5h7l2 2h9v13H3zM12 10v7m-3.5-3.5h7" />
            </svg>
          </button>
        </div>
      </div>
      <form id="wall-page-create" popover="auto" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const title = String(new FormData(form).get('name') ?? '').trim().replace(/\.md$/i, '').trim()
        if (!title || /[\\/:[\]#|]/.test(title)) {
          setError('Недопустимое имя страницы.')
          return
        }
        try {
          writePage({ path: `${vaultId}/${title}.md`, title, body: '' }, null)
          form.reset()
          form.hidePopover()
        } catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить страницу.') }
      }}>
        <label>{t('Название страницы')}<input name="name" required maxLength={120} autoFocus /></label>
        <button type="submit">{t('Создать Markdown-страницу')}</button>
        {error && <p role="alert">{t(error)}</p>}
      </form>
      <form id="wall-folder-create" popover="auto" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const name = String(new FormData(form).get('name') ?? '').trim()
        if (!name) return
        if (changeFolders(current => [...current, { id: crypto.randomUUID(), name, projectIds: [] }])) {
          form.reset()
          form.hidePopover()
        }
      }}>
        <label>{t('Название папки')}<input name="name" required maxLength={120} autoFocus /></label>
        <button type="submit">{t('Создать папку')}</button>
      </form>
      <ul>
        {folders.filter(folder => !folder.parentId).map(folderRow)}
        {projects.filter(item => !grouped.has(item.id)).map(projectRow)}
        {projectPages.filter(item => !item.folderId || !folderIds.has(item.folderId)).map(pageRow)}
      </ul>
      {error && <p role="alert">{t(error)}</p>}
    </aside>}
    {vaultId ? <WorkspacePanes layout={paneLayout} active={activePane} onActivate={setActivePane} onSplit={splitPane}
      onClose={id => {
        setPaneLayout(layout => closePane(layout, id))
        setActivePane(current => current === id ? 'main' : current)
      }}
      onResize={(id, ratio) => setPaneLayout(layout => changePane(layout, id, pane => 'tabs' in pane ? pane : { ...pane, ratio }))}
      onNewTab={id => {
        const tab = { id: crypto.randomUUID(), item: null }
        updatePane(id, pane => ({ ...pane, tabs: [...pane.tabs, tab], activeTab: tab.id }))
        setActivePane(id)
      }}
      onSelectTab={(id, tab) => {
        updatePane(id, pane => ({ ...pane, activeTab: tab }))
        setActivePane(id)
      }}
      onCloseTab={(id, tab) => updatePane(id, pane => removePaneTab(pane, tab))}
      onMoveTab={(source, tab, target, before) => {
        setPaneLayout(layout => movePaneTab(layout, source, tab, target, before))
        setActivePane(target)
      }}
      onDragOver={allowWallDrop} onDrop={(event, id) => {
        const wall = projects.find(item => item.id === event.dataTransfer.getData(wallDragType))
        const markdown = projectPages.find(item => item.path === event.dataTransfer.getData(pageDragType))
        if (!wall && !markdown) return
        event.preventDefault()
        if (wall) openWall(wall, id)
        else if (markdown) openPage(markdown, id)
      }}
      label={current => {
        if (current?.kind === 'lore') return t('Лор')
        if (current?.kind === 'graph') return t('Граф')
        const wall = projects.find(item => current?.kind === 'wall' && current.id === item.id)
        const markdown = projectPages.find(item => current?.kind === 'page' && current.id === item.path)
        return markdown?.title ?? (wall ? (wall.id === defaultProject.id ? t(wall.name) : wall.name) : '')
      }}
      render={pane => {
        const current = currentPaneItem(pane)
        if (current?.kind === 'lore') return <LoreOverview title={vaultName} pages={projectPages} walls={projects}
          worldId={loreWorldId} onWorldChange={worldId => {
            setCatalog(saveWallVaults(catalog => vaultId === legacyVaultId
              ? { ...catalog, legacyWorldId: worldId }
              : { ...catalog, vaults: catalog.vaults.map(item => item.id === vaultId ? { ...item, worldId } : item) }))
          }}
          onOpen={item => {
            if (item.kind === 'wall') {
              const wall = projects.find(wall => wall.id === item.id)
              if (wall) openWall(wall, pane.id, true)
            } else showItem(pane.id, item, true)
          }}
          onGraph={() => showItem(pane.id, { kind: 'graph', id: vaultId }, true)} />
        if (current?.kind === 'graph') return <MarkdownGraph key={pane.activeTab} pages={projectPages}
          storageKey={`arena-atlas:graph:v1:${vaultId}:${pane.activeTab}`}
          toolbarHost={activePane === pane.id ? toolbarHost : null}
          onLink={(source, target) => {
            const result = linkMarkdownPages(source, target, `${vaultId}/`)
            setPages(result.pages)
            if (result.link) setDrafts(previous => previous[source]
              ? { ...previous, [source]: { ...previous[source], body: appendMarkdownLink(previous[source].body, result.link) } }
              : previous)
          }}
          onActivate={() => setActivePane(pane.id)} onOpen={id => {
          const page = projectPages.find(item => item.path === id)
          if (page) openPage(page, pane.id, true)
        }} />
        const wall = projects.find(item => current?.kind === 'wall' && current.id === item.id)
        const markdown = projectPages.find(item => current?.kind === 'page' && current.id === item.path)
        if (markdown) return <MarkdownPageEditor key={markdown.path} page={markdown} draft={drafts[markdown.path] ?? markdown}
          pages={projectPages} initialRead={pane.id !== 'main'} onOpen={next => openPage(next, pane.id)}
          toolbarHost={activePane === pane.id ? toolbarHost : null}
          onDraft={(field, value) => setDrafts(previous => ({
            ...previous, [markdown.path]: { ...(previous[markdown.path] ?? markdown), [field]: value },
          }))}
          onSave={() => savePage(markdown)} />
        if (wall) return <WallWorkspace key={wall.id} project={wall} worldId={loreWorldId} settings={settings} readOnly={pane.id !== 'main'}
          active={activePane === pane.id} onActivate={() => setActivePane(pane.id)} onSplit={() => splitPane(pane.id, 'right')} />
        return null
      }} /> : <div className="wall-welcome">
          <div><button className="project-action primary" aria-haspopup="dialog" onClick={() => setMenu('projects')}>
            {t('Мои проекты')}
          </button></div>
        </div>}
    {menu === 'projects' && <WallVaults current={vaultId} projects={[
      ...(hasLegacy ? [{ id: legacyVaultId, name: t('Сохранённые стены') }] : []), ...catalog.vaults,
    ]} onChoose={id => {
      if (id === vaultId) setMenu(null)
      else selectVault(id)
    }} onCreate={name => selectVault(crypto.randomUUID(), name)} onClose={() => setMenu(null)} />}
    {menu === 'project-settings' && <ProjectSettings theme={projectTheme} onClose={() => setMenu(null)} onTheme={next => {
      setCatalog(saveWallVaults(current => vaultId === legacyVaultId
        ? { ...current, legacyTheme: next }
        : { ...current, vaults: current.vaults.map(item => item.id === vaultId ? { ...item, theme: next } : item) }))
    }} />}
    {(menu === 'walls' || menu === 'create') && <WallProjects language={settings.preferences.language} current={project}
      projects={projects} createWall={menu === 'create'} onClose={() => setMenu(null)}
      onDelete={afterWallDeletion}
      onOpen={next => {
        if (vault && !owned.has(next.id)) {
          setCatalog(saveWallVaults(current => ({
            ...current, vaults: current.vaults.map(item => item.id === vault.id
              ? { ...item, wallIds: [...item.wallIds, next.id] } : item),
          })))
        }
        activateWallProject(next)
        showItem('main', { kind: 'wall', id: next.id }, true)
        setMenu(null)
      }} />}
    {deletion && <ConfirmElementDeletion caption={deletion.caption} close={() => setDeletion(null)} remove={() => {
      setError('')
      try { deletion.remove() } catch { setError('Не удалось удалить элемент.') }
      setDeletion(null)
    }} />}
  </main>
}
