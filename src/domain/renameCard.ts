import { updateLoreAbilityLinks } from './lore.ts'
import { applyLoreRename, createLoreRename } from './loreRename.ts'
import { cardSections, characterMiniCard, previousNames, type ReferenceCard } from './referenceCards.ts'
import type { Timeline } from './timeline.ts'

function remember(timeline: Timeline, section: string, id: string, oldNames: string[], title: string, nextId = id): Timeline {
  const names = new Set([...previousNames(timeline, section, id), ...oldNames])
  names.delete(title)
  const aliases = (timeline.cardAliases ?? []).filter(row => row.section !== section || row.id !== id && row.id !== nextId)
  return { ...timeline, cardAliases: [...aliases, { section, id: nextId, names: [...names].filter(Boolean) }] }
}

export function renameCharacter(timeline: Timeline, id: string, name: string, surname: string) {
  const person = timeline.characters?.find(entry => entry.id === id)
  if (!person || !name.trim()) throw new Error('Проверьте имя персонажа.')
  const updated = { ...person, name: name.trim(), surname: surname.trim() || undefined }
  const oldNames = [characterMiniCard(person).title]
  if (updated.name !== person.name) oldNames.push(person.name)
  return remember({ ...timeline, characters: timeline.characters?.map(entry => entry === person ? updated : entry) },
    'characters', id, oldNames, characterMiniCard(updated).title)
}

export function renameReferenceCard(timeline: Timeline, card: ReferenceCard, title: string): Timeline {
  const { entryId: id, type } = card
  const name = title.trim()
  if (!name) throw new Error('Введите название.')
  if (name === card.title) return timeline
  const section = cardSections[type]
  const next = remember(timeline, section, id, [card.title], name)
  const renameById = <T extends { id: string }>(entry: T) => entry.id === id ? { ...entry, name } : entry
  const retitle = <T extends { id: string }>(entry: T) => entry.id === id ? { ...entry, title: name } : entry
  if (type === 'item') return { ...next, items: timeline.items?.map(retitle) }
  if (type === 'event') return { ...next, events: timeline.events?.map(retitle) }
  if (type === 'location') return { ...next, locations: timeline.locations?.map(retitle) }
  if (type === 'organization') return { ...next, organizations: timeline.organizations?.map(renameById) }

  const lore = timeline.lore
  if (!lore) throw new Error('Не удалось прочитать справочник.')
  if (type === 'creature') return { ...next, lore: { ...lore, bestiary: lore.bestiary?.map(renameById) } }
  if (type === 'culture') return { ...next, lore: { ...lore, cultures: lore.cultures.map(renameById) } }

  // These four sections use the name itself as a primary key.
  const kind = cardSections[type]
  if (lore[kind]?.some(value => value !== id && value.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
    throw new Error('Такое значение уже есть в справочнике.')
  }
  const keyed = remember(timeline, kind, id, [id], name, name)
  const renamed = applyLoreRename(keyed, createLoreRename(kind, id, name))
  if (type === 'class') return renamed

  const replace = (value: string) => value === id ? name : value
  const renameDetail = <T extends { name: string }>(entry: T) => entry.name === id ? { ...entry, name } : entry
  const updated = {
    ...lore, [kind]: lore[kind]?.map(replace),
    descriptions: lore.descriptions?.map(entry => entry.section === kind ? renameDetail(entry) : entry),
  }
  if (type === 'ability') {
    updated.abilityDetails = lore.abilityDetails?.map(renameDetail)
    return { ...renamed, lore: updateLoreAbilityLinks(updated, id, name) }
  }
  if (type === 'spell') {
    updated.spellDetails = lore.spellDetails?.map(renameDetail)
    updated.classProgression = lore.classProgression?.map(entry => ({
      ...entry, levels: entry.levels.map(level => ({ ...level, spells: level.spells.map(replace) })),
    }))
    return { ...renamed, lore: updated }
  }
  updated.surnameDetails = lore.surnameDetails?.map(renameDetail)
  let result: Timeline = { ...renamed, lore: updated }
  for (const person of timeline.characters ?? []) {
    if (person.surname === id) result = renameCharacter(result, person.id, person.name, name)
  }
  return result
}
