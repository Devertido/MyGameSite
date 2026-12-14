export const checkedModulesKey = 'arena-atlas:ui:checked-modules'

export const wallModules = [
  ['wall', 'Стена', 'compass'],
  ['game-board', 'Игровое поле', 'desk'],
  ['timeline', 'Хронология', 'hourglass'],
  ['character', 'Персонаж', 'person'],
  ['spells', 'Заклинания и способности', 'spark'],
  ['dialogue-tree', 'Дерево диалогов', 'tree'],
  ['bestiary', 'Бестиарий', 'paw'],
  ['factions', 'Фракции', 'flag'],
  ['events', 'События', 'calendar'],
  ['classes', 'Классы', 'swords'],
  ['culture', 'Культура', 'temple'],
  ['items', 'Предметы', 'gem'],
  ['map-editor', 'Редактор карт', 'pin'],
] as const

export type WallModuleId = typeof wallModules[number][0]

export function parseCheckedModules(raw: string): WallModuleId[] | null {
  try {
    const ids: unknown = JSON.parse(raw)
    if (!Array.isArray(ids) || ids.length > wallModules.length || new Set(ids).size !== ids.length) return null
    return ids.every(id => wallModules.some(([key]) => key === id)) ? ids : null
  } catch {
    return null
  }
}
