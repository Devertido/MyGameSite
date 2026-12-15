import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { prerequisiteOptions, type SkillNode, type SkillTree } from '../data/skillTrees'
import { appendEntry, bridgeScenes, changeWire, positionScenes, sceneForSave, sceneTypes, storyLayout, storySaveError,
  type Camera, type Point, type SceneDraft, type Wire } from '../domain/storyGraph'
import { t } from '../i18n'
import { StoryCanvas } from './StoryCanvas'
import { StudyIcon } from './StudyIcon'
import { PicturePicker } from './TreePicture'
import './AtlasStoryGraph.css'

type Editor = SceneDraft & { original?: SkillNode; modified?: boolean; saved?: boolean; uploading?: boolean; invalidName?: boolean }

function fields(node: SkillNode | undefined) {
  return node && JSON.stringify(node, (key, value) => key === 'position' ? undefined : value)
}

function countLabel(n: number, forms: [string, string, string]) {
  const plural = new Intl.PluralRules('ru').select(n)
  return n + ' ' + t(forms[plural === 'one' ? 0 : plural === 'few' ? 1 : 2])
}

function SceneEntries({ items, suggestions, value, onPending, onUpdate }: {
  items: string[]; suggestions?: string[]; onUpdate: (items: string[]) => void
  value?: string; onPending: (value?: string) => void
}) {
  const id = useId()
  const addLabel = t(suggestions ? 'Добавить участника' : 'Добавить метку')
  function append() {
    if (!value?.trim()) return
    onUpdate(appendEntry(items, value) ?? items)
    onPending()
  }
  return <div className={suggestions ? 'story-members' : 'story-tags'}>
    <div><StudyIcon name={suggestions ? 'people' : 'tag'} />{t(suggestions ? 'Участники' : 'Метки')}</div>
    {items.map((item, index) => <span key={index}>
      {suggestions && <StudyIcon name="person" />}{item}
      <button type="button" aria-label={t('Убрать') + ' ' + item} onClick={() => onUpdate(items.filter((_, i) => i !== index))}>×</button>
    </span>)}
    {value !== undefined ? <div>
      <input autoFocus aria-label={addLabel} list={suggestions && id} value={value} onChange={e => onPending(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); append() }
          if (e.key === 'Escape') { e.stopPropagation(); onPending() }
        }} />
      {suggestions && <datalist id={id}>{suggestions.map((name, i) => <option key={i} value={name} />)}</datalist>}
      <button type="button" aria-label={t('Добавить')} disabled={!value.trim()} onClick={append}>✓</button>
      <button type="button" aria-label={t('Отмена')} onClick={() => onPending()}>×</button>
    </div> : <button type="button" onClick={() => onPending('')}><StudyIcon name="plus" />{addLabel}</button>}
  </div>
}

