import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { maxZoom, minZoom, singlePane, splitBounds, type WallLayout, type WallView } from '../domain/wall'
import { t } from '../i18n'

const viewKey = 'arena-atlas:wall:view:v1'

function validView(value: WallView | null): value is WallView {
  return !!value && Number.isFinite(value.x) && Number.isFinite(value.y) &&
    Number.isFinite(value.zoom) && value.zoom >= minZoom && value.zoom <= maxZoom
}

function restoreLayout(): WallLayout {
  try {
    // Keep the original single-pane session format readable.
    const { x, y, zoom, right, active, ratio } = JSON.parse(sessionStorage.getItem(viewKey) ?? '{}')
    const left = { x, y, zoom }
    return {
      left: validView(left) ? left : singlePane.left,
      right: validView(right) ? right : null,
      active: validView(right) && active === 'right' ? 'right' : 'left',
      ratio: Number.isFinite(ratio) && ratio > 0 && ratio < 1 ? ratio : 0.5,
    }
  } catch { return singlePane }
}

function viewport() {
  return typeof window === 'undefined' ? { width: 0, height: 0 } :
    { width: window.innerWidth, height: window.innerHeight }
}

export function useWallLayout() {
  const [layout, setLayout] = useState(restoreLayout)
  const [size, setSize] = useState(viewport)
  const save = useEffectEvent(() => {
    const { left, ...rest } = layout
    try { sessionStorage.setItem(viewKey, JSON.stringify({ ...left, ...rest })) } catch { /* Private tab */ }
  })

  useEffect(() => {
    function resize() { setSize(viewport()) }
    window.addEventListener('resize', resize)
    window.addEventListener('pagehide', save)
    return () => {
      save()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pagehide', save)
    }
  }, [])

  const bounds = splitBounds(size.width, layout.ratio)
  return { layout, setLayout, ...size, bounds }
}

type DividerProps = ReturnType<typeof splitBounds> & { onMove: (x: number) => void }

export function WallSplit({ min, max, position, onMove }: DividerProps) {
  const drag = useRef<{ id: number; offset: number } | null>(null)
  function move(x: number) {
    onMove(Math.max(min, Math.min(max, x)))
  }
  const middle = (min + max) / 2

  return <div className="wall-split" role="separator" tabIndex={0} style={{ left: position }}
    aria-label={t('Ширина левой части стены')} aria-orientation="vertical"
    aria-controls="wall-left wall-right" aria-valuemin={min} aria-valuemax={max} aria-valuenow={position}
    title={t('Перетащите перегородку. Двойной щелчок разделит стену поровну.')}
    onPointerDown={event => {
      if (event.button !== 0 || drag.current) return
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, offset: event.clientX - position }
    }}
    onPointerMove={event => {
      if (drag.current?.id === event.pointerId) move(event.clientX - drag.current.offset)
    }}
    onPointerUp={event => {
      if (drag.current?.id !== event.pointerId) return
      move(event.clientX - drag.current.offset)
      drag.current = null
    }}
    onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null }}
    onPointerCancel={event => { if (drag.current?.id === event.pointerId) drag.current = null }}
    onDoubleClick={() => move(middle)}
    onKeyDown={event => {
      const step = event.shiftKey ? 80 : 10
      switch (event.key) {
        case 'ArrowLeft': move(position - step); break
        case 'ArrowRight': move(position + step); break
        case 'Home': move(min); break
        case 'End': move(max); break
        case 'Enter': move(middle); break
        default: return
      }
      event.preventDefault()
    }}>
    <span aria-hidden="true" />
  </div>
}
