import type { ReactNode } from 'react'
import { AbilityBonuses } from './AbilityScores'
import { ItemDamage } from './ItemDamage'
import { WikiText } from './WikiText'
import { formatSpellDuration, type SpellDetails } from '../domain/lore'

export function MagicCard({ name, details, description, ability, controls }: { name: string; details?: SpellDetails; description?: string; ability: boolean; controls: ReactNode }) {
  return <article className="magic-parchment-card">
    <div className="magic-card-intro"><div className="magic-card-art">{details?.image ? <img src={details.image} alt={name} /> : <span aria-label="Изображение не добавлено">✧</span>}</div>
      <div className="magic-card-facts"><h2>{name}</h2>{details?.school && <p className="magic-school">Школа: <strong>{details.school}</strong></p>}
        <div className="magic-card-costs">{details?.mana != null && <p className="magic-mana">♦ Мана: <strong>{details.mana}</strong></p>}{details?.stamina !== undefined && <p className="magic-stamina">ϟ Выносливость: <strong>{details.stamina}</strong></p>}</div>
        {details?.damageFormula && <ItemDamage formula={details.damageFormula} />}
        <div className="magic-card-times">{details?.castingTime && <p>⌛ Чтение: <strong>{formatSpellDuration(details.castingTime)}</strong></p>}{details?.cooldown && <p>↻ Откат: <strong>{formatSpellDuration(details.cooldown)}</strong></p>}</div>
      </div>
    </div>
    {!!details?.components.length && <ul className="magic-component-cards">{details.components.map(component => <li key={component}><div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={component === 'Слово' ? 'M5 17a8 8 0 1 1 5 2l-5 3Zm3-6h1m3 0h1m3 0h1' : component === 'Реагент' ? 'M3 11h18c-1 6-4 8-9 8s-8-2-9-8Zm5 11h8M15 3l6 3-8 5M5 5h5' : 'M7 12V6a1 1 0 0 1 2 0v5-8a1 1 0 0 1 2 0v8-9a1 1 0 0 1 2 0v9-7a1 1 0 0 1 2 0v9l3-5a1 1 0 0 1 2 1l-4 10H9l-5-7a1 1 0 0 1 2-1l2 2'} /></svg><strong>{component}</strong></div>{details.componentTexts?.[component] && <p>{details.componentTexts[component]}</p>}</li>)}</ul>}
    {description && <section className="magic-description"><h3>Описание</h3><p><WikiText text={description} /></p></section>}
    {ability && <section className="magic-effects"><h3>Эффекты</h3>{!!details?.armorBonus && <p>Бонус к защите: +{details.armorBonus}</p>}<AbilityBonuses scores={details?.statBonuses} /></section>}
    <div className="magic-card-controls">{controls}</div>
  </article>
}
