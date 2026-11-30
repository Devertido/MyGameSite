import { sameHouse } from './houseTree.ts'
import { updateAbilityNames } from './lore.ts'
import type { Timeline } from './timeline.ts'

export type LoreRename = { from: string; to: string; section: 'dynasties' | 'abilities' | 'races' | 'classes' }

export function createLoreRename(section: string, from: string | null, to: string): LoreRename | undefined {
  if (!from || from === to) return undefined
  if (section === 'dynasties' || section === 'abilities' || section === 'races' || section === 'classes') {
    return { section, from, to }
  }
  return undefined
}

/** Keep references to a renamed glossary entry attached to the same record. */
export function applyLoreRename(timeline: Timeline, rename?: LoreRename): Timeline {
  if (!rename) return timeline
  const { section, from, to } = rename
  const characters = timeline.characters?.map((character) => {
    if (section === 'abilities') return { ...character, abilityNames: updateAbilityNames(character.abilityNames, from, to) }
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
  return { ...timeline, ...(characters ? { characters } : {}), ...(lore ? { lore } : {}) }
}
