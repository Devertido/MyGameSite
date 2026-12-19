import { EntryLink, WikiText } from './WikiText'
import { t } from '../i18n.ts'
import { abilities } from '../domain/abilities'
import { MovementFields, SpeedValue } from './MovementFields'
import { AbilityFields } from './AbilityScores'
import { useState } from 'react'
import { formatRaceMeasure, parseRaceMeasure, spellComponents, spellTimeUnits, type SpellDuration, type RaceDetails, type WorldLore, type SpellDetails } from '../domain/lore'
import { ImageField } from './ImageField'
import { DamageFormulaField } from './ItemDamage'
import { SpellComponentIcon } from './SpellComponentIcon'

const raceMeasures = [
  ['lifespan', 'Срок жизни', 'лет'],
  ['height', 'Рост', 'см'],
] as const

const raceFields = [
  ['bonuses', 'Бонусы'], ['debuffs', 'Дебафы'],
] as const

const sizes = ['Крошечный', 'Маленький', 'Средний', 'Большой', 'Огромный', 'Громадный']

export function SizeField({ size }: { size?: string }) {
  return <p><label>{t('Размер')}<br /><select name="size" defaultValue={size ?? ''}>
    <option value="">{t('Не указан')}</option>
    {size && !sizes.includes(size) && <option value={size}>{size}</option>}
    {sizes.map(value => <option key={value} value={value}>{t(value)}</option>)}
  </select></label></p>
}

function RacialPowers({ race, lore }: { race?: RaceDetails; lore: WorldLore }) {
  const [picking, pick] = useState(false)
  const [selected, select] = useState({ ability: race?.abilityNames ?? [], spell: race?.spellNames ?? [] })
  const groups = [
    ['ability', 'Способности', lore.abilities ?? []], ['spell', 'Заклинания', lore.spells ?? []],
  ] as const
  const options = groups.map(([kind, label, names]) => ({
    kind, label, names: names.filter(name => !selected[kind].includes(name)),
  }))
  const canAdd = options.some(group => group.names.length)
  const add = t('Добавить расовую способность')
  return <fieldset className="race-powers">
    <legend>{t('Расовые способности')}</legend>
    {groups.map(([kind, label]) => selected[kind].length > 0 && <div key={kind}>
      <strong>{t(label)}</strong>
      {selected[kind].map(name => <div key={name}>
        <input type="hidden" name={'race-' + kind} value={name} />
        {name}{' '}<button type="button" aria-label={t('Убрать') + ' · ' + name}
          onClick={() => select({ ...selected, [kind]: selected[kind].filter(n => n !== name) })}>×</button>
      </div>)}
    </div>)}
    <button type="button" aria-label={add} title={add} disabled={!canAdd}
      aria-expanded={picking && canAdd} onClick={() => pick(!picking)}>+</button>
    {picking && canAdd && <select aria-label={t('Способность или заклинание')} value="" onChange={event => {
      const value = event.target.value
      const kind = value.startsWith('ability:') ? 'ability' : 'spell'
      select({ ...selected, [kind]: [...selected[kind], value.slice(kind.length + 1)] })
      pick(false)
    }}>
      <option value="" disabled>{t('Способность или заклинание')}</option>
      {options.map(({ kind, label, names }) => names.length > 0 && <optgroup key={kind} label={t(label)}>
        {names.map(name => <option key={name} value={kind + ':' + name}>{name}</option>)}
      </optgroup>)}
    </select>}
    {!groups.some(([, , names]) => names.length) && <small> {t('Сначала добавьте способности или заклинания в справочник.')}</small>}
  </fieldset>
}

type RaceFieldsProps = { race?: RaceDetails; lore: WorldLore; personal?: boolean }

