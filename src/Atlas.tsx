import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { PageBoundary } from './components/PageBoundary'
import { AtlasHome } from './components/AtlasHome'
import { useInterfacePreferences } from './data/uiPreferences'
import { archiveWorkspaceHash, isArchiveRoute } from './domain/atlasRoute'
import { setInterfaceLanguage, t } from './i18n'

const ArchivedAtlas = lazy(() => import('./SiteEntry'))
const ArchivedWorkspace = lazy(() => import('./components/Wall').then(module => ({ default: module.Wall })))

function subscribeToRoute(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function atlasSurface() {
  const hash = globalThis.location?.hash ?? ''
  if (hash === archiveWorkspaceHash) return 'workspace'
  return isArchiveRoute(hash) ? 'archive' : 'empty'
}

export default function Atlas() {
  const surface = useSyncExternalStore(subscribeToRoute, atlasSurface, atlasSurface)
  const settings = useInterfacePreferences()
  const { language, largeText } = settings.preferences
  setInterfaceLanguage(language)

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.classList.toggle('atlas-large-text', largeText)
    const title = language === 'en' ? 'Arena Atlas' : 'Атлас Арены'
    document.title = surface === 'empty' ? t('Атлас') : `${title} — ${t('Архив')}`
  }, [surface, language, largeText])

  if (surface === 'empty') return <AtlasHome settings={settings} />
  return <PageBoundary key={surface}>
    <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
      {surface === 'workspace' ? <ArchivedWorkspace {...settings} /> : <ArchivedAtlas {...settings} />}
    </Suspense>
  </PageBoundary>

}
