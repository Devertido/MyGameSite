import { sameHouse } from './houseTree.ts'
import { updateAbilityNames } from './lore.ts'
import { previousNames } from './referenceCards.ts'
import { renamePopulation } from './population.ts'
import type { Timeline } from './timeline.ts'

export type LoreRename = { from: string; to: string; section: 'dynasties' | 'abilities' | 'spells' | 'races' | 'classes' }
  | { from: string; to: string; section: 'backgrounds'; id: string }

export function rememberCardNames(timeline: Timeline, section: string, id: string, oldNames: string[], title: string, nextId = id): Timeline {
  const names = new Set([...previousNames(timeline, section, id), ...oldNames])
  names.delete(title)
  const aliases = (timeline.cardAliases ?? []).filter(row => row.section !== section || row.id !== id && row.id !== nextId)
  return { ...timeline, cardAliases: [...aliases, { section, id: nextId, names: [...names].filter(Boolean) }] }
}

export function backgroundNameTaken(timeline: Timeline, id: string, name: string) {
  const key = name.trim().toLocaleLowerCase('ru')
  return timeline.lore?.backgrounds?.some(item => item.id !== id &&
    [item.name, ...previousNames(timeline, 'backgrounds', item.id)].some(n => n.trim().toLocaleLowerCase('ru') === key))
}

export function createLoreRename(section: string, from: string | null, to: string): LoreRename | undefined {
  if (!from || from === to) return undefined
  if (section === 'dynasties' || section === 'abilities' || section === 'spells' || section === 'races' || section === 'classes') {
    return { section, from, to }
  }
  return undefined
}

/** Keep references to a renamed glossary entry attached to the same record. */
export function applyLoreRename(timeline: Timeline, rename?: LoreRename): Timeline {
  if (!rename) return timeline
  const { section, from, to } = rename
  if (rename.section === 'backgrounds') {
    const lore = timeline.lore
    if (!lore?.backgrounds) return timeline
    const backgrounds = lore.backgrounds.map(item => item.id === rename.id ? { ...item, name: to } : item)
    return rememberCardNames({ ...timeline, lore: { ...lore, backgrounds } }, section, rename.id, [from], to)
  }
  const characters = timeline.characters?.map((character) => {
    if (section === 'abilities' || section === 'spells') {
      const field = section === 'abilities' ? 'abilityNames' : 'spellNames'
      const traits = character.raceTraits
      return {
        ...character,
        ...(section === 'abilities' && { abilityNames: updateAbilityNames(character.abilityNames, from, to) }),
        ...(traits && { raceTraits: { ...traits, [field]: updateAbilityNames(traits[field], from, to) } }),
      }
    }
    if (section === 'dynasties') return sameHouse(character.dynasty, from) ? { ...character, dynasty: to } : character
    if (section === 'races') return character.race?.trim().toLocaleLowerCase('ru') === from.toLocaleLowerCase('ru')
      ? { ...character, race: to } : character
    return character.characterClass === from ? { ...character, characterClass: to } : character
  })
  let lore = timeline.lore
  if (lore && (section === 'races' || section === 'classes')) {
    const renameNamed = <T extends { name: string }>(entries: T[]) => entries.map((entry) =>
      entry.name === from ? { ...entry, name: to } : entry)
    lore = {
      ...lore,
      [section]: lore[section]?.map((name) => name === from ? to : name),
      ...(lore.descriptions ? { descriptions: lore.descriptions.map((entry) =>
        entry.section === section && entry.name === from ? { ...entry, name: to } : entry) } : {}),
      ...(section === 'races' && lore.raceDetails ? { raceDetails: renameNamed(lore.raceDetails) } : {}),
      ...(section === 'classes' && lore.classBadges ? { classBadges: renameNamed(lore.classBadges) } : {}),
      ...(section === 'classes' && lore.classPrimaryAbilities ? { classPrimaryAbilities: renameNamed(lore.classPrimaryAbilities) } : {}),
      ...(section === 'classes' && lore.classProgression ? { classProgression: renameNamed(lore.classProgression) } : {}),
    }
  }
  const locations = section === 'races' && timeline.locations?.map(entry => entry.population?.some(row => !row.creatureId && row.race === from)
    ? { ...entry, population: renamePopulation(entry.population, from, to) } : entry)
  return { ...timeline, ...(characters ? { characters } : {}), ...(lore ? { lore } : {}), ...(locations ? { locations } : {}) }
}
