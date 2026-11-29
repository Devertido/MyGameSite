import { useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react'
import { deskSize, moveDeskCard, removeDeskCard, noteStyles, type DeskCard, type Study } from '../domain/study'
import { NoteStylePicker } from './NoteStylePicker'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { CreationDialog } from './CreationDialog'
import { prepareImage } from './prepareImage'
import { studyImage } from '../studyAssets'
import { t } from '../i18n'
import '../AtlasDesk.css'

const deskGlyphs = {
  plus: 'M12 4v16M4 12h16',
  link: 'm9 15 6-6m-5-4 2-2a5 5 0 0 1 7 7l-3 3m-2 6-2 2a5 5 0 0 1-7-7l3-3',
  select: 'm4 3 16 9-7 2-3 7L4 3Zm9 11 5 5',
  hand: 'M8 11V5a2 2 0 0 1 4 0v7-9a2 2 0 0 1 4 0v9-7a2 2 0 0 1 4 0v9c0 5-3 8-7 8-3 0-5-2-7-5l-4-6a2 2 0 0 1 3-2l3 3Z',
  note: 'M4 3h16v13l-5 5H4V3Zm11 18v-5h5M8 8h8m-8 4h6',
  image: 'M3 3h18v18H3zM3 17l5-6 4 4 4-6 5 8M10 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  trash: 'M4 6h16M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  undo: 'M3 10h9a6 6 0 0 1 0 12M3 10l5-5m-5 5 5 5',
  download: 'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  reset: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M3 3l5 5M21 3l-5 5M3 21l5-5m8 0 5 5',
} as const

function DeskGlyph({ name }: { name: keyof typeof deskGlyphs }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={deskGlyphs[name]} /></svg>
}

const cardImage = (image: string) => image.startsWith('data:') ? image : studyImage(image)
type Drag = { id: string; startX: number; startY: number; card: DeskCard; current: DeskCard }
export function StudyDesk({ study, onChange }: { study: Study; onChange: (next: Study) => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(study.cards[0]?.id ?? null)
  const [mode, setMode] = useState<'select' | 'pan' | 'link'>('select')
  const [linkStart, setLinkStart] = useState<string | null>(null)
  const [linkPair, setLinkPair] = useState<[string, string] | null>(null)
  const [creating, setCreating] = useState(false)
  const [image, setImage] = useState<string | undefined>()
  const [imageBusy, setImageBusy] = useState(false)
  const [error, setError] = useState('')
  const [zoom, setZoom] = useState(0.8)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const panRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const undoRef = useRef<Study[]>([])
  const [undoCount, setUndoCount] = useState(0)
  const cards = study.cards.map(card => card.id === drag?.id ? drag.current : card)
  const selected = cards.find(card => card.id === selectedId)
  function change(next: Study) {
    undoRef.current = [...undoRef.current.slice(-19), study]
    setUndoCount(undoRef.current.length)
    onChange(next)
  }
  function undo() {
    const previous = undoRef.current.pop()
    if (previous) { onChange(previous); setUndoCount(undoRef.current.length) }
  }
  function beginCard(event: PointerEvent<HTMLElement>, card: DeskCard) {
    if (event.button !== 0) return
    if (mode === 'pan') return
    event.stopPropagation()
    setSelectedId(card.id)
    if (mode === 'link') {
      if (!linkStart) setLinkStart(card.id)
      else if (linkStart !== card.id) { setLinkPair([linkStart, card.id]); setLinkStart(null) }
      return
    }
    if (mode !== 'select') return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { id: card.id, startX: event.clientX, startY: event.clientY, card, current: card }
    setDrag(dragRef.current)
  }
  function moveCard(event: PointerEvent<HTMLElement>) {
    const current = dragRef.current
    if (!current) return
    current.current = moveDeskCard(current.card, current.card.x + (event.clientX - current.startX) / zoom, current.card.y + (event.clientY - current.startY) / zoom)
    setDrag({ ...current })
  }
  function finishCard() {
    const current = dragRef.current
    if (current && (current.current.x !== current.card.x || current.current.y !== current.card.y)) {
      change({ ...study, cards: study.cards.map(card => card.id === current.id ? current.current : card) })
    }
    dragRef.current = null; setDrag(null)
  }
  function activateCard(card: DeskCard) {
    setSelectedId(card.id)
    if (mode !== 'link') return
    if (!linkStart) setLinkStart(card.id)
    else if (linkStart !== card.id) { setLinkPair([linkStart, card.id]); setLinkStart(null) }
  }
  function createCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title') ?? '').trim()
    if (!title) { setError(t('Введите название карточки.')); return }
    const noteStyle = noteStyles.find(style => style === fields.get('note-style')) ?? 'note'
    const originX = (viewport.current?.scrollLeft ?? 0) / zoom + 80
    const originY = (viewport.current?.scrollTop ?? 0) / zoom + 70
    const draftCard = { id: crypto.randomUUID(), title, text: String(fields.get('text') ?? ''), x: 0, y: 0, image, noteStyle }
    let card = moveDeskCard(draftCard, originX, originY)
    const columns = Math.max(1, Math.floor(((viewport.current?.clientWidth ?? 700) / zoom - 100) / 280))
    const collisions = (candidate: DeskCard) => study.cards.filter(existing => candidate.x < existing.x + 264 && candidate.x + 264 > existing.x && candidate.y < existing.y + 324 && candidate.y + 324 > existing.y).length
    let fewestCollisions = collisions(card)
    const tryPosition = (x: number, y: number) => {
      const candidate = moveDeskCard(draftCard, x, y)
      const count = collisions(candidate)
      if (count < fewestCollisions) { card = candidate; fewestCollisions = count }
      return count === 0
    }
    // Fill nearby visible slots first, then search the bounded desk if needed.
    for (let attempt = 1; fewestCollisions > 0 && attempt <= Math.min(study.cards.length + 1, 64); attempt++) {
      if (tryPosition(originX + attempt % columns * 280, originY + Math.floor(attempt / columns) * 340)) break
    }
    for (let y = 20; fewestCollisions > 0 && y <= deskSize.height - 320; y += 340) {
      for (let x = 20; fewestCollisions > 0 && x <= deskSize.width - 260; x += 280) tryPosition(x, y)
    }
    change({ ...study, cards: [...study.cards, card] }); setSelectedId(card.id); setCreating(false); setMode('select')
  }
  function saveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const fields = new FormData(event.currentTarget)
    const noteStyle = noteStyles.find(style => style === fields.get('note-style')) ?? 'note'
    const updated = moveDeskCard({ ...selected, title: String(fields.get('title') ?? '').trim(), text: String(fields.get('text') ?? ''), noteStyle }, Number(fields.get('x')), Number(fields.get('y')))
    if (!updated.title) return
    change({ ...study, cards: study.cards.map(card => card.id === updated.id ? updated : card) })
  }
  function saveLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!linkPair) return
    const [from, to] = linkPair
    const label = String(new FormData(event.currentTarget).get('label') ?? '').trim()
    const duplicate = study.links.find(link => link.from === from && link.to === to)
    change({ ...study, links: duplicate ? study.links.map(link => link.id === duplicate.id ? { ...link, label } : link) : [...study.links, { id: crypto.randomUUID(), from, to, label }] })
    setLinkPair(null); setMode('select')
  }
  function exportDesk() {
    const href = URL.createObjectURL(new Blob([JSON.stringify(study, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = href; a.download = 'atlas-cabinet.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  function panStart(event: PointerEvent<HTMLDivElement>) {
    if (mode !== 'pan' || event.button !== 0 || !viewport.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    panRef.current = { x: event.clientX, y: event.clientY, left: viewport.current.scrollLeft, top: viewport.current.scrollTop }
  }
  return <>
    <div className="study-desk-layout" style={Object.fromEntries(noteStyles.map(style => [`--desk-${style}`, `url("${import.meta.env.BASE_URL}desk-elements/${style}.png")`])) as CSSProperties}>
      <aside className="study-desk-toolbar" aria-label={t('Инструменты стола')}>
        <button className="study-add-card" onClick={() => { setCreating(true); setImage(undefined); setError('') }}><DeskGlyph name="plus" /><span>{t('Добавить карточку')}</span></button>
        <button className={`study-link-tool${mode === 'link' ? ' study-tool-active' : ''}`} aria-pressed={mode === 'link'} onClick={() => { setMode(mode === 'link' ? 'select' : 'link'); setLinkStart(null) }}><DeskGlyph name="link" /><span>{t('Связь')}</span></button>
        <div className="study-sidebar-rule" />
        <button aria-pressed={mode === 'select'} onClick={() => { setMode('select'); setLinkStart(null) }}><DeskGlyph name="select" /><span>{t('Выбор')}</span></button>
        <button aria-pressed={mode === 'pan'} onClick={() => { setMode('pan'); setLinkStart(null) }}><DeskGlyph name="hand" /><span>{t('Перемещение')}</span></button>
        <button onClick={() => { setCreating(true); setImage(undefined); setError('') }}><DeskGlyph name="note" /><span>{t('Заметка')}</span></button>
        <button onClick={() => { setCreating(true); setImage(undefined); setError('') }}><DeskGlyph name="image" /><span>{t('Изображение')}</span></button>
        <div className="study-sidebar-rule" />
        <button disabled={!selected} onClick={() => { if (selected) { change(removeDeskCard(study, selected.id)); setSelectedId(null); setLinkStart(null) } }}><DeskGlyph name="trash" /><span>{t('Удалить')}</span></button>
        <button disabled={!undoCount} onClick={undo}><DeskGlyph name="undo" /><span>{t('Отменить')}</span></button>
        <button onClick={exportDesk}><DeskGlyph name="download" /><span>{t('Сохранить копию')}</span></button>
      </aside>
      <div className={`study-desk-viewport study-desk-mode-${mode}`} ref={viewport} tabIndex={0} aria-label={t('Доска с карточками')}
        onPointerDown={panStart} onPointerMove={event => {
          const pan = panRef.current
          if (pan && viewport.current) { viewport.current.scrollLeft = pan.left - (event.clientX - pan.x); viewport.current.scrollTop = pan.top - (event.clientY - pan.y) }
        }} onPointerUp={() => { panRef.current = null }} onPointerCancel={() => { panRef.current = null }}>
        <div className="study-desk-size" style={{ width: deskSize.width * zoom, height: deskSize.height * zoom }}>
          <div className="study-desk-world" style={{ width: deskSize.width, height: deskSize.height, transform: `scale(${zoom})` }}>
            <svg className="study-desk-links" width={deskSize.width} height={deskSize.height} aria-label={t('Связи карточек')}>
              {study.links.map(link => {
                const from = cards.find(card => card.id === link.from), to = cards.find(card => card.id === link.to)
                if (!from || !to) return null
                const x1 = from.x + 120, y1 = from.y + 100, x2 = to.x + 120, y2 = to.y + 100
                const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
                return <g key={link.id}><line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <rect x={mx - Math.max(45, link.label.length * 4.5)} y={my - 15} width={Math.max(90, link.label.length * 9)} height={30} rx={3} />
                  <text x={mx} y={my + 5} textAnchor="middle">{link.label || t('Связь')}</text>
                </g>
              })}
            </svg>
            {cards.map(card => <div role="button" tabIndex={0} key={card.id} data-note-style={card.noteStyle ?? 'note'} className={`study-desk-card${card.id === selectedId ? ' study-desk-card-selected' : ''}${card.id === linkStart ? ' study-link-start' : ''}`}
              style={{ left: card.x, top: card.y }} aria-label={`${t('Карточка «')}${card.title}»`} onPointerDown={e => beginCard(e, card)} onPointerMove={moveCard}
              onPointerUp={finishCard} onPointerCancel={() => { dragRef.current = null; setDrag(null) }} onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activateCard(card) } }}>
              <div className="desk-card-actions" onPointerDown={event => event.stopPropagation()}><button type="button" aria-label={`${t('Редактировать заметку «')}${card.title}»`} onClick={() => { setSelectedId(card.id); requestAnimationFrame(() => inspector.current?.querySelector<HTMLInputElement>('input[name="title"]')?.focus()) }}><EditIcon /></button><button type="button" aria-label={`${t('Удалить заметку «')}${card.title}»`} onClick={() => { change(removeDeskCard(study, card.id)); if (selectedId === card.id) setSelectedId(null); setLinkStart(null) }}><TrashIcon /></button></div>
              <span className="study-card-pin" aria-hidden="true" />
              {card.image && <img src={cardImage(card.image)} alt="" draggable={false} />}<strong>{card.title}</strong><span>{card.text}</span>
            </div>)}
            {!study.cards.length && <div className="study-empty-desk"><DeskGlyph name="note" /><h2>{t('Ваш рабочий стол')}</h2><p>{t('Добавьте первую карточку или заметку.')}</p></div>}
          </div>
        </div>
      </div>
      <div className="study-desk-zoom"><button aria-label={t('Уменьшить масштаб')} disabled={zoom <= 0.4} onClick={() => setZoom(z => Math.max(0.4, +(z - 0.1).toFixed(1)))}>−</button>
        <output>{Math.round(zoom * 100)} %</output><button aria-label={t('Увеличить масштаб')} disabled={zoom >= 1.4} onClick={() => setZoom(z => Math.min(1.4, +(z + 0.1).toFixed(1)))}>＋</button>
        <button aria-label={t('Вернуть начальный вид')} onClick={() => { setZoom(0.8); viewport.current?.scrollTo(0, 0) }}><DeskGlyph name="reset" /></button></div>
      {mode === 'link' && <p className="study-link-hint" role="status">{t(linkStart ? 'Теперь выберите вторую карточку' : 'Выберите первую карточку для связи')}</p>}
      <aside ref={inspector} className="study-desk-inspector study-parchment" data-empty={!selected} aria-label={t('Выбранная карточка')}>
        <header><h2><DeskGlyph name="note" />{t('Карточка')}</h2>{selected && <button aria-label={t('Снять выделение')} onClick={() => setSelectedId(null)}>×</button>}</header>
        {selected ? <form key={`${selected.id}:${selected.title}:${selected.x}:${selected.y}`} onSubmit={saveCard} className="study-card-edit">
          {selected.image && <img className="study-inspector-image" src={cardImage(selected.image)} alt="" />}
          <label>{t('Название')}<input name="title" defaultValue={selected.title} required maxLength={100} /></label>
          <label>{t('Описание')}<textarea name="text" defaultValue={selected.text} rows={6} maxLength={10000} /></label>
          <NoteStylePicker initial={selected.noteStyle} />
          <details><summary>{t('Положение на столе')} · 7680 × 4320</summary><div className="study-card-position"><label>X<input name="x" type="number" min={20} max={deskSize.width - 260} defaultValue={selected.x} required /></label><label>Y<input name="y" type="number" min={20} max={deskSize.height - 320} defaultValue={selected.y} required /></label></div></details>
          <button type="submit">{t('Сохранить карточку')}</button>
          <h3>{t('Связи')}</h3>{study.links.filter(link => link.from === selected.id || link.to === selected.id).map(link => <div key={link.id} className="study-card-link-row"><span>{link.label || t('Связь')} → {study.cards.find(card => card.id === (link.from === selected.id ? link.to : link.from))?.title}</span>
            <button type="button" aria-label={`${t('Удалить связь «')}${link.label || t('Связь')}»`} onClick={() => change({ ...study, links: study.links.filter(candidate => candidate.id !== link.id) })}>−</button></div>)}
        </form> : <div className="study-inspector-empty"><DeskGlyph name="select" /><p>{t('Выберите карточку на столе.')}</p><p>{t('Перемещайте карточки мышью. Добавляйте записки, изображения и связи.')}</p></div>}
      </aside>
    </div>
    {creating && <CreationDialog onCancel={() => setCreating(false)}><h2 id="creation-dialog-title">{t('Добавить карточку')}</h2><form onSubmit={createCard} className="study-create-form">
      <label>{t('Название')}<input name="title" autoFocus required maxLength={100} /></label><label>{t('Описание')}<textarea name="text" rows={5} maxLength={10000} /></label>
      <NoteStylePicker />
      <label>{t('Изображение')}<input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" disabled={imageBusy} onChange={async event => {
        const file = event.currentTarget.files?.[0]; if (!file) return
        setImageBusy(true); setError('')
        try { setImage(await prepareImage(file, true)) } catch (issue) { setError(t(issue instanceof Error ? issue.message : 'Не удалось загрузить изображение.')) }
        finally { setImageBusy(false) }
      }} /></label>{image && <div className="study-upload-preview"><img src={cardImage(image)} alt={t('Предпросмотр изображения')} /><button type="button" onClick={() => { setImage(undefined); if (imageInput.current) imageInput.current.value = '' }}>{t('Убрать изображение')}</button></div>}
      {error && <p role="alert">{error}</p>}<div><button type="submit" disabled={imageBusy}>{t('Добавить карточку')}</button> <button type="button" onClick={() => setCreating(false)}>{t('Отмена')}</button></div>
    </form></CreationDialog>}
    {linkPair && <CreationDialog onCancel={() => setLinkPair(null)}><h2 id="creation-dialog-title">{t('Связь карточек')}</h2><p>{study.cards.find(card => card.id === linkPair[0])?.title} → {study.cards.find(card => card.id === linkPair[1])?.title}</p><form onSubmit={saveLink} className="study-create-form">
      <label>{t('Подпись связи')}<input name="label" maxLength={50} autoFocus placeholder={t('Например: находится в')} /></label><div><button type="submit">{t('Сохранить связь')}</button> <button type="button" onClick={() => setLinkPair(null)}>{t('Отмена')}</button></div>
    </form></CreationDialog>}
  </>
}
