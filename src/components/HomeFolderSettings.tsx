import { useLayoutEffect, useRef, useState } from 'react'
import { canNestFolder, defaultFolderColor, type HomeFolder } from '../domain/homeFolders'
import { t } from '../i18n'

export type TreeDeleteTarget = { key: string; name: string; folder?: boolean }

export function TreeDeleteDialog({ target, onCancel, onDelete }: {
  target: TreeDeleteTarget; onCancel: () => void; onDelete: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="atlas-folder-settings atlas-tree-delete" aria-labelledby="atlas-delete-title"
    onCancel={event => { event.preventDefault(); onCancel() }}>
    <h2 id="atlas-delete-title">{t(target.folder ? 'Удалить папку?' : 'Удалить объект?')}</h2>
    <strong>«{target.name}»</strong>
    <p>{t(target.folder ? 'Содержимое папки переместится на уровень выше.' : 'Объект будет удалён из Атласа. Отменить удаление нельзя.')}</p>
    <div className="atlas-folder-actions">
      <button type="button" autoFocus onClick={onCancel}>{t('Отмена')}</button>
      <button type="button" onClick={() => {
        try { onDelete() } catch (issue) {
          setError(issue instanceof Error ? issue.message : 'Не удалось удалить объект. Проверьте хранилище браузера.')
        }
      }}>{t('Удалить')}</button>
    </div>
    {error && <p role="alert">{t(error)}</p>}
  </dialog>
}

export function HomeFolderSettings({ folder, folders, onSave, onDelete, onClose }: {
  folder: HomeFolder; folders: HomeFolder[]
  onSave: (folder: HomeFolder) => void; onDelete: () => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  function apply(action: () => void) {
    try { action(); onClose() }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить папки.') }
  }
  return <dialog ref={dialog} className="atlas-folder-settings" aria-labelledby="atlas-folder-settings-title"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <h2 id="atlas-folder-settings-title">{t('Настройки папки')}</h2>
    <form onSubmit={event => {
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
        <button type="button" onClick={onDelete}>{t('Удалить папку')}</button>
      </div>
    </form>
    {error && <p role="alert">{t(error)}</p>}
  </dialog>
}
