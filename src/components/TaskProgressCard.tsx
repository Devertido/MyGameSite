import type { ReactNode } from 'react'
import type { taskProgress } from '../data/taskLists'
import { t } from '../i18n'
import './TaskProgressCard.css'

export function TaskProgressCard({ name, progress, bar, selected, onToggle, controls }: {
  name: string; progress: ReturnType<typeof taskProgress>; bar: boolean; selected: boolean
  onToggle?: () => void; controls: ReactNode
}) {
  const { done, total, percent } = progress
  const label = t(bar ? 'Показать круговую диаграмму' : 'Показать линейную шкалу')
  const counter = total ? t('Выполнено') + ' ' + done + ' ' + t('из') + ' ' + total : t('Нет задач')
  const value = percent + '%'
  return <div className="wall-character-card task-progress-card" data-selected={selected} data-bar={bar}
    data-complete={percent === 100} title={name + ' · ' + counter + ' · ' + value}>
    <strong>{name}</strong>
    {onToggle && <button type="button" className="task-progress-toggle" title={label} aria-label={label}
      onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()} onClick={onToggle}>
      <svg viewBox="0 0 18 18" aria-hidden="true" stroke="currentColor" fill="none" strokeWidth="1.8">
        {bar ? <path d="M9 2a7 7 0 1 0 7 7H9ZM12 2.6V6h3.4A6 6 0 0 0 12 2.6Z" /> :
          <><rect x="1.5" y="6" width="15" height="6" rx="2" /><path d="M4 9h6" /></>}
      </svg>
    </button>}
    <div className="task-meter" role="progressbar" aria-label={name} aria-valuenow={percent} aria-valuetext={counter + ' · ' + value}>
      {bar ? <div className="task-track"><div style={{ width: value }} /></div> :
        <div className="task-ring" style={{ background: 'conic-gradient(var(--fill) ' + value + ',var(--track) 0)' }} />}
      <b>{value}</b>
    </div>
    <span>{counter}</span>
    {controls}
  </div>
}
