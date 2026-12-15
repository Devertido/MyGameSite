import { atlasCardTypes, cardTypeName, isAtlasCardType, type AtlasCard, type AtlasCardType } from '../domain/atlasCards'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'

export function AtlasHomeCatalog({ cards, type, query, onType, onQuery, onOpen }: {
  cards: AtlasCard[]; type: AtlasCardType | ''; query: string
  onType: (type: AtlasCardType | '') => void; onQuery: (query: string) => void; onOpen: (id: string) => void
}) {
  const search = query.trim().toLocaleLowerCase()
  const visible = cards.filter(card => (!type || card.type === type) && card.title.toLocaleLowerCase().includes(search))
    .sort((left, right) => left.title.localeCompare(right.title, undefined, { sensitivity: 'base', numeric: true }))
  return <section className="atlas-card-page atlas-home-catalog" aria-label={t('Справочник')}>
    <div className="atlas-home-catalog-controls">
      <label>{t('Поиск по названию')}<input type="search" value={query} onChange={event => onQuery(event.currentTarget.value)} /></label>
      <label>{t('Вид карточки')}<select value={type} onChange={event => {
        const value = event.currentTarget.value
        onType(isAtlasCardType(value) ? value : '')
      }}>
        <option value="">{t('Все карточки')}</option>
        {atlasCardTypes.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
      </select></label>
      <button type="button" popoverTarget="atlas-home-card-types">{t('Создать карточку')}</button>
    </div>
    <table className="atlas-home-catalog-list">
      <thead><tr><th scope="col">{t('Название')}</th><th scope="col">{t('Вид карточки')}</th></tr></thead>
      <tbody>{visible.map(card => <tr key={card.id}><td>
        <button type="button" onClick={() => onOpen(card.id)}>
          <StudyIcon name={card.type === 'character' ? 'person' : 'card'} />
          <span>{card.title}</span>
        </button>
      </td><td><small>{t(cardTypeName(card.type))}</small></td></tr>)}
      {visible.length === 0 && <tr><td colSpan={2}>{t('Нет записей.')}</td></tr>}</tbody>
    </table>
  </section>
}
