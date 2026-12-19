import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { clamp, mapFeatures, type WorldMap } from '../domain/cartographer'
import { fromMountains, heightChange, heightField, heightStep, plainLevel, sculpt,
  type GridPoint, type HeightBrush, type HeightEdit, type HeightField } from '../domain/mapHeight'
import { t } from '../i18n'
import { drawHeights } from './mapRelief'
import './MapHeightEditor.css'

const modes = [
  ['raise', 'Поднять', 'M2 18Q6 18 9 10T15 10Q18 18 22 18M12 4V1m-3 3 3-3 3 3'],
  ['lower', 'Опустить', 'M2 6Q6 6 9 14T15 14Q18 6 22 6M12 20v3m-3-3 3 3 3-3'],
  ['level', 'Выровнять', 'M2 19 7 9H17L22 19M3 5H21'],
  ['smooth', 'Сгладить', 'M2 15Q7 8 12 13T22 10M2 9 7 3 12 8 17 4 22 5'],
] as const

type Drag = { pointer: number; from: GridPoint } & (
  { kind: 'pan'; origin: GridPoint } |
  { kind: 'paint'; field: HeightField; brush: HeightBrush }
)
type History = { frames: Uint8Array[]; index: number }
type Props = { map: WorldMap; land: Uint8Array; error: string; close: () => void; apply: (edit: HeightEdit) => void }

async function importLevels(file: File, field: HeightField, preserve: boolean) {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = field.width
    canvas.height = field.height
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, field.width, field.height)
    const data = ctx.getImageData(0, 0, field.width, field.height).data
    const levels = new Uint8Array(field.levels.length)
    for (let i = 0; i < levels.length; i++) {
      if (preserve && !field.levels[i]) continue
      const j = i * 4
      const grey = .2126 * data[j] + .7152 * data[j + 1] + .0722 * data[j + 2]
      levels[i] = Math.max(preserve ? 1 : 0, Math.round(grey * data[j + 3] / 255))
    }
    return levels
  } finally { bitmap.close() }
}

