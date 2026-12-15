import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { iconGroups, powerIcons, searchPowerIcons, type PowerIcon } from '../domain/powerIcons'
import { t } from '../i18n'
import elements from '../assets/atlas/powers/elements.png'
import arcane from '../assets/atlas/powers/arcane.png'
import craft from '../assets/atlas/powers/craft.png'
import valor from '../assets/atlas/powers/valor.png'
import ruin from '../assets/atlas/powers/ruin.png'
import wards from '../assets/atlas/powers/wards.png'
import summons from '../assets/atlas/powers/summons.png'
import hexes from '../assets/atlas/powers/hexes.png'
import { StudyIcon } from './StudyIcon'
import './PowerIconPicker.css'

const spells = { ruin, wards, summons, hexes }
const shared = { elements, arcane }
const abilities = { valor, craft }
const sheets = { ...spells, ...shared, ...abilities }
const spellOrder = Object.keys(sheets) as PowerIcon['group'][]
const abilityOrder = Object.keys({ ...abilities, ...shared, ...spells }) as PowerIcon['group'][]

// Store just the selected sprite using the same portable image format as file uploads.
async function renderIcon(icon: PowerIcon) {
  const sheet = new Image()
  sheet.src = sheets[icon.group]
  await sheet.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const context = canvas.getContext('2d')
  if (!context) throw new Error()
  const cell = sheet.naturalWidth / 5
  const inset = 2
  context.drawImage(sheet, icon.column * cell + inset, icon.row * cell + inset,
    cell - 2 * inset, cell - 2 * inset, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/webp', .88)
}

type Props = { onSelect: (data: string) => void; ability?: boolean }

function IconLibrary({ onSelect, onClose, ability }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [group, setGroup] = useState<PowerIcon['group'] | ''>('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const results = searchPowerIcons(search, group)
  const order = ability ? abilityOrder : spellOrder

  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  async function select(icon: PowerIcon) {
    setBusy(true)
    setError(false)
    try {
      const image = await renderIcon(icon)
      if (dialog.current?.open) onSelect(image)
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return createPortal(<dialog className="power-library" aria-labelledby={heading} ref={dialog}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose() }}
    onKeyDown={event => event.stopPropagation()}>
    <header>
      <StudyIcon name="spark" />
      <h2 id={heading}>{t('Библиотека иконок')}</h2>
      <small aria-live="polite">{results.length} / {powerIcons.length}</small>
      <button type="button" aria-label={t('Закрыть библиотеку')} onClick={onClose}>×</button>
    </header>
    <div className="power-library-filters">
      <label><StudyIcon name="search" />
        <input type="search" value={search} placeholder={t('Поиск иконок')} aria-label={t('Поиск иконок')}
          onChange={e => setSearch(e.target.value)} />
      </label>
      <div role="group" aria-label={t('Разделы')}>
        <button type="button" aria-pressed={group === ''} onClick={() => setGroup('')}>{t('Все')}</button>
        {order.map(key => <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}>
          {t(iconGroups[key])}
        </button>)}
      </div>
    </div>
    {error && <p role="alert">{t('Не удалось открыть иконку. Попробуйте ещё раз.')}</p>}
    <div className="power-library-grid" key={group + ':' + search} aria-busy={busy}>
      {order.flatMap(key => results.filter(icon => icon.group === key).map(icon =>
        <button type="button" title={t(icon.title)} aria-label={t(icon.title)} key={icon.title}
          disabled={busy} onClick={() => select(icon)}>
          <span>
            <img src={sheets[icon.group]} alt="" loading="lazy" draggable={false}
              style={{ left: -icon.column * 100 + '%', top: -icon.row * 100 + '%' }} />
          </span>
          <small>{t(icon.title)}</small>
        </button>))}
      {!results.length && <p role="status">{t('Иконки не найдены. Измените запрос или раздел.')}</p>}
    </div>
  </dialog>, document.body)
}

export function PowerIconPicker({ onSelect, ability }: Props) {
  const [open, setOpen] = useState(false)
  return <>
    <button className="power-library-open" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <StudyIcon name="grid" />{t('Выбрать иконку')}<small>{powerIcons.length}</small>
    </button>
    {open && <IconLibrary ability={ability} onClose={() => setOpen(false)}
      onSelect={data => { onSelect(data); setOpen(false) }} />}
  </>
}
