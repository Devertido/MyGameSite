import type { ReactNode } from 'react'
import { backgroundFields, type CharacterBackground } from '../domain/lore'
import type { TimelineCharacter } from '../domain/timeline'
import { t } from '../i18n'
import { ImageField } from './ImageField'
import { StudyIcon } from './StudyIcon'
import { EntryLink, WikiText } from './WikiText'
import './BackgroundCard.css'

export function BackgroundFields({ background }: { background?: CharacterBackground }) {
  return <>
    <p><label>{t('Описание')}<br />
      <textarea name="description" rows={4} defaultValue={background?.description} />
    </label></p>
    <div className="background-fields">
      {backgroundFields.map(([key, label]) => <label key={key}>{t(label)}<br />
        <textarea name={key} rows={key === 'feature' ? 3 : 2} defaultValue={background?.[key]} />
      </label>)}
    </div>
    <ImageField name="background-image" label={t('Изображение предыстории')} initial={background?.image} largeIllustration />
  </>
}

export function BackgroundCard({ background, characters, controls }: {
  background: CharacterBackground
  characters: TimelineCharacter[]
  controls: ReactNode
}) {
  const fields = backgroundFields.filter(([key]) => background[key])
  return <article className="directory-card background-card">
    <div className="background-kind"><StudyIcon name="scroll" />{t('Предыстория')}</div>
    <h2>{background.name}</h2>
    <div className="background-overview">
      {background.image && <img src={background.image} alt={background.name} />}
      <div>
        {background.description && <p><WikiText text={background.description} /></p>}
        {fields.length > 0 && <dl className="character-facts">
          {fields.map(([key, label]) => <div key={key}>
            <dt>{t(label)}</dt><dd><WikiText text={background[key]} /></dd>
          </div>)}
        </dl>}
      </div>
    </div>
    {characters.length > 0 && <section>
      <h3>{t('Связанные персонажи')}</h3>
      <ul>{characters.map(person => <li key={person.id}>
        <EntryLink href={'#characters?character=' + encodeURIComponent(person.id)}>
          {[person.name, person.surname].filter(Boolean).join(' ')}
        </EntryLink>
      </li>)}</ul>
    </section>}
    {controls}
  </article>
}
