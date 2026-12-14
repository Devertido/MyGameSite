export type Point = { x: number; y: number }
export type WallView = Point & { zoom: number }
export const initialView: WallView = { x: 0, y: 0, zoom: 1 }
export const minZoom = 0.01
export const maxZoom = 16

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
