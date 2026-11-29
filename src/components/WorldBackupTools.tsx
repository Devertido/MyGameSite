import { useRef, useState, type ChangeEvent } from 'react'
import { exportAtlas, exportTimeline, previewBackup, saveTimelineCopies, type SavedTimeline } from '../data/timelineStorage'
import type { Timeline } from '../domain/timeline'
import { t } from '../i18n'
import '../WorldBackup.css'

const maxBackupBytes = 25 * 1024 * 1024

export function WorldBackupTools({ entries, selectedId, onImported, refresh }: {
  entries: SavedTimeline[]
  selectedId: string
  onImported: (id: string) => void
  refresh: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pasted, setPasted] = useState('')
  const [preview, setPreview] = useState<Timeline[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const selected = entries.find(entry => entry.id === selectedId)

  function download(all: boolean) {
    setError(''); setMessage('')
    try {
      if (!all && !selected) throw new Error(t('Выберите мир для сохранения.'))
      if (all && !entries.length) throw new Error(t('Нет миров для сохранения.'))
      const json = all ? exportAtlas(entries.map(entry => entry.timeline)) : exportTimeline(selected!.timeline)
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = all ? 'atlas-worlds.json' : 'atlas-world.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage(all ? t('Копия всех миров скачана.') : t('Копия выбранного мира скачана.'))
    } catch (issue) { setError(issue instanceof Error ? issue.message : t('Не удалось сохранить резервную копию.')) }
  }

  function prepare(json: string) {
    setPreview(null); setError(''); setMessage('')
    if (new TextEncoder().encode(json).byteLength > maxBackupBytes) throw new Error(t('Файл слишком большой. Максимальный размер — 25 МБ.'))
    try {
      setPreview(previewBackup(json.replace(/^\uFEFF/u, '')))
    } catch (issue) {
      if (issue instanceof SyntaxError) throw new Error(t('Не удалось прочитать копию. Проверьте JSON-файл.'))
      throw issue
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true); setPreview(null); setError(''); setMessage('')
    try {
      if (file.size > maxBackupBytes) throw new Error(t('Файл слишком большой. Максимальный размер — 25 МБ.'))
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      prepare(text)
    } catch (issue) { setError(issue instanceof Error ? issue.message : t('Не удалось прочитать копию. Проверьте JSON-файл.')) }
    finally { setBusy(false) }
  }

  function confirm() {
    if (!preview || busy) return
    setError(''); setMessage('')
    let copies: SavedTimeline[]
    try { copies = saveTimelineCopies(preview) }
    catch (issue) {
      setError(issue instanceof Error ? issue.message : t('Не удалось сохранить копии. Проверьте доступное место в хранилище браузера.'))
      return
    }
    setPreview(null); setPasted('')
    setMessage(`${t('Импортировано копий: ')}${copies.length}. ${t('Исходные миры сохранены.')}`)
    refresh()
    if (copies[0]) onImported(copies[0].id)
  }

  return <div className="world-backup-tools">
    <p>{t('Здесь сохраняются миры: календари, события, персонажи, организации, летописи, предметы, локации и изображения в их записях.')}</p>
    <p className="world-backup-note">{t('Книги, рабочий стол, база имён и музыка сохраняются отдельно. Эта копия содержит только миры.')}</p>
    {selected && <p>{t('Выбранный мир')}: <strong>{selected.timeline.name}</strong></p>}
    <div className="world-backup-actions">
      <button type="button" disabled={!selected || busy} onClick={() => download(false)}>{t('Скачать выбранный мир')}</button>
      <button type="button" disabled={!entries.length || busy} onClick={() => download(true)}>{t('Скачать все миры')}</button>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? t('Чтение файла…') : t('Загрузить JSON')}</button>
      <input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={event => { void chooseFile(event) }} />
    </div>
    <details className="world-backup-paste"><summary>{t('Вставить JSON')}</summary>
      <label>{t('Текст резервной копии')}<textarea aria-label={t('Текст резервной копии')} rows={6} value={pasted} disabled={busy} onChange={event => { setPasted(event.currentTarget.value); setPreview(null) }} spellCheck={false} /></label>
      <button type="button" disabled={busy || !pasted.trim()} onClick={() => {
        try { prepare(pasted) }
        catch (issue) { setError(issue instanceof Error ? issue.message : t('Не удалось прочитать копию. Проверьте JSON-файл.')) }
      }}>{t('Проверить копию')}</button>
    </details>
    {error && <p className="world-backup-error" role="alert">{error}</p>}
    {message && <p className="world-backup-status" role="status">{message}</p>}
    {preview && <section className="world-backup-preview" aria-labelledby="world-backup-preview-title">
      <h3 id="world-backup-preview-title">{t('Предварительный просмотр')}</h3>
      <p>{t('Миров в копии')}: <strong>{preview.length}</strong>. {t('Импорт создаст новые копии; существующие записи останутся без изменений.')}</p>
      <ul>{preview.slice(0, 20).map((world, index) => <li key={index}>
        <strong>{world.name}</strong> <span>({world.startYear} — {world.endYear})</span>
        <small>{t('Календари')}: {world.calendars.length}; {t('События')}: {world.events?.length ?? 0}; {t('Персонажи')}: {world.characters?.length ?? 0}; {t('Организации')}: {world.organizations?.length ?? 0}; {t('Летописи')}: {world.chronicles?.length ?? 0}; {t('Предметы')}: {world.items?.length ?? 0}; {t('Локации')}: {world.locations?.length ?? 0}.</small>
      </li>)}</ul>
      {preview.length > 20 && <p>{t('Показаны первые 20 миров. Будут импортированы все миры из копии.')}</p>}
      <div className="world-backup-actions"><button type="button" onClick={confirm}>{t('Импортировать копии')}</button><button type="button" onClick={() => setPreview(null)}>{t('Отмена')}</button></div>
    </section>}
    <p className="world-backup-help">{t('Поддерживаются старые JSON-копии одного таймлайна и всего атласа. Размер файла — до 25 МБ.')}</p>
  </div>
}
