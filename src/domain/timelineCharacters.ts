import type { Timeline, TimelineCharacter } from './timeline'

export function withTimelineCharacters(timeline: Timeline, characters: TimelineCharacter[]): Timeline {
  const ids = new Set(characters.map(({ id }) => id))
  return {
    ...timeline,
    characters: characters.map((character) => ({
      ...character,
      parentIds: character.parentIds?.filter((id) => ids.has(id)),
      loverIds: character.loverIds?.filter((id) => ids.has(id)),
      spouseId: character.spouseId && ids.has(character.spouseId) ? character.spouseId : undefined,
    })),
    chronicles: timeline.chronicles?.map((entry) => ({
      ...entry,
      characterIds: entry.characterIds?.filter((id) => ids.has(id)),
    })),
    items: timeline.items?.map((entry) => entry.ownerId && !ids.has(entry.ownerId)
      ? { ...entry, ownerId: undefined }
      : entry),
    organizations: timeline.organizations?.map((organization) => ({
      ...organization,
      memberIds: organization.memberIds.filter((id) => ids.has(id)),
    })),
    events: timeline.events?.map((event) => event.characterIds
      ? {
        ...event,
        characterIds: event.characterIds.filter((id) => ids.has(id)),
        sides: event.sides?.map((side) => ({
          ...side,
          characterIds: side.characterIds.filter((id) => ids.has(id)),
        })),
      }
      : event),
  }
}
