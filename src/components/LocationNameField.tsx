import { useId, useRef, useState } from 'react'
import { t } from '../i18n'
import './LocationNameField.css'

type Suggestion = { id: string; title: string; detail: string }
const normalize = (value: string) => value.trim().toLowerCase().replaceAll('ё', 'е')

// Only choosing an option establishes a link. A matching name alone may refer to another place.
export function LocationNameField({ initial = '', suggestions, onChange }: {
  initial?: string; suggestions: Suggestion[]
  onChange?: (name: string, cardId: string) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initial)
  const [selection, setSelection] = useState<Suggestion>()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [filter, setFilter] = useState('')
  const onMap = !!onChange
  const heading = t(onMap ? 'Свободные карточки локаций' : 'Локации на картах')
  const matches = suggestions.filter(item => !filter || normalize(item.title + ' ' + item.detail).includes(filter))
  const expanded = open && !selection && suggestions.length > 0

  function change(value: string, option?: Suggestion) {
    setName(value)
    setSelection(option)
    setActive(-1)
    setOpen(!option)
    setFilter(option ? '' : normalize(value))
    onChange?.(value, option?.id ?? '')
  }

  return <div className="location-name">
    <label htmlFor={id}>{t(onMap ? 'Название локации' : 'Название')}</label>
    <input ref={input} id={id} type="text" name={onMap ? undefined : 'title'} required={!onMap}
      maxLength={onMap ? 120 : undefined} value={name} autoComplete="off"
      placeholder={t(onMap ? 'Своё название или карточка' : 'Название локации')}
      role="combobox" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={expanded ? id + '-list' : undefined}
      aria-activedescendant={expanded && matches[active] ? id + '-' + active : undefined}
      onFocus={() => { setOpen(true); setFilter('') }}
      onBlur={() => { setOpen(false); setActive(-1) }}
      onChange={event => change(event.target.value)}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape' && expanded) {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          setActive(-1)
        } else if (event.key === 'Enter' && expanded && matches[active]) {
          event.preventDefault()
          change(matches[active].title, matches[active])
        } else if (!selection && matches.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault()
          const next = event.key === 'ArrowDown' ? (active + 1) % matches.length : (active <= 0 ? matches.length : active) - 1
          setOpen(true)
          setActive(next)
          requestAnimationFrame(() => document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' }))
        }
      }} />
    {!onMap && <input type="hidden" name="mapPlace" value={selection?.id ?? ''} />}
    {selection ? <div className="location-choice">
      <span>{t(onMap ? 'Карточка локации' : 'Метка на карте')} · {selection.detail || selection.title}</span>
      <button type="button" aria-label={t('Отменить выбор')} onClick={() => {
        change(initial)
        input.current?.focus()
      }}>×</button>
    </div> : <small>{suggestions.length ? heading + ' · ' + suggestions.length :
      t(onMap ? 'Нет свободных карточек локаций' : 'Нет свободных меток на картах')}</small>}
    {expanded && <div className="location-suggestions">
      <strong>{heading}</strong>
      <div role="listbox" id={id + '-list'} aria-label={heading}>
        {matches.map((option, index) => <button key={option.id} type="button" role="option"
          id={id + '-' + index} tabIndex={-1} aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => change(option.title, option)}>
          <span>{option.title}</span><small>{option.detail}</small>
        </button>)}
      </div>
      {!matches.length && <span role="status">{t('Нет совпадений')}</span>}
    </div>}
  </div>
}
