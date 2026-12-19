import { territoryForPlace, type Place } from './cartographer.ts'
import { isProvince, type Region } from './mapCatalog.ts'
import { politicalEdits, type MapView } from './mapHistory.ts'
import { mapAgreements, pairId, relationLegend } from './mapRelations.ts'
import { populationKey, populationTotal } from './population.ts'
import type { Timeline, ArchiveEntry } from './timeline.ts'
import { t } from '../i18n.ts'

export const unknownColor = '#858e8c'
export const focusColor = '#e8c05d'
const mixedColor = '#ad94aa'
const palette = ['#287697', '#c85843', '#379968', '#9466b5', '#d39235', '#39a8b4', '#af536e', '#769838', '#5262ab', '#9c7854']
const densities = ['#fae7a5', '#e5b35c', '#d4803f', '#b24532', '#782940']
const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' })
export const countText = (count: number) => number.format(count)

type Counts = Map<string, number>
function add(values: Counts, key: string, by = 1) { values.set(key, (values.get(key) ?? 0) + by) }
function leaders(values: Counts) {
  const top = Math.max(0, ...values.values())
  return [...values.keys()].filter(key => top && values.get(key) === top)
}
function shade(key: string) {
  let code = 0
  for (const ch of key) code = (code * 31 + ch.charCodeAt(0)) >>> 0
  return palette[code % palette.length]
}

export type MapOverlay = {
  colors: Map<string, string>
  dots: { place: Place; color: string; magnitude?: number; label?: string }[]
  lines: { from: Place; to: Place; label: string }[]
}

