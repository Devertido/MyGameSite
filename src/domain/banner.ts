export const bannerShapes = {
  pointed: 'Остроконечное', forked: 'Ласточкин хвост', straight: 'Прямое', shield: 'Щит', flag: 'Горизонтальный флаг',
}
export const bannerPatterns = {
  plain: 'Однотонное', split: 'Рассечение', quartered: 'Четверти', pale: 'Столб',
  fess: 'Пояс', bend: 'Перевязь', saltire: 'Косой крест', chevron: 'Стропило',
}
export const bannerSymbols = {
  stag: 'Олень', eagle: 'Орёл', lily: 'Лилия', crown: 'Корона', fortress: 'Крепость', tree: 'Древо',
  sun: 'Солнце', moon: 'Полумесяц', star: 'Полярная звезда', mountain: 'Горы', rose: 'Роза', none: 'Без символа',
}
export const bannerTrims = { ornate: 'Узорная', line: 'Тонкая', none: 'Без каймы' }
export const bannerPalettes = [
  { field: '#104639', accent: '#092b2d', ink: '#f6d081' },
  { field: '#972d33', accent: '#48182b', ink: '#ffdf99' },
  { field: '#244779', accent: '#102442', ink: '#dfedfc' },
  { field: '#57335e', accent: '#2a1c3f', ink: '#f7c8ac' },
  { field: '#edd9ae', accent: '#d0a165', ink: '#482725' },
  { field: '#253341', accent: '#11181c', ink: '#ff855b' },
  { field: '#297078', accent: '#103a50', ink: '#fff2c8' },
  { field: '#7d341e', accent: '#b95821', ink: '#fff1b1' },
]

export type Banner = {
  shape: keyof typeof bannerShapes
  pattern: keyof typeof bannerPatterns
  symbol: keyof typeof bannerSymbols
  trim: keyof typeof bannerTrims
  field: string
  accent: string
  ink: string
  scale: number
  fabric: boolean
}

export const defaultBanner: Banner = {
  shape: 'pointed', pattern: 'quartered', symbol: 'stag', trim: 'ornate',
  ...bannerPalettes[0], scale: 68, fabric: true,
}

const option = (list: object, key: unknown) => typeof key === 'string' && Object.hasOwn(list, key)
const color = (value: unknown) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)

export function isBanner(value: unknown): value is Banner {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const item = value as Partial<Banner>
  return option(bannerShapes, item.shape) && option(bannerPatterns, item.pattern) &&
    option(bannerSymbols, item.symbol) && option(bannerTrims, item.trim) &&
    color(item.field) && color(item.accent) && color(item.ink) && typeof item.fabric === 'boolean' &&
    typeof item.scale === 'number' && Number.isInteger(item.scale) && item.scale >= 30 && item.scale <= 82
}

function pick<T>(options: T[]) {
  return options[Math.floor(Math.random() * options.length)]
}

export function randomBanner(current: Banner): Banner {
  const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>
  return {
    shape: pick(keys(bannerShapes)), pattern: pick(keys(bannerPatterns)),
    symbol: pick(keys(bannerSymbols).filter(id => id !== 'none' && id !== current.symbol)),
    trim: pick(keys(bannerTrims)), ...pick(bannerPalettes), scale: pick([54, 62, 68, 74]), fabric: current.fabric,
  }
}
