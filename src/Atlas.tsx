import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { PageBoundary } from './components/PageBoundary'
import { Wall } from './components/Wall'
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
    document.title = `${title} — ${t(archive ? 'Архив' : 'Стена')}`
  }, [archive, language, largeText])

  if (archive) return <PageBoundary>
    <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
      <ArchivedAtlas {...settings} />
    </Suspense>
  </PageBoundary>

  return <Wall {...settings} />
}
