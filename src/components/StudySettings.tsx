import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { t } from '../i18n'
import { cabinetLandscapes } from '../domain/cabinetLandscapes'
import { useCabinetLandscape } from '../data/useCabinetLandscape'
import type { InterfacePreferences, SetInterfacePreference } from '../data/uiPreferences'
import '../ArchiveSettings.css'
import '../AtlasSettings.css'

const MusicSettings = lazy(() => import('./MusicSettings').then(module => ({ default: module.MusicSettings })))
const NameLibraryManager = lazy(() => import('./NameLibraryManager').then(module => ({ default: module.NameLibraryManager })))

type SettingsSection = 'Оформление' | 'Библиотека' | 'База имён' | 'Данные' | 'Звук' | 'Язык' | 'Справка'
const settingsGlyphs = {
  palette: 'M12 2a10 10 0 1 0 0 20h2a2 2 0 0 0 1-4 2 2 0 0 1 0-4h4c5 0 3-12-7-12ZM7 8h.01M12 6h.01M17 8h.01M6 13h.01',
  library: 'M3 3h4v18H3zM9 3h4v18H9zM15 4l4-1 4 17-4 1zM3 7h4m2 0h4',
  names: 'M4 3h14v18H4zM8 8h6M8 12h6M8 16h4M18 5h3v16',
  data: 'M21 5c0 2-4 3-9 3S3 7 3 5s4-3 9-3 9 1 9 3Zm0 0v14c0 2-4 3-9 3s-9-1-9-3V5m0 7c0 2 4 3 9 3s9-1 9-3',
  music: 'M8 18V4l13-2v14M8 8l13-2M8 18c0 2-2 3-4 3s-3-1-3-2 2-3 4-3 3 1 3 2Zm13-2c0 2-2 3-4 3s-3-1-3-2 2-3 4-3 3 1 3 2',
  language: 'M2 5h12M8 2v3M4 5c1 6 5 9 9 11M12 5c-1 6-5 9-9 11m11 5 5-12 5 12m-8-4h6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 8a3 3 0 0 1 6 0c0 2-3 2-3 5m0 4h.01',
} as const
const sections: [SettingsSection, keyof typeof settingsGlyphs][] = [['Оформление', 'palette'], ['Библиотека', 'library'], ['База имён', 'names'], ['Данные', 'data'], ['Звук', 'music'], ['Язык', 'language'], ['Справка', 'help']]

function SettingsGlyph({ name }: { name: keyof typeof settingsGlyphs }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={settingsGlyphs[name]} /></svg>
}

function readVolume() {
  try {
    const saved = localStorage.getItem('arena-atlas:music-volume') ?? localStorage.getItem('arena-atlas:ui:music-volume')
    const value = saved === null ? NaN : Number(saved)
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 40
  } catch { return 40 }
}

