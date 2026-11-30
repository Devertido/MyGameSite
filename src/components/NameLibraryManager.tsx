import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNameLibrary } from '../data/useNameLibrary'
import { combinedNameEntries, nameCatalogEntries, nameCatalogKeys, nameCatalogSource, nameGenderLabels, nameKindLabels } from '../data/nameCatalog'
import { entryKey, matchNameEntries, matchNames, mergeNameEntries, nameImportByteLimit, nameExportSizeError, parseNameEntryImport, serializeNameExport, type NameEntry } from '../domain/nameLibrary'
import { t } from '../i18n'
import { displayElfNameEntry } from '../domain/elfNames'
import { ElfNameGenerator } from './ElfNameGenerator'
import '../NameLibrary.css'

export function NameLibraryManager() {
  const { library, error, change } = useNameLibrary()
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState('')
  const [gender, setGender] = useState('')
  const [kind, setKind] = useState('')
  const [origin, setOrigin] = useState('')
  const [draftPeople, setDraftPeople] = useState('')
  const [draftGender, setDraftGender] = useState('')
  const [draftKind, setDraftKind] = useState('given')
  const [message, setMessage] = useState('')
  const [inputError, setInputError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removed, setRemoved] = useState<NameEntry | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const entries = useMemo(() => combinedNameEntries(library.entries), [library])
  const personalKeys = new Set(library.entries.map(entryKey))
  const peoples = [...new Set(entries.flatMap(entry => entry.people ? [entry.people] : []))].sort((a, b) => a.localeCompare(b, 'ru'))
  const selected = entries.filter(entry => (!people || entry.people === people) && (!gender || entry.gender === gender) &&
    (!kind || entry.kind === kind) && (!origin || (origin === 'personal' ? personalKeys.has(entryKey(entry)) : nameCatalogKeys.has(entryKey(entry)))))
  const filtered = query.trim() ? [...new Map([
    ...matchNameEntries(selected, query, entries.length),
    ...selected.filter(entry => displayElfNameEntry(entry) !== entry.name && matchNames([displayElfNameEntry(entry)], query, 1).length),
  ].map(entry => [entryKey(entry), entry])).values()] : selected
  const displayed = filtered.slice(0, 100)

  function addEntries(incoming: NameEntry[], source: string, skipCatalog = false) {
    if (!incoming.length) throw new Error(t('В списке нет имён. Добавьте хотя бы одно имя.'))
    const newEntries = skipCatalog ? incoming.filter(entry => !nameCatalogKeys.has(entryKey(entry))) : incoming
    let result = { added: 0, duplicates: incoming.length - newEntries.length }
    const saved = change(current => {
      const merged = mergeNameEntries(current.entries, newEntries)
      result = { added: merged.added, duplicates: result.duplicates + merged.duplicates }
      return { version: 2, entries: merged.entries }
    })
    if (saved) {
      setMessage(`${source}. ${t('Добавлено')}: ${result.added}; ${t('Повторов пропущено')}: ${result.duplicates}.`)
      setInputError('')
    }
    return saved
  }

  function addDraft() {
    setMessage(''); setInputError('')
    try {
      const incoming = parseNameEntryImport(draft, 'names.txt').map(entry => ({ ...entry,
        ...(draftPeople.trim() ? { people: draftPeople.trim() } : {}),
        ...(draftGender ? { gender: draftGender as NameEntry['gender'] } : {}), kind: draftKind as NameEntry['kind'],
      }))
      if (addEntries(incoming, t('Список сохранён'))) setDraft('')
    } catch (issue) { setInputError(issue instanceof Error ? issue.message : t('Не удалось добавить имена.')) }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true); setMessage(''); setInputError('')
    try {
      if (file.size > nameImportByteLimit) throw new Error(t('Файл слишком большой. Максимальный размер — 16 МБ.'))
      let content: string
      try { content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) }
      catch { throw new Error(t('Сохраните файл в кодировке UTF-8 и загрузите снова.')) }
      addEntries(parseNameEntryImport(content, file.name), t('База загружена'), true)
    } catch (issue) { setInputError(issue instanceof Error ? issue.message : t('Не удалось загрузить базу имён.')) }
    finally { setBusy(false) }
  }

  function exportFile() {
    setInputError('')
    try {
      const blob = new Blob([serializeNameExport(entries)], { type: 'application/json;charset=utf-8' })
      if (blob.size > nameImportByteLimit) throw new Error(t(nameExportSizeError))
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = 'atlas-names.json'; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage(t('База имён выгружена в atlas-names.json.'))
    } catch (issue) { setInputError(issue instanceof Error ? t(issue.message) : t('Не удалось выгрузить базу имён.')) }
  }

  function removeEntry(entry: NameEntry) {
    setMessage(''); setInputError('')
    if (change(current => ({ version: 2, entries: current.entries.filter(item => entryKey(item) !== entryKey(entry)) }))) {
      setRemoved(entry); setMessage(t('Личная запись удалена. Последнее удаление можно отменить.'))
    }
  }

  function restoreEntry() {
    if (!removed) return
    try { if (addEntries([removed], t('Удаление отменено'))) setRemoved(null) }
    catch (issue) { setInputError(issue instanceof Error ? issue.message : t('Не удалось восстановить имя.')) }
  }

  return <div className="name-library-manager">
    <p className="name-library-notice">{t('Ваша таблица подключена к подсказкам персонажей. Личные дополнения сохраняются в этом браузере и доступны во всех мирах.')}</p>
    <p className="name-library-count">{t('Из таблицы')}: <strong>{nameCatalogEntries.length.toLocaleString('ru')}</strong>. {t('Личных записей')}: <strong>{library.entries.length.toLocaleString('ru')}</strong>.</p>
    <p className="name-library-help"><a href={nameCatalogSource.url} target="_blank" rel="noreferrer">{t('Исходная таблица')} — {nameCatalogSource.sheet}</a>. {t('Сохранённая копия от')} {nameCatalogSource.importedAt}. {t('Изменения в Google Таблице не загружаются автоматически.')}</p>
    <h3>{t('Эльфийское имя из двух частей')}</h3>
    <ElfNameGenerator chooseLabel={t('Сохранить имя в базу')} chooseDisabled={busy || Boolean(error)} successMessage={t('Имя сохранено в личные дополнения.')} onChoose={entry => {
      setMessage(''); setInputError('')
      try { return addEntries([entry], t('Эльфийское имя сохранено')) }
      catch (issue) { setInputError(issue instanceof Error ? issue.message : t('Не удалось добавить имена.')); return false }
    }} />
    <label className="name-library-label name-library-search">{t('Поиск в базе')}
      <input type="search" aria-label={t('Поиск имени в базе')} value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder={t('Начните вводить имя…')} />
    </label>
    <div className="name-library-filters">
      <label>{t('Народ')}<select value={people} onChange={event => setPeople(event.currentTarget.value)}><option value="">{t('Все народы')}</option>{peoples.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>{t('Пол')}<select value={gender} onChange={event => setGender(event.currentTarget.value)}><option value="">{t('Любой')}</option>{Object.entries(nameGenderLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
      <label>{t('Тип')}<select value={kind} onChange={event => setKind(event.currentTarget.value)}><option value="">{t('Все типы')}</option>{Object.entries(nameKindLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
      <label>{t('Источник')}<select value={origin} onChange={event => setOrigin(event.currentTarget.value)}><option value="">{t('Вся база')}</option><option value="catalog">{t('Ваша таблица')}</option><option value="personal">{t('Мои дополнения')}</option></select></label>
    </div>
    <p className="name-library-help">{t('Найдено')}: {filtered.length.toLocaleString('ru')}. {t('Фамилии, поселения и части эльфийских имён сохранены отдельно от готовых имён.')}</p>
    {displayed.length ? <ul className="name-library-list" aria-label={t('Сохранённые имена')}>
      {displayed.map(entry => <li key={entryKey(entry)}><div className="name-library-entry"><strong>{displayElfNameEntry(entry)}</strong>{displayElfNameEntry(entry) !== entry.name && <small>{t('Исходная запись')}: {entry.name}</small>}<small>{[entry.people, entry.gender && t(nameGenderLabels[entry.gender]), t(nameKindLabels[entry.kind ?? 'given']), personalKeys.has(entryKey(entry)) ? t('Мои дополнения') : t('Ваша таблица')].filter(Boolean).join(' · ')}</small>{entry.note && <span className="name-library-note">{entry.note}</span>}</div>
        {personalKeys.has(entryKey(entry)) && <button type="button" disabled={busy} aria-label={`${t('Удалить имя')}: ${entry.name}`} title={t('Удалить личную запись')} onClick={() => removeEntry(entry)}>×</button>}
      </li>)}
    </ul> : <p className="name-library-empty">{t('По этому запросу имён не найдено.')}</p>}
    {filtered.length > displayed.length && <p className="name-library-help">{t('Показаны первые 100 записей. Уточните поиск или выберите народ.')}</p>}
    <p className="name-library-help">{t('Данные без заголовков сохранены в категории «Без категории». Классификация остальных колонок сохранена как в исходной таблице.')}</p>
    <h3>{t('Добавить свои имена')}</h3>
    <div className="name-library-filters name-library-add-fields">
      <label>{t('Народ')}<input aria-label={t('Народ для новых имён')} list="name-library-peoples" maxLength={120} value={draftPeople} onChange={event => setDraftPeople(event.currentTarget.value)} placeholder={t('Не указан')} /></label>
      <label>{t('Пол')}<select aria-label={t('Пол новых имён')} value={draftGender} onChange={event => setDraftGender(event.currentTarget.value)}><option value="">{t('Не указан')}</option>{Object.entries(nameGenderLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
      <label>{t('Тип')}<select aria-label={t('Тип новых имён')} value={draftKind} onChange={event => setDraftKind(event.currentTarget.value)}>{Object.entries(nameKindLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
    </div>
    <datalist id="name-library-peoples">{peoples.map(value => <option key={value} value={value} />)}</datalist>
    <label className="name-library-label">{t('Одно имя на строку')}
      <textarea aria-label={t('Имена для добавления')} rows={3} value={draft} disabled={busy} onChange={event => setDraft(event.currentTarget.value)} placeholder={'Альрик\nЭлира\nМариус'} />
    </label>
    <div className="name-library-actions">
      <button type="button" disabled={busy || !draft.trim() || Boolean(error)} onClick={addDraft}>{t('Добавить имена')}</button>
      <button type="button" disabled={busy || Boolean(error)} onClick={() => fileInput.current?.click()}>{busy ? t('Чтение файла…') : t('Загрузить базу')}</button>
      <button type="button" disabled={busy || !entries.length || Boolean(error)} onClick={exportFile}>{t('Скачать базу')}</button>
      <input ref={fileInput} type="file" hidden accept=".txt,.csv,.tsv,.json" onChange={event => { void importFile(event) }} />
    </div>
    {(inputError || error) && <p className="name-library-error" role="alert">{inputError || error}</p>}
    {message && <p className="name-library-status" role="status">{message}</p>}
    {removed && <button className="name-library-undo" type="button" disabled={busy || Boolean(error)} onClick={restoreEntry}>↶ {t('Вернуть имя')}: {removed.name}</button>}
    <details className="name-library-formats"><summary>{t('Как подготовить файл с именами')}</summary>
      <p>{t('TXT, CSV, TSV или JSON, кодировка UTF-8, до 16 МБ. Загрузка дополняет базу, не заменяя ваши записи.')}</p>
      <p>{t('TXT: одно имя на строку. JSON: список строк или файл, скачанный кнопкой «Скачать базу».')}</p>
      <p>{t('Для CSV используйте колонки «Имя», «Народ», «Пол», «Тип», «Примечание». Пол и тип можно указывать как в примере. Поля кроме имени необязательны.')}</p><pre>{'Имя;Народ;Пол;Тип;Примечание\nАльрик;Люди Севера;male;given;\nЭлира;Эльфы;female;given;Светлая'}</pre>
      <p>{t('Типы: given — имя, surname — фамилия, place — поселение, prefix и suffix — части имени, other — без категории. Пол: male, female, unisex.')}</p>
    </details>
  </div>
}
