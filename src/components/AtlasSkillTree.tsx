import { useState, type FormEvent } from 'react'
import { graphDepths, prerequisiteOptions, type SkillNode, type SkillTree } from '../data/skillTrees'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import './AtlasSkillTree.css'

const sceneTypes = [['scene', 'Сцена'], ['choice', 'Выбор'], ['outcome', 'Последствие']] as const

function StoryGraph({ nodes, selected, onSelect }: { nodes: SkillNode[]; selected?: string; onSelect: (node: SkillNode) => void }) {
  const depths = graphDepths(nodes)
  const rows = new Map<number, number>()
  const positions = new Map(nodes.map(node => {
    const column = depths.get(node.id)!
    const row = rows.get(column) ?? 0
    rows.set(column, row + 1)
    return [node.id, { x: column * 218 + 8, y: row * 100 + 8 }] as const
  }))
  return <div className="atlas-story-graph" style={{ width: Math.max(0, ...depths.values()) * 218 + 173,
    height: Math.max(1, ...rows.values()) * 100 }}>
    <svg aria-hidden="true">{nodes.flatMap(node => (node.links ?? []).map(id => {
      const from = positions.get(id)
      const to = positions.get(node.id)
      if (!from || !to) return null
      const x1 = from.x + 150, x2 = to.x, y1 = from.y + 37, y2 = to.y + 37
      const middle = (x1 + x2) / 2
      return <path key={id + '/' + node.id} fill="none" stroke="var(--home-link)" strokeWidth="1.6"
        d={`M ${x1} ${y1} C ${middle} ${y1}, ${middle} ${y2}, ${x2} ${y2} m -6 -4 l 6 4 -6 4`} />
    }))}</svg>
    {nodes.map(node => <button key={node.id} type="button" aria-pressed={node.id === selected}
      data-scene={node.scene} style={{ left: positions.get(node.id)?.x, top: positions.get(node.id)?.y }}
      onClick={() => onSelect(node)}><small>{t(sceneTypes.find(([id]) => id === node.scene)?.[1] ?? 'Сцена')}</small><strong>{node.name}</strong>
      {node.description && <span>{node.description}</span>}
    </button>)}
  </div>
}

export function AtlasSkillTree({ tree, onSave }: { tree: SkillTree; onSave: (next: SkillTree) => void }) {
  const [selection, select] = useState<(SkillNode & { draft?: boolean }) | null>(null)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const active = tree.nodes.find(node => node.id === selection?.id)
  const story = tree.kind === 'story'
  const options = selection ? prerequisiteOptions(tree.nodes, selection.id) : []
  const stale = selection && !selection.draft && JSON.stringify(active) !== JSON.stringify(selection)

  function choose(node: (SkillNode & { draft?: boolean }) | null) {
    if (stale) setRevision(value => value + 1)
    select(node)
    setError('')
  }

  function addNode() {
    choose({ draft: true, id: crypto.randomUUID(), name: '', description: '', parentId: story ? '' : active?.id ?? '', level: 1, cost: 0,
      ...(story ? { scene: 'scene', links: active ? [active.id] : [] } : {}) })
  }

  function commit(nodes: SkillNode[], next: SkillNode | null) {
    try {
      onSave({ ...tree, nodes })
      choose(next)
    } catch (issue) { setError(issue instanceof Error ? issue.message : t('Не удалось сохранить схему.')) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selection || stale) return
    const fields = new FormData(event.currentTarget)
    const node = {
      id: selection.id, name: String(fields.get('name')).trim(), description: String(fields.get('description')).trim(),
      parentId: story ? '' : String(fields.get('parentId')), level: story ? 1 : Number(fields.get('level')),
      cost: story ? 0 : Number(fields.get('cost')),
      ...(story ? { scene: sceneTypes.find(([id]) => id === fields.get('scene'))?.[0] ?? 'scene',
        links: fields.getAll('links').map(String) } : {}),
    }
    if (!node.name || !Number.isSafeInteger(node.level) || node.level < 1 || !Number.isSafeInteger(node.cost) || node.cost < 0) {
      setError(t(story ? 'Введите название сцены.' : 'Заполните название, уровень и стоимость навыка.'))
      return
    }
    commit(active ? tree.nodes.map(item => item.id === node.id ? node : item) : [...tree.nodes, node], node)
  }

  function branch(parentId: string) {
    const children = tree.nodes.filter(node => node.parentId === parentId)
    if (!children.length) return null
    return <ul>{children.map(node => <li key={node.id}>
      <button type="button" aria-pressed={node.id === selection?.id} onClick={() => choose(node)}>
        <StudyIcon name="spark" /><strong>{node.name}</strong><small>{t('Уровень')} {node.level}</small>
      </button>
      {branch(node.id)}
    </li>)}</ul>
  }

  return <section className="atlas-card-page atlas-skill-tree" aria-label={tree.name}>
    <div className="atlas-skill-toolbar">
      <button type="button" onClick={addNode}>+ {t(story ? 'Добавить сцену' : 'Добавить узел')}</button>
    </div>
    <div className="atlas-skill-layout">
      <div className="atlas-skill-graph">{story
        ? tree.nodes.length ? <StoryGraph nodes={tree.nodes} selected={selection?.id} onSelect={choose} /> : <p>{t('Добавьте первую сцену.')}</p>
        : branch('') ?? <p>{t('Добавьте первый навык.')}</p>}</div>
      {selection && <form className="atlas-skill-editor" key={selection.id + '/' + revision} onSubmit={submit}>
        <label>{t('Название')}<input name="name" defaultValue={selection.name} required maxLength={120} autoFocus={!active} /></label>
        <label>{t('Описание')}<textarea name="description" defaultValue={selection.description} rows={4} /></label>
        {story ? <>
          <label>{t('Тип узла')}<select name="scene" defaultValue={selection.scene ?? 'scene'}>
            {sceneTypes.map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}
          </select></label>
          <fieldset><legend>{t('Предыдущие сцены')}</legend>
            {options.map(node =>
              <label key={node.id}><input type="checkbox" name="links" value={node.id} defaultChecked={selection.links?.includes(node.id)} />{node.name}</label>)}
          </fieldset>
        </> : <>
        <label>{t('Требуемый навык')}<select name="parentId" defaultValue={selection.parentId}>
          <option value="">{t('Без требования')}</option>
          {options.map(node =>
            <option key={node.id} value={node.id}>{node.name}</option>)}
        </select></label>
        <div className="atlas-skill-values">
          <label>{t('Уровень')}<input name="level" type="number" min={1} defaultValue={selection.level} required /></label>
          <label>{t('Стоимость')}<input name="cost" type="number" min={0} defaultValue={selection.cost} required /></label>
        </div>
        </>}
        <div className="atlas-card-actions">
          <button type="submit" disabled={Boolean(stale)}>{t('Сохранить')}</button>
          <button type="button" onClick={() => choose(null)}>{t('Закрыть')}</button>
          {active && !stale && <button type="button" onClick={() => {
            if (!window.confirm(t(story ? 'Удалить эту сцену?' : 'Удалить этот навык?'))) return
            commit(tree.nodes.filter(node => node.id !== active.id).map(node =>
              story ? { ...node, links: node.links?.filter(id => id !== active.id) }
                : node.parentId === active.id ? { ...node, parentId: active.parentId } : node), null)
          }}>{t('Удалить')}</button>}
        </div>
        {stale && <p role="alert">{t('Узел изменён в другом окне. Выберите его заново.')}</p>}
        {error && <p role="alert">{error}</p>}
      </form>}
    </div>
  </section>
}
