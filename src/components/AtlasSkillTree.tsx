import { useMemo, useState, type FormEvent } from 'react'
import { prerequisiteOptions, skillThemes, type SkillNode, type SkillTree, type SkillTheme } from '../data/skillTrees'
import { rangerSkills, skillLayout } from '../domain/skillLayout'
import { t } from '../i18n'
import { StudyIcon } from './StudyIcon'
import { PicturePicker, TreePicture } from './TreePicture'
import './AtlasSkillTree.css'

function SkillConstellation({ nodes, current, choose }: { nodes: SkillNode[]; current?: string; choose: (node: SkillNode) => void }) {
  const { width, height, paths, points } = useMemo(() => skillLayout(nodes), [nodes])
  return <div className="skill-viewport">
    <div className="skill-constellation" style={{ aspectRatio: width + '/' + height,
      width: 'clamp(' + width * .49 + 'px, min(100cqw, ' + width / height * 100 + 'cqh), ' + width * 1.35 + 'px)' }}>
      <svg className="skill-threads" aria-hidden="true" viewBox={'0 0 ' + width + ' ' + height} fill="none">
        <g transform={'translate(' + width / 2 + ' ' + height / 2 + ')'} className="skill-orbit">
          {[0, 60, 120].map(angle => <ellipse key={angle} rx="222" ry="137" transform={'rotate(' + angle + ')'} />)}
          <circle r="211" /><circle r="218" />
          <path d="M-238 0H238M0 -215V215" />
        </g>
        {paths.map(({ d, id, center, mid }) => <g key={id}>
          <path className="skill-wire" d={d} />
          <path fill="currentColor" d={'M' + center + ' ' + (mid - 4) + 'l2 4-2 4-2-4Z'} />
        </g>)}
      </svg>
      {points.map(({ node, x, y }) => <button type="button" key={node.id} className="skill-diamond"
        style={{ left: x / width * 100 + '%', top: y / height * 100 + '%', width: 100 / width * 100 + '%' }}
        title={node.name} aria-label={node.name} aria-pressed={node.id === current} onClick={() => choose(node)}>
        <span><TreePicture image={node.image} index={node.icon ?? 0} /></span>
        <small>{node.name}</small>
      </button>)}
    </div>
  </div>
}

