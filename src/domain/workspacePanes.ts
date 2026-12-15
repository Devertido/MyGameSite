export type PaneDirection = 'right' | 'down'
export type PaneItem = { kind: 'wall' | 'page' | 'graph' | 'lore'; id: string }
export type WorkspaceTab = { id: string; item: PaneItem | null; title?: string }
export type WorkspacePane = { id: string; tabs: WorkspaceTab[]; activeTab: string }
export type PaneLayout = WorkspacePane | {
  id: string; direction: PaneDirection; ratio: number; first: PaneLayout; second: PaneLayout
}

export function makePane(id: string, tab: WorkspaceTab = { id: `${id}-initial`, item: null }): WorkspacePane {
  return { id, tabs: [tab], activeTab: tab.id }
}

export function currentPaneItem(pane: WorkspacePane | undefined) {
  return pane?.tabs.find(tab => tab.id === pane.activeTab)?.item ?? null
}

export function findPane(layout: PaneLayout, id: string): WorkspacePane | undefined {
  return 'tabs' in layout ? (layout.id === id ? layout : undefined)
    : findPane(layout.first, id) ?? findPane(layout.second, id)
}

export function changePane(layout: PaneLayout, id: string, change: (pane: PaneLayout) => PaneLayout): PaneLayout {
  if (layout.id === id) return change(layout)
  if ('tabs' in layout) return layout
  return { ...layout, first: changePane(layout.first, id, change), second: changePane(layout.second, id, change) }
}

export function closePane(layout: PaneLayout, id: string): PaneLayout {
  if ('tabs' in layout) return layout
  if (layout.first.id === id) return layout.second
  if (layout.second.id === id) return layout.first
  return { ...layout, first: closePane(layout.first, id), second: closePane(layout.second, id) }
}

export function openPaneItem(pane: WorkspacePane, item: PaneItem, id: string, newTab = false): WorkspacePane {
  const existing = pane.tabs.find(tab => tab.item?.kind === item.kind && tab.item.id === item.id)
  if (existing) return { ...pane, activeTab: existing.id }
  if (newTab) return { ...pane, tabs: [...pane.tabs, { id, item }], activeTab: id }
  return { ...pane, tabs: pane.tabs.map(tab => tab.id === pane.activeTab ? { id: tab.id, item } : tab) }
}

export function renamePaneTab(pane: WorkspacePane, id: string, title: string): WorkspacePane {
  const name = title.trim().slice(0, 120)
  return { ...pane, tabs: pane.tabs.map(tab => tab.id === id && tab.item ? { ...tab, title: name || undefined } : tab) }
}

export function removePaneTab(pane: WorkspacePane, id: string): WorkspacePane {
  const index = pane.tabs.findIndex(tab => tab.id === id)
  if (index < 0) return pane
  const tabs = pane.tabs.filter(tab => tab.id !== id)
  if (!tabs.length) return makePane(pane.id)
  return { ...pane, tabs, activeTab: pane.activeTab === id ? tabs[Math.min(index, tabs.length - 1)].id : pane.activeTab }
}

export function closeDocumentTabs(layout: PaneLayout, target: PaneItem): PaneLayout {
  if ('tabs' in layout) {
    return layout.tabs.reduce((pane, tab) => tab.item?.kind === target.kind && tab.item.id === target.id
      ? removePaneTab(pane, tab.id) : pane, layout)
  }
  return { ...layout, first: closeDocumentTabs(layout.first, target), second: closeDocumentTabs(layout.second, target) }
}

export function mapPaneItems(layout: PaneLayout, map: (item: PaneItem) => PaneItem | null): PaneLayout {
  if ('tabs' in layout) return { ...layout, tabs: layout.tabs.map(tab => ({ ...tab, item: tab.item && map(tab.item) })) }
  return { ...layout, first: mapPaneItems(layout.first, map), second: mapPaneItems(layout.second, map) }
}

export function movePaneTab(layout: PaneLayout, sourceId: string, tabId: string, targetId: string, before?: string) {
  const source = findPane(layout, sourceId)
  const target = findPane(layout, targetId)
  const tab = source?.tabs.find(item => item.id === tabId)
  if (!source || !target || !tab || before === tabId) return layout
  if (sourceId !== targetId) layout = changePane(layout, sourceId, () => removePaneTab(source, tabId))
  return changePane(layout, targetId, () => {
    const tabs = target.tabs.filter(item => item.id !== tabId)
    const index = tabs.findIndex(item => item.id === before)
    tabs.splice(index < 0 ? tabs.length : index, 0, tab)
    return { ...target, tabs, activeTab: tabId }
  })
}

export function splitPaneLayout(layout: PaneLayout, id: string, direction: PaneDirection, groupId: string, newId: string,
  tabId?: string, sourceId = id): PaneLayout {
  const source = findPane(layout, sourceId)
  const target = findPane(layout, id)
  if (!target) return layout
  const tab = source?.tabs.find(item => item.id === tabId)
  if (source && tab) layout = changePane(layout, sourceId, () => removePaneTab(source, tab.id))
  return changePane(layout, id, first => ({
    id: groupId, direction, ratio: .5, first, second: makePane(newId, tab),
  }))
}

export function parsePaneLayout(raw: string): PaneLayout | null {
  const ids = new Set<string>()
  function valid(value: unknown, depth: number): value is PaneLayout {
    if (depth > 24 || !value || typeof value !== 'object' || !('id' in value)
      || typeof value.id !== 'string' || !value.id || ids.has(value.id)) return false
    ids.add(value.id)
    if ('tabs' in value) {
      if (!Array.isArray(value.tabs) || !('activeTab' in value)) return false
      const tabs = new Set<string>()
      for (const tab of value.tabs) {
        if (!tab || typeof tab.id !== 'string' || !tab.id || tabs.has(tab.id)
          || tab.title !== undefined && (typeof tab.title !== 'string' || tab.title.length > 120)
          || tab.item !== null && (!tab.item || typeof tab.item.id !== 'string' || !['wall', 'page', 'graph', 'lore'].includes(tab.item.kind))) return false
        tabs.add(tab.id)
      }
      return typeof value.activeTab === 'string' && tabs.has(value.activeTab)
    }
    return 'direction' in value && (value.direction === 'right' || value.direction === 'down')
      && 'ratio' in value && typeof value.ratio === 'number' && value.ratio >= .2 && value.ratio <= .8
      && 'first' in value && 'second' in value && valid(value.first, depth + 1) && valid(value.second, depth + 1)
  }
  try {
    const value: unknown = JSON.parse(raw)
    return valid(value, 0) && findPane(value, 'main') ? value : null
  } catch { return null }
}

