import { useEffect, useState } from 'react'
import { cabinetLandscape, cabinetLandscapeEvent, cabinetLandscapeStorageKey, readCabinetLandscape, type CabinetLandscapeId } from '../domain/cabinetLandscapes'

/** The window, living book and settings all observe the same saved selection. */
export function useCabinetLandscape() {
  const [scene, setScene] = useState(readCabinetLandscape)
  const [error, setError] = useState('')
  useEffect(() => {
    const change = (event: Event) => setScene(cabinetLandscape((event as CustomEvent<unknown>).detail))
    const storage = (event: StorageEvent) => {
      if (event.key === cabinetLandscapeStorageKey || event.key === null) setScene(readCabinetLandscape())
    }
    window.addEventListener(cabinetLandscapeEvent, change)
    window.addEventListener('storage', storage)
    return () => { window.removeEventListener(cabinetLandscapeEvent, change); window.removeEventListener('storage', storage) }
  }, [])

  function choose(id: CabinetLandscapeId) {
    const next = cabinetLandscape(id)
    setScene(next)
    setError('')
    try { localStorage.setItem(cabinetLandscapeStorageKey, next.id) }
    catch { setError('Не удалось сохранить пейзаж. Он будет действовать до закрытия страницы.') }
    window.dispatchEvent(new CustomEvent(cabinetLandscapeEvent, { detail: next.id }))
  }
  return { scene, choose, error }
}