function RaceCultures({ race, lore, personal }: RaceFieldsProps) {
  const [ids, setIds] = useState(race?.cultureIds ?? [])
  const [drafts, setDrafts] = useState<string[]>([])
  if (personal && !lore.cultures.length) return null
  const available = lore.cultures.filter(item => !ids.includes(item.id))
  return <fieldset className="race-powers race-cultures">
    <legend>{t('Культуры')}</legend>
    {ids.length > 0 && <div>{ids.map(id => {
      const culture = lore.cultures.find(item => item.id === id)
      return culture && <div key={id}>
        <input type="hidden" name="race-culture" value={id} />
        {culture.name}
        <button type="button" aria-label={t('Убрать культуру') + ' · ' + culture.name}
          onClick={() => setIds(ids.filter(value => value !== id))}>×</button>
      </div>
    })}</div>}
    {drafts.map(key => <div key={key}>
      <label>{t('Название культуры')}<input name="new-culture" required autoFocus /></label>
      <button type="button" aria-label={t('Убрать культуру')} onClick={() => setDrafts(drafts.filter(id => id !== key))}>×</button>
    </div>)}
    <div>
      {available.length > 0 && <select aria-label={t('Добавить культуру')} value="" onChange={event => setIds([...ids, event.currentTarget.value])}>
        <option value="" disabled>{t('Выбрать из справочника')}</option>
        {available.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>}
      {!personal && <button type="button" onClick={() => setDrafts([...drafts, crypto.randomUUID()])}>
        <span aria-hidden="true">＋ </span>{t('Создать культуру')}
      </button>}
    </div>
  </fieldset>
}

export function RaceFields({ race, lore, personal }: RaceFieldsProps) {
  return <>
    <RaceCultures race={race} lore={lore} personal={personal} />
    {!personal && <ImageField name="lore-image" label={t("Изображение расы")} initial={race?.image} largeIllustration />}
    {raceMeasures.map(([key, label, unit]) => {
      const previous = race?.[key] ?? ''
      const values = parseRaceMeasure(previous, key)
      return <fieldset key={key} className="race-measure">
        <legend>{t(label)} ({t(unit)})</legend>
        <label>{t('Значение или начало диапазона')} <input name={key} type="number" min={0} step={1}
          defaultValue={values?.[0]} /></label>
        <label>{t('Конец диапазона')} <input name={key + '-max'} type="number" min={0} step={1}
          defaultValue={values?.[1]} /></label>
        {values === null && <p>{previous}</p>}
      </fieldset>
    })}
    <SizeField size={race?.size} />
    <RacialPowers race={race} lore={lore} />
    {raceFields.map(([key, label]) => <p key={key}><label>{t(label)}<br />
      <textarea name={key} rows={3} defaultValue={race?.[key]} />
    </label></p>)}
    <MovementFields movement={race} />
    <AbilityFields label={t("Бонусы к характеристикам")} prefix="race-bonus-" scores={race?.abilityBonuses} />
    <AbilityFields label={t("Штрафы к характеристикам")} prefix="race-penalty-" scores={race?.abilityPenalties} />
  </>
}

function SpellTimeFields({ name, label, duration }: { name: string; label: string; duration?: SpellDuration }) {
  return <fieldset className="spell-duration-fields">
    <legend>{t(label)}</legend>
    <label>{t('Число')} <input name={name} type="number" min={0} step="any" defaultValue={duration?.amount} /></label>
    <label>{t('Единица измерения')} <select name={name + '-unit'} defaultValue={duration?.unit ?? 'second'}>
      {spellTimeUnits.map(([unit, title]) => <option key={unit} value={unit}>{t(title)}</option>)}
    </select></label>
  </fieldset>
}

export function SpellFields({ spell, ability = false }: { spell?: SpellDetails; ability?: boolean }) {
  const [components, setComponents] = useState(spell?.components ?? [])
  return <>
    <ImageField name="lore-image" label={t(ability ? 'Изображение способности' : 'Изображение заклинания')}
      iconLibrary={ability ? 'ability' : 'spell'} initial={spell?.image} />
    <p><label>{t('Школа магии')} <input name="spell-school" maxLength={120} defaultValue={spell?.school} /></label></p>
    <p><DamageFormulaField name="spell-damage" initial={spell?.damageFormula} /></p>
    {ability && <>
      <p><label>{t('Бонус к защите')} <input type="number" name="power-armor-bonus" min={0} step={1} defaultValue={spell?.armorBonus} /></label></p>
      <AbilityFields label={t('Бонусы к характеристикам')} prefix="power-stat-" scores={spell?.statBonuses} />
    </>}
    <SpellTimeFields name="spell-casting" label="Время произнесения" duration={spell?.castingTime} />
    <SpellTimeFields name="spell-cooldown" label="Время восстановления" duration={spell?.cooldown} />
    <p><label className="spell-mana-field">{t("Цена в мане ")}<input name="mana" type="number" min={0} step={1} defaultValue={spell?.mana ?? ''} /></label></p>
    {ability && <p><label className="ability-stamina-field">{t('Цена в выносливости')}{' '}
      <input name="stamina" type="number" min={0} step={1} defaultValue={spell?.stamina} />
    </label></p>}
    <fieldset>
      <legend>{t(ability ? 'Компоненты способности' : 'Компоненты заклинания')}</legend>
      <div className="spell-component-editor">
        {spellComponents.map((component) => <div className="spell-component-editor-row" key={component}><button type="button" className="lore-toggle"
          aria-pressed={components.includes(component)} onClick={() => setComponents((current) =>
            current.includes(component) ? current.filter((item) => item !== component) : [...current, component])}>
          <SpellComponentIcon component={component} />{t(component)}
        </button><label><span className="sr-only">{t(component)}: описание компонента</span><input name={'component-text-' + component} defaultValue={spell?.componentTexts?.[component] ?? ''} maxLength={500} aria-label={t(component) + ': описание компонента'} placeholder={component === 'Слово' ? 'Например: «Игнис!»' : component === 'Реагент' ? 'Например: сера (щепоть)' : 'Например: выброс ладони вперёд'} /></label></div>)}
      </div>
      {components.map((component) => <input key={component} type="hidden" name="components" value={component} />)}
    </fieldset>
  </>
}

export function MagicDetails({ race, cultures }: { race?: RaceDetails; cultures?: WorldLore['cultures'] }) {
  if (!race) return null
  const linked = cultures?.filter(culture => race.cultureIds?.includes(culture.id))
  return <div className="race-detail-sheet" data-illustrated={Boolean(race.image)}>
    {race.image && <figure className="race-detail-art"><img src={race.image} alt={race.name} /></figure>}
    <div className="race-detail-facts">
      {!!linked?.length && <section className="race-culture-links">
        <h3>{t('Культуры')}</h3>
        {linked.map(({ id, name }) => <EntryLink key={id} href={'#lore?section=cultures&entry=' + encodeURIComponent(id)}>{name}</EntryLink>)}
      </section>}
      {race.speedFeet !== undefined && <section><h3>{t('Скорость')}</h3><p><SpeedValue movement={race} /></p></section>}
      {raceMeasures.map(([key, label]) => race[key] && (
        <section key={key} className={'lore-' + key}>
          <h3>{t(label)}</h3>
          <p>{formatRaceMeasure(race[key], key)}</p>
        </section>
      ))}
      {race.size && <section><h3>{t('Размер')}</h3><p>{t(race.size)}</p></section>}
    </div>
    <div className="race-detail-adjustments">{raceFields.map(([key, label]) => {
      const adjustments = key === 'bonuses' ? race.abilityBonuses : key === 'debuffs' ? race.abilityPenalties : undefined
      const values = abilities.flatMap(([ability, name]) => {
        const score = adjustments?.[ability]
        return score ? [t(name) + ' ' + (key === 'bonuses' ? '+' : '−') + score] : []
      })
      return (race[key] || values.length > 0) && (
        <section key={key} className={'lore-' + key}>
          <h3>{t(label)}</h3>
          {race[key] && <p className="archive-copy"><WikiText text={race[key]} /></p>}
          {values.length > 0 && <p>{values.join(' · ')}</p>}
        </section>
      )
    })}</div>
  </div>
}
