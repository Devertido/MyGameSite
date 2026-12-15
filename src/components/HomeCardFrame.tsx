import type { ReactNode } from 'react'

export function HomeCardFrame({ section, onNavigate, children }: {
  section?: string
  onNavigate: (hash: string) => boolean
  children: ReactNode
}) {
  const className = section ? 'atlas-home-reference' : 'atlas-home-character'
  return <section className={`atlas-card-page ${className}`} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if (link && !link.target && onNavigate(link.hash)) event.preventDefault()
  }}>
    <div className={section ? `atlas-reference-open reference-section-${section}` : 'atlas-reference-open'}>
      {children}
    </div>
  </section>
}
