export const bannerShapes = {
  pointed: 'Остроконечное', forked: 'Ласточкин хвост', straight: 'Прямое', shield: 'Щит',
  rounded: 'Полукруг', keel: 'Килевидное', steps: 'Ступени', bevel: 'Скошенные углы',
  tails: 'Три ленты', triple: 'Три острия', scallops: 'Фестоны', notched: 'Зубцы',
  square: 'Квадрат', flag: 'Горизонтальный флаг', swallow: 'Раздвоенный флаг', pennant: 'Вымпел',
}
export const bannerPatterns = {
  plain: 'Однотонное', split: 'Рассечение', coupe: 'Пересечение', quartered: 'Четверти',
  pale: 'Столб', fess: 'Пояс', bend: 'Перевязь', sinister: 'Обратная перевязь',
  cross: 'Прямой крест', saltire: 'Косой крест', chevron: 'Стропило', perBend: 'Скошенное поле',
  tricolorH: 'Три горизонтальные полосы', tricolorV: 'Три вертикальные полосы',
  bars: 'Четыре горизонтальные полосы', pales: 'Четыре вертикальные полосы',
  canton: 'Крыж с полосами', pile: 'Клин', lozenge: 'Ромб', check: 'Шахматы',
  gyronny: 'Восемь клиньев', waves: 'Волны', zigzag: 'Зигзаг', rays: 'Лучи',
}
const classicSymbols = {
  stag: 'Олень', eagle: 'Орёл', wolf: 'Волк', lion: 'Лев', bear: 'Медведь', fox: 'Лиса',
  horse: 'Конь', dragon: 'Дракон', raven: 'Ворон', owl: 'Сова', butterfly: 'Бабочка', snake: 'Змея',
  fish: 'Рыба', bee: 'Пчела', lily: 'Лилия', rose: 'Роза',
  tree: 'Древо', oak: 'Дубовый лист', wheat: 'Колос', pine: 'Сосна', lotus: 'Лотос', acorn: 'Жёлудь',
  grape: 'Виноград', mountain: 'Горы', sun: 'Солнце', moon: 'Полумесяц', star: 'Полярная звезда',
  eye: 'Око', crystal: 'Кристалл', flame: 'Пламя', crown: 'Корона', fortress: 'Крепость',
  lighthouse: 'Маяк', ship: 'Парусник', anchor: 'Якорь', key: 'Ключ', book: 'Книга',
  chalice: 'Кубок', bell: 'Колокол', lyre: 'Лира',
}
const reliefSymbols = {
  scarab: 'Скарабей', aurochs: 'Критский бык', ziggurat: 'Храм Луны',
  elephant: 'Слон Инда', taotie: 'Маска таоте', chariot: 'Колесница Солнца',
  athena: 'Сова Афины', aquila: 'Аквила', disc: 'Крылатый диск',
  peacock: 'Павлин', courser: 'Небесный конь', dolphin: 'Дельфин',
  regal: 'Коронованный лев', longship: 'Драккар', crane: 'Белый журавль',
  quetzal: 'Пернатый змей', aksum: 'Ажурный крест', condor: 'Кондор',
  wyrm: 'Древний дракон', griffin: 'Грифон', phoenix: 'Феникс',
  unicorn: 'Единорог', kraken: 'Кракен', turtle: 'Мировая черепаха',
  hart: 'Лунный олень', swan: 'Лебедь озёр', harp: 'Арфа рассвета',
  silvertree: 'Серебряное древо', moth: 'Ночная бабочка', circlet: 'Венец звёзд',
  thane: 'Подгорный король', anvil: 'Наковальня', deepgate: 'Врата глубин',
  ram: 'Горный баран', quartz: 'Горный хрусталь', gear: 'Солнце кузни',
  skull: 'Клыкастый череп', warg: 'Варг', boar: 'Вепрь',
  claw: 'Медвежья лапа', totem: 'Костяной тотем', pyre: 'Племенной огонь',
}
const stitchedSymbols = {
  rampant: 'Восставший лев', hare: 'Звёздный заяц', heron: 'Цапля',
  leapingStag: 'Прыжок оленя', salmon: 'Два лосося', keyRaven: 'Ворон с ключом',
  thistle: 'Чертополох', oakBoughs: 'Ветви дуба', rosette: 'Розетка',
  sheaf: 'Сноп', iris: 'Ирис', pomegranate: 'Гранат',
  wyvern: 'Виверна', pegasus: 'Пегас', hippocampus: 'Морской конь',
  twinSerpents: 'Две змеи', moonWolf: 'Лунный волк', doubleEagle: 'Двуглавый орёл',
  radiant: 'Лик солнца', starMoon: 'Месяц и звезда', compass: 'Роза ветров',
  knot: 'Вечный узел', wingedTorch: 'Крылатый факел', highlands: 'Горы и волны',
}
export const embroideryCollections = {
  wildlife: 'Животные', botanicals: 'Растения', legends: 'Легенды', ornaments: 'Знаки',
}
export const symbolCollections = {
  bronze: 'Бронзовый век', ancient: 'Античность', medieval: 'Средневековье', fantasy: 'Фэнтези',
  elves: 'Эльфы', dwarves: 'Дворфы', orcs: 'Орки', classic: 'Классика',
  ...embroideryCollections,
}
export type Collection = keyof typeof symbolCollections
export const symbolOrigins: Partial<Record<Banner['symbol'], string>> = {
  scarab: 'Египет', aurochs: 'Крит', ziggurat: 'Месопотамия',
  elephant: 'Долина Инда', taotie: 'Китай', chariot: 'Скандинавия',
  athena: 'Греция', aquila: 'Рим', disc: 'Персия',
  peacock: 'Индия', courser: 'Китай', dolphin: 'Средиземноморье',
  regal: 'Западная Европа', longship: 'Скандинавия', crane: 'Япония',
  quetzal: 'Мезоамерика', aksum: 'Эфиопия', condor: 'Анды',
}
export const bannerSymbols = { ...reliefSymbols, ...classicSymbols, ...stitchedSymbols, none: 'Без символа' }
export const symbolsByCollection: Record<Collection, Banner['symbol'][]> = {
  bronze: ['scarab', 'aurochs', 'ziggurat', 'elephant', 'taotie', 'chariot'],
  ancient: ['athena', 'aquila', 'disc', 'peacock', 'courser', 'dolphin'],
  medieval: ['regal', 'longship', 'crane', 'quetzal', 'aksum', 'condor'],
  fantasy: ['wyrm', 'griffin', 'phoenix', 'unicorn', 'kraken', 'turtle'],
  elves: ['hart', 'swan', 'harp', 'silvertree', 'moth', 'circlet'],
  dwarves: ['thane', 'anvil', 'deepgate', 'ram', 'quartz', 'gear'],
  orcs: ['skull', 'warg', 'boar', 'claw', 'totem', 'pyre'],
  classic: Object.keys(classicSymbols) as Array<keyof typeof classicSymbols>,
  wildlife: ['rampant', 'hare', 'heron', 'leapingStag', 'salmon', 'keyRaven'],
  botanicals: ['thistle', 'oakBoughs', 'rosette', 'sheaf', 'iris', 'pomegranate'],
  legends: ['wyvern', 'pegasus', 'hippocampus', 'twinSerpents', 'moonWolf', 'doubleEagle'],
  ornaments: ['radiant', 'starMoon', 'compass', 'knot', 'wingedTorch', 'highlands'],
}

