import { useEffect, useEffectEvent, useState } from 'react'
import { maxZoom, minZoom, singlePane, splitBounds, type WallLayout, type WallView } from '../domain/wall'

const viewPrefix = 'arena-atlas:wall:view:v1'

function validView(value: WallView | null): value is WallView {
  return !!value && Number.isFinite(value.x) && Number.isFinite(value.y) &&
    Number.isFinite(value.zoom) && value.zoom >= minZoom && value.zoom <= maxZoom
}

function restoreLayout(viewKey: string): WallLayout {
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

export function useWallLayout(projectId: string) {
  const viewKey = projectId === 'default' ? viewPrefix : viewPrefix + ':' + projectId
  const [layout, setLayout] = useState(() => restoreLayout(viewKey))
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
