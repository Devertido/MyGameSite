import { memo, useId, useState } from 'react'
import { useWallObjects } from '../data/useWallObjects'
import { activateWallProject, activeWallProject, defaultProject, listWallProjects, type WallProject } from '../data/wallProjects'
import { gridStep, initialView, maxZoom, minZoom, toggleSplit, zoomView, type Point, type WallView } from '../domain/wall'
import { t } from '../i18n'
import { NoteEditor, WallLayer, type Note } from './WallLayer'
import { WallProjects } from './WallProjects'
import { WallSettings, type WallSettingsProps } from './WallSettings'
import { WallSplit } from './WallSplit'
import { useWallLayout } from './useWallLayout'
import { WallToolbar, type WallTool } from './WallToolbar'
import { useWallGestures, type PaneProps } from './useWallGestures'
import './Wall.css'

const WallGrid = memo(function WallGrid({ view, center, grid, axes }: { view: WallView; center: Point; grid: boolean; axes: boolean }) {
  const dots = useId()
  const step = gridStep(view.zoom) * view.zoom
  const x = center.x - view.x * view.zoom
  const y = center.y + view.y * view.zoom
  const showX = axes && y >= 0 && y <= center.y * 2
  const showY = axes && x >= 0 && x <= center.x * 2

  // Only the repeating tile moves. No document or SVG grows with the distance travelled.
  return <svg aria-hidden="true" className="wall-grid" width="100%" height="100%">
    {grid && <>
      <defs>
        <pattern id={dots} patternUnits="userSpaceOnUse" x={x % step - step / 2} y={y % step - step / 2}
          width={step} height={step}>
          <circle cx={step / 2} cy={step / 2} r="0.95" fill="#515765" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={'url(#' + dots + ')'} />
    </>}
    {showX && <>
      <line x2="100%" y1={y} y2={y} />
      <text x={center.x * 2 - 24} y={y - 10}>X</text>
    </>}
    {showY && <>
      <line x1={x} x2={x} y2="100%" />
      <text x={x + 10} y="26">Y</text>
    </>}
    {showX && showY && <circle cx={x} cy={y} r="3.5" stroke="#9baeee" strokeWidth="1.5" fill="#191d28" />}
  </svg>
})

function Coordinates({ point, center, onJump }: { point: Point; center: Point; onJump: (target: Point) => void }) {
  return <>
    <button className="wall-coordinates" popoverTarget="wall-jump" title={t('Перейти к координатам')} aria-label={t('Перейти к координатам')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M4 17h16m-3-3 3 3-3 3M7 20V4L4 7m3-3 3 3" />
      </svg>
      <span>X</span>{Math.round(point.x)}<span>Y</span>{Math.round(point.y)}
    </button>
    <form id="wall-jump" popover="auto" aria-label={t('Перейти к координатам')}
      onBeforeToggle={event => { if (event.newState === 'open') event.currentTarget.reset() }}
      onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        onJump({ x: Number(data.get('x')), y: Number(data.get('y')) })
        event.currentTarget.hidePopover()
      }}>
      <strong>{t('Перейти к координатам')}</strong>
      <label>X<input name="x" type="number" defaultValue={Math.round(center.x)} required min="-1000000000000" max="1000000000000" /></label>
      <label>Y<input name="y" type="number" defaultValue={Math.round(center.y)} required min="-1000000000000" max="1000000000000" /></label>
      <button type="submit">{t('Перейти')}</button>
    </form>
  </>
}