async function saveHeightPng(field: HeightField, name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = field.width
  canvas.height = field.height
  drawHeights(canvas.getContext('2d')!, field, true, false)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name + '-heightmap.png'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

export function MapHeightEditor({ map, land, error, apply, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const gesture = useRef<Drag | undefined>(undefined)
  const [original] = useState(() => heightField(map, land))
  const { width, height } = original
  const mountains = useMemo(() => mapFeatures(map).filter(f => f.kind === 'mountain'), [map])
  const [history, setHistory] = useState<History>({ frames: [original.levels], index: 0 })
  const levels = history.frames[history.index]
  const [mode, setMode] = useState<HeightBrush['mode']>('raise')
  const [diameter, setDiameter] = useState(50)
  const [amount, setAmount] = useState(500)
  const [target, setTarget] = useState(1000)
  const [softness, setSoftness] = useState(80)
  const [preserve, setPreserve] = useState(() => land.includes(1))
  const [grey, setGrey] = useState(false)
  const [contours, setContours] = useState(true)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [size, setSize] = useState({ width: 1, height: 1 })
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const [cursor, setCursor] = useState<GridPoint & { value: number }>()
  const [panning, setPanning] = useState(false)
  const fit = Math.max(.001, Math.min((size.width - 24) / width, (size.height - 24) / height))
  const scale = fit * view.zoom
  const gridDiameter = Math.max(2, diameter * width / map.width)
  const radius = gridDiameter * scale / 2
  const left = (size.width - width * scale) / 2 + view.x
  const top = (size.height - height * scale) / 2 + view.y

  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(board.current!)
    return () => { observer.disconnect(); node.close() }
  }, [])

  useLayoutEffect(() => {
    drawHeights(canvas.current!.getContext('2d')!, { width, height, levels }, grey, contours)
  }, [levels, width, height, grey, contours])

  function commit(next: Uint8Array) {
    if (next.every((v, i) => v === levels[i])) return
    const frames = history.frames.slice(0, history.index + 1)
    frames.push(next)
    // Keep a contiguous undo history. Cancel always restores the untouched document.
    if (frames.length > Math.min(64, Math.floor(48 * 1024 * 1024 / levels.length))) frames.shift()
    setHistory({ frames, index: frames.length - 1 })
    setProblem('')
  }

  function undo(step: number) {
    if (busy || gesture.current) return
    setHistory(h => ({ ...h, index: clamp(h.index + step, 0, h.frames.length - 1) }))
    setProblem('')
    setCursor(undefined)
  }

  function bound(x: number, y: number, zoom: number) {
    const dx = Math.max(0, (width * fit * zoom - size.width) / 2 + 12)
    const dy = Math.max(0, (height * fit * zoom - size.height) / 2 + 12)
    return { x: clamp(x, -dx, dx), y: clamp(y, -dy, dy), zoom }
  }

  function zoomAt(factor: number, x = 0, y = 0) {
    if (gesture.current) return
    const zoom = clamp(view.zoom * factor, 1, 20)
    setView(bound(x + (view.x - x) * zoom / view.zoom, y + (view.y - y) * zoom / view.zoom, zoom))
    setCursor(undefined)
  }

  function position(event: PointerEvent): GridPoint {
    const rect = canvas.current!.getBoundingClientRect()
    return { x: Math.floor((event.clientX - rect.left) * width / rect.width),
      y: Math.floor((event.clientY - rect.top) * height / rect.height) }
  }

  function move(event: PointerEvent) {
    const drag = gesture.current
    if (drag && drag.pointer !== event.pointerId) return
    if (drag?.kind === 'pan') {
      setView(bound(drag.origin.x + event.clientX - drag.from.x, drag.origin.y + event.clientY - drag.from.y, view.zoom))
      return
    }
    const point = position(event)
    if (drag) {
      const area = sculpt(drag.field, levels, drag.from, point, drag.brush)
      drawHeights(canvas.current!.getContext('2d')!, drag.field, grey, contours, area)
      drag.from = point
    }
    const inside = point.x >= 0 && point.x < width && point.y >= 0 && point.y < height
    setCursor(inside ? { ...point, value: (drag?.field.levels ?? levels)[point.y * width + point.x] } : undefined)
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (busy || gesture.current) return
    event.preventDefault()
    const pointer = event.pointerId
    if (event.button !== 0 || event.altKey) {
      gesture.current = { pointer, kind: 'pan', origin: view, from: { x: event.clientX, y: event.clientY } }
      setPanning(true)
      setCursor(undefined)
    } else {
      const from = position(event)
      if (from.x < 0 || from.y < 0 || from.x >= width || from.y >= height) return
      const brush = { mode, diameter: gridDiameter, target: Math.max(preserve ? 1 : 0, target / heightStep),
        amount: amount / heightStep, softness, preserve }
      gesture.current = { pointer, kind: 'paint', from, brush, field: { width, height, levels: levels.slice() } }
    }
    event.currentTarget.setPointerCapture(pointer)
    move(event)
  }

  function finish(event: PointerEvent, cancelled: boolean) {
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId) return
    if (drag.kind === 'paint') {
      if (cancelled) drawHeights(canvas.current!.getContext('2d')!, { width, height, levels }, grey, contours)
      else {
        move(event)
        commit(drag.field.levels)
      }
    }
    gesture.current = undefined
    setPanning(false)
  }

  function range(label: string, min: number, max: number, step: number, value: number, unit: string, set: (v: number) => void) {
    return <label className="height-range">{t(label)}<output>{value} {t(unit)}</output>
      <input type="range" aria-label={t(label)} min={min} max={max} step={step} value={value}
        onChange={event => set(event.currentTarget.valueAsNumber)} />
    </label>
  }

  return <dialog ref={dialog} className="height-editor" aria-label={t('Карта высот')} onCancel={close}
    onKeyDown={event => {
      event.stopPropagation()
      if ((event.ctrlKey || event.metaKey) && (event.code === 'KeyZ' || event.code === 'KeyY')) {
        event.preventDefault()
        undo(event.code === 'KeyY' || event.shiftKey ? 1 : -1)
      }
    }}>
    <header>
      <h2>{t('Карта высот')}</h2><span>{map.name}</span>
      <button type="button" title={t('Отменить штрих') + ' (Ctrl+Z)'} aria-label={t('Отменить штрих')}
        disabled={busy || !history.index} onClick={() => undo(-1)}>↶</button>
      <button type="button" title={t('Вернуть штрих') + ' (Ctrl+Y)'} aria-label={t('Вернуть штрих')}
        disabled={busy || history.index === history.frames.length - 1} onClick={() => undo(1)}>↷</button>
      <button type="button" aria-label={t('Закрыть')} onClick={close}>×</button>
    </header>
    <div className="height-board" ref={board} data-pan={panning} onContextMenu={event => event.preventDefault()}
      onPointerDown={start} onPointerMove={move} onPointerLeave={() => setCursor(undefined)}
      onPointerUp={event => finish(event, false)} onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
      onWheel={event => {
        event.stopPropagation()
        const rect = event.currentTarget.getBoundingClientRect()
        zoomAt(event.deltaY > 0 ? .8 : 1.25, event.clientX - rect.left - size.width / 2, event.clientY - rect.top - size.height / 2)
      }}>
      <canvas ref={canvas} aria-label={t('Редактировать высоты')} width={width} height={height}
        style={{ left, top, width: width * scale, height: height * scale }} />
      {cursor && <i style={{ left: left + (cursor.x + .5) * scale, top: top + (cursor.y + .5) * scale,
        width: radius * 2, height: radius * 2 }} />}
    </div>
    <div className="height-status">
      <output>{cursor ? (cursor.value ? cursor.value * heightStep + ' ' + t('м') : t('Вода') + ' · 0 ' + t('м')) : width + ' × ' + height}</output>
      <span>{t('Колесо — масштаб, правая кнопка — перемещение')}</span>
      <button type="button" aria-label={t('Уменьшить масштаб')} disabled={view.zoom <= 1} onClick={() => zoomAt(.8)}>−</button>
      <button type="button" title={t('Вписать карту')} onClick={() => setView({ zoom: 1, x: 0, y: 0 })}>{Math.round(view.zoom * 100)}%</button>
      <button type="button" aria-label={t('Увеличить масштаб')} disabled={view.zoom >= 20} onClick={() => zoomAt(1.25)}>+</button>
    </div>
    <aside>
      <h3>{t('Кисть рельефа')}</h3>
      <div className="height-modes">
        {modes.map(([id, title, path]) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={path} />
          </svg>{t(title)}
        </button>)}
      </div>
      {range('Размер кисти', 4, Math.min(1024, Math.min(map.width, map.height)), 1, diameter, 'пкс', setDiameter)}
      {mode === 'level' ? range('Высота площадки', preserve ? heightStep : 0, 5100, heightStep,
        Math.max(preserve ? heightStep : 0, target), 'м', setTarget)
        : mode !== 'smooth' && range('Изменение за штрих', heightStep, 5100, heightStep, amount, 'м', setAmount)}
      {range('Мягкость краёв', 0, 100, 1, softness, '%', setSoftness)}
      <label><input type="checkbox" checked={preserve} onChange={e => setPreserve(e.target.checked)} />{t('Сохранять берега')}</label>
      <p>{t(preserve ? 'Кисти и импорт меняют только высоту суши.' : 'При высоте 0 м появится вода. Поднимите дно, чтобы создать сушу.')}</p>
      <h3>{t('Отображение')}</h3>
      <div className="height-modes">
        <button type="button" aria-pressed={!grey} onClick={() => setGrey(false)}>{t('Рельеф')}</button>
        <button type="button" aria-pressed={grey} onClick={() => setGrey(true)}>{t('Оттенки серого')}</button>
      </div>
      <div className="height-scale" data-grey={grey}><span>0</span><span>1 000</span><span>3 000</span><span>5 100 {t('м')}</span></div>
      {!grey && <label><input type="checkbox" checked={contours} onChange={e => setContours(e.target.checked)} />{t('Горизонтали через 500 м')}</label>}
      <h3>{t('Данные высот')}</h3>
      <div className="height-actions">
        {!!mountains.length && <button type="button" disabled={busy}
          onClick={() => commit(fromMountains({ width, height, levels }, map, mountains))}>{t('Построить по горам и холмам')}</button>}
        <button type="button" disabled={busy} onClick={() => commit(levels.map(v => v ? plainLevel : 0))}>{t('Выровнять сушу до 100 м')}</button>
        <input hidden type="file" ref={input} aria-label={t('Изображение высот')} accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,image/avif"
          onChange={async e => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            setBusy(true)
            setProblem('')
            try { commit(await importLevels(file, { width, height, levels }, preserve)) }
            catch { setProblem(t('Не удалось открыть изображение. Проверьте формат файла.')) }
            finally { setBusy(false) }
          }} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>{t('Импорт карты высот')}</button>
        <button type="button" disabled={busy} onClick={async () => {
          setBusy(true)
          setProblem('')
          try { await saveHeightPng({ width, height, levels }, map.name) }
          catch { setProblem(t('Не удалось создать PNG. Попробуйте ещё раз.')) }
          finally { setBusy(false) }
        }}>{t('Скачать высоты в PNG')}</button>
      </div>
      <p>{t('Чем светлее пиксель, тем выше рельеф.')} {width} × {height} · 8 {t('бит')} · 20 {t('м')}</p>
    </aside>
    <footer>
      {(problem || error) && <span role="alert">{problem || t(error)}</span>}
      <button type="button" onClick={close}>{t('Отмена')}</button>
      <button type="button" disabled={levels === original.levels || busy} onClick={() => {
        const edit = heightChange(original.levels, levels)
        if (edit) apply(edit)
        else close()
      }}>{t('Применить')}</button>
    </footer>
  </dialog>
}
