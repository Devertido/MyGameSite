import { atlasCardTypes, cardTypeName, isAtlasCardType, type AtlasCard, type AtlasCardType } from '../domain/atlasCards'
import type { MiniCardPreview } from '../domain/referenceCards'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { BannerImage } from './BannerImage'
import './AtlasCatalog.css'

const artwork = {
  character: ['person', 0], ability: ['spark', 8], item: ['gem', 5], spell: ['book', 4], location: ['castle', 1],
  creature: ['paw', 6], culture: ['temple', 10], class: ['compass', 9], surname: ['tree', 11],
  race: ['person', 2],
  event: ['calendar', 7], organization: ['flag', 3], background: ['scroll', 4],
} as const

function cover(card: AtlasCard & MiniCardPreview) {
  if (card.banner) return <BannerImage className="catalog-art" banner={card.banner} alt="" />
  if (card.image) return <img className="catalog-art" data-power={card.type === 'ability' || card.type === 'spell'}
    src={card.image} alt="" loading="lazy" />
  let index: number = artwork[card.type][1]
  if (card.type === 'location' && /лес|чащ|рощ|бор|дубрав/i.test(card.title)) index = 2
  if (card.type === 'item' && /книг|том|свиток|гримуар/i.test(card.title)) index = 4
  return <span className="catalog-art" aria-hidden="true"
    style={{ backgroundPosition: (index % 4 * 100 / 3) + '% ' + Math.floor(index / 4) * 50 + '%' }} />
}

type View = 'grid' | 'list'
export function AtlasHomeCatalog({ cards, type, query, onType, onQuery, onOpen, view, onView }: {
  cards: (AtlasCard & MiniCardPreview)[]; type: AtlasCardType | ''; query: string
  view: View; onView: (view: View) => void
  onType: (type: AtlasCardType | '') => void; onQuery: (query: string) => void; onOpen: (id: string) => void
}) {
  const search = query.trim().toLocaleLowerCase()
  const visible = cards.filter(card => (!type || card.type === type) && card.title.toLocaleLowerCase().includes(search))
    .sort((left, right) => left.title.localeCompare(right.title, undefined, { sensitivity: 'base', numeric: true }))
  return <section className="atlas-card-page atlas-home-catalog" aria-label={t('Справочник')}>
    <div className="catalog-heading">
      <h2><StudyIcon name="spark" />{t('Справочник')}</h2>
      <button type="button" title={t(view === 'grid' ? 'Показать списком' : 'Показать галерею')}
        aria-label={t(view === 'grid' ? 'Показать списком' : 'Показать галерею')}
        onClick={() => onView(view === 'grid' ? 'list' : 'grid')}><StudyIcon name={view === 'grid' ? 'list' : 'grid'} /></button>
    </div>
    <div className="catalog-filters">
      <label><StudyIcon name="search" /><input type="search" aria-label={t('Поиск по названию')} placeholder={t('Поиск по названию')}
        value={query} onChange={event => onQuery(event.currentTarget.value)} /></label>
      <label><StudyIcon name="grid" /><select aria-label={t('Вид карточки')} value={type} onChange={event => {
        const value = event.currentTarget.value
        onType(isAtlasCardType(value) ? value : '')
      }}>
        <option value="">{t(type ? 'Все карточки' : 'Вид карточки')}</option>
        {atlasCardTypes.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
      </select></label>
      <button type="button" popoverTarget="atlas-home-card-types" aria-label={t('Создать карточку')}><StudyIcon name="plus" />{t('Создать')}</button>
    </div>
    {view === 'grid' ? <div className="catalog-grid">
      {visible.map(card => <button key={card.id} type="button" onClick={() => onOpen(card.id)}>
        {cover(card)}
        <span className="catalog-info"><StudyIcon name={artwork[card.type][0]} />
          <span><strong>{card.title}</strong><small>{t(cardTypeName(card.type))}</small></span>
        </span>
      </button>)}
    </div> : <table className="atlas-home-catalog-list">
      <thead><tr><th scope="col">{t('Название')}</th><th scope="col">{t('Вид карточки')}</th></tr></thead>
      <tbody>{visible.map(card => <tr key={card.id}><td>
        <button type="button" onClick={() => onOpen(card.id)}>
          {card.image && (card.type === 'ability' || card.type === 'spell')
            ? <img className="power-list-icon" src={card.image} alt="" />
            : <StudyIcon name={artwork[card.type][0]} />}<span>{card.title}</span>
        </button>
      </td><td><small>{t(cardTypeName(card.type))}</small></td></tr>)}</tbody>
    </table>}
    {!visible.length && <p role="status">{t(cards.length ? 'Нет записей.' : 'Создайте первую карточку, чтобы добавить её в справочник.')}</p>}
  </section>
}