function WallViewport(props: PaneProps & { grid: boolean; axes: boolean; side: 'left' | 'right'; split: boolean }) {
  const { grid, axes, center, left, view, active, side, split, tool, wall, setView } = props
  const { coordinates, handlers, layer } = useWallGestures(props)
  const label = side === 'left' ? 'Левая часть стены' : 'Правая часть стены'
  return <>
    <div id={'wall-' + side} className="wall-surface" {...handlers} tabIndex={0} role="region"
      aria-label={t(split ? label : 'Стена')} data-active={split && active} data-tool={tool}
      style={{ left, width: center.x * 2 }}>
      <WallGrid view={view} center={center} grid={grid} axes={axes} />
      <WallLayer view={view} center={center} objects={wall.objects} {...layer} />
    </div>
    {active && <>
      <Coordinates center={view} point={coordinates} onJump={target => setView(v => ({ ...target, zoom: v.zoom }))} />
      <div className="wall-panel wall-zoom" role="group" aria-label={t('Масштаб')}>
        <button disabled={view.zoom <= minZoom} onClick={() => setView(v => zoomView(v, v.zoom / 1.25))}
          aria-label={t('Уменьшить масштаб')} title={t('Уменьшить масштаб')}>−</button>
        <button className="wall-percent" onClick={() => setView(v => zoomView(v, 1))} title={t('Масштаб 100%')}>
          {Math.round(view.zoom * 100)}%
        </button>
        <button disabled={view.zoom >= maxZoom} onClick={() => setView(v => zoomView(v, v.zoom * 1.25))}
          aria-label={t('Увеличить масштаб')} title={t('Увеличить масштаб')}>+</button>
        <span className="wall-divider" />
        <button onClick={() => setView(() => initialView)} title={t('Вернуть начальный вид')} aria-label={t('Вернуть начальный вид')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
    </>}
  </>
}

function WallWorkspace({ settings, project, openProjects }: {
  settings: WallSettingsProps; project: WallProject; openProjects: () => void
}) {
  const { workspace, layout, setLayout, width, height, bounds } = useWallLayout(project.id)
  const [tool, setTool] = useState<WallTool>('pan')
  const [note, edit] = useState<Note | null>(null)
  const wall = useWallObjects(project)
  const split = !!layout.right
  const halfGap = 7

  function pane(side: 'left' | 'right', view: WallView, left: number, paneWidth: number) {
    return <WallViewport side={side} split={split} active={layout.active === side}
      activate={() => setLayout(state => state.active === side ? state : { ...state, active: side })}
      left={left} center={{ x: Math.max(0, paneWidth) / 2, y: height / 2 }} view={view}
      setView={update => setLayout(state => {
        const current = state[side]
        return current ? { ...state, [side]: update(current) } : state
      })}
      grid={settings.preferences.wallGrid} axes={settings.preferences.wallAxes}
      wall={wall} tool={tool} edit={edit} />
  }

  return <>
    <header className="wall-header">
      <h1 className="wall-title">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path fill="#819bf8" d="M16 0 20 12 32 16 20 20 16 32 12 20 0 16 12 12Z" />
          <path fill="#d8e2ff" d="M16 0v16L12 12Zm0 16 4-4 12 4Zm0 0v16l4-12Zm0 0-4 4-12-4Z" />
        </svg>
        {t('Стена')}
        <button className="wall-project-trigger" onClick={openProjects} aria-haspopup="dialog" title={t('Мои проекты')}
          aria-label={t('Мои проекты')}>
          <span>{project.id === defaultProject.id ? t('Мои проекты') : project.name}</span>
          <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </h1>
      <WallSettings {...settings} onProjects={openProjects} />
    </header>
    <div ref={workspace} className="wall-workspace">
      {pane('left', layout.left, 0, split ? bounds.position - halfGap : width)}
      {layout.right && pane('right', layout.right, bounds.position + halfGap, width - bounds.position - halfGap)}
      {split && width > 0 && <WallSplit {...bounds} onMove={x => setLayout(state => ({ ...state, ratio: x / width }))} />}
    </div>
    <WallToolbar tool={tool} onTool={setTool} split={split} onSplit={() => setLayout(toggleSplit)}
      undo={wall.undo} redo={wall.redo} canUndo={wall.canUndo} canRedo={wall.canRedo} />
    {note && <NoteEditor note={note} error={wall.error} onCancel={() => edit(null)} onSave={value => {
      if (wall.put(value)) return
      edit(null)
      setTool('select')
    }} />}
    {!note && wall.error && <p role="alert" className="wall-error">{t(wall.error)}</p>}
  </>
}

export function Wall(settings: WallSettingsProps) {
  const [project, setProject] = useState(() => activeWallProject())
  const [menu, setMenu] = useState<'projects' | 'create' | null>(null)
  const [error, setError] = useState('')
  const projects = listWallProjects().sort((a, b) => a.name.localeCompare(b.name, settings.preferences.language)
    || a.id.localeCompare(b.id))

  function openWall(next: WallProject) {
    setError('')
    try {
      activateWallProject(next)
      setProject(next)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Не удалось открыть проект.')
    }
  }

  return <main className="atlas-wall" aria-label={t('Стена')}>
    <aside className="wall-elements" aria-labelledby="wall-elements-title">
      <div className="wall-elements-heading">
        <h2 id="wall-elements-title">{t('Элементы')}</h2>
        <button type="button" aria-label={t('Создать стену')} title={t('Создать стену')}
          aria-haspopup="dialog" onClick={() => setMenu('create')}>+</button>
      </div>
      <ul>
        {projects.map(item => {
          const name = item.id === defaultProject.id ? t(item.name) : item.name
          return <li key={item.id}>
            <button type="button" title={name} aria-current={item.id === project?.id || undefined} onClick={() => openWall(item)}>
              {name}
            </button>
          </li>
        })}
      </ul>
      {error && <p role="alert">{t(error)}</p>}
    </aside>
    {project
      ? <WallWorkspace key={project.id} settings={settings} project={project} openProjects={() => setMenu('projects')} />
      : <div className="wall-welcome">
        <div>
          <button className="project-action primary" aria-haspopup="dialog" onClick={() => setMenu('create')}>{t('Создать стену')}</button>
          <button className="project-action" aria-haspopup="dialog" onClick={() => setMenu('projects')}>
            {t('Мои проекты')}
          </button>
        </div>
      </div>}
    {menu && <WallProjects language={settings.preferences.language} current={project} createWall={menu === 'create'} onClose={() => setMenu(null)}
      onOpen={next => { setError(''); setProject(next); setMenu(null) }} />}
  </main>
}
