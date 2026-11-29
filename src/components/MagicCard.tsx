import type { CSSProperties, ReactNode } from 'react'
import { AbilityBonuses } from './AbilityScores'
import { ItemDamage } from './ItemDamage'
import { WikiText } from './WikiText'
import { SpellComponentIcon } from './SpellComponentIcon'
import { formatSpellDuration, type SpellDetails } from '../domain/lore'

export function MagicCard({ name, details, description, ability, controls }: { name: string; details?: SpellDetails; description?: string; ability: boolean; controls: ReactNode }) {
  return <article className="magic-parchment-card">
    <div className="magic-card-intro"><div className="magic-card-art magic-card-framed" style={{ '--spell-image-frame': `url("${import.meta.env.BASE_URL}spell-elements/illustration-frame-square.png")` } as CSSProperties}>{details?.image ? <img src={details.image} alt={name} /> : <span aria-label="Изображение не добавлено">✧</span>}</div>
      <div className="magic-card-facts"><h2>{name}</h2>{details?.school && <p className="magic-school">Школа: <strong>{details.school}</strong></p>}
        <div className="magic-card-costs">{details?.mana != null && <p className="magic-mana">♦ Мана: <strong>{details.mana}</strong></p>}{ability && details?.stamina !== undefined && <p className="magic-stamina">ϟ Выносливость: <strong>{details.stamina}</strong></p>}</div>
        {details?.damageFormula && <ItemDamage formula={details.damageFormula} />}
        <div className="magic-card-times">{details?.castingTime && <p>⌛ Чтение: <strong>{formatSpellDuration(details.castingTime)}</strong></p>}{details?.cooldown && <p>↻ Откат: <strong>{formatSpellDuration(details.cooldown)}</strong></p>}</div>
      </div>
    </div>
    {!!details?.components.length && <ul className="magic-component-cards">{details.components.map(component => <li key={component}><div><SpellComponentIcon component={component} /><strong>{component}</strong></div>{details.componentTexts?.[component] && <p>{details.componentTexts[component]}</p>}</li>)}</ul>}
    {description && <section className="magic-description"><h3>Описание</h3><p><WikiText text={description} /></p></section>}
    {ability && <section className="magic-effects"><h3>Эффекты</h3>{!!details?.armorBonus && <p>Бонус к защите: +{details.armorBonus}</p>}<AbilityBonuses scores={details?.statBonuses} /></section>}
    <div className="magic-card-controls">{controls}</div>
  </article>
}

