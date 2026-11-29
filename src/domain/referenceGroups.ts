import type { AtlasSection } from './atlasRoute.ts'

type ReferenceGroup = {
  id: AtlasSection
  label: string
  sections: readonly { id: AtlasSection; label: string }[]
}

export const referenceGroups: readonly ReferenceGroup[] = [
  { id: 'spells', label: 'Заклинания', sections: [
    { id: 'spells', label: 'Заклинания' }, { id: 'abilities', label: 'Способности' },
  ] },
  { id: 'bestiary', label: 'Бестиарий и расы', sections: [
    { id: 'bestiary', label: 'Бестиарий' }, { id: 'races', label: 'Расы' },
  ] },
  { id: 'cultures', label: 'Культуры и верования', sections: [
    { id: 'cultures', label: 'Культуры' }, { id: 'faiths', label: 'Верования' },
  ] },
]

/** A shared menu entry keeps each tab's record type and old address intact. */
export function referenceGroup(section: string): ReferenceGroup | undefined {
  return referenceGroups.find(group => group.sections.some(member => member.id === section))
}
