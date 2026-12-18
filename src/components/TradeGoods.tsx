import { useId, useState } from 'react'
import { goodsFields, type Trade } from '../domain/trade'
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

export function TradeFields({ initial, options }: { initial?: Trade; options?: string[] }) {
  const list = useId()
  return <fieldset className="trade-fields"><legend>{t('Товары')}</legend>
    <datalist id={list}>{[...new Set(options)].map(value => <option key={value} value={value} />)}</datalist>
    {goodsFields.map(([key, label]) => <GoodsField key={key} field={key} label={label} list={list} initial={initial?.[key]} />)}
  </fieldset>
}

export function TradeSummary({ trade }: { trade?: Trade }) {
  return trade && <div className="trade-summary">{goodsFields.map(([key, label]) => trade[key].length > 0 &&
    <p key={key}><strong>{t(label)}</strong> · {trade[key].join(', ')}</p>)}</div>
}
