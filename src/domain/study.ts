export const bookCategories = ['История', 'Народы и государства', 'Существа', 'Заметки'] as const
export const bookCovers = ['history', 'bestiary', 'kingdoms', 'notes'] as const
export type StudyBook = {
  id: string; title: string; description: string; category: string; cover: string
  body: string; bodyHtml?: string; author?: string; collection?: string; kind?: 'document' | 'library'; source?: 'chronicles' | 'bestiary' | 'organizations'; updated?: string
}
export const noteStyles = ['note', 'inspector', 'portrait-frame', 'link-label'] as const
export type DeskCard = { id: string; title: string; text: string; x: number; y: number; image?: string; noteStyle?: typeof noteStyles[number] }
export type DeskLink = { id: string; from: string; to: string; label: string }
export type Study = { version: 1; books: StudyBook[]; cards: DeskCard[]; links: DeskLink[] }
export const studyStorageKey = 'arena-atlas:study:v1'
export const deskSize = { width: 7680, height: 4320 }
export function moveDeskCard(card: DeskCard, x: number, y: number): DeskCard {
  return { ...card, x: Math.round(Math.max(20, Math.min(deskSize.width - 260, x))),
    y: Math.round(Math.max(20, Math.min(deskSize.height - 320, y))) }
}
export function removeDeskCard(study: Study, id: string): Study {
  return { ...study, cards: study.cards.filter(card => card.id !== id),
    links: study.links.filter(link => link.from !== id && link.to !== id) }
}
export function emptyStudy(): Study {
  return { version: 1, books: [], cards: [], links: [] }
}
function legacyExamples(): Study {
  return { version: 1, books: [
    { id: 'history', title: 'История Арены', description: 'Летописи мира: великие эпохи, ключевые события, расцвет и падение держав.', category: 'История', cover: 'history', body: '', source: 'chronicles' },
    { id: 'bestiary', title: 'Бестиарий', description: 'Существа мира: от знакомых лесных обитателей до древних чудовищ.', category: 'Существа', cover: 'bestiary', body: '', source: 'bestiary' },
    { id: 'kingdoms', title: 'Королевства', description: 'Государства, народы, союзы и земли мира.', category: 'Народы и государства', cover: 'kingdoms', body: '', source: 'organizations' },
    { id: 'notes', title: 'Мои заметки', description: 'Личные записи, идеи и наброски для вашего мира.', category: 'Заметки', cover: 'notes', body: 'Здесь можно записывать идеи, заметки и замыслы. Нажмите «Редактировать», чтобы начать.' },
  ], cards: [
    { id: 'idea', title: 'Замысел истории', text: 'Какое событие изменит ваш мир? Добавьте первые идеи и свяжите их с местами и героями.', x: 70, y: 55 },
    { id: 'city', title: 'Место действия', text: 'Город, в котором начинается история.', image: 'kingdoms', x: 440, y: 80 },
    { id: 'mystery', title: 'Тайна', text: 'Что предстоит открыть героям? Запишите подсказки и возможные объяснения.', x: 180, y: 420 },
    { id: 'journey', title: 'Путь героев', text: 'Какие места и встречи ждут впереди?', image: 'history', x: 700, y: 430 },
  ], links: [
    { id: 'first', from: 'idea', to: 'city', label: 'начинается в' },
    { id: 'second', from: 'idea', to: 'mystery', label: 'раскрывает' },
    { id: 'third', from: 'city', to: 'journey', label: 'ведёт к' },
  ] }
}
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const text = (v: unknown): v is string => typeof v === 'string'
export function removeStudyExamples(study: Study): Study {
  const examples = legacyExamples()
  const books = study.books.filter(book => !examples.books.some(example =>
    example.id === book.id && example.title === book.title && example.description === book.description &&
    example.category === book.category && example.cover === book.cover && example.body === book.body && example.source === book.source))
  const cards = study.cards.filter(card => !examples.cards.some(example =>
    example.id === card.id && example.title === card.title && example.text === card.text && example.image === card.image))
  const ids = new Set(cards.map(card => card.id))
  return { ...study, books, cards, links: study.links.filter(link => ids.has(link.from) && ids.has(link.to)) }
}
export function parseStudy(json: string): Study {
  const v: unknown = JSON.parse(json)
  if (!record(v) || v.version !== 1 || !Array.isArray(v.books) || !Array.isArray(v.cards) || !Array.isArray(v.links)) throw new Error('Некорректные данные кабинета.')
  const bookIds = new Set<string>(), cardIds = new Set<string>(), linkIds = new Set<string>()
  for (const b of v.books) {
    if (!record(b) || !text(b.id) || !b.id || bookIds.has(b.id) || !text(b.title) || !b.title.trim() ||
        !text(b.description) || !text(b.category) || !text(b.cover) || !bookCovers.includes(b.cover as typeof bookCovers[number]) || !text(b.body) ||
        (b.author !== undefined && !text(b.author)) || (b.bodyHtml !== undefined && !text(b.bodyHtml)) || (b.collection !== undefined && !text(b.collection)) || (b.kind !== undefined && b.kind !== 'document' && b.kind !== 'library') ||
        (b.updated !== undefined && (!text(b.updated) || !Number.isFinite(Date.parse(b.updated)))) ||
        (b.source !== undefined && !['chronicles', 'bestiary', 'organizations'].includes(String(b.source)))) throw new Error('Не удалось прочитать книги.')
    bookIds.add(b.id)
  }
  for (const c of v.cards) {
    if (!record(c) || !text(c.id) || !c.id || cardIds.has(c.id) || !text(c.title) || !text(c.text) ||
        typeof c.x !== 'number' || !Number.isFinite(c.x) || c.x < 0 || c.x > deskSize.width - 240 ||
        typeof c.y !== 'number' || !Number.isFinite(c.y) || c.y < 0 || c.y > deskSize.height - 300 ||
        (c.noteStyle !== undefined && !noteStyles.includes(c.noteStyle as typeof noteStyles[number])) ||
        (c.image !== undefined && (!text(c.image) || (!bookCovers.includes(c.image as typeof bookCovers[number]) && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(c.image))))) throw new Error('Не удалось прочитать карточки стола.')
    cardIds.add(c.id)
  }
  for (const l of v.links) {
    if (!record(l) || !text(l.id) || !l.id || linkIds.has(l.id) || !text(l.from) || !text(l.to) || l.from === l.to ||
        !cardIds.has(l.from) || !cardIds.has(l.to) || !text(l.label)) throw new Error('Не удалось прочитать связи стола.')
    linkIds.add(l.id)
  }
  return v as unknown as Study
}
