import SiteNavigation from './SiteNavigation'
import { version } from '../package.json'

export default function SiteEntry() {
  const url = new URL(window.location.href)
  const archived = url.searchParams.get('archive') === '1'
  const destination = new URL(url)
  if (archived) {
    destination.searchParams.delete('archive')
    destination.hash = ''
  } else {
    destination.searchParams.set('archive', '1')
    if (!destination.hash) destination.hash = 'timeline'
  }

  return archived ? (
    <>
      <SiteNavigation />
      <a className="site-entry-link" href={destination.href}>На главную</a>
    </>
  ) : (
    <main className="blank-home" aria-label="Главная страница">
      <span className="home-version" lang="en">Version {version}</span>
      <a className="site-entry-link" href={destination.href}>Архив</a>
    </main>
  )
}
