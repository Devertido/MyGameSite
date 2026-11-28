import SiteNavigation from './SiteNavigation'
import { version } from '../package.json'
import { useRef, useState } from 'react'

const backgrounds = [
  { id: 'constellation', title: 'Снежный атлас' },
  { id: 'world-portal', title: 'Город над долиной' },
  { id: 'autumn', title: 'Осенний замок' },
  { id: 'library', title: 'Кабинет библиотекаря' },
]
const backgroundKey = 'atlas-home-background'
const backgroundUrl = (id: string) => `${import.meta.env.BASE_URL}backgrounds/${id}.png`

export default function SiteEntry() {
  const settings = useRef<HTMLDialogElement>(null)
  const [background, setBackground] = useState(() => {
    try {
      const saved = localStorage.getItem(backgroundKey)
      return backgrounds.some(({ id }) => id === saved) ? saved! : ''
    } catch { return '' }
  })
  const [saveError, setSaveError] = useState(false)
  function selectBackground(id: string) {
    setBackground(id)
    try {
      localStorage.setItem(backgroundKey, id)
      setSaveError(false)
    } catch { setSaveError(true) }
  }
  const url = new URL(window.location.href)
  const archived = url.searchParams.get('archive') === '1'
  const destination = new URL(url)
  if (archived) {
    destination.searchParams.delete('archive')
    destination.hash = ''
  } else {
    destination.searchParams.set('archive', '1')
    if (!destination.hash) destination.hash = 'timeline'
  }

  return archived ? (
    <>
      <SiteNavigation />
      <a className="site-entry-link" href={destination.href}>На главную</a>
    </>
  ) : (
    <main className="blank-home" aria-label="Главная страница"
      style={background ? { backgroundImage: `url("${backgroundUrl(background)}")` } : undefined}>
      <span className="home-version" lang="en">Version {version}</span>
      <button className="home-settings-button" type="button" aria-label="Настройки" title="Настройки"
        onClick={() => settings.current?.showModal()}><span aria-hidden="true">⚙</span></button>
      <dialog className="home-settings-dialog" ref={settings} aria-labelledby="home-settings-title">
        <h2 id="home-settings-title">Настройки</h2>
        <fieldset>
          <legend>Основной фон</legend>
          <div className="home-background-options">
            {[{ id: '', title: 'Белый фон' }, ...backgrounds].map(({ id, title }) => (
              <label className="home-background-option" key={id}>
                {id ? <img src={backgroundUrl(id)} alt="" loading="lazy" /> : <span className="home-white-preview" />}
                <span><input type="checkbox" checked={background === id}
                  onChange={() => selectBackground(background === id ? '' : id)} /> {title}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {saveError && <p role="status">Не удалось сохранить выбор в браузере. Фон применён до перезагрузки.</p>}
        <button type="button" onClick={() => settings.current?.close()}>Закрыть</button>
      </dialog>
      <a className="site-entry-link" href={destination.href}>Архив</a>
    </main>
  )
}
