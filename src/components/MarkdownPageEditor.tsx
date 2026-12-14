import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { articleBlocks } from '../domain/articleBlocks'
import { resolveObsidianNote, type ObsidianNote } from '../domain/obsidian'
import { t } from '../i18n'
import './MarkdownPageEditor.css'

type Draft = { title: string; body: string }
type Snapshot = { value: string; start: number; end: number }
type Format = { label: string; symbol: string; wrap: [string, string, string] }

const inlineFormats: Format[] = [
  { label: 'Жирный текст', symbol: 'B', wrap: ['**', '**', 'текст'] },
  { label: 'Курсив', symbol: 'I', wrap: ['*', '*', 'текст'] },
  { label: 'Зачёркнутый текст', symbol: 'S', wrap: ['~~', '~~', 'текст'] },
  { label: 'Выделить текст', symbol: '◩', wrap: ['==', '==', 'текст'] },
  { label: 'Код', symbol: '</>', wrap: ['`', '`', 'код'] },
  { label: 'Внешняя ссылка', symbol: '↗', wrap: ['[', '](https://)', 'ссылка'] },
  { label: 'Ссылка на страницу', symbol: '[[]]', wrap: ['[[', ']]', 'Страница'] },
]
const blockFormats = [
  { label: 'Заголовок 2', symbol: 'H2', prefix: '## ' },
  { label: 'Заголовок 3', symbol: 'H3', prefix: '### ' },
  { label: 'Маркированный список', symbol: '•≡', prefix: '- ' },
  { label: 'Нумерованный список', symbol: '1≡', prefix: '1. ' },
  { label: 'Список задач', symbol: '☑', prefix: '- [ ] ' },
  { label: 'Цитата', symbol: '❞', prefix: '> ' },
]

