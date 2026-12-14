import { useEffect, useEffectEvent, useMemo, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { buildMarkdownGraph } from '../data/markdownPages'
import type { ObsidianNote } from '../domain/obsidian'
import { initialView, moveView, zoomView, type Point, type WallView } from '../domain/wall'
import { t } from '../i18n'
import { ContextTools } from './WallToolbar'

type GraphProps = {
  pages: ObsidianNote[]
  storageKey: string
  toolbarHost: HTMLElement | null
  onOpen: (id: string) => void
  onActivate: () => void
  onLink: (source: string, target: string) => void
}
type Layout = { view: WallView; moved: Map<string, Point>; labels: boolean }
type Drag = {
  pointer: number
  start: Point
  origin: Layout
  node?: Point & { id: string }
  moved: boolean
}

function loadLayout(key: string): Layout {
  try {
    const { view, moved, labels } = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    const valid = (p: Point) => p && Number.isFinite(p.x) && Number.isFinite(p.y)
    if (valid(view) && view.zoom >= .25 && view.zoom <= 5 && Array.isArray(moved)
        && moved.every(([id, p]) => typeof id === 'string' && valid(p))) {
      return { view, moved: new Map(moved), labels: labels === true }
    }
  } catch { /* A stale or unavailable session should not prevent opening a graph. */ }
  return { view: initialView, moved: new Map(), labels: false }
}

function arrange(pages: ObsidianNote[]) {
  const { nodes, edges } = buildMarkdownGraph(pages)
  const degrees = new Map<string, number>()
  for (const { source, target } of edges) {
    degrees.set(source, (degrees.get(source) ?? 0) + 1)
    degrees.set(target, (degrees.get(target) ?? 0) + 1)
  }
  const positions = nodes.sort((a, b) => (degrees.get(b.id) ?? 0) - (degrees.get(a.id) ?? 0) || a.id.localeCompare(b.id))
    .map((node, index) => {
      const angle = index * Math.PI * (3 - Math.sqrt(5))
      const radius = nodes.length === 1 ? 0 : 40 * Math.sqrt(index / (nodes.length - 1))
      return { ...node, x: radius * Math.cos(angle), y: -radius * Math.sin(angle) }
    })
  return { positions, degrees, edges }
}

export function MarkdownGraph({ pages, storageKey, toolbarHost, onActivate, onOpen, onLink }: GraphProps) {
  const { positions, edges, degrees } = useMemo(() => arrange(pages), [pages])
  const [layout, setLayout] = useState(() => loadLayout(storageKey))
  const [selected, select] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [linkError, setLinkError] = useState('')
  const area = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const { view, moved, labels } = layout
  const nodes = positions.map(node => {
    const point = moved.get(node.id) ?? node
    return { ...node, point, x: 50 + (point.x - view.x) * view.zoom, y: 50 - (point.y - view.y) * view.zoom }
  })
  const byId = new Map(nodes.map(node => [node.id, node]))
  const picked = selected ? byId.get(selected) : undefined

  function commit(next: Layout) {
    setLayout(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ ...next, moved: [...next.moved] }))
    } catch { /* Keep dragging available without storage. */ }
  }

  function zoom(factor: number, anchor?: Point) {
    const requested = Math.max(.25, Math.min(5, view.zoom * factor))
    commit({ ...layout, view: zoomView(view, requested, anchor) })
  }

  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault()
    if (drag.current || !area.current) return
    onActivate()
    const rect = area.current.getBoundingClientRect()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1
    zoom(Math.exp(-event.deltaY * unit * .002), {
      x: 100 * (event.clientX - rect.left) / rect.width - 50,
      y: 100 * (event.clientY - rect.top) / rect.height - 50,
    })
  })
  const empty = !nodes.length
  useEffect(() => {
    const field = area.current
    field?.addEventListener('wheel', wheel, { passive: false })
    return () => field?.removeEventListener('wheel', wheel)
  }, [empty])

  function start(event: PointerEvent<HTMLDivElement>) {
    if (drag.current || (event.button !== 0 && event.button !== 1)) return
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-node]')
    const node = event.button === 0 && button ? byId.get(button.dataset.node!) : undefined
    const target = node && button ? button : event.currentTarget
    target.setPointerCapture(event.pointerId)
    target.focus({ preventScroll: true })
    if (event.button === 1) event.preventDefault()
    suppressClick.current = false
    select(node?.id ?? null)
    drag.current = { pointer: event.pointerId, origin: layout, moved: false,
      start: { x: event.clientX, y: event.clientY }, node: node && { id: node.id, ...node.point } }
  }

  function move(event: PointerEvent<HTMLDivElement>, finish = false) {
    const d = drag.current
    if (!d || d.pointer !== event.pointerId) return
    if (finish) drag.current = null
    const dx = event.clientX - d.start.x, dy = event.clientY - d.start.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = suppressClick.current = true
    const rect = event.currentTarget.getBoundingClientRect()
    const delta = { x: 100 * dx / rect.width, y: 100 * dy / rect.height }
    const next = { ...d.origin }
    if (d.node) {
      next.moved = new Map(next.moved)
      next.moved.set(d.node.id, { x: d.node.x + delta.x / next.view.zoom, y: d.node.y - delta.y / next.view.zoom })
    } else next.view = moveView(next.view, delta)
    if (finish) commit(next)
    else setLayout(next)
  }

  function cancel() {
    if (!drag.current) return
    setLayout(drag.current.origin)
    drag.current = null
    suppressClick.current = true
  }

  if (empty) return <p className="markdown-graph-empty">{t('В проекте пока нет Markdown-страниц.')}</p>
  return <>
    {toolbarHost && createPortal(<ContextTools title={picked ? 'Инструменты узла' : 'Инструменты графа'} actions={[
      ...(picked ? [
        { icon: 'open' as const, label: 'Открыть страницу узла', run: () => onOpen(picked.id) },
        { icon: 'center' as const, label: 'В центр экрана', run: () => commit({ ...layout, view: { x: picked.point.x, y: picked.point.y, zoom: view.zoom } }) },
        { icon: 'restore' as const, label: 'Вернуть узел на место', disabled: !moved.has(picked.id), run: () => {
          const next = new Map(moved)
          next.delete(picked.id)
          commit({ ...layout, moved: next })
        } },
        { icon: 'clear' as const, label: 'Снять выделение', run: () => select(null) },
      ] : []),
      { icon: 'zoomIn', label: 'Увеличить масштаб', disabled: view.zoom >= 5, run: () => zoom(1.25) },
      { icon: 'zoomOut', label: 'Уменьшить масштаб', disabled: view.zoom <= .25, run: () => zoom(.8) },
      { icon: 'labels', label: 'Показать названия страниц', pressed: labels, run: () => commit({ ...layout, labels: !labels }) },
      { icon: 'center', label: 'Вернуть начальный вид', run: () => commit({ ...layout, view: initialView }) },
      ...(!picked ? [{ icon: 'restore' as const, label: 'Сбросить расположение узлов', disabled: !moved.size,
        run: () => commit({ ...layout, view: initialView, moved: new Map() }) }] : []),
    ]} />, toolbarHost)}
    <div ref={area} className="markdown-graph" role="group" aria-label={t('Граф связей')} tabIndex={0}
      aria-description={t('Перетащите узел или фон. Щелчок открывает страницу, Shift и щелчок выделяют узел.')}
      data-labels={labels} onPointerDown={start} onPointerMove={event => move(event)}
      onPointerUp={event => move(event, true)} onLostPointerCapture={event => {
        if (drag.current?.pointer === event.pointerId) cancel()
      }} onPointerCancel={cancel} onKeyDown={event => {
        if (event.key === 'Escape') { cancel(); select(null) }
        if (event.key === 'Home') commit({ ...layout, view: initialView })
      }}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {edges.map(({ source, target, count }) => {
          const from = byId.get(source)!
          const to = byId.get(target)!
          return <line key={JSON.stringify([source, target])} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
            data-highlight={source === selected || target === selected}
            strokeWidth={Math.min(3, 1 + (count - 1) * .35)} vectorEffect="non-scaling-stroke" />
        })}
      </svg>
      {nodes.map(node => <button key={node.id} type="button" className="markdown-graph-node"
        data-node={node.id} aria-pressed={node.id === selected} aria-label={node.title}
        style={{ left: node.x + '%', top: node.y + '%' }}
        onFocus={() => select(node.id)} onClick={event => {
          if (event.detail && suppressClick.current) return
          if (event.shiftKey) select(node.id)
          else onOpen(node.id)
        }}>
        <span className="markdown-graph-dot" style={{ width: 8 + Math.min(9, degrees.get(node.id) ?? 0) }} aria-hidden="true" />
        <span className="markdown-graph-label" aria-hidden="true">{node.title}</span>
      </button>)}
    </div>
    <div className="markdown-graph-links">
      {!edges.length && <p>{t('Линии появятся, когда одна заметка будет ссылаться на другую.')}</p>}
      {pages.length > 1 && !linking && <button type="button" onClick={() => { setLinkError(''); setLinking(true) }}>
        {t('Связать заметки')}
      </button>}
      {linking && <form onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        try {
          onLink(String(data.get('source')), String(data.get('target')))
          setLinking(false)
        } catch (issue) {
          setLinkError(issue instanceof Error ? issue.message : 'Не удалось сохранить страницу.')
        }
      }}>
        <label>{t('Откуда')}<select name="source" required defaultValue={picked?.id ?? ''}>
          <option value="" disabled>{t('Выберите заметку')}</option>
          {pages.map(page => <option key={page.path} value={page.path}>{page.title}</option>)}
        </select></label>
        <label>{t('Куда')}<select name="target" required defaultValue="">
          <option value="" disabled>{t('Выберите заметку')}</option>
          {pages.map(page => <option key={page.path} value={page.path}>{page.title}</option>)}
        </select></label>
        <div>
          <button type="submit">{t('Связать заметки')}</button>
          <button type="button" onClick={() => setLinking(false)}>{t('Отмена')}</button>
        </div>
        {linkError && <p role="alert">{t(linkError)}</p>}
      </form>}
    </div>
  </>
}
