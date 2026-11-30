import { useId, useState } from 'react'
import { nameCatalogEntries } from '../data/nameCatalog'
import { chooseRandomElfParts, createElfName, elfNameOriginal, getElfNameParts } from '../domain/elfNames'
import type { NameEntry } from '../domain/nameLibrary'
import { t } from '../i18n'
import './ElfNameGenerator.css'

const { prefixes, suffixes } = getElfNameParts(nameCatalogEntries)

type ElfNameGeneratorProps = {
  onChoose?: (entry: NameEntry) => boolean | void
  chooseLabel?: string
  chooseDisabled?: boolean
  successMessage?: string
}

export function ElfNameGenerator({ onChoose, chooseLabel, chooseDisabled = false, successMessage }: ElfNameGeneratorProps) {
  const [prefixId, setPrefixId] = useState(prefixes[0]?.id ?? '')
  const [suffixId, setSuffixId] = useState(suffixes[0]?.id ?? '')
  const [chosen, setChosen] = useState(false)
  const id = useId()
  const prefix = prefixes.find(part => part.id === prefixId)
  const suffix = suffixes.find(part => part.id === suffixId)
  if (!prefix || !suffix) return <p role="status">{t('В таблице не найдены обе части эльфийских имён.')}</p>
  const entry = createElfName(prefix, suffix)

  function randomize() {
    const pair = chooseRandomElfParts(prefixes, suffixes)
    setPrefixId(pair.prefix.id)
    setSuffixId(pair.suffix.id)
    setChosen(false)
  }

  return <section className="elf-name-generator" aria-label={t('Генератор эльфийских имён')}>
    <p className="elf-name-explanation" id={`${id}-help`}>{t('Выберите две части из вашей таблицы или составьте случайное имя. Кириллица передаёт звучание, значения частей сохранены.')}</p>
    <div className="elf-name-part-controls">
      <label htmlFor={`${id}-prefix`}>{t('Первая часть имени')}
        <select id={`${id}-prefix`} value={prefixId} aria-describedby={`${id}-prefix-meaning`} onChange={event => { setPrefixId(event.currentTarget.value); setChosen(false) }}>
          {prefixes.map(part => <option key={part.id} value={part.id}>{part.name} · {part.original}{part.meaning ? ` — ${part.meaning}` : ''}</option>)}
        </select>
      </label>
      <label htmlFor={`${id}-suffix`}>{t('Вторая часть имени')}
        <select id={`${id}-suffix`} value={suffixId} aria-describedby={`${id}-suffix-meaning`} onChange={event => { setSuffixId(event.currentTarget.value); setChosen(false) }}>
          {suffixes.map(part => <option key={part.id} value={part.id}>{part.name} · {part.original}{part.meaning ? ` — ${part.meaning}` : ''}</option>)}
        </select>
      </label>
    </div>
    <div className="elf-name-part-meanings">
      <p id={`${id}-prefix-meaning`}><strong>{prefix.name}</strong> · {prefix.original}<br />{prefix.meaning || t('Значение не указано')}</p>
      <p id={`${id}-suffix-meaning`}><strong>{suffix.name}</strong> · {suffix.original}<br />{suffix.meaning || t('Значение не указано')}</p>
    </div>
    <div className="elf-name-result" aria-live="polite" aria-atomic="true">
      <output aria-label={t('Готовое эльфийское имя')} aria-describedby={`${id}-help`}>{entry.name}</output>
      <span>{t('Латиницей')}: {elfNameOriginal(prefix, suffix)}</span>
      <span>{t('Значения частей')}: {prefix.meaning || t('Не указано')} + {suffix.meaning || t('Не указано')}</span>
    </div>
    <div className="elf-name-actions">
      <button type="button" onClick={randomize}>{t('Случайное сочетание')}</button>
      {onChoose && <button type="button" disabled={chooseDisabled} onClick={() => setChosen(onChoose(entry) !== false)}>{chooseLabel || t('Использовать это имя')}</button>}
    </div>
    {chosen && successMessage && <p className="elf-name-success" role="status">{successMessage}</p>}
  </section>
}
