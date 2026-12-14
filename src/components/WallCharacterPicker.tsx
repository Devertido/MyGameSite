import { useLayoutEffect, useRef, useState } from 'react'
import { loadWorldLibrary, restoreActiveWorld } from '../data/worldLibrary'
import type { WallObject } from '../domain/wallObjects'
import { referenceHref } from '../domain/atlasRoute'
import { t } from '../i18n'

type Character = Extract<WallObject, { kind: 'character' }>['character']

export function WallCharacterPicker({ worldId, onAdd, onClose }: {
  worldId?: string; onAdd: (character: Character) => string; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [world] = useState(() => {
    try {
      const { entries } = loadWorldLibrary()
      return entries.find(entry => entry.id === (worldId ?? restoreActiveWorld(entries)))
    } catch { return undefined }
  })
  const [error, setError] = useState('')
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  const characters = world?.timeline.characters ?? []
  return <dialog ref={dialog} className="wall-editor wall-character-picker" aria-label={t('Добавить персонажа на стену')}
    onCancel={event => { event.preventDefault(); onClose() }}>
    {world && characters.length ? <form onSubmit={event => {
      event.preventDefault()
      const id = new FormData(event.currentTarget).get('character')
      const character = characters.find(item => item.id === id)
      if (!character) return
      const problem = onAdd({ id: character.id, worldId: world.id, name: [character.name, character.surname].filter(Boolean).join(' ') })
      if (problem) setError(problem)
      else onClose()
    }}>
      <label>{t('Персонаж')}<select name="character" required defaultValue="">
        <option value="" disabled>{t('Выберите персонажа')}</option>
        {characters.map(character => <option key={character.id} value={character.id}>{character.name} {character.surname}</option>)}
      </select></label>
      {error && <p role="alert">{t(error)}</p>}
      <footer><button type="button" onClick={onClose}>{t('Отмена')}</button>
        <button type="submit">{t('Добавить персонажа на стену')}</button></footer>
    </form> : <>
      <p>{t('В справочнике этого мира пока нет персонажей.')}</p>
      <a href={referenceHref('characters', { world: world?.id ?? worldId })} target="_blank" rel="noreferrer">{t('Открыть справочник')}</a>
      <button type="button" onClick={onClose}>{t('Закрыть')}</button>
    </>}
  </dialog>
}
