import { abilities, type Ability, type AbilityScores } from './abilities.ts'

export const itemTypes = ['Оружие', 'Прочее', 'Еда', 'Одежда', 'Доспех', 'Щит', 'Инструмент'] as const

export const itemMaterials = ['Медь', 'Бронза', 'Железо', 'Дерево', 'Кожа', 'Ткань'] as const
export type ItemMaterial = typeof itemMaterials[number]

type DamageRange = readonly [min: number, max: number]
// The original API accepted a single number for Strength.
type DamageInput = AbilityScores | number
type EvaluateDamage = (scores?: DamageInput) => DamageRange
type DamageRoll = EvaluateDamage & { abilities: Ability[] }

const abilityTokens = new Map<string, Ability>()
for (const [key, name, short] of abilities) {
  for (const alias of [short, name, key.slice(0, 3), key]) abilityTokens.set(alias.toUpperCase(), key)
}
abilityTokens.set('МУД', 'wisdom') // Earlier compact cards used the first three letters.

const invalidRange: DamageRange = [NaN, NaN]

export function parseDamageFormula(formula: string): DamageRoll | undefined {
  if (!formula.trim() || formula.length > 120) return
  const tokens = formula.match(/\d+[dD]\d+|\d+(?:[.,]\d+)?|[А-Яа-яЁёA-Za-z]+|[^\s]/gu) ?? []
  const required = new Set<Ability>()
  let cursor = 0

  function atom(): EvaluateDamage {
    const token = tokens[cursor++]
    if (token === '+' || token === '-') {
      const operand = atom()
      if (token === '+') return operand
      return (scores) => {
        const [min, max] = operand(scores)
        return [-max, -min]
      }
    }
    if (token === '(') {
      const inner = expression()
      if (tokens[cursor++] !== ')') throw new Error()
      return inner
    }
    const key = token && abilityTokens.get(token.toUpperCase())
    if (key) {
      required.add(key)
      return scores => {
        const value = typeof scores === 'number' ? (key === 'strength' ? scores : undefined) : scores?.[key]
        return value === undefined ? invalidRange : [value, value]
      }
    }
    const dice = token?.match(/^(\d+)d(\d+)$/i)
    if (dice) {
      const count = Number(dice[1])
      const faces = Number(dice[2])
      if (count < 1 || count > 100 || faces < 2 || faces > 1000) throw new Error()
      return () => [count, count * faces]
    }
    if (token && /^\d+(?:[.,]\d+)?$/.test(token)) {
      const number = Number(token.replace(',', '.'))
      return () => [number, number]
    }
    throw new Error()
  }

  function term(): EvaluateDamage {
    let left = atom()
    while (tokens[cursor] === '*' || tokens[cursor] === '/') {
      const op = tokens[cursor++]
      const first = left
      const second = atom()
      left = (scores) => {
        const [a, b] = first(scores)
        const [c, d] = second(scores)
        if (op === '/' && c <= 0 && d >= 0) return invalidRange
        const bounds = op === '*' ? [a * c, a * d, b * c, b * d] : [a / c, a / d, b / c, b / d]
        return [Math.min(...bounds), Math.max(...bounds)]
      }
    }
    return left
  }

  function expression(): EvaluateDamage {
    let left = term()
    while (tokens[cursor] === '+' || tokens[cursor] === '-') {
      const op = tokens[cursor++]
      const first = left
      const second = term()
      left = (scores) => {
        const [a, b] = first(scores)
        const [c, d] = second(scores)
        return op === '+' ? [a + c, b + d] : [a - d, b - c]
      }
    }
    return left
  }

  try {
    const roll = expression()
    return cursor === tokens.length ? Object.assign(roll, { abilities: [...required] }) : undefined
  } catch {
    return undefined
  }
}

export function damageRange(formula: string | DamageRoll, scores?: DamageInput): DamageRange | undefined {
  const roll = typeof formula === 'string' ? parseDamageFormula(formula) : formula
  const range = roll?.(scores)
  if (!range || !range.every(Number.isFinite)) return
  const [min, max] = range
  return [Math.max(0, Math.floor(min)), Math.max(0, Math.floor(max))]
}
