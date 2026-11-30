import { useEffect, useState } from 'react'
import { readNameLibrary, writeNameLibrary, nameLibraryChangeEvent, nameLibraryStorageKey } from './nameLibraryStorage'
import type { NameLibrary } from '../domain/nameLibrary'

function load() {
  try { return { library: readNameLibrary(), error: '' } }
  catch (issue) {
    return { library: { version: 2, entries: [] } as NameLibrary,
      error: `Не удалось прочитать базу имён. Исходные данные сохранены. ${issue instanceof Error ? issue.message : ''}` }
  }
}

export function useNameLibrary() {
  const [state, setState] = useState(load)
  useEffect(() => {
    const refresh = () => setState(load())
    const otherTab = (event: StorageEvent) => {
      if (event.key === nameLibraryStorageKey || event.key === null) refresh()
    }
    window.addEventListener(nameLibraryChangeEvent, refresh)
    window.addEventListener('storage', otherTab)
    return () => {
      window.removeEventListener(nameLibraryChangeEvent, refresh)
      window.removeEventListener('storage', otherTab)
    }
  }, [])

  function change(transform: (current: NameLibrary) => NameLibrary) {
    try {
      const next = transform(readNameLibrary())
      writeNameLibrary(next)
      setState({ library: next, error: '' })
      return true
    } catch (issue) {
      setState(current => ({ ...current,
        error: `Не удалось сохранить базу имён. ${issue instanceof Error ? issue.message : 'Попробуйте ещё раз.'}` }))
      return false
    }
  }
  return { ...state, change }
}
