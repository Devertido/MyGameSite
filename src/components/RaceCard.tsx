import type { CSSProperties, ReactNode } from 'react'
import { appliedAbilityEffects, glossaryDescription, type WorldLore } from '../domain/lore'
import { AppliedAbilities } from './AbilityPicker'
import { MagicDetails } from './LoreDetails'
import { WikiText } from './WikiText'

export function RaceCard({ lore, name, controls, titleId }: {
  lore: WorldLore; name: string; controls?: ReactNode; titleId?: string
}) {
  const race = lore.raceDetails?.find(item => item.name === name)
  const description = glossaryDescription(lore, 'races', name)
  return <article className="archive-card item-card item-tooltip lore-magic-card"
    style={{ '--item-accent': '#f4d28d' } as CSSProperties}>
    <h2 id={titleId}>{name}</h2>
    {race && <MagicDetails race={race} />}
    {description && <p><WikiText text={description} /></p>}
    {race && <AppliedAbilities effects={appliedAbilityEffects(lore, undefined, undefined, race)} showStats />}
    {controls}
  </article>
}
