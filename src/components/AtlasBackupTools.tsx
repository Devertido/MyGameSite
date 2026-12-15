import { useId, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { AtlasBackupRestoreError, exportFullAtlasBackup, fullAtlasBackupByteLimit,
  previewFullAtlasBackup, restoreFullAtlasBackup, type FullAtlasBackupPreview } from '../data/atlasBackup'
import { t } from '../i18n'
import '../AtlasBackup.css'

function downloadJson(json: string, filename: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }))
  try {
    const link = document.createElement('a')
    link.href = url; link.download = filename; link.click()
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
}

function openRestoredAtlas() {
  // The previous link may refer to a world or record absent from this backup.
  const target = new URL(window.location.href)
  target.hash = '#cabinet'
  window.history.replaceState(null, '', target)
  window.location.reload()
}

type PreparedBackup = { json: string; preview: FullAtlasBackupPreview }
type AtlasBackupToolsProps = {
  initialBackup?: PreparedBackup
  onCancel?: () => void
  onLockChange?: (locked: boolean) => void
  /** Reload or remount all consumers, since they keep data in React state. */
  onRestored?: () => void
}

export function AtlasBackupTools({ initialBackup, onCancel, onLockChange, onRestored }: AtlasBackupToolsProps = {}) {
  const headingId = useId()
  const inputId = useId()
  const reloadHeadingId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const reloadDialog = useRef<HTMLDialogElement>(null)
  const [pasted, setPasted] = useState('')
  const [prepared, setPrepared] = useState<PreparedBackup | null>(initialBackup ?? null)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [restored, setRestored] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [recovery, setRecovery] = useState('')
  const [recoveryRequested, setRecoveryRequested] = useState(false)
  const disabled = busy || restored || Boolean(recovery)
  useLayoutEffect(() => { onLockChange?.(disabled) }, [disabled, onLockChange])
  useLayoutEffect(() => {
    if (restored && reloadDialog.current && !reloadDialog.current.open) reloadDialog.current.showModal()
  }, [restored])

  function prepare(json: string) {
    setPrepared(null); setConfirmed(false); setError(''); setMessage('')
    const preview = previewFullAtlasBackup(json)
    setPrepared({ json, preview })
  }
  async function download() {
    setBusy(true); setError(''); setMessage('')
    try {
      downloadJson(await exportFullAtlasBackup(), `atlas-full-${new Date().toISOString().slice(0, 10)}.json`)
      setMessage(t('Общая копия Атласа скачана.'))
    } catch (issue) { setError(issue instanceof Error ? t(issue.message) : t('Не удалось сохранить резервную копию.')) }
    finally { setBusy(false) }
  }
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true); setPrepared(null); setConfirmed(false); setError(''); setMessage('')
    try {
      if (file.size > fullAtlasBackupByteLimit) throw new Error(t('Общая копия превышает 64 МБ.'))
      prepare(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
    } catch (issue) { setError(issue instanceof Error ? t(issue.message) : t('Не удалось прочитать общую копию. Проверьте JSON-файл.')) }
    finally { setBusy(false) }
  }
  async function restore() {
    if (!prepared || !confirmed || disabled) return
    setBusy(true); setError(''); setMessage('')
    try {
      await restoreFullAtlasBackup(prepared.json)
    } catch (issue) {
      if (issue instanceof AtlasBackupRestoreError) setRecovery(issue.recoveryJson)
      setError(issue instanceof Error ? t(issue.message) : t('Не удалось восстановить Атлас. Исходные данные сохранены.'))
      setBusy(false)
      return
    }
    setPrepared(null); setPasted(''); setConfirmed(false); setRestored(true); setBusy(false)
    setMessage(t('Атлас восстановлен. Обновите страницу, чтобы открыть восстановленные данные.'))
    try { onRestored?.() }
    catch { /* The restore succeeded; the reload button remains available. */ }
  }
  const preview = initialBackup && recovery ? undefined : prepared?.preview

  return <section className="atlas-backup-tools" aria-labelledby={initialBackup ? undefined : headingId} aria-busy={busy}>
    {!initialBackup && <>
      <h3 id={headingId}>{t('Общая резервная копия Атласа')}</h3>
      <p>{t('Один файл сохраняет все миры, независимый справочник, книги, рабочий стол, базу имён, настройки, пейзаж и вашу музыку.')}</p>
      <div className="atlas-backup-actions">
        <button type="button" disabled={disabled} onClick={() => void download()}>{t('Скачать весь Атлас')}</button>
        <button type="button" disabled={disabled} onClick={() => fileInput.current?.click()}>{busy ? t('Подождите…') : t('Загрузить общую копию')}</button>
        <input ref={fileInput} type="file" hidden disabled={disabled} accept=".json,application/json" onChange={event => void chooseFile(event)} />
      </div>
      <details className="atlas-backup-paste"><summary>{t('Вставить JSON общей копии')}</summary>
        <label htmlFor={inputId}>{t('Текст общей копии Атласа')}</label>
        <textarea id={inputId} rows={6} value={pasted} disabled={disabled} spellCheck={false} onChange={event => {
          setPasted(event.currentTarget.value); setPrepared(null); setConfirmed(false); setError(''); setMessage('')
        }} />
        <button type="button" disabled={disabled || !pasted.trim()} onClick={() => {
          try { prepare(pasted) }
          catch (issue) { setError(issue instanceof Error ? t(issue.message) : t('Не удалось прочитать общую копию. Проверьте JSON-файл.')) }
        }}>{t('Проверить общую копию')}</button>
      </details>
    </>}
    {error && <p className="atlas-backup-error" role="alert">{error}</p>}
    {message && <p className="atlas-backup-status" role="status">{message}</p>}
    {recovery && <div className="atlas-backup-recovery">
      <p>{t('Исходная копия подготовлена до начала восстановления. Сохраните её, прежде чем закрывать страницу.')}</p>
      <button type="button" onClick={() => {
        downloadJson(recovery, 'atlas-recovery-before-restore.json')
        setRecoveryRequested(true)
      }}>{t('Скачать исходную копию для восстановления')}</button>
    </div>}
    {initialBackup && (restored || recoveryRequested) && <button type="button" className="atlas-backup-reload" onClick={() => window.location.reload()}>{t('Обновить страницу')}</button>}
    {restored && !initialBackup && <dialog ref={reloadDialog} className="atlas-backup-reload-dialog" aria-labelledby={reloadHeadingId} onCancel={event => { event.preventDefault(); event.stopPropagation() }}>
      <h3 id={reloadHeadingId}>{t('Атлас восстановлен')}</h3>
      <p>{t('Обновите страницу, чтобы открыть восстановленные данные.')}</p>
      <button type="button" className="atlas-backup-reload" autoFocus onClick={openRestoredAtlas}>{t('Обновить страницу')}</button>
    </dialog>}
    {preview && <section className="atlas-backup-preview" aria-label={t('Предварительный просмотр общей копии')}>
      <h4>{t('Предварительный просмотр')}</h4>
      <p>{t('Дата копии')}: {new Date(preview.createdAt).toLocaleString()}</p>
      <dl>
        <div><dt>{t('Проектов в копии')}</dt><dd>{preview.projects}</dd></div>
        <div><dt>{t('Папки')}</dt><dd>{preview.folders}</dd></div>
        {preview.homeCards > 0 && <div><dt>{t('Карточки Атласа')}</dt><dd>{preview.homeCards}</dd></div>}
        <div><dt>{t('Деревья навыков')}</dt><dd>{preview.skills}</dd></div>
        <div><dt>{t('Ветки сюжета')}</dt><dd>{preview.stories}</dd></div>
        <div><dt>{t('Списки задач')}</dt><dd>{preview.taskLists}</dd></div>
        <div><dt>{t('Карты мира')}</dt><dd>{preview.worldMaps}</dd></div>
        <div><dt>{t('Миров в копии')}</dt><dd>{preview.worlds.length}</dd></div>
        <div><dt>{t('Независимый справочник')}</dt><dd>{preview.referenceName ?? t('Нет сохранённых записей')}</dd></div>
        <div><dt>{t('Книги')}</dt><dd>{preview.books}</dd></div>
        <div><dt>{t('Карточки стола')}</dt><dd>{preview.cards}</dd></div>
        <div><dt>{t('Связи стола')}</dt><dd>{preview.links}</dd></div>
        <div><dt>{t('Имена')}</dt><dd>{preview.names}</dd></div>
        <div><dt>{t('Настройки и выбор мира')}</dt><dd>{preview.settings}</dd></div>
        <div><dt>{t('Музыка')}</dt><dd>{preview.music ? `${preview.music.name} (${(preview.music.size / 1024 / 1024).toFixed(2)} ${t('МБ')})` : t('Встроенный трек')}</dd></div>
      </dl>
      {preview.worlds.length > 0 && <ul>{preview.worlds.slice(0, 20).map(world => <li key={world.id}>
        <strong>{world.name}</strong> — {t('Календари')}: {world.calendars}; {t('Персонажи')}: {world.characters}; {t('События')}: {world.events}
      </li>)}</ul>}
      {preview.worlds.length > 20 && <p>{t('Показаны первые 20 миров. Будут восстановлены все миры из копии.')}</p>}
      <p className="atlas-backup-replace-warning">
        {t('Полное восстановление заменит текущие миры, справочник, книги, стол, базу имён, настройки и музыку данными из копии. Отсутствующие в копии данные будут удалены из Атласа.')}{' '}
        {t('Проекты, папки, карточки, схемы и списки задач также будут заменены данными из копии.')}
      </p>
      <label className="atlas-backup-confirm"><input type="checkbox" checked={confirmed} disabled={disabled} onChange={event => setConfirmed(event.currentTarget.checked)} />
        <span>{t('Понимаю, что текущие данные Атласа будут полностью заменены этой копией.')}</span>
      </label>
      <div className="atlas-backup-actions">
        <button type="button" className="atlas-backup-replace" disabled={disabled || !confirmed} onClick={() => void restore()}>{initialBackup && busy ? t('Подождите…') : t('Заменить текущий Атлас')}</button>
        <button type="button" disabled={disabled} onClick={() => { setPrepared(null); setConfirmed(false); onCancel?.() }}>{t('Отмена')}</button>
      </div>
    </section>}
    {!initialBackup && <p className="atlas-backup-note">{t('Общая копия: до 64 МБ, ваша музыка: MP3 до 20 МБ. Старые копии миров загружайте отдельно в разделе копий миров.')}</p>}
  </section>
}
