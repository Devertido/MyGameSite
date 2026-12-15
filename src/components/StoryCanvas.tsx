import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { choiceHeader, fitStory, graphPoint, inputY, nodeHeight, nodeWidth, sceneWidth, outputY, portY, rowHeight, sceneTypes, wirePath, zoomAt,
  type Camera, type Point, type Port, type StoryLayout, type Wire } from '../domain/storyGraph'
import type { SkillNode } from '../data/skillTrees'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'

import { TreePicture } from './TreePicture'

const modes = [['pointer', 'Выделение'], ['hand', 'Перемещение полотна'], ['branch', 'Связать сцены']] as const
type Gesture = { pointer: number; start: Point; view: Camera; moved: boolean } & (
  { kind: 'pan' } | { kind: 'node'; id: string; origin: Point } | { kind: 'wire'; port: Port }
)
type Props = {
  layout: StoryLayout; selected?: string; snap: boolean
  camera: Camera | null; onView: (camera: Camera | null) => void
  onMove: (id: string, position: Point) => void
  onWire: (wire: Wire, remove?: boolean) => void
  onSelect: (node?: SkillNode) => void
  onDelete?: () => void
  onExample: () => void
  onCreate: (parent?: string, position?: Point) => void
}

function pinAt(element: Element | null): Port | undefined {
  const pin = element?.closest<HTMLElement>('[data-port]')
  if (pin?.dataset.id) return { id: pin.dataset.id, side: pin.dataset.port === 'in' ? 'in' : 'out' }
}

