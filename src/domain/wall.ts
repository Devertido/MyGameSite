export type Point = { x: number; y: number }
export type WallView = Point & { zoom: number }
export const initialView: WallView = { x: 0, y: 0, zoom: 1 }
export const minZoom = 0.01
export const maxZoom = 16

export type WallLayout = {
  left: WallView
  right: WallView | null
  active: 'left' | 'right'
  ratio: number
}

export const singlePane: WallLayout = { left: initialView, right: null, active: 'left', ratio: 0.5 }

export function toggleSplit(layout: WallLayout): WallLayout {
  if (!layout.right) return { ...layout, right: layout.left }
  const left = layout.active === 'right' ? layout.right : layout.left
  return { ...layout, left, right: null, active: 'left' }
}

export function splitBounds(width: number, ratio: number) {
  // Leave enough working room on both sides, including on narrow touch screens.
  const min = Math.min(240, Math.round(width * 0.35))
  const max = width - min
  return { min, max, position: Math.max(min, Math.min(max, Math.round(width * ratio))) }
}

export function paneOffset(client: Point, left: number, center: Point): Point {
  return { x: client.x - left - center.x, y: client.y - center.y }
}

// The view stores the world coordinates of the viewport centre. Screen Y points down.
export function worldPoint(view: WallView, offset: Point): Point {
  return { x: view.x + offset.x / view.zoom, y: view.y - offset.y / view.zoom }
}

export function moveView(view: WallView, delta: Point): WallView {
  return { x: view.x - delta.x / view.zoom, y: view.y + delta.y / view.zoom, zoom: view.zoom }
}

export function zoomView(view: WallView, requestedZoom: number, offset: Point = { x: 0, y: 0 }): WallView {
  const zoom = Math.max(minZoom, Math.min(maxZoom, requestedZoom))
  if (zoom === view.zoom) return view
  return moveView({ ...worldPoint(view, offset), zoom }, offset)
}

// Every coarser grid uses a subset of the finer grid's points.
export function gridStep(zoom: number) {
  return 20 / 2 ** Math.round(Math.log2(zoom))
}
