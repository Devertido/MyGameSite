export const appearanceKey = 'arena-atlas:home:appearance:v1'
export const themePresets = [['gallery', 'Галерея'], ['graphite', 'Графит'], ['forest', 'Чаща'], ['frost', 'Иней'], ['ember', 'Угли']] as const
export const backgrounds = [['light', 'Светлый градиент'], ['dark', 'Тёмный градиент'], ['plain', 'Однотонный фон'], ...themePresets] as const
export const panelStyles = [['glass', 'Полупрозрачные панели'], ['light', 'Светлые панели'], ['dark', 'Тёмные панели'], ...themePresets] as const
export type Appearance = {
  background: typeof backgrounds[number][0]
  panels: typeof panelStyles[number][0]
  wallTheme: 'light' | 'dark'
  catalogView?: 'grid' | 'list'
}

export function parseAppearance(raw: string): Appearance {
  const saved = JSON.parse(raw)
  const background = backgrounds.find(([id]) => id === (saved?.background ?? 'light'))?.[0]
  const panels = panelStyles.find(([id]) => id === (saved?.panels ?? 'glass'))?.[0]
  const wallTheme = saved?.wallTheme ?? (panels === 'dark' ? 'dark' : 'light')
  if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !background || !panels
    || (wallTheme !== 'light' && wallTheme !== 'dark')) throw new Error('Не удалось прочитать оформление.')
  if (saved.catalogView !== undefined && !['grid', 'list'].includes(saved.catalogView)) throw new Error('Неизвестный вид справочника.')
  return { background, panels, wallTheme, ...(saved.catalogView ? { catalogView: saved.catalogView } : {}) }
}

export function readAppearance(): Appearance {
  try { return parseAppearance(localStorage.getItem(appearanceKey) ?? '{}') }
  catch { return parseAppearance('{}') }
}
