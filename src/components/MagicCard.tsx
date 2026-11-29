import type { CSSProperties, ReactNode } from 'react'
import { AbilityBonuses } from './AbilityScores'
import { ItemDamage } from './ItemDamage'
import { WikiText } from './WikiText'
import { SpellComponentIcon } from './SpellComponentIcon'
import { formatSpellDuration, type SpellDetails } from '../domain/lore'
import { t } from '../i18n'

function MagicGlyph({ kind }: { kind: 'mana' | 'stamina' | 'casting' | 'cooldown' | 'image' }) {
  return <svg className={`magic-glyph magic-glyph-${kind}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'mana' ? <path d="M12 2C10 6 5 12 5 16a7 7 0 0 0 14 0c0-4-5-10-7-14ZM8 16c0 2 1 3 3 3" />
      : kind === 'stamina' ? <path d="m13 2-9 12h7l-1 8 10-13h-8l1-7Z" />
        : kind === 'casting' ? <><path d="M6 3h12M6 21h12M8 3v4c0 3 8 7 8 10v4M16 3v4c0 3-8 7-8 10v4" /><path d="m9 18 3-3 3 3" /></>
          : kind === 'cooldown' ? <><path d="M20 7v5h-5M20 12a8 8 0 1 1-2-6" /><path d="M12 7v5l3 2" /></>
            : <><path d="M12 3v18M3 12h18M6 6l12 12M18 6 6 18" /><circle cx="12" cy="12" r="7" /></>}
  </svg>
}

export function MagicCard({ name, details, description, ability, controls }: { name: string; details?: SpellDetails; description?: string; ability: boolean; controls: ReactNode }) {
  const hasCost = details?.mana != null || (ability && details?.stamina !== undefined)
  const hasTime = details?.castingTime || details?.cooldown
  const hasEffects = ability && (!!details?.armorBonus || Object.values(details?.statBonuses ?? {}).some(Boolean))

  return <article className="magic-parchment-card" data-kind={ability ? 'ability' : 'spell'}>
    <div className="magic-card-intro"><div className="magic-card-art magic-card-framed" style={{ '--spell-image-frame': `url("${import.meta.env.BASE_URL}spell-elements/illustration-frame-square.png")` } as CSSProperties}>{details?.image ? <img src={details.image} alt={name} /> : <span className="magic-art-placeholder" role="img" aria-label={t('Изображение не добавлено')}><MagicGlyph kind="image" /></span>}</div>
      <div className="magic-card-facts"><p className="magic-record-kind">{t(ability ? 'Способность' : 'Заклинание')}</p><h2>{name}</h2>{details?.school && <p className="magic-school"><span>{t('Школа')}</span> <strong>{details.school}</strong></p>}
        {hasCost && <div className="magic-card-costs">{details?.mana != null && <p className="magic-mana"><MagicGlyph kind="mana" /><span>{t('Мана')}: <strong>{details.mana}</strong></span></p>}{ability && details?.stamina !== undefined && <p className="magic-stamina"><MagicGlyph kind="stamina" /><span>{t('Выносливость')}: <strong>{details.stamina}</strong></span></p>}</div>}
        {details?.damageFormula && <ItemDamage formula={details.damageFormula} />}
        {hasTime && <div className="magic-card-times">{details?.castingTime && <p><MagicGlyph kind="casting" /><span>{t('Чтение')}: <strong>{formatSpellDuration(details.castingTime)}</strong></span></p>}{details?.cooldown && <p><MagicGlyph kind="cooldown" /><span>{t('Откат')}: <strong>{formatSpellDuration(details.cooldown)}</strong></span></p>}</div>}
      </div>
    </div>
    {!!details?.components.length && <ul className="magic-component-cards" aria-label={t(ability ? 'Компоненты способности' : 'Компоненты заклинания')}>{details.components.map(component => <li key={component}><div><SpellComponentIcon component={component} /><strong>{t(component)}</strong></div>{details.componentTexts?.[component] && <p>{details.componentTexts[component]}</p>}</li>)}</ul>}
    {description && <section className="magic-description"><h3>{t('Описание')}</h3><p><WikiText text={description} /></p></section>}
    {hasEffects && <section className="magic-effects"><h3>{t('Эффекты')}</h3>{!!details?.armorBonus && <p>{t('Бонус к защите')}: +{details.armorBonus}</p>}<AbilityBonuses scores={details?.statBonuses} /></section>}
    <div className="magic-card-controls">{controls}</div>
  </article>
}

