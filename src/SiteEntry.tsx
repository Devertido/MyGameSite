import { version } from '../package.json'
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { emptyStudy, parseStudy, removeStudyExamples, studyStorageKey, type Study } from './domain/study'
import { StudyIcon } from './components/StudyIcon'
import { CabinetLivingBook } from './components/CabinetLivingBook'
import { PageBoundary } from './components/PageBoundary'
import { activeWorldKey, loadWorldLibrary, restoreActiveWorld, worldLibraryEvent } from './data/worldLibrary'
import { parseAtlasRoute, referenceHref, resolveRouteWorld } from './domain/atlasRoute'
import { useInterfacePreferences } from './data/uiPreferences'
import { StudyChangedError, writeStudySnapshot } from './data/studyStorage'
import { setInterfaceLanguage, t } from './i18n'
// Keep the material/style cascade stable as page code loads independently.
import './AtlasArticles.css'
import './Organizations.css'
import './components/CharacterNameField.css'
import './MagicReference.css'
import './AtlasEntries.css'
import './ReferenceMigration.css'
import './NameLibrary.css'
import './ArchiveSettings.css'
import './AtlasSettings.css'
import './AtlasLibrary.css'
import './AtlasDesk.css'
import './WorldBackup.css'
import './Cabinet.css'
import './Study.css'
import './AgedPages.css'
import './Items.css'
import './Chronicle.css'
import './AtlasFoundation.css'
import './AtlasMaps.css'
import './AtlasShell.css'

const StudyReference = lazy(() => import('./components/StudyReference').then(module => ({ default: module.StudyReference })))
const StudyLibrary = lazy(() => import('./components/StudyLibrary').then(module => ({ default: module.StudyLibrary })))
const StudyDesk = lazy(() => import('./components/StudyDesk').then(module => ({ default: module.StudyDesk })))
const StudySettings = lazy(() => import('./components/StudySettings').then(module => ({ default: module.StudySettings })))
const WorldBackupTools = lazy(() => import('./components/WorldBackupTools').then(module => ({ default: module.WorldBackupTools })))
const AtlasBackupTools = lazy(() => import('./components/AtlasBackupTools').then(module => ({ default: module.AtlasBackupTools })))

function LoadingPage() {
  return <section className="study-parchment atlas-loading-state" role="status">{t('Открываю страницу…')}</section>
}

function readWorldCatalog() {
  try {
    const result = loadWorldLibrary()
    return { ...result, error: result.skipped ? `Не удалось прочитать записей миров: ${result.skipped}. Исходные данные не изменены.` : '' }
  } catch { return { entries: [], skipped: 0, error: 'Не удалось открыть миры из хранилища браузера.' } }
}

