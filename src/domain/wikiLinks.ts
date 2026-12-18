import { t } from '../i18n.ts'
import { glossaryDescription, type GlossarySection } from './lore.ts'
import type { Timeline } from './timeline.ts'
import { previousNames } from './referenceCards.ts'

export type WikiTarget = { name: string; href: string; section: string; description?: string; image?: string }

const glossarySections = [
  ['surnames', 'Фамилии'], ['races', 'Расы'], ['dynasties', 'Род'],
  ['classes', 'Классы'], ['spells', 'Заклинания'], ['abilities', 'Способности'],
] as const satisfies readonly (readonly [GlossarySection, string])[]

function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru').replace(/ё/g, 'е')
}

const linkPattern = /\[\[([^[\]\r\n]+)\]\]/g

export function wikiIndex(timeline?: Timeline) {
  const targets = new Map<string, WikiTarget[]>()
  function add(target: WikiTarget, aliases: string[] = []) {
    for (const name of [target.name, ...aliases]) {
      for (const reference of [name, target.section + ': ' + name, t(target.section) + ': ' + name]) {
        const key = normalize(reference).replace(/\s*:\s*/g, ':')
        const entries = targets.get(key) ?? []
        if (!entries.some(({ href }) => href === target.href)) targets.set(key, [...entries, target])
      }
    }
  }
  if (!timeline) return targets
  for (const person of timeline.characters ?? []) {
    add({ name: [person.name, person.surname].filter(Boolean).join(' '), section: 'Персонажи',
      href: '#characters?character=' + encodeURIComponent(person.id), image: person.portrait, description: person.description || person.biography },
      [person.name, ...previousNames(timeline, 'characters', person.id)])
  }
  for (const event of timeline.events ?? []) {
    add({ name: event.title, section: 'События', href: '#events?event=' + encodeURIComponent(event.id),
      description: event.description || String(event.year) }, previousNames(timeline, 'events', event.id))
  }
  for (const organization of timeline.organizations ?? []) {
    add({ name: organization.name, section: 'Фракции и организации',
      href: '#organizations?organization=' + encodeURIComponent(organization.id), image: organization.emblem, description: organization.description || organization.type },
      previousNames(timeline, 'organizations', organization.id))
  }
  for (const [kind, section] of [['chronicles', 'Летописи'], ['items', 'Предметы'], ['goods', 'Товары'], ['locations', 'Локации']] as const) {
    for (const entry of timeline[kind] ?? []) {
      const route = kind === 'chronicles' ? '#chronicles?entry=' : '#lore?section=' + kind + '&entry='
      add({ name: entry.title, section, href: route + encodeURIComponent(entry.id), image: entry.image, description: entry.summary || entry.body || entry.type },
        previousNames(timeline, kind, entry.id))
    }
  }
  const { lore } = timeline
  for (const entry of lore?.backgrounds ?? []) {
    add({ name: entry.name, section: 'Предыстории', href: '#lore?section=backgrounds&entry=' + encodeURIComponent(entry.id),
      description: entry.description || entry.feature, image: entry.image }, previousNames(timeline, 'backgrounds', entry.id))
  }
  for (const [kind, section] of glossarySections) {
    for (const name of lore?.[kind] ?? []) {
      add({ name, section, href: '#lore?section=' + kind + '&entry=' + encodeURIComponent(name),
        description: glossaryDescription(lore, kind, name), image: (kind === 'spells' ? lore?.spellDetails : kind === 'abilities' ? lore?.abilityDetails : kind === 'races' ? lore?.raceDetails : [])?.find(entry => entry.name === name)?.image },
        previousNames(timeline, kind, name))
    }
  }
  for (const [kind, section] of [['cultures', 'Культуры'], ['faiths', 'Верования'], ['bestiary', 'Бестиарий']] as const) {
    for (const entry of lore?.[kind] ?? []) {
      add({ name: entry.name, section, href: '#lore?section=' + kind + '&entry=' + encodeURIComponent(entry.id),
        image: 'image' in entry ? entry.image : undefined, description: 'description' in entry ? entry.description || entry.type : entry.fields.filter(Boolean).join(' · ') },
        previousNames(timeline, kind, entry.id))
    }
  }
  return targets
}

export function shortWikiDescription(description?: string) {
  const text = description?.replace(linkPattern, (_, content: string) => content.split('|').at(-1)!.trim())
    .replace(/\s+/g, ' ').trim()
  return text ? text.slice(0, 220) + (text.length > 220 ? '…' : '') : undefined
}

export function wikiParts(text: string, index: ReturnType<typeof wikiIndex>) {
  const parts: { text: string; href?: string; preview?: string }[] = []
  let offset = 0
  for (const match of text.matchAll(linkPattern)) {
    const position = match.index ?? 0
    if (position > offset) parts.push({ text: text.slice(offset, position) })
    const [reference, alias] = match[1]!.split('|', 2).map((value) => value.trim())
    const candidates = index.get(normalize(reference ?? '').replace(/\s*:\s*/g, ':')) ?? []
    const exact = candidates.filter(({ name }) => normalize(name) === normalize(reference ?? ''))
    const target = exact.length === 1 ? exact[0] : candidates.length === 1 ? candidates[0] : undefined
    if (target) {
      const blurb = shortWikiDescription(target.description)
      parts.push({ text: alias || target.name, href: target.href,
        preview: blurb ? target.name + ' — ' + blurb : target.name + ' · ' + t(target.section) })
    } else parts.push({ text: match[0] })
    offset = position + match[0].length
  }
  if (offset < text.length) parts.push({ text: text.slice(offset) })
  return parts
}
