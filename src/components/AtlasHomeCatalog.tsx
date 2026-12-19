import { atlasCardTypes, cardTypeName, isAtlasCardType, type AtlasCard, type AtlasCardType } from '../domain/atlasCards'
import { useRef, useState } from 'react'
import { findLinkedCard, type MiniCardPreview } from '../domain/referenceCards'
import { prepareImage } from './prepareImage'
import { CatalogSilhouette } from './CatalogSilhouette'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { BannerImage } from './BannerImage'
import './AtlasCatalog.css'

const artwork = {
  character: 'person', ability: 'spark', item: 'gem', product: 'gem', spell: 'book', location: 'castle',
  creature: 'paw', culture: 'temple', faith: 'spark', class: 'compass', surname: 'tree', race: 'person',
  event: 'calendar', organization: 'flag', background: 'scroll',
} as const

function cover(card: AtlasCard & MiniCardPreview) {
  if (card.banner) return <BannerImage className="catalog-art" banner={card.banner} alt="" />
  if (card.image) return <img className="catalog-art" data-power={card.type === 'ability' || card.type === 'spell'}
    src={card.image} alt="" loading="lazy" />
  return <CatalogSilhouette type={card.type} />
}

type View = 'grid' | 'list'
export function AtlasHomeCatalog({ cards, type, query, onType, onQuery, onOpen, view, onView, covers, onCover }: {
  covers?: { key: string; image: string }[]; onCover: (id: string, image?: string) => void
  cards: (AtlasCard & MiniCardPreview)[]; type: AtlasCardType | ''; query: string
  view: View; onView: (view: View) => void
  onType: (type: AtlasCardType | '') => void; onQuery: (query: string) => void; onOpen: (id: string) => void
}) {
  const search = query.trim().toLocaleLowerCase()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const images = new Map(covers?.map(({ key, image }) => [findLinkedCard(cards, key)?.id ?? key, image]))
  async function change(id: string, file?: File) {
    try { onCover(id, file && await prepareImage(file, true)); setError('') }
    catch (e) { setError(e instanceof Error ? e.message : t('Не удалось обработать изображение.')) }
  }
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
    <input hidden ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
      const file = e.target.files?.[0], id = e.target.dataset.card
      if (file && id) void change(id, file)
      e.target.value = ''
    }} />
    {error && <p role="alert">{error}</p>}
    {view === 'grid' ? <div className="catalog-grid">
      {visible.map(card => <div className="catalog-entry" key={card.id}>
        <button type="button" onClick={() => onOpen(card.id)}>
        {images.has(card.id) ? <img className="catalog-art" src={images.get(card.id)} alt="" loading="lazy" /> : cover(card)}
        <span className="catalog-info"><StudyIcon name={artwork[card.type]} />
          <span><strong>{card.title}</strong><small>{t(cardTypeName(card.type))}</small></span>
        </span>
        </button>
        <div className="catalog-cover-tools">
          <button type="button" title={t('Выбрать обложку')} aria-label={t('Выбрать обложку') + ' · ' + card.title}
            onClick={() => { input.current!.dataset.card = card.id; input.current!.click() }}><StudyIcon name="pencil" /></button>
          {images.has(card.id) && <button type="button" title={t('Убрать обложку')} aria-label={t('Убрать обложку') + ' · ' + card.title}
            onClick={() => void change(card.id)}><StudyIcon name="trash" /></button>}
        </div>
      </div>)}
    </div> : <table className="atlas-home-catalog-list">
      <thead><tr><th scope="col">{t('Название')}</th><th scope="col">{t('Вид карточки')}</th></tr></thead>
      <tbody>{visible.map(card => <tr key={card.id}><td>
        <button type="button" onClick={() => onOpen(card.id)}>
          {card.image && (card.type === 'ability' || card.type === 'spell')
            ? <img className="power-list-icon" src={card.image} alt="" />
            : <StudyIcon name={artwork[card.type]} />}<span>{card.title}</span>
        </button>
      </td><td><small>{t(cardTypeName(card.type))}</small></td></tr>)}</tbody>
    </table>}
    {!visible.length && <p role="status">{t(cards.length ? 'Нет записей.' : 'Создайте первую карточку, чтобы добавить её в справочник.')}</p>}
  </section>
}
