import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  bannerColors, bannerPalettes, bannerPatterns, bannerShapes, bannerSymbols, bannerTrims,
  collectionFor, defaultBanner, embroideryCollections, randomBanner, symbolCollections, symbolFinish, symbolOrigins, symbolsByCollection,
  type Banner, type Collection,
} from '../domain/banner'
import { divisions } from '../domain/bannerFields'
import { bannerSize, bannerSvg, bannerUrl } from '../domain/bannerArt'
import { symbolPng, symbolUrl } from '../domain/bannerBitmap'
import { BannerImage } from './BannerImage'
import { displayOrganizationType, type Organization } from '../domain/timeline'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './BannerStudio.css'

type Props = {
  initial?: Banner
  name?: string
  organizations?: Organization[]
  inForm: boolean
  onApply: (banner: Banner, target?: Organization, newType?: string) => void
  onClose: () => void
}

function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

async function exportBanner(banner: Banner, filename: string, format: 'svg' | 'png') {
  const png = await symbolPng(banner)
  if (format === 'svg') {
    download(new Blob([bannerSvg(banner, png)], { type: 'image/svg+xml' }), filename + '.svg')
    return
  }
  const { width, height } = bannerSize(banner.shape)
  const canvas = document.createElement('canvas')
  canvas.width = width * 6
  canvas.height = height * 6
  const image = new Image()
  image.src = bannerUrl(banner, png)
  await image.decode()
  const context = canvas.getContext('2d')
  if (!context) throw new Error()
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error()
  download(blob, filename + '.png')
}

const swatches = { field: 'Поле 1', accent: 'Поле 2', third: 'Поле 3', fourth: 'Поле 4', ink: 'Символ', border: 'Кайма' }
const metals = {
  '#f6d081': 'Золото', '#dae4ed': 'Серебро', '#df8f56': 'Медь', '#e14a54': 'Рубин',
  '#5dcfb1': 'Изумруд', '#73a5f9': 'Сапфир', '#272536': 'Обсидиан',
}
const threads = {
  '#fff0d2': 'Лён', '#efba51': 'Охра', '#d54448': 'Кармин', '#99ba75': 'Шалфей',
  '#62bcca': 'Бирюза', '#41558e': 'Индиго', '#a56292': 'Вереск',
}
const isStitchSet = (key: Collection | 'all') => key === 'all' || Object.hasOwn(embroideryCollections, key)
const normalizeSearch = (text: string) => text.trim().toLowerCase().replaceAll('ё', 'е')
const sample: Banner = {
  ...defaultBanner, field: '#245044', accent: '#cfab68', third: '#9a5040', fourth: '#83a797',
  trim: 'none', fabric: false, symbol: 'none',
}
const editable = (banner: Banner) => ({ ...banner, ...bannerColors(banner) })
const icons = {
  shape: (shape: Banner['shape']) => bannerUrl({ ...sample, shape, pattern: 'plain' }),
  pattern: (pattern: Banner['pattern']) => bannerUrl({ ...sample, shape: 'flag', pattern }),
  symbol: symbolUrl,
}
const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>
const stitches = keys(embroideryCollections).flatMap(key => symbolsByCollection[key])

