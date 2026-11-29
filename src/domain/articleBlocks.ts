export type ArticleBlock =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'paragraph' | 'quote' | 'code'; text: string }
  | { kind: 'list'; ordered: boolean; start?: number; items: string[] }
  | { kind: 'rule' }

/** Only structural Markdown is interpreted; author text and wiki links stay text. */
export function articleBlocks(text: string): ArticleBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ArticleBlock[] = []
  const heading = (line: string) => /^(#{1,6})\s+(.+?)\s*#*\s*$/u.exec(line)
  const item = (line: string) => /^\s*(?:([-+*])|(\d{1,9})[.)])\s+(.+)$/u.exec(line)
  const rule = (line: string) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/u.test(line)
  const fence = (line: string) => /^\s*(`{3,}|~{3,})[^`~]*$/u.exec(line)
  let cursor = 0
  while (cursor < lines.length) {
    const line = lines[cursor]!
    if (!line.trim()) { cursor++; continue }
    const open = fence(line)
    if (open) {
      const body: string[] = []
      cursor++
      while (cursor < lines.length && !new RegExp('^\\s*' + open[1]![0] + '{' + open[1]!.length + ',}\\s*$').test(lines[cursor]!)) body.push(lines[cursor++]!)
      if (cursor < lines.length) cursor++
      blocks.push({ kind: 'code', text: body.join('\n') })
      continue
    }
    const title = heading(line)
    if (title) { blocks.push({ kind: 'heading', level: Math.min(title[1]!.length + 1, 4), text: title[2]! }); cursor++; continue }
    if (rule(line)) { blocks.push({ kind: 'rule' }); cursor++; continue }
    if (/^\s*>/u.test(line)) {
      const body: string[] = []
      while (cursor < lines.length && /^\s*>/u.test(lines[cursor]!)) body.push(lines[cursor++]!.replace(/^\s*>\s?/u, ''))
      blocks.push({ kind: 'quote', text: body.join('\n') }); continue
    }
    const first = item(line)
    if (first) {
      const ordered = !first[1]
      const items: string[] = []
      while (cursor < lines.length) {
        const next = item(lines[cursor]!)
        if (!next || (!next[1]) !== ordered) break
        items.push(next[3]!); cursor++
      }
      blocks.push({ kind: 'list', ordered, ...(ordered ? { start: Number(first[2]) } : {}), items }); continue
    }
    const body = [line]
    cursor++
    while (cursor < lines.length) {
      const next = lines[cursor]!
      if (!next.trim() || heading(next) || item(next) || rule(next) || fence(next) || /^\s*>/u.test(next)) break
      body.push(next); cursor++
    }
    blocks.push({ kind: 'paragraph', text: body.join('\n') })
  }
  return blocks
}
