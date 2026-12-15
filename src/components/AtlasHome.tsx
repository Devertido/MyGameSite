import { lazy, Suspense, useEffect, useState, type DragEvent } from 'react'
import { version } from '../../package.json'
import { archiveWorkspaceHash, parseAtlasRoute } from '../domain/atlasRoute'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { atlasCardTypes, cardTypeName, readAtlasCards, saveAtlasCard, type AtlasCard, type AtlasCardType } from '../domain/atlasCards'
import { AtlasCardPage } from './AtlasCardPage'
import { AtlasHomeCatalog } from './AtlasHomeCatalog'
import type { WallSettingsProps } from './WallSettings'
import { createWallProject, deleteWallProject, listWallProjects } from '../data/wallProjects'
import { readWallVaults, saveWallVaults } from '../data/wallVaults'
import { readReference, referenceId, writeReference } from '../data/referenceStorage'
import { loadTimelines } from '../data/timelineStorage'
import { worldLibraryEvent } from '../data/worldLibrary'
import { withTimelineCharacters } from '../domain/timelineCharacters'
import type { Timeline, TimelineCharacter } from '../domain/timeline'
import { cardSections, characterMiniCard, referenceCards, type MiniCardPreview, type ReferenceCardType } from '../domain/referenceCards'
import { HomeFolderSettings } from './HomeFolderSettings'
import { defaultFolderColor, deleteHomeFolder, moveHomeObject, readHomeFolders, saveHomeFolder, updateHomeFolders, type HomeFolder } from '../domain/homeFolders'
import { WorkspacePanes } from './WorkspacePanes'
import { changePane, closePane, currentPaneItem, findPane, makePane, movePaneTab, openPaneItem, removePaneTab, renamePaneTab, splitPaneLayout, type PaneDirection, type PaneItem, type PaneLayout, type WorkspacePane } from '../domain/workspacePanes'
import './Wall.css'
import './AtlasHome.css'
import './AtlasHomeWorkspace.css'

const archives = [
  { version: '0.1.158', name: 'Архивная стена', href: archiveWorkspaceHash, icon: 'desk' },
  { version: '0.1.143', name: 'Кабинет', href: '#cabinet', icon: 'library' },
] as const
const folderDragType = 'application/x-atlas-home-folder'
const objectDragType = 'application/x-atlas-home-object'
const homeWallVault = 'atlas-home'
const HomeWall = lazy(() => import('./Wall').then(module => ({ default: module.WallWorkspace })))
const HomeCharacter = lazy(() => import('./AtlasHomeCharacter').then(module => ({ default: module.AtlasHomeCharacter })))
const HomeReference = lazy(() => import('./AtlasHomeReference').then(module => ({ default: module.AtlasHomeReference })))
const HomeTimeline = lazy(() => import('./AtlasHomeTimeline').then(module => ({ default: module.AtlasHomeTimeline })))
type ReferenceView = { type: ReferenceCardType; id?: string; createKey?: string }
const catalogDocument: PaneItem = { kind: 'page', id: 'atlas-catalog' }
const timelinePrefix = 'timeline:'
const newTimeline: PaneItem = { kind: 'page', id: timelinePrefix + 'new' }
const appearanceKey = 'arena-atlas:home:appearance:v1'
const backgrounds = [['light', 'Светлый градиент'], ['dark', 'Тёмный градиент'], ['plain', 'Однотонный фон']] as const
const panelStyles = [['glass', 'Полупрозрачные панели'], ['light', 'Светлые панели'], ['dark', 'Тёмные панели']] as const
type Appearance = { background: typeof backgrounds[number][0]; panels: typeof panelStyles[number][0]; wallTheme: 'light' | 'dark' }
const defaultAppearance: Appearance = { background: 'light', panels: 'glass', wallTheme: 'light' }

function readAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(appearanceKey) ?? '{}')
    const panels = panelStyles.find(([id]) => id === saved?.panels)?.[0] ?? defaultAppearance.panels
    return {
      background: backgrounds.find(([id]) => id === saved?.background)?.[0] ?? defaultAppearance.background,
      panels,
      wallTheme: saved?.wallTheme === 'dark' || saved?.wallTheme === 'light' ? saved.wallTheme : panels === 'dark' ? 'dark' : 'light',
    }
  } catch { return defaultAppearance }
}

