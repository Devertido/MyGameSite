import { memo, useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react'
import { gridStep, initialView, maxZoom, minZoom, moveView, worldPoint, zoomView, type Point, type WallView } from '../domain/wall'
import { t } from '../i18n'
import { WallSettings, type WallSettingsProps } from './WallSettings'
import './Wall.css'

const viewKey = 'arena-atlas:wall:view:v1'

function restoreView(): WallView {
  try {
    const { x, y, zoom } = JSON.parse(sessionStorage.getItem(viewKey) ?? '{}')
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(zoom) && zoom >= minZoom && zoom <= maxZoom) {
      return { x, y, zoom }
    }
  } catch { /* A private tab may disallow storage. */ }
  return initialView
}

function viewportCenter() {
  if (typeof window === 'undefined') return { x: 0, y: 0 }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

function gridGesture(points: Map<number, Point>) {
  const [a, b] = points.values()
  if (!b) return { ...a, distance: 0 }
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(b.x - a.x, b.y - a.y) }
}

function useWallNavigation() {
  const surface = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [view, setView] = useState(restoreView)
  const [center, setCenter] = useState(viewportCenter)
  const [cursor, setCursor] = useState<Point | null>(null)

  const saveView = useEffectEvent(() => {
    try { sessionStorage.setItem(viewKey, JSON.stringify(view)) } catch { /* Navigation still works in memory. */ }
  })

  useEffect(() => {
    const field = surface.current!
    function resize() {
      setCenter(viewportCenter())
      setCursor(null)
      pointers.current.clear()
    }
    function wheel(event: WheelEvent) {
      event.preventDefault()
      const mid = viewportCenter()
      const offset = { x: event.clientX - mid.x, y: event.clientY - mid.y }
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
      const factor = Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002))
      setView(current => zoomView(current, current.zoom * factor, offset))
      setCursor(offset)
    }
    function keyDown(event: KeyboardEvent) {
      const onControls = event.target instanceof Element && event.target.closest('.wall-zoom, .wall-coordinates, .wall-tools')
      if (event.target !== document.body && event.target !== field && !onControls) return
      if (document.querySelector('.atlas-wall :popover-open')) return
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const step = event.shiftKey ? 400 : 80
      switch (event.key) {
        case 'ArrowLeft': setView(v => moveView(v, { x: step, y: 0 })); break
        case 'ArrowRight': setView(v => moveView(v, { x: -step, y: 0 })); break
        case 'ArrowUp': setView(v => moveView(v, { x: 0, y: step })); break
        case 'ArrowDown': setView(v => moveView(v, { x: 0, y: -step })); break
        case '+': case '=': setView(v => zoomView(v, v.zoom * 1.25)); break
        case '-': setView(v => zoomView(v, v.zoom / 1.25)); break
        case '0': setView(v => zoomView(v, 1)); break
        case 'Home': setView(initialView); break
        default: return
      }
      setCursor(null)
      event.preventDefault()
    }
    window.addEventListener('resize', resize)
    window.addEventListener('pagehide', saveView)
    window.addEventListener('keydown', keyDown)
    field.addEventListener('wheel', wheel, { passive: false })
    return () => {
      saveView()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pagehide', saveView)
      window.removeEventListener('keydown', keyDown)
      field.removeEventListener('wheel', wheel)
    }
  }, [])

  function offset(event: PointerEvent): Point {
    return { x: event.clientX - center.x, y: event.clientY - center.y }
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.button !== 1) return
    if (pointers.current.size >= 2) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, offset(event))
    setCursor(null)
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    if (!active.has(event.pointerId)) {
      if (!active.size && event.pointerType !== 'touch') setCursor(offset(event))
      return
    }
    const before = gridGesture(active)
    active.set(event.pointerId, offset(event))
    const after = gridGesture(active)
    const ratio = before.distance && after.distance ? after.distance / before.distance : 1
    setView(v => moveView(zoomView(v, v.zoom * ratio, before), { x: after.x - before.x, y: after.y - before.y }))
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
  }

  return {
    view, setView, center, coordinates: cursor ? worldPoint(view, cursor) : view,
    handlers: {
      ref: surface, onPointerDown: start, onPointerMove: move, onPointerUp: end, onLostPointerCapture: end,
      onPointerCancel: end, onPointerLeave: () => setCursor(null),
    },
  }
}

