import type { CSSProperties, ReactNode } from 'react'
import { appliedAbilityEffects, glossaryDescription, type WorldLore } from '../domain/lore'
import { AppliedAbilities } from './AbilityPicker'
import { MagicDetails } from './LoreDetails'
import { t } from '../i18n'
import { EntryLink, WikiText } from './WikiText'

export function WorldCount({ count }: { count?: string }) {
  return <p><strong>{t('Численность в мире')}</strong> · {count ?? t('Нет данных')}</p>
}

export function RaceCard({ lore, name, population, controls, titleId }: {
  lore: WorldLore; name: string; population?: string; controls?: ReactNode; titleId?: string
}) {
  const race = lore.raceDetails?.find(item => item.name === name)
  const description = glossaryDescription(lore, 'races', name)
  return <article className="archive-card item-card item-tooltip lore-magic-card"
    style={{ '--item-accent': '#f4d28d' } as CSSProperties}>
    <h2 id={titleId}>{name}</h2>
    <WorldCount count={population} />
    {race && <MagicDetails race={race} cultures={lore.cultures} />}
    {description && <p><WikiText text={description} /></p>}
    {race && <AppliedAbilities effects={appliedAbilityEffects(lore, undefined, undefined, race)} showStats />}
    {!!race?.spellNames?.length && <section><h3>{t('Заклинания')}</h3>
      <ul>{race.spellNames.map(spell => <li key={spell}>
        <EntryLink href={'#lore?section=spells&entry=' + encodeURIComponent(spell)}>{spell}</EntryLink>
      </li>)}</ul>
    </section>}
    {controls}
  </article>
}
