import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react'
import type { useWallObjects } from '../data/useWallObjects'
import { initialView, moveView, paneOffset, worldPoint, zoomView, type Point, type WallView } from '../domain/wall'
import { clampWallCardWidth, wallCardWidth, type WallObject } from '../domain/wallObjects'
import type { Note, Ruler } from './WallLayer'
import type { WallTool } from './WallToolbar'

export type PaneProps = {
  active: boolean
  readOnly?: boolean
  activate: () => void
  left: number
  center: Point
  view: WallView
  setView: (update: (current: WallView) => WallView) => void
  wall: ReturnType<typeof useWallObjects>
  tool: WallTool
  edit: (note: Note) => void
}

type Action = {
  tool: WallTool
  start: Point
  item?: WallObject
  resizeCard?: boolean
  draft?: WallObject
}

function gridGesture(points: Map<number, Point>) {
  const [a, b] = points.values()
  if (!b) return { ...a, distance: 0 }
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(b.x - a.x, b.y - a.y) }
}

function hitObject(event: PointerEvent, objects: WallObject[]) {
  const id = (event.target as Element).closest('[data-wall-id]')?.getAttribute('data-wall-id')
  return id ? objects.find(item => item.id === id) : undefined
}

export function useWallGestures({ active, readOnly, activate, view, setView, left, center, tool, wall, edit }: PaneProps) {
  const surface = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const action = useRef<Action | null>(null)
  const [cursor, setCursor] = useState<Point | null>(null)
  const [draft, setDraft] = useState<WallObject | null>(null)
  const [selected, select] = useState<string | null>(null)
  const [ruler, setRuler] = useState<Ruler | null>(null)

  function offset(event: { clientX: number; clientY: number }) {
    const rect = surface.current!.getBoundingClientRect()
    return paneOffset({ x: event.clientX, y: event.clientY - rect.top }, rect.left, center)
  }

  function cancelAction() {
    action.current = null
    setDraft(null)
    setRuler(null)
  }

  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault()
    if (pointers.current.size) return
    activate()
    const anchor = offset(event)
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
    const factor = Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002))
    setView(current => zoomView(current, current.zoom * factor, anchor))
    setCursor(anchor)
  })
  const keyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!active || event.defaultPrevented || event.altKey) return
    const target = event.target
    if (target !== document.body && !(target instanceof Element &&
        target.closest('.wall-surface, .wall-zoom, .wall-coordinates, .wall-tools, .wall-toolbar'))) return
    if (document.querySelector('.atlas-wall :popover-open, .atlas-wall dialog[open]')) return
    if (event.key === 'Escape') {
      pointers.current.clear()
      cancelAction()
      select(null)
      return
    }
    if (pointers.current.size) return
    if (event.metaKey || event.ctrlKey) {
      if (readOnly) return
      if (event.code === 'KeyZ' && !event.shiftKey) wall.undo()
      else if (event.code === 'KeyY' || event.code === 'KeyZ' && event.shiftKey) wall.redo()
      else return
      event.preventDefault()
      return
    }
    const step = event.shiftKey ? 400 : 80
    switch (event.key) {
      case 'Delete':
        if (tool !== 'select' || !selected) return
        wall.remove(selected)
        select(null)
        break
      case 'ArrowLeft': setView(v => moveView(v, { x: step, y: 0 })); break
      case 'ArrowRight': setView(v => moveView(v, { x: -step, y: 0 })); break
      case 'ArrowUp': setView(v => moveView(v, { x: 0, y: step })); break
      case 'ArrowDown': setView(v => moveView(v, { x: 0, y: -step })); break
      case '+': case '=': setView(v => zoomView(v, v.zoom * 1.25)); break
      case '-': setView(v => zoomView(v, v.zoom / 1.25)); break
      case '0': setView(v => zoomView(v, 1)); break
      case 'Home': setView(() => initialView); break
      default: return
    }
    setCursor(null)
    event.preventDefault()
  })

  useEffect(() => {
    const field = surface.current!
    window.addEventListener('keydown', keyDown)
    field.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', keyDown)
      field.removeEventListener('wheel', wheel)
    }
  }, [])

  useEffect(() => {
    pointers.current.clear()
    cancelAction()
    select(null)
    setCursor(null)
  }, [tool, left, center.x, center.y])

  function start(event: PointerEvent<HTMLDivElement>) {
    if ((event.button !== 0 && event.button !== 1) || pointers.current.size >= 2) return
    event.preventDefault()
    activate()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = offset(event)
    pointers.current.set(event.pointerId, point)
    setCursor(null)
    cancelAction()
    // A second finger switches any active tool to a pinch gesture.
    if (pointers.current.size > 1 || event.button === 1) return
    const item = hitObject(event, wall.objects)
    const draggingCard = tool === 'pan' && !readOnly && (item?.kind === 'character' || item?.kind === 'link')
    if (tool === 'pan' && !draggingCard) return
    select(item?.id ?? null)
    if (tool === 'select' && !item) return
    const start = worldPoint(view, point)
    const next: Action = { tool: draggingCard ? 'select' : tool, start, item, resizeCard: tool === 'select' && (item?.kind === 'character' || item?.kind === 'link')
      && Boolean((event.target as Element).closest('[data-wall-card-resize]')) }
    if (tool === 'pen' || tool === 'arrow' || tool === 'rect') {
      next.draft = { ...start, kind: tool, id: crypto.randomUUID(), points: [{ x: 0, y: 0 }] }
    }
    action.current = next
  }

  function draw(current: Action, point: Point) {
    const { start, item, tool, draft } = current
    const dx = point.x - start.x
    const dy = point.y - start.y
    if (tool === 'measure') {
      setRuler({ start, end: point })
    } else if (current.resizeCard && (item?.kind === 'character' || item?.kind === 'link')) {
      current.draft = { ...item, width: clampWallCardWidth((item.width ?? wallCardWidth) + dx) }
    } else if (tool === 'select' && item) {
      current.draft = { ...item, x: item.x + dx, y: item.y + dy }
    } else if (draft && 'points' in draft) {
      const points = draft.kind === 'pen' ? draft.points : [draft.points[0]]
      current.draft = { ...draft, points: [...points, { x: dx, y: dy }] }
    }
    if (current.draft) setDraft(current.draft)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const held = pointers.current
    const point = offset(event)
    if (!held.has(event.pointerId)) {
      if (active && !held.size && event.pointerType !== 'touch') setCursor(point)
      return
    }
    if (action.current) {
      held.set(event.pointerId, point)
      draw(action.current, worldPoint(view, point))
      return
    }
    const before = gridGesture(held)
    held.set(event.pointerId, point)
    const after = gridGesture(held)
    const ratio = before.distance && after.distance ? after.distance / before.distance : 1
    setView(v => moveView(zoomView(v, v.zoom * ratio, before), { x: after.x - before.x, y: after.y - before.y }))
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId) || !action.current) return
    const current = action.current
    const { start, item, tool } = current
    const point = worldPoint(view, offset(event))
    const click = Math.hypot(point.x - start.x, point.y - start.y) * view.zoom < 4
    if (tool === 'note' && click) {
      edit(item?.kind === 'note' ? item : { ...start, id: crypto.randomUUID(), kind: 'note', text: '' })
    } else if (tool === 'erase' && click && item) {
      wall.remove(item.id)
    } else if (!click || tool === 'pen' || tool === 'measure') {
      draw(current, point)
      if (current.draft) wall.put(current.draft)
    }
    action.current = null
    setDraft(null)
  }

  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (pointers.current.delete(event.pointerId)) cancelAction()
  }

  return {
    coordinates: cursor ? worldPoint(view, cursor) : view,
    select,
    layer: { draft, selected: active && tool === 'select' ? selected : null, ruler },
    handlers: {
      ref: surface, onPointerDown: start, onPointerMove: move, onPointerUp: end, onLostPointerCapture: cancel,
      onPointerCancel: cancel, onPointerLeave: () => setCursor(null), onFocus: activate,
    },
  }
}
