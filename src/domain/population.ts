export type Population = { race: string; count: number }[]

export function populationTotal(rows: Population) {
  return rows.reduce((total, row) => total + row.count, 0)
}

export function validPopulation(value: unknown): value is Population {
  if (!Array.isArray(value)) return false
  const names = new Set<string>()
  for (const row of value) {
    if (typeof row?.race !== 'string' || !row.race.trim() || names.has(row.race) ||
      !Number.isSafeInteger(row.count) || row.count < 0) return false
    names.add(row.race)
  }
  return Number.isSafeInteger(populationTotal(value))
}

// A deleted race may still have residents recorded under its old name.
export function renamePopulation(rows: Population, from: string, to: string): Population {
  const counts = new Map<string, number>()
  for (const { race, count } of rows) {
    const key = race === from ? to : race
    counts.set(key, (counts.get(key) ?? 0) + count)
  }
  return Array.from(counts, ([race, count]) => ({ race, count }))
}
