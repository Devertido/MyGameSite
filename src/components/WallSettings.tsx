import { useRef, useState } from 'react'
import { archiveWorkspaceVersion } from '../domain/atlasRoute'
import type { useInterfacePreferences } from '../data/uiPreferences'
import { wallModules, type WallModuleId } from '../domain/wallModules'
import { interfaceThemes, isInterfaceTheme } from '../domain/interfaceThemes'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './WallModules.css'

export type WallSettingsProps = ReturnType<typeof useInterfacePreferences>

export function WallSettings({ preferences, setPreference, error, onProjects, onWalls, onProjectSettings }: WallSettingsProps & {
  onProjects: () => void; onWalls?: () => void; onProjectSettings?: () => void
}) {
  const menu = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [selectedId, setSelectedId] = useState<WallModuleId>('wall')
  const { checkedModules, moduleNames } = preferences
  const selected = wallModules.find(([id]) => id === selectedId) ?? wallModules[0]

  function openSettings() {
    menu.current?.hidePopover()
    dialog.current?.showModal()
  }

  return <>
    <div className="wall-panel wall-tools">
      <small className="wall-build-version">{archiveWorkspaceVersion}</small>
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
      <header><strong>{t('Настройки')}</strong><small>{archiveWorkspaceVersion}</small></header>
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
          <label>{t('Тема по умолчанию')}
            <select value={preferences.theme} onChange={event => {
              const value = event.target.value
              if (isInterfaceTheme(value)) setPreference('theme', value)
            }}>
              {interfaceThemes.map(theme => <option key={theme.id} value={theme.id}>{t(theme.name)}</option>)}
            </select>
          </label>
          <section id="wall-module-settings" aria-labelledby="wall-module-settings-title">
            <h3 id="wall-module-settings-title">{t(selected[1])}</h3>
            <form key={selectedId} className="wall-module-settings-form" onSubmit={event => {
              event.preventDefault()
              const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
              const next = { ...moduleNames }
              if (name) next[selectedId] = name
              else delete next[selectedId]
              setPreference('moduleNames', next)
            }}>
              <label>{t('Название в списке')}
                <input name="name" type="text" defaultValue={moduleNames[selectedId] ?? ''} maxLength={60} placeholder={t(selected[1])} />
              </label>
              <button type="submit">{t('Сохранить')}</button>
            </form>
            {selectedId === 'wall' && <>
              <label>{t('Точечная сетка')}
                <input type="checkbox" role="switch" checked={preferences.wallGrid} onChange={event => setPreference('wallGrid', event.target.checked)} />
              </label>
              <label>{t('Оси X и Y')}
                <input type="checkbox" role="switch" checked={preferences.wallAxes} onChange={event => setPreference('wallAxes', event.target.checked)} />
              </label>
              <p>{t('Перетаскивайте поле мышью или пальцем. Для изменения масштаба используйте колесо мыши или жест двумя пальцами.')}</p>
              <p>{t('Стрелки перемещают поле, клавиша Home возвращает к началу координат.')}</p>
            </>}
          </section>
          {error && <p role="alert">{t(error)}</p>}
        </div>
        <section className="wall-modules" aria-labelledby="wall-modules-title">
          <h3 id="wall-modules-title">{t('Список модулей')}</h3>
          <ol>
            {wallModules.map(([id, name, icon], index) => (
              <li key={id} data-selected={id === selectedId}>
                <button type="button" aria-current={id === selectedId ? 'true' : undefined}
                  aria-controls="wall-module-settings" onClick={() => setSelectedId(id)}>
                  <span className="wall-module-number" aria-hidden="true">{index + 1}</span>
                  <StudyIcon name={icon} />
                  <span>{moduleNames[id] ?? t(name)}</span>
                </button>
                <input type="checkbox" value={id} checked={checkedModules.includes(id)} aria-label={t('Включить модуль') + ' «' + t(name) + '»'}
                    onChange={event => setPreference('checkedModules', event.target.checked
                      ? [...checkedModules, id]
                      : checkedModules.filter(key => key !== id))} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </dialog>
  </>
}
