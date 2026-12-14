import { obsidianLinks, type ObsidianNote } from '../domain/obsidian.ts'

export const markdownPagesKey = 'arena-atlas:markdown-pages:v1'
type PageStorage = Pick<Storage, 'getItem' | 'setItem'>

function pageKey(path: string) {
  return path.normalize('NFC').toLowerCase()
}

function isMarkdownPage(value: unknown): value is ObsidianNote {
  if (!value || typeof value !== 'object' || !('path' in value) || !('title' in value) || !('body' in value)) return false
  const { path, title, body } = value
  return typeof path === 'string' && /\.md$/i.test(path) && !/[\\:]/.test(path)
    && !Array.from(path).some(character => character.charCodeAt(0) < 32)
    && path.split('/').every(part => part.trim() && part !== '.' && part !== '..')
    && typeof title === 'string' && !!title.trim() && typeof body === 'string'
}

export function parseMarkdownPages(raw: string): ObsidianNote[] {
  const pages: unknown = JSON.parse(raw)
  if (!Array.isArray(pages) || !pages.every(isMarkdownPage)
    || new Set(pages.map(page => pageKey(page.path))).size !== pages.length) {
    throw new Error('Invalid Markdown pages')
  }
  return pages.map(({ path, title, body }) => ({ path, title, body }))
}

export function readMarkdownPages(storage: Pick<Storage, 'getItem'> = localStorage) {
  const raw = storage.getItem(markdownPagesKey)
  return raw === null ? [] : parseMarkdownPages(raw)
}

export function saveMarkdownPages(pages: readonly ObsidianNote[], storage: Pick<Storage, 'setItem'> = localStorage) {
  const validated = parseMarkdownPages(JSON.stringify(pages))
  storage.setItem(markdownPagesKey, JSON.stringify(validated))
}

export async function importMarkdownFiles(files: Iterable<File>, storage: PageStorage = localStorage) {
  const incoming = await Promise.all(Array.from(files, async file => {
    const path = (file.webkitRelativePath || file.name).replaceAll('\\', '/')
    return { path, title: file.name.replace(/\.md$/i, ''), body: await file.text() }
  }))
  const pages = new Map(readMarkdownPages(storage).map(page => [pageKey(page.path), page]))
  for (const page of parseMarkdownPages(JSON.stringify(incoming))) pages.set(pageKey(page.path), page)
  const result = [...pages.values()]
  saveMarkdownPages(result, storage)
  return result
}

export function buildMarkdownGraph(pages: ObsidianNote[]) {
  const edges = new Map<string, { source: string; target: string; count: number }>()
  for (const { source, target } of obsidianLinks(pages)) {
    const key = JSON.stringify([source, target])
    const existing = edges.get(key)
    if (existing) existing.count++
    else edges.set(key, { source, target, count: 1 })
  }
  return {
    nodes: pages.map(({ path, title }) => ({ id: path, title })),
    edges: [...edges.values()],
  }
}