function MarkdownReading({ text, title, resolve, onOpen }: {
  text: string; title: string; resolve: (name: string) => ObsidianNote | undefined; onOpen: (note: ObsidianNote) => void
}) {
  function inline(value: string): ReactNode[] {
    const pattern = /`([^`\n]+)`|\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|(\*\*|~~|==|\*|_)(.+?)\6/g
    const result: ReactNode[] = []
    let start = 0
    for (const match of value.matchAll(pattern)) {
      const { index } = match
      const [, code, note, alias, linkText, url, mark, contents] = match
      result.push(value.slice(start, index))
      if (code !== undefined) result.push(<code key={index}>{code}</code>)
      else if (note) {
        const target = resolve(note.trim())
        const label = alias?.trim() || note.trim()
        result.push(target ? <button key={index} className="markdown-wiki-link" type="button" onClick={() => onOpen(target)}>
          {label}
        </button> : <span key={index} className="markdown-missing-link" title={t('Страница не найдена')}>{label}</span>)
      } else if (url) result.push(<a key={index} href={url} target="_blank" rel="noreferrer">{linkText}</a>)
      else {
        const Tag = mark === '**' ? 'strong' : mark === '~~' ? 'del' : mark === '==' ? 'mark' : 'em'
        result.push(<Tag key={index}>{inline(contents ?? '')}</Tag>)
      }
      start = index + match[0].length
    }
    result.push(value.slice(start))
    return result
  }

  function paragraph(text: string) {
    const lines = text.split('\n')
    const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim())
    const [head, separator] = lines
    if (head?.includes('|') && separator?.includes('|') && cells(separator).every(cell => /^:?-{3,}:?$/.test(cell))) {
      const end = lines.findIndex((line, index) => index > 1 && !line.includes('|'))
      const rows = lines.slice(2, end < 0 ? undefined : end)
      return <><table><thead><tr>{cells(head).map((cell, col) => <th key={col}>{inline(cell)}</th>)}</tr></thead>
        <tbody>{rows.map((line, row) => <tr key={row}>{cells(line).map((cell, col) => <td key={col}>{inline(cell)}</td>)}</tr>)}</tbody>
      </table>{end >= 0 && <p>{inline(lines.slice(end).join('\n'))}</p>}</>
    }
    return <p>{inline(text)}</p>
  }

  return <article className="markdown-reading">
    <h1>{title}</h1>
    {articleBlocks(text).map((block, index) => {
      if (block.kind === 'heading') {
        const Heading = block.level === 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4'
        return <Heading key={index}>{inline(block.text)}</Heading>
      }
      if (block.kind === 'rule') return <hr key={index} />
      if (block.kind === 'code') return <pre key={index}><code>{block.text}</code></pre>
      if (block.kind === 'quote') return <blockquote key={index}>{inline(block.text)}</blockquote>
      if (block.kind === 'list') {
        const List = block.ordered ? 'ol' : 'ul'
        return <List key={index} start={block.start}>{block.items.map((item, row) => {
          const task = /^\[([ xX])\]\s+(.*)$/.exec(item)
          return <li key={row} className={task ? 'markdown-task' : undefined}>
            {task ? <><input type="checkbox" checked={task[1] !== ' '} disabled aria-label={task[2]} /> {inline(task[2]!)}</> : inline(item)}
          </li>
        })}</List>
      }
      return <div key={index}>{paragraph(block.text)}</div>
    })}
  </article>
}

export function MarkdownPageEditor({ page, draft, pages, initialRead, toolbarHost, onDraft, onSave, onOpen }: {
  page: ObsidianNote; draft: Draft; pages: ObsidianNote[]
  initialRead: boolean; toolbarHost: HTMLElement | null; onDraft: (field: keyof Draft, value: string) => void
  onSave: () => void; onOpen: (note: ObsidianNote) => void
}) {
  const [mode, setMode] = useState<'edit' | 'read' | 'source'>(initialRead ? 'read' : 'edit')
  const source = useRef<HTMLTextAreaElement>(null)
  const [history, setHistory] = useState<{ past: Snapshot[]; future: Snapshot[] }>({ past: [], future: [] })
  const selection = useRef({ start: 0, end: 0 })
  const snapshot = () => ({ value: draft.body, ...selection.current })

  function restore(next: Snapshot) {
    if (mode === 'read') setMode('edit')
    onDraft('body', next.value)
    selection.current = { start: next.start, end: next.end }
    requestAnimationFrame(() => {
      source.current?.focus()
      source.current?.setSelectionRange(next.start, next.end)
    })
  }

  function record() {
    const previous = snapshot()
    setHistory(current => ({ past: [...current.past.slice(-29), previous], future: [] }))
  }

  function step(redo: boolean) {
    const next = (redo ? history.future : history.past).at(-1)
    if (!next) return
    const current = snapshot()
    setHistory(redo ? { past: [...history.past, current], future: history.future.slice(0, -1) }
      : { past: history.past.slice(0, -1), future: [...history.future, current] })
    restore(next)
  }

  function replace(start: number, end: number, insert: string, from = insert.length, to = from) {
    record()
    restore({ value: draft.body.slice(0, start) + insert + draft.body.slice(end), start: start + from, end: start + to })
  }

  function wrap([open, close, placeholder]: Format['wrap']) {
    const { start, end } = selection.current
    const text = draft.body.slice(start, end) || t(placeholder)
    replace(start, end, open + text + close, open.length, open.length + text.length)
  }

  function prefixLines(prefix: string) {
    const { start, end } = selection.current
    const lineStart = start > 0 ? draft.body.lastIndexOf('\n', start - 1) + 1 : 0
    const lineEnd = draft.body.indexOf('\n', end)
    const stop = lineEnd < 0 ? draft.body.length : lineEnd
    const text = draft.body.slice(lineStart, stop)
    const formatted = text.split('\n').map((line, index) => {
      const marker = prefix === '1. ' ? `${index + 1}. ` : prefix
      const unformatted = /^#{1,6} /.test(prefix) ? line.replace(/^#{1,6} /, '') : line
      return unformatted.startsWith(marker) ? unformatted : marker + unformatted
    }).join('\n')
    replace(lineStart, stop, formatted, start === end ? formatted.length : 0, formatted.length)
  }

  function insertBlock(text: string) {
    const { start, end } = selection.current
    replace(start, end, `\n\n${text}\n\n`)
  }

  return <form className="markdown-editor" data-mode={mode} onSubmit={event => { event.preventDefault(); onSave() }}>
    <header className="markdown-editor-header">
      <input aria-label={t('Название страницы')} value={draft.title} onChange={event => onDraft('title', event.target.value)} required maxLength={120} />
      <div className="markdown-editor-modes" role="group" aria-label={t('Режим Markdown')}>
        {([['edit', 'Правка'], ['read', 'Режим чтения'], ['source', 'Исходник']] as const).map(([key, label]) =>
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>{t(label)}</button>)}
      </div>
      <button type="submit" className="markdown-save">{t('Сохранить')}</button>
    </header>
    {toolbarHost && mode !== 'read' && createPortal(<div className="wall-panel markdown-format-bar" role="group" aria-label={t('Форматирование Markdown')}>
      <button type="button" aria-label={t('Отменить действие')} title={t('Отменить действие')} disabled={!history.past.length} onClick={() => step(false)}>↶</button>
      <button type="button" aria-label={t('Повторить действие')} title={t('Повторить действие')} disabled={!history.future.length} onClick={() => step(true)}>↷</button>
      {blockFormats.map(({ label, symbol, prefix }) =>
        <button key={label} type="button" title={t(label)} aria-label={t(label)} onClick={() => prefixLines(prefix)}>{symbol}</button>)}
      {inlineFormats.map(({ label, symbol, wrap: marks }) =>
        <button key={label} type="button" title={t(label)} aria-label={t(label)} onClick={() => wrap(marks)}>{symbol}</button>)}
      <button type="button" title={t('Таблица')} aria-label={t('Таблица')}
        onClick={() => insertBlock(`| ${t('Название')} | ${t('Описание')} |\n| --- | --- |\n|  |  |`)}>▦</button>
      <button type="button" title={t('Горизонтальная линия')} aria-label={t('Горизонтальная линия')} onClick={() => insertBlock('---')}>―</button>
    </div>, toolbarHost)}
    <div className="markdown-editor-content">
      {mode !== 'read' && <textarea ref={source} aria-label={t('Текст Markdown')} value={draft.body}
        onSelect={event => { selection.current = { start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd } }}
        onChange={event => {
          record()
          const input = event.currentTarget
          onDraft('body', input.value)
          selection.current = { start: input.selectionStart, end: input.selectionEnd }
        }}
        onKeyDown={event => {
          if (!event.ctrlKey && !event.metaKey) return
          const key = event.key.toLowerCase()
          if (key === 's') { event.preventDefault(); if (event.currentTarget.form?.reportValidity()) onSave() }
          if (key === 'z' || key === 'y') { event.preventDefault(); step(key === 'y' || event.shiftKey) }
          if (key === 'b' || key === 'i') { event.preventDefault(); wrap(inlineFormats[key === 'b' ? 0 : 1]!.wrap) }
        }} />}
      {mode !== 'source' && <MarkdownReading title={draft.title} text={draft.body}
        resolve={name => resolveObsidianNote(pages, page.path, name)} onOpen={onOpen} />}
    </div>
  </form>
}
