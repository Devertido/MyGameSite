import { lazy, Suspense, useState, type DragEvent } from 'react'
import { version } from '../../package.json'
import { archiveWorkspaceHash } from '../domain/atlasRoute'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { atlasCardTypes, readAtlasCards, saveAtlasCard, type AtlasCard } from '../domain/atlasCards'
import { AtlasCardPage } from './AtlasCardPage'
import type { WallSettingsProps } from './WallSettings'
import { createWallProject, deleteWallProject, listWallProjects } from '../data/wallProjects'
import { readWallVaults, saveWallVaults } from '../data/wallVaults'
import { readReference, writeReference } from '../data/referenceStorage'
import { withTimelineCharacters } from '../domain/timelineCharacters'
import type { TimelineCharacter } from '../domain/timeline'
import { HomeFolderSettings } from './HomeFolderSettings'
import { defaultFolderColor, deleteHomeFolder, moveHomeObject, readHomeFolders, saveHomeFolder, updateHomeFolders, type HomeFolder } from '../domain/homeFolders'
import './AtlasHome.css'

const archives = [
  { version: '0.1.158', name: 'Архивная стена', href: archiveWorkspaceHash, icon: 'desk' },
  { version: '0.1.143', name: 'Кабинет', href: '#cabinet', icon: 'library' },
] as const
const folderDragType = 'application/x-atlas-home-folder'
const objectDragType = 'application/x-atlas-home-object'
const homeWallVault = 'atlas-home'
const HomeWall = lazy(() => import('./Wall').then(module => ({ default: module.WallWorkspace })))
const HomeCharacter = lazy(() => import('./AtlasHomeCharacter').then(module => ({ default: module.AtlasHomeCharacter })))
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

function allowTreeDrop(event: DragEvent<HTMLElement>) {
  if (event.dataTransfer.types.some(type => type === folderDragType || type === objectDragType)) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }
}

