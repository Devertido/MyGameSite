import { useEffect, useState } from 'react'
import { classIcons, validClassIcon } from '../domain/classIcons'
import type { WorldLore } from '../domain/lore'

export function ClassIcon({ id }: { id?: string }) {
  if (id?.startsWith('file:') && validClassIcon(id)) return <img className="rpg-class-icon rpg-class-image" src={`${import.meta.env.BASE_URL}iconclass/${encodeURIComponent(id.slice(5))}`} alt="Значок класса" />
  const icon = classIcons.find(([key]) => key === id)
  return icon ? <svg className="rpg-class-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={icon[1]}><path d={icon[2]} /></svg> : null
}
export function ClassName({ name, lore }: { name: string; lore?: WorldLore }) {
  return <span className="rpg-class-name"><ClassIcon id={lore?.classBadges?.find(entry => entry.name === name)?.icon} />{name}</span>
}
export function ClassIconPicker({ initial }: { initial?: string }) {
  const [selected, setSelected] = useState(initial ?? '')
  const [files, setFiles] = useState<string[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}iconclass/icons.json`, { signal: controller.signal, cache: 'no-store' }).then(response => response.ok ? response.json() : []).then((names: unknown) => { if (Array.isArray(names)) setFiles(names.filter((name): name is string => typeof name === 'string' && validClassIcon('file:' + name))) }).catch(() => {})
    return () => controller.abort()
  }, [])
  const customFiles = selected.startsWith('file:') && !files.includes(selected.slice(5)) ? [selected.slice(5), ...files] : files
  return <fieldset className="class-icon-picker"><legend>Значок класса</legend><input type="hidden" name="class-icon" value={selected} /><h4>Иконки из папки iconclass</h4>{!customFiles.length && <p>Здесь появятся ваши изображения после добавления в папку iconclass и следующего запуска или сборки сайта.</p>}<div>{customFiles.map(file => <button type="button" key={file} title={file} aria-pressed={selected === 'file:' + file} onClick={() => setSelected('file:' + file)}><ClassIcon id={'file:' + file} /><small>{file.replace(/\.[^.]+$/, '')}</small></button>)}</div><h4>Встроенные значки</h4><div><button type="button" aria-pressed={!selected} onClick={() => setSelected('')}>Без значка</button>{classIcons.map(([id, title]) => <button type="button" key={id} aria-label={title} title={title} aria-pressed={selected === id} onClick={() => setSelected(id)}><ClassIcon id={id} /><small>{title}</small></button>)}</div></fieldset>
}
