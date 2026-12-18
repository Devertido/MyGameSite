import { useLayoutEffect, useRef, useState } from 'react'
import type { MapSize } from '../domain/cartographer'
import { labelSize, labelStyles, type LabelEdit, type LabelLayer, type LabelState, type MapLabel } from '../domain/mapLabels'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './MapNames.css'

export function VisibilityIcon({ visible }: { visible: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d={visible ? 'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0' : 'M3 3l18 18M5 8l-3 4q6 9 15 6M9 5q7-2 13 7l-2 3'} />
  </svg>
}

export function NameLayers({ state, current, select, commit }: {
  state: LabelState; current?: string; select: (key: string) => void; commit: (edit: LabelEdit) => boolean
}) {
  const [editing, setEditing] = useState<LabelLayer>()
  const create = () => setEditing({ kind: 'labelLayer', key: crypto.randomUUID(), name: '', visible: true })
  const existing = editing && state.layers.has(editing.key)
  const layers = [...state.layers.values()].reverse()
  const counts = new Map<string, number>()
  for (const label of state.labels.values()) counts.set(label.layer, (counts.get(label.layer) ?? 0) + 1)
  const duplicate = editing && layers.some(layer => layer.key !== editing.key &&
    layer.name.toLowerCase() === editing.name.trim().toLowerCase())
  return <section className="map-names" aria-label={t('Слои названий')}>
    <div className="cartographer-options-title">
      <h3>{t('Слои названий')}</h3>
      <button type="button" aria-label={t('Добавить слой названий')} title={t('Добавить слой названий')}
        disabled={!!editing} onClick={create}>
        <StudyIcon name="plus" />
      </button>
    </div>
    {editing ? <form className="map-name-fields" onSubmit={event => {
      event.preventDefault()
      if (!duplicate && editing.name.trim() && commit({ ...editing, name: editing.name.trim() })) {
        setEditing(undefined)
        if (!existing) select(editing.key)
      }
    }} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); setEditing(undefined) }
    }}>
      <label>{t('Название слоя')}
        <input autoFocus required maxLength={60} value={editing.name}
          onChange={event => setEditing({ ...editing, name: event.target.value })} />
      </label>
      {duplicate && <small role="alert">{t('Слой с таким названием уже есть.')}</small>}
      <div className="map-name-actions">
        {existing && <button type="button" title={t('Удалить слой')} aria-label={t('Удалить слой')}
          onClick={() => {
            if (confirm(t('Удалить слой вместе со всеми его подписями?')) &&
              commit({ kind: 'removeLabelLayer', key: editing.key })) setEditing(undefined)
          }}><StudyIcon name="trash" /></button>}
        <button type="button" onClick={() => setEditing(undefined)}>{t('Отмена')}</button>
        <button type="submit" disabled={!editing.name.trim() || !!duplicate}>{t(existing ? 'Сохранить' : 'Создать слой')}</button>
      </div>
    </form> : <div className="map-name-list">
      {layers.map(layer => {
        const name = layer.name
        const toggle = t(layer.visible ? 'Скрыть слой' : 'Показать слой') + ' ' + name
        const rename = t('Изменить слой') + ' ' + name
        return <div key={layer.key} data-active={current === layer.key} data-visible={layer.visible}>
          <button type="button" title={toggle} aria-label={toggle}
            onClick={() => commit({ ...layer, visible: !layer.visible })}>
            <VisibilityIcon visible={layer.visible} />
          </button>
          <button type="button" title={name} aria-label={t('Выбрать слой') + ' ' + name} aria-current={current === layer.key}
            onClick={() => { if (layer.visible || commit({ ...layer, visible: true })) select(layer.key) }}>
            <span>{name}</span><small>{counts.get(layer.key) ?? 0}</small>
          </button>
          <button type="button" title={rename} aria-label={rename} onClick={() => setEditing(layer)}>
            <StudyIcon name="pencil" />
          </button>
        </div>
      })}
      {!layers.length && <button type="button" onClick={create}>{t('Создать слой')}</button>}
    </div>}
  </section>
}

