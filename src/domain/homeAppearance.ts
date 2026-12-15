export const appearanceKey = 'arena-atlas:home:appearance:v1'
export const backgrounds = [['light', 'Светлый градиент'], ['dark', 'Тёмный градиент'], ['plain', 'Однотонный фон']] as const
export const panelStyles = [['glass', 'Полупрозрачные панели'], ['light', 'Светлые панели'], ['dark', 'Тёмные панели']] as const
export type Appearance = {
  background: typeof backgrounds[number][0]
  panels: typeof panelStyles[number][0]
  wallTheme: 'light' | 'dark'
}

export function parseAppearance(raw: string): Appearance {
  const saved = JSON.parse(raw)
  const background = backgrounds.find(([id]) => id === (saved?.background ?? 'light'))?.[0]
  const panels = panelStyles.find(([id]) => id === (saved?.panels ?? 'glass'))?.[0]
  const wallTheme = saved?.wallTheme ?? (panels === 'dark' ? 'dark' : 'light')
  if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !background || !panels
    || (wallTheme !== 'light' && wallTheme !== 'dark')) throw new Error('Не удалось прочитать оформление.')
  return { background, panels, wallTheme }
}

export function readAppearance(): Appearance {
  try { return parseAppearance(localStorage.getItem(appearanceKey) ?? '{}') }
  catch { return parseAppearance('{}') }
}
