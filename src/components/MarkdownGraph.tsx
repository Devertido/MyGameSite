import { buildMarkdownGraph } from '../data/markdownPages'
import type { ObsidianNote } from '../domain/obsidian'
import { t } from '../i18n'

export function MarkdownGraph({ pages, onOpen }: { pages: ObsidianNote[]; onOpen: (id: string) => void }) {
  const { nodes, edges } = buildMarkdownGraph(pages)
  if (!nodes.length) return <p className="markdown-graph-empty">{t('В проекте пока нет Markdown-страниц.')}</p>

  const degrees = new Map<string, number>()
  for (const { source, target } of edges) {
    degrees.set(source, (degrees.get(source) ?? 0) + 1)
    degrees.set(target, (degrees.get(target) ?? 0) + 1)
  }
  const positions = nodes.sort((a, b) => (degrees.get(b.id) ?? 0) - (degrees.get(a.id) ?? 0) || a.id.localeCompare(b.id))
    .map((node, index) => {
      const angle = index * Math.PI * (3 - Math.sqrt(5))
      const radius = nodes.length === 1 ? 0 : 40 * Math.sqrt(index / (nodes.length - 1))
      return { ...node, x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) }
    })
  const byId = new Map(positions.map(node => [node.id, node]))
  return <div className="markdown-graph" role="group" aria-label={t('Граф связей')}>
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      {edges.map(({ source, target, count }) => {
        const from = byId.get(source)!
        const to = byId.get(target)!
        return <line key={JSON.stringify([source, target])} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
          strokeWidth={Math.min(3, 1 + (count - 1) * .35)} vectorEffect="non-scaling-stroke" />
      })}
    </svg>
    {positions.map(node => <button key={node.id} type="button" className="markdown-graph-node"
      style={{ left: `${node.x}%`, top: `${node.y}%` }} onClick={() => onOpen(node.id)} aria-label={node.title}>
      <span className="markdown-graph-dot" style={{ width: 8 + Math.min(9, degrees.get(node.id) ?? 0) }} aria-hidden="true" />
      <span className="markdown-graph-label" aria-hidden="true">{node.title}</span>
    </button>)}
  </div>
}
