import { Fragment, useId, useState } from 'react'
import { goodsFields, type Trade } from '../domain/trade'
import type { Timeline } from '../domain/timeline'
import { previousNames } from '../domain/referenceCards'
import { EntryLink } from './WikiText'
import { t } from '../i18n'
import './TradeGoods.css'

function GoodsField({ field, label, initial, list }: {
  field: keyof Trade; label: string; initial?: string[]; list: string
}) {
  const [items, setItems] = useState(initial ?? [])
  const [text, setText] = useState('')
  function add() {
    const values = text.split(/[,;\n]/).map(s => s.trim()).filter(Boolean)
    setItems([...new Set([...items, ...values])])
    setText('')
  }
  return <div className="trade-field">
    <label>{t(label)}
      <input type="text" name={field} list={list} placeholder={t('Товар или список через запятую')}
        value={text} onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
    </label>
    <button type="button" disabled={!text.trim()} aria-label={t('Добавить товар') + ' · ' + t(label)} onClick={add}>+</button>
    {!!items.length && <div>{items.map(item => <span key={item}>
      <input type="hidden" name={field} value={item} />{item}
      <button type="button" aria-label={t('Убрать товар') + ' · ' + item} onClick={() => setItems(items.filter(s => s !== item))}>×</button>
    </span>)}</div>}
  </div>
}

type Product = { id: string; title: string; aliases: string[] }

function productIndex(timeline?: Timeline, products?: Product[]) {
  const index = new Map<string, Product>()
  const cards = products ?? timeline?.goods?.map(({ id, title }) => ({
    id, title, aliases: previousNames(timeline, 'goods', id),
  })) ?? []
  for (const card of cards) for (const alias of card.aliases) index.set(alias.toLocaleLowerCase('ru'), card)
  for (const card of cards) index.set(card.title.toLocaleLowerCase('ru'), card)
  return index
}

export function TradeFields({ initial, options, timeline }: { initial?: Trade; options?: string[]; timeline?: Timeline }) {
  const list = useId()
  const products = productIndex(timeline)
  const names = options ?? [...(timeline?.goods ?? []), ...(timeline?.items ?? [])].map(item => item.title)
  return <fieldset className="trade-fields"><legend>{t('Товары')}</legend>
    <datalist id={list}>{[...new Set(names)].map(value => <option key={value} value={value} />)}</datalist>
    {goodsFields.map(([key, label]) => <GoodsField key={key} field={key} label={label} list={list}
      initial={initial?.[key].map(name => products.get(name.toLocaleLowerCase('ru'))?.title ?? name)} />)}
  </fieldset>
}

export function TradeSummary({ trade, timeline, products, onOpen }: {
  trade?: Trade; timeline?: Timeline; products?: Product[]; onOpen?: (id: string) => void
}) {
  if (!trade) return null
  const index = productIndex(timeline, products)
  return <div className="trade-summary">{goodsFields.map(([key, label]) => trade[key].length > 0 &&
    <p key={key}><strong>{t(label)}</strong> · {trade[key].map((name, i) => {
      const card = index.get(name.toLocaleLowerCase('ru'))
      return <Fragment key={name}>{i ? ', ' : ''}{!card ? name : onOpen
        ? <button type="button" onClick={() => onOpen(card.id)}>{card.title}</button>
        : <EntryLink href={'#lore?section=goods&entry=' + encodeURIComponent(card.id)}>{card.title}</EntryLink>}</Fragment>
    })}</p>)}</div>
}