export default function SiteEntry() {
  const settings = useRef<HTMLDialogElement>(null)
  const [settingsOpened, setSettingsOpened] = useState(false)
  const [route, setRoute] = useState(() => parseAtlasRoute(window.location.hash))
  const page = route.page
  const { preferences, setPreference, error: preferenceError } = useInterfacePreferences()
  setInterfaceLanguage(preferences.language)
  const [animationTarget, setAnimationTarget] = useState<HTMLDivElement | null>(null)
  const [catalog, setCatalog] = useState(readWorldCatalog)
  const [worldId, setWorldId] = useState(() => {
    const requested = parseAtlasRoute(window.location.hash).worldId
    const initial = requested && catalog.entries.some(entry => entry.id === requested) ? requested : restoreActiveWorld(catalog.entries)
    return resolveRouteWorld(parseAtlasRoute(window.location.hash), catalog.entries, initial)
  })
  const [worldSelectionError, setWorldSelectionError] = useState(() => route.worldId && !catalog.entries.some(entry => entry.id === route.worldId) ? t('Мир из ссылки не найден. Выберите доступный мир.') : '')

  function refreshWorlds() {
    const next = readWorldCatalog()
    setCatalog(next)
    setWorldId(current => next.entries.some(entry => entry.id === current) ? current : restoreActiveWorld(next.entries))
  }
  function chooseWorld(id: string) {
    const next = readWorldCatalog()
    setCatalog(next)
    if (!next.entries.some(entry => entry.id === id)) { setWorldSelectionError(t('Выбранный мир недоступен.')); return }
    setWorldId(id)
    setWorldSelectionError('')
    try { localStorage.setItem(activeWorldKey, id) } catch { setWorldSelectionError(t('Выбор мира действует до закрытия страницы.')) }
    const current = parseAtlasRoute(window.location.hash)
    if (id !== worldId && current.page === 'reference') window.location.hash = referenceHref(current.section, { world: id })
  }
  useEffect(() => {
    const sync = () => {
      const nextRoute = parseAtlasRoute(window.location.hash)
      setRoute(nextRoute)
      const next = readWorldCatalog()
      if (nextRoute.worldId && !next.entries.some(entry => entry.id === nextRoute.worldId)) { setWorldSelectionError(t('Мир из ссылки не найден. Выберите доступный мир.')); return }
      const target = resolveRouteWorld(nextRoute, next.entries, worldId)
      setWorldSelectionError('')
      if (target === worldId) return
      setCatalog(next); setWorldId(target)
      try { localStorage.setItem(activeWorldKey, target) } catch { /* Keep navigation working in this session. */ }
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [worldId])
  useEffect(() => {
    const refresh = () => {
      const next = readWorldCatalog()
      setCatalog(next)
      setWorldId(current => next.entries.some(entry => entry.id === current) ? current : restoreActiveWorld(next.entries))
    }
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith('arena-atlas:timeline:') || event.key === 'arena-atlas:reference:v1') refresh()
    }
    window.addEventListener(worldLibraryEvent, refresh)
    window.addEventListener('storage', storage)
    return () => { window.removeEventListener(worldLibraryEvent, refresh); window.removeEventListener('storage', storage) }
  }, [])
  useEffect(() => {
    document.documentElement.lang = preferences.language
    document.title = preferences.language === 'en' ? 'Arena Atlas' : 'Атлас Арены'
    document.documentElement.classList.toggle('atlas-large-text', preferences.largeText)
  }, [preferences.language, preferences.largeText])
  useEffect(() => {
    const legacy = new URL(window.location.href)
    if (legacy.searchParams.has('archive')) {
      legacy.searchParams.delete('archive')
      window.history.replaceState(null, '', legacy)
    }
  }, [])
  const [loaded] = useState(() => {
    try {
      const json = localStorage.getItem(studyStorageKey)
      return { study: json ? removeStudyExamples(parseStudy(json)) : emptyStudy(), snapshot: json, error: '', unreadable: false }
    } catch { return { study: emptyStudy(), snapshot: null, error: 'Не удалось прочитать сохранённый кабинет. Исходные данные не перезаписаны.', unreadable: true } }
  })
  const [study, setStudy] = useState(loaded.study)
  const studySnapshot = useRef(loaded.snapshot)
  const [storageError, setStorageError] = useState(loaded.error)
  function saveStudy(next: Study) {
    setStudy(next)
    if (loaded.unreadable) { setStorageError('Сохранение кабинета недоступно: исходные данные не удалось прочитать. Экспортируйте копию стола, чтобы сохранить текущую работу.'); return }
    try { studySnapshot.current = writeStudySnapshot(next, studySnapshot.current); setStorageError('') }
    catch (error) { setStorageError(error instanceof StudyChangedError
      ? error.message + ' ' + t('Текущие правки не сохранены. Сохраните копию перед обновлением страницы.')
      : 'Не удалось сохранить изменения в браузере. Экспортируйте копию стола перед закрытием страницы.') }
  }
  const displayedWorldError = t(worldSelectionError) || (catalog.skipped
    ? `${t('Не удалось прочитать записей миров:')} ${catalog.skipped}. ${t('Исходные данные не изменены.')}`
    : t(catalog.error))
  return <main className={`cabinet-home study-page-${page}`} aria-label={t('Кабинет хранителя мира')}
    style={{ '--study-wood-image': `url("${import.meta.env.BASE_URL}study/walnut-4k.png")` } as CSSProperties}>
    <header className="cabinet-header">
      <nav aria-label={t('Пространства Атласа')}>
        <a className={page === 'cabinet' ? 'cabinet-nav-active' : ''} href="#cabinet" aria-current={page === 'cabinet' ? 'page' : undefined}><StudyIcon name="home" /><span>{t('Кабинет')}</span></a>
        <a className={page === 'book' ? 'cabinet-nav-active' : ''} href="#book" aria-current={page === 'book' ? 'page' : undefined}><StudyIcon name="library" /><span>{t('Библиотека')}</span></a>
        <a className={page === 'desk' ? 'cabinet-nav-active' : ''} href="#desk" aria-current={page === 'desk' ? 'page' : undefined}><StudyIcon name="desk" /><span>{t('Стол')}</span></a>
        <a className={page === 'reader' ? 'cabinet-nav-active' : ''} href="#reader" aria-current={page === 'reader' ? 'page' : undefined}><StudyIcon name="book" /><span>{t('Книга')}</span></a>
        <a className={page === 'reference' ? 'cabinet-nav-active' : ''} href="#reference" aria-current={page === 'reference' ? 'page' : undefined}><StudyIcon name="compass" /><span>{t('Справочник')}</span></a>
      </nav>
      <div className="cabinet-brand"><StudyIcon name="tree" /><h1>{t('Атлас')}</h1><p>{t('— кабинет хранителя мира —')}</p></div>
      <div className="cabinet-tools"><span lang="en">Version {version}</span>
        <button type="button" aria-label={t('Настройки')} title={t('Настройки')} onClick={() => { setSettingsOpened(true); settings.current?.showModal() }}><StudyIcon name="gear" /></button>
      </div>
    </header>
    {storageError && <p className="study-storage-error" role="alert">{t(storageError)}</p>}
    <PageBoundary key={page}><Suspense fallback={<LoadingPage />}>
    {page === 'reference' ? <StudyReference worldId={worldId} onWorldChange={chooseWorld} worlds={catalog.entries} worldError={displayedWorldError} english={preferences.language === 'en'} /> : <>
    {page === 'book' || page === 'reader' ? <StudyLibrary key={`${page}:${preferences.language}`} reading={page === 'reader'} study={study} onChange={saveStudy} worlds={catalog.entries} worldId={worldId} onWorldChange={chooseWorld} worldError={displayedWorldError} /> : page === 'desk' ? <StudyDesk study={study} onChange={saveStudy} /> : <div className="cabinet-room">
      <CabinetLivingBook />
      <a className="cabinet-entry cabinet-entry-library" href="#book">
        <span className="cabinet-entry-icon"><StudyIcon name="book" /></span>
        <span><strong>{t('Библиотека')}</strong><span>{t('Собрание знаний о мире: народы, земли, история, магия и многое другое.')}</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <a className="cabinet-entry cabinet-entry-book" href="#reader">
        <span className="cabinet-entry-icon"><StudyIcon name="book" /></span>
        <span><strong>{t('Книга')}</strong><span>{t('Главная книга мира: собранное описание, связанное в единое целое.')}</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
      <a className="cabinet-entry cabinet-entry-desk" href="#desk">
        <span className="cabinet-entry-icon"><StudyIcon name="desk" /></span>
        <span><strong>{t('Рабочий стол')}</strong><span>{t('Планы, заметки, карты и текущие замыслы по развитию мира.')}</span></span>
        <span className="cabinet-entry-arrow" aria-hidden="true">›</span>
      </a>
    </div>}
    </>}
    </Suspense></PageBoundary>
    <div className="atlas-music-animation" ref={setAnimationTarget} />
    <dialog className="home-settings-dialog cabinet-settings" ref={settings} aria-labelledby="cabinet-settings-title">
      {settingsOpened && <PageBoundary><Suspense fallback={<LoadingPage />}>
        <StudySettings close={() => settings.current?.close()} preferences={preferences} setPreference={setPreference} preferenceError={preferenceError} animationTarget={animationTarget}
          dataTools={<Suspense fallback={<LoadingPage />}><AtlasBackupTools /><hr /><section><h3>{t('Копии отдельных миров')}</h3><WorldBackupTools entries={catalog.entries} selectedId={worldId} refresh={refreshWorlds} onImported={chooseWorld} /></section></Suspense>} />
      </Suspense></PageBoundary>}
    </dialog>
  </main>
}
