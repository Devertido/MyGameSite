import type { AtlasCard, AtlasCardType } from './atlasCards'
import type { AtlasSection } from './atlasRoute'
import { glossaryDescription } from './lore.ts'
import type { Timeline } from './timeline'

export const cardSections = {
  character: 'characters', ability: 'abilities', item: 'items', spell: 'spells',
  location: 'locations', creature: 'bestiary', culture: 'cultures', class: 'classes',
  surname: 'surnames', event: 'events', organization: 'organizations',
} as const satisfies Record<AtlasCardType, AtlasSection>

export type ReferenceCardType = Exclude<AtlasCardType, 'character'>
export type ReferenceCard = AtlasCard & { type: ReferenceCardType; entryId: string }

export function referenceCards(timeline: Timeline | null): ReferenceCard[] {
  const lore = timeline?.lore
  function card(type: ReferenceCardType, entryId: string, title: string, summary = ''): ReferenceCard {
    return { id: `reference:${type}:${entryId}`, type, entryId, title, summary, body: '', embeds: [], aliases: [] }
  }
  return [
    ...(timeline?.items ?? []).map(item => card('item', item.id, item.title, item.summary)),
    ...(timeline?.locations ?? []).map(item => card('location', item.id, item.title, item.summary)),
    ...(timeline?.events ?? []).map(item => card('event', item.id, item.title, item.description)),
    ...(timeline?.organizations ?? []).map(item => card('organization', item.id, item.name, item.description)),
    ...(lore?.bestiary ?? []).map(item => card('creature', item.id, item.name, item.description)),
    ...(lore?.cultures ?? []).map(item => card('culture', item.id, item.name, item.fields.find(Boolean))),
    ...(['ability', 'spell', 'class', 'surname'] as const).flatMap(type => {
      const section = cardSections[type]
      return (lore?.[section] ?? []).map(name => card(type, name, name, glossaryDescription(lore, section, name)))
    }),
  ]
}
