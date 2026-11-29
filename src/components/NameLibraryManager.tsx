import { useRef, useState, type ChangeEvent } from 'react'
import { useNameLibrary } from '../data/useNameLibrary'
import { matchNames, mergeNames, nameImportByteLimit, nameLibraryLimit, parseNameImport } from '../domain/nameLibrary'
import '../NameLibrary.css'

export function NameLibraryManager() {
  const { library, error, change } = useNameLibrary()
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [inputError, setInputError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removed, setRemoved] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const filtered = query.trim() ? matchNames(library.names, query, nameLibraryLimit) : library.names
  const displayed = filtered.slice(0, 100)

  function addNames(names: string[], source: string) {
    if (!names.length) throw new Error('В списке нет имён. Добавьте хотя бы одно имя.')
    let result = { added: 0, duplicates: 0 }
    const saved = change(current => {
      const merged = mergeNames(current.names, names)
      result = merged
      return { version: 1, names: merged.names }
    })
    if (saved) {
      setMessage(`${source}: добавлено ${result.added}, повторов пропущено ${result.duplicates}.`)
      setInputError('')
    }
    return saved
  }

  function addDraft() {
    setMessage(''); setInputError('')
    try { if (addNames(parseNameImport(draft, 'names.txt'), 'Список сохранён')) setDraft('') }
    catch (issue) { setInputError(issue instanceof Error ? issue.message : 'Не удалось добавить имена.') }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true); setMessage(''); setInputError('')
    try {
      if (file.size > nameImportByteLimit) throw new Error('Файл слишком большой. Максимальный размер — 2 МБ.')
      let content: string
      try { content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) }
      catch { throw new Error('Не удалось прочитать файл как UTF-8. Сохраните базу в кодировке UTF-8 и загрузите снова.') }
      addNames(parseNameImport(content, file.name), 'База загружена')
    } catch (issue) { setInputError(issue instanceof Error ? issue.message : 'Не удалось загрузить базу имён.') }
    finally { setBusy(false) }
  }

  function exportFile() {
    setInputError('')
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(library, null, 2)], { type: 'application/json;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url; link.download = 'atlas-names.json'; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('База имён выгружена в atlas-names.json.')
    } catch { setInputError('Не удалось выгрузить базу имён.') }
  }

  function removeName(name: string) {
    setMessage(''); setInputError('')
    if (change(current => ({ version: 1, names: current.names.filter(item => item !== name) }))) {
      setRemoved(name); setMessage(`Имя «${name}» удалено. Последнее удаление можно отменить.`)
    }
  }

  function restoreName() {
    if (!removed) return
    setMessage(''); setInputError('')
    try {
      if (addNames([removed], 'Удаление отменено')) setRemoved(null)
    } catch (issue) { setInputError(issue instanceof Error ? issue.message : 'Не удалось восстановить имя.') }
  }

  return <div className="name-library-manager">
    <p className="name-library-notice">Имена подсказываются при создании и редактировании персонажей. База общая для всех миров и сохраняется в этом браузере.</p>
    <h3>Мои имена</h3>
    <p className="name-library-count">Сохранено: <strong>{library.names.length.toLocaleString('ru')}</strong> из {nameLibraryLimit.toLocaleString('ru')}.</p>
    <label className="name-library-label">Добавить свои имена
      <textarea aria-label="Имена для добавления" rows={4} value={draft} disabled={busy} onChange={event => setDraft(event.currentTarget.value)} placeholder={'Альрик\nЭлира\nМариус'} />
    </label>
    <p className="name-library-help">Одно имя на строку. Повторения и лишние пробелы удаляются автоматически; «ё» и «е» считаются одним написанием.</p>
    <div className="name-library-actions">
      <button type="button" disabled={busy || !draft.trim()} onClick={addDraft}>Добавить имена</button>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? 'Чтение файла…' : 'Загрузить базу'}</button>
      <button type="button" disabled={busy || !library.names.length || Boolean(error)} onClick={exportFile}>Скачать базу</button>
      <input ref={fileInput} type="file" hidden accept=".txt,.csv,.tsv,.json" onChange={event => { void importFile(event) }} />
    </div>
    {(inputError || error) && <p className="name-library-error" role="alert">{inputError || error}</p>}
    {message && <p className="name-library-status" role="status">{message}</p>}
    {removed && <button className="name-library-undo" type="button" disabled={busy} onClick={restoreName}>↶ Вернуть имя «{removed}»</button>}
    <label className="name-library-label name-library-search">Поиск в базе
      <input type="search" aria-label="Поиск имени в базе" value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="Начните вводить имя…" />
    </label>
    {displayed.length ? <ul className="name-library-list" aria-label="Сохранённые имена">
      {displayed.map(name => <li key={name}><span>{name}</span><button type="button" disabled={busy} aria-label={`Удалить имя «${name}»`} title={`Удалить имя «${name}»`} onClick={() => removeName(name)}>×</button></li>)}
    </ul> : <p className="name-library-empty">{query.trim() ? 'По этому запросу имён не найдено.' : 'База пока пуста. Добавьте имена выше или загрузите свой файл.'}</p>}
    {filtered.length > displayed.length && <p className="name-library-help">Показаны первые 100 из {filtered.length.toLocaleString('ru')}. Уточните поиск, чтобы найти нужное имя.</p>}
    <details className="name-library-formats"><summary>Как подготовить файл с именами</summary>
      <p>TXT, CSV, TSV или JSON, кодировка UTF-8, размер до 2 МБ. В каждом имени — не больше 120 символов. Загрузка дополняет текущую базу.</p>
      <p><strong>TXT:</strong> одно имя на строку.</p><pre>{'Альрик\nЭлира\nМариус'}</pre>
      <p><strong>JSON:</strong> список имён или файл, скачанный кнопкой «Скачать базу».</p><pre>{'["Альрик", "Элира", "Мариус"]'}</pre>
      <p><strong>CSV:</strong> одна колонка с именами. Если колонок несколько, назовите нужную «Имя» или «Name»; остальные колонки не загружаются. Для TSV используйте табуляцию между колонками.</p><pre>{'Имя;Раса\nАльрик;Человек\nЭлира;Эльф'}</pre>
    </details>
  </div>
}
