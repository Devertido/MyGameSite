import { useLayoutEffect, useMemo, useRef, useState } from 'react'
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
    const target = storage ?? localStorage
    let savedProject = state.project
    if (target.getItem(key) !== state.raw) {
      const latest = readStoredWall(state.project.id, target)
      if (JSON.stringify(latest.objects) !== JSON.stringify(state.objects)) {
        return { ...state, error: 'Стена изменилась в другой вкладке. Обновите страницу.' }
      }
      savedProject = latest.project
    }
    const project = key === wallObjectsKey ? defaultProject : { ...savedProject, updatedAt: new Date().toISOString() }
    const raw = project.updatedAt === null ? JSON.stringify({ version: 1, objects: next.objects })
      : encodeWallProject(project.name, next.objects, project.updatedAt)
    target.setItem(key, raw)
    return { ...next, project, raw, error: '' }
  } catch {
    return { ...state, error: 'Не удалось сохранить изменения на стене.' }
  }
}

// Mounted views of the same canvas share successful writes and their undo history.
// Storage conflicts from another browser tab are still checked by changeWallState.
const wallViews = new Set<(state: WallState) => void>()

export function useWallObjects(project: WallProject = defaultProject) {
  const [state, setState] = useState(() => readWallState(undefined, project))
  const current = useRef(state)
  useLayoutEffect(() => {
    function receive(next: WallState) {
      if (next.project.id !== current.current.project.id || next === current.current) return
      current.current = next
      setState(next)
    }
    wallViews.add(receive)
    return () => { wallViews.delete(receive) }
  }, [])
  const actions = useMemo(() => {
    // Both panes can commit in the same event before React renders again.
    function commit(change: Change) {
      const previous = current.current
      const next = changeWallState(previous, change)
      current.current = next
      setState(next)
      if (next.raw !== previous.raw) wallViews.forEach(receive => receive(next))
      return next.error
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
