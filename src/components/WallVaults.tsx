import { useLayoutEffect, useRef, useState } from 'react'
import { t } from '../i18n'

export function WallVaults({ projects, current, onChoose, onCreate, onClose }: {
  projects: { id: string; name: string }[]
  current: string | null
  onChoose: (id: string) => void
  onCreate: (name: string) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState(false)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])

  function apply(action: () => void) {
    try { action() } catch { setError(true) }
  }

  return <dialog ref={dialog} className="wall-projects" aria-labelledby="wall-vaults-title"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <button type="button" className="project-close" aria-label={t('Закрыть')} onClick={onClose}>×</button>
    <h2 id="wall-vaults-title">{t('Мои проекты')}</h2>
    <form onSubmit={event => {
      event.preventDefault()
      const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
      if (name) apply(() => onCreate(name))
    }}>
      <label>{t('Название проекта')}<input name="name" required maxLength={120} autoFocus /></label>
      <button className="project-action primary" type="submit">{t('Создать проект')}</button>
    </form>
    {projects.length > 0 && <>
      <div className="project-or">{t('или')}</div>
      <ul className="project-list">
        {projects.map(project => <li key={project.id}>
          <button className="project-open" aria-current={current === project.id || undefined}
            onClick={() => apply(() => onChoose(project.id))}>{project.name}</button>
        </li>)}
      </ul>
    </>}
    {error && <p role="alert">{t('Не удалось сохранить проект.')}</p>}
  </dialog>
}
