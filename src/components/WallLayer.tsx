import { memo, useEffect, useRef, useState } from 'react'
import type { Point, WallView } from '../domain/wall'
import { wallCardWidth, type WallObject } from '../domain/wallObjects'
import type { TimelineCharacter } from '../domain/timeline'
import type { MiniCardPreview } from '../domain/referenceCards'
import { ClassIcon } from './ClassIcon'
import { t } from '../i18n'

export type Note = Extract<WallObject, { kind: 'note' }>
export type Ruler = { start: Point; end: Point }
export type WallCharacterLookup = (worldId: string, id: string) => TimelineCharacter | undefined
export type WallCardLookup = (key: string) => MiniCardPreview | undefined

const Shape = memo(function Shape({ item, selected, findCharacter, findCard, onRemove }: {
  item: WallObject; selected: boolean; findCharacter?: WallCharacterLookup; findCard?: WallCardLookup; onRemove?: (id: string) => void
}) {
  const placement = 'translate(' + item.x + ' ' + -item.y + ')'
  const remove = onRemove && (item.kind === 'character' || item.kind === 'link') &&
    <button className="wall-card-remove" type="button" aria-label={t('Удалить карточку со стены')}
      title={t('Удалить карточку со стены')} onPointerDown={event => event.stopPropagation()}
      onClick={() => onRemove(item.id)}>×</button>
  if (item.kind === 'note') {
    return <foreignObject data-wall-id={item.id} transform={placement} width="210" height="142">
      <div className="wall-note" data-selected={selected} title={item.text}>{item.text}</div>
    </foreignObject>
  }
  if (item.kind === 'character' || item.kind === 'link') {
    const width = item.width ?? wallCardWidth
    const character = item.kind === 'character' ? findCharacter?.(item.character.worldId, item.character.id) : undefined
    const linked = item.kind === 'link' ? findCard?.(item.link.key) : undefined
    const mini = Boolean(character || linked)
    const name = character ? [character.name, character.surname].filter(Boolean).join(' ')
      : item.kind === 'character' ? item.character.name : linked?.title ?? item.link.name
    const facts: MiniCardPreview['facts'] = character ? [
      ['Пол', character.sex || '—'], ['Уровень', character.level ?? '—'],
      ['Класс', character.characterClass || '—'], ['Раса', character.race || '—'],
    ] : linked?.facts?.filter(([, value]) => value != null && value !== '') ?? []
    const image = character?.portrait || linked?.image
    const summary = linked?.summary ?? (item.kind === 'link' ? item.link.summary : '')
    const height = mini ? Math.max(112, width * 1.4) : item.kind === 'link' ? 96 : Math.max(32, width * 74 / wallCardWidth)
    const title = [name, ...facts.map(([label, value]) => t(label) + ': ' + (typeof value === 'string' ? t(value) : value)), summary].filter(Boolean).join('\n')
    return <foreignObject data-wall-id={item.id} transform={placement} width={width} height={height}>
      <div className={`wall-character-card${item.kind === 'link' && !mini ? ' wall-link-card' : ''}`}
        data-selected={selected} data-compact={width < 120} data-facts={mini} title={title}>
        {mini && <strong>{name}</strong>}
        {(mini || item.kind === 'character') && <div className="wall-character-avatar" aria-hidden="true">
          {linked?.classIcon ? <ClassIcon id={linked.classIcon} /> : <span>{name[0]?.toLocaleUpperCase()}</span>}
          {image && <img key={image} src={image} alt="" draggable={false}
            onError={event => { event.currentTarget.hidden = true }} />}
        </div>}
        {remove}
        {!mini && <strong>{name}</strong>}
        {facts.length > 0 && <dl>{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>
          {typeof value === 'string' ? t(value) : value}
        </dd></div>)}</dl>}
        {facts.length === 0 && summary && <p className="wall-card-summary">{summary}</p>}
        {selected && <i className="wall-card-resize" data-wall-card-resize aria-hidden="true" />}
      </div>
    </foreignObject>
  }

  const [a, b] = item.points
  const path = item.kind === 'rect'
    ? 'M' + a.x + ' ' + -a.y + 'H' + b.x + 'V' + -b.y + 'H' + a.x + 'Z'
    : 'M' + item.points.map(point => point.x + ' ' + -point.y).join(' ') + (b ? '' : 'l0 0')
  return <g data-wall-id={item.id} transform={placement} stroke={selected ? '#ffdb90' : '#a5b8ff'}
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" fill="none">
    <path d={path} stroke="transparent" vectorEffect="non-scaling-stroke" strokeWidth="14" />
    <path d={path} fill={item.kind === 'rect' ? '#a5b8ff12' : 'none'} />
    {item.kind === 'arrow' && <path d="M-12 -6 0 0 -12 6"
      transform={'translate(' + b.x + ' ' + -b.y + ') rotate(' + Math.atan2(a.y - b.y, b.x - a.x) * 180 / Math.PI + ')'} />}
  </g>
})

type LayerProps = {
  view: WallView
  center: Point
  objects: WallObject[]
  draft: WallObject | null
  selected: string | null
  ruler: Ruler | null
  findCharacter?: WallCharacterLookup
  findCard?: WallCardLookup
  onRemove?: (id: string) => void
}

export const WallLayer = memo(function WallLayer({ view, center, objects, draft, selected, ruler, findCharacter, findCard, onRemove }: LayerProps) {
  const x = center.x - view.x * view.zoom
  const y = center.y + view.y * view.zoom
  return <svg className="wall-layer" width="100%" height="100%">
    <g transform={'translate(' + x + ' ' + y + ') scale(' + view.zoom + ')'}>
      {objects.map(item => item.id === draft?.id ? null :
        <Shape key={item.id} item={item} selected={selected === item.id} findCharacter={findCharacter} findCard={findCard} onRemove={onRemove} />)}
      {draft && <Shape item={draft} selected findCharacter={findCharacter} findCard={findCard} />}
    </g>
    {ruler && <g className="wall-ruler">
      <line x1={x + ruler.start.x * view.zoom} y1={y - ruler.start.y * view.zoom}
        x2={x + ruler.end.x * view.zoom} y2={y - ruler.end.y * view.zoom} />
      <text textAnchor="middle" x={x + (ruler.start.x + ruler.end.x) * view.zoom / 2}
        y={y - (ruler.start.y + ruler.end.y) * view.zoom / 2 - 10}>
        {Number(Math.hypot(ruler.end.x - ruler.start.x, ruler.end.y - ruler.start.y).toFixed(2))}
      </text>
    </g>}
  </svg>
})

export function NoteEditor({ note, error, onSave, onCancel }: {
  note: Note; error: string; onSave: (value: Note) => void; onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState(note.text)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="wall-editor" aria-label={t('Заметка')} onCancel={onCancel}>
    <form onSubmit={event => {
      event.preventDefault()
      if (text.trim()) onSave({ ...note, text })
    }}>
      <label>{t('Заметка')}
        <textarea autoFocus rows={6} value={text} onChange={event => setText(event.target.value)} />
      </label>
      {error && <p role="alert">{t(error)}</p>}
      <footer>
        <button type="button" onClick={onCancel}>{t('Отмена')}</button>
        <button type="submit" disabled={!text.trim()}>{t('Сохранить')}</button>
      </footer>
    </form>
  </dialog>
}