export function StudySettings({ close, preferences, setPreference, preferenceError = '', dataTools, animationTarget = null }: {
  close: () => void
  preferences: InterfacePreferences
  setPreference: SetInterfacePreference
  preferenceError?: string
  dataTools?: ReactNode
  animationTarget?: HTMLDivElement | null
}) {
  const [section, setSection] = useState<SettingsSection>('Оформление')
  const [musicOpened, setMusicOpened] = useState(false)
  const [volume] = useState(readVolume)
  const { scene, choose: chooseScene, error: landscapeError } = useCabinetLandscape()
  const [localError, setLocalError] = useState('')
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))
  useEffect(() => {
    const refresh = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', refresh)
    return () => document.removeEventListener('fullscreenchange', refresh)
  }, [])

  async function toggleFullscreen() {
    setLocalError('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch { setLocalError(t('Полноэкранный режим недоступен. Попробуйте нажать F11 в браузере.')) }
  }

  return <div className="atlas-settings-layout archive-settings-migrated">
    <button className="atlas-settings-close" onClick={close} aria-label={t('Закрыть настройки')}>×</button>
    <aside><h2 id="cabinet-settings-title">{t('Настройки')}</h2><p>{t('Внешний вид, библиотека, данные и звук Атласа.')}</p>
      <nav aria-label={t('Разделы настроек')}>{sections.map(([name, icon]) => <button type="button" key={name} aria-pressed={section === name} onClick={() => { setSection(name); if (name === 'Звук') setMusicOpened(true); setLocalError('') }}><SettingsGlyph name={icon} /><span className="atlas-settings-menu-label">{t(name)}</span><span aria-hidden="true">›</span></button>)}</nav>
      <a className="atlas-settings-return" href="#" onClick={close}>← {t('Вернуться в новую версию')}</a>
    </aside>
    <section>
      <h2>{t(section)}</h2>
      {(preferenceError || localError || landscapeError) && <p className="atlas-preference-error" role="alert">{t(preferenceError || localError || landscapeError)}</p>}
      {section === 'Оформление' && <>
        <p>{t('Настройте внешний вид Атласа под свой стиль работы.')}</p>
        <div className="atlas-settings-preferences"><label className="atlas-preference-toggle"><input type="checkbox" checked={preferences.largeText} onChange={event => setPreference('largeText', event.currentTarget.checked)} />{t('Увеличенный текст')}</label>
        <button type="button" className="atlas-fullscreen-button" disabled={!document.fullscreenEnabled} aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>{t(fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран')}</button></div>
        <hr /><h3>{t('Пейзаж за окном')}</h3>
        <p className="atlas-window-scene-selection" aria-live="polite">{t('Выбранный пейзаж')}: <strong>{t(scene.title)}</strong></p>
        <div className="atlas-settings-themes atlas-window-scenes" role="group" aria-label={t('Пейзаж за окном')}>{cabinetLandscapes.map(landscape => <button type="button" key={landscape.id} aria-pressed={scene.id === landscape.id} onClick={() => { chooseScene(landscape.id); setLocalError('') }}>
          <img src={`${import.meta.env.BASE_URL}${landscape.thumbnail}`} alt="" loading="lazy" decoding="async" />
          <strong>{t(landscape.title)}</strong>{scene.id === landscape.id && <span className="atlas-theme-check" aria-hidden="true">✓</span>}
        </button>)}</div>
        <hr /><h3>{t('Фон кабинета')}</h3><img className="atlas-settings-room" src={`${import.meta.env.BASE_URL}backgrounds/cabinet-room-wide.png`} alt={t('Кабинет библиотекаря')} /><p>{t('Кабинет хранителя мира')}</p>
      </>}
      {section === 'Библиотека' && <><p>{t('Ваши книги и заметки о мире.')}</p><a className="atlas-settings-library-link" href="#book" onClick={close}>{t('Открыть библиотеку')} →</a></>}
      {section === 'Данные' && (dataTools ?? <p>{t('Резервные копии миров доступны в панели данных Атласа.')}</p>)}
      {section === 'База имён' && <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}><NameLibraryManager /></Suspense>}
      {section === 'Язык' && <><p>{t('Выберите язык интерфейса. Имена и тексты ваших записей не переводятся.')}</p>
        <div className="atlas-language-buttons" role="group" aria-label={t('Язык интерфейса')}>
          <button type="button" lang="ru" aria-pressed={preferences.language === 'ru'} onClick={() => setPreference('language', 'ru')}>Русский</button>
          <button type="button" lang="en" aria-pressed={preferences.language === 'en'} onClick={() => setPreference('language', 'en')}>English</button>
        </div>
      </>}
      {section === 'Справка' && <div className="atlas-help-content">
        <p>{t('Атлас хранит миры, справочник, книги и рабочий стол в этом браузере.')}</p>
        <ol>
          <li>{t('В справочнике выберите мир: независимые записи или один из сохранённых миров. Все разделы используют выбранный мир.')}</li>
          <li>{t('Создавайте персонажей, события, организации и летописи в соответствующих разделах. Ссылки между карточками открывают связанные записи.')}</li>
          <li>{t('Чтобы поместить событие на шкалу, сначала создайте его в разделе «События», затем выберите «Добавить событие» в хронике мира.')}</li>
          <li>{t('В летописях можно импортировать Markdown-файлы и заметки Obsidian со связями.')}</li>
          <li>{t('Настройки → Данные: общая копия восстанавливает весь Атлас, а импорт миров создаёт отдельные копии миров.')}</li>
          <li>{t('Книги Word находятся во вкладке «Книга», сборники знаний — в «Библиотеке», а заметки и связи — на «Столе».')}</li>
          <li>{t('Базу имён можно загрузить в настройках: имена появятся в подсказках при создании персонажа.')}</li>
        </ol>
        <p>{t('F11 включает полноэкранный режим в браузере. Для выхода из всплывающего окна нажмите Escape.')}</p>
      </div>}
      {/* Always mounted so playback survives switching panels and closing settings. */}
      <div hidden={section !== 'Звук'}>
        <label className="atlas-preference-toggle"><input type="checkbox" checked={preferences.musicAnimation} onChange={event => setPreference('musicAnimation', event.currentTarget.checked)} />{t('Показывать анимацию при воспроизведении музыки')}</label>
        {musicOpened && <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}><MusicSettings english={preferences.language === 'en'} initialVolume={volume} rememberVolume={next => {
          try { localStorage.setItem('arena-atlas:music-volume', String(next)); setLocalError('') }
          catch { setLocalError(t('Не удалось сохранить громкость. Она будет действовать до закрытия страницы.')) }
        }} animationTarget={preferences.musicAnimation ? animationTarget : null} /></Suspense>}
      </div>
    </section>
  </div>
}
