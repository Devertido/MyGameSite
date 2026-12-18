import { useEffect, useState } from 'react'
import App from '../App'
import { t } from '../i18n'
import { parseAtlasRoute, referenceHref } from '../domain/atlasRoute'
import { referenceGroup } from '../domain/referenceGroups'
import type { SavedTimeline } from '../data/timelineStorage'
import { StudyIcon } from './StudyIcon'
import '../ReferenceMigration.css'

const sections = [
  ['timeline', 'Хроника мира', 'hourglass', 'Главные события, эпохи и судьбы мира в единой временной шкале.', 'timeline'],
  ['characters', 'Персонажи', 'person', 'Герои мира, их истории, характеристики и связи.', 'characters'],
  ['backgrounds', 'Предыстории', 'scroll', 'Прошлое героев, их навыки и снаряжение.', 'surnames'],
  ['events', 'События', 'calendar', 'События и периоды истории, их участники, стороны и последствия.', 'timeline'],
  ['organizations', 'Организации', 'flag', 'Государства, фракции, союзы и организации вашего мира.', 'locations'],
  ['chronicles', 'Летописи', 'scroll', 'Статьи, легенды и записи о мире. Импорт заметок Obsidian и Markdown.', 'items'],
  ['surnames', 'Фамилии', 'pencil', 'Родовые имена, их происхождение и влияние в мире.', 'surnames'],
  ['dynasties', 'Род', 'tree', 'Знатные и древние роды, их ветви, традиции и союзы.', 'dynasties'],
  ['classes', 'Классы', 'swords', 'Пути занятий и ролей: от воинов и магов до редких призваний.', 'classes'],
  ['spells', 'Заклинания', 'spark', 'Известные чары, школы магии, способности и принципы их действия.', 'spells'],
  ['cultures', 'Культуры и верования', 'temple', 'Обычаи, ценности, боги и духовные учения народов мира.', 'cultures'],
  ['bestiary', 'Бестиарий и расы', 'paw', 'Существа и народы мира: их особенности, происхождение и место в истории.', 'bestiary'],
  ['goods', 'Товары', 'gem', 'Товары для производства, экспорта и импорта.', 'items'],
  ['items', 'Предметы', 'gem', 'Важные вещи, артефакты и редкости с особыми свойствами.', 'items'],
  ['locations', 'Локации', 'pin', 'Города, страны, регионы и примечательные места мира.', 'locations'],
] as const

export function StudyReference({ worldId, onWorldChange = () => {}, worlds = [], worldError = '', english = false }: {
  worldId?: string; onWorldChange?: (id: string) => void; worlds?: SavedTimeline[]; worldError?: string; english?: boolean
}) {
  const [query, setQuery] = useState('')
  const [hash, setHash] = useState(window.location.hash)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const route = parseAtlasRoute(hash)
  const selected = route.section
  const selectedMenuSection = referenceGroup(selected)?.id ?? selected
  const title = selected === 'timeline' ? 'Хроника мира' : selected === 'events' ? 'События' : selected === 'organizations' ? 'Организации' : selected === 'chronicles' ? 'Летописи' : 'Справочник'
  const intro = sections.find(([id]) => id === selectedMenuSection)?.[3]
  const locale = english ? 'en' : 'ru'
  const matching = sections.filter(([id, title, , text]) => {
    const tabs = referenceGroup(id)?.sections.map(member => t(member.label)).join(' ') ?? ''
    return `${t(title)} ${t(text)} ${tabs}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))
  })
  const page = selected === 'timeline' || selected === 'characters' || selected === 'events' || selected === 'organizations' || selected === 'chronicles' ? selected : 'lore'

  return <div className={`atlas-reference-layout atlas-reference-library-style reference-section-${selected || 'all'}`}>
    <aside className="atlas-reference-sidebar study-library-sidebar">
      <h2><StudyIcon name="compass" />{t('Справочник')}</h2><p>{t('Знания о вашем мире')}</p>
      <label className="reference-world-picker">{t('Мир')}
        <select value={worldId ?? ''} disabled={!worlds.length} onChange={event => onWorldChange(event.currentTarget.value)}>
          {!worlds.length && <option value="">{t('Нет сохранённых миров')}</option>}
          {worlds.map(world => <option key={world.id} value={world.id}>{world.id === 'independent-reference' ? t('Независимый справочник') : world.timeline.name}</option>)}
        </select>
      </label>
      {worldError && <p className="reference-world-error" role="alert">{worldError}</p>}
      <label className="study-search reference-section-search"><span className="sr-only">{t('Поиск раздела')}</span><StudyIcon name="search" /><input placeholder={t('Поиск по справочнику…')} value={query} onChange={event => { setQuery(event.currentTarget.value); setMenuOpen(true) }} /></label>
      <button type="button" className="reference-menu-toggle" aria-expanded={menuOpen} aria-controls="reference-section-links" aria-label={t(menuOpen ? 'Закрыть разделы справочника' : 'Открыть разделы справочника')} onClick={() => setMenuOpen(open => !open)}><span>{t(sections.find(([id]) => id === selectedMenuSection)?.[1] ?? 'Разделы')}</span><StudyIcon name="chevron" /></button>
      <nav id="reference-section-links" className="reference-section-links" data-open={menuOpen} aria-label={t('Разделы справочника')}>
        {matching.map(([id, title, icon]) => <a className={selectedMenuSection === id ? 'active' : ''} aria-current={selectedMenuSection === id ? 'page' : undefined} key={id} href={referenceHref(id)} onClick={() => setMenuOpen(false)}><StudyIcon name={icon} /><span>{t(title)}</span></a>)}
      </nav>
      <div className="study-sidebar-rule" /><div className="reference-sidebar-seal" aria-hidden="true"><StudyIcon name="tree" /></div>
    </aside>
    <section className={`atlas-reference-paper${selected ? ' atlas-reference-open' : ''}${selected === 'timeline' ? ' atlas-world-chronicle' : ''}`}>
      <header className={`study-parchment study-library-intro${selected && selected !== 'timeline' ? ' reference-detail-heading' : ''}`}><h1>{t(title)}</h1><p>{t(selected === 'timeline' || selected === 'events' || selected === 'organizations' || selected === 'chronicles' ? intro ?? '' : 'Систематизированный каталог знаний о мире: его народах, родах, культурах, верованиях, силах, существах, местах и вещах.')}</p></header>
      {selected ? <App key={JSON.stringify([worldId, route, english])} page={page}
        worldId={worldId} onWorldChange={onWorldChange} characterId={route.characterId} organizationId={route.organizationId}
        eventId={route.eventId} eventYear={route.eventYear} familyOpen={route.familyOpen} loreSection={selected}
        chronicle={selected === 'timeline'} entryId={route.entryId} /> : <>
        <label className="atlas-reference-search">⌕<input aria-label={t('Поиск раздела справочника')} placeholder={t('Поиск по справочнику…')} value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
        <nav className="atlas-reference-tabs">{sections.map(([id, title]) => <a key={id} href={referenceHref(id)}>{t(title)}</a>)}</nav>
        <div className="atlas-reference-cards">{matching.map(([id, title, , text, art]) => <a key={id} href={referenceHref(id)}><div className="atlas-reference-art" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}reference-art/${art}.png")` }} /><h2>{t(title)}</h2><p>{t(text)}</p></a>)}</div>
      </>}
    </section>
  </div>
}
