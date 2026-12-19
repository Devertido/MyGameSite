import { sameHouse } from '../domain/houseTree'
import { MagicDetails } from './LoreDetails'
import { EntryLink, WikiText } from './WikiText'
import { CharacterEditor } from './CharacterEditor'
import { t } from '../i18n.ts'
import { ItemDamage } from './ItemDamage'
import { AppliedAbilities } from './AbilityPicker'
import { SpeedValue } from './MovementFields'
import { AbilityDetails } from './AbilityScores'
import { ClassName } from './ClassIcon'
import { CreationDialog } from './CreationDialog'
import { FamilyTree } from './FamilyTree'
import { LoreLinks } from './LoreLinks'
import { appliedAbilityEffects, glossaryDescription, characterRace, surnameTooltip } from '../domain/lore'
import { EntryGallery, EntryStatusLabel } from './EntryMedia'
import { useStatusMatch } from './entryMetadata'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { EventSideLink } from './EventSideLink'
import { useState } from 'react'
import { calendarDay, type CharacterDate, type Timeline, type TimelineCharacter } from '../domain/timeline'

const columns = [
  { key: 'name', title: 'Имя' },
  { key: 'race', title: 'Раса' },
  { key: 'level', title: 'Уровень' },
] as const

const characterCollator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true })

