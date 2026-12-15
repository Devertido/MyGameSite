import { t } from '../i18n.ts'
import { CreationDialog } from './CreationDialog'
import type { TimelineCharacter } from '../domain/timeline'

export function FamilyTree({ character, characters, onClose, onOpenCharacter }: {
  character: TimelineCharacter
  characters: TimelineCharacter[]
  onClose: () => void
  onOpenCharacter?: (id: string) => void
}) {
  const parentIds = character.parentIds ?? []
  const parents = characters.filter(({ id }) => parentIds.includes(id))
  const siblings = characters.filter(({ id, parentIds: otherParents }) =>
    id !== character.id && otherParents?.some((parent) => parentIds.includes(parent)))
  const children = characters.filter(({ parentIds }) => parentIds?.includes(character.id))
  const name = (entry: TimelineCharacter) => [entry.name, entry.surname].filter(Boolean).join(' ')
  function group(title: string, entries: TimelineCharacter[]) {
    return (
      <section className="family-generation">
        <h3>{title}</h3>
        {entries.length ? <ul>{entries.map((entry) => (
          <li key={entry.id}>{onOpenCharacter
            ? <button type="button" onClick={() => onOpenCharacter(entry.id)}>{name(entry)}</button>
            : <a href={'#characters?character=' + encodeURIComponent(entry.id) + '&family=1'}>{name(entry)}</a>}</li>
        ))}</ul> : <p>{t("Нет записей.")}</p>}
      </section>
    )
  }
  return (
    <CreationDialog onCancel={onClose}>
      <h2 id="creation-dialog-title">{t("Родословная")}</h2>
      <div className="family-tree">
        {group(t('Родители'), parents)}
        <p className="family-focus">{name(character)}</p>
        {group(t('Дети'), children)}
      </div>
      {siblings.length > 0 && group(t('Братья и сёстры'), siblings)}
      <button type="button" onClick={onClose}>{t("Закрыть")}</button>
    </CreationDialog>
  )
}
