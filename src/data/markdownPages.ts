import { obsidianLinks, type ObsidianNote } from '../domain/obsidian.ts'

export const markdownPagesKey = 'arena-atlas:markdown-pages:v1'
type PageStorage = Pick<Storage, 'getItem' | 'setItem'>
export type MarkdownPage = ObsidianNote & { folderId?: string }

function pageKey(path: string) {
  return path.normalize('NFC').toLowerCase()
}

function isMarkdownPage(value: unknown): value is MarkdownPage {
  if (!value || typeof value !== 'object' || !('path' in value) || !('title' in value) || !('body' in value)) return false
  const { path, title, body } = value
  return typeof path === 'string' && /\.md$/i.test(path) && !/[\\:]/.test(path)
    && !Array.from(path).some(character => character.charCodeAt(0) < 32)
    && path.split('/').every(part => part.trim() && part !== '.' && part !== '..')
    && typeof title === 'string' && !!title.trim() && typeof body === 'string'
    && (!('folderId' in value) || typeof value.folderId === 'string' && !!value.folderId)
}

export function parseMarkdownPages(raw: string): MarkdownPage[] {
  const pages: unknown = JSON.parse(raw)
  if (!Array.isArray(pages) || !pages.every(isMarkdownPage)
    || new Set(pages.map(page => pageKey(page.path))).size !== pages.length) {
    throw new Error('Invalid Markdown pages')
  }
  return pages.map(({ path, title, body, folderId }) => ({ path, title, body, ...(folderId ? { folderId } : {}) }))
}

export function readMarkdownPages(storage: Pick<Storage, 'getItem'> = localStorage) {
  const raw = storage.getItem(markdownPagesKey)
  return raw === null ? [] : parseMarkdownPages(raw)
}

export function saveMarkdownPages(pages: readonly MarkdownPage[], storage: Pick<Storage, 'setItem'> = localStorage) {
  const validated = parseMarkdownPages(JSON.stringify(pages))
  storage.setItem(markdownPagesKey, JSON.stringify(validated))
}

export function storeMarkdownPage(next: ObsidianNote, previousPath: string | null, storage: PageStorage = localStorage) {
  const stored = readMarkdownPages(storage)
  const previous = stored.findIndex(page => page.path === previousPath)
  if (previousPath !== null && previous < 0) throw new Error('Не удалось сохранить страницу.')
  if (stored.some((page, index) => index !== previous && pageKey(page.path) === pageKey(next.path))) {
    throw new Error('Страница с таким именем уже существует.')
  }
  if (previous < 0) stored.push(next)
  else {
    if (previousPath !== next.path) {
      const oldPath = stored[previous].path
      const folder = oldPath.slice(0, oldPath.lastIndexOf('/') + 1)
      const projectPages = stored.filter(page => page.path.startsWith(folder))
      const affected = new Map<string, number[]>()
      for (const link of obsidianLinks(projectPages.map(page => page.path === oldPath ? { ...page, body: next.body } : page))) {
        if (link.target !== oldPath) continue
        const indices = affected.get(link.source) ?? []
        indices.push(link.index)
        affected.set(link.source, indices)
      }
      for (const [index, page] of stored.entries()) {
        const indices = affected.get(page.path)
        if (!indices) continue
        let body = page.body
        for (const start of indices.reverse()) {
          const link = /^\[\[([^\]#|]+)/.exec(body.slice(start))
          if (!link) continue
          const target = link[1].trim()
          const newTarget = target.includes('/') || target.includes('\\') ? next.path : next.path.split('/').at(-1)!
          const replacement = /\.md$/i.test(target) ? newTarget : newTarget.replace(/\.md$/i, '')
          body = body.slice(0, start + 2) + replacement + body.slice(start + link[0].length)
        }
        stored[index] = { ...page, body }
      }
    }
    stored[previous] = { ...next, folderId: stored[previous].folderId }
  }
  saveMarkdownPages(stored, storage)
  return stored
}

export function moveMarkdownPage(path: string, folderId: string | null, storage: PageStorage = localStorage) {
  const stored = readMarkdownPages(storage)
  const index = stored.findIndex(page => page.path === path)
  if (index < 0) throw new Error('Не удалось сохранить страницу.')
  stored[index] = { ...stored[index], folderId: folderId ?? undefined }
  saveMarkdownPages(stored, storage)
  return stored
}

export function linkMarkdownPages(source: string, target: string, projectPrefix: string, storage: PageStorage = localStorage) {
  const stored = readMarkdownPages(storage)
  const withinProject = stored.filter(page => page.path.startsWith(projectPrefix))
  const from = withinProject.find(page => page.path === source)
  const to = withinProject.find(page => page.path === target)
  if (!from || !to || source === target || /[\]#|]/.test(to.path)) throw new Error('Выберите две разные заметки.')
  if (obsidianLinks(withinProject).some(link => link.source === source && link.target === target)) {
    return { pages: stored, link: '' }
  }
  const link = `[[${to.path}|${to.title.replace(/[\]|]/g, '')}]]`
  const next = stored.map(page => page.path === source ? { ...page, body: appendMarkdownLink(page.body, link) } : page)
  saveMarkdownPages(next, storage)
  return { pages: next, link }
}

export function appendMarkdownLink(body: string, link: string) {
  return body.trim() ? `${body}\n\n${link}` : link
}

export async function importMarkdownFiles(files: Iterable<File>, storage: PageStorage = localStorage) {
  const incoming = await Promise.all(Array.from(files, async file => {
    const path = (file.webkitRelativePath || file.name).replaceAll('\\', '/')
    return { path, title: file.name.replace(/\.md$/i, ''), body: await file.text() }
  }))
  const pages = new Map(readMarkdownPages(storage).map(page => [pageKey(page.path), page]))
  for (const page of parseMarkdownPages(JSON.stringify(incoming))) {
    const key = pageKey(page.path)
    pages.set(key, { ...page, folderId: pages.get(key)?.folderId })
  }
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