export function CharactersPage({ timeline, save, characterId, familyOpen, onOpenCharacter }: {
  characterId?: string
  familyOpen?: boolean
  onOpenCharacter?: (id: string) => void
  timeline: Timeline
  save: (characters: TimelineCharacter[]) => void
}) {
  const characters = timeline.characters ?? []
  const matchesStatus = useStatusMatch()
  const [draft, setDraft] = useState<TimelineCharacter | 'new' | null>(null)
  const [deleting, setDeleting] = useState<TimelineCharacter | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showFamily, setShowFamily] = useState(false)
  const [sort, setSort] = useState<{ key: typeof columns[number]['key']; descending: boolean }>({
    key: 'name', descending: false,
  })
  const sortedCharacters = characters.filter(character => matchesStatus(character) &&
    `${character.name} ${character.surname ?? ''}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).sort((left, right) => {
    const a = left[sort.key] ?? ''
    const b = right[sort.key] ?? ''
    if (!a || !b) return Number(!a) - Number(!b)
    return characterCollator.compare(String(a), String(b)) * (sort.descending ? -1 : 1)
  })
  const selected = characters.find(({ id }) => id === characterId) ??
    (characterId === undefined ? characters.find(matchesStatus) : undefined)
  const original = draft === 'new' ? null : draft
  const months = timeline.calendars[0].months
  const busy = draft !== null || deleting !== null

  function editCharacter(character: TimelineCharacter | 'new') {
    setDraft(character)
  }

  function cancel() {
    setDraft(null)
    setDeleting(null)
    setError('')
  }

  function persist(next: TimelineCharacter[]) {
    try {
      save(next)
      cancel()
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Не удалось сохранить персонажей.'))
    }
  }

  return (
    <main className="section-page atlas-characters-page">
      {!onOpenCharacter && <><h1>{t("Персонажи")}</h1><p>{timeline.name}</p></>}
      {draft !== null && (
        <CharacterEditor timeline={timeline} original={original} save={save} cancel={cancel} />
      )}
      {deleting && (
        <CreationDialog titleId="delete-character-title" onCancel={cancel}>
          <h2 id="delete-character-title">{t("Удалить персонажа «")}{deleting.name}»?</h2>
          <p>{t("Связи этого персонажа с событиями будут удалены.")}</p>
          {error && <p role="alert">{error}</p>}
          <button type="button" autoFocus onClick={cancel}>{t("Отмена")}</button>{' '}
          <button type="button" onClick={() => persist(characters.filter(({ id }) => id !== deleting.id))}>{t("Удалить")}</button>
        </CreationDialog>
      )}
      {draft === null && deleting === null && error && <p role="alert">{error}</p>}
      <div className="directory-layout">
        <ul className="event-list">
          {!selected && <li className="atlas-entry-empty"><h2>{t('Персонажи')}</h2><p>{t(characterId !== undefined ? 'Персонаж не найден.' : 'В этом таймлайне пока нет персонажей.')}</p></li>}
          {(selected ? [selected] : []).map((character) => {
            const fullName = [character.name, character.surname].filter(Boolean).join(' ')
            const raceDetails = characterRace(timeline.lore, character)
            const background = timeline.lore?.backgrounds?.find(entry => entry.id === character.backgroundId)
            const effects = appliedAbilityEffects(timeline.lore, character.abilityNames, character.abilities, raceDetails)
            const lifespan = character.birth && character.death ? formatLifespan(character.birth, character.death) : null
            const items = (timeline.items ?? []).filter(({ ownerId }) => ownerId === character.id)
            const events = (timeline.events ?? []).filter(({ characterIds }) => characterIds?.includes(character.id))
            const classSpells = (timeline.lore?.classProgression?.find(entry => entry.name === character.characterClass)?.levels ?? []).filter(level => level.level <= (character.level ?? 1)).flatMap(level => level.spells)
            const spells = [...new Set([...(raceDetails?.spellNames ?? []), ...classSpells])]
            return (
              <li key={character.id} className="directory-card character-parchment-card">
                <div className="character-overview">
                  {character.portrait ? (
                    <img className="character-portrait" src={character.portrait} alt={fullName} loading="lazy" />
                  ) : <div className="character-portrait character-portrait-placeholder" aria-label={t('Портрет не добавлен')}>{character.name.slice(0, 1)}</div>}
                  <div className="character-summary">
                    <div className="character-heading">
                      {character.color && <span className="atlas-color" style={{ backgroundColor: character.color }} aria-hidden="true" />}
                      <button className="event-action" type="button" disabled={busy} onClick={() => editCharacter(character)} aria-label={t("Редактировать")} title={t("Редактировать")}><EditIcon /></button>
                      <button className="event-action" type="button" disabled={busy} onClick={() => setDeleting(character)} aria-label={t("Удалить персонажа")} title={t("Удалить персонажа")}><TrashIcon /></button>
                      <button className="family-tree-button" type="button" onClick={() => {
                        if (onOpenCharacter) setShowFamily(true)
                        else window.location.hash = 'characters?character=' + encodeURIComponent(character.id) + '&family=1'
                      }}>{t("Родословная")}</button>
                    </div>
                    <h2 className="character-name">{character.name}{character.surname && (
                      <> <span title={surnameTooltip(timeline, character.surname)}>{character.surname}</span></>
                    )}</h2>
                    <dl className="character-facts">
                      {character.sex && <div><dt>{t("Пол")}</dt><dd>{t(character.sex)}</dd></div>}
                      {character.level !== undefined && <div><dt>{t('Уровень')}</dt><dd>{character.level}</dd></div>}
                      {character.characterClass && <div><dt>{t("Класс")}</dt><dd title={glossaryDescription(timeline.lore, 'classes', character.characterClass)}><ClassName name={character.characterClass} lore={timeline.lore} /></dd></div>}
                      {character.race && <div><dt>{t("Раса")}</dt><dd title={glossaryDescription(timeline.lore, 'races', character.race)}>{character.race}</dd></div>}
                      {background && <div><dt>{t('Предыстория')}</dt><dd>
                        <EntryLink href={'#lore?section=backgrounds&entry=' + encodeURIComponent(background.id)}>{background.name}</EntryLink>
                      </dd></div>}
                      {character.dynasty && <div><dt>{t('Род')}</dt><dd title={glossaryDescription(timeline.lore, 'dynasties', character.dynasty)}>
                        {timeline.lore?.dynasties.some((name) => sameHouse(character.dynasty, name))
                          ? <a href={'#lore?section=dynasties&entry=' + encodeURIComponent(character.dynasty)}>{character.dynasty}</a>
                          : character.dynasty}
                      </dd></div>}
                      {(character.birth || character.death) && (
                        <div><dt>{t("Годы жизни")}</dt><dd>{character.birth?.year ?? '?'} — {character.death?.year ?? '…'}
                          {lifespan && ' (' + lifespan + ')'}
                        </dd></div>
                      )}
                      {raceDetails?.speedFeet !== undefined && <div><dt>{t('Скорость')}</dt><dd><SpeedValue movement={raceDetails} /></dd></div>}
                    </dl>
                    {character.description && <p><WikiText text={character.description} /></p>}
                    <AbilityDetails scores={effects.scores} compact />
                  </div>
                </div>
                  <details className="character-fold character-items">
                    <summary>{t('Снаряжение')}</summary>
                    {items.length === 0 && <p>{t('Предметы пока не добавлены.')}</p>}
                    <ul>
                      {items.map(({ id, title, image, type, rarity }) => (
                        <li key={id}>
                          <EntryLink href={'#lore?section=items&entry=' + encodeURIComponent(id)}>
                            {image && <img src={image} alt="" loading="lazy" />}
                            <span>
                              <strong>{title}</strong>
                              {(type || rarity) && <small>{[type, rarity && t(rarity)].filter(Boolean).join(' · ')}</small>}
                            </span>
                          </EntryLink>
                        </li>
                      ))}
                    </ul>
                  </details>
                {raceDetails && <details className="character-fold"><summary>{t('Расовые особенности')}</summary>
                  <MagicDetails race={{ ...raceDetails, image: '' }} cultures={timeline.lore?.cultures} />
                </details>}
                <details className="character-fold character-spells"><summary>{t('Заклинания')}</summary>
                  {spells.length ? <ul>{spells.map(name => {
                    const spell = timeline.lore?.spellDetails?.find(entry => entry.name === name)
                    return <li key={name}><EntryLink href={'#lore?section=spells&entry=' + encodeURIComponent(name)}>
                      {spell?.image && <img className="power-list-icon" src={spell.image} alt="" />}{name}
                    </EntryLink>
                    {spell?.damageFormula && <ItemDamage formula={spell.damageFormula} ownerScores={effects.scores} />}
                    </li>
                  })}</ul> : <p>{t('Заклинания пока не указаны.')}</p>}
                </details>
                <details className="character-fold character-powers" open><summary>{t('Способности')}</summary>{effects.powers.length ? <AppliedAbilities effects={effects} /> : <p>{t('Способности пока не добавлены.')}</p>}</details>
                <details className="character-fold character-biography"><summary>{t('Биография')}</summary>
                {character.birth && (
                  <p>{t("Дата рождения · ")}{calendarDay(months, character.birth.dayOfYear)} · {character.birth.year}{t(" г. системы")}</p>
                )}
                {character.death && (
                  <p>{t("Дата смерти · ")}{calendarDay(months, character.death.dayOfYear)} · {character.death.year}{t(" г. системы")}</p>
                )}
                {(
                  <>
                  <EntryStatusLabel entry={character} />
                  <EntryGallery key={character.id} entry={character} />
                  <LoreLinks timeline={timeline} kind="characters" id={character.id} />
                    <p><WikiText text={character.biography || t('Биография пока не добавлена.')} /></p>
                  </>
                )}
                {(
                  <>
                    {[
                      { heading: t('Организации'), route: 'organizations?organization=', links: (timeline.organizations ?? [])
                        .filter(({ memberIds }) => memberIds.includes(character.id)).map(({ id, name }) => ({ id, title: name })) },
                      { heading: t('Летописи'), route: 'chronicles?entry=', links: (timeline.chronicles ?? [])
                        .filter(({ characterIds }) => characterIds?.includes(character.id)) },
                    ].filter(({ links }) => links.length > 0).map(({ heading, route, links }) => (
                      <section key={route}>
                        <h3>{heading}</h3>
                        <ul>{links.map(({ id, title }) => (
                          <li key={id}><a href={'#' + route + encodeURIComponent(id)}>{title}</a></li>
                        ))}</ul>
                      </section>
                    ))}
                  </>
                )}
                {events.length === 0 && <p>{t("Участие в событиях пока не указано.")}</p>}
                {events.length > 0 && (
                  <>
                    <h3>{t("Участие в событиях")}</h3>
                    <ol>{events.sort((a, b) => a.year - b.year || (a.date?.first ?? 1) - (b.date?.first ?? 1)).map((event) => {
                      const side = event.sides?.find((item) => item.characterIds.includes(character.id))
                      return (
                      <li key={event.id}>
                        <a href={`#events?event=${encodeURIComponent(event.id)}`}>
                          {event.year}{event.end && ` — ${event.end.year}`} · {event.title}
                        </a>
                        {' · '}{side ? <EventSideLink side={side} organizations={timeline.organizations} /> : t('Без стороны')}
                      </li>
                      )
                    })}</ol>
                  </>
                )}
                </details>
              </li>
            )
          })}
        </ul>
        {!onOpenCharacter && <section className="directory-table" aria-labelledby="character-directory-title">
          <div className="directory-actions">
          {!deleting && <button type="button" onClick={() => editCharacter('new')}>{t("Добавить персонажа")}</button>}
          </div>
          <h2 id="character-directory-title">{t("Все персонажи")}</h2>
          <label className="atlas-entry-search"><span className="sr-only">{t('Поиск по имени или фамилии')}</span><input type="search" placeholder={t('Поиск по имени или фамилии')} value={search} onChange={event => setSearch(event.currentTarget.value)} /></label>
          <div className="directory-table-scroll">
            <table>
              <thead>
                <tr>{columns.map(({ key, title }) => (
                  <th key={key} scope="col" aria-sort={sort.key === key
                    ? sort.descending ? 'descending' : 'ascending'
                    : undefined}>
                    <button type="button" onClick={() => setSort({
                      key, descending: sort.key === key && !sort.descending,
                    })}>
                      {t(title)}{sort.key === key && <span aria-hidden="true">{sort.descending ? ' ↓' : ' ↑'}</span>}
                    </button>
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {sortedCharacters.length === 0 && <tr><td colSpan={3}>{t('Нет записей.')}</td></tr>}
                {sortedCharacters.map((character) => (
                  <tr key={character.id} data-selected={character.id === selected?.id}>
                    <td>
                      <a href={'#characters?character=' + encodeURIComponent(character.id)}
                        aria-current={character.id === selected?.id ? 'true' : undefined} onClick={cancel}>
                        {character.portrait && <img className="character-table-portrait" src={character.portrait} alt="" loading="lazy" />}
                        <span>{character.name} {character.surname}</span>
                      </a>
                    </td>
                    <td><span title={glossaryDescription(timeline.lore, 'races', character.race)}>{character.race || '—'}</span></td>
                    <td>{character.level ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>}
      </div>
      {(familyOpen || showFamily) && selected && <FamilyTree character={selected} characters={characters} onOpenCharacter={onOpenCharacter} onClose={() => {
        if (onOpenCharacter) setShowFamily(false)
        else window.location.hash = 'characters?character=' + encodeURIComponent(selected.id)
      }} />}
    </main>
  )
}

function formatLifespan(birth: CharacterDate, death: CharacterDate) {
  const years = BigInt(death.year) - BigInt(birth.year) - (death.dayOfYear < birth.dayOfYear ? 1n : 0n)
  const last = years % 10n
  const lastTwo = years % 100n
  const unit = lastTwo >= 11n && lastTwo <= 14n ? t('лет') : last === 1n ? t('год') : last >= 2n && last <= 4n ? t('года') : t('лет')
  return years.toString() + ' ' + unit
}
