import type { Region } from './mapCatalog.ts'
import type { PoliticalEdit } from './mapHistory.ts'

export const mapThemes = [
  ['races', 'Расы'], ['cultures', 'Культуры'], ['faiths', 'Религии'], ['population', 'Население'],
  ['trade', 'Торговые пути'], ['diplomacy', 'Дипломатия'],
] as const
export type MapTheme = typeof mapThemes[number][0]

export const relations = [
  ['alliance', 'Союз', '#279566'], ['war', 'Война', '#d34a39'], ['vassal', 'Вассал', '#9573cb'],
  ['friendly', 'Дружба', '#63afbe'], ['neutral', 'Нейтралитет', '#b6b9a1'], ['hostile', 'Вражда', '#d87b35'],
] as const
export type RelationStatus = typeof relations[number][0]
export type Relation = { kind: 'relation'; from: string; to: string; status: RelationStatus | null; score?: number }
export type TradeRoute = { kind: 'tradeRoute'; from: string; to: string; goods: string[] | null }
export type MapAgreement = Relation | TradeRoute
export function pairId(a: string, b: string) { return JSON.stringify([a, b].sort()) }
export function routeId(a: string, b: string) { return JSON.stringify([a, b]) }

// A vassal is always the first party. Other relationships are symmetric.
export function relationLegend(item: Relation, focus: string): [string, string] {
  if (item.status === 'vassal' && item.from === focus) return ['Сюзерен', '#3659a5']
  const row = relations.find(([id]) => id === item.status)
  return row ? [row[1], row[2]] : ['Нет данных', '#929891']
}

export function applyRelation(active: Map<string, Relation>, item: Relation, countries: Map<string, Region>) {
  const a = countries.get(item.from), b = countries.get(item.to)
  if (!a || !b || a === b || a.parent || a.province || b.parent || b.province) return false
  if (item.score !== undefined && (!Number.isInteger(item.score) || Math.abs(item.score) > 100)) return false
  if (item.status !== null && !relations.some(([id]) => id === item.status)) return false
  const key = pairId(item.from, item.to)
  if (item.status === 'vassal') {
    const lords = new Map<string, string>()
    for (const [id, relation] of active) {
      if (id !== key && relation.status === 'vassal') lords.set(relation.from, relation.to)
    }
    if (lords.has(item.from)) return false
    let current: string | undefined = item.to
    while (current) {
      if (current === item.from) return false
      current = lords.get(current)
    }
  }
  if (item.status === null) active.delete(key)
  else active.set(key, item)
  return true
}

export function removeRelations(active: Map<string, Relation>, retired: string) {
  for (const [key, item] of active) if (item.from === retired || item.to === retired) active.delete(key)
}

export function mapAgreements(edits: readonly PoliticalEdit[],
  resolvePlace: (id: string) => string = id => id) {
  const diplomacy = new Map<string, Relation>()
  const routes = new Map<string, TradeRoute>()
  for (const edit of edits) {
    if (edit.kind === 'retire') removeRelations(diplomacy, edit.key)
    if (edit.kind === 'relation') {
      const id = pairId(edit.from, edit.to)
      if (edit.status) diplomacy.set(id, edit)
      else diplomacy.delete(id)
    }
    if (edit.kind === 'tradeRoute') {
      const from = resolvePlace(edit.from), to = resolvePlace(edit.to)
      if (from === to) continue
      const id = routeId(from, to)
      if (edit.goods) routes.set(id, { ...edit, from, to })
      else routes.delete(id)
    }
  }
  return { diplomacy, routes }
}
