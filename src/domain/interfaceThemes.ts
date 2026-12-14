export const interfaceThemeKey = 'arena-atlas:ui:theme'

export const interfaceThemes = [
  { id: 'dark', name: 'Тёмная', scheme: 'dark', surface: 'solid' },
  { id: 'light', name: 'Светлая', scheme: 'light', surface: 'solid' },
  { id: 'glass-light', name: 'Прозрачная светлая', scheme: 'light', surface: 'glass' },
  { id: 'glass-dark', name: 'Прозрачная тёмная', scheme: 'dark', surface: 'glass' },
  { id: 'library', name: 'Библиотека', scheme: 'dark', surface: 'solid' },
] as const

export type InterfaceTheme = typeof interfaceThemes[number]['id']
export const defaultTheme: InterfaceTheme = 'dark'

export function isInterfaceTheme(value: unknown): value is InterfaceTheme {
  return interfaceThemes.some(theme => theme.id === value)
}