export function collectionFor(symbol: Banner['symbol']): Collection {
  return (Object.keys(symbolsByCollection) as Collection[]).find(key => symbolsByCollection[key].includes(symbol)) ?? 'bronze'
}

export function symbolFinish(symbol: Banner['symbol']) {
  if (Object.hasOwn(stitchedSymbols, symbol)) return 'thread'
  return Object.hasOwn(reliefSymbols, symbol) ? 'relief' : 'flat'
}

export const bannerTrims = { ornate: 'Узорная', line: 'Тонкая', none: 'Без каймы' }
export const bannerPalettes = [
  { field: '#104639', accent: '#092b2d', third: '#183638', fourth: '#246152', ink: '#f6d081', border: '#dbaf60' },
  { field: '#972d33', accent: '#48182b', third: '#681d30', fourth: '#bc4936', ink: '#ffdf99', border: '#ffeac9' },
  { field: '#244779', accent: '#102442', third: '#113257', fourth: '#396496', ink: '#dfedfc', border: '#c7a461' },
  { field: '#57335e', accent: '#2a1c3f', third: '#372549', fourth: '#884269', ink: '#f7c8ac', border: '#dfb45f' },
  { field: '#edd9ae', accent: '#d0a165', third: '#dbb775', fourth: '#fff0c8', ink: '#482725', border: '#8d3a27' },
  { field: '#253341', accent: '#11181c', third: '#152431', fourth: '#3c4856', ink: '#ff855b', border: '#ffcc7a' },
  { field: '#297078', accent: '#103a50', third: '#15475a', fourth: '#32858b', ink: '#fff2c8', border: '#8de3cb' },
  { field: '#7d341e', accent: '#b95821', third: '#9c4921', fourth: '#562832', ink: '#fff1b1', border: '#edbe62' },
  { field: '#1c3c6b', accent: '#7c2232', third: '#255761', fourth: '#462143', ink: '#ffdf9b', border: '#f3b654' },
  { field: '#dadad5', accent: '#76b2bd', third: '#e6b87c', fourth: '#efe5c8', ink: '#182f47', border: '#496c79' },
]

