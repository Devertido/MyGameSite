import { useId, useState } from 'react'
import { t } from '../i18n'
import { useNameLibrary } from '../data/useNameLibrary'
import { matchNames, mergeNames, nameLengthLimit } from '../domain/nameLibrary'
import './CharacterNameField.css'

export function CharacterNameField({ initial = '' }: { initial?: string }) {
  const { library, error, change } = useNameLibrary()
  const [name, setName] = useState(initial)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [message, setMessage] = useState('')
  const listId = useId()
  const helpId = useId()
  const matches = matchNames(library.names, name)
  const expanded = open && matches.length > 0

  function choose(value: string) {
    setName(value); setOpen(false); setActive(-1); setMessage('')
  }
  function remember() {
    let added = 0
    const saved = change(current => {
      const merged = mergeNames(current.names, [name])
      added = merged.added
      return { version: 1, names: merged.names }
    })
    if (saved) setMessage(added ? 'Имя добавлено в базу.' : 'Это имя уже есть в базе.')
  }

  return <div className="character-name-field">
    <label>{t('Имя')}<br /><input name="name" required maxLength={nameLengthLimit} value={name}
      role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
      aria-activedescendant={expanded && active >= 0 && matches[active] ? `${listId}-${active}` : undefined}
      aria-describedby={helpId} autoComplete="off"
      onChange={event => { setName(event.currentTarget.value); setOpen(true); setActive(-1); setMessage('') }}
      onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1) }}
      onKeyDown={event => {
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
          event.preventDefault(); setOpen(true)
          setActive(index => event.key === 'ArrowDown' ? (index + 1) % matches.length : (index <= 0 ? matches.length : index) - 1)
        } else if (event.key === 'Enter' && expanded && active >= 0 && matches[active]) {
          event.preventDefault(); choose(matches[active])
        } else if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation(); setOpen(false); setActive(-1)
        }
      }} /></label>
    {expanded && <ul id={listId} role="listbox" aria-label="Имена из базы" className="character-name-options">
      {matches.map((value, index) => <li role="presentation" key={value}>
        <button type="button" role="option" id={`${listId}-${index}`} aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(value)}>{value}</button>
      </li>)}
    </ul>}
    <small id={helpId}>Подсказки из вашей базы. Управление: Настройки → База имён.</small>
    <button type="button" className="name-remember-button" disabled={!name.trim() || Boolean(error)} onClick={remember}>Запомнить имя</button>
    {message && <small role="status">{message}</small>}
    {error && <small role="alert">{error}</small>}
  </div>
}
