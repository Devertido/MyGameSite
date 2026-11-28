import { useState } from 'react'
import { classIcons } from '../domain/classIcons'
import type { WorldLore } from '../domain/lore'

export function ClassIcon({ id }: { id?: string }) {
  const icon = classIcons.find(([key]) => key === id)
  return icon ? <svg className="rpg-class-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={icon[1]}><path d={icon[2]} /></svg> : null
}
export function ClassName({ name, lore }: { name: string; lore?: WorldLore }) {
  return <span className="rpg-class-name"><ClassIcon id={lore?.classBadges?.find(entry => entry.name === name)?.icon} />{name}</span>
}
export function ClassIconPicker({ initial }: { initial?: string }) {
  const [selected, setSelected] = useState(initial ?? '')
  return <fieldset className="class-icon-picker"><legend>Значок класса</legend><input type="hidden" name="class-icon" value={selected} /><div><button type="button" aria-pressed={!selected} onClick={() => setSelected('')}>Без значка</button>{classIcons.map(([id, title]) => <button type="button" key={id} aria-label={title} title={title} aria-pressed={selected === id} onClick={() => setSelected(id)}><ClassIcon id={id} /><small>{title}</small></button>)}</div></fieldset>
}
