import { t } from '../i18n'
import type { Timeline, TimelineCharacter } from '../domain/timeline'
import { CharacterEditor } from './CharacterEditor'
import { CharactersPage } from './CharactersPage'
import './CharacterNameField.css'
import '../Study.css'
import './AtlasHomeCharacter.css'

export function AtlasHomeCharacter({ timeline, id, onSave, onOpen, onClose }: {
  timeline: Timeline
  id: string | 'new'
  onSave: (characters: TimelineCharacter[]) => void
  onOpen: (id: string) => void
  onClose: () => void
}) {
  if (id === 'new') {
    return <CharacterEditor timeline={timeline} original={null} save={onSave} cancel={onClose} />
  }
  return <section className="atlas-card-page atlas-home-character">
    <header><button type="button" onClick={onClose}>{t('Закрыть')}</button></header>
    <div className="atlas-reference-open">
      <CharactersPage key={id} timeline={timeline} characterId={id} save={onSave} onOpenCharacter={onOpen} />
    </div>
  </section>
}
