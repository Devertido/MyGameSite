import { useState } from 'react'

export function StudySettings({ close }: { close: () => void }) {
  const [section, setSection] = useState('Оформление')
  const [scene, setScene] = useState(() => { try { return localStorage.getItem('arena-atlas:cabinet-landscape:v1') ?? 'world-portal' } catch { return 'world-portal' } })
  return <div className="atlas-settings-layout">
    <button className="atlas-settings-close" onClick={close} aria-label="Закрыть настройки">×</button>
    <aside><h2 id="cabinet-settings-title">Настройки</h2><p>Внешний вид, библиотека,<br />данные и звук Атласа.</p><nav>{['Оформление', 'Библиотека', 'Данные', 'Звук'].map((name, i) => <button key={name} aria-pressed={section === name} onClick={() => setSection(name)}><span>{['✥', '▥', '▤', '♫'][i]}</span>{name}<span>›</span></button>)}</nav></aside>
    <section><h2>{section}</h2>{section === 'Оформление' ? <><p>Настройте внешний вид Атласа под свой стиль работы.</p><hr /><h3>Пейзаж за окном</h3><div className="atlas-settings-themes">{[['world-portal', 'Долина замков'], ['constellation', 'Небесный мир']].map(([id, title]) => <button key={id} aria-pressed={scene === id} onClick={() => { setScene(id); try { localStorage.setItem('arena-atlas:cabinet-landscape:v1', id) } catch { /* Keep the current session usable. */ } window.dispatchEvent(new CustomEvent('atlas-landscape', { detail: id })) }}><img src={`${import.meta.env.BASE_URL}backgrounds/${id}.png`} alt="" /><strong>{title}</strong>{scene === id && <span className="atlas-theme-check">✓</span>}</button>)}</div><hr /><h3>Фон кабинета</h3><img className="atlas-settings-room" src={`${import.meta.env.BASE_URL}backgrounds/cabinet-room-wide.png`} alt="Кабинет библиотекаря" /><p>Кабинет хранителя мира</p></> : section === 'Библиотека' ? <><p>Ваши книги и заметки о мире.</p><a href="#book" onClick={close}>Открыть библиотеку →</a></> : section === 'Данные' ? <><p>Книги и рабочий стол сохраняются в этом браузере. Копию рабочего стола можно сохранить из меню стола.</p><a href="#desk" onClick={close}>Открыть рабочий стол →</a></> : <p>Настройки звука добавим следующим шагом.</p>}</section>
  </div>
}
