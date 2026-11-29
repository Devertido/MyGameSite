import { useEffect, useState } from 'react'
import App from '../App'
import { t } from '../i18n'
import { parseAtlasRoute, referenceHref } from '../domain/atlasRoute'
import { referenceGroup } from '../domain/referenceGroups'
import type { SavedTimeline } from '../data/timelineStorage'
import '../ReferenceMigration.css'

const sections = [
  ['timeline', 'Хроника мира', '⌛', 'Главные события, эпохи и судьбы мира в единой временной шкале.', 'timeline'],
  ['characters', 'Персонажи', '♟', 'Герои мира, их истории, характеристики и связи.', 'characters'],
  ['events', 'События', '✦', 'События и периоды истории, их участники, стороны и последствия.', 'timeline'],
  ['organizations', 'Организации', '⚑', 'Государства, фракции, союзы и организации вашего мира.', 'locations'],
  ['chronicles', 'Летописи', '▤', 'Статьи, легенды и записи о мире. Импорт заметок Obsidian и Markdown.', 'items'],
  ['surnames', 'Фамилии', '⚑', 'Родовые имена, их происхождение и влияние в мире.', 'surnames'],
  ['dynasties', 'Род', '♧', 'Знатные и древние роды, их ветви, традиции и союзы.', 'dynasties'],
  ['classes', 'Классы', '⚔', 'Пути занятий и ролей: от воинов и магов до редких призваний.', 'classes'],
  ['spells', 'Заклинания', '✧', 'Известные чары, школы магии, способности и принципы их действия.', 'spells'],
  ['cultures', 'Культуры и верования', '♜', 'Обычаи, ценности, боги и духовные учения народов мира.', 'cultures'],
  ['bestiary', 'Бестиарий и расы', '♞', 'Существа и народы мира: их особенности, происхождение и место в истории.', 'bestiary'],
  ['items', 'Предметы', '⚱', 'Важные вещи, артефакты и редкости с особыми свойствами.', 'items'],
  ['locations', 'Локации', '⌖', 'Города, страны, регионы и примечательные места мира.', 'locations'],
] as const

export function StudyReference({ worldId, onWorldChange = () => {}, worlds = [], worldError = '', english = false }: {
  worldId?: string; onWorldChange?: (id: string) => void; worlds?: SavedTimeline[]; worldError?: string; english?: boolean
}) {
  const [query, setQuery] = useState('')
  const [hash, setHash] = useState(window.location.hash)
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
    <aside className="atlas-reference-sidebar study-library-sidebar" style={{ backgroundImage: `linear-gradient(to bottom, #10251bf5 0%, #10251bf2 52%, #10251bc9 68%, #10251b33 84%, #10251b11 100%), url("${import.meta.env.BASE_URL}study/kingdoms.png")` }}>
      <h2>▥ {t('Справочник')}</h2><p>{t('Знания о вашем мире')}</p>
      <label className="reference-world-picker">{t('Мир')}
        <select value={worldId ?? ''} disabled={!worlds.length} onChange={event => onWorldChange(event.currentTarget.value)}>
          {!worlds.length && <option value="">{t('Нет сохранённых миров')}</option>}
          {worlds.map(world => <option key={world.id} value={world.id}>{world.id === 'independent-reference' ? t('Независимый справочник') : world.timeline.name}</option>)}
        </select>
      </label>
      {worldError && <p className="reference-world-error" role="alert">{worldError}</p>}
      <label className="study-search"><span className="sr-only">{t('Поиск раздела')}</span><input placeholder={t('⌕ Поиск по справочнику…')} value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
      {matching.map(([id, title, icon]) => <a className={selectedMenuSection === id ? 'active' : ''} aria-current={selectedMenuSection === id ? 'page' : undefined} key={id} href={referenceHref(id)}><span aria-hidden="true">{icon}</span>{t(title)}</a>)}
      <div className="study-sidebar-rule" /><div className="study-library-decoration" aria-hidden="true">✧<span>{t('Знания обретают форму')}</span>❧</div>
    </aside>
    <section className={`atlas-reference-paper${selected ? ' atlas-reference-open' : ''}${selected === 'timeline' ? ' atlas-world-chronicle' : ''}`}>
      <header className="study-parchment study-library-intro"><h1>{t(title)}</h1><p>{t(selected === 'timeline' || selected === 'events' || selected === 'organizations' || selected === 'chronicles' ? intro ?? '' : 'Систематизированный каталог знаний о мире: его народах, родах, культурах, верованиях, силах, существах, местах и вещах.')}</p></header>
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
