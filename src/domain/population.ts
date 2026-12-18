// Old saves identify races by name. For beasts keep the last known name as a fallback.
type Resident = { race: string; creatureId?: string }
export type Population = (Resident & { count: number })[]

export function populationKey(row: Resident) {
  return row.creatureId ? 'creature:' + row.creatureId : 'race:' + row.race
}

const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' })

export function worldPopulation(locations: { population?: Population }[] = []) {
  const totals = new Map<string, bigint>()
  for (const location of locations) {
    for (const row of location.population ?? []) {
      const key = populationKey(row)
      totals.set(key, (totals.get(key) ?? 0n) + BigInt(row.count))
    }
  }
  return (race: string, creatureId?: string) => {
    const count = totals.get(populationKey({ race, creatureId }))
    return count === undefined ? undefined : number.format(count)
  }
}

export function populationTotal(rows: Population) {
  return rows.reduce((total, row) => total + row.count, 0)
}

export function validPopulation(value: unknown): value is Population {
  if (!Array.isArray(value)) return false
  const names = new Set<string>()
  for (const row of value) {
    if (typeof row?.race !== 'string' || !row.race.trim() ||
      (row.creatureId !== undefined && (typeof row.creatureId !== 'string' || !row.creatureId.trim())) ||
      names.has(populationKey(row)) ||
      !Number.isSafeInteger(row.count) || row.count < 0) return false
    names.add(populationKey(row))
  }
  return Number.isSafeInteger(populationTotal(value))
}

// A deleted race may still have residents recorded under its old name.
export function renamePopulation(rows: Population, from: string, to: string): Population {
  const counts = new Map<string, Population[number]>()
  for (const row of rows) {
    const next = !row.creatureId && row.race === from ? { ...row, race: to } : row
    const key = populationKey(next)
    counts.set(key, { ...next, count: (counts.get(key)?.count ?? 0) + row.count })
  }
  return [...counts.values()]
}