export function AtlasSkillTree({ tree, onSave, panelStyle }: {
  tree: SkillTree; onSave: (next: SkillTree) => void; panelStyle: string
}) {
  const [id, setId] = useState(tree.nodes[0]?.id)
  const [editor, setEditor] = useState<{ original?: SkillNode; draft: SkillNode; dirty?: boolean }>()
  const [error, setError] = useState('')
  const theme = tree.theme ?? (panelStyle === 'frost' || panelStyle === 'ember' ? panelStyle : 'forest')
  const active = tree.nodes.find(node => node.id === id) ?? tree.nodes[0]
  const draft = editor?.draft
  const stale = editor && JSON.stringify(tree.nodes.find(node => node.id === draft?.id)) !== JSON.stringify(editor.original)

  function choose(node?: SkillNode) {
    setId(node?.id ?? '')
    setEditor(undefined)
    setError('')
  }
  function select(node?: SkillNode) {
    if (editor?.dirty && !window.confirm(t('Закрыть навык без сохранения изменений?'))) return
    choose(node)
  }
  function start(original?: SkillNode) {
    setEditor({ original, draft: original ?? { id: crypto.randomUUID(), name: '', description: '',
      parentId: active?.id ?? '', level: 1, cost: 0, icon: tree.nodes.length % 16 } })
    setError('')
  }
  function save(next: SkillTree) {
    try { onSave(next); setError(''); return true }
    catch (issue) { setError(issue instanceof Error ? issue.message : t('Не удалось сохранить схему.')); return false }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || stale || event.currentTarget.querySelector('fieldset:disabled')) return
    const fields = new FormData(event.currentTarget)
    const node = { ...draft,
      name: String(fields.get('name')).trim(), description: String(fields.get('description')).trim(),
      parentId: String(fields.get('parentId')), level: Number(fields.get('level')), cost: Number(fields.get('cost')),
    }
    if (!node.name || !Number.isSafeInteger(node.level) || node.level < 1 || !Number.isSafeInteger(node.cost) || node.cost < 0) {
      setError(t('Заполните название, уровень и стоимость навыка.'))
      return
    }
    const nodes = editor.original ? tree.nodes.map(item => item.id === node.id ? node : item) : [...tree.nodes, node]
    if (save({ ...tree, nodes })) choose(node)
  }
  return <section className="atlas-skills" data-theme={theme} aria-label={tree.name}>
    <div className="skill-landscape">
      <div className="skill-toolbar">
        <label title={t('Фон дерева навыков')}><StudyIcon name="gem" />
          <select aria-label={t('Фон дерева навыков')} value={theme} onChange={e => save({ ...tree, theme: e.target.value as SkillTheme })}>
            {Object.entries(skillThemes).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
          </select>
        </label>
        <button type="button" disabled={!!editor} onClick={() => start()}><StudyIcon name="plus" />{t('Добавить узел')}</button>
      </div>
      {tree.nodes.length ? <SkillConstellation nodes={tree.nodes} current={active.id} choose={select} /> :
        !editor && <div className="skill-empty">
          <StudyIcon name="spark" /><h2>{tree.name}</h2>
          <button type="button" onClick={() => start()}>{t('Добавить первый навык')}</button>
          <button type="button" onClick={() => {
            const nodes = rangerSkills()
            if (save({ ...tree, nodes })) choose(nodes[2])
          }}>{t('Загрузить пример «Следопыт»')}</button>
        </div>}
    </div>
    {(draft || active) && <aside className="skill-panel" key={draft ? 'edit-' + draft.id : active.id}>
      {draft ? <form className="skill-form" onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') select(active) }}
        onChange={() => setEditor(prev => prev && { ...prev, dirty: true })}>
        <h2>{t(editor.original ? 'Изменить навык' : 'Новый навык')}</h2>
        <label>{t('Название')}<input name="name" defaultValue={draft.name} required maxLength={120} autoFocus /></label>
        <label>{t('Описание')}<textarea name="description" defaultValue={draft.description} rows={3} /></label>
        <label>{t('Требуемый навык')}<select name="parentId" defaultValue={draft.parentId}>
          <option value="">{t('Без требования')}</option>
          {prerequisiteOptions(tree.nodes, draft.id).map(node => <option key={node.id} value={node.id}>{node.name}</option>)}
        </select></label>
        <div className="skill-values">
          <label>{t('Уровень')}<input name="level" type="number" min={1} defaultValue={draft.level} required /></label>
          <label>{t('Стоимость')}<input name="cost" type="number" min={0} defaultValue={draft.cost} required /></label>
        </div>
        <PicturePicker value={{ index: draft.icon ?? 0, image: draft.image }} onChange={({ index, image }) =>
          setEditor(prev => prev?.draft.id === draft.id ? { ...prev, dirty: true, draft: { ...prev.draft, image, icon: index } } : prev)} />
        {stale && <p role="alert">{t('Узел изменён в другом окне. Выберите его заново.')}</p>}
        <div className="skill-actions">
          <button type="submit" disabled={Boolean(stale)}>{t('Сохранить')}</button>
          <button type="button" onClick={() => select(active)}>{t('Закрыть')}</button>
          {editor.original && !stale && <button type="button" onClick={() => {
            if (!window.confirm(t('Удалить этот навык?'))) return
            const nodes = tree.nodes.filter(node => node.id !== draft.id).map(node =>
              node.parentId === draft.id ? { ...node, parentId: draft.parentId } : node)
            if (save({ ...tree, nodes })) choose(nodes.find(node => node.id === draft.parentId) ?? nodes[0])
          }}>{t('Удалить')}</button>}
        </div>
      </form> : <div className="skill-description" key={active.id}>
        <div className="skill-art"><TreePicture index={active.icon ?? 0} image={active.image} /></div>
        <h2>{active.name}</h2><div className="skill-rule" />
        <dl>
          <dt><StudyIcon name="rank" />{t('Уровень')}</dt><dd>{active.level}</dd>
          <dt><StudyIcon name="spark" />{t('Стоимость')}</dt><dd>{active.cost}</dd>
        </dl>
        <p>{active.description || t('Нет описания')}</p>
        <button type="button" onClick={() => start(active)}><StudyIcon name="pencil" />{t('Изменить')}</button>
      </div>}
    </aside>}
    {error && <button type="button" className="skill-error" onClick={() => setError('')}><span role="alert">{error}</span> ×</button>}
  </section>
}
