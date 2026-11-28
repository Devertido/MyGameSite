import SiteNavigation from './SiteNavigation'
import { version } from '../package.json'
import { useRef } from 'react'
import './Cabinet.css'

export default function SiteEntry() {
  const settings = useRef<HTMLDialogElement>(null)
  const url = new URL(window.location.href)
  const home = new URL(url)
  home.searchParams.delete('archive')
  home.hash = ''
  function archiveLink(hash: string) {
    const target = new URL(url)
    target.searchParams.set('archive', '1')
    target.hash = hash
    return target.href
  }
  if (url.searchParams.get('archive') === '1') return <>
    <SiteNavigation />
    <a className="site-entry-link" href={home.href}>На главную</a>
  </>
  return <main className="cabinet-home" aria-label="Кабинет хранителя мира">
    <header className="cabinet-header">
      <nav aria-label="Пространства Атласа">
        <a className="cabinet-nav-active" href={home.href} aria-current="page">Кабинет</a>
        <a href={archiveLink('chronicles')}>Книга</a>
        <button type="button" disabled title="Рабочий стол будет добавлен на следующем этапе">Стол</button>
      </nav>
      <div className="cabinet-brand"><span aria-hidden="true">♜</span><h1>Атлас</h1><p>кабинет хранителя мира</p></div>
      <div className="cabinet-tools"><span lang="en">Version {version}</span>
        <button type="button" aria-label="Настройки" title="Настройки" onClick={() => settings.current?.showModal()}>⚙</button>
      </div>
    </header>
    <div className="cabinet-room" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}backgrounds/cabinet-room.png")` }}>
      <a className="cabinet-entry cabinet-entry-library" href={archiveLink('lore')}>
        <span className="cabinet-entry-icon" aria-hidden="true">▤</span>
        <span><strong>Библиотека</strong><span>Собрание знаний о мире: народы,<br />земли, история, магия и многое другое.</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <a className="cabinet-entry cabinet-entry-book" href={archiveLink('chronicles')}>
        <span className="cabinet-entry-icon" aria-hidden="true">▣</span>
        <span><strong>Книга</strong><span>Главная книга мира:<br />собранное описание,<br />связанное в единое целое.</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <div className="cabinet-entry cabinet-entry-desk" aria-label="Рабочий стол — следующий этап">
        <span className="cabinet-entry-icon" aria-hidden="true">▱</span>
        <span><strong>Рабочий стол</strong><span>Планы, заметки, карты и текущие<br />замыслы по развитию мира.</span><small>Скоро</small></span>
      </div>
    </div>
    <a className="cabinet-archive" href={archiveLink('timeline')}><span aria-hidden="true">▱</span> Архив</a>
    <dialog className="home-settings-dialog cabinet-settings" ref={settings} aria-labelledby="cabinet-settings-title">
      <h2 id="cabinet-settings-title">Настройки</h2>
      <button type="button" onClick={() => settings.current?.close()}>Закрыть</button>
    </dialog>
  </main>
}

