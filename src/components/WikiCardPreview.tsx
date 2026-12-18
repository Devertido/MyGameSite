import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { shortWikiDescription, type WikiTarget } from '../domain/wikiLinks'
import type { MiniCardPreview } from '../domain/referenceCards'
import { MiniCard } from './MiniCard'
import './WikiCardPreview.css'

const fallback: Record<string, string> = { Персонажи: 'characters', События: 'timeline', 'Фракции и организации': 'locations', Летописи: 'timeline', Предметы: 'items', Локации: 'locations', Фамилии: 'surnames', Расы: 'races', Род: 'dynasties', Классы: 'classes', Заклинания: 'spells', Способности: 'abilities', Культуры: 'cultures', Верования: 'faiths', Бестиарий: 'bestiary' }
function MiniTooltip({ preview, anchor, hold, leave }: {
  preview: MiniCardPreview; anchor: Element; hold: () => void; leave: () => void
}) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    function position() {
      const box = anchor.getBoundingClientRect()
      const width = node.offsetWidth, height = node.offsetHeight
      const side = anchor.closest('.population-row') || (box.bottom + 19 + height > innerHeight && box.top < height + 19)
      const right = side && box.right + width + 24 <= innerWidth
      const left = side && !right && box.left >= width + 24
      const x = right ? box.right + 12 : left ? box.left - width - 12 : box.left
      const y = left || right ? box.top : box.bottom + 19 + height <= innerHeight ? box.bottom + 7 : box.top - height - 7
      node.style.left = Math.max(12, Math.min(x, innerWidth - width - 12)) + 'px'
      node.style.top = Math.max(12, Math.min(y, innerHeight - height - 12)) + 'px'
      node.style.pointerEvents = node.scrollHeight > node.clientHeight ? 'auto' : 'none'
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(node)
    window.addEventListener('resize', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
    }
  }, [anchor, preview])
  return <aside ref={ref} data-wiki-preview className="wiki-mini-preview" role="tooltip"
    onPointerEnter={hold} onPointerLeave={leave}>
    <MiniCard preview={preview} />
  </aside>
}

export function WikiCardPreview({ entries, previews, children }: {
  entries?: Map<string, WikiTarget>; previews?: ReadonlyMap<string, MiniCardPreview>; children: ReactNode
}) {
  const [active, setActive] = useState<({ entry: WikiTarget; x: number; y: number } | { preview: MiniCardPreview; anchor: Element }) & { container: HTMLElement } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  function leave() { clearTimeout(timer.current); timer.current = setTimeout(() => setActive(null), 180) }
  function show(target: EventTarget | null) {
    if (!(target instanceof Element) || target.closest('[data-wiki-preview]')) return
    const anchor = target.closest('a[href], [data-card-preview]')
    if (!anchor) return
    const key = anchor.getAttribute('data-card-preview') ?? anchor.getAttribute('href') ?? ''
    const preview = previews?.get(key)
    const entry = entries?.get(key)
    if (!preview && !entry) return
    // A modal dialog is above portals mounted in the document body.
    const container = anchor.closest('dialog') ?? document.body
    clearTimeout(timer.current)
    if (preview) {
      setActive({ preview, anchor, container })
    } else if (entry) {
      const box = anchor.getBoundingClientRect()
      const x = Math.max(12, Math.min(box.left, window.innerWidth - 340 - 12))
      const y = Math.max(12, Math.min(box.bottom + 372 <= window.innerHeight ? box.bottom + 7 : box.top - 372, window.innerHeight - 377))
      setActive({ entry, x, y, container })
    }
  }
  return <div style={{ display: 'contents' }} onPointerOver={event => show(event.target)} onPointerOut={event => {
    if ((event.target as Element).closest?.('a[href], [data-card-preview]')) leave()
  }} onFocus={event => show(event.target)} onBlur={leave} onKeyDown={event => { if (event.key === 'Escape') setActive(null) }}>
    {children}
    {active && createPortal('preview' in active
      ? <MiniTooltip preview={active.preview} anchor={active.anchor} hold={() => clearTimeout(timer.current)} leave={leave} />
      : <aside data-wiki-preview className="wiki-card-preview" role="dialog" aria-label={`Кратко: ${active.entry.name}`} style={{ left: active.x, top: active.y }} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={leave} onFocus={() => clearTimeout(timer.current)} onBlur={leave}>
      <img src={active.entry.image || `${import.meta.env.BASE_URL}reference-art/${fallback[active.entry.section] ?? 'locations'}.png`} alt="" />
      <h3>{active.entry.name}</h3><p>{shortWikiDescription(active.entry.description) || active.entry.section}</p><a href={active.entry.href} onClick={() => setActive(null)}>Открыть статью →</a>
    </aside>, active.container)}
  </div>
}
