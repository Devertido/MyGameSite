import { useEffect, useState } from 'react'
import { classIcons, validClassIcon } from '../domain/classIcons'
import { classIconFiles, classIconFilename, classIconTitle } from '../domain/classIconFiles'
import type { WorldLore } from '../domain/lore'

export function ClassIcon({ id }: { id?: string }) {
  if (id?.startsWith('file:') && validClassIcon(id)) return <img className="rpg-class-icon rpg-class-image" width={24} height={24} src={`${import.meta.env.BASE_URL}iconclass/${encodeURIComponent(classIconFilename(id.slice(5)))}`} alt={classIconTitle(id.slice(5))} />
  const icon = classIcons.find(([key]) => key === id)
  return icon ? <svg className="rpg-class-icon" width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={icon[1]}><path d={icon[2]} /></svg> : null
}
export function ClassName({ name, lore }: { name: string; lore?: WorldLore }) {
  return <span className="rpg-class-name"><ClassIcon id={lore?.classBadges?.find(entry => entry.name === name)?.icon} />{name}</span>
}
export function ClassIconPicker({ initial }: { initial?: string }) {
  const [selected, setSelected] = useState(initial?.startsWith('file:') ? 'file:' + classIconFilename(initial.slice(5)) : initial ?? '')
  const [files, setFiles] = useState<string[]>(classIconFiles.map(([, filename]) => filename))
  const [choosing, setChoosing] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}iconclass/icons.json`, { signal: controller.signal, cache: 'no-store' }).then(response => response.ok ? response.json() : null).then((names: unknown) => { if (Array.isArray(names) && names.length) setFiles(names.filter((name): name is string => typeof name === 'string' && validClassIcon('file:' + name))) }).catch(() => {})
    return () => controller.abort()
  }, [])
  const customFiles = selected.startsWith('file:') && !files.includes(selected.slice(5)) ? [selected.slice(5), ...files] : files
  const selectedTitle = selected.startsWith('file:') ? classIconTitle(selected.slice(5)) : classIcons.find(([id]) => id === selected)?.[1] ?? 'Иконка не выбрана'
  return <fieldset className="class-icon-picker"><legend>Иконка класса</legend><input type="hidden" name="class-icon" value={selected} />
    <section className="class-icon-current"><ClassIcon id={selected} /><span>{selectedTitle}</span><button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{choosing ? 'Скрыть иконки' : 'Выбрать иконку'}</button>{selected && <button type="button" onClick={() => setSelected('')}>Убрать</button>}</section>
    {choosing && <><h4>Ваши иконки классов</h4><div>{customFiles.map(file => <button type="button" key={file} title={classIconTitle(file)} aria-label={classIconTitle(file)} aria-pressed={selected === 'file:' + file} onClick={() => setSelected('file:' + file)}><ClassIcon id={'file:' + file} /><small>{classIconTitle(file)}</small>{selected === 'file:' + file && <span className="class-icon-check" aria-hidden="true">✓</span>}</button>)}</div><details className="class-icon-builtins"><summary>Встроенные значки</summary><div>{classIcons.map(([id, title]) => <button type="button" key={id} aria-label={title} title={title} aria-pressed={selected === id} onClick={() => setSelected(id)}><ClassIcon id={id} /><small>{title}</small></button>)}</div></details></>}
    <p className="class-icon-save-hint">Выбранная иконка сохранится вместе с классом после нажатия «Сохранить».</p>
  </fieldset>
}

