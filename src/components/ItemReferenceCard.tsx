import type { AbilityScores } from '../domain/abilities'
import type { CSSProperties } from 'react'
import type { ArchiveEntry, TimelineCharacter } from '../domain/timeline'
import { t } from '../i18n'
import { WikiText } from './WikiText'
import { ItemDamage } from './ItemDamage'
import { EntryGallery, EntryStatusLabel } from './EntryMedia'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'

export function ItemReferenceCard({ item, owner, ownerScores, accent, edit, remove }: {
  item: ArchiveEntry; owner?: TimelineCharacter; ownerScores?: AbilityScores; accent: CSSProperties
  edit: () => void; remove: () => void
}) {
  return <article className="archive-card item-reference-card" style={accent}>
    <svg className="item-rarity-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M2 .5H98L99.5 2V98L98 99.5H2L.5 98V2Z" /><path d="M2.8 1.5H97.2L98.5 2.8V97.2L97.2 98.5H2.8L1.5 97.2V2.8Z" /></svg>
    <div className="item-reference-intro">
      <div className="item-reference-art">
        {item.image ? <img src={item.image} alt={item.title} /> : <span role="img" aria-label={t('Изображение предмета не добавлено')}>
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17 48 45 7l9-3-1 10-29 41M12 42l16 13M10 56l7-8 7 7-7 7z" /></svg>
        </span>}
      </div>
      <div className="item-reference-facts">
        <h2>{item.title}</h2>
        {item.rarity && <p className="item-reference-rarity">{t(item.rarity)} {t('предмет')}</p>}
        <dl className="item-reference-metadata">
          <div><dt>{t('Тип')}:</dt><dd>{item.type ? t(item.type) : '—'}</dd></div>
          <div><dt>{t('Материал')}:</dt><dd>{item.material ? t(item.material) : '—'}</dd></div>
          <div><dt>{t('Вес')}:</dt><dd>{item.massKg === undefined ? '—' : `${new Intl.NumberFormat().format(item.massKg)} ${t('кг')}`}</dd></div>
          <div><dt>{t('Требуемый навык')}:</dt><dd>{item.requiredSkill || t('Не требуется')}</dd></div>
        </dl>
        {item.damageFormula && <ItemDamage key={JSON.stringify([item.id, item.damageFormula, ownerScores])} formula={item.damageFormula} ownerScores={ownerScores} />}
      </div>
    </div>
    {item.summary && <p className="item-reference-flavor"><WikiText text={item.summary} /></p>}
    {item.body && <section className="item-reference-properties"><h3>{t('Свойства и история')}</h3><p><WikiText text={item.body} /></p></section>}
    <p className="item-reference-owner">{t('Владелец')}: {owner ? <a href={`#characters?character=${encodeURIComponent(owner.id)}`}>{[owner.name, owner.surname].filter(Boolean).join(' ')}</a> : <span>{t('Не указан')}</span>}</p>
    <EntryStatusLabel entry={item} />
    <EntryGallery key={item.id} entry={item} />
    <button type="button" aria-label={t('Редактировать')} title={t('Редактировать')} onClick={edit}><EditIcon /></button>
    <button type="button" aria-label={t('Удалить запись')} title={t('Удалить запись')} onClick={remove}><TrashIcon /></button>
  </article>
}
