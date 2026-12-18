import { useState } from 'react'
import type { MapFeature, RiverProfile } from '../domain/cartographer'
import { riverWidth } from '../domain/mapRivers'
import { t } from '../i18n'

export function RiverEditor({ route, at, mark, apply, cancel }: {
  route: MapFeature; at: number; mark: (at: number) => void
  apply: (size: number, profile?: RiverProfile) => void; cancel: () => void
}) {
  const mouth = route.mouth ?? 1
  const [source, setSource] = useState(String(route.profile?.sourceWidth ?? ''))
  const [size, setSize] = useState(String(route.size))
  const [length, setLength] = useState(route.profile?.mouthLength ?? 0)
  const [widths, setWidths] = useState(route.profile?.widths ?? [])
  const uniform = length === 100
  const profile = { mouthLength: length, sourceWidth: source && !uniform ? Number(source) : undefined,
    widths: widths.filter(stop => stop.at < 100 - length) }
  const position = at || 50
  function changeLength(value: number) {
    setLength(value)
    mark(Math.max(0, Math.min(position, 99 - value)))
  }
  const ends: [number, number] = [Number(source) || Number(size) * .2, Number(size)]
  if (!mouth) ends.reverse()
  const sample = riverWidth({ ...route, profile, riverWidths: ends }, (mouth ? position : 100 - position) / 100)
  function setWidth(width: number) {
    const next = widths.filter(stop => stop.at !== position)
    if (width) next.push({ at: position, width })
    setWidths(next.sort((a, b) => a.at - b.at))
  }
  return <form className="cartographer-picked map-river-profile" aria-label={t('Ширина русла')} onSubmit={event => {
    event.preventDefault()
    apply(Number(size), profile)
  }}>
    <div>
      <label>{t('Ширина истока')}
        <input type="number" min="1" max="1024" value={uniform ? size : source} disabled={uniform}
          placeholder={t('Авто') + ' · ' + Math.max(1, Math.round(Number(size) * .2))}
          onChange={e => setSource(e.target.value)} /></label>
      <label>{t('Ширина устья')}
        <input type="number" min="1" max="1024" required value={size} onChange={e => setSize(e.target.value)} /></label>
      <label>{t('Длина устья')} · {length}%
        <input type="range" min="0" max="100" value={length} onChange={e => changeLength(e.target.valueAsNumber)} /></label>
    </div>
    <label><input type="checkbox" checked={uniform} onChange={e => changeLength(e.target.checked ? 100 : 0)} />
      {t('Одинаковая ширина по всей длине')}</label>
    {length < 99 && <div>
      <label>{t('От истока')} · {position}%
        <input type="range" min="1" max={99 - length} value={position} onChange={e => mark(e.target.valueAsNumber)} /></label>
      <label>{t('Ширина в точке')}
        <input type="number" min="1" max="1024" placeholder={String(Math.max(1, Math.round(sample)))}
          value={widths.find(stop => stop.at === position)?.width ?? ''}
          onChange={e => setWidth(e.target.valueAsNumber)} /></label>
      <button type="button" onClick={() => setWidth(0)} disabled={!widths.some(stop => stop.at === position)}>{t('Убрать точку')}</button>
    </div>}
    {!!profile.widths.length && <div>{profile.widths.map(stop =>
      <button type="button" key={stop.at} aria-pressed={position === stop.at} onClick={() => mark(stop.at)}>
        {stop.at}% · {stop.width} {t('пкс')}</button>)}</div>}
    <div>
      <button type="button" onClick={() => apply(route.size)}>{t('Авто')}</button>
      <button type="button" onClick={cancel}>{t('Отмена')}</button>
      <button type="submit">{t('Применить')}</button>
    </div>
  </form>
}
