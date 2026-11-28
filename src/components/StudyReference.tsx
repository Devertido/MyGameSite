import { useEffect, useState } from 'react'
import App from '../App'

const sections = [
  ['timeline', 'Хроника мира', '⌛', 'Главные события, эпохи и судьбы мира в единой временной шкале.', 'history'],
  ['characters', 'Персонажи', '♟', 'Герои мира, их истории, характеристики и связи.', 'notes'],
  ['surnames', 'Фамилии', '⚑', 'Родовые имена, их происхождение и влияние в мире.', 'history'],
  ['races', 'Расы', '♟', 'Народы мира: их особенности, культура и место в истории.', 'notes'],
  ['dynasties', 'Род', '♧', 'Знатные и древние роды, их ветви, традиции и союзы.', 'notes'],
  ['classes', 'Классы', '⚔', 'Пути занятий и ролей: от воинов и магов до редких призваний.', 'kingdoms'],
  ['spells', 'Заклинания', '✧', 'Известные чары, школы магии и принципы их действия.', 'notes'],
  ['cultures', 'Культуры', '♜', 'Уклад, обычаи и ценности народов разных земель.', 'kingdoms'],
  ['faiths', 'Верования', '☼', 'Боги, духовные учения и культы, определяющие мировоззрение.', 'history'],
  ['bestiary', 'Бестиарий', '♞', 'Существа мира: от привычных зверей до легендарных созданий.', 'bestiary'],
  ['items', 'Предметы', '⚱', 'Важные вещи, артефакты и редкости с особыми свойствами.', 'notes'],
  ['locations', 'Локации', '⌖', 'Города, страны, регионы и примечательные места мира.', 'kingdoms'],
  ['abilities', 'Способности', '✥', 'Врождённые таланты, приобретённые умения и особые силы.', 'bestiary'],
]

export function StudyReference() {
  const [query, setQuery] = useState('')
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => { const sync = () => setHash(window.location.hash); window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync) }, [])
  const params = new URLSearchParams(hash.split('?')[1])
  const path = hash.slice(1).split('?')[0]
  const selected = params.get('section') ?? (['items', 'locations', 'characters', 'events', 'organizations'].includes(path) ? path : '')
  return <div className={`atlas-reference-layout atlas-reference-library-style reference-section-${selected || 'all'}`}>
    <aside className="atlas-reference-sidebar study-library-sidebar" style={{ backgroundImage: `linear-gradient(to bottom, #10251bf5 0%, #10251bf2 52%, #10251bc9 68%, #10251b33 84%, #10251b11 100%), url("${import.meta.env.BASE_URL}study/kingdoms.png")` }}><h2>▥ Справочник</h2><p>Знания о вашем мире</p><label className="study-search"><span className="sr-only">Поиск раздела</span><input placeholder="⌕ Поиск по справочнику…" value={query} onChange={event => setQuery(event.target.value)} /></label><a className={!selected ? 'active' : ''} href="#reference">▤ Все разделы</a>{sections.filter(([, title]) => title.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).map(([id, title, icon]) => <a className={selected === id ? 'active' : ''} key={id} href={`#reference?section=${id}`}><span>{icon}</span>{title}</a>)}<div className="study-sidebar-rule" /><div className="study-library-decoration" aria-hidden="true">✧<span>Знания обретают форму</span>❧</div></aside>
    <section className={`atlas-reference-paper${selected ? ' atlas-reference-open' : ''}${selected === 'timeline' ? ' atlas-world-chronicle' : ''}`}><header className="study-parchment study-library-intro"><h1>{selected === 'timeline' ? 'Хроника мира' : 'Справочник'}</h1><p>{selected === 'timeline' ? 'Главные события, эпохи и судьбы мира в единой временной шкале.' : 'Систематизированный каталог знаний о мире: его народах, родах, культурах, верованиях, силах, существах, местах и вещах.'}</p></header>
    {selected ? <><a className="atlas-reference-back" href="#reference">‹ Все разделы</a><App key={selected} backupTools={null} english={false} page={selected === 'timeline' ? 'timeline' : selected === 'characters' ? 'characters' : selected === 'events' ? 'events' : selected === 'organizations' ? 'organizations' : 'lore'} independentReference={selected !== 'timeline'} characterId={params.get('character') ?? undefined} familyOpen={params.get('family') === '1'} loreSection={selected} chronicle={selected === 'timeline'} entryId={params.get('entry') ?? undefined} /></> : <><label className="atlas-reference-search">⌕<input aria-label="Поиск раздела справочника" placeholder="Поиск по справочнику…" value={query} onChange={e => setQuery(e.target.value)} /></label><nav className="atlas-reference-tabs">{sections.map(([id, title]) => <a key={id} href={`#reference?section=${id}`}>{title}</a>)}</nav><div className="atlas-reference-cards">{sections.filter(([, title, , text]) => `${title} ${text}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).map(([id, title, , text]) => <a key={id} href={`#reference?section=${id}`}><div className="atlas-reference-art" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}reference-art/${id}.png")` }}></div><h2>{title}</h2><p>{text}</p></a>)}</div></>}
    </section>
  </div>
}




