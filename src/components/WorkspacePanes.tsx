import { useState, type DragEvent, type ReactNode } from 'react'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'

import { currentPaneItem, type PaneDirection, type PaneItem, type PaneLayout, type WorkspacePane } from '../domain/workspacePanes'

type Area = { x: number; y: number; width: number; height: number }
const tabDragType = 'application/x-atlas-tab'

function revealActiveTab(tab: HTMLDivElement | null) {
  const strip = tab?.parentElement
  if (!tab || !strip) return
  const resize = new ResizeObserver(() => {
    const area = strip.getBoundingClientRect()
    const item = tab.getBoundingClientRect()
    if (item.left < area.left || item.width > area.width) strip.scrollLeft += item.left - area.left
    else if (item.right > area.right) strip.scrollLeft += item.right - area.right
  })
  resize.observe(strip)
  resize.observe(tab)
  return () => resize.disconnect()
}

export function WorkspacePanes({ layout, active, label, render, onActivate, onSplit, onClose, onResize,
  onNewTab, onSelectTab, onCloseTab, onMoveTab, onRenameTab, onDragOver, onDrop, hideEmptyTabs = false }: {
  layout: PaneLayout
  active: string
  label: (item: PaneItem | null) => string
  render: (pane: WorkspacePane) => ReactNode
  onActivate: (id: string) => void
  onSplit: (id: string, direction: PaneDirection, tabId?: string, sourceId?: string) => void
  onClose: (id: string) => void
  onResize: (id: string, ratio: number) => void
  onNewTab: (id: string) => void
  onSelectTab: (id: string, tab: string) => void
  onCloseTab: (id: string, tab: string) => void
  onMoveTab: (source: string, tab: string, target: string, before?: string) => void
  onRenameTab?: (pane: string, tab: string, title: string) => void
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>, id: string) => void
  hideEmptyTabs?: boolean
}) {
  const [contextTab, setContextTab] = useState<{ pane: string; tab: string } | null>(null)
  const [renaming, setRenaming] = useState<{ pane: string; tab: string } | null>(null)
  const [dropEdge, setDropEdge] = useState<{ pane: string; direction: PaneDirection } | null>(null)
  const parts: ReactNode[] = []
  function dropTab(event: DragEvent<HTMLElement>, target: string, before?: string) {
    const raw = event.dataTransfer.getData(tabDragType)
    if (!raw) return false
    event.preventDefault()
    event.stopPropagation()
    const [source, tab] = raw.split(' ')
    if (source && tab) {
      if (!before && dropEdge?.pane === target) onSplit(target, dropEdge.direction, tab, source)
      else onMoveTab(source, tab, target, before)
    }
    setDropEdge(null)
    return true
  }

  function place(node: PaneLayout, area: Area) {
    const { x, y, width, height } = area
    if ('tabs' in node) {
      const item = currentPaneItem(node)
      const title = (node.tabs.find(tab => tab.id === node.activeTab)?.title ?? label(item)) || t('Пустое окно')
      const picked = contextTab?.pane === node.id ? contextTab.tab : undefined
      const renameTarget = node.tabs.find(tab => tab.id === (picked ?? node.activeTab) && tab.item)
      parts.push(<section key={node.id} className="workspace-pane" aria-label={title} data-active={node.id === active}
        data-empty={!item}
        data-drop-edge={dropEdge?.pane === node.id ? dropEdge.direction : undefined}
        style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
        onFocus={() => onActivate(node.id)} onPointerDown={() => onActivate(node.id)}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes(tabDragType)) { onDragOver(event); return }
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          const rect = event.currentTarget.getBoundingClientRect()
          const x = (event.clientX - rect.left) / rect.width
          const y = (event.clientY - rect.top) / rect.height
          const direction = y > .78 ? 'down' : y > .2 && x > .8 ? 'right' : null
          setDropEdge(current => current?.pane === node.id && current.direction === direction ? current
            : direction ? { pane: node.id, direction } : null)
        }} onDragLeave={event => {
          if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
          setDropEdge(current => current?.pane === node.id ? null : current)
        }} onDrop={event => { if (!dropTab(event, node.id)) onDrop(event, node.id) }}>
        <header className="workspace-pane-header">
          <div className="workspace-tabs" role="group" aria-label={t('Вкладки окна')}>
            {(hideEmptyTabs ? node.tabs.filter(tab => tab.item !== null) : node.tabs).map(tab => {
              const tabTitle = tab.title ?? label(tab.item)
              const accessibleTitle = tabTitle || t('Новая вкладка')
              const editing = renaming?.pane === node.id && renaming.tab === tab.id
              return <div className="workspace-tab" key={tab.id} data-selected={node.activeTab === tab.id}
                ref={hideEmptyTabs && node.activeTab === tab.id ? revealActiveTab : undefined}
                draggable={!editing} onDragStart={event => {
                  event.dataTransfer.setData(tabDragType, `${node.id} ${tab.id}`)
                  event.dataTransfer.effectAllowed = 'move'
                }} onDragEnd={() => setDropEdge(null)} onDrop={event => dropTab(event, node.id, tab.id)}
                onContextMenu={event => {
                  event.preventDefault()
                  const menu = event.currentTarget.closest('header')?.querySelector('details')
                  if (menu) menu.open = true
                  setContextTab({ pane: node.id, tab: tab.id })
                }}>
                {editing ? <input className="workspace-tab-name" aria-label={t('Название вкладки')}
                  title={t('Enter — сохранить, Esc — отменить')} maxLength={120} defaultValue={tabTitle}
                  autoFocus onFocus={event => event.currentTarget.select()} onBlur={() => setRenaming(null)}
                  onKeyDown={event => {
                    if (event.key !== 'Enter' && event.key !== 'Escape') return
                    event.preventDefault()
                    event.stopPropagation()
                    if (event.key === 'Enter') onRenameTab?.(node.id, tab.id, event.currentTarget.value)
                    setRenaming(null)
                  }} /> : <button type="button" className="workspace-tab-title" title={accessibleTitle} aria-label={accessibleTitle}
                  aria-pressed={node.activeTab === tab.id} onClick={() => onSelectTab(node.id, tab.id)}
                  onDoubleClick={onRenameTab && tab.item ? () => setRenaming({ pane: node.id, tab: tab.id }) : undefined}>{accessibleTitle}</button>}
                <button type="button" className="workspace-tab-close" aria-label={`${t('Закрыть вкладку')} «${accessibleTitle}»`}
                  onClick={() => onCloseTab(node.id, tab.id)}>×</button>
              </div>
            })}
          </div>
          <button type="button" className="workspace-new-tab" title={t('Новая вкладка')} aria-label={t('Новая вкладка')}
            onClick={() => onNewTab(node.id)}>+</button>
          <details className="workspace-pane-menu">
            <summary aria-label={t('Действия окна')} title={t('Действия окна')} onClick={() => setContextTab(null)}>⋯</summary>
            <div>
              {onRenameTab && renameTarget && <button type="button" className="workspace-split-action" onClick={event => {
                event.currentTarget.closest('details')!.open = false
                setRenaming({ pane: node.id, tab: renameTarget.id })
                setContextTab(null)
              }}><StudyIcon name="pencil" />{t('Переименовать вкладку')}</button>}
              {(['right', 'down'] as const).map(direction => <button key={direction} type="button" onClick={event => {
                event.currentTarget.closest('details')!.open = false
                onSplit(node.id, direction, picked)
                setContextTab(null)
              }} className="workspace-split-action"><StudyIcon name={direction === 'right' ? 'splitRight' : 'splitDown'} />
                {t(direction === 'right' ? 'Разделить вправо' : 'Разделить вниз')}
              </button>)}
              {node.id !== 'main' && <button type="button" onClick={() => onClose(node.id)}>{t('Закрыть окно')}</button>}
            </div>
          </details>
          {node.id !== 'main' && <button type="button" className="workspace-close-pane" title={t('Закрыть окно')}
            aria-label={t('Закрыть окно')} onClick={() => onClose(node.id)}>×</button>}
        </header>
        <div className="workspace-pane-body">{render(node)}</div>
      </section>)
      return
    }
    const vertical = node.direction === 'right'
    const offset = (vertical ? width : height) * node.ratio
    const bounded = (ratio: number) => Math.max(.2, Math.min(.8, ratio))
    parts.push(<div key={node.id} className="workspace-divider" data-direction={node.direction} role="separator" tabIndex={0}
      aria-label={t('Размер окна')} aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuemin={20} aria-valuemax={80} aria-valuenow={Math.round(node.ratio * 100)}
      style={vertical ? { left: `${x + offset}%`, top: `${y}%`, height: `${height}%` }
        : { left: `${x}%`, top: `${y + offset}%`, width: `${width}%` }}
      onPointerDown={event => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const rect = event.currentTarget.parentElement!.getBoundingClientRect()
        const percent = vertical ? (event.clientX - rect.left) / rect.width : (event.clientY - rect.top) / rect.height
        onResize(node.id, bounded((percent * 100 - (vertical ? x : y)) / (vertical ? width : height)))
      }}
      onDoubleClick={() => onResize(node.id, .5)}
      onKeyDown={event => {
        const decrease = vertical ? 'ArrowLeft' : 'ArrowUp'
        const increase = vertical ? 'ArrowRight' : 'ArrowDown'
        if (event.key !== decrease && event.key !== increase) return
        event.preventDefault()
        onResize(node.id, bounded(node.ratio + (event.key === increase ? .05 : -.05)))
      }} />)
    place(node.first, vertical ? { ...area, width: offset } : { ...area, height: offset })
    place(node.second, vertical ? { ...area, x: x + offset, width: width - offset }
      : { ...area, y: y + offset, height: height - offset })
  }
  place(layout, { x: 0, y: 0, width: 100, height: 100 })
  return <div className="wall-workspace workspace-panes">{parts}</div>
}
