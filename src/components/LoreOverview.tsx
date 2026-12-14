import { useId, useState } from 'react'
import { loadWorldLibrary, restoreActiveWorld } from '../data/worldLibrary'
import { referenceHref, type AtlasSection } from '../domain/atlasRoute'
import type { ObsidianNote } from '../domain/obsidian'
import type { WallProject } from '../data/wallProjects'
import { defaultProject } from '../data/wallProjects'
import type { PaneItem } from '../domain/workspacePanes'
import { t } from '../i18n'
import { StudyIcon, type StudyIconName } from './StudyIcon'
import './LoreOverview.css'

const sections: { id: AtlasSection; title: string; icon: StudyIconName; art: string }[] = [
  { id: 'characters', title: 'Персонажи', icon: 'person', art: 'characters' },
  { id: 'locations', title: 'Локации и карты', icon: 'pin', art: 'locations' },
  { id: 'timeline', title: 'Хронология', icon: 'hourglass', art: 'timeline' },
]

const artwork = (name: string) => `${import.meta.env.BASE_URL}reference-art/${name}.png`

export function LoreOverview({ title, pages, walls, worldId, onWorldChange, onOpen, onGraph }: {
  title: string
  pages: ObsidianNote[]
  walls: WallProject[]
  worldId?: string
  onWorldChange: (world: string) => void
  onOpen: (item: PaneItem) => void
  onGraph: () => void
}) {
  const [query, setQuery] = useState('')
  const [entries] = useState(() => {
    try { return loadWorldLibrary().entries } catch { return [] }
  })
  const [worldError, setWorldError] = useState(false)
  const headingId = useId()
  const world = entries.find(item => item.id === worldId) ?? entries.find(item => item.id === restoreActiveWorld(entries))
  const needle = query.trim().normalize('NFC').toLocaleLowerCase()
  const items = [
    ...pages.map(page => ({ item: { kind: 'page', id: page.path } as const, title: page.title, body: page.body, icon: 'book' as const })),
    ...walls.map(wall => ({ item: { kind: 'wall', id: wall.id } as const,
      title: wall.id === defaultProject.id ? t(wall.name) : wall.name, body: '', icon: 'desk' as const })),
  ].filter(item => !needle || `${item.title}\n${item.body}`.normalize('NFC').toLocaleLowerCase().includes(needle))
  const destination = (section: AtlasSection | '') => referenceHref(section, { world: world?.id })

  return <section className="lore-overview" aria-label={t('Обзор лора')}>
    <div className="lore-hero">
      <img src={artwork('locations')} alt="" />
      <div className="lore-hero-content">
        <h1>{title}</h1>
        <a href={destination('')} target="_blank" rel="noreferrer"><StudyIcon name="library" />{t('Открыть справочник')}</a>
      </div>
    </div>
    <section className="lore-section" aria-labelledby={headingId + '-reference'}>
      <header>
        <h2 id={headingId + '-reference'}>{t('Справочник мира')}</h2>
        {entries.length > 0 && <label className="lore-world-select">{t('Мир справочника')}
          <select value={world?.id ?? ''} onChange={event => {
            setWorldError(false)
            try {
              onWorldChange(event.target.value)
            } catch { setWorldError(true) }
          }}>
            {entries.map(item => <option key={item.id} value={item.id}>{item.timeline.name}</option>)}
          </select>
        </label>}
      </header>
      {worldError && <p role="alert">{t('Не удалось сохранить проект.')}</p>}
      <div className="lore-reference-grid">
        {sections.map(section => <a key={section.id} href={destination(section.id)} target="_blank" rel="noreferrer">
          <img src={artwork(section.art)} alt="" loading="lazy" />
          <span><StudyIcon name={section.icon} />{t(section.title)}</span>
        </a>)}
      </div>
    </section>
    <section className="lore-section" aria-labelledby={headingId + '-materials'}>
      <header>
        <h2 id={headingId + '-materials'}>{t('Материалы проекта')}</h2>
        <div className="lore-actions">
          <button type="button" popoverTarget="wall-page-create"><StudyIcon name="pencil" />{t('Создать Markdown-страницу')}</button>
          <button type="button" onClick={onGraph}><StudyIcon name="tree" />{t('Граф связей')}</button>
        </div>
      </header>
      <label className="lore-search"><StudyIcon name="search" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label={t('Поиск по материалам проекта')} placeholder={t('Поиск по материалам проекта')} />
      </label>
      {items.length ? <ul className="lore-materials">
        {items.map(({ item, title: name, icon }) => <li key={item.kind + item.id}>
          <button type="button" onClick={() => onOpen(item)}><StudyIcon name={icon} /><span>{name}</span></button>
        </li>)}
      </ul> : <p className="lore-empty">{t(needle ? 'Ничего не найдено.' : 'В проекте пока нет заметок и стен.')}</p>}
    </section>
  </section>
}
