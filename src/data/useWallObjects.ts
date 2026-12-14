import { useMemo, useRef, useState } from 'react'
import { isWallObject, wallObjectsKey, type WallObject } from '../domain/wallObjects.ts'
import { defaultProject, encodeWallProject, readStoredWall, wallProjectKey, type WallProject } from './wallProjects.ts'

const historyLimit = 50
type WallStorage = Pick<Storage, 'getItem' | 'setItem'>
type WallState = {
  project: WallProject
  objects: WallObject[]
  past: WallObject[][]
  future: WallObject[][]
  raw: string | null | undefined
  error: string
}
type Change = { put: WallObject } | { remove: string } | 'undo' | 'redo'

export function readWallState(storage?: WallStorage, project: WallProject = defaultProject): WallState {
  try {
    return { ...readStoredWall(project.id, storage ?? localStorage), past: [], future: [], error: '' }
  } catch {
    // An unreadable wall must never be overwritten by a new empty one.
    return { project, objects: [], past: [], future: [], raw: undefined, error: 'Не удалось прочитать объекты стены.' }
  }
}

export function changeWallState(state: WallState, change: Change, storage?: WallStorage): WallState {
  if (state.raw === undefined) return state
  const { objects, past, future } = state
  let next: Pick<WallState, 'objects' | 'past' | 'future'>
  if (change === 'undo') {
    if (!past.length) return state
    next = { objects: past[past.length - 1], past: past.slice(0, -1), future: [objects, ...future] }
  } else if (change === 'redo') {
    if (!future.length) return state
    next = { objects: future[0], past: [...past, objects], future: future.slice(1) }
  } else {
    const items = objects.slice()
    if ('put' in change) {
      if (!isWallObject(change.put)) return { ...state, error: 'Не удалось сохранить изменения на стене.' }
      const index = items.findIndex(item => item.id === change.put.id)
      if (index >= 0 && JSON.stringify(items[index]) === JSON.stringify(change.put)) {
        return state.error ? { ...state, error: '' } : state
      }
      items[index < 0 ? items.length : index] = change.put
    } else {
      const index = items.findIndex(item => item.id === change.remove)
      if (index < 0) return state
      items.splice(index, 1)
    }
    next = { objects: items, past: [...past, objects].slice(-historyLimit), future: [] }
  }

  try {
    const key = wallProjectKey(state.project.id)
    const project = key === wallObjectsKey ? defaultProject : { ...state.project, updatedAt: new Date().toISOString() }
    const raw = project.updatedAt === null ? JSON.stringify({ version: 1, objects: next.objects })
      : encodeWallProject(project.name, next.objects, project.updatedAt)
    const target = storage ?? localStorage
    if (target.getItem(key) !== state.raw) {
      return { ...state, error: 'Стена изменилась в другой вкладке. Обновите страницу.' }
    }
    target.setItem(key, raw)
    return { ...next, project, raw, error: '' }
  } catch {
    return { ...state, error: 'Не удалось сохранить изменения на стене.' }
  }
}

export function useWallObjects(project: WallProject = defaultProject) {
  const [state, setState] = useState(() => readWallState(undefined, project))
  const current = useRef(state)
  const actions = useMemo(() => {
    // Both panes can commit in the same event before React renders again.
    function commit(change: Change) {
      current.current = changeWallState(current.current, change)
      setState(current.current)
      return current.current.error
    }
    return {
      put: (item: WallObject) => commit({ put: item }),
      remove: (id: string) => commit({ remove: id }),
      undo: () => commit('undo'),
      redo: () => commit('redo'),
    }
  }, [])
  return { objects: state.objects, error: state.error, canUndo: !!state.past.length, canRedo: !!state.future.length, ...actions }
}
