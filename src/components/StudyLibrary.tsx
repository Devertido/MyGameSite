import { useMemo, useState, type FormEvent } from 'react'
import { loadTimelines, restoreSelection } from '../data/timelineStorage'
import { bookCategories, bookCovers, type Study, type StudyBook } from '../domain/study'
import { CreationDialog } from './CreationDialog'
import { StudyIcon } from './StudyIcon'
import { studyImage } from '../studyAssets'
import { downloadBookDocument } from '../domain/bookDocument'

export function BookCover({ book, small = false }: { book: StudyBook; small?: boolean }) {
  return <div className={`study-book-cover${small ? ' study-book-cover-small' : ''}`} style={{ backgroundImage: `url("${studyImage(book.cover)}")` }}>
    <span className="study-book-corner study-book-corner-a" aria-hidden="true">❧</span>
    <strong>{book.title}</strong><span className="study-book-corner study-book-corner-b" aria-hidden="true">❧</span>
  </div>
}

export function StudyLibrary({ study, onChange, archiveLink, reading = false }: {
  study: Study; onChange: (next: Study) => void; archiveLink: (hash: string) => string; reading?: boolean
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Все книги')
  const [selectedId, setSelectedId] = useState(study.books[0]?.id ?? '')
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
  const selected = study.books.find(book => book.id === selectedId) ?? study.books[0]
  const visible = study.books.filter(book => (category === 'Все книги' || book.category === category) &&
    `${book.title} ${book.description}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru').trim()))
  const chapters = useMemo(() => {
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
  }, [selected, timeline, archiveLink])

  function addBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title') ?? '').trim()
    if (!title) { setError('Введите название книги.'); return }
    const book: StudyBook = { id: crypto.randomUUID(), title, description: String(fields.get('description') ?? '').trim(),
      category: String(fields.get('category')), cover: String(fields.get('cover')), body: '', updated: new Date().toISOString() }
    onChange({ ...study, books: [...study.books, book] })
    setSelectedId(book.id); setQuery(''); setCategory('Все книги'); setCreating(false)
    if (reading) { setOpened(true); setEditing(true); downloadBookDocument(book.title, book.body) }
  }
  function saveBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const body = String(new FormData(event.currentTarget).get('body') ?? '')
    onChange({ ...study, books: study.books.map(book => book.id === selected.id ? { ...book, body, updated: new Date().toISOString() } : book) })
    setEditing(false)
  }

  return <>
    <div className="study-library-layout">
      <aside className="study-library-sidebar">
        <h2><StudyIcon name="library" /> {reading ? 'Моя книга' : 'Библиотека'}</h2>{!reading && <p>Мои книги о мире</p>}
        <label className="study-search"><span className="sr-only">Поиск по библиотеке</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="⌕  Поиск по библиотеке…" /></label>
        {reading && <button className="study-write-book" type="button" onClick={() => { setCreating(true); setError('') }}>＋ Написать книгу</button>}
        {!reading && <><nav aria-label="Разделы библиотеки">{['Все книги', ...bookCategories].map((name, index) => <button key={name} type="button" aria-pressed={category === name}
          className={category === name ? 'study-category-active' : ''} onClick={() => { setCategory(name); setOpened(false) }}><span aria-hidden="true">{['▤', '♜', '⚑', '♧', '✎'][index]}</span>{name}</button>)}</nav>
        <div className="study-sidebar-rule" />
        <p className="study-library-count">Книг в библиотеке: {study.books.length}</p>
        <label className="study-world-picker">Записи мира<select value={timelineId} onChange={e => setTimelineId(e.target.value)} disabled={!catalog.entries.length}>
          {!catalog.entries.length && <option value="">Нет сохранённых миров</option>}
          {catalog.entries.map(entry => <option key={entry.id} value={entry.id}>{entry.timeline.name}</option>)}
        </select></label>
        {catalog.error && <p role="status">{catalog.error}</p>}</>}
        <div className="study-library-decoration" aria-hidden="true">✧<span>Знания обретают форму</span>❧</div>
      </aside>
      {opened && !selected ? <section className="study-book-reader study-parchment" aria-label="Книга">
      </section> : opened && selected ? <section className="study-book-reader study-parchment" aria-label="Открытая книга">
        <button className="study-subtle-button" onClick={() => { setOpened(false); setEditing(false) }}>‹ К библиотеке</button>
        <h1>{selected.title}</h1><p className="study-reader-description">{selected.description}</p>
        {!selected.source && !editing && <button onClick={() => setEditing(true)}>Редактировать</button>}
        {!selected.source && !editing && <button type="button" onClick={() => downloadBookDocument(selected.title, selected.body)}>Скачать Word (.docx)</button>}
        {editing ? <form onSubmit={saveBook} className="study-book-edit"><label>Текст книги<textarea name="body" defaultValue={selected.body} rows={18} /></label>
          <button type="submit">Сохранить</button> <button type="button" onClick={event => { const form = event.currentTarget.form; if (form) downloadBookDocument(selected.title, String(new FormData(form).get('body') ?? '')) }}>Скачать Word (.docx)</button><button type="button" onClick={() => setEditing(false)}>Отмена</button></form> : <>
          {selected.body && <div className="study-reader-body">{selected.body}</div>}
          {selected.source && !chapters.length && <div className="study-empty-message"><StudyIcon name="book" /><p>В этом разделе пока нет записей{timeline ? ` мира «${timeline.name}»` : ''}.</p>
            <a href={archiveLink(selected.source === 'bestiary' ? 'lore?section=bestiary' : selected.source)}>Открыть раздел в архиве →</a></div>}
          {chapters.map(chapter => <article className="study-chapter" key={chapter.id} id={`chapter-${chapter.id}`}>
            {chapter.image && <img src={chapter.image} alt="" loading="lazy" />}<h2>{chapter.title}</h2><p>{chapter.body}</p><a href={chapter.href}>Открыть полную запись →</a>
          </article>)}
          {!selected.source && !selected.body && <p className="study-empty-message">Книга пока пуста. Нажмите «Редактировать», чтобы написать первую страницу.</p>}
        </>}
      </section> : <section className="study-library-shelves" aria-label="Книжные полки">
        <header className="study-parchment study-library-intro"><h1>Библиотека</h1><p>Ваша личная библиотека знаний о мире. Создавайте книги, собирайте в них историю, народы, существ, регионы и собственные заметки.</p></header>
        <div className="study-shelves">
          {visible.map(book => <button type="button" key={book.id} className={`study-shelf-book${selected?.id === book.id ? ' study-shelf-book-selected' : ''}`}
            aria-label={`Выбрать книгу «${book.title}»`} aria-pressed={selected?.id === book.id} onClick={() => setSelectedId(book.id)} onDoubleClick={() => { setSelectedId(book.id); setOpened(true) }}>
            <BookCover book={book} />{selected?.id === book.id && <span className="study-book-ribbon" aria-hidden="true" />}
          </button>)}
          <button className="study-add-book" onClick={() => { setCreating(true); setError('') }}><span aria-hidden="true">＋</span>Добавить<br />книгу</button>
          {visible.length === 0 && <p className="study-shelf-empty">Книги не найдены. Измените поиск или создайте новую книгу.</p>}
        </div>
      </section>}
      {(!reading || selected) && <aside className="study-library-inspector study-parchment">
        {selected ? <><BookCover book={selected} small /><h2>{selected.title}</h2><p>{selected.description || 'Описание книги пока не добавлено.'}</p>
          <div className="study-inspector-facts"><p>▤ Раздел: {selected.category}</p><p>▥ Записей: {selected.source ? chapters.length : selected.body ? 1 : 0}</p>
            {selected.updated && <p>◷ Обновлено: {new Date(selected.updated).toLocaleDateString('ru-RU')}</p>}</div>
          <button className="study-primary-button" onClick={() => { setOpened(true); setEditing(false) }}><StudyIcon name="book" /> Открыть книгу</button>
        </> : <p>Добавьте первую книгу.</p>}
      </aside>}
    </div>
    {creating && <CreationDialog onCancel={() => setCreating(false)}>
      <h2 id="creation-dialog-title">Добавить книгу</h2><form onSubmit={addBook} className="study-create-form">
        <label>Название<input name="title" required maxLength={100} autoFocus /></label>
        <label>Описание<textarea name="description" rows={3} maxLength={2000} /></label>
        <label>Раздел<select name="category" defaultValue="Заметки">{bookCategories.map(name => <option key={name}>{name}</option>)}</select></label>
        <fieldset><legend>Оформление обложки</legend><div className="study-cover-choices">{bookCovers.map((cover, i) => <label key={cover}><img src={studyImage(cover)} alt="" /><span><input type="radio" name="cover" value={cover} defaultChecked={i === 0} /> {['История', 'Грифон', 'Замок', 'Записки'][i]}</span></label>)}</div></fieldset>
        {error && <p role="alert">{error}</p>}<div><button type="submit">Добавить книгу</button> <button type="button" onClick={() => setCreating(false)}>Отмена</button></div>
      </form>
    </CreationDialog>}
  </>
}
