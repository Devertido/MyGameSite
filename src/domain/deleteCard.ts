import { removeLoreEntry, removeMissingLoreLinks } from './lore.ts'
import { cardKey, cardSections, referenceCards } from './referenceCards.ts'
import type { Timeline } from './timeline.ts'
import { withTimelineCharacters } from './timelineCharacters.ts'

// Tree keys are scoped by card type. Several sections can contain exactly the same name or id.
export function deleteReferenceCard(timeline: Timeline, key: string) {
  const person = timeline.characters?.find(item => 'character:' + item.id === key)
  const card = person ? undefined : referenceCards(timeline).find(item => item.id === key)
  const section = card ? cardSections[card.type] : 'characters'
  const id = person?.id ?? card?.entryId
  if (!id) throw new Error('Объект изменился. Обновите страницу.')
  let next: Timeline = { ...timeline,
    cardAliases: timeline.cardAliases?.filter(row => row.section !== section || row.id !== id),
  }
  if (timeline.catalogCovers) next.catalogCovers = timeline.catalogCovers.filter(cover =>
    cover.key !== key && !card?.aliases.some(name => cardKey(card.type, name) === cover.key))
  switch (section) {
    case 'characters':
      next = withTimelineCharacters(next, (timeline.characters ?? []).filter(entry => entry.id !== id))
      break
    case 'goods':
      next.goods = timeline.goods?.filter(entry => entry.id !== id)
      break
    case 'items':
      next.items = timeline.items?.filter(entry => entry.id !== id)
      break
    case 'locations':
      next.locations = timeline.locations?.filter(entry => entry.id !== id).map(entry => {
        const plan = entry.mapPlan
        if (!plan?.markers?.some(marker => marker.locationId === id)) return entry
        return { ...entry, mapPlan: { ...plan, markers: plan.markers.map(marker =>
          marker.locationId === id ? { ...marker, locationId: undefined } : marker) } }
      })
      next.organizations = timeline.organizations?.map(entry => ({
        ...entry, locationIds: entry.locationIds?.filter(location => location !== id),
      }))
      break
    case 'events':
      next.events = timeline.events?.filter(entry => entry.id !== id)
      next.chronicles = timeline.chronicles?.map(entry => ({
        ...entry, eventIds: entry.eventIds?.filter(event => event !== id),
      }))
      break
    case 'organizations':
      next.organizations = timeline.organizations?.filter(entry => entry.id !== id)
      next.events = timeline.events?.map(event => ({
        ...event, sides: event.sides?.map(side => side.organizationId === id
          ? { ...side, name: card?.title ?? side.name, organizationId: undefined } : side),
      }))
      break
    default:
      if (timeline.lore) next.lore = removeLoreEntry(timeline.lore, section, id)
  }
  return removeMissingLoreLinks(next)
}
