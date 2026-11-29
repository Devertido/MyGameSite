import { useRef, useState, type FormEvent } from 'react'
import { loadTimelines, restoreSelection } from '../data/timelineStorage'
import { bookCategories, bookCovers, type Study, type StudyBook } from '../domain/study'
import { CreationDialog } from './CreationDialog'
import { StudyIcon } from './StudyIcon'
import { studyImage } from '../studyAssets'
import { downloadBookDocument } from '../domain/bookDocument'
import { cleanBookHtml, readBookDocument } from '../domain/bookRichText'
import { BookEditor } from './BookEditor'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'

export function BookCover({ book, small = false }: { book: StudyBook; small?: boolean }) {
  return <div className={`study-book-cover${small ? ' study-book-cover-small' : ''}`} style={{ backgroundImage: `url("${studyImage(book.cover)}")` }}>
    <span className="study-book-corner study-book-corner-a" aria-hidden="true">❧</span>
    {book.author && <small className="study-book-author">{book.author}</small>}
    <strong>{book.title}</strong><span className="study-book-corner study-book-corner-b" aria-hidden="true">❧</span>
  </div>
}

export function StudyLibrary({ study, onChange, archiveLink, reading = false }: {
  study: Study; onChange: (next: Study) => void; archiveLink: (hash: string) => string; reading?: boolean
}) {
  const [query, setQuery] = useState('')
  const documentInput = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState<StudyBook | null>(null)
  const [metadataBook, setMetadataBook] = useState<StudyBook | null>(null)
  // Unmarked authored books predate the separation of Word documents and library volumes.
  const books = study.books.filter(book => {
    const document = book.kind === 'document' || (!book.kind && !book.source)
    return reading ? document : !document
  })
  const [category, setCategory] = useState('Все книги')
  const [collection, setCollection] = useState('')
  const [selectedId, setSelectedId] = useState(books[0]?.id ?? '')
  const [creating, setCreating] = useState(false)
  const [opened, setOpened] = useState(reading)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [catalog] = useState(() => {
    try { return { entries: loadTimelines().entries, error: '' } }
    catch { return { entries: [], error: 'Не удалось открыть записи Атласа из хранилища браузера.' } }
  })
  const [timelineId, setTimelineId] = useState(() => restoreSelection(catalog.entries).id)
  const timeline = catalog.entries.find(entry => entry.id === timelineId)?.timeline
  const selected = books.find(book => book.id === selectedId) ?? books[0]
  const visible = books.filter(book => (!collection || book.collection === collection) && (category === 'Все книги' || book.category === category) &&
    `${book.title} ${book.description}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru').trim()))
  const chapters = (() => {
    if (!selected || !timeline) return []
    if (selected.source === 'bestiary') return (timeline.lore?.bestiary ?? []).map(beast => ({
      id: beast.id, title: beast.name, body: beast.description, image: beast.image,
      href: archiveLink(`lore?section=bestiary&entry=${encodeURIComponent(beast.id)}`),
    }))
    if (selected.source === 'organizations') return (timeline.organizations ?? []).map(org => ({
      id: org.id, title: org.name, body: org.description, image: undefined,
      href: archiveLink(`organizations?organization=${encodeURIComponent(org.id)}`),
    }))
    if (selected.source === 'chronicles') return (timeline.chronicles ?? []).map(entry => ({
      id: entry.id, title: entry.title, body: entry.body || entry.summary, image: entry.image,
      href: archiveLink(`chronicles?entry=${encodeURIComponent(entry.id)}`),
    }))
    return []
  })()

  function addBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title') ?? '').trim()
    if (!title) { setError('Введите название книги.'); return }
    const book: StudyBook = { id: crypto.randomUUID(), title, description: String(fields.get('description') ?? '').trim(),
      category: String(fields.get('category')), author: String(fields.get('author') ?? '').trim(), collection: collection || undefined, cover: String(fields.get('cover')), kind: reading ? 'document' : 'library', body: '', updated: new Date().toISOString() }
    onChange({ ...study, books: [...study.books, book] })
    setSelectedId(book.id); setQuery(''); setCategory('Все книги'); setCreating(false)
    if (reading) { setOpened(true); setEditing(true); downloadBookDocument(book.title, book.body) }
  }
  function saveBook(body: string, bodyHtml: string) {
    if (!selected) return
    onChange({ ...study, books: study.books.map(book => book.id === selected.id ? { ...book, body, bodyHtml, updated: new Date().toISOString() } : book) })
    setEditing(false)
  }
  function saveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!metadataBook) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title') ?? '').trim()
    if (!title) return
    onChange({ ...study, books: study.books.map(book => book.id === metadataBook.id ? { ...book, title, description: String(fields.get('description') ?? '').trim(), author: String(fields.get('author') ?? '').trim(), updated: new Date().toISOString() } : book) })
    setMetadataBook(null)
  }
  async function importDocument(file: File) {
    setImporting(true); setError('')
    try {
      const content = await readBookDocument(file)
      const book: StudyBook = { id: crypto.randomUUID(), title: file.name.replace(/\.docx?$/i, '') || 'Моя книга', description: '', category: 'Заметки', cover: 'notes', kind: 'document', body: content.text, bodyHtml: content.html, updated: new Date().toISOString() }
      onChange({ ...study, books: [...study.books, book] }); setSelectedId(book.id); setOpened(true); setEditing(false)
    } catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось открыть документ.') }
    finally { setImporting(false) }
  }

  return <>
    <div className="study-library-layout">
      <aside className="study-library-sidebar">
        <h2><StudyIcon name="library" /> {reading ? 'Моя книга' : 'Библиотека'}</h2>{!reading && <p>Мои книги о мире</p>}
        <label className="study-search"><span className="sr-only">Поиск по библиотеке</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="⌕  Поиск по библиотеке…" /></label>
        {reading && <><button className="study-write-book" type="button" onClick={() => { setCreating(true); setError('') }}>＋ Написать книгу</button><button className="study-write-book" type="button" disabled={importing} onClick={() => documentInput.current?.click()}>{importing ? 'Открытие…' : 'Открыть Word-файл'}</button><input ref={documentInput} hidden type="file" accept=".docx,.doc" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void importDocument(file) }} /><nav aria-label="Мои документы">{visible.map(book => <button key={book.id} aria-pressed={selected?.id === book.id} onClick={() => { setSelectedId(book.id); setOpened(true); setEditing(false) }}>{book.title}</button>)}</nav></>}
        {!reading && <><nav aria-label="Разделы библиотеки">{['Все книги', ...bookCategories].map((name, index) => <button key={name} type="button" aria-pressed={category === name}
          className={category === name && !collection ? 'study-category-active' : ''} onClick={() => { setCategory(name); setCollection(''); setOpened(false) }}><span aria-hidden="true">{['▤', '♜', '⚑', '♧', '✎'][index]}</span>{name}</button>)}</nav>
        <div className="study-sidebar-rule" />
        <p className="study-library-count">Книг в библиотеке: {books.length}</p>
        <label className="study-world-picker">Записи мира<select value={timelineId} onChange={e => setTimelineId(e.target.value)} disabled={!catalog.entries.length}>
          {!catalog.entries.length && <option value="">Нет сохранённых миров</option>}
          {catalog.entries.map(entry => <option key={entry.id} value={entry.id}>{entry.timeline.name}</option>)}
        </select></label>
        {catalog.error && <p role="status">{catalog.error}</p>}</>}
        {!reading && <div className="study-library-collections"><details open><summary>★ Мои подборки</summary>{['Основное о мире', 'Для кампании', 'В разработке'].map(name => <button key={name} type="button" aria-pressed={collection === name} onClick={() => { setCollection(collection === name ? '' : name); setCategory('Все книги'); setOpened(false) }}>{name}</button>)}</details><img src={`${import.meta.env.BASE_URL}study/library-globe.png`} alt="" /></div>}
      </aside>
      {opened && !selected ? <section className="study-book-reader study-parchment" aria-label="Книга">
      </section> : opened && selected ? <section className="study-book-reader study-parchment" aria-label="Открытая книга">
        {!reading && <button className="study-subtle-button" onClick={() => { setOpened(false); setEditing(false) }}>‹ К библиотеке</button>}
        <h1>{selected.title}</h1><p className="study-reader-description">{selected.description}</p>
        {!selected.source && !editing && <button className="study-reader-edit" aria-label="Редактировать документ" title="Редактировать" onClick={() => setEditing(true)}><EditIcon /></button>}
        {!selected.source && !editing && <button type="button" onClick={() => downloadBookDocument(selected.title, selected.body, selected.bodyHtml)}>Скачать Word (.docx)</button>}
        <button type="button" className="study-delete-book" aria-label={reading ? 'Удалить документ' : 'Удалить книгу'} title="Удалить" onClick={() => setDeleting(selected)}><TrashIcon /></button>
        {editing ? <BookEditor key={selected.id} book={selected} save={saveBook} cancel={() => setEditing(false)} /> : <>
          {selected.bodyHtml ? <div className="study-reader-rich" dangerouslySetInnerHTML={{ __html: cleanBookHtml(selected.bodyHtml) }} /> : selected.body && <div className="study-reader-body">{selected.body}</div>}
          {selected.source && !chapters.length && <div className="study-empty-message"><StudyIcon name="book" /><p>В этом разделе пока нет записей{timeline ? ` мира «${timeline.name}»` : ''}.</p>
            <a href={archiveLink(selected.source === 'bestiary' ? 'lore?section=bestiary' : selected.source)}>Открыть раздел в архиве →</a></div>}
          {chapters.map(chapter => <article className="study-chapter" key={chapter.id} id={`chapter-${chapter.id}`}>
            {chapter.image && <img src={chapter.image} alt="" loading="lazy" />}<h2>{chapter.title}</h2><p>{chapter.body}</p><a href={chapter.href}>Открыть полную запись →</a>
          </article>)}
          {!selected.source && !selected.body && <p className="study-empty-message">Книга пока пуста. Нажмите «Редактировать», чтобы написать первую страницу.</p>}
        </>}
      </section> : <section className="study-library-shelves" aria-label="Книжные полки">
        <header className="study-parchment study-library-intro"><h1>Библиотека</h1><p>Ваша личная библиотека знаний о мире. Создавайте книги, собирайте в них историю, народы, существ, регионы и собственные заметки.</p></header>
        <div className="study-shelves study-shelf-cabinet">
          {Array.from({ length: Math.max(2, Math.ceil((visible.length + 1) / 4)) }, (_, row) => <div className="study-shelf-row" key={row}>
          {visible.slice(row * 4, row * 4 + 4).map(book => <div className="study-shelf-volume" key={book.id}><button type="button" className={`study-shelf-book${selected?.id === book.id ? ' study-shelf-book-selected' : ''}`}
            aria-label={`Выбрать книгу «${book.title}»`} aria-pressed={selected?.id === book.id} onClick={() => setSelectedId(book.id)} onDoubleClick={() => { setSelectedId(book.id); setOpened(true) }}>
            <BookCover book={book} />{selected?.id === book.id && <span className="study-book-ribbon" aria-hidden="true" />}
          </button><button type="button" className="study-cover-edit" aria-label={`Редактировать книгу «${book.title}»`} title="Название, описание и автор" onClick={() => setMetadataBook(book)}><EditIcon /></button><button type="button" className="study-shelf-delete" aria-label={`Удалить книгу «${book.title}»`} title="Удалить книгу" onClick={() => setDeleting(book)}><TrashIcon /></button></div>)}
          {Math.floor(visible.length / 4) === row && <button className="study-add-book" onClick={() => { setCreating(true); setError('') }}><span aria-hidden="true">＋</span>Добавить<br />книгу</button>}
          </div>)}
        </div>
      </section>}
      {(!reading || selected) && <aside className="study-library-inspector study-parchment">
        {selected ? <><div className="study-cover-delete-wrap"><BookCover book={selected} small /><button type="button" className="study-cover-edit" aria-label={`Редактировать книгу «${selected.title}»`} title="Название, описание и автор" onClick={() => setMetadataBook(selected)}><EditIcon /></button><button type="button" className="study-shelf-delete" aria-label={`Удалить книгу «${selected.title}»`} title="Удалить книгу" onClick={() => setDeleting(selected)}><TrashIcon /></button></div><h2>{selected.title}</h2><p>{selected.description || 'Описание книги пока не добавлено.'}</p>
          <div className="study-inspector-facts"><p>▤ Раздел: {selected.category}</p><p>▥ Записей: {selected.source ? chapters.length : selected.body ? 1 : 0}</p>
            {selected.updated && <p>◷ Обновлено: {new Date(selected.updated).toLocaleDateString('ru-RU')}</p>}</div>
          <button className="study-primary-button" onClick={() => { setOpened(true); setEditing(false) }}><StudyIcon name="book" /> Открыть книгу</button>
        </> : <p>Добавьте первую книгу.</p>}
      </aside>}
    </div>
    {error && !creating && <p className="study-storage-error" role="alert">{error}</p>}
    {metadataBook && <CreationDialog onCancel={() => setMetadataBook(null)}><h2 id="creation-dialog-title">Редактировать книгу</h2><form className="study-create-form" onSubmit={saveMetadata}><label>Название<input name="title" defaultValue={metadataBook.title} required maxLength={100} autoFocus /></label><label>Описание<textarea name="description" defaultValue={metadataBook.description} rows={4} maxLength={2000} /></label><label>Автор<input name="author" defaultValue={metadataBook.author ?? ''} maxLength={150} /></label><div><button type="submit">Сохранить</button> <button type="button" onClick={() => setMetadataBook(null)}>Отмена</button></div></form></CreationDialog>}
    {deleting && <CreationDialog onCancel={() => setDeleting(null)}><h2 id="creation-dialog-title">Удалить {reading ? 'документ' : 'книгу'}?</h2><p>«{deleting.title}» будет удалена из сайта. Скачанные файлы останутся на компьютере.</p><button type="button" onClick={() => { onChange({ ...study, books: study.books.filter(book => book.id !== deleting.id) }); setDeleting(null); setEditing(false) }}>Удалить</button> <button type="button" onClick={() => setDeleting(null)}>Отмена</button></CreationDialog>}
    {creating && <CreationDialog onCancel={() => setCreating(false)}>
      <h2 id="creation-dialog-title">Добавить книгу</h2><form onSubmit={addBook} className="study-create-form">
        <label>Название<input name="title" required maxLength={100} autoFocus /></label>
        <label>Автор<input name="author" maxLength={150} /></label>
        <label>Описание<textarea name="description" rows={3} maxLength={2000} /></label>
        <label>Раздел<select name="category" defaultValue="Заметки">{bookCategories.map(name => <option key={name}>{name}</option>)}</select></label>
        <fieldset><legend>Оформление обложки</legend><div className="study-cover-choices">{bookCovers.map((cover, i) => <label key={cover}><img src={studyImage(cover)} alt="" /><span><input type="radio" name="cover" value={cover} defaultChecked={i === 0} /> {['История', 'Грифон', 'Замок', 'Записки'][i]}</span></label>)}</div></fieldset>
        {error && <p role="alert">{error}</p>}<div><button type="submit">Добавить книгу</button> <button type="button" onClick={() => setCreating(false)}>Отмена</button></div>
      </form>
    </CreationDialog>}
  </>
}
