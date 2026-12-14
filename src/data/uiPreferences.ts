import { useEffect, useState } from 'react'
import { checkedModulesKey, parseCheckedModules, type WallModuleId } from '../domain/wallModules.ts'
import type { Language } from '../i18n'

export type InterfacePreferences = {
  language: Language
  largeText: boolean
  musicAnimation: boolean
  wallGrid: boolean
  wallAxes: boolean
  checkedModules: WallModuleId[]
}
export type SetInterfacePreference = <Key extends keyof InterfacePreferences>(key: Key, value: InterfacePreferences[Key]) => void
const defaults: InterfacePreferences = {
  language: 'ru', largeText: false, musicAnimation: true, wallGrid: true, wallAxes: true, checkedModules: ['wall'],
}
const keys = {
  language: 'arena-atlas:ui:language',
  largeText: 'arena-atlas:ui:large-text',
  musicAnimation: 'arena-atlas:ui:music-animation',
  wallGrid: 'arena-atlas:ui:wall-grid',
  wallAxes: 'arena-atlas:ui:wall-axes',
  checkedModules: checkedModulesKey,
} as const
const changeEvent = 'atlas-interface-preferences-change'

function readPreferences() {
  try {
    const rawModules = localStorage.getItem(keys.checkedModules)
    const checkedModules = rawModules === null ? defaults.checkedModules : parseCheckedModules(rawModules)
    return { preferences: {
      language: localStorage.getItem(keys.language) === 'en' ? 'en' : 'ru',
      largeText: localStorage.getItem(keys.largeText) === 'true',
      musicAnimation: localStorage.getItem(keys.musicAnimation) !== 'false',
      wallGrid: localStorage.getItem(keys.wallGrid) !== 'false',
      wallAxes: localStorage.getItem(keys.wallAxes) !== 'false',
      checkedModules: checkedModules ?? defaults.checkedModules,
    } as InterfacePreferences, error: checkedModules === null ? 'Некорректная настройка интерфейса.' : '' }
  } catch {
    return { preferences: defaults, error: 'Не удалось прочитать настройки браузера. Изменения будут действовать до закрытия страницы.' }
  }
}

export function useInterfacePreferences() {
  const [state, setState] = useState(readPreferences)
  useEffect(() => {
    const refresh = () => setState(readPreferences())
    const onStorage = (event: StorageEvent) => { if (event.key === null || Object.values(keys).some(key => key === event.key)) refresh() }
    window.addEventListener(changeEvent, refresh)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener(changeEvent, refresh); window.removeEventListener('storage', onStorage) }
  }, [])
  const setPreference: SetInterfacePreference = (key, value) => {
    setState(current => ({ preferences: { ...current.preferences, [key]: value }, error: '' }))
    try {
      localStorage.setItem(keys[key], key === 'checkedModules' ? JSON.stringify(value) : String(value))
      window.dispatchEvent(new Event(changeEvent))
    } catch {
      setState(current => ({ ...current, error: 'Не удалось сохранить настройку браузера. Она будет действовать до закрытия страницы.' }))
    }
  }
  return { ...state, setPreference }
}
