import { version } from '../../package.json'
import { archiveWorkspaceHash } from '../domain/atlasRoute'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './AtlasHome.css'

const archives = [
  { version: '0.1.158', name: 'Архивная стена', href: archiveWorkspaceHash, icon: 'desk' },
  { version: '0.1.143', name: 'Кабинет', href: '#cabinet', icon: 'library' },
] as const

export function AtlasHome() {
  return <main className="atlas-home">
    <header className="atlas-home-bar">
      <h1><StudyIcon name="spark" />{t('Атлас Арены')}</h1>
      <button type="button" className="atlas-home-settings" popoverTarget="atlas-home-versions"
        aria-label={t('Настройки')} title={t('Настройки')}>
        <StudyIcon name="gear" />
      </button>
    </header>
    <nav id="atlas-home-versions" popover="auto" aria-labelledby="atlas-home-versions-heading">
      <header>
        <h2 id="atlas-home-versions-heading">{t('Прошлые версии')}</h2>
        <small>{t('Текущая версия')} {version}</small>
      </header>
      <ul>
        {archives.map(archive => <li key={archive.version}>
          <a href={archive.href}>
            <StudyIcon name={archive.icon} />
            <span>{t(archive.name)}</span>
            <small>{archive.version}</small>
          </a>
        </li>)}
      </ul>
    </nav>
  </main>
}
