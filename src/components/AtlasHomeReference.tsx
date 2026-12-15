import App from '../App'
import { referenceId } from '../data/referenceStorage'
import { atlasCardTypes, isAtlasCardType, type AtlasCardType } from '../domain/atlasCards'
import { parseAtlasRoute } from '../domain/atlasRoute'
import { cardSections } from '../domain/referenceCards'
import type { Timeline } from '../domain/timeline'
import { t } from '../i18n'
import '../AtlasArticles.css'
import '../AtlasEntries.css'
import '../MagicReference.css'
import '../ReferenceMigration.css'
import '../Items.css'
import '../AtlasMaps.css'
import '../Study.css'
import './AtlasHomeCharacter.css'

export function AtlasHomeReference({ type, id, create, onCatalogType, onSave, onNavigate }: {
  type: AtlasCardType; id?: string; create?: boolean; onCatalogType?: (type: AtlasCardType) => void
  onSave: (timeline: Timeline) => void; onNavigate: (hash: string) => boolean
}) {
  const catalog = Boolean(onCatalogType)
  const section = cardSections[type]
  const page = section === 'events' || section === 'organizations' || section === 'characters' ? section : 'lore'
  function routeInsideWorkspace(hash: string) {
    if (onCatalogType) {
      const route = parseAtlasRoute(hash)
      const category = atlasCardTypes.find(([key]) => cardSections[key] === route.section)?.[0]
      if (category && !route.entryId && !route.characterId && !route.organizationId && !route.eventId && route.eventYear === undefined) {
        onCatalogType(category)
        return true
      }
    }
    return onNavigate(hash)
  }
  function navigate(hash: string) {
    if (!routeInsideWorkspace(hash)) window.location.hash = hash
  }
  return <section className="atlas-card-page atlas-home-reference" data-catalog={catalog} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if (link && !link.target && routeInsideWorkspace(link.hash)) event.preventDefault()
  }}>
    {onCatalogType && <label className="atlas-home-catalog-category">{t('Раздел справочника')}
      <select value={type} onChange={event => {
        if (isAtlasCardType(event.currentTarget.value)) onCatalogType(event.currentTarget.value)
      }}>
        {atlasCardTypes.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
      </select>
    </label>}
    <div className={`atlas-reference-open reference-section-${section}`}>
      <App key={section} page={page} worldId={referenceId} loreSection={section} entryId={page === 'lore' ? id : undefined}
        eventId={page === 'events' ? id : undefined} organizationId={page === 'organizations' ? id : undefined}
        embeddedReference={{ create, catalog, navigate, onSave }} />
    </div>
  </section>
}
