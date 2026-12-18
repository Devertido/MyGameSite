import { useLayoutEffect, useRef, useState } from 'react'
import { coastLimit, paintCoast, samplePixel, traceCoast, type Coastline, type Sample } from '../domain/mapCoast'
import { t } from '../i18n'

type Source = { name: string; image: ImageData; sample: Sample }
type Props = { width: number; height: number; error: string; close: () => void; apply: (edit: Coastline) => void }

async function openImage(file: File): Promise<Source> {
  const bitmap = await createImageBitmap(file)
  try {
    const ratio = Math.min(1, coastLimit / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return { name: file.name, image, sample: samplePixel(image, 0, 0) }
  } finally { bitmap.close() }
}

function previewSize(width: number, height: number) {
  const scale = Math.min(1, 900 / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export function MapCoastImport({ width, height, error, close, apply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const original = useRef<HTMLCanvasElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const [source, setSource] = useState<Source>()
  const [land, setLand] = useState(false)
  const [tolerance, setTolerance] = useState(40)
  const [enclosed, setEnclosed] = useState(false)
  const [stretch, setStretch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [coast, setCoast] = useState<Coastline>()
  function resetPreview() {
    setCoast(undefined)
    setProblem('')
  }
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  const image = source?.image
  useLayoutEffect(() => {
    if (!image) return
    const canvas = original.current!
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d')!.putImageData(image, 0, 0)
  }, [image])
  useLayoutEffect(() => {
    if (!source) return
    // Don't scan a large image for every intermediate input while dragging the slider.
    const timer = setTimeout(() => {
      try { setCoast(traceCoast(source.image, source.sample, tolerance, land, enclosed)) }
      catch (issue) { setProblem(issue instanceof Error ? issue.message : 'Не удалось обработать изображение.') }
    }, 120)
    return () => clearTimeout(timer)
  }, [source, tolerance, land, enclosed])
  useLayoutEffect(() => {
    if (!coast) return
    const canvas = preview.current!
    const ctx = canvas.getContext('2d')!
    const mask = new Uint8Array(canvas.width * canvas.height)
    paintCoast(mask, canvas.width, { ...coast, stretch })
    const pixels = ctx.createImageData(canvas.width, canvas.height)
    for (let i = 0; i < mask.length; i++) {
      const j = 4 * i
      pixels.data[j] = mask[i] ? 225 : 23
      pixels.data[j + 1] = mask[i] ? 200 : 78
      pixels.data[j + 2] = mask[i] ? 136 : 98
      pixels.data[j + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
  }, [coast, stretch, width, height])

  return <dialog className="map-import" ref={dialog} aria-label={t('Импорт границ суши')}
    onCancel={close} onKeyDown={event => event.stopPropagation()}>
    <header><strong>{t('Импорт границ суши')}</strong>
      <button type="button" aria-label={t('Закрыть')} onClick={close}>×</button></header>
    <label className="map-import-file">
      <input type="file" aria-label={t('Изображение карты')} disabled={busy}
        accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,image/avif" onChange={async event => {
          const file = event.target.files?.[0]
          if (!file) return
          event.target.value = ''
          setBusy(true)
          resetPreview()
          setSource(undefined)
          setLand(false)
          setEnclosed(false)
          setTolerance(40)
          try { setSource(await openImage(file)) }
          catch { setProblem('Не удалось открыть изображение. Проверьте формат файла.') }
          finally { setBusy(false) }
        }} />
      <span>{source?.name || 'PNG · JPG · WebP · BMP · GIF · AVIF'}</span>
    </label>
    {busy && <p role="status">{t('Загрузка…')}</p>}
    {source && <>
      <div className="map-import-previews">
        <figure>
          <figcaption>{t('Исходное изображение')} · {source.image.width} × {source.image.height}</figcaption>
          <div><canvas ref={original} aria-label={t('Выбрать цвет на изображении')} onClick={event => {
            const rect = event.currentTarget.getBoundingClientRect()
            const coord = (v: number, size: number) => Math.min(size - 1, Math.max(0, Math.floor(v * size)))
            const x = coord((event.clientX - rect.left) / rect.width, source.image.width)
            const y = coord((event.clientY - rect.top) / rect.height, source.image.height)
            resetPreview()
            setSource({ ...source, sample: samplePixel(source.image, x, y) })
          }} /></div>
        </figure>
        <figure>
          <figcaption>{t('На карте')} · {width} × {height}</figcaption>
          <div>{coast ? <canvas ref={preview} {...previewSize(width, height)} aria-label={t('Предпросмотр границ суши')} />
            : <span>{problem ? t('Нет контура') : t('Обработка…')}</span>}</div>
        </figure>
      </div>
      <p>{t('Нажмите на цвет воды или суши на исходном изображении. На карте суша показана золотым.')}</p>
      <div className="map-import-settings">
        <label><i style={{ backgroundColor: 'rgba(' + source.sample.slice(0, 3).join(',') + ',' + source.sample[3] / 255 + ')' }} />
          <select aria-label={t('Выбранный цвет')} value={land ? 'land' : 'water'} onChange={e => { resetPreview(); setLand(e.target.value === 'land') }}>
            <option value="water">{t('Цвет воды')}</option><option value="land">{t('Цвет суши')}</option>
          </select>
        </label>
        <label>{t('Допуск')}<input type="range" min="0" max="255" value={tolerance} onChange={e => { resetPreview(); setTolerance(e.target.valueAsNumber) }} />
          <output>{tolerance}</output></label>
        <label><input type="checkbox" checked={enclosed} onChange={e => { resetPreview(); setEnclosed(e.target.checked) }} />
          {t('Залить замкнутые контуры')}</label>
        <label><input type="checkbox" checked={stretch} onChange={e => setStretch(e.target.checked)} />
          {t('Растянуть на всю карту')}</label>
      </div>
    </>}
    <p>{t('Импорт заменит только очертания суши и воды. Объекты и подписи останутся на месте. Действие можно отменить.')}</p>
    {(problem || error) && <p role="alert">{t(problem || error)}</p>}
    <footer><button type="button" onClick={close}>{t('Отмена')}</button>
      <button type="button" disabled={!coast || busy} onClick={() => coast && apply({ ...coast, stretch })}>{t('Применить границы')}</button></footer>
  </dialog>
}
