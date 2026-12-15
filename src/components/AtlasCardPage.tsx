import { Fragment, useState } from 'react'
import { cardMentions, cardTypeName, type AtlasCard } from '../domain/atlasCards'
import { referenceHref } from '../domain/atlasRoute'
import { cardSections, findLinkedCard, type MiniCardPreview } from '../domain/referenceCards'
import { WikiCardPreview } from './WikiCardPreview'
import { t } from '../i18n'
import './AtlasCardPage.css'

function CardMention({ label, card, onOpen }: { label: string; card: AtlasCard; onOpen: (id: string) => void }) {
  return <span className="atlas-card-mention">
    <button type="button" data-card-preview={card.id} onClick={() => onOpen(card.id)}>{label}</button>
  </span>
}

export function AtlasCardPage({ card, cards, onSave, onOpen }: {
  card: AtlasCard; cards: (AtlasCard & MiniCardPreview)[]
  onSave: (card: AtlasCard) => void; onOpen: (id: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  function save(next: AtlasCard) {
    try { onSave(next); setEditing(false); setError('') }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Не удалось сохранить карточку.') }
  }
  function linkedText(text: string) {
    return cardMentions(text, cards.filter(item => item.id !== card.id)).map((part, index) => part.card
      ? <CardMention key={index} label={part.text} card={part.card} onOpen={onOpen} />
      : <Fragment key={index}>{part.text}</Fragment>)
  }
  const embedded = card.embeds.map(id => findLinkedCard(cards, id))
  const candidates = cards.filter(item => item.id !== card.id && !embedded.includes(item))

  const previews = new Map(cards.map(item => [item.id, { ...item, summary: item.summary || t(cardTypeName(item.type)) }]))
  return <article className="atlas-card-page" aria-label={card.title || t('Создать карточку')}>
    <WikiCardPreview previews={previews}>
    {editing ? <form className="atlas-card-form" onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      save({ ...card, title: String(data.get('title') ?? ''), summary: String(data.get('summary') ?? '').trim(),
        body: String(data.get('body') ?? '') })
    }}>
      <label>{t('Название')}<input name="title" required maxLength={120} defaultValue={card.title} autoFocus /></label>
      <label>{t('Краткая информация')}<textarea name="summary" maxLength={400} rows={2} defaultValue={card.summary} /></label>
      <label>{t('Текст страницы')}<textarea name="body" rows={7} defaultValue={card.body} /></label>
      <div className="atlas-card-actions">
        <button type="submit" className="atlas-card-primary">{t('Сохранить')}</button>
        <button type="button" onClick={() => setEditing(false)}>{t('Отмена')}</button>
      </div>
    </form> : <>
      {card.summary && <p className="atlas-card-summary">{linkedText(card.summary)}</p>}
      {card.body && <div className="atlas-card-body">{linkedText(card.body)}</div>}
      {card.embeds.length > 0 && <section className="atlas-card-embeds" aria-label={t('Вставленные карточки')}>
        {card.embeds.flatMap(id => {
          const item = findLinkedCard(cards, id)
          if (!item) return []
          return <button key={id} type="button" className="atlas-compact-card" onClick={() => onOpen(item.id)}>
            <small>{t(cardTypeName(item.type))}</small><strong>{item.title}</strong>
            {item.summary && <span>{item.summary}</span>}
          </button>
        })}
      </section>}
      <div className="atlas-card-actions">
        <button type="button" onClick={() => setEditing(true)}>{t('Изменить')}</button>
        <a href={referenceHref(cardSections[card.type])} target="_blank" rel="noopener">{t('Открыть раздел в Кабинете')}</a>
        {candidates.length > 0 && <form onSubmit={event => {
          event.preventDefault()
          const id = String(new FormData(event.currentTarget).get('card') ?? '')
          if (candidates.some(item => item.id === id)) save({ ...card, embeds: [...card.embeds, id] })
        }}>
          <select name="card" aria-label={t('Выберите карточку')} required defaultValue="">
            <option value="" disabled>{t('Выберите карточку')}</option>
            {candidates.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          <button type="submit">{t('Вставить карточку')}</button>
        </form>}
      </div>
    </>}
    {error && <p className="atlas-card-error" role="alert">{t(error)}</p>}
    </WikiCardPreview>
  </article>
}