export function themeData(map: MapView, regions: Region[], places: Place[], reference: Timeline | null, focusKey: string, filterKey: string) {
  const history = politicalEdits(map)
  const byKey = new Map(regions.map(r => [r.key, r]))
  const countries = regions.filter(r => !isProvince(r))
  const focus = countries.find(r => r.key === focusKey) ?? countries[0]
  const theme = map.theme
  const overlay: MapOverlay = { colors: new Map(), dots: [], lines: [] }
  const legend = new Map<string, { name: string; color: string; count?: number }>()
  const territoryText = new Map<string, string>()
  const locationText = new Map<string, string>()
  const byPlace = new Map(places.map(p => [p.key, p]))
  const locations = new Map((reference?.locations ?? []).map(loc => ['reference:location:' + loc.id, loc]))
  const byName = new Map<string, ArchiveEntry | undefined>()
  for (const loc of locations.values()) {
    const name = loc.title.trim().toLocaleLowerCase('ru')
    byName.set(name, byName.has(name) ? undefined : loc)
  }
  const siteData = new Map<string, ArchiveEntry>()
  const used = new Set<string>()
  for (const p of places) {
    const linked = locations.get(p.key)
    if (linked) { siteData.set(p.key, linked); used.add(linked.id) }
  }
  for (const p of places) if (p.key.startsWith('map-location:')) {
    const entry = byName.get(p.name.trim().toLocaleLowerCase('ru'))
    if (entry && !used.has(entry.id)) { siteData.set(p.key, entry); used.add(entry.id) }
  }
  // Replacing a free pin with a linked card should keep its existing shipping lanes.
  const replacements = new Map<string, string>()
  for (const e of map.edits.slice(0, map.cursor)) if (e.kind === 'place' && e.replaces) replacements.set(e.replaces, e.key)
  for (const [before, after] of [...replacements].reverse()) {
    const place = byPlace.get(after)
    if (place && !byPlace.has(before)) byPlace.set(before, place)
  }
  const { routes, diplomacy } = mapAgreements(history, id => byPlace.get(id)?.key ?? id)
  const goods = new Set<string>()
  for (const route of routes.values()) for (const name of route.goods ?? []) goods.add(name)
  const tradeFilter = goods.has(filterKey) ? filterKey : ''
  const raceNames = new Map<string, string>()
  const grouped = new Map<string, Counts>()
  const totals = new Map<string, number>()
  const residents = new Map<string, number>()
  const traditions = theme === 'faiths' ? reference?.lore?.faiths ?? [] : reference?.lore?.cultures ?? []
  const names = new Map(traditions.map(row => [row.id, row.name]))
  const tags = new Map<string, string[]>()
  for (const row of traditions) for (const link of row.links) {
    const key = link.kind + ':' + link.id
    tags.set(key, [...(tags.get(key) ?? []), row.id])
  }
  const racialCultures = new Map(reference?.lore?.raceDetails?.map(r => [r.name, r.cultureIds]))
  const points = new Map<Place, Counts>()
  if (theme !== 'trade' && theme !== 'diplomacy') for (const place of places) {
    const loc = siteData.get(place.key)
    if (!loc) continue
    const { country, district } = territoryForPlace(map, byKey, place, history)
    const rows = loc.population ?? []
    const counts: Counts = new Map()
    if (theme === 'races') for (const row of rows) {
      if (!row.count) continue
      const key = populationKey(row)
      raceNames.set(key, row.race)
      add(counts, key, row.count)
      add(residents, key, row.count)
    }
    if (theme === 'cultures' || theme === 'faiths') {
      const explicit = tags.get('locations:' + loc.id)
      if (explicit) for (const id of explicit) counts.set(id, 1)
      else if (theme === 'cultures') {
        for (const row of rows) if (!row.creatureId && row.count) {
          for (const id of racialCultures.get(row.race) ?? []) if (names.has(id)) add(counts, id, row.count)
        }
      }
    }
    points.set(place, counts)
    for (const region of [country, district]) if (region) {
      const aggregate = grouped.get(region.key) ?? new Map<string, number>()
      if (rows.length) add(totals, region.key, populationTotal(rows))
      if (theme === 'races') for (const [key, count] of counts) add(aggregate, key, count)
      else for (const key of leaders(counts)) add(aggregate, key)
      grouped.set(region.key, aggregate)
    }
  }
  const options = theme === 'races' ? raceNames : names
  const filter = theme === 'trade' ? tradeFilter : options.has(filterKey) ? filterKey : ''
  const peak = Math.max(1, ...totals.values(), ...[...points.keys()].map(p => populationTotal(siteData.get(p.key)?.population ?? [])))
  const cutoffs = densities.map((_, i) => Math.ceil(peak * i * i / 25))
  const density = (n: number) => densities[cutoffs.findLastIndex(value => value <= n)]
  const colors = new Map<string, string>()
  for (const id of options.keys()) {
    let color = shade(id)
    if (colors.size < palette.length) {
      const used = new Set(colors.values())
      if (used.has(color)) color = palette.find(c => !used.has(c))!
    }
    colors.set(id, color)
    if (theme === 'races' && (!filter || id === filter)) {
      legend.set(id, { name: options.get(id)!, color, count: residents.get(id) })
    }
  }
  function identify(ids: string[]) {
    if (filter) ids = ids.includes(filter) ? [filter] : []
    for (const id of ids) if (options.has(id)) {
      legend.set(id, { name: options.get(id)!, color: colors.get(id)!, count: residents.get(id) })
    }
    if (ids.length > 1) legend.set(':mixed', { name: 'Несколько групп', color: mixedColor })
    return { color: ids.length > 1 ? mixedColor : colors.get(ids[0]) ?? unknownColor,
      name: ids.map(id => options.get(id)).filter(Boolean).join(', ') }
  }
  function affiliation(region: Region) {
    const manual = theme === 'cultures' ? region.cultureId : region.faithId
    if (manual && names.has(manual)) return [manual]
    const linked = region.organization && tags.get('organizations:' + region.organization.slice('reference:organization:'.length))
    return linked || leaders(grouped.get(region.key) ?? new Map())
  }
  for (const region of regions) {
    const country = region.parent ? byKey.get(region.parent) : region
    let color = unknownColor, text = ''
    const counts = grouped.get(region.key) ?? new Map<string, number>()
    if (theme === 'diplomacy' && focus && country && !isProvince(country)) {
      const item = diplomacy.get(pairId(focus.key, country.key))
      if (country === focus) { color = focusColor; text = focus.name }
      else if (item) {
        const [label, tint] = relationLegend(item, focus.key)
        color = tint
        text = t(label) + (item.score === undefined ? '' : ' · ' + item.score)
      }
    } else if (theme === 'population') {
      const total = totals.get(region.key)
      if (total !== undefined) { color = density(total); text = countText(total) }
    } else if (theme === 'races') {
      const result = identify(filter ? [...counts.keys()] : leaders(counts))
      color = result.color
      text = result.name
      if (filter && text) text += ' · ' + countText(counts.get(filter)!)
    } else if (theme === 'cultures' || theme === 'faiths') {
      const ids = affiliation(region)
      const result = identify(ids.length || !country || country === region ? ids : affiliation(country))
      color = result.color
      text = result.name
    } else if (theme === 'trade') color = '#879a86'
    overlay.colors.set(region.key, color)
    if (text) territoryText.set(region.key, text)
  }
  for (const [place, counts] of points) {
    if (theme === 'population') {
      const rows = siteData.get(place.key)?.population
      if (!rows?.length) continue
      const total = populationTotal(rows)
      overlay.dots.push({ place, color: density(total), magnitude: Math.sqrt(total / peak), label: countText(total) })
      locationText.set(place.key, countText(total))
    } else {
      const { color, name } = identify(filter ? [...counts.keys()] : leaders(counts))
      if (name) {
        overlay.dots.push({ place, color })
        locationText.set(place.key, name + (theme === 'races' && filter ? ' · ' + countText(counts.get(filter)!) : ''))
      }
    }
  }
  if (theme === 'population' && overlay.dots.length) {
    let prev = -1
    for (const n of cutoffs) {
      if (n !== prev) legend.set(String(n), { color: density(n), name: '≥ ' + countText(n) })
      prev = n
    }
  }
  if (theme === 'trade') for (const route of routes.values()) {
    const from = byPlace.get(route.from), to = byPlace.get(route.to)
    if (!from || !to || !route.goods || (filter && !route.goods.includes(filter))) continue
    overlay.lines.push({ from, to, label: filter || route.goods.join(', ') })
  }
  return { overlay, legend, siteData, focus, countries, diplomacy, routes, byPlace, goods, traditions,
    options, filter, territoryText, locationText, totals }
}

export type ThemeData = ReturnType<typeof themeData>