const WallGrid = memo(function WallGrid({ view, center, grid, axes }: { view: WallView; center: Point; grid: boolean; axes: boolean }) {
  const step = gridStep(view.zoom) * view.zoom
  const x = center.x - view.x * view.zoom
  const y = center.y + view.y * view.zoom
  const showX = axes && y >= 0 && y <= center.y * 2
  const showY = axes && x >= 0 && x <= center.x * 2

  // Only the repeating tile moves. No document or SVG grows with the distance travelled.
  return <svg aria-hidden="true" className="wall-grid" width="100%" height="100%">
    {grid && <>
      <defs>
        <pattern id="wall-dots" patternUnits="userSpaceOnUse" x={x % step - step / 2} y={y % step - step / 2}
          width={step} height={step}>
          <circle cx={step / 2} cy={step / 2} r="0.95" fill="#515765" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wall-dots)" />
    </>}
    {showX && <>
      <line x2="100%" y1={y} y2={y} />
      <text x={center.x * 2 - 24} y={y - 10}>X</text>
    </>}
    {showY && <>
      <line x1={x} x2={x} y2="100%" />
      <text x={x + 10} y="26">Y</text>
    </>}
    {showX && showY && <circle cx={x} cy={y} r="3.5" stroke="#9baeee" strokeWidth="1.5" fill="#191d28" />}
  </svg>
})

function Coordinates({ point, center, onJump }: { point: Point; center: Point; onJump: (target: Point) => void }) {
  return <>
    <button className="wall-coordinates" popoverTarget="wall-jump" title={t('Перейти к координатам')} aria-label={t('Перейти к координатам')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M4 17h16m-3-3 3 3-3 3M7 20V4L4 7m3-3 3 3" />
      </svg>
      <span>X</span>{Math.round(point.x)}<span>Y</span>{Math.round(point.y)}
    </button>
    <form id="wall-jump" popover="auto" aria-label={t('Перейти к координатам')}
      onBeforeToggle={event => { if (event.newState === 'open') event.currentTarget.reset() }}
      onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        onJump({ x: Number(data.get('x')), y: Number(data.get('y')) })
        event.currentTarget.hidePopover()
      }}>
      <strong>{t('Перейти к координатам')}</strong>
      <label>X<input name="x" type="number" defaultValue={Math.round(center.x)} required min="-1000000000000" max="1000000000000" /></label>
      <label>Y<input name="y" type="number" defaultValue={Math.round(center.y)} required min="-1000000000000" max="1000000000000" /></label>
      <button type="submit">{t('Перейти')}</button>
    </form>
  </>
}

function WallViewport({ grid, axes }: { grid: boolean; axes: boolean }) {
  const { view, center, coordinates, handlers, setView } = useWallNavigation()
  return <>
    <div className="wall-surface" {...handlers} tabIndex={0} role="region" aria-label={t('Стена')}>
      <WallGrid view={view} center={center} grid={grid} axes={axes} />
    </div>
    <Coordinates center={view} point={coordinates} onJump={target => setView({ ...target, zoom: view.zoom })} />
    <div className="wall-panel wall-zoom" role="group" aria-label={t('Масштаб')}>
      <button disabled={view.zoom <= minZoom} onClick={() => setView(zoomView(view, view.zoom / 1.25))}
        aria-label={t('Уменьшить масштаб')} title={t('Уменьшить масштаб')}>−</button>
      <button className="wall-percent" onClick={() => setView(zoomView(view, 1))} title={t('Масштаб 100%')}>
        {Math.round(view.zoom * 100)}%
      </button>
      <button disabled={view.zoom >= maxZoom} onClick={() => setView(zoomView(view, view.zoom * 1.25))}
        aria-label={t('Увеличить масштаб')} title={t('Увеличить масштаб')}>+</button>
      <span className="wall-divider" />
      <button onClick={() => setView(initialView)} title={t('Вернуть начальный вид')} aria-label={t('Вернуть начальный вид')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      </button>
    </div>
  </>
}

export function Wall(settings: WallSettingsProps) {
  return <main className="atlas-wall" aria-label={t('Стена')}>
    <WallViewport grid={settings.preferences.wallGrid} axes={settings.preferences.wallAxes} />
    <h1 className="wall-title">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path fill="#819bf8" d="M16 0 20 12 32 16 20 20 16 32 12 20 0 16 12 12Z" />
        <path fill="#d8e2ff" d="M16 0v16L12 12Zm0 16 4-4 12 4Zm0 0v16l4-12Zm0 0-4 4-12-4Z" />
      </svg>
      {t('Стена')}
    </h1>
    <WallSettings {...settings} />
  </main>
}