function startTreeDrag(event: DragEvent<HTMLElement>, type: string, id: string) {
  event.dataTransfer.setData(type, id)
  event.dataTransfer.effectAllowed = 'move'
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
  const [activeCard, setActiveCard] = useState<string | null>(null)
  const [reference, setReference] = useState(() => {
    try { return readReference() } catch { return null }
  })
  const [characterId, setCharacterId] = useState<string | null>(null)
  const [walls, setWalls] = useState(() => {
    try {
      const ids = readWallVaults().vaults.find(vault => vault.id === homeWallVault)?.wallIds
      return ids ? listWallProjects().filter(wall => ids.includes(wall.id)) : []
    } catch { return [] }
  })
  const [activeWall, setActiveWall] = useState<string | null>(null)
  const [wallError, setWallError] = useState('')
  const [newCard, setNewCard] = useState<AtlasCard | null>(null)
  const card = newCard ?? cards.find(item => item.id === activeCard)
  const wall = walls.find(item => item.id === activeWall)
  const characterCards: AtlasCard[] = (reference?.characters ?? []).map(item => ({
    id: 'character:' + item.id, type: 'character',
    title: [item.name, item.surname].filter(Boolean).join(' '),
    summary: item.description, body: item.biography ?? '', aliases: [], embeds: [],
  }))

  function openCard(id: string) {
    if (id.startsWith('character:')) {
      openCharacter(id.slice('character:'.length))
      return
    }
    setCharacterId(null)
    setActiveWall(null)
    setNewCard(null)
    setActiveCard(id)
  }

  function openWall(id: string) {
    setCharacterId(null)
    setNewCard(null)
    setActiveCard(null)
    setActiveWall(id)
  }

  function openCharacter(id: string) {
    setActiveCard(null)
    setNewCard(null)
    setActiveWall(null)
    setCharacterId(id)
  }

  function saveCharacters(characters: TimelineCharacter[]) {
    const latest = readReference()
    if (JSON.stringify(latest.characters ?? []) !== JSON.stringify(reference?.characters ?? [])) {
      throw new Error(t('Список персонажей изменился. Заново откройте Атлас перед сохранением.'))
    }
    const next = withTimelineCharacters(latest, characters)
    writeReference(next)
    setReference(next)
    if (characterId === 'new') {
      const created = characters.at(-1)
      if (created) openCharacter(created.id)
      setTreeOpen(true)
    } else if (!characters.some(item => item.id === characterId)) setCharacterId(null)
  }

  const objects = [
    ...walls.map(item => ({ key: 'wall:' + item.id, name: item.name, icon: 'desk' as const,
      active: item.id === activeWall, open: () => openWall(item.id) })),
    ...cards.map(item => ({ key: 'card:' + item.id, name: item.title, icon: 'book' as const,
      active: item.id === activeCard, open: () => openCard(item.id) })),
    ...(reference?.characters ?? []).map(item => ({ key: 'character:' + item.id,
      name: [item.name, item.surname].filter(Boolean).join(' '), icon: 'person' as const,
      active: item.id === characterId, open: () => openCharacter(item.id) })),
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
      <button type="button" className="atlas-home-card-row" aria-current={item.active || undefined}
        draggable onDragStart={event => startTreeDrag(event, objectDragType, item.key)} onClick={item.open}>
        <StudyIcon name={item.icon} /><span>{item.name}</span>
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
          title={t(treeOpen ? 'Свернуть дерево объектов' : 'Развернуть дерево объектов')}
          aria-expanded={treeOpen} aria-controls="atlas-home-object-tree" onClick={() => setTreeOpen(open => !open)}>
          <svg viewBox="2 2 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4.5" width="18" height="15" rx="2" />
            <path d="M9 5v14" />
            <path className="atlas-home-tree-arrow" d="m13 9 3 3-3 3" />
          </svg>
        </button>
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
      </div>
      <div className="atlas-home-rail-panel" role="group" aria-label={t('Инструменты')}>
        <button type="button" popoverTarget="atlas-home-new-folder" aria-label={t('Создать папку')} title={t('Создать папку')}
          onClick={() => setFolderError('')}>
          <StudyIcon name="folderPlus" viewBox="2 3 20 20" />
        </button>
        <button type="button" popoverTarget="atlas-home-card-types" aria-label={t('Карточка')} title={t('Создать карточку')}>
          <StudyIcon name="book" viewBox="1 1 22 22" />
        </button>
        <button type="button" popoverTarget="atlas-home-new-wall" aria-label={t('Создать стену')} title={t('Создать стену')}
          onClick={() => setWallError('')}><StudyIcon name="desk" /></button>
      </div>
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
        <button type="button" disabled={type === 'character' && !reference} onClick={event => {
          event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
          if (type === 'character') {
            openCharacter('new')
            return
          }
          setCharacterId(null)
          setActiveWall(null)
          setNewCard({ id: crypto.randomUUID(), type, title: '', summary: '', body: '', embeds: [], aliases: [] })
        }}>{t(label)}</button>
      </li>)}</ul>
      {!reference && <p role="alert">{t('Не удалось прочитать справочник.')}</p>}
    </section>
    {reference && characterId && <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
      <HomeCharacter timeline={reference} id={characterId} onSave={saveCharacters} onOpen={openCharacter}
        onClose={() => setCharacterId(current => characterId === current ? null : current)} />
    </Suspense>}
    {card && <AtlasCardPage key={card.id} card={card} cards={[...cards, ...characterCards]} creating={!!newCard} onOpen={openCard}
      onClose={() => { setNewCard(null); setActiveCard(null) }}
      onSave={next => {
        setCards(saveAtlasCard(next))
        setTreeOpen(true)
        openCard(next.id)
      }} />}
    {wall && <section className="atlas-card-page atlas-wall atlas-home-wall" data-color-scheme={appearance.wallTheme}>
      <header>
        <h2>{wall.name}</h2>
        <select aria-label={t('Тема стены')} value={appearance.wallTheme} onChange={event =>
          changeAppearance({ ...appearance, wallTheme: event.currentTarget.value === 'dark' ? 'dark' : 'light' })}>
          <option value="light">{t('Светлая стена')}</option>
          <option value="dark">{t('Тёмная стена')}</option>
        </select>
        <button type="button" onClick={() => setActiveWall(null)}>{t('Закрыть')}</button>
      </header>
      {appearanceError && <p role="alert">{t('Не удалось сохранить настройку браузера. Она будет действовать до закрытия страницы.')}</p>}
      <div className="atlas-home-wall-canvas">
        <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
          <HomeWall key={wall.id} settings={settings} project={wall} active readOnly={false} showGrid onActivate={() => {}} />
        </Suspense>
      </div>
    </section>}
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
        openWall(created.id)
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