export function LabelEditor({ state, draft, map, change, commit, close, error, canBind, toggleBinding }: {
  state: LabelState; draft: MapLabel; map: MapSize; change: (draft: MapLabel) => void
  canBind: boolean; toggleBinding: (draft: MapLabel) => void
  commit: (edit: LabelEdit) => boolean; close: () => void; error: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const existing = state.labels.has(draft.key)
  const offsetLimit = Math.min(2048, Math.max(draft.size * 2, Math.abs(draft.river?.offset ?? 0)))
  const title = t(existing ? 'Изменить подпись' : 'Новая подпись')
  useLayoutEffect(() => {
    const modal = dialog.current!
    modal.show()
    modal.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.select()
    return () => modal.close()
  }, [])
  return <dialog ref={dialog} className="map-label-editor" aria-label={title}
    data-side={draft.x > map.width / 2 ? 'left' : 'right'}
    onCancel={event => { event.preventDefault(); close() }} onKeyDown={event => {
      event.stopPropagation()
      if (event.key === 'Escape') close()
    }}>
    <form className="map-name-fields" onSubmit={event => {
      event.preventDefault()
      if (draft.name.trim() && commit({ ...draft, name: draft.name.trim() })) close()
    }}>
      <h3>{title}</h3>
      <label>{t('Название')}
        {draft.style === 'sea' ? <textarea required rows={3} maxLength={120} value={draft.name}
          onChange={event => change({ ...draft, name: event.target.value })} /> :
          <input required maxLength={120} value={draft.name} autoComplete="off"
            onChange={event => change({ ...draft, name: event.target.value })} />}
      </label>
      <label>{t('Слой названий')}
        <select value={draft.layer} onChange={event => change({ ...draft, layer: event.target.value })}>
          {[...state.layers.values()].filter(layer => layer.visible).map(layer =>
            <option key={layer.key} value={layer.key}>{layer.name}</option>)}
        </select>
      </label>
      <label>{t('Стиль подписи')}
        <select value={draft.style} onChange={event => {
          const style = event.target.value as MapLabel['style']
          change({ ...draft, style, size: labelSize(map, style), river: undefined, name: draft.name.replace(/\r?\n/g, ' ') })
        }}>
          {labelStyles.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
        </select>
      </label>
      <label>{t('Размер текста')}<output>{draft.size} {t('пкс')}</output>
        <input type="range" aria-label={t('Размер текста')} value={draft.size} min={4}
          max={Math.min(1024, Math.round(Math.min(map.width, map.height) * .12))}
          onChange={event => change({ ...draft, size: event.target.valueAsNumber })} />
      </label>
      {draft.style === 'river' && canBind && <label className="map-river-bind">
        <input type="checkbox" checked={!!draft.river} onChange={() => toggleBinding(draft)} />
        {t('Привязать к реке')}
      </label>}
      {draft.river ? <>
        <label>{t('Положение на реке')}<output>{Math.round(draft.river.at * 100)}%</output>
          <input type="range" aria-label={t('Положение на реке')} min={0} max={100} step={.1} value={draft.river.at * 100}
            onChange={event => change({ ...draft, river: { ...draft.river!, at: event.target.valueAsNumber / 100 } })} />
        </label>
        <label>{t('Отступ от русла')}<output>{draft.river.offset} {t('пкс')}</output>
          <input type="range" aria-label={t('Отступ от русла')} min={-offsetLimit} max={offsetLimit} value={draft.river.offset}
            onChange={event => change({ ...draft, river: { ...draft.river!, offset: event.target.valueAsNumber } })} />
        </label>
      </> : <label>{t('Наклон')}<output>{draft.rotation}°</output>
        <input type="range" aria-label={t('Наклон')} min={-90} max={90} value={draft.rotation}
          onChange={event => change({ ...draft, rotation: event.target.valueAsNumber })} />
      </label>}
      <span>{t('Перетащите подпись на карте, чтобы изменить её положение.')}</span>
      {error && <small role="alert">{t(error)}</small>}
      <div className="map-name-actions">
        {existing && <button type="button" title={t('Удалить подпись')} aria-label={t('Удалить подпись')}
          onClick={() => { if (commit({ kind: 'removeLabel', key: draft.key })) close() }}><StudyIcon name="trash" /></button>}
        <button type="button" onClick={close}>{t('Отмена')}</button>
        <button type="submit" disabled={!draft.name.trim()}>{t('Сохранить')}</button>
      </div>
    </form>
  </dialog>
}
