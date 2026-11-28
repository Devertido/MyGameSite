import SiteNavigation from './SiteNavigation'
import App from './App'
import { version } from '../package.json'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { emptyStudy, parseStudy, removeStudyExamples, studyStorageKey, type Study } from './domain/study'
import { StudyLibrary } from './components/StudyLibrary'
import { StudyDesk } from './components/StudyDesk'
import { StudyIcon } from './components/StudyIcon'
import { CabinetLivingBook } from './components/CabinetLivingBook'
import './Cabinet.css'
import './Study.css'

export default function SiteEntry() {
  const settings = useRef<HTMLDialogElement>(null)
  const currentPage = () => window.location.hash === '#book' ? 'book' : window.location.hash === '#reader' ? 'reader' : window.location.hash === '#desk' ? 'desk' : /^#(?:reference|lore|items|locations)(?:\?|$)/.test(window.location.hash) ? 'reference' : 'cabinet'
  const [page, setPage] = useState(currentPage)
  useEffect(() => {
    const sync = () => setPage(currentPage())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const [loaded] = useState(() => {
    try {
      const json = localStorage.getItem(studyStorageKey)
      return { study: json ? removeStudyExamples(parseStudy(json)) : emptyStudy(), error: '', unreadable: false }
    } catch { return { study: emptyStudy(), error: 'Не удалось прочитать сохранённый кабинет. Исходные данные не перезаписаны.', unreadable: true } }
  })
  const [study, setStudy] = useState(loaded.study)
  const [storageError, setStorageError] = useState(loaded.error)
  function saveStudy(next: Study) {
    setStudy(next)
    if (loaded.unreadable) { setStorageError('Сохранение кабинета недоступно: исходные данные не удалось прочитать. Экспортируйте копию стола, чтобы сохранить текущую работу.'); return }
    try { localStorage.setItem(studyStorageKey, JSON.stringify(next)); setStorageError('') }
    catch { setStorageError('Не удалось сохранить изменения в браузере. Экспортируйте копию стола перед закрытием страницы.') }
  }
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
  return <main className={`cabinet-home study-page-${page}`} aria-label="Кабинет хранителя мира"
    style={{ '--study-wood-image': `url("${import.meta.env.BASE_URL}study/walnut.png")` } as CSSProperties}>
    <header className="cabinet-header">
      <nav aria-label="Пространства Атласа">
        <a className={page === 'cabinet' ? 'cabinet-nav-active' : ''} href="#cabinet" aria-current={page === 'cabinet' ? 'page' : undefined}>Кабинет</a>
        <a className={page === 'book' ? 'cabinet-nav-active' : ''} href="#book" aria-current={page === 'book' ? 'page' : undefined}>Библиотека</a>
        <a className={page === 'desk' ? 'cabinet-nav-active' : ''} href="#desk" aria-current={page === 'desk' ? 'page' : undefined}>Стол</a>
        <a className={page === 'reader' ? 'cabinet-nav-active' : ''} href="#reader" aria-current={page === 'reader' ? 'page' : undefined}>Книга</a>
        <a className={page === 'reference' ? 'cabinet-nav-active' : ''} href="#reference" aria-current={page === 'reference' ? 'page' : undefined}>Справочник</a>
      </nav>
      <div className="cabinet-brand"><StudyIcon name="castle" /><h1>Атлас</h1><p>— кабинет хранителя мира —</p></div>
      <div className="cabinet-tools"><span lang="en">Version {version}</span>
        <button type="button" aria-label="Настройки" title="Настройки" onClick={() => settings.current?.showModal()}><StudyIcon name="gear" /></button>
      </div>
    </header>
    {storageError && <p className="study-storage-error" role="alert">{storageError}</p>}
    {page === 'reference' ? <section className="study-reference"><App backupTools={null} english={false} page="lore" loreSection={new URLSearchParams(window.location.hash.split('?')[1]).get('section') ?? (window.location.hash.startsWith('#items') ? 'items' : window.location.hash.startsWith('#locations') ? 'locations' : undefined)} entryId={new URLSearchParams(window.location.hash.split('?')[1]).get('entry') ?? undefined} /></section> : <>
    {page === 'book' || page === 'reader' ? <StudyLibrary key={page} reading={page === 'reader'} study={study} onChange={saveStudy} archiveLink={archiveLink} /> : page === 'desk' ? <StudyDesk study={study} onChange={saveStudy} /> : <div className="cabinet-room">
      <CabinetLivingBook />
      <a className="cabinet-entry cabinet-entry-library" href="#book">
        <span className="cabinet-entry-icon"><StudyIcon name="book" /></span>
        <span><strong>Библиотека</strong><span>Собрание знаний о мире: народы,<br />земли, история, магия и многое другое.</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <a className="cabinet-entry cabinet-entry-book" href="#reader">
        <span className="cabinet-entry-icon"><StudyIcon name="book" /></span>
        <span><strong>Книга</strong><span>Главная книга мира:<br />собранное описание,<br />связанное в единое целое.</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <a className="cabinet-entry cabinet-entry-desk" href="#desk">
        <span className="cabinet-entry-icon"><StudyIcon name="desk" /></span>
        <span><strong>Рабочий стол</strong><span>Планы, заметки, карты и текущие<br />замыслы по развитию мира.</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
    </div>}
    </>}
    <a className="cabinet-archive" href={archiveLink('timeline')}><StudyIcon name="archive" /> Архив</a>
    <dialog className="home-settings-dialog cabinet-settings" ref={settings} aria-labelledby="cabinet-settings-title">
      <h2 id="cabinet-settings-title">Настройки</h2>
      <button type="button" onClick={() => settings.current?.close()}>Закрыть</button>
    </dialog>
  </main>
}