export function AtlasStoryGraph({ tree, onSave, characters }: {
  tree: SkillTree; onSave: (next: SkillTree) => void; characters: string[]
}) {
  const [editor, setEditor] = useState<Editor | undefined>(() => tree.nodes.length
    ? { original: tree.nodes[0], draft: tree.nodes[0] } : undefined)
  const branches = tree.nodes.filter(node => node.scene === 'choice').length
  const [camera, setCamera] = useState<Camera | null>(null)
  const [snap, setSnap] = useState(false)
  const [error, setError] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const feedbackId = useId()
  const layout = useMemo(() => storyLayout(tree.nodes), [tree.nodes])
  const draft = editor?.draft
  const current = draft && layout.get(draft.id)?.node
  const stale = fields(editor?.original) !== fields(current)
  const warning = stale ? 'Сцена изменилась в другом окне. Скопируйте правки и выберите сцену заново.'
    : editor?.invalidName ? 'Введите название сцены.' : error
  const options = draft ? prerequisiteOptions(tree.nodes, draft.id) : []

  function save(nodes: SkillNode[]) {
    try {
      const targets = new Map(nodes.map(node => [node.id, node.links]))
      const cleaned = nodes.map(node => node.choices ? { ...node,
        choices: node.choices.filter(choice => targets.get(choice.target)?.includes(node.id)),
      } : node)
      onSave({ ...tree, nodes: cleaned })
      setError('')
      return cleaned
    } catch (issue) {
      setError(storySaveError(issue))
    }
  }

  function switchEditor(next?: Editor) {
    const dirty = editor && (editor.participant?.trim() || editor.tag?.trim() || editor.uploading ||
      (editor.original ? fields(editor.draft) !== fields(editor.original) : editor.modified))
    if (dirty && !window.confirm(t('Закрыть сцену без сохранения изменений?'))) return
    setEditor(next)
    setError('')
  }

  function create(parent?: string, position?: Point) {
    switchEditor({ draft: { id: crypto.randomUUID(), name: '', description: '', scene: 'scene',
      links: parent ? [parent] : [], position, level: 1, cost: 0, parentId: '' } })
  }
  function updateEditor(change: Partial<Editor>) {
    setError('')
    setEditor(prev => prev && { ...prev, saved: false, ...change })
  }
  function edit(change: Partial<SkillNode>) {
    setError('')
    setEditor(prev => prev && {
      ...prev, saved: false, modified: true, invalidName: change.name === undefined && prev.invalidName,
      draft: { ...prev.draft, ...change },
    })
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || stale || editor.uploading) return
    if (!editor.draft.name.trim()) {
      updateEditor({ invalidName: true })
      nameInput.current?.focus()
      return
    }
    const node = sceneForSave(editor, layout)
    const nodes = positionScenes(layout)
    const saved = save(current ? nodes.map(item => item.id === node.id ? node : item) : [...nodes, node])
    const stored = saved?.find(item => item.id === node.id)
    if (stored) {
      if (!current && !editor.draft.position) setCamera(null)
      setEditor({ original: stored, draft: stored, saved: true })
    }
  }
  function remove() {
    if (!current || stale || !window.confirm(t('Удалить эту сцену?'))) return
    const nodes = positionScenes(layout).filter(node => node.id !== current.id).map(node =>
      ({ ...node, links: node.links?.filter(id => id !== current.id) }))
    if (save(nodes)) setEditor(undefined)
  }
  function link(wire: Wire, detach = false) {
    try {
      const previous = positionScenes(layout)
      const nodes = changeWire(previous, wire, detach)
      if (nodes === previous) { setError('Эта связь уже существует.'); return }
      if (!save(nodes) || !editor || stale) return
      if (detach && editor.draft.id === wire.from && editor.draft.choices) {
        const choices = editor.draft.choices.filter(choice => choice.target !== wire.to)
        setEditor({ ...editor, original: nodes.find(node => node.id === wire.from), draft: { ...editor.draft, choices } })
      }
      if (editor.draft.id !== wire.to) return
      const links = (editor.draft.links ?? []).filter(id => id !== wire.from)
      if (!detach) links.push(wire.from)
      setEditor({ ...editor, original: nodes.find(node => node.id === wire.to), draft: { ...editor.draft, links } })
    } catch (issue) { setError(storySaveError(issue)) }
  }

  return <section className="atlas-story" aria-label={tree.name}>
    <div className="story-toolbar">
      <StudyIcon name="branch" />
      <div className="story-heading">
        <h2>{t('Сюжет')}: {tree.name}</h2>
        <small>{t('Основная линия')} · {countLabel(tree.nodes.length - branches, ['сцена','сцены','сцен'])} · {countLabel(branches, ['развилка','развилки','развилок'])}</small>
      </div>
      <button type="button" className="story-primary" aria-label={t('Добавить сцену')} title={t('Добавить сцену')}
        onClick={() => create(current?.id)}><StudyIcon name="plus" /><span>{t('Добавить сцену')}</span></button>
      <details className="story-menu" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}>
        <summary aria-label={t('Настройки сюжета')}>•••</summary>
        <div>
          <button type="button" disabled={!tree.nodes.length} onClick={e => {
            e.currentTarget.closest('details')!.open = false
            if (save(positionScenes(storyLayout(tree.nodes, true)))) setCamera(null)
          }}><StudyIcon name="skills" />{t('Выровнять узлы')}</button>
          <button type="button" aria-pressed={snap} onClick={() => setSnap(!snap)}>
            <StudyIcon name="grid" />{t('Привязка к сетке')}
          </button>
        </div>
      </details>
    </div>
    <div className="story-content">
      <StoryCanvas layout={layout} snap={snap} selected={draft?.id} camera={camera} onView={setCamera}
        onSelect={node => {
          if (node && node.id === draft?.id && !stale) return
          switchEditor(node ? { original: node, draft: node } : undefined)
        }}
        onCreate={create} onWire={link} onDelete={current && !stale ? remove : undefined}
        onExample={() => {
          const nodes = bridgeScenes()
          if (save(nodes)) { setEditor({ original: nodes[0], draft: nodes[0] }); setCamera(null) }
        }}
        onMove={(id, position) => save(positionScenes(layout).map(item => item.id === id ? { ...item, position } : item))} />
      {draft && <form className="story-editor" onSubmit={submit} key={draft.id} noValidate
        onKeyDown={event => { if (event.key === 'Escape') switchEditor() }}>
        <div className="story-editor-heading"><StudyIcon name={draft.scene === 'choice' ? 'branch' : 'film'} />
          <strong>{editor.original ? t(sceneTypes[draft.scene ?? 'scene']) + ': ' + draft.name : t('Новая сцена')}</strong>
          <button type="button" aria-label={t('Закрыть')} onClick={() => switchEditor()}>×</button></div>
        <label>{t('Название')}<input ref={nameInput} autoFocus={!current} required maxLength={120} value={draft.name}
          aria-invalid={editor.invalidName} aria-describedby={editor.invalidName ? feedbackId : undefined}
          onChange={e => edit({ name: e.target.value })} /></label>
        <label>{t('Описание')}<textarea rows={4} value={draft.description} onChange={e => edit({ description: e.target.value })} /></label>
        {draft.scene === 'choice' ? <fieldset>
          <legend>{t('Варианты решения')}</legend>
          {layout.get(draft.id)?.children.length ? layout.get(draft.id)!.children.map(child =>
            <label className="story-choice" key={child.id}>{child.name}
              <input placeholder={child.name} value={draft.choices?.find(item => item.target === child.id)?.label ?? ''}
                onChange={e => edit({ choices: [...(draft.choices ?? []).filter(item => item.target !== child.id),
                  { target: child.id, label: e.target.value }] })} />
            </label>) : <small>{t('Соедините выход с другой сценой, чтобы подписать вариант.')}</small>}
        </fieldset> : <>
          <SceneEntries items={draft.participants ?? []} suggestions={characters} value={editor.participant}
            onPending={participant => updateEditor({ participant })} onUpdate={participants => edit({ participants })} />
          <details><summary><StudyIcon name="message" />{t('Реплики')} ({draft.lines?.length ?? 0})</summary>
            <textarea rows={5} aria-label={t('Реплики')} placeholder={t('Каждая реплика с новой строки')}
              value={draft.lines?.join('\n') ?? ''} onChange={e => edit({ lines: e.target.value.split('\n') })} />
          </details>
        </>}
        <SceneEntries items={draft.tags ?? []} value={editor.tag} onPending={tag => updateEditor({ tag })}
          onUpdate={tags => edit({ tags })} />
        <label>{t('Тип узла')}<select disabled={editor.uploading} value={draft.scene ?? 'scene'} onChange={e => edit({ scene: e.target.value as SkillNode['scene'] })}>
          {Object.entries(sceneTypes).map(([type, name]) => <option key={type} value={type}>{t(name)}</option>)}
        </select></label>
        {draft.scene !== 'choice' && <details><summary>{t('Иллюстрация')}</summary>
          <PicturePicker scene value={{ index: draft.art ?? 3, image: draft.image }}
            onBusyChange={uploading => updateEditor({ uploading })}
            onChange={({ index, image }) => edit({ art: index, image })} />
        </details>}
        {options.length > 0 && <details><summary>{t('Предыдущие сцены')} ({draft.links?.length ?? 0})</summary>
          <fieldset>{options.map(node => <label key={node.id}>
            <input type="checkbox" checked={draft.links?.includes(node.id) ?? false} onChange={event =>
              edit({ links: event.target.checked ? [...(draft.links ?? []), node.id] : draft.links?.filter(id => id !== node.id) })} />
            {node.name}</label>)}</fieldset>
        </details>}
        <div className="story-actions">
          {warning ? <div className="story-feedback" role="alert" id={feedbackId}>{t(warning)}</div>
            : editor.uploading ? <div className="story-feedback" role="status">{t('Подождите, иллюстрация загружается.')}</div>
            : editor.saved && <div className="story-feedback story-saved" role="status">{t('Изменения сохранены.')}</div>}
          <button type="submit" className="story-primary" disabled={stale || editor.uploading}>{t('Сохранить')}</button>
          {current && !stale && <button type="button" className="story-delete" onClick={remove}>{t('Удалить')}</button>}
        </div>
      </form>}
      {!draft && error && <button className="story-error" type="button" onClick={() => setError('')}><span role="alert">{t(error)}</span> ×</button>}
    </div>
  </section>
}
