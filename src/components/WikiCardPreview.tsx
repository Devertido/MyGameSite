import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { shortWikiDescription, type WikiTarget } from '../domain/wikiLinks'

const fallback: Record<string, string> = { Персонажи: 'characters', События: 'timeline', 'Фракции и организации': 'locations', Летописи: 'timeline', Предметы: 'items', Локации: 'locations', Фамилии: 'surnames', Расы: 'races', Род: 'dynasties', Классы: 'classes', Заклинания: 'spells', Способности: 'abilities', Культуры: 'cultures', Верования: 'faiths', Бестиарий: 'bestiary' }
export function WikiCardPreview({ entries, children }: { entries: Map<string, WikiTarget>; children: ReactNode }) {
  const [active, setActive] = useState<{ entry: WikiTarget; x: number; y: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  function leave() { clearTimeout(timer.current); timer.current = setTimeout(() => setActive(null), 180) }
  function show(target: EventTarget | null) {
    if (!(target instanceof Element) || target.closest('[data-wiki-preview]')) return
    const anchor = target.closest('a[href]')
    if (!anchor) return
    const entry = entries.get(anchor.getAttribute('href') ?? '')
    if (!entry) return
    clearTimeout(timer.current)
    const box = anchor.getBoundingClientRect()
    const width = Math.min(340, window.innerWidth - 24)
    setActive({ entry, x: Math.max(12, Math.min(box.left, window.innerWidth - width - 12)), y: box.bottom + 370 < window.innerHeight ? box.bottom + 7 : Math.max(12, box.top - 365) })
  }
  return <div style={{ display: 'contents' }} onPointerOver={event => show(event.target)} onPointerOut={event => { if ((event.target as Element).closest?.('a')) leave() }} onFocus={event => show(event.target)} onBlur={leave} onKeyDown={event => { if (event.key === 'Escape') setActive(null) }}>
    {children}
    {active && createPortal(<aside data-wiki-preview className="wiki-card-preview" role="dialog" aria-label={`Кратко: ${active.entry.name}`} style={{ left: active.x, top: active.y }} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={leave} onFocus={() => clearTimeout(timer.current)} onBlur={leave}>
      <img src={active.entry.image || `${import.meta.env.BASE_URL}reference-art/${fallback[active.entry.section] ?? 'locations'}.png`} alt="" />
      <h3>{active.entry.name}</h3><p>{shortWikiDescription(active.entry.description) || active.entry.section}</p><a href={active.entry.href} onClick={() => setActive(null)}>Открыть статью →</a>
    </aside>, document.body)}
  </div>
}
