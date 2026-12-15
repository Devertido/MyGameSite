import { useState } from 'react'
import { version } from '../../package.json'
import { archiveWorkspaceHash } from '../domain/atlasRoute'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { atlasCardTypes, readAtlasCards, saveAtlasCard, type AtlasCard } from '../domain/atlasCards'
import { AtlasCardPage } from './AtlasCardPage'
import './AtlasHome.css'

const archives = [
  { version: '0.1.158', name: 'Архивная стена', href: archiveWorkspaceHash, icon: 'desk' },
  { version: '0.1.143', name: 'Кабинет', href: '#cabinet', icon: 'library' },
] as const
const foldersKey = 'arena-atlas:home:folders:v1'
type HomeFolder = { id: string; name: string }

function readFolders(): HomeFolder[] {
  const folders: unknown = JSON.parse(localStorage.getItem(foldersKey) ?? '[]')
  if (!Array.isArray(folders) || !folders.every(folder => folder && typeof folder.id === 'string' && typeof folder.name === 'string')) {
    throw new Error('Invalid Atlas folder list')
  }
  return folders
}

export function AtlasHome() {
  const [treeOpen, setTreeOpen] = useState(false)
  const [folders, setFolders] = useState(() => {
    try { return readFolders() } catch { return [] }
  })
  const [folderError, setFolderError] = useState('')
  const [cards, setCards] = useState(() => {
    try { return readAtlasCards() } catch { return [] }
  })
  const [activeCard, setActiveCard] = useState<string | null>(null)
  const [newCard, setNewCard] = useState<AtlasCard | null>(null)
  const card = newCard ?? cards.find(item => item.id === activeCard)

  function openCard(id: string) {
    setNewCard(null)
    setActiveCard(id)
  }

  return <main className="atlas-home">
    <header className="atlas-home-bar">
      <h1><StudyIcon name="spark" />{t('Атлас Арены')}</h1>
      <button type="button" className="atlas-home-settings" popoverTarget="atlas-home-versions"
        aria-label={t('Настройки')} title={t('Настройки')}>
        <StudyIcon name="gear" />
      </button>
    </header>
    <aside className="atlas-home-rail" aria-label={t('Боковая панель')}>
      <div className="atlas-home-rail-panel">
        <button type="button" className="atlas-home-tree-toggle"
          aria-label={t(treeOpen ? 'Свернуть дерево объектов' : 'Развернуть дерево объектов')}
          title={t(treeOpen ? 'Свернуть дерево объектов' : 'Развернуть дерево объектов')}
          aria-expanded={treeOpen} aria-controls="atlas-home-object-tree" onClick={() => setTreeOpen(open => !open)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4.5" width="18" height="15" rx="2" />
            <path d="M9 5v14" />
            <path className="atlas-home-tree-arrow" d="m13 9 3 3-3 3" />
          </svg>
        </button>
        <section id="atlas-home-object-tree" aria-labelledby="atlas-home-tree-heading" hidden={!treeOpen}>
          <h2 id="atlas-home-tree-heading">{t('Дерево объектов')}</h2>
          {folders.length || cards.length ? <ul className="atlas-home-tree-list">{folders.map(folder =>
            <li key={folder.id}><StudyIcon name="folder" /><span>{folder.name}</span></li>
          )}{cards.map(item => <li key={item.id}>
            <button type="button" className="atlas-home-card-row" aria-current={item.id === activeCard || undefined} onClick={() => openCard(item.id)}>
              <StudyIcon name="book" /><span>{item.title}</span>
            </button>
          </li>)}</ul>
            : <p>{t('В дереве пока нет объектов.')}</p>}
        </section>
      </div>
      <div className="atlas-home-rail-panel" role="group" aria-label={t('Инструменты')}>
        <button type="button" popoverTarget="atlas-home-new-folder" aria-label={t('Создать папку')} title={t('Создать папку')}
          onClick={() => setFolderError('')}>
          <StudyIcon name="folderPlus" />
        </button>
        <button type="button" popoverTarget="atlas-home-card-types" aria-label={t('Карточка')} title={t('Создать карточку')}>
          <StudyIcon name="book" />
        </button>
      </div>
    </aside>
    <section id="atlas-home-card-types" popover="auto" aria-labelledby="atlas-home-card-types-heading">
      <h2 id="atlas-home-card-types-heading">{t('Создать карточку')}</h2>
      <ul>{atlasCardTypes.map(([type, label]) => <li key={type}>
        <button type="button" onClick={event => {
          event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
          setNewCard({ id: crypto.randomUUID(), type, title: '', summary: '', body: '', embeds: [], aliases: [] })
        }}>{t(label)}</button>
      </li>)}</ul>
    </section>
    {card && <AtlasCardPage key={card.id} card={card} cards={cards} creating={!!newCard} onOpen={openCard}
      onClose={() => { setNewCard(null); setActiveCard(null) }}
      onSave={next => {
        setCards(saveAtlasCard(next))
        setTreeOpen(true)
        openCard(next.id)
      }} />}
    <form id="atlas-home-new-folder" popover="auto" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const name = String(new FormData(form).get('name') ?? '').trim()
      if (!name) {
        setFolderError('Введите название папки.')
        return
      }
      try {
        const next = [...readFolders(), { id: crypto.randomUUID(), name }]
        localStorage.setItem(foldersKey, JSON.stringify(next))
        setFolders(next)
        setTreeOpen(true)
        setFolderError('')
        form.reset()
        form.hidePopover()
      } catch { setFolderError('Не удалось сохранить папки.') }
    }}>
      <label>{t('Название папки')}<input name="name" required maxLength={120} autoFocus /></label>
      <button type="submit">{t('Создать папку')}</button>
      {folderError && <p role="alert">{t(folderError)}</p>}
    </form>
    <nav id="atlas-home-versions" popover="auto" aria-labelledby="atlas-home-versions-heading">
      <header>
        <h2 id="atlas-home-versions-heading">{t('Прошлые версии')}</h2>
        <small>{t('Текущая версия')} {version}</small>
      </header>
      <ul>
        {archives.map(archive => <li key={archive.version}>
          <a href={archive.href}>
            <StudyIcon name={archive.icon} />
            <span>{t(archive.name)}</span>
            <small>{archive.version}</small>
          </a>
        </li>)}
      </ul>
    </nav>
  </main>
}
