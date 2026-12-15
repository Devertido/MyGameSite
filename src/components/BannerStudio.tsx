import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bannerPalettes, bannerPatterns, bannerShapes, bannerSymbols, bannerTrims, defaultBanner, randomBanner, type Banner } from '../domain/banner'
import { bannerSize, bannerSvg, bannerUrl, symbolUrl } from '../domain/bannerArt'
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
  if (format === 'svg') {
    download(new Blob([bannerSvg(banner)], { type: 'image/svg+xml' }), filename + '.svg')
    return
  }
  const { width, height } = bannerSize(banner.shape)
  const canvas = document.createElement('canvas')
  canvas.width = width * 6
  canvas.height = height * 6
  const image = new Image()
  image.src = bannerUrl(banner)
  await image.decode()
  const context = canvas.getContext('2d')
  if (!context) throw new Error()
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error()
  download(blob, filename + '.png')
}

const swatches = { field: 'Поле', accent: 'Узор', ink: 'Символ и кайма' }
const sample: Banner = { ...defaultBanner, field: '#245044', accent: '#ccad70', trim: 'none', fabric: false, symbol: 'none' }
const icons = {
  shape: (shape: Banner['shape']) => bannerUrl({ ...sample, shape, pattern: 'plain' }),
  pattern: (pattern: Banner['pattern']) => bannerUrl({ ...sample, shape: 'flag', pattern }),
  symbol: symbolUrl,
}
const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>

export default function BannerStudio({ initial, name, organizations, inForm, onApply, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [owner, setOwner] = useState('faction')
  const [art, setArt] = useState(initial ?? defaultBanner)
  const [undo, setUndo] = useState<Banner[]>([])
  const [error, setError] = useState('')
  const target = organizations?.find(item => 'id:' + item.id === owner)
  const saved = target?.banner
  const nextType = owner === 'state' ? 'Государство' : 'Фракция'
  const creating = organizations && !target

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  function change(patch: Partial<Banner>) {
    if (keys(patch).every(key => patch[key] === art[key])) return
    setUndo(stack => [...stack.slice(-49), art])
    setArt({ ...art, ...patch })
  }

  function chooseOwner(value: string) {
    setOwner(value)
    setError('')
    const existing = organizations?.find(item => 'id:' + item.id === value)?.banner
    if (existing && !undo.length) setArt(existing)
  }

  async function saveFile(format: 'svg' | 'png') {
    setError('')
    try {
      const filename = (target?.name || name || t('Знамя')).replace(/[\\/:*?"<>|]/g, '_').slice(0, 100)
      await exportBanner(art, filename, format)
    } catch { setError(t('Не удалось скачать знамя. Попробуйте другой формат.')) }
  }

  function apply() {
    try {
      onApply(art, target, creating ? nextType : undefined)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('Не удалось сохранить знамя.'))
    }
  }

  function choices<K extends keyof typeof icons>(key: K, label: string, options: Record<Banner[K], string>, icon: (id: Banner[K]) => string) {
    return <div className="banner-choices" data-group={key} role="group" aria-label={t(label)}>
      <div className="banner-label">{t(label)}<span>{t(options[art[key]])}</span></div>
      <div>{(Object.keys(options) as Banner[K][]).map(id =>
        <button key={id} type="button" title={t(options[id])} aria-label={t(options[id])} aria-pressed={art[key] === id}
          onClick={() => change({ [key]: id })}>
          {id === 'none' ? <span aria-hidden="true">∅</span> : <img src={icon(id)} alt="" />}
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
        <div className="banner-hanging" data-shape={art.shape}>
          <div className="banner-rod" aria-hidden="true" />
          <img className="banner-preview" alt={t('Предпросмотр знамени')} src={bannerUrl(art)} />
        </div>
        <div className="banner-generate">
          <button type="button" disabled={!undo.length} title={t('Отменить изменение')} aria-label={t('Отменить изменение')}
            onClick={() => { setArt(undo[undo.length - 1]); setUndo(undo.slice(0, -1)) }}>↶</button>
          <button type="button" onClick={() => change(randomBanner(art))}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
              {[7,17].flatMap(x => [7,17].map(y => <circle key={x+'-'+y} cx={x} cy={y} r="1.6" />))}
              <circle cx="12" cy="12" r="1.6" />
            </svg>{t('Случайный вариант')}
          </button>
        </div>
      </div>
      <div className="banner-settings">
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
        {choices('shape', 'Форма', bannerShapes, icons.shape)}
        {choices('pattern', 'Деление поля', bannerPatterns, icons.pattern)}
        {choices('symbol', 'Символ', bannerSymbols, icons.symbol)}
        <label className="banner-size">{t('Размер символа')}
          <input type="range" min="30" max="82" value={art.scale} disabled={art.symbol === 'none'}
            onChange={event => change({ scale: event.target.valueAsNumber })} /><output>{art.scale}%</output>
        </label>
        <div className="banner-colors">
          <div className="banner-label">{t('Цвета')}</div>
          <div className="banner-palettes" role="group" aria-label={t('Готовые палитры')}>
            {bannerPalettes.map((palette, index) => <button type="button" key={palette.field}
              aria-label={t('Палитра') + ' ' + (index + 1)} onClick={() => change(palette)}
              aria-pressed={keys(swatches).every(key => palette[key] === art[key])}>
              {keys(swatches).map(key => <i key={key} style={{ background: palette[key] }} />)}
            </button>)}
          </div>
          <div className="banner-swatches">
            {keys(swatches).map(key => <label key={key}>
              <input type="color" value={art[key]} disabled={key === 'accent' && art.pattern === 'plain'}
                onChange={event => change({ [key]: event.target.value })} />{t(swatches[key])}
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
