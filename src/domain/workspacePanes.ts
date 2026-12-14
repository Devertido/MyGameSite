export type PaneDirection = 'right' | 'down'
export type PaneItem = { kind: 'wall' | 'page'; id: string }
export type WorkspacePane = { id: string; item: PaneItem | null }
export type PaneLayout = WorkspacePane | {
  id: string; direction: PaneDirection; ratio: number; first: PaneLayout; second: PaneLayout
}

export const firstPane: PaneLayout = { id: 'main', item: null }

export function changePane(layout: PaneLayout, id: string, change: (pane: PaneLayout) => PaneLayout): PaneLayout {
  if (layout.id === id) return change(layout)
  if ('item' in layout) return layout
  return { ...layout, first: changePane(layout.first, id, change), second: changePane(layout.second, id, change) }
}

export function closePane(layout: PaneLayout, id: string): PaneLayout {
  if ('item' in layout) return layout
  if (layout.first.id === id) return layout.second
  if (layout.second.id === id) return layout.first
  return { ...layout, first: closePane(layout.first, id), second: closePane(layout.second, id) }
}

