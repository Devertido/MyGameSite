import { useRef, useState } from 'react'
import { sceneArt, skillIcons } from '../data/skillTrees'
import { t } from '../i18n'
import { prepareImage } from './prepareImage'
import { PowerIconPicker } from './PowerIconPicker'
import './TreePicture.css'

export function TreePicture({ scene = false, index, image }: { scene?: boolean; index: number; image?: string }) {
  if (image) return <img className="tree-picture" src={image} alt="" />
  const step = scene ? 2 : 4
  return <span className={scene ? 'tree-picture tree-scene-art' : 'tree-picture tree-icon-art'} aria-hidden="true"
    style={{ backgroundPosition: ((index % step) * 100 / (step - 1)) + '% ' + (Math.floor(index / step) * 100 / (step - 1)) + '%' }} />
}

type Choice = { index: number; image?: string }
export function PicturePicker({ scene = false, value, onChange, onBusyChange }: {
  scene?: boolean; value: Choice; onChange: (value: Choice) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  return <fieldset className="tree-picker" disabled={busy}>
    <legend>{t(scene ? 'Иллюстрация' : 'Значок')}</legend>
    <div className="tree-picture-options">
      {(scene ? sceneArt : skillIcons).map((name, index) =>
        <button type="button" key={name} title={t(name)} aria-label={t(name)}
          aria-pressed={!value.image && value.index === index} onClick={() => { setStatus(''); onChange({ index }) }}>
          <TreePicture index={index} scene={scene} />
        </button>)}
    </div>
    {!scene && <PowerIconPicker ability onSelect={image => { setStatus(''); onChange({ ...value, image }) }} />}
    <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={async event => {
      const picked = event.target.files?.[0]
      if (!picked) return
      event.target.value = ''
      setStatus('')
      setBusy(true)
      onBusyChange?.(true)
      try {
        const image = await prepareImage(picked, scene)
        if (file.current) onChange({ ...value, image })
      }
      catch (issue) { setStatus(issue instanceof Error ? issue.message : t('Не удалось обработать изображение.')) }
      finally {
        setBusy(false)
        if (file.current) onBusyChange?.(false)
      }
    }} />
    <button className="tree-upload" type="button" onClick={() => file.current?.click()}>
      {value.image && <img alt="" src={value.image} width="32" height="26" />}
      {busy ? t('Загрузка…') : t(value.image ? 'Заменить изображение' : 'Загрузить изображение')}
    </button>
    {status && <small role="alert">{status}</small>}
  </fieldset>
}
