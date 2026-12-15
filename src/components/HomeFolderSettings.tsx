import { useLayoutEffect, useRef, useState } from 'react'
import { canNestFolder, defaultFolderColor, type HomeFolder } from '../domain/homeFolders'
import { t } from '../i18n'

export function HomeFolderSettings({ folder, folders, onSave, onDelete, onClose }: {
  folder: HomeFolder; folders: HomeFolder[]
  onSave: (folder: HomeFolder) => void; onDelete: () => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  function apply(action: () => void) {
    try { action(); onClose() }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить папки.') }
  }
  return <dialog ref={dialog} className="atlas-folder-settings" aria-labelledby="atlas-folder-settings-title"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <h2 id="atlas-folder-settings-title">{t(deleting ? 'Удалить папку?' : 'Настройки папки')}</h2>
    {deleting ? <>
      <p>{folder.name}</p>
      <div className="atlas-folder-actions">
        <button type="button" autoFocus onClick={() => { setError(''); setDeleting(false) }}>{t('Отмена')}</button>
        <button type="button" onClick={() => apply(onDelete)}>{t('Удалить')}</button>
      </div>
    </> : <form onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      apply(() => onSave({ ...folder, name: String(data.get('name')), color: String(data.get('color')),
        parentId: String(data.get('parent') || '') || undefined }))
    }}>
      <label>{t('Название папки')}<input name="name" defaultValue={folder.name} required maxLength={120} autoFocus /></label>
      <label>{t('Цвет папки')}<input name="color" type="color" defaultValue={folder.color ?? defaultFolderColor} /></label>
      <label>{t('Родительская папка')}<select name="parent" defaultValue={folder.parentId ?? ''}>
        <option value="">{t('Корень дерева')}</option>
        {folders.filter(item => canNestFolder(folders, folder.id, item.id)).map(item =>
          <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <div className="atlas-folder-actions">
        <button type="submit">{t('Сохранить')}</button>
        <button type="button" onClick={onClose}>{t('Отмена')}</button>
        <button type="button" onClick={() => { setError(''); setDeleting(true) }}>{t('Удалить папку')}</button>
      </div>
    </form>}
    {error && <p role="alert">{t(error)}</p>}
  </dialog>
}
