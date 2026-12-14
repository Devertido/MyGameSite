import { useRef } from 'react'
import { version } from '../../package.json'
import type { useInterfacePreferences } from '../data/uiPreferences'
import { wallModules } from '../domain/wallModules'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './WallModules.css'

export type WallSettingsProps = ReturnType<typeof useInterfacePreferences>

export function WallSettings({ preferences, setPreference, error, onProjects, onWalls, onProjectSettings }: WallSettingsProps & {
  onProjects: () => void; onWalls?: () => void; onProjectSettings?: () => void
}) {
  const menu = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const { checkedModules } = preferences

  function openSettings() {
    menu.current?.hidePopover()
    dialog.current?.showModal()
  }

  return <>
    <div className="wall-panel wall-tools">
      {import.meta.env.DEV && <small className="wall-build-version">{version}</small>}
      <button aria-label={t('Точечная сетка')} title={t('Точечная сетка')} aria-pressed={preferences.wallGrid}
        onClick={() => setPreference('wallGrid', !preferences.wallGrid)}>
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          {[4, 10, 16].map(y => [4, 10, 16].map(x => <circle key={x} cx={x} cy={y} r="1.35" />))}
        </svg>
      </button>
      <span className="wall-divider" />
      <button className="wall-gear" popoverTarget="wall-menu" aria-label={t('Настройки')} title={t('Настройки')}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10.4 1h3.2l.64 2.65q1.12.3 2.07.86l2.33-1.42 2.27 2.27-1.42 2.33q.56.95.86 2.07L23 10.4v3.2l-2.65.64q-.3 1.12-.86 2.07l1.42 2.33-2.27 2.27-2.33-1.42q-.95.56-2.07.86L13.6 23h-3.2l-.64-2.65q-1.12-.3-2.07-.86l-2.33 1.42-2.27-2.27 1.42-2.33q-.56-.95-.86-2.07L1 13.6v-3.2l2.65-.64q.3-1.12.86-2.07L3.09 5.36l2.27-2.27 2.33 1.42q.95-.56 2.07-.86ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10" />
        </svg>
      </button>
    </div>

    <nav ref={menu} id="wall-menu" popover="auto" aria-label={t('Настройки')}>
      <header><strong>{t('Настройки')}</strong><small>{version}</small></header>
      <button onClick={() => { menu.current?.hidePopover(); onProjects() }} aria-haspopup="dialog">
        <StudyIcon name="library" />
        {t('Мои проекты')}
        <StudyIcon name="chevron" />
      </button>
      {onWalls && <button onClick={() => { menu.current?.hidePopover(); onWalls() }} aria-haspopup="dialog">
        <StudyIcon name="compass" />
        {t('Стены проекта')}
        <StudyIcon name="chevron" />
      </button>}
      {onProjectSettings && <button onClick={() => { menu.current?.hidePopover(); onProjectSettings() }} aria-haspopup="dialog">
        <StudyIcon name="gear" />
        {t('Настройки проекта')}
        <StudyIcon name="chevron" />
      </button>}
      <button onClick={openSettings} aria-haspopup="dialog">
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M3 7h4m6 0h8M3 17h8m6 0h4" /><circle cx="10" cy="7" r="3" /><circle cx="14" cy="17" r="3" />
        </svg>
        {t('Настройки приложения')}
        <StudyIcon name="chevron" />
      </button>
      <a href="#cabinet">
        <StudyIcon name="archive" />
        <span>{t('Архив')}<small>{t('Старая версия Атласа')}</small></span>
        <StudyIcon name="chevron" />
      </a>
    </nav>

    <dialog ref={dialog} className="wall-settings" aria-labelledby="wall-settings-title">
      <header>
        <h2 id="wall-settings-title">{t('Настройки приложения')}</h2>
        <button aria-label={t('Закрыть настройки')} onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5l10 10M5 15 15 5" />
          </svg>
        </button>
      </header>
      <div className="wall-settings-body">
        <div className="wall-preferences">
          <h3>{t('Интерфейс')}</h3>
          <label>{t('Язык интерфейса')}
            <select value={preferences.language} onChange={event => setPreference('language', event.target.value === 'en' ? 'en' : 'ru')}>
              <option lang="ru" value="ru">Русский</option>
              <option lang="en" value="en">English</option>
            </select>
          </label>
          <label>{t('Увеличенный текст')}
            <input type="checkbox" role="switch" checked={preferences.largeText} onChange={event => setPreference('largeText', event.target.checked)} />
          </label>
          <h3>{t('Стена')}</h3>
          <label>{t('Точечная сетка')}
            <input type="checkbox" role="switch" checked={preferences.wallGrid} onChange={event => setPreference('wallGrid', event.target.checked)} />
          </label>
          <label>{t('Оси X и Y')}
            <input type="checkbox" role="switch" checked={preferences.wallAxes} onChange={event => setPreference('wallAxes', event.target.checked)} />
          </label>
          <p>{t('Перетаскивайте поле мышью или пальцем. Для изменения масштаба используйте колесо мыши или жест двумя пальцами.')}</p>
          <p>{t('Стрелки перемещают поле, клавиша Home возвращает к началу координат.')}</p>
          {error && <p role="alert">{t(error)}</p>}
        </div>
        <section className="wall-modules" aria-labelledby="wall-modules-title">
          <h3 id="wall-modules-title">{t('Список модулей')}</h3>
          <ol>
            {wallModules.map(([id, name, icon], index) => (
              <li key={id} aria-current={id === 'wall' ? 'true' : undefined}>
                <label>
                  <span className="wall-module-number" aria-hidden="true">{index + 1}</span>
                  <StudyIcon name={icon} />
                  <span>{t(name)}</span>
                  <input type="checkbox" value={id} checked={checkedModules.includes(id)}
                    onChange={event => setPreference('checkedModules', event.target.checked
                      ? [...checkedModules, id]
                      : checkedModules.filter(key => key !== id))} />
                </label>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </dialog>
  </>
}
