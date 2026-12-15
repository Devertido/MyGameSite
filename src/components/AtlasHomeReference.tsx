import App from '../App'
import { referenceId } from '../data/referenceStorage'
import { cardSections, type ReferenceCardType } from '../domain/referenceCards'
import type { Timeline } from '../domain/timeline'
import '../AtlasArticles.css'
import '../AtlasEntries.css'
import '../MagicReference.css'
import '../ReferenceMigration.css'
import '../Items.css'
import '../AtlasMaps.css'
import '../Study.css'
import './AtlasHomeCharacter.css'

export function AtlasHomeReference({ type, id, timeline, onCancelCreate, onSave, onNavigate }: {
  type: ReferenceCardType; id?: string; timeline: Timeline | null; onCancelCreate?: () => void
  onSave: (timeline: Timeline) => void; onNavigate: (hash: string) => boolean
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
    <div className={`atlas-reference-open reference-section-${section}`}>
      <App key={section} page={page} worldId={referenceId} loreSection={section} entryId={page === 'lore' ? id : undefined}
        eventId={page === 'events' ? id : undefined} organizationId={page === 'organizations' ? id : undefined}
        embeddedReference={{ timeline, onCancelCreate, navigate, onSave }} />
    </div>
  </section>
}
