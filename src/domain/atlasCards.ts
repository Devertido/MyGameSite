export const atlasCardTypes = [
  ['character', 'Персонаж'], ['background', 'Предыстория'],
  ['ability', 'Способность'], ['item', 'Предмет'], ['product', 'Товар'],
  ['spell', 'Заклинание'], ['location', 'Локация'], ['creature', 'Существо'],
  ['culture', 'Культура'], ['faith', 'Религия'], ['race', 'Раса'], ['class', 'Класс'], ['surname', 'Фамилия'],
  ['event', 'Событие'], ['organization', 'Организация'],
] as const

export type AtlasCardType = typeof atlasCardTypes[number][0]
export type AtlasCard = {
  id: string; type: AtlasCardType; title: string; summary: string; body: string; embeds: string[]; aliases: string[]
}
export const atlasCardsKey = 'arena-atlas:home:cards:v1'
type CardStorage = Pick<Storage, 'getItem' | 'setItem'>

export function isAtlasCardType(value: unknown): value is AtlasCardType {
  return atlasCardTypes.some(([id]) => id === value)
}

export function cardTypeName(type: AtlasCardType) {
  return atlasCardTypes.find(([id]) => id === type)?.[1] ?? 'Карточка'
}

const normalized = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase()
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')

export function readAtlasCards(storage: Pick<Storage, 'getItem'> = localStorage): AtlasCard[] {
  return parseAtlasCards(storage.getItem(atlasCardsKey) ?? '[]')
}

export function parseAtlasCards(raw: string): AtlasCard[] {
  const cards: unknown = JSON.parse(raw)
  if (!Array.isArray(cards) || !cards.every(card => card && typeof card.id === 'string'
    && isAtlasCardType(card.type) && typeof card.title === 'string' && card.title.trim()
    && typeof card.summary === 'string' && typeof card.body === 'string'
    && strings(card.embeds) && strings(card.aliases))
    || new Set(cards.map(card => card.id)).size !== cards.length) throw new Error('Не удалось прочитать карточки.')
  return cards
}

export function saveAtlasCard(card: AtlasCard, storage: CardStorage = localStorage) {
  const cards = readAtlasCards(storage)
  const title = card.title.trim()
  if (!title || title.length > 120) throw new Error('Введите название карточки.')
  const key = normalized(title)
  if (cards.some(item => item.id !== card.id && [item.title, ...item.aliases].some(name => normalized(name) === key))) {
    throw new Error('Это название уже используется другой карточкой.')
  }
  const previous = cards.find(item => item.id === card.id)
  const aliases = previous && normalized(previous.title) !== key
    ? [...new Set([...previous.aliases, previous.title])] : previous?.aliases ?? []
  const saved = { ...card, title, aliases }
  const next = previous ? cards.map(item => item.id === saved.id ? saved : item) : [...cards, saved]
  storage.setItem(atlasCardsKey, JSON.stringify(next))
  return next
}

export function cardMentions(text: string, cards: AtlasCard[]) {
  const targets = new Map(cards.flatMap(card => [card.title, ...card.aliases].map(name => [normalized(name), card] as const)))
  const names = [...targets.keys()].filter(Boolean).sort((a, b) => b.length - a.length)
  if (!names.length) return [{ text }]
  const escaped = names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const pattern = new RegExp(
    '\\[\\[([^\\]\\n]+)\\]\\]|(?<![\\p{L}\\p{N}_])(' + escaped + ')(?![\\p{L}\\p{N}_])', 'giu',
  )
  const parts: { text: string; card?: AtlasCard }[] = []
  let start = 0
  for (const match of text.matchAll(pattern)) {
    const [raw, explicit, name] = match
    if (match.index > start) parts.push({ text: text.slice(start, match.index) })
    const target = targets.get(normalized(explicit ?? name))
    parts.push({ text: target ? explicit ?? name : raw, card: target })
    start = match.index + raw.length
  }
  if (start < text.length) parts.push({ text: text.slice(start) })
  return parts
}
