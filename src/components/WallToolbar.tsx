import { useId, useState } from 'react'
import { t } from '../i18n'
import { StudyIcon, type StudyIconName } from './StudyIcon'
import './WallToolbar.css'

const tools = [
  ['select', 'Выбор'],
  ['pan', 'Перемещение'],
  ['note', 'Заметка'],
  ['pen', 'Карандаш'],
  ['rect', 'Прямоугольник'],
  ['arrow', 'Стрелка'],
  ['erase', 'Ластик'],
  ['measure', 'Линейка'],
] as const

export type WallTool = typeof tools[number][0]

type WallToolbarProps = {
  tool: WallTool
  onTool: (next: WallTool) => void
  onSplit?: () => void
  drawingOnly?: boolean
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  modules: { id: string; name: string; icon: StudyIconName; run?: () => void }[]
}

const icons = {
  zoomIn: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6M6 10h8m-4-4v8',
  zoomOut: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6M6 10h8',
  center: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6',
  labels: 'M4 8V4h16v4m-8-4v16m-4 0h8',
  restore: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  open: 'M13 4h7v7m0-7L10 14M9 5H4v15h15v-5',
  clear: 'M5 5l14 14M5 19 19 5',
  reverse: 'M4 8h16l-4-4M20 16H4l4 4',
  copy: 'M9 9h12v12H9ZM5 15H3V3h12v2',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  expand: 'M6 6l6 6-6 6m7-12 6 6-6 6',
  collapse: 'M18 6l-6 6 6 6M11 6l-6 6 6 6',
  split: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 4v16',
  merge: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM7 9l3 3-3 3m10-6-3 3 3 3',
  select: 'M4 3l16 9-7 1.5L10 20Z',
  pan: 'M6.5 11.5v-5a1.75 1.75 0 0 1 3.5 0V4a1.75 1.75 0 0 1 3.5 0v1.5a1.75 1.75 0 0 1 3.5 0v3a1.75 1.75 0 0 1 3.5 0V14a7.5 7.5 0 0 1-13.5 4.5L3 13a1.8 1.8 0 0 1 2.7-2.4L8 13M10 6v5m3.5-6v6M17 8v4',
  note: 'M4 6q0-2 2-2h12q2 0 2 2v8l-6 6H6q-2 0-2-2ZM14 20v-6h6M8 9h8M8 13h2',
  pen: 'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1Zm9-9 5 5M4 15l5 5',
  rect: 'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z',
  arrow: 'M5 19 19 5m-11 0h11v11',
  erase: 'm4 16 5 5h4l8-8q1.5-1.5 0-3l-6-6q-1.5-1.5-3 0l-8 8q-2 2 0 4Zm3-7 9 9m-3 3h8',
  measure: 'm3 15 12-12 6 6L9 21Zm3-3 3 3m0-6 2 2m1-5 3 3',
  undo: 'M8 5 3 10l5 5m-5-5h11a6 6 0 0 1 6 6v3',
  redo: 'm16 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[name]} />
  </svg>
}

type ContextAction = {
  icon: keyof typeof icons
  label: string
  run: () => void
  pressed?: boolean
  disabled?: boolean
}

export function ContextTools({ title, actions }: { title: string; actions: ContextAction[] }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const toggle = t(expanded ? 'Свернуть инструменты' : 'Раскрыть инструменты')
  return <div className="wall-panel wall-toolbar context-tools" role="group" aria-label={t(title)}
    onKeyDown={event => { if (event.key === 'Escape') setExpanded(false) }}>
    <button type="button" aria-controls={id} aria-expanded={expanded} title={toggle} aria-label={toggle}
      onClick={() => setExpanded(!expanded)}>
      <Icon name={expanded ? 'collapse' : 'expand'} />
      {expanded && t(title)}
    </button>
    <div className="context-actions" id={id}>
      {actions.map(({ icon, label, run, pressed, disabled }) =>
        <button type="button" key={label} title={t(label)} aria-label={t(label)} aria-pressed={pressed}
          disabled={disabled} onClick={() => { run(); if (window.innerWidth <= 640) setExpanded(false) }}>
          <Icon name={icon} />
          {expanded && t(label)}
        </button>)}
    </div>
  </div>
}

export function WallToolbar({ tool, onTool, onSplit, drawingOnly, undo, redo, canUndo, canRedo, modules }: WallToolbarProps) {
  const [expanded, setExpanded] = useState(false)
  const toggleLabel = t(expanded ? 'Свернуть инструменты' : 'Раскрыть инструменты')
  const splitLabel = t('Разделить вправо')

  return <div className="wall-panel wall-toolbar" role="group" aria-label={t('Инструменты стены')}
    onKeyDown={event => { if (event.key === 'Escape') setExpanded(false) }}>
    <button aria-controls="wall-tool-list" aria-expanded={expanded} title={toggleLabel} aria-label={toggleLabel}
      onClick={() => setExpanded(value => !value)}>
      <Icon name={expanded ? 'collapse' : 'expand'} />
      {expanded && t('Инструменты стены')}
    </button>
    <div id="wall-tool-list" onClick={() => { if (expanded && window.innerWidth <= 640) setExpanded(false) }}>
      {onSplit && <><button onClick={() => { setExpanded(false); onSplit() }} aria-label={splitLabel} title={splitLabel}>
        <Icon name="split" />
        {expanded && splitLabel}
      </button>
      <hr /></>}
      {tools.filter(([name]) => !drawingOnly || name !== 'note').map(([name, label]) => (
        <button key={name} aria-pressed={tool === name} aria-label={t(label)} title={t(label)} onClick={() => onTool(name)}>
          <Icon name={name} />
          {expanded && t(label)}
        </button>
      ))}
      {modules.length > 0 && <>
        <hr />
        {modules.map(module => <button key={module.id} type="button" aria-label={module.name}
          title={module.run ? module.name : `${module.name} · ${t('Модуль пока недоступен')}`}
          disabled={!module.run} onClick={module.run}>
          <StudyIcon name={module.icon} />
          {expanded && module.name}
        </button>)}
      </>}
      <hr />
      <button onClick={undo} disabled={!canUndo} title={t('Отменить действие')} aria-label={t('Отменить действие')}>
        <Icon name="undo" />
        {expanded && t('Отменить действие')}
      </button>
      <button onClick={redo} disabled={!canRedo} title={t('Повторить действие')} aria-label={t('Повторить действие')}>
        <Icon name="redo" />
        {expanded && t('Повторить действие')}
      </button>
    </div>
  </div>
}
