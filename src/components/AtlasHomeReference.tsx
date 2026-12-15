import App from '../App'
import { referenceId } from '../data/referenceStorage'
import { cardSections, type ReferenceCardType } from '../domain/referenceCards'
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

export function AtlasHomeReference({ type, id, create, onSave, onNavigate, onClose }: {
  type: ReferenceCardType; id?: string; create?: boolean
  onSave: (timeline: Timeline) => void; onNavigate: (hash: string) => boolean; onClose: () => void
}) {
  const section = cardSections[type]
  const page = section === 'events' || section === 'organizations' ? section : 'lore'
  function navigate(hash: string) {
    if (!onNavigate(hash)) window.location.hash = hash
  }
  return <section className="atlas-card-page atlas-home-reference" onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if (link && !link.target && onNavigate(link.hash)) event.preventDefault()
  }}>
    <header><button type="button" onClick={onClose}>{t('Закрыть')}</button></header>
    <div className={`atlas-reference-open reference-section-${section}`}>
      <App page={page} worldId={referenceId} loreSection={section} entryId={page === 'lore' ? id : undefined}
        eventId={page === 'events' ? id : undefined} organizationId={page === 'organizations' ? id : undefined}
        embeddedReference={{ create, navigate, onSave }} />
    </div>
  </section>
}
