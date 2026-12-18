import { useState } from 'react'
import { abilities, type Ability, type AbilityScores } from '../domain/abilities'
import { damageRange, parseDamageFormula } from '../domain/itemDamage'
import { t } from '../i18n.ts'

export function DamageFormulaField({ name, initial, required }: { name: string; initial?: string; required?: boolean }) {
  return <label className="damage-formula-field">
    <span>{t('Формула урона')} (1d8 + {t('ИНТ')} + 5)</span>
    <input name={name} maxLength={120} required={required} defaultValue={initial} />
    <small>{abilities.map(([key, label, short]) =>
      <abbr key={key} title={t(label)}>{t(short)}</abbr>)}</small>
  </label>
}

export function ItemDamage({ formula, ownerScores = {} }: { formula: string; ownerScores?: AbilityScores }) {
  const [manual, setManual] = useState<Partial<Record<Ability, string>>>({})
  const roll = parseDamageFormula(formula)
  const missing = abilities.filter(([key]) => roll?.abilities.includes(key) && ownerScores[key] === undefined)
  const scores = { ...ownerScores }
  for (const [key] of missing) {
    const value = Number(manual[key])
    if (manual[key] && Number.isInteger(value) && value >= 0 && value <= 30) scores[key] = value
  }
  const ready = missing.every(([key]) => scores[key] !== undefined)
  const range = roll && ready ? damageRange(roll, scores) : undefined
  const format = new Intl.NumberFormat().format
  const result = range && (range[0] === range[1] ? format(range[0]) : range.map(format).join('–'))

  return <section className="item-damage">
    <p><strong>{t('Урон')}</strong>{' '}
      <output aria-live="polite">{result ?? '—'}</output>{' '}
      <code>({formula})</code>
    </p>
    {missing.map(([key, label]) => <label key={key}>{t(label + ' для расчёта')}{' '}
      <input type="number" min={0} max={30} step={1} value={manual[key] ?? ''}
        onChange={event => setManual({ ...manual, [key]: event.currentTarget.value })} />
    </label>)}
    {ready && !result && <p role="alert">{t('Не удалось вычислить урон. Проверьте формулу и деление на ноль.')}</p>}
  </section>
}