export type Banner = {
  shape: keyof typeof bannerShapes
  pattern: keyof typeof bannerPatterns
  symbol: keyof typeof bannerSymbols
  trim: keyof typeof bannerTrims
  field: string
  accent: string
  ink: string
  third?: string
  fourth?: string
  border?: string
  scale: number
  fabric: boolean
}

// Older quartered fields alternate two colours and the trim follows the emblem.
export function bannerColors(banner: Banner) {
  const { field, accent, ink, third = accent, fourth = field, border = ink } = banner
  return { field, accent, third, fourth, ink, border }
}

export const defaultBanner: Banner = {
  shape: 'pointed', pattern: 'quartered', symbol: 'scarab', trim: 'ornate',
  ...bannerPalettes[0], scale: 68, fabric: true,
}

const option = (list: object, key: unknown) => typeof key === 'string' && Object.hasOwn(list, key)
const color = (value: unknown) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)

export function isBanner(value: unknown): value is Banner {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const item = value as Partial<Banner>
  return option(bannerShapes, item.shape) && option(bannerPatterns, item.pattern) &&
    option(bannerSymbols, item.symbol) && option(bannerTrims, item.trim) &&
    color(item.field) && color(item.accent) && color(item.ink) &&
    [item.third, item.fourth, item.border].every(value => value === undefined || color(value)) &&
    typeof item.fabric === 'boolean' &&
    typeof item.scale === 'number' && Number.isInteger(item.scale) && item.scale >= 30 && item.scale <= 82
}

function pick<T>(options: T[]) {
  return options[Math.floor(Math.random() * options.length)]
}

export function randomBanner(current: Banner, collection?: Collection): Banner {
  const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>
  const pool = collection ? symbolsByCollection[collection] : keys(bannerSymbols)
  return {
    shape: pick(keys(bannerShapes)), pattern: pick(keys(bannerPatterns)),
    symbol: pick(pool.filter(id => id !== 'none' && id !== current.symbol)),
    trim: pick(keys(bannerTrims)), ...pick(bannerPalettes), scale: pick([54, 62, 68, 74]), fabric: current.fabric,
  }
}
