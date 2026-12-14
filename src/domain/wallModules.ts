export const checkedModulesKey = 'arena-atlas:ui:checked-modules'
export const moduleNamesKey = 'arena-atlas:ui:module-names'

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
export type ModuleNames = Partial<Record<WallModuleId, string>>

export function parseModuleNames(raw: string): ModuleNames | null {
  try {
    const names: unknown = JSON.parse(raw)
    if (!names || typeof names !== 'object' || Array.isArray(names)) return null
    return Object.entries(names).every(([id, name]) => wallModules.some(([key]) => key === id)
      && typeof name === 'string' && !!name.trim() && name.length <= 60) ? names as ModuleNames : null
  } catch { return null }
}

export function parseCheckedModules(raw: string): WallModuleId[] | null {
  try {
    const ids: unknown = JSON.parse(raw)
    if (!Array.isArray(ids) || ids.length > wallModules.length || new Set(ids).size !== ids.length) return null
    return ids.every(id => wallModules.some(([key]) => key === id)) ? ids : null
  } catch {
    return null
  }
}
