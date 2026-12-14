import { lazy, Suspense, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import type { FullAtlasBackupPreview } from '../data/atlasBackup'
import {
  createWallProject, defaultProject, deleteWallProject, exportWallProject, importWallProject, type WallProject,
} from '../data/wallProjects'
import { t, type Language } from '../i18n'
import './WallProjects.css'

const Restore = lazy(async () => ({ default: (await import('./AtlasBackupTools')).AtlasBackupTools }))

const paths = {
  close: 'M6 6l12 12M6 18 18 6',
  plus: 'M12 4v16M4 12h16',
  file: 'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM14 2v6h5M9 11l-2 3 2 3m5-6 2 3-2 3',
  folder: 'M2 18V6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
}

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

function Compass() {
  return <svg className="wall-compass" width="72" height="72" viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="28" stroke="#6f9eff" strokeWidth="1.5" strokeDasharray="34 10" transform="rotate(10 40 40)" />
    <path d="M16 16 40 29 64 16 51 40 64 64 40 51 16 64 29 40Z" fill="#386cf3" />
    <path d="M40 1 49 31 79 40 49 49 40 79 31 49 1 40 31 31Z" fill="#6ba6ff" />
    <path d="M40 1V40L31 31ZM79 40H40L49 31ZM40 79V40L49 49ZM1 40H40L31 49Z" fill="#c0e7ff" />
    <path d="m40 31 9 9-9 9-9-9Z" fill="#1c284d" />
  </svg>
}

type ProjectMenuProps = {
  current: WallProject | null
  projects: WallProject[]
  language: Language
  createWall: boolean
  onOpen: (project: WallProject) => void
  onDelete: (project: WallProject) => void
  onClose: () => void
}

export function WallProjects({ current, projects, language, createWall, onOpen, onDelete, onClose }: ProjectMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [deleting, setDeleting] = useState<WallProject | null>(null)
  const [creating, setCreating] = useState(createWall)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [backup, setBackup] = useState<{ json: string; preview: FullAtlasBackupPreview } | null>(null)

  useLayoutEffect(() => { dialog.current?.showModal() }, [])

  function back() {
    if (busy) return
    setError('')
    if (deleting) setDeleting(null)
    else if (creating && !createWall) setCreating(false)
    else if (backup) setBackup(null)
    else onClose()
  }

  function open(getProject: () => WallProject) {
    try {
      const project = getProject()
      onOpen(project)
    } catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось открыть проект.') }
  }

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const { fullAtlasBackupByteLimit, previewFullAtlasBackup } = await import('../data/atlasBackup')
      if (file.size > fullAtlasBackupByteLimit) throw new Error('Общая копия превышает 64 МБ.')
      const json = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (JSON.parse(json)?.kind === 'arena-atlas-full') {
        setBackup({ json, preview: previewFullAtlasBackup(json) })
      } else {
        open(() => importWallProject(json, file.name.replace(/\.json$/i, '').slice(0, 120) || t('Моя стена')))
      }
    } catch (issue) {
      setError(issue instanceof SyntaxError || issue instanceof TypeError || !(issue instanceof Error)
        ? 'Не удалось прочитать проект. Проверьте JSON-файл.' : issue.message)
    } finally { setBusy(false) }
  }

  function download(project: WallProject) {
    setError('')
    try {
      const file = new Blob([exportWallProject(project)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = project.name.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch { setError('Не удалось сохранить резервную копию.') }
  }

  function remove(project: WallProject) {
    setError('')
    try {
      deleteWallProject(project)
      setDeleting(null)
      onDelete(project)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Не удалось удалить проект.')
    }
  }

  const title = deleting ? 'Удалить стену?' : backup ? 'Общая резервная копия Атласа' : creating ? 'Создать стену' : 'Стены проекта'
  return <dialog ref={dialog} className="wall-projects" aria-labelledby="wall-project-heading"
    onCancel={event => { event.preventDefault(); back() }}>
    <button type="button" className="project-close" disabled={busy} aria-label={t('Закрыть')} onClick={back}>
      <Icon name="close" />
    </button>
    {!backup && <Compass />}
    <h2 id="wall-project-heading">{t(title)}</h2>
    {deleting ? <>
      <p className="project-intro">«{deleting.id === defaultProject.id ? t(deleting.name) : deleting.name}»</p>
      <button className="project-action" type="button" onClick={back}>{t('Отмена')}</button>
      <button className="project-action project-danger" type="button" onClick={() => remove(deleting)}>{t('Удалить')}</button>
    </> : backup ? <Suspense fallback={<p role="status">{t('Подождите…')}</p>}>
      <Restore initialBackup={backup} onCancel={back} onLockChange={setBusy} onRestored={() => window.location.reload()} />
    </Suspense> : creating ? <form onSubmit={event => {
      event.preventDefault()
      open(() => createWallProject(name))
    }}>
      <label>{t('Название стены')}
        <input autoFocus type="text" required maxLength={120} value={name} onChange={event => setName(event.target.value)} />
      </label>
      <button className="project-action primary" type="submit" disabled={!name.trim()}>
        {t('Создать стену')}<Icon name="arrow" />
      </button>
      <button className="project-action" type="button" onClick={back}>{t('Отмена')}</button>
    </form> : <>
      <p className="project-intro">{t('Соберите идеи, персонажей и события вашего мира на одной стене.')}</p>
      <button autoFocus className="project-action primary" disabled={busy} onClick={() => { setError(''); setCreating(true) }}>
        <Icon name="plus" />{t('Создать стену')}
      </button>
      <input type="file" ref={input} hidden accept=".json,application/json" onChange={load} />
      <button className="project-action" disabled={busy} onClick={() => input.current?.click()}>
        <Icon name="file" />{busy ? t('Чтение файла…') : t('Загрузить из резервной копии JSON')}
      </button>
      {projects.length > 0 && <>
        <div className="project-or">{t('или')}</div>
        <h3><Icon name="folder" />{t('Стены проекта')}</h3>
        <ul className="project-list">
          {projects.map(project => {
            const label = project.id === defaultProject.id ? t(project.name) : project.name
            const downloadLabel = t('Сохранить стену в JSON') + ' «' + label + '»'
            const deleteLabel = t('Удалить стену') + ' «' + label + '»'
            return <li key={project.id}>
              <button className="project-open" disabled={busy} aria-current={project.id === current?.id || undefined}
                onClick={() => open(() => project)}>
                <span className="project-folder"><Icon name="folder" /></span>
                <span>{label}
                  {project.updatedAt && <time dateTime={project.updatedAt}>
                    {new Date(project.updatedAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>}
                </span>
              </button>
              <button className="project-download" disabled={busy} aria-label={downloadLabel} title={downloadLabel}
                onClick={() => download(project)}><Icon name="download" /></button>
              <button className="project-danger" disabled={busy} aria-label={deleteLabel} title={deleteLabel}
                onClick={() => { setError(''); setDeleting(project) }}><Icon name="trash" /></button>
            </li>
          })}
        </ul>
      </>}
    </>}
    {error && <p role="alert">{t(error)}</p>}
  </dialog>
}
