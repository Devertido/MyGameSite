import { useState } from 'react'
import type { TaskList } from '../data/taskLists'
import { t } from '../i18n'
import './AtlasSkillTree.css'

export function AtlasTaskList({ list, onSave }: { list: TaskList; onSave: (next: TaskList) => void }) {
  const [error, setError] = useState('')
  function update(tasks: TaskList['tasks']) {
    try {
      onSave({ ...list, tasks })
      setError('')
      return true
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('Не удалось сохранить список задач.'))
      return false
    }
  }
  return <section className="atlas-card-page atlas-task-list" aria-label={list.name}>
    <form onSubmit={event => {
      event.preventDefault()
      const text = String(new FormData(event.currentTarget).get('task')).trim()
      if (text && update([...list.tasks, { id: crypto.randomUUID(), text, done: false }])) event.currentTarget.reset()
    }}>
      <input name="task" aria-label={t('Новая задача')} placeholder={t('Новая задача')} maxLength={300} required />
      <button type="submit">{t('Добавить задачу')}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <ul>{list.tasks.map(task => <li key={task.id}>
      <label><input type="checkbox" checked={task.done} onChange={event => {
        const done = event.currentTarget.checked
        update(list.tasks.map(item => item.id === task.id ? { ...item, done } : item))
      }} /><span>{task.text}</span></label>
    </li>)}</ul>
  </section>
}
