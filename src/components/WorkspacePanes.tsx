import type { DragEvent, ReactNode } from 'react'
import { t } from '../i18n'

import type { PaneDirection, PaneLayout, WorkspacePane } from '../domain/workspacePanes'

type Area = { x: number; y: number; width: number; height: number }

export function WorkspacePanes({ layout, active, label, render, onActivate, onSplit, onClose, onResize, onDragOver, onDrop }: {
  layout: PaneLayout
  active: string
  label: (pane: WorkspacePane) => string
  render: (pane: WorkspacePane) => ReactNode
  onActivate: (id: string) => void
  onSplit: (id: string, direction: PaneDirection) => void
  onClose: (id: string) => void
  onResize: (id: string, ratio: number) => void
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>, id: string) => void
}) {
  const parts: ReactNode[] = []
  function place(node: PaneLayout, area: Area) {
    const { x, y, width, height } = area
    if ('item' in node) {
      const title = label(node)
      parts.push(<section key={node.id} className="workspace-pane" aria-label={title} data-active={node.id === active}
        style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
        onFocus={() => onActivate(node.id)} onPointerDown={() => onActivate(node.id)}
        onDragOver={onDragOver} onDrop={event => onDrop(event, node.id)}>
        <header className="workspace-pane-header">
          <span title={title}>{title}</span>
          <details className="workspace-pane-menu">
            <summary aria-label={t('Действия окна')} title={t('Действия окна')}>⋯</summary>
            <div>
              {(['right', 'down'] as const).map(direction => <button key={direction} type="button" onClick={event => {
                event.currentTarget.closest('details')!.open = false
                onSplit(node.id, direction)
              }}>{t(direction === 'right' ? 'Разделить вправо' : 'Разделить вниз')}</button>)}
              {node.id !== 'main' && <button type="button" onClick={() => onClose(node.id)}>{t('Закрыть окно')}</button>}
            </div>
          </details>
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
