import { useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { t } from '../i18n'
import { defaultFolderColor, type HomeFolder } from '../domain/homeFolders'
import type { PaneItem } from '../domain/workspacePanes'
import { StudyIcon, type StudyIconName } from './StudyIcon'
import type { TreeDeleteTarget } from './HomeFolderSettings'
import './HomeTreeRows.css'

type TreeObject = { key: string; name: string; icon: StudyIconName; document: PaneItem }
type Entry = HomeFolder | TreeObject
type Menu = { item: Entry; x: number; y: number }
type Props = {
  folders: HomeFolder[]
  objects: TreeObject[]
  active: PaneItem | null
  dropTarget?: string
  onStartDrag: (event: DragEvent<HTMLElement>, key: string, folder: boolean) => void
  onOpen: (id: string) => void
  onFolderToggle: (id: string, expanded: boolean) => void
  onRename: (item: TreeObject) => void
  onSettings: (folder: HomeFolder) => void
  onDelete: (target: TreeDeleteTarget) => void
}

// Keep numbered folders first, followed by Latin and Cyrillic names.
const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
const byName = (a: Entry, b: Entry) => order.compare(a.name, b.name)
const entryKey = (item: Entry) => 'document' in item ? item.key : 'folder:' + item.id

function navigate(event: KeyboardEvent<HTMLUListElement>) {
  const row = event.target
  if (!(row instanceof HTMLElement) || !row.matches('[data-tree-row]') || event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key
  if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return
  event.preventDefault()
  const details = row.parentElement
  if (key === 'ArrowRight') {
    if (details instanceof HTMLDetailsElement) {
      if (details.open) details.querySelector<HTMLElement>(':scope > ul [data-tree-row]')?.focus()
      else details.open = true
    }
    return
  }
  if (key === 'ArrowLeft') {
    if (details instanceof HTMLDetailsElement && details.open) details.open = false
    else row.closest('li')?.parentElement?.closest('details')?.querySelector('summary')?.focus()
    return
  }
  const rows = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-tree-row]:not(details:not([open]) > ul *)'))
  const index = key === 'Home' ? 0 : key === 'End' ? rows.length - 1 : rows.indexOf(row) + (key === 'ArrowDown' ? 1 : -1)
  rows[index]?.focus()
}

export function HomeTreeRows({ folders, objects, active, dropTarget, onStartDrag, onOpen, onFolderToggle, onRename, onSettings, onDelete }: Props) {
  const [menu, setMenu] = useState<Menu>()
  const popup = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = popup.current
    if (!element || !menu) return
    element.showPopover()
    element.style.left = Math.max(6, Math.min(menu.x, window.innerWidth - element.offsetWidth - 6)) + 'px'
    element.style.top = Math.max(6, Math.min(menu.y, window.innerHeight - element.offsetHeight - 6)) + 'px'
    element.querySelector('button')?.focus({ preventScroll: true })
  }, [menu])

  function edit(item: Entry) {
    if ('document' in item) onRename(item)
    else onSettings(item)
  }

  function remove(item: Entry) {
    onDelete('document' in item ? item : { key: item.id, name: item.name, folder: true })
  }

  function showMenu(event: MouseEvent<HTMLElement>, item: Entry) {
    event.preventDefault()
    popup.current?.hidePopover()
    event.currentTarget.focus({ preventScroll: true })
    const rect = event.currentTarget.getBoundingClientRect()
    const pointer = event.type === 'contextmenu' && (event.clientX || event.clientY)
    setMenu({ item, x: pointer ? event.clientX : rect.left, y: pointer ? event.clientY : rect.bottom })
  }

  function shortcut(event: KeyboardEvent<HTMLElement>, item: Entry) {
    if (event.key !== 'F2' && event.key !== 'Delete') return
    event.preventDefault()
    event.stopPropagation()
    popup.current?.hidePopover()
    if (event.key === 'F2') edit(item)
    else remove(item)
  }

  function rowProps(item: Entry) {
    return {
      'data-tree-row': '',
      title: item.name,
      draggable: true,
      'aria-keyshortcuts': 'F2 Delete',
      onContextMenu: (event: MouseEvent<HTMLElement>) => showMenu(event, item),
      onDragStart: (event: DragEvent<HTMLElement>) =>
        onStartDrag(event, 'document' in item ? item.key : item.id, !('document' in item)),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => shortcut(event, item),
    }
  }

  function actions(item: Entry) {
    const expanded = !!menu && entryKey(menu.item) === entryKey(item)
    return <button type="button" className="atlas-home-row-actions" title={t('Действия')}
      aria-label={t('Действия') + ' «' + item.name + '»'} aria-expanded={expanded}
      popoverTarget={expanded ? 'atlas-tree-actions' : undefined} popoverTargetAction="hide"
      onClick={expanded ? undefined : event => showMenu(event, item)}>⋯</button>
  }

  // Sort only the view, leaving the storage order and object keys intact.
  const parents = new Map<string, string>()
  for (const folder of folders) for (const key of folder.objects ?? []) parents.set(key, folder.id)
  const branches = new Map<string | undefined, Entry[]>()
  function add(parent: string | undefined, entry: Entry) {
    const list = branches.get(parent)
    if (list) list.push(entry)
    else branches.set(parent, [entry])
  }
  for (const item of [...folders].sort(byName)) add(item.parentId || undefined, item)
  for (const item of [...objects].sort(byName)) add(parents.get(item.key), item)

  function renderEntry(item: Entry) {
    if ('document' in item) {
      const current = active?.kind === item.document.kind && active.id === item.document.id
      return <li key={item.key}>
        <button type="button" {...rowProps(item)} className="atlas-home-card-row" aria-current={current || undefined}
          onClick={event => { if (event.detail < 2) onOpen(item.key) }}>
          <StudyIcon name={item.icon} /><span>{item.name}</span>
        </button>
        {actions(item)}
      </li>
    }
    const children = branches.get(item.id)
    const accent = item.color !== defaultFolderColor ? item.color : undefined
    return <li key={entryKey(item)} className="atlas-home-folder-branch" data-folder-id={item.id}
      data-drop-target={dropTarget === item.id || undefined}>
      <details open={!!item.expanded} onToggle={event => {
        // Ignore nested toggles and the event fired when restoring an open folder.
        if (event.target === event.currentTarget && event.currentTarget.open !== !!item.expanded) {
          onFolderToggle(item.id, event.currentTarget.open)
        }
      }}>
        <summary {...rowProps(item)}>
          <svg viewBox="0 0 16 16" style={{ color: accent }} aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
          <svg className="tree-folder-icon" viewBox="0 0 24 24" style={{ color: item.color ?? defaultFolderColor }} aria-hidden="true">
            <path d="M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z" fill="currentColor" stroke="none" />
            <path d="M3 9h18" stroke="#fff" opacity=".38" strokeWidth="1.2" />
          </svg>
          <span>{item.name}</span>
        </summary>
        {children && <ul className="atlas-home-tree-list"
          style={{ borderInlineStartColor: accent && dropTarget !== item.id ? 'color-mix(in srgb, ' + accent + ' 45%, transparent)' : undefined }}>
          {children.map(renderEntry)}
        </ul>}
      </details>
      {actions(item)}
    </li>
  }

  return <>
    <ul className="atlas-home-tree-list" onKeyDown={navigate}>{branches.get(undefined)?.map(renderEntry)}</ul>
    {menu && <div ref={popup} id="atlas-tree-actions" popover="auto" className="atlas-home-tree-menu" role="group" aria-label={menu.item.name}
      onToggle={event => { if (event.newState === 'closed') setMenu(undefined) }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          const [first, last] = event.currentTarget.querySelectorAll('button')
          const next = event.target === first ? last : first
          next.focus()
        } else shortcut(event, menu.item)
      }}>
      <button type="button" aria-keyshortcuts="F2" onClick={() => { popup.current?.hidePopover(); edit(menu.item) }}>
        <StudyIcon name={'document' in menu.item ? 'pencil' : 'gear'} />
        {t('document' in menu.item ? menu.item.document.kind === 'wall' ? 'Переименовать стену' : 'Переименовать' : 'Настройки папки')}
        <kbd aria-hidden="true">F2</kbd>
      </button>
      <button type="button" aria-keyshortcuts="Delete" onClick={() => { popup.current?.hidePopover(); remove(menu.item) }}>
        <StudyIcon name="trash" />{t('document' in menu.item ? 'Удалить объект' : 'Удалить папку')}<kbd aria-hidden="true">Del</kbd>
      </button>
    </div>}
  </>
}
