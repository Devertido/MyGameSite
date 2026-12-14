import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { maxZoom, minZoom, singlePane, splitBounds, type WallLayout, type WallView } from '../domain/wall'

const viewPrefix = 'arena-atlas:wall:view:v1'

function validView(value: WallView | null): value is WallView {
  return !!value && Number.isFinite(value.x) && Number.isFinite(value.y) &&
    Number.isFinite(value.zoom) && value.zoom >= minZoom && value.zoom <= maxZoom
}

function restoreLayout(viewKey: string): WallLayout {
  try {
    // Keep the original single-pane session format readable.
    const { x, y, zoom, right, ratio } = JSON.parse(sessionStorage.getItem(viewKey) ?? '{}')
    const left = { x, y, zoom }
    return {
      left: validView(left) ? left : singlePane.left,
      right: validView(right) ? singlePane.left : null,
      active: 'left',
      ratio: Number.isFinite(ratio) && ratio > 0 && ratio < 1 ? ratio : 0.5,
    }
  } catch { return singlePane }
}

export function useWallLayout(projectId: string, persist: boolean) {
  const viewKey = projectId === 'default' ? viewPrefix : viewPrefix + ':' + projectId
  const [layout, setLayout] = useState(() => persist ? restoreLayout(viewKey) : singlePane)
  const workspace = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const save = useEffectEvent(() => {
    const { left, ...rest } = layout
    try { sessionStorage.setItem(viewKey, JSON.stringify({ ...left, ...rest })) } catch { /* Private tab */ }
  })

  useLayoutEffect(() => {
    const field = workspace.current!
    function measure() {
      setSize({ width: field.clientWidth, height: field.clientHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!persist) return
    window.addEventListener('pagehide', save)
    return () => {
      save()
      window.removeEventListener('pagehide', save)
    }
  }, [persist])

  const bounds = splitBounds(size.width, layout.ratio)
  return { workspace, layout, setLayout, ...size, bounds }
}
