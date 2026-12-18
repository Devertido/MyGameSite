import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { shortWikiDescription, type WikiTarget } from '../domain/wikiLinks'
import type { MiniCardPreview } from '../domain/referenceCards'
import { MiniCard } from './MiniCard'
import './WikiCardPreview.css'

const fallback: Record<string, string> = { Персонажи: 'characters', События: 'timeline', 'Фракции и организации': 'locations', Летописи: 'timeline', Предметы: 'items', Локации: 'locations', Фамилии: 'surnames', Расы: 'races', Род: 'dynasties', Классы: 'classes', Заклинания: 'spells', Способности: 'abilities', Культуры: 'cultures', Верования: 'faiths', Бестиарий: 'bestiary' }
export function WikiCardPreview({ entries, previews, children }: {
  entries?: Map<string, WikiTarget>; previews?: ReadonlyMap<string, MiniCardPreview>; children: ReactNode
}) {
  const [active, setActive] = useState<({ entry: WikiTarget } | { preview: MiniCardPreview }) & { x: number; y: number; container: HTMLElement } | null>(null)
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
    const box = anchor.getBoundingClientRect()
    const beside = preview && anchor.closest('.population-row') && box.right + 214 <= window.innerWidth
    const x = beside ? box.right + 12 : Math.max(12, Math.min(box.left, window.innerWidth - (preview ? 190 : 340) - 12))
    const height = preview ? 266 : 365
    const y = Math.max(12, Math.min(beside ? box.top : box.bottom + 7 + height <= window.innerHeight ? box.bottom + 7 : box.top - height - 7, window.innerHeight - height - 12))
    if (preview) setActive({ preview, x, y, container })
    else if (entry) setActive({ entry, x, y, container })
  }
  return <div style={{ display: 'contents' }} onPointerOver={event => show(event.target)} onPointerOut={event => {
    if ((event.target as Element).closest?.('a[href], [data-card-preview]')) leave()
  }} onFocus={event => show(event.target)} onBlur={leave} onKeyDown={event => { if (event.key === 'Escape') setActive(null) }}>
    {children}
    {active && createPortal('preview' in active
      ? <aside data-wiki-preview className="wiki-mini-preview" role="tooltip" style={{ left: active.x, top: active.y }}>
        <MiniCard preview={active.preview} />
      </aside>
      : <aside data-wiki-preview className="wiki-card-preview" role="dialog" aria-label={`Кратко: ${active.entry.name}`} style={{ left: active.x, top: active.y }} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={leave} onFocus={() => clearTimeout(timer.current)} onBlur={leave}>
      <img src={active.entry.image || `${import.meta.env.BASE_URL}reference-art/${fallback[active.entry.section] ?? 'locations'}.png`} alt="" />
      <h3>{active.entry.name}</h3><p>{shortWikiDescription(active.entry.description) || active.entry.section}</p><a href={active.entry.href} onClick={() => setActive(null)}>Открыть статью →</a>
    </aside>, active.container)}
  </div>
}