function readHomeTimelines() {
  try { return loadTimelines().entries } catch { return [] }
}

function allowTreeDrop(event: DragEvent<HTMLElement>) {
  if (event.dataTransfer.types.some(type => type === folderDragType || type === objectDragType)) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }
}

function startTreeDrag(event: DragEvent<HTMLElement>, type: string, id: string) {
  event.dataTransfer.setData(type, id)
  event.dataTransfer.effectAllowed = type === objectDragType ? 'copyMove' : 'move'
}

export function AtlasHome({ settings }: { settings: WallSettingsProps }) {
  const [treeOpen, setTreeOpen] = useState(false)
  const [appearance, setAppearance] = useState(readAppearance)
  const [themesOpen, setThemesOpen] = useState(false)
  const [appearanceError, setAppearanceError] = useState(false)
  const [folders, setFolders] = useState(() => {
    try { return readHomeFolders() } catch { return [] }
  })
  const [folderError, setFolderError] = useState('')
  const [folderSettings, setFolderSettings] = useState<HomeFolder | null>(null)
  const [treeError, setTreeError] = useState('')
  const [cards, setCards] = useState(() => {
    try { return readAtlasCards() } catch { return [] }
  })
  const [reference, setReference] = useState(() => {
    try { return readReference() } catch { return null }
  })
  const [walls, setWalls] = useState(() => {
    try {
      const ids = readWallVaults().vaults.find(vault => vault.id === homeWallVault)?.wallIds
      return ids ? listWallProjects().filter(wall => ids.includes(wall.id)) : []
    } catch { return [] }
  })
  const [layout, setLayout] = useState<PaneLayout>(() => makePane('main'))
  const [activePane, setActivePane] = useState('main')
  const [catalogType, setCatalogType] = useState<AtlasCardType | ''>('')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [timelines, setTimelines] = useState(readHomeTimelines)
  useEffect(() => {
    function refresh() { setTimelines(readHomeTimelines()) }
    window.addEventListener(worldLibraryEvent, refresh)
    return () => window.removeEventListener(worldLibraryEvent, refresh)
  }, [])
  const activeItem = currentPaneItem(findPane(layout, activePane))
  const [wallError, setWallError] = useState('')
  const records = referenceCards(reference)
  const characterCards: (AtlasCard & MiniCardPreview)[] = (reference?.characters ?? []).map(item => ({
    ...characterMiniCard(item),
    id: 'character:' + item.id, type: 'character',
    summary: item.description, body: item.biography ?? '', aliases: [], embeds: [],
  }))

  function updatePane(id: string, update: (pane: WorkspacePane) => WorkspacePane) {
    setLayout(current => changePane(current, id, pane => 'tabs' in pane ? update(pane) : pane))
  }

  function openDocument(item: PaneItem, paneId = activePane, addTab = false) {
    const tabId = crypto.randomUUID()
    setActivePane(paneId)
    updatePane(paneId, pane => openPaneItem(pane, item, tabId, addTab && Boolean(currentPaneItem(pane))))
  }

  function openCard(id: string, paneId = activePane, addTab = false) {
    const record = records.find(item => item.id === id)
    if (record) openReference({ type: record.type, id: record.entryId }, paneId, addTab)
    else openDocument({ kind: 'page', id }, paneId, addTab)
  }

  function openCharacter(id: string, paneId = activePane, addTab = false) {
    openDocument({ kind: 'page', id: 'character:' + id }, paneId, addTab)
  }

  function openReference(view: ReferenceView, paneId = activePane, addTab = false) {
    openDocument({ kind: 'lore', id: JSON.stringify(view) }, paneId, addTab)
  }

  function split(id: string, direction: PaneDirection, tab?: string, source?: string) {
    const next = crypto.randomUUID()
    const group = crypto.randomUUID()
    setLayout(current => splitPaneLayout(current, id, direction, group, next, tab, source))
    setActivePane(next)
  }

  function navigateReference(hash: string, paneId: string) {
    const route = parseAtlasRoute(hash)
    if (route.section === 'characters' && route.characterId) {
      openCharacter(route.characterId, paneId)
      return true
    }
    const type = atlasCardTypes.map(([type]) => type).find(type => type !== 'character' && cardSections[type] === route.section)
    if (!type || type === 'character') return false
    const view = { type, id: route.entryId ?? route.eventId ?? route.organizationId }
    openReference(view, paneId)
    return true
  }

  function updateReference(next: Timeline, referenceView: ReferenceView, paneId: string) {
    setReference(next)
    const nextRecords = referenceCards(next).filter(item => item.type === referenceView.type)
    const added = nextRecords.filter(item => !records.some(previous => previous.id === item.id))
    if (added.length !== 1) return
    const [entry] = added
    if (referenceView.id && !nextRecords.some(item => item.entryId === referenceView.id)) {
      const previous = records.find(item => item.type === entry.type && item.entryId === referenceView.id)
      if (previous && groupedObjects.has(previous.id)) {
        try {
          setFolders(updateHomeFolders(current => current.map(folder => ({
            ...folder, objects: folder.objects?.map(id => id === previous.id ? entry.id : id),
          }))))
        } catch { setTreeError('Не удалось обновить папку карточки.') }
      }
    }
    if (referenceView.createKey || referenceView.id && !nextRecords.some(item => item.entryId === referenceView.id)) {
      openReference({ type: entry.type, id: entry.entryId }, paneId)
      setTreeOpen(true)
    }
  }

  function saveCharacters(characters: TimelineCharacter[], characterId: string, pane: WorkspacePane) {
    const latest = readReference()
    if (JSON.stringify(latest.characters ?? []) !== JSON.stringify(reference?.characters ?? [])) {
      throw new Error(t('Список персонажей изменился. Заново откройте Атлас перед сохранением.'))
    }
    const next = withTimelineCharacters(latest, characters)
    writeReference(next)
    setReference(next)
    if (characterId === 'new') {
      const created = characters.at(-1)
      if (created) openCharacter(created.id, pane.id)
      setTreeOpen(true)
    } else if (!characters.some(item => item.id === characterId)) updatePane(pane.id, current => removePaneTab(current, pane.activeTab))
  }

  const objects = [
    ...walls.map(item => ({ key: 'wall:' + item.id, name: item.name, icon: 'desk' as const,
      document: { kind: 'wall', id: item.id } as PaneItem })),
    ...timelines.map(({ id, timeline }) => ({ key: timelinePrefix + id, name: timeline.name, icon: 'hourglass' as const,
      document: { kind: 'page', id: timelinePrefix + id } as PaneItem })),
    ...[...cards, ...characterCards].map(item => ({ key: item.id.startsWith('character:') ? item.id : 'card:' + item.id,
      name: item.title, icon: item.type === 'character' ? 'person' as const : 'book' as const,
      document: { kind: 'page', id: item.id } as PaneItem })),
    ...records.map(item => ({ key: item.id, name: item.title, icon: 'book' as const,
      document: { kind: 'lore', id: JSON.stringify({ type: item.type, id: item.entryId }) } as PaneItem })),
  ]
  const groupedObjects = new Set(folders.flatMap(folder => folder.objects ?? []))

  function moveTreeItem(event: DragEvent<HTMLElement>, parentId?: string) {
    const id = event.dataTransfer.getData(folderDragType)
    const object = event.dataTransfer.getData(objectDragType)
    if (!id && !objects.some(item => item.key === object)) return false
    event.preventDefault()
    event.stopPropagation()
    setTreeError('')
    try {
      setFolders(updateHomeFolders(current => {
        if (!id) return moveHomeObject(current, object, parentId)
        const folder = current.find(item => item.id === id)
        return folder ? saveHomeFolder(current, { ...folder, parentId }) : current
      }))
      return true
    } catch (issue) {
      setTreeError(issue instanceof Error ? issue.message : 'Не удалось сохранить папки.')
      return false
    }
  }

  function objectRow(item: typeof objects[number]) {
    return <li key={item.key}>
      <button type="button" className="atlas-home-card-row" aria-current={activeItem?.kind === item.document.kind && activeItem.id === item.document.id || undefined}
        draggable onDragStart={event => startTreeDrag(event, objectDragType, item.key)}
        onDoubleClick={() => openDocument(item.document, activePane, true)}
        onClick={event => {
          if (event.detail === 0 || ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch')) {
            openDocument(item.document, activePane, true)
          }
        }}>
        <StudyIcon name={item.icon} /><span>{item.name}</span>
        {item.document.kind !== 'wall' && item.icon !== 'hourglass' && <span className="atlas-home-card-mark"><StudyIcon name="card" /></span>}
      </button>
    </li>
  }

  function folderBranch(folder: HomeFolder) {
    const children = folders.filter(item => item.parentId === folder.id)
    const entries = objects.filter(item => folder.objects?.includes(item.key))
    return <li key={folder.id} className="atlas-home-folder-branch">
      <details onDragOver={allowTreeDrop} onDrop={event => {
        if (moveTreeItem(event, folder.id)) event.currentTarget.open = true
      }}>
        <summary draggable onDragStart={event => startTreeDrag(event, folderDragType, folder.id)}>
          <span className="atlas-home-folder-icon" style={{ color: folder.color ?? defaultFolderColor }}><StudyIcon name="folder" /></span>
          <span>{folder.name}</span>
        </summary>
        {children.length + entries.length > 0 && <ul className="atlas-home-tree-list">
          {children.map(folderBranch)}
          {entries.map(objectRow)}
        </ul>}
      </details>
      <button className="atlas-home-folder-options" type="button" aria-label={t('Настройки папки') + ' «' + folder.name + '»'}
        title={t('Настройки папки')} onClick={() => setFolderSettings(folder)}>⋯</button>
    </li>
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
    if (item.kind === 'lore') {
      const view = JSON.parse(item.id) as ReferenceView
      return t(atlasCardTypes.find(([type]) => type === view.type)?.[1] ?? 'Карточка')
    }
    return item.id === 'character:new' ? t('Новый персонаж') : ''
  }

  function renderPane(pane: WorkspacePane) {
    const item = currentPaneItem(pane)
    if (!item) return null
    const close = () => updatePane(pane.id, current => currentPaneItem(current)?.id === item.id
      ? removePaneTab(current, pane.activeTab) : current)
    let content
    if (item.kind === 'wall') {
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
                const card = records.find(item => item.id === key) ?? cards.find(item => 'card:' + item.id === key)
                if (card) return { ...card, summary: card.summary || t(cardTypeName(card.type)) }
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
              open: key => {
                const object = objects.find(item => item.key === key)
                if (object) openDocument(object.document, pane.id, true)
              },
            }}
            onActivate={() => setActivePane(pane.id)} onSplit={() => split(pane.id, 'right')}
            onOpenCharacter={(worldId, id) => {
              if (worldId !== referenceId || !reference?.characters?.some(item => item.id === id)) return false
              const tab = crypto.randomUUID()
              updatePane(pane.id, current => openPaneItem(current, { kind: 'page', id: 'character:' + id }, tab, true))
              return true
            }} />
        </div>
      </section>
    } else if (item.id.startsWith(timelinePrefix)) {
      content = <HomeTimeline id={item.id === newTimeline.id ? undefined : item.id.slice(timelinePrefix.length)}
        onOpen={id => {
          openDocument({ kind: 'page', id: timelinePrefix + id }, pane.id)
          setTreeOpen(true)
        }} onClose={close} />
    } else if (item.id === catalogDocument.id) {
      content = <AtlasHomeCatalog cards={[...cards, ...characterCards, ...records]} type={catalogType} query={catalogQuery}
        onType={setCatalogType} onQuery={setCatalogQuery} onOpen={id => openCard(id, pane.id, true)} />
    } else if (item.kind === 'lore') {
      const view = JSON.parse(item.id) as ReferenceView
      content = <HomeReference type={view.type} id={view.id} create={Boolean(view.createKey)}
        onSave={next => updateReference(next, view, pane.id)} onNavigate={hash => navigateReference(hash, pane.id)} />
    } else if (item.id.startsWith('character:') && reference) {
      const id = item.id.slice('character:'.length)
      content = <HomeCharacter timeline={reference} id={id} onSave={characters => saveCharacters(characters, id, pane)}
        onOpen={id => openCharacter(id, pane.id)} onClose={close} />
    } else {
      const card = cards.find(card => card.id === item.id)
      if (!card) return null
      content = <AtlasCardPage card={card} cards={[...cards, ...characterCards, ...records]}
        onOpen={id => openCard(id, pane.id)} onSave={next => setCards(saveAtlasCard(next))} />
    }
    return <Suspense key={pane.activeTab + '/' + item.id} fallback={<p role="status">{t('Открываю страницу…')}</p>}>{content}</Suspense>
  }

  return <main className="atlas-home" data-background={appearance.background} data-panel-style={appearance.panels}>
    <header className="atlas-home-bar">
      <h1><span className="atlas-home-star"><StudyIcon name="spark" /></span>{t('Атлас')}</h1>
      <small className="atlas-home-version" title={t('Текущая версия')}>{version}</small>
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
          <StudyIcon name="book" viewBox="1 1 22 22" />
        </button>
        <button type="button" popoverTarget="atlas-home-new-wall" aria-label={t('Создать стену')}
          onClick={() => setWallError('')}><StudyIcon name="desk" /></button>
        <button type="button" aria-label={t('Создать таймлайн')}
          onClick={() => openDocument(newTimeline, activePane, true)}><StudyIcon name="hourglass" /></button>
        <button type="button" aria-label={t('Открыть справочник')}
          onClick={() => openDocument(catalogDocument, activePane, true)}><StudyIcon name="library" /></button>
      </div>
      <section id="atlas-home-object-tree" aria-labelledby="atlas-home-tree-heading" hidden={!treeOpen}
        onDragOver={allowTreeDrop} onDrop={event => moveTreeItem(event)}>
        <h2 id="atlas-home-tree-heading">{t('Дерево объектов')}</h2>
        {folders.length || objects.length ? <ul className="atlas-home-tree-list">
          {folders.filter(folder => !folder.parentId).map(folderBranch)}
          {objects.filter(item => !groupedObjects.has(item.key)).map(objectRow)}
        </ul>
          : <p>{t('В дереве пока нет объектов.')}</p>}
        {treeError && <p role="alert">{t(treeError)}</p>}
      </section>
    </aside>
    {folderSettings && <HomeFolderSettings folder={folderSettings} folders={folders}
      onClose={() => setFolderSettings(null)}
      onSave={folder => setFolders(updateHomeFolders(current => saveHomeFolder(current, {
        ...folder, objects: current.find(item => item.id === folder.id)?.objects,
      })))}
      onDelete={() => setFolders(updateHomeFolders(current => deleteHomeFolder(current, folderSettings.id)))} />}
    <section id="atlas-home-card-types" popover="auto" aria-labelledby="atlas-home-card-types-heading">
      <header className="atlas-home-popover-header">
        <h2 id="atlas-home-card-types-heading">{t('Создать карточку')}</h2>
        <button type="button" className="atlas-home-popover-close" popoverTarget="atlas-home-card-types"
          popoverTargetAction="hide" aria-label={t('Закрыть')}>×</button>
      </header>
      <ul>{atlasCardTypes.map(([type, label]) => <li key={type}>
        <button type="button" disabled={!reference} onClick={event => {
          event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
          const addTab = activeItem?.id === catalogDocument.id
          if (type === 'character') openCharacter('new', activePane, addTab)
          else openReference({ type, createKey: crypto.randomUUID() }, activePane, addTab)
        }}>{t(label)}</button>
      </li>)}</ul>
      {!reference && <p role="alert">{t('Не удалось прочитать справочник.')}</p>}
    </section>
    <section className="atlas-home-workspace" aria-label={t('Рабочая область')}>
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
    <form id="atlas-home-new-wall" className="atlas-home-create-form" popover="auto" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const name = String(new FormData(form).get('name') ?? '').trim()
      try {
        const created = createWallProject(name)
        try {
          saveWallVaults(catalog => {
            const vault = catalog.vaults.find(item => item.id === homeWallVault)
            const updated = vault ? { ...vault, wallIds: [...vault.wallIds, created.id] }
              : { id: homeWallVault, name: 'Атлас', wallIds: [created.id], folders: [] }
            return { ...catalog, vaults: [...catalog.vaults.filter(item => item.id !== homeWallVault), updated] }
          })
        } catch (issue) {
          deleteWallProject(created)
          throw issue
        }
        setWalls(current => [...current, created])
        setTreeOpen(true)
        openDocument({ kind: 'wall', id: created.id })
        form.reset()
        form.hidePopover()
      } catch { setWallError(name ? 'Не удалось сохранить стену.' : 'Введите название стены.') }
    }}>
      <label>{t('Название стены')}<input name="name" required maxLength={120} autoFocus /></label>
      <button type="submit">{t('Создать стену')}</button>
      <button type="button" popoverTarget="atlas-home-new-wall" popoverTargetAction="hide">{t('Отмена')}</button>
      {wallError && <p role="alert">{t(wallError)}</p>}
    </form>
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
