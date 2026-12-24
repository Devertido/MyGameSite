import type { Trade } from './trade.ts'
// Stable keys are saved in map history. Keep display names separate from the artwork.
export const biomes = [
  ['meadow', 'Луга', '#85b658'], ['steppe', 'Степи', '#c9ae5c'],
  ['desert', 'Пустыни', '#ebb569'], ['marsh', 'Болота', '#537e68'],
  ['snow', 'Снега', '#e0eff6'], ['lava', 'Вулканические земли', '#875044'],
  ['hills', 'Холмы', '#95a354'],
] as const
export type Biome = typeof biomes[number][0]
export const emblems = ['star', 'oak', 'crown', 'sun', 'moon', 'peaks', 'tower', 'wave'] as const
export type Emblem = typeof emblems[number]
export type Region = { kind: 'region'; key: string; name: string; color: string; crest: Emblem; parent: string
  cultureId?: string; faithId?: string
  labelAngle?: number; labelBend?: number; labelSpan?: number
  trade?: Trade
  fontSize?: number; showShield?: boolean; organization?: string; localCrest?: boolean; province?: boolean }
export function isProvince(region: Region) {
  return Boolean(region.parent || region.province)
}
export type RegionFill = { color: string; owner?: string }
export type MapAsset = { id: string; name: string; src: string }
export const plants = [['grass', 'Трава', '#97b754'], ['reeds', 'Камыш', '#418677']] as const
export type Plant = typeof plants[number][0]
export type AreaStroke = { size: number; points: number[] } & (
  | { kind: 'biome'; biome: Biome | '' }
  | { kind: 'vegetation'; plant: Plant | '' }
  | { kind: 'territory'; region: string; outline?: boolean; layer?: 'borders' | 'provinces' }
)
export type RegionEdit = Region | { kind: 'retire'; key: string }

// IDs of the four forms and their order are part of the saved stamp catalog.
const towerForms = [
  { name: 'Круглая деревянная башня', wood: true, round: true },
  { name: 'Квадратная деревянная башня', wood: true, round: false },
  { name: 'Круглая каменная башня', wood: false, round: true },
  { name: 'Квадратная каменная башня', wood: false, round: false },
]
export const towers = [false, true].flatMap(engraved => [true, false].flatMap(covered =>
  towerForms.map(form => ({ ...form, covered, engraved,
    name: form.name + (covered ? '' : ' без крыши') + (engraved ? ' · гравюра' : ' · миниатюра') }))))

export const towerRoofs = [
  { key: 'red', name: 'Красная', color: '#bc4226', light: '#ff9855', dark: '#62242a' },
  { key: 'blue', name: 'Синяя', color: '#28659d', light: '#87c7ea', dark: '#182947' },
  { key: 'green', name: 'Зелёная', color: '#28765b', light: '#80c897', dark: '#103d3e' },
  { key: 'gold', name: 'Золотая', color: '#d78b20', light: '#fff1a0', dark: '#88431e' },
  { key: 'violet', name: 'Фиолетовая', color: '#8453a1', light: '#da9ce0', dark: '#3c2049' },
  { key: 'slate', name: 'Графитовая', color: '#475062', light: '#acbdcd', dark: '#212332' },
]
export type TowerRoof = typeof towerRoofs[number]
export function towerStamp(index: number, roof: TowerRoof) {
  return 'tower-' + index + (towers[index].covered && roof.key !== 'red' ? '-' + roof.key : '')
}

export const catalogGroups = [
  ['miniature', 'Миниатюра', ['Башня · миниатюра', 'Дом · миниатюра', 'Пещера · миниатюра', 'Ворота · миниатюра', 'Храм · миниатюра']],
  ['engraving', 'Гравюра', ['Башня · гравюра', 'Дом · гравюра', 'Пещера · гравюра', 'Ворота · гравюра', 'Храм · гравюра']],
  ['tower', 'Башни', towers.map(tower => tower.name)],
  ['town', 'Города', ['Столица', 'Морской порт', 'Город башен', 'Вольный город', 'Горная столица', 'Цитадель', 'Зелёный город', 'Островной город', 'Верхний город', 'Речной город']],
  ['keep', 'Крепости', ['Донжон', 'Две башни', 'Застава', 'Крепость на скале', 'Стена', 'Морской форт', 'Дворец', 'Пограничный форт', 'Горная крепость', 'Ворота']],
  ['hamlet', 'Поселения', ['Хутор', 'Слобода', 'Лесная деревня', 'Пристань', 'Посёлок у скал', 'Лагерь', 'Пасека', 'Выселки', 'Оазис', 'Рыбацкий посёлок']],
  ['house', 'Здания', ['Мельница', 'Маяк', 'Шахта', 'Таверна', 'Лесопилка', 'Рынок', 'Кузница', 'Водяная мельница', 'Обсерватория', 'Дом лесника']],
  ['temple', 'Святыни', ['Часовня', 'Собор', 'Монастырь', 'Пагода', 'Святилище', 'Пирамида', 'Солнечный храм', 'Каменный круг', 'Зиккурат', 'Обелиск']],
  ['relic', 'Древности', ['Разбитая башня', 'Курганы', 'Каменная арка', 'Дольмен', 'Могильник', 'Статуя', 'Портал', 'Колоннада', 'Алтарь', 'Затопленные руины']],
  ['tree', 'Деревья', ['Ель', 'Дуб', 'Сосна', 'Берёза', 'Пальма', 'Ива', 'Баобаб', 'Кипарис', 'Сухое дерево', 'Яблоня']],
  ['grove', 'Рощи', ['Ельник', 'Дубрава', 'Сосновый бор', 'Берёзовая роща', 'Пальмовая роща', 'Затопленный лес', 'Саванна', 'Аллея', 'Мёртвый лес', 'Сад']],
  ['peak', 'Рельеф', ['Пик', 'Вулкан', 'Скала', 'Холмы', 'Горный перевал', 'Ледник', 'Пещера', 'Дюны', 'Плоскогорье', 'Кристаллы']],
  ['sea', 'Водоёмы', ['Парусник', 'Флот', 'Лодка', 'Кораблекрушение', 'Риф', 'Водоворот', 'Остров', 'Водопад', 'Айсберг', 'Источник']],
] as const

export type CatalogGroup = typeof catalogGroups[number][0]
export const stampCatalog = catalogGroups.flatMap(([group, , names]) =>
  names.map((name, index) => ({ id: group + '-' + index, group, index, name })))
export const planHouse = { id: 'plan-house', group: 'house', index: 0, name: 'Дом на плане' } as const
export const stampById = new Map([...stampCatalog, planHouse].map(item => [item.id, item]))
// Colour is carried by the ID in both placed stamps and location parts.
// Only the base forms occupy slots in the picker.
export const roofByStamp = new Map<string, TowerRoof>()
for (const stamp of stampCatalog) if (stamp.group === 'tower' && towers[stamp.index].covered) {
  for (const roof of towerRoofs) {
    const id = towerStamp(stamp.index, roof)
    roofByStamp.set(id, roof)
    stampById.set(id, { ...stamp, id })
  }
}
