import { atlasCardTypes, type AtlasCard, type AtlasCardType } from './atlasCards.ts'
import { parseAtlasRoute, type AtlasSection } from './atlasRoute.ts'
import { formatRaceMeasure, glossaryDescription } from './lore.ts'
import { populationTotal, worldPopulation } from './population.ts'
import type { Banner } from './banner'
import type { Timeline, TimelineCharacter } from './timeline'

export const cardSections = {
  character: 'characters', ability: 'abilities', item: 'items', product: 'goods', spell: 'spells',
  location: 'locations', creature: 'bestiary', culture: 'cultures', faith: 'faiths', class: 'classes', race: 'races',
  surname: 'surnames', event: 'events', organization: 'organizations', background: 'backgrounds',
} as const satisfies Record<AtlasCardType, AtlasSection>

export type ReferenceCardType = Exclude<AtlasCardType, 'character'>
export type MiniCardPreview = { title: string; image?: string; banner?: Banner; classIcon?: string; facts?: ReadonlyArray<readonly [string, string | number | null | undefined]>; summary?: string }
export type ReferenceCard = AtlasCard & MiniCardPreview & { type: ReferenceCardType; entryId: string; factionBanner?: Banner }

export function cardKey(type: AtlasCardType, id: string) {
  return type === 'character' ? 'character:' + id : `reference:${type}:${id}`
}

// Resolve old cabinet links to the same keys the home tree uses, without changing the browser route.
export function homeCardTarget(hash: string, worldId: string) {
  const route = parseAtlasRoute(hash)
  if (route.worldId && route.worldId !== worldId) return
  const type = atlasCardTypes.find(([type]) => cardSections[type] === route.section)?.[0]
  if (!type) return
  const id = route.characterId ?? route.eventId ?? route.organizationId ?? route.entryId
  return { type, key: id ? cardKey(type, id) : undefined }
}

export function previousNames(timeline: Timeline | null, section: string, id: string) {
  return timeline?.cardAliases?.find(row => row.section === section && row.id === id)?.names ?? []
}

// Older glossary records use their name as the link key. Prefer a current ID if a name is reused.
export function findLinkedCard<T extends AtlasCard>(cards: T[], id: string) {
  return cards.find(card => card.id === id) ?? cards.find(card =>
    card.id.startsWith('reference:') && card.aliases.some(name => cardKey(card.type, name) === id))
}

export function characterMiniCard(character: TimelineCharacter): MiniCardPreview {
  return {
    title: [character.name, character.surname].filter(Boolean).join(' '),
    image: character.portrait,
    summary: character.description,
    facts: [
      ['Пол', character.sex || '—'], ['Уровень', character.level ?? '—'],
      ['Класс', character.characterClass || '—'], ['Раса', character.race || '—'],
    ],
  }
}

export function referenceCards(timeline: Timeline | null): ReferenceCard[] {
  const population = worldPopulation(timeline?.locations)
  const lore = timeline?.lore
  const countries = new Map<string, string[]>()
  for (const org of timeline?.organizations ?? []) {
    if (!org.locationIds?.length || org.type?.trim().toLocaleLowerCase('ru') !== 'государство') continue
    for (const id of org.locationIds ?? []) countries.set(id, [...(countries.get(id) ?? []), org.name])
  }
  function card(type: ReferenceCardType, entryId: string, title: string, summary = '',
    image?: string, facts?: MiniCardPreview['facts']): ReferenceCard {
    return { id: cardKey(type, entryId), type, entryId, title, summary, image, facts, body: '', embeds: [],
      aliases: previousNames(timeline, cardSections[type], entryId) }
  }
  return [
    ...(lore?.backgrounds ?? []).map(item => card('background', item.id, item.name, item.description || item.feature, item.image,
      [['Навыки', item.skills], ['Инстр.', item.tools], ['Языки', item.languages],
        item.feature ? ['Черта', item.feature] : ['Вещи', item.equipment]])),
    ...(timeline?.goods ?? []).map(item => card('product', item.id, item.title, item.summary,
      item.image || item.gallery?.[0]?.image, [['Тип', item.type]])),
    ...(timeline?.items ?? []).map(item => card('item', item.id, item.title, item.summary, item.image || item.gallery?.[0]?.image,
      [['Тип', item.type], ['Редкость', item.rarity], ['Материал', item.material]])),
    ...(timeline?.locations ?? []).map(item => card('location', item.id, item.title, item.summary,
      item.image || item.mapImage || item.gallery?.[0]?.image, [['Тип', item.type],
        ['Население', item.population?.length ? populationTotal(item.population).toLocaleString('ru-RU', { useGrouping: 'always' }) : undefined],
        ['Государство', countries.get(item.id)?.join(', ')]])),
    ...(timeline?.events ?? []).map(item => card('event', item.id, item.title, item.description, item.gallery?.[0]?.image,
      [['Год', item.end ? `${item.year}–${item.end.year}` : item.year]])),
    ...(timeline?.organizations ?? []).map(item => ({
      ...card('organization', item.id, item.name, item.description, item.emblem || (item.banner ? undefined : item.gallery?.[0]?.image),
        [['Тип', item.type], ['Форма правления', item.government], ['Год основания', item.startYear],
          ['Количество членов', item.memberCount ?? (item.memberIds.length || undefined)]]),
      banner: item.emblem ? undefined : item.banner,
      factionBanner: item.banner,
    })),
    ...(lore?.bestiary ?? []).map(item => card('creature', item.id, item.name, item.description, item.image,
      [['Вид', item.type], ['Численность в мире', population(item.name, item.id)], ['Размер', item.size],
        ['Уровень', item.combat?.level], ['Опасность', item.combat?.challenge]])),
    ...(lore?.cultures ?? []).map(item => card('culture', item.id, item.name, item.fields.find(Boolean), undefined,
      [['Языки', item.fields[0]], ['Обычаи', item.fields[1]]])),
    ...(lore?.faiths ?? []).map(item => card('faith', item.id, item.name, item.fields.find(Boolean), undefined,
      [['Божества', item.fields[0]], ['Культы', item.fields[1]]])),
    ...(lore?.races ?? []).map(name => {
      const race = lore?.raceDetails?.find(item => item.name === name)
      return card('race', name, name, glossaryDescription(lore, 'races', name), race?.image,
        [['Численность в мире', population(name)], ['Срок жизни', race && formatRaceMeasure(race.lifespan, 'lifespan')],
          ['Рост', race && formatRaceMeasure(race.height, 'height')], ['Размер', race?.size]])
    }),
    ...(['ability', 'spell', 'class', 'surname'] as const).flatMap(type => {
      const section = cardSections[type]
      return (lore?.[section] ?? []).map(name => {
        const power = (type === 'ability' ? lore?.abilityDetails : type === 'spell' ? lore?.spellDetails : undefined)
          ?.find(item => item.name === name)
        const surname = type === 'surname' ? lore?.surnameDetails?.find(item => item.name === name) : undefined
        const levels = type === 'class' ? lore?.classProgression?.find(item => item.name === name)?.levels : undefined
        const classIcon = type === 'class' ? lore?.classBadges?.find(item => item.name === name)?.icon : undefined
        return { ...card(type, name, name, glossaryDescription(lore, section, name) || surname?.usage, power?.image,
          power ? [['Школа', power.school], ['Мана', power.mana], ['Выносливость', power.stamina], ['Урон', power.damageFormula]]
            : surname ? [['Происхождение', surname.origin], ['Род', surname.dynasty]]
            : levels?.length ? [['Уровни', levels.length]] : undefined), classIcon }
      })
    }),
  ]
}
