import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { version } from '../package.json'
import { PageBoundary } from './components/PageBoundary'
import { StudyIcon } from './components/StudyIcon'
import { useInterfacePreferences } from './data/uiPreferences'
import { isArchiveRoute } from './domain/atlasRoute'
import { setInterfaceLanguage, t } from './i18n'

const ArchivedAtlas = lazy(() => import('./SiteEntry'))

function subscribeToRoute(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function inArchive() {
  return isArchiveRoute(globalThis.location?.hash ?? '')
}

export default function Atlas() {
  const archive = useSyncExternalStore(subscribeToRoute, inArchive, inArchive)
  const settings = useInterfacePreferences()
  const { language, largeText } = settings.preferences
  setInterfaceLanguage(language)

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.classList.toggle('atlas-large-text', largeText)
    const title = language === 'en' ? 'Arena Atlas' : 'Атлас Арены'
    document.title = archive ? `${title} — ${t('Архив')}` : title
  }, [archive, language, largeText])

  if (archive) return <PageBoundary>
    <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
      <ArchivedAtlas {...settings} />
    </Suspense>
  </PageBoundary>

  return <main className="blank-home" aria-label={t('Атлас')}>
    <button type="button" className="home-settings-button" popoverTarget="home-settings"
      aria-label={t('Настройки')} title={t('Настройки')}>
      <StudyIcon name="gear" />
    </button>
    <nav id="home-settings" className="home-settings-menu" popover="auto" aria-label={t('Настройки')}>
      <header><strong>{t('Настройки')}</strong><small>{version}</small></header>
      <a href="#cabinet">
        <StudyIcon name="archive" />
        <span>{t('Архив')}<small>{t('Старая версия Атласа')}</small></span>
        <StudyIcon name="chevron" />
      </a>
    </nav>
  </main>
}