export default function BannerStudio({ initial, name, organizations, inForm, onApply, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const selectedStitch = useRef<HTMLButtonElement>(null)
  const [owner, setOwner] = useState('faction')
  const [art, setArt] = useState<Banner>(() => editable(initial ?? defaultBanner))
  const [symbols, setSymbols] = useState(false)
  const [collection, setCollection] = useState<Collection | 'all'>(() => collectionFor(art.symbol))
  const [query, setQuery] = useState('')
  const embroidery = isStitchSet(collection)
  const search = embroidery ? normalizeSearch(query) : ''
  const results = search
    ? stitches.filter(id => normalizeSearch(t(bannerSymbols[id])).includes(search))
    : collection === 'all' ? stitches : symbolsByCollection[collection]
  const stitched = symbolFinish(art.symbol) === 'thread'
  const shades: Record<string, string> = stitched ? threads : metals
  const [undo, setUndo] = useState<Banner[]>([])
  const [error, setError] = useState('')
  const target = organizations?.find(item => 'id:' + item.id === owner)
  const saved = target?.banner && editable(target.banner)
  const { width, height } = bannerSize(art.shape)
  const colors = bannerColors(art)
  const visibleColors = keys(swatches).filter((key, index) =>
    key === 'ink' ? art.symbol !== 'none' : key === 'border' ? art.trim !== 'none' : index <= divisions[art.pattern].length)
  const nextType = owner === 'state' ? 'Государство' : 'Фракция'
  const creating = organizations && !target

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  useLayoutEffect(() => {
    const item = selectedStitch.current
    const gallery = item?.parentElement
    if (!item || !gallery || gallery.scrollHeight <= gallery.clientHeight) return
    const top = item.getBoundingClientRect().top - gallery.getBoundingClientRect().top
    const bottom = top + item.offsetHeight - gallery.clientHeight
    if (top < 0 || bottom > 0) gallery.scrollTop += top < 0 ? top : bottom
  }, [art.symbol, collection, search, symbols])

  function showBanner(next: Banner) {
    if (next.symbol !== 'none' && !results.includes(next.symbol)) {
      setQuery('')
      setCollection(collectionFor(next.symbol))
    }
    setArt(next)
  }

  function browseSymbols(showStitches: boolean) {
    setSymbols(true)
    if (embroidery === showStitches) return
    setQuery('')
    if (art.symbol !== 'none' && stitched === showStitches) setCollection(collectionFor(art.symbol))
    else setCollection(showStitches ? 'beasts' : 'bronze')
  }

  function change(patch: Partial<Banner>) {
    if (keys(patch).every(key => patch[key] === art[key])) return
    setUndo(stack => [...stack.slice(-49), art])
    if (patch.symbol) showBanner({ ...art, ...patch })
    else setArt({ ...art, ...patch })
  }

  function chooseOwner(value: string) {
    setOwner(value)
    setError('')
    const existing = organizations?.find(item => 'id:' + item.id === value)?.banner
    if (existing && !undo.length) showBanner(editable(existing))
  }

  async function saveFile(format: 'svg' | 'png') {
    setError('')
    try {
      const filename = (target?.name || name || t('Знамя')).replace(/[\\/:*?"<>|]/g, '_').slice(0, 100)
      await exportBanner(art, filename, format)
    } catch { setError(t('Не удалось скачать знамя. Попробуйте другой формат.')) }
  }

  async function saveSymbol() {
    setError('')
    try {
      const link = document.createElement('a')
      link.href = await symbolPng(art)
      link.download = t(bannerSymbols[art.symbol]) + '.png'
      link.click()
    } catch { setError(t('Не удалось загрузить символ. Выберите другой или обновите страницу.')) }
  }

  function apply() {
    try {
      onApply(art, target, creating ? nextType : undefined)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('Не удалось сохранить знамя.'))
    }
  }

  function choices<K extends 'pattern' | 'shape'>(key: K, label: string, options: Record<Banner[K], string>, icon: (id: Banner[K]) => string) {
    return <div className="banner-choices" data-group={key} role="group" aria-label={t(label)}>
      <div className="banner-label">{t(label)}<span>{t(options[art[key]])}</span></div>
      <div>{(Object.keys(options) as Banner[K][]).map(id =>
        <button key={id} type="button" title={t(options[id])} aria-label={t(options[id])} aria-pressed={art[key] === id}
          onClick={() => change({ [key]: id })}>
          <img src={icon(id)} alt="" />
        </button>)}</div>
    </div>
  }

  return createPortal(<dialog className="banner-studio" ref={dialog} aria-labelledby="banner-studio-title"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose() }}>
    <header>
      <h2 id="banner-studio-title"><StudyIcon name="flag" />{t('Генератор знамени')}</h2>
      <button type="button" className="banner-close" aria-label={t('Закрыть')} onClick={onClose}>×</button>
    </header>
    <div className="banner-body">
      <div className="banner-stage">
        <div className="banner-hanging" data-wide={width > height}>
          <div className="banner-rod" aria-hidden="true" />
          <BannerImage className="banner-preview" alt={t('Предпросмотр знамени')} banner={art} />
        </div>
        <div className="banner-generate">
          <button type="button" disabled={!undo.length} title={t('Отменить изменение')} aria-label={t('Отменить изменение')}
            onClick={() => { showBanner(undo[undo.length - 1]); setUndo(undo.slice(0, -1)) }}>↶</button>
          <button type="button" disabled={symbols && !results.length} onClick={() => change(randomBanner(art, symbols ? results : undefined))}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
              {[7,17].flatMap(x => [7,17].map(y => <circle key={x+'-'+y} cx={x} cy={y} r="1.6" />))}
              <circle cx="12" cy="12" r="1.6" />
            </svg>{t('Случайный вариант')}
          </button>
        </div>
      </div>
      <div className="banner-settings" data-symbols={symbols}>
        {organizations && <div className="banner-owner">
          <label>{t('Для кого')}<select value={owner} onChange={event => chooseOwner(event.target.value)}>
            <option value="faction">{t('Новая фракция')}</option>
            <option value="state">{t('Новое государство')}</option>
            {organizations.length > 0 && <optgroup label={t('Из справочника')}>
              {organizations.map(item => <option key={item.id} value={'id:' + item.id}>{item.name} · {displayOrganizationType(item.type)}</option>)}
            </optgroup>}
          </select></label>
          {saved && keys(art).some(key => art[key] !== saved[key]) &&
            <button type="button" onClick={() => change(saved)}>{t('Загрузить сохранённое знамя')}</button>}
        </div>}
        <div className="banner-switch">
          <button type="button" aria-pressed={!symbols} onClick={() => setSymbols(false)}>
            <img src={icons.shape(art.shape)} alt="" />{t('Полотно')}
          </button>
          <button type="button" aria-pressed={symbols && !embroidery} onClick={() => browseSymbols(false)}>
            <img src={icons.symbol(stitched || art.symbol === 'none' ? 'scarab' : art.symbol)} alt="" />{t('Символы')}
          </button>
          <button type="button" aria-pressed={symbols && embroidery} onClick={() => browseSymbols(true)}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 19 16 4C19 0 23 4 20 7Z M17 6l1-1 M17 6C9 3 7 13 15 14s5 8-3 7H9 M2 21h3" />
            </svg>{t('Вышивка')}
          </button>
        </div>
        {symbols ? <>
          <div className="banner-choices" data-group="symbol" data-collection={collection} data-embroidery={embroidery} role="group" aria-label={t('Символ')}>
            {embroidery ? <div className="banner-stitch-filters">
              <select aria-label={t('Набор вышивки')} value={search ? 'all' : collection}
                onChange={event => { setQuery(''); setCollection(event.target.value as keyof typeof embroideryCollections | 'all') }}>
                <option value="all">{t('Все наборы')} · {stitches.length}</option>
                {keys(embroideryCollections).map(key => <option key={key} value={key}>
                  {t(embroideryCollections[key])} · {symbolsByCollection[key].length}
                </option>)}
              </select>
              <input type="search" aria-label={t('Поиск по всем вышивкам')} placeholder={t('Поиск по всем вышивкам')}
                value={query} onChange={event => setQuery(event.target.value)} />
            </div> : <div className="banner-collections" role="group" aria-label={t('Наборы символов')}>
              {keys(symbolCollections).filter(key => !isStitchSet(key)).map(key => <button type="button" key={key}
                aria-pressed={collection === key} onClick={() => setCollection(key)}>{t(symbolCollections[key])}</button>)}
            </div>}
            <div className="banner-label">{t('Символ')}<span>{t(bannerSymbols[art.symbol])}</span>
              <button type="button" className="banner-no-symbol" aria-pressed={art.symbol === 'none'}
                onClick={() => change({ symbol: 'none' })}>{t('Без символа')}</button>
            </div>
            <div key={collection + ':' + search} data-wide-grid={embroidery && (results.length > 6 || !!search)}>
              {!results.length && <span className="banner-no-matches" role="status">{t('Вышивки не найдены')}</span>}
              {results.map(id => {
                const label = t(bannerSymbols[id])
                const region = symbolOrigins[id]
                return <button key={id} type="button" title={label} aria-label={label} aria-pressed={art.symbol === id}
                  ref={embroidery && art.symbol === id ? selectedStitch : null}
                  onClick={() => change({ symbol: id })}>
                  <img src={icons.symbol(id)} loading={embroidery ? 'lazy' : 'eager'} alt="" />
                  {collection !== 'classic' && <span>{label}{region && <small>{t(region)}</small>}</span>}
                </button>
              })}
            </div>
          </div>
          <label className="banner-size">{t('Размер символа')}
            <input type="range" min="30" max="82" value={art.scale} disabled={art.symbol === 'none'}
              onChange={event => change({ scale: event.target.valueAsNumber })} /><output>{art.scale}%</output>
          </label>
          {art.symbol !== 'none' && <div className="banner-ink">
            <label>{t(stitched ? 'Цвет нити' : 'Цвет символа')}
              <input type="color" value={art.ink} onChange={event => change({ ink: event.target.value })} />
            </label>
            <div role="group" aria-label={t('Оттенки символа')}>
              {keys(shades).map(ink => <button type="button" key={ink} style={{ backgroundColor: ink }}
                aria-label={t(shades[ink])} title={t(shades[ink])} aria-pressed={art.ink === ink}
                onClick={() => change({ ink })} />)}
            </div>
            <button type="button" className="banner-save-symbol" onClick={() => void saveSymbol()}
              title={t('Скачать символ на прозрачном фоне')}>{t('Символ PNG')} ↓</button>
          </div>}
        </> : <>
          {choices('shape', 'Форма', bannerShapes, icons.shape)}
          {choices('pattern', 'Деление поля', bannerPatterns, icons.pattern)}
        </>}
        <div className="banner-colors" role="group" aria-label={t('Цвета')}>
          <div className="banner-label">{t('Цвета')}</div>
          <div className="banner-palettes" role="group" aria-label={t('Готовые палитры')}>
            {bannerPalettes.map((palette, index) => <button type="button" key={palette.field}
              aria-label={t('Палитра') + ' ' + (index + 1)} onClick={() => change(palette)}
              aria-pressed={keys(swatches).every(key => palette[key] === colors[key])}>
              {keys(swatches).map(key => <i key={key} style={{ background: palette[key] }} />)}
            </button>)}
          </div>
          <div className="banner-swatches">
            {visibleColors.map(key => <label key={key}>
              <input type="color" value={colors[key]} aria-label={t(swatches[key])}
                onChange={event => change({ [key]: event.target.value })} />
              <span>{t(swatches[key])}<small>{colors[key].toUpperCase()}</small></span>
            </label>)}
          </div>
        </div>
        <div className="banner-finish">
          <label>{t('Кайма')}<select value={art.trim} onChange={event => change({ trim: event.target.value as Banner['trim'] })}>
            {keys(bannerTrims).map(key => <option key={key} value={key}>{t(bannerTrims[key])}</option>)}
          </select></label>
          <label><input type="checkbox" checked={art.fabric} onChange={event => change({ fabric: event.target.checked })} />
            {t('Фактура ткани')}</label>
        </div>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <footer>
      <button type="button" title={t('Скачать SVG')} onClick={() => void saveFile('svg')}>SVG</button>
      <button type="button" title={t('Скачать PNG')} onClick={() => void saveFile('png')}>PNG</button>
      <button type="button" className="banner-apply" onClick={apply}>
        {t(inForm ? 'Применить' : creating ? 'Продолжить' : target?.banner ? 'Заменить знамя' : 'Сохранить знамя')}
      </button>
    </footer>
  </dialog>, document.body)
}
