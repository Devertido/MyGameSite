export const goodsFields = [
  ['production', 'Производство'], ['exports', 'Экспорт'], ['imports', 'Импорт'],
] as const
export type Trade = Record<typeof goodsFields[number][0], string[]>

export function validTrade(value: unknown): value is Trade {
  if (!value || typeof value !== 'object') return false
  return goodsFields.every(([key]) => {
    const list = (value as Trade)[key]
    return Array.isArray(list) && list.every(name => typeof name === 'string' && !!name.trim())
  })
}

export function readTrade(data: FormData): Trade | undefined {
  const trade: Trade = { production: [], exports: [], imports: [] }
  for (const [key] of goodsFields) {
    const values = data.getAll(key).flatMap(value => String(value).split(/[,;\n]/)).map(s => s.trim()).filter(Boolean)
    trade[key] = [...new Map(values.map(name => [name.toLocaleLowerCase('ru'), name])).values()]
  }
  return goodsFields.some(([key]) => trade[key].length) ? trade : undefined
}
