import { useId, useMemo, useState } from 'react'
import { t } from '../i18n'
import { useNameLibrary } from '../data/useNameLibrary'
import { matchNames, mergeNameEntries, nameLengthLimit, type NameEntry } from '../domain/nameLibrary'
import { combinedNameEntries, isCharacterName, nameGenderLabels } from '../data/nameCatalog'
import { ElfNameGenerator } from './ElfNameGenerator'
import './CharacterNameField.css'

export function CharacterNameField({ initial = '' }: { initial?: string }) {
  const { library, error, change } = useNameLibrary()
  const [name, setName] = useState(initial)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [message, setMessage] = useState('')
  const [people, setPeople] = useState('')
  const [gender, setGender] = useState('')
  const [generatedEntry, setGeneratedEntry] = useState<NameEntry | null>(null)
  const listId = useId()
  const helpId = useId()
  const entries = useMemo(() => combinedNameEntries(library.entries).filter(isCharacterName), [library])
  const peoples = [...new Set(['Эльфы', ...entries.flatMap(entry => entry.people ? [entry.people] : [])])].sort((a,b) => a.localeCompare(b,'ru'))
  const selected = entries.filter(entry => (!people || entry.people === people) && (!gender || entry.gender === gender || entry.gender === 'unisex'))
  const matches = matchNames(selected.map(entry => entry.name), name)
  const context = (value: string) => [...new Set(selected.filter(entry => entry.name === value).map(entry =>
    [entry.people, entry.gender && t(nameGenderLabels[entry.gender])].filter(Boolean).join(' · ')).filter(Boolean))].join('; ')
  const expanded = open && matches.length > 0

  function choose(value: string) {
    setName(value); setOpen(false); setActive(-1); setMessage(''); setGeneratedEntry(null)
  }
  function chooseElfName(entry: NameEntry) {
    choose(entry.name)
    setPeople('Эльфы'); setGender(''); setGeneratedEntry(entry)
  }
  function remember() {
    let added = 0
    const saved = change(current => {
      const merged = mergeNameEntries(current.entries, [{ name, kind: 'given',
        ...(people ? { people } : {}), ...(gender ? { gender: gender as 'male'|'female'|'unisex' } : {}),
        ...(generatedEntry?.name === name && generatedEntry.note ? { note: generatedEntry.note } : {}),
      }])
      added = merged.added
      return { version: 2, entries: merged.entries }
    })
    if (saved) setMessage(added ? t('Имя добавлено в базу.') : t('Это имя уже есть в базе.'))
  }

  return <div className="character-name-field">
    <div className="character-name-input">
    <label>{t('Имя')}<br /><input name="name" required maxLength={nameLengthLimit} value={name}
      role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
      aria-activedescendant={expanded && active >= 0 && matches[active] ? `${listId}-${active}` : undefined}
      aria-describedby={helpId} autoComplete="off"
      onChange={event => { setName(event.currentTarget.value); setOpen(true); setActive(-1); setMessage(''); setGeneratedEntry(null) }}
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
    {expanded && <ul id={listId} role="listbox" aria-label={t('Имена из базы')} className="character-name-options">
      {matches.map((value, index) => <li role="presentation" key={value}>
        <button type="button" role="option" id={`${listId}-${index}`} aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(value)}><span>{value}</span>{context(value) && <small>{context(value)}</small>}</button>
      </li>)}
    </ul>}
    </div>
    <small id={helpId}>{t('Подсказки из вашей таблицы и личных дополнений.')} {t('Управление: Настройки → База имён.')}</small>
    <details className="character-name-filters"><summary>{t('Народ и пол для подсказок')}</summary><div>
      <select aria-label={t('Народ для подсказок')} value={people} onChange={event => { setPeople(event.currentTarget.value); setActive(-1) }}><option value="">{t('Все народы')}</option>{peoples.map(value => <option key={value}>{value}</option>)}</select>
      <select aria-label={t('Пол для подсказок')} value={gender} onChange={event => { setGender(event.currentTarget.value); setActive(-1) }}><option value="">{t('Любой пол')}</option>{Object.entries(nameGenderLabels).map(([value,label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
    </div></details>
    <details className="elf-name-generator-details"><summary>{t('Эльфийское имя из двух частей')}</summary>
      <ElfNameGenerator onChoose={chooseElfName} successMessage={t('Имя подставлено в поле персонажа.')} />
    </details>
    <button type="button" className="name-remember-button" disabled={!name.trim() || Boolean(error)} onClick={remember}>{t('Запомнить имя')}</button>
    {message && <small role="status">{message}</small>}
    {error && <small role="alert">{error}</small>}
  </div>
}
