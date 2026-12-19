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

export const catalogGroups = [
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