export function StoryCanvas({ layout, selected, snap, camera, onView, onMove, onWire, onSelect, onCreate, onDelete, onExample }: Props) {
  const [mode, setMode] = useState<typeof modes[number][0]>('pointer')
  const surface = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ x: 800, y: 500 })
  const [drag, setDrag] = useState<{ id: string; position: Point }>()
  const [pending, setPending] = useState<Port>()
  const [cursor, setCursor] = useState<Point>()
  const [wire, setWire] = useState<Wire>()
  const gesture = useRef<Gesture | null>(null)
  const view = camera ?? fitStory(layout, size)
  const { zoom } = view
  const center = { x: size.x / 2, y: size.y / 2 }
  const entries = [...layout.values()]
  const step = zoom * 16
  const source = pending && layout.get(pending.id)
  const selectedWire = wire && layout.get(wire.to)?.node.links?.includes(wire.from) ? wire : undefined

  useLayoutEffect(() => {
    const el = surface.current!
    const resize = new ResizeObserver(() => setSize({ x: el.clientWidth, y: el.clientHeight }))
    resize.observe(el)
    return () => resize.disconnect()
  }, [])

  function local(event: { clientX: number; clientY: number }) {
    const rect = surface.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  function position(id: string) {
    return drag?.id === id ? drag.position : layout.get(id)!.position
  }
  const boxes = drag ? entries.map(entry => entry.node.id === drag.id ? { ...entry, position: drag.position } : entry) : entries
  function anchor(port: Port, index?: number): Point {
    const point = position(port.id)
    const { node, children } = layout.get(port.id)!
    return port.side === 'in' ? { x: point.x, y: point.y + inputY(node) }
      : { x: point.x + sceneWidth(node), y: point.y + outputY(node, index ?? children.length) }
  }
  function align(value: number) { return snap ? Math.round(value / 16) * 16 : Math.round(value) }
  function cancel() {
    gesture.current = null
    setDrag(undefined)
    setPending(undefined)
    setCursor(undefined)
    setWire(undefined)
  }
  function connect(start: Port, end: Port) {
    cancel()
    if (start.side === end.side) return
    onWire(start.side === 'out' ? { from: start.id, to: end.id } : { from: end.id, to: start.id })
  }
  function startWire(port: Port) {
    if (pending) { connect(pending, port); return }
    setWire(undefined)
    setPending(port)
  }
  function down(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current || (event.button !== 0 && event.button !== 1)) return
    const target = event.target as Element
    if (target.closest('[data-edge]') && event.button === 0) return
    const el = event.currentTarget
    const point = local(event)
    const interact = event.button === 0 && mode !== 'hand'
    const port = interact ? pinAt(target) : undefined
    const id = interact ? target.closest<HTMLElement>('[data-node]')?.dataset.node : undefined
    const base = { pointer: event.pointerId, start: point, view, moved: false }
    el.focus({ preventScroll: true })
    setWire(undefined)
    if (port && pending) { connect(pending, port); return }
    if (port) {
      startWire(port)
      gesture.current = { ...base, kind: 'wire', port }
    } else if (id) {
      if (pending) { connect(pending, { id, side: pending.side === 'in' ? 'out' : 'in' }); return }
      if (mode === 'branch') {
        const output: Port = { id, side: 'out' }
        startWire(output)
        gesture.current = { ...base, kind: 'wire', port: output }
      } else gesture.current = { ...base, kind: 'node', id, origin: position(id) }
    } else {
      setPending(undefined)
      setCursor(undefined)
      gesture.current = { ...base, kind: 'pan' }
    }
    el.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    const point = local(event)
    if (pending) setCursor(graphPoint(point, view))
    if (!g || g.pointer !== event.pointerId) return
    const dx = point.x - g.start.x, dy = point.y - g.start.y
    if (!g.moved && Math.hypot(dx, dy) < 4) return
    g.moved = true
    if (g.kind === 'pan') onView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy })
    if (g.kind === 'node') setDrag({ id: g.id, position: {
      x: align(g.origin.x + dx / g.view.zoom), y: align(g.origin.y + dy / g.view.zoom),
    } })
  }
  function up(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || event.pointerId !== g.pointer) return
    gesture.current = null
    setDrag(undefined)
    if (g.kind === 'pan') {
      if (!g.moved && event.button === 0 && mode === 'pointer') onSelect()
    } else if (g.kind === 'node' && layout.has(g.id)) {
      if (!g.moved) onSelect(layout.get(g.id)!.node)
      else if (drag) { onView(g.view); onMove(g.id, drag.position) }
    } else if (g.kind === 'wire' && g.moved) {
      const target = document.elementFromPoint(event.clientX, event.clientY)
      cancel()
      if (!target || !event.currentTarget.contains(target)) return
      const pin = pinAt(target)
      const id = target.closest<HTMLElement>('[data-node]')?.dataset.node
      if (pin) connect(g.port, pin)
      else if (id) connect(g.port, { id, side: g.port.side === 'in' ? 'out' : 'in' })
      else if (g.port.side === 'out') {
        const point = graphPoint(local(event), view)
        onCreate(g.port.id, { x: align(point.x), y: align(point.y - portY) })
      }
    }
  }

  function renderPin(node: SkillNode, side: Port['side'], y: number, linked: boolean) {
    const label = t(side === 'in' ? 'Вход' : 'Выход') + ' · ' + node.name
    return <button type="button" className="story-pin" data-port={side} data-id={node.id}
      data-linked={linked} aria-label={label} title={label} style={{ top: y }}
      aria-pressed={pending?.id === node.id && pending.side === side}
      onClick={e => { if (e.detail === 0) startWire({ id: node.id, side }) }} />
  }
  function detach() {
    if (selectedWire) onWire(selectedWire, true)
    cancel()
  }
  return <div className="story-viewport">
    <div ref={surface} className="story-surface" aria-label={t('Полотно сюжета')} role="region" tabIndex={0}
      style={{ backgroundPosition: view.x + 'px ' + view.y + 'px',
        backgroundSize: [step * 8, step * 8, step, step].map(n => n + 'px ' + n + 'px').join(',') }}
      data-wiring={!!pending || mode === 'branch'} data-mode={mode} onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onPointerCancel={cancel} onLostPointerCapture={() => { if (gesture.current) cancel() }}
      onKeyDown={event => {
        if (event.key === 'Escape') { cancel(); setMode('pointer') }
        if (event.key === 'Delete' && selectedWire) detach()
      }}
      onDoubleClick={event => {
        if (event.target !== event.currentTarget || mode !== 'pointer') return
        const point = graphPoint(local(event), view)
        onCreate(undefined, { x: align(point.x - nodeWidth / 2), y: align(point.y - portY) })
      }}
      onWheel={event => {
        if (!gesture.current) onView(zoomAt(view, local(event), zoom * Math.exp(-event.deltaY * .0015)))
      }}>
      <div className="story-world" style={{ transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + zoom + ')' }}>
        <svg className="story-wires" aria-hidden="true">
          {entries.flatMap(({ node, children }) => children.map((child, index) => {
            const edge = { from: node.id, to: child.id }
            const d = wirePath(anchor({ id: node.id, side: 'out' }, index), anchor({ id: child.id, side: 'in' }), boxes)
            return <g key={JSON.stringify(edge)} data-scene={child.scene === 'outcome' ? 'outcome' : node.scene ?? 'scene'} data-edge=""
              data-selected={selectedWire?.from === node.id && selectedWire.to === child.id}
              onClick={event => { if (event.altKey) onWire(edge, true); else { cancel(); setWire(edge); surface.current?.focus() } }}>
              <path className="story-line" d={d} /><path className="story-hit" d={d} />
            </g>
          }))}
          {source && cursor && <path className="story-preview" d={pending.side === 'in'
            ? wirePath(cursor, anchor(pending)) : wirePath(anchor(pending), cursor)} />}
        </svg>
        {entries.map(({ node, children, height }) => {
          const p = position(node.id)
          const type = node.scene ?? 'scene'
          return <div key={node.id} data-node={node.id} data-scene={type} className="story-node"
            data-active={selected === node.id || drag?.id === node.id}
            style={{ width: sceneWidth(node), height, left: p.x, top: p.y }}>
            <button type="button" className="story-body" aria-pressed={node.id === selected}
              onClick={e => { if (e.detail === 0) onSelect(node) }} title={node.name}
              style={{ height: type === 'choice' ? choiceHeader : nodeHeight }}>
              <span className="story-band"><StudyIcon name={type === 'choice' ? 'branch' : 'film'} /><strong>{node.name}</strong><i>•••</i></span>
              {type !== 'choice' && <TreePicture scene index={node.art ?? 3} image={node.image} />}
              <span className="story-description">{node.description}</span>
              {type !== 'choice' && <span className="story-stats">
                <span><StudyIcon name="flag" />{t(sceneTypes[type])}</span>
                <span title={t('Участники')}><StudyIcon name="people" />{node.participants?.length ?? 0}</span>
                <span title={t('Реплики')}><StudyIcon name="message" />{node.lines?.length ?? 0}</span>
              </span>}
            </button>
            {renderPin(node, 'in', inputY(node), !!node.links?.length)}
            {type === 'choice' && <>
              {children.map(child => <div className="story-option" key={child.id} style={{ height: rowHeight }}>
                <span><StudyIcon name="scroll" />{node.choices?.find(value => value.target === child.id)?.label || child.name}</span><i />
              </div>)}
              <div className="story-option story-free" style={{ height: rowHeight }}>{t('Новая ветка')}</div>
            </>}
            {renderPin(node, 'out', outputY(node, children.length), type !== 'choice' && !!children.length)}
          </div>
        })}
      </div>
    </div>
    {!layout.size && <div className="story-empty"><StudyIcon name="skills" />
      <button type="button" onClick={() => onCreate()}>{t('Добавить первую сцену')}</button>
      <button type="button" onClick={onExample}>{t('Загрузить пример «У моста»')}</button></div>}
    {selectedWire ? <button type="button" className="story-tip story-cut" onClick={detach}>{t('Разорвать связь')} ×</button>
      : pending ? <button type="button" className="story-tip" onClick={cancel}>
        {t(pending.side === 'out' ? 'Выберите вход сцены' : 'Выберите выход сцены')} ×</button>
      : null}
    <div className="story-tools">
      {modes.map(([tool, name]) => <button type="button" key={tool} aria-label={t(name)} title={t(name)}
        aria-pressed={mode === tool} onClick={() => { cancel(); setMode(tool) }}><StudyIcon name={tool} /></button>)}
      <button type="button" aria-label={t(selectedWire ? 'Разорвать связь' : 'Удалить сцену')} title={t(selectedWire ? 'Разорвать связь' : 'Удалить сцену')}
        disabled={!selectedWire && !onDelete} onClick={selectedWire ? detach : onDelete}><StudyIcon name="trash" /></button>
    </div>
    <div className="story-zoom">
      <button type="button" aria-label={t('Уменьшить масштаб')} onClick={() => onView(zoomAt(view, center, zoom / 1.2))}>−</button>
      <button type="button" title={t('Масштаб 100%')} onClick={() => onView(zoomAt(view, center, 1))}>{Math.round(zoom * 100)}%</button>
      <button type="button" aria-label={t('Увеличить масштаб')} onClick={() => onView(zoomAt(view, center, zoom * 1.2))}>+</button>
      <button type="button" title={t('Показать все сцены')} aria-label={t('Показать все сцены')} onClick={() => onView(null)}>
        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" /></svg>
      </button>
    </div>
  </div>
}
