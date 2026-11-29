import { useEffect, useState, type ReactNode } from 'react'
import { MusicSettings } from './MusicSettings'
import { NameLibraryManager } from './NameLibraryManager'
import { t } from '../i18n'
import type { InterfacePreferences, SetInterfacePreference } from '../data/uiPreferences'
import '../ArchiveSettings.css'

type SettingsSection = 'Оформление' | 'Библиотека' | 'База имён' | 'Данные' | 'Звук' | 'Язык' | 'Справка'
const sections: [SettingsSection, string][] = [['Оформление', '✥'], ['Библиотека', '▥'], ['База имён', '✎'], ['Данные', '▤'], ['Звук', '♫'], ['Язык', '文'], ['Справка', '?']]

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
  const [volume] = useState(readVolume)
  const [scene, setScene] = useState(() => { try { return localStorage.getItem('arena-atlas:cabinet-landscape:v1') ?? 'world-portal' } catch { return 'world-portal' } })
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
      <nav aria-label={t('Разделы настроек')}>{sections.map(([name, icon]) => <button type="button" key={name} aria-pressed={section === name} onClick={() => { setSection(name); setLocalError('') }}><span aria-hidden="true">{icon}</span>{t(name)}<span aria-hidden="true">›</span></button>)}</nav>
    </aside>
    <section>
      <h2>{t(section)}</h2>
      {(preferenceError || localError) && <p className="atlas-preference-error" role="alert">{t(preferenceError || localError)}</p>}
      {section === 'Оформление' && <>
        <p>{t('Настройте внешний вид Атласа под свой стиль работы.')}</p>
        <label className="atlas-preference-toggle"><input type="checkbox" checked={preferences.largeText} onChange={event => setPreference('largeText', event.currentTarget.checked)} />{t('Увеличенный текст')}</label>
        <button type="button" className="atlas-fullscreen-button" disabled={!document.fullscreenEnabled} aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>{t(fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран')}</button>
        <hr /><h3>{t('Пейзаж за окном')}</h3>
        <div className="atlas-settings-themes">{[['world-portal', 'Долина замков'], ['constellation', 'Небесный мир']].map(([id, title]) => <button type="button" key={id} aria-pressed={scene === id} onClick={() => {
          setScene(id)
          try { localStorage.setItem('arena-atlas:cabinet-landscape:v1', id); setLocalError('') }
          catch { setLocalError(t('Не удалось сохранить пейзаж. Он будет действовать до закрытия страницы.')) }
          window.dispatchEvent(new CustomEvent('atlas-landscape', { detail: id }))
        }}><img src={`${import.meta.env.BASE_URL}backgrounds/${id}.png`} alt="" /><strong>{t(title)}</strong>{scene === id && <span className="atlas-theme-check" aria-hidden="true">✓</span>}</button>)}</div>
        <hr /><h3>{t('Фон кабинета')}</h3><img className="atlas-settings-room" src={`${import.meta.env.BASE_URL}backgrounds/cabinet-room-wide.png`} alt={t('Кабинет библиотекаря')} /><p>{t('Кабинет хранителя мира')}</p>
      </>}
      {section === 'Библиотека' && <><p>{t('Ваши книги и заметки о мире.')}</p><a href="#book" onClick={close}>{t('Открыть библиотеку')} →</a></>}
      {section === 'Данные' && (dataTools ?? <p>{t('Резервные копии миров доступны в панели данных Атласа.')}</p>)}
      {section === 'База имён' && <NameLibraryManager />}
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
          <li>{t('Сохраняйте резервные копии через Настройки → Данные. Импорт создаёт отдельные копии миров.')}</li>
          <li>{t('Книги Word находятся во вкладке «Книга», сборники знаний — в «Библиотеке», а заметки и связи — на «Столе».')}</li>
          <li>{t('Базу имён можно загрузить в настройках: имена появятся в подсказках при создании персонажа.')}</li>
        </ol>
        <p>{t('F11 включает полноэкранный режим в браузере. Для выхода из всплывающего окна нажмите Escape.')}</p>
      </div>}
      {/* Always mounted so playback survives switching panels and closing settings. */}
      <div hidden={section !== 'Звук'}>
        <label className="atlas-preference-toggle"><input type="checkbox" checked={preferences.musicAnimation} onChange={event => setPreference('musicAnimation', event.currentTarget.checked)} />{t('Показывать анимацию при воспроизведении музыки')}</label>
        <MusicSettings english={preferences.language === 'en'} initialVolume={volume} rememberVolume={next => {
          try { localStorage.setItem('arena-atlas:music-volume', String(next)); setLocalError('') }
          catch { setLocalError(t('Не удалось сохранить громкость. Она будет действовать до закрытия страницы.')) }
        }} buttonTarget={null} animationTarget={preferences.musicAnimation ? animationTarget : null} />
      </div>
    </section>
  </div>
}
