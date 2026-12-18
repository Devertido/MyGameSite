import App from '../App'
import { HomeCardFrame } from './HomeCardFrame'
import { referenceId } from '../data/referenceStorage'
import { cardSections, type ReferenceCardType } from '../domain/referenceCards'
import type { Timeline } from '../domain/timeline'
import type { LocationLinks } from '../domain/locationLinks'
import '../AtlasArticles.css'
import '../AtlasEntries.css'
import '../MagicReference.css'
import '../ReferenceMigration.css'
import '../Items.css'
import '../AtlasMaps.css'
import '../Study.css'
import './AtlasHomeCharacter.css'

export function AtlasHomeReference({ type, id, timeline, onCancelCreate, onSave, onNavigate, startWithBanner, locationLinks }: {
  locationLinks: LocationLinks
  startWithBanner?: boolean
  type: ReferenceCardType; id?: string; timeline: Timeline | null; onCancelCreate?: () => void
  onSave: (timeline: Timeline) => void; onNavigate: (hash: string) => boolean
}) {
  const section = cardSections[type]
  const page = section === 'events' || section === 'organizations' ? section : 'lore'
  return <HomeCardFrame section={section} onNavigate={onNavigate}>
    <App key={section} page={page} worldId={referenceId} loreSection={section} entryId={page === 'lore' ? id : undefined}
      eventId={page === 'events' ? id : undefined} organizationId={page === 'organizations' ? id : undefined}
      embeddedReference={{ timeline, onCancelCreate, navigate: onNavigate, onSave, startWithBanner, locationLinks }} />
  </HomeCardFrame>
}
