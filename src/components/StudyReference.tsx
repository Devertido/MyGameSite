import { useEffect, useState } from 'react'
import App from '../App'

const sections = [
  ['timeline', 'Хроника мира', '⌛', 'Главные события, эпохи и судьбы мира в единой временной шкале.', 'history'],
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
  const selected = params.get('section') ?? (window.location.hash.startsWith('#items') ? 'items' : window.location.hash.startsWith('#locations') ? 'locations' : '')
  return <div className="atlas-reference-layout">
    <aside className="atlas-reference-sidebar"><div className="atlas-reference-compass" aria-hidden="true">✥</div><a className={!selected ? 'active' : ''} href="#reference">▤ Справочник</a>{sections.map(([id, title, icon]) => <a className={selected === id ? 'active' : ''} key={id} href={`#reference?section=${id}`}><span>{icon}</span>{title}</a>)}</aside>
    <section className={`atlas-reference-paper${selected === 'timeline' ? ' atlas-world-chronicle' : ''}`}><header><h1>{selected === 'timeline' ? 'Хроника мира' : 'Справочник'}</h1><p>{selected === 'timeline' ? 'Главные события, эпохи и судьбы мира в единой временной шкале.' : 'Систематизированный каталог знаний о мире: его народах, родах, культурах, верованиях, силах, существах, местах и вещах. Здесь собраны ключевые элементы вашей вселенной.'}</p></header>
    {selected ? <><a className="atlas-reference-back" href="#reference">‹ Все разделы</a><App key={selected} backupTools={null} english={false} page={selected === 'timeline' ? 'timeline' : 'lore'} loreSection={selected} chronicle={selected === 'timeline'} entryId={params.get('entry') ?? undefined} /></> : <><label className="atlas-reference-search">⌕<input aria-label="Поиск раздела справочника" placeholder="Поиск по справочнику…" value={query} onChange={e => setQuery(e.target.value)} /></label><nav className="atlas-reference-tabs">{sections.map(([id, title]) => <a key={id} href={`#reference?section=${id}`}>{title}</a>)}</nav><div className="atlas-reference-cards">{sections.filter(([, title, , text]) => `${title} ${text}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).map(([id, title, icon, text, art]) => <a key={id} href={`#reference?section=${id}`}><div className="atlas-reference-art" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}study/${art}.png")` }}><span>{icon}</span></div><h2>{title}</h2><p>{text}</p></a>)}</div></>}
    </section>
  </div>
}

