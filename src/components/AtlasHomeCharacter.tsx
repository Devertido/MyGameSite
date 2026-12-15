import type { Timeline, TimelineCharacter } from '../domain/timeline'
import { CharacterEditor } from './CharacterEditor'
import { CharactersPage } from './CharactersPage'
import { HomeCardFrame } from './HomeCardFrame'
import { WikiLinksProvider } from './WikiText'
import './CharacterNameField.css'
import '../Study.css'
import './AtlasHomeCharacter.css'

export function AtlasHomeCharacter({ timeline, id, onSave, onOpen, onClose, onNavigate }: {
  timeline: Timeline
  id: string | 'new'
  onSave: (characters: TimelineCharacter[]) => void
  onOpen: (id: string) => void
  onNavigate: (hash: string) => boolean
  onClose: () => void
}) {
  if (id === 'new') {
    return <CharacterEditor timeline={timeline} original={null} save={onSave} cancel={onClose} />
  }
  return <HomeCardFrame onNavigate={onNavigate}>
    <WikiLinksProvider timeline={timeline} miniCards>
      <CharactersPage key={id} timeline={timeline} characterId={id} save={onSave} onOpenCharacter={onOpen} />
    </WikiLinksProvider>
  </HomeCardFrame>
}
