import { shortWikiDescription } from '../domain/wikiLinks'
import { referenceHref } from '../domain/atlasRoute'
import { referenceGroup } from '../domain/referenceGroups'
import { WikiText } from './WikiText'
import { sameHouse } from '../domain/houseTree'
import { backgroundNameTaken, createLoreRename, type LoreRename } from '../domain/loreRename'
import { BackgroundCard, BackgroundFields } from './BackgroundCard'
import { AppliedAbilities, AbilityPicker } from './AbilityPicker'
import { ClassProgressionDetails, ClassProgressionFields } from './ClassProgression'
import { ClassIconPicker, ClassName } from './ClassIcon'
import { MagicCard } from './MagicCard'
import { MagicCost } from './MagicCost'
import { validClassIcon } from '../domain/classIcons'
import { ItemDamage } from './ItemDamage'
import { parseDamageFormula } from '../domain/itemDamage'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { HouseTree } from './HouseTree'
import { t } from '../i18n.ts'
import { MovementFields } from './MovementFields'
import { BestiaryCard, BeastCombatFields } from './BestiaryCard'
import { AbilityBonuses, AbilityFields } from './AbilityScores'
import { abilities, readAbilityScores } from '../domain/abilities'
import { ImageField } from './ImageField'
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { MagicDetails, RaceFields, SpellFields } from './LoreDetails'
import { CreationDialog } from './CreationDialog'
import { appliedAbilityEffects, backgroundFields, emptyLore, glossaryDescription, isGlossarySection, beastCombatFields, legacyBeastSpeed, readMovement, readRaceMeasure, surnameOrigins, spellComponents, validSpellDuration, formatSpellDuration, loreTargets, surnameInheritanceRules, updateLoreAbilityLinks, validHouseYears, validLore, type HouseDetails, type LinkKind, type WorldLore } from '../domain/lore'
import type { Timeline } from '../domain/timeline'
import '../MagicReference.css'

const sections = [
  ['surnames', 'Фамилии'], ['races', 'Расы'], ['dynasties', 'Род'],
  ['classes', 'Классы'], ['backgrounds', 'Предыстории'], ['spells', 'Заклинания'],
  ['cultures', 'Культуры'], ['faiths', 'Верования'], ['bestiary', 'Бестиарий'], ['items', 'Предметы'], ['locations', 'Локации'], ['abilities', 'Способности'],
] as const

const fieldsByKind = {
  cultures: ['Языки', 'Обычаи', 'Праздники', 'Правила именования'],
  faiths: ['Божества', 'Культы', 'Обряды', 'Святыни'],
}

const linkParameters = { characters: 'character', locations: 'entry', organizations: 'organization', events: 'event' }

function houseYears(details?: HouseDetails) {
  if (details?.startYear === undefined && details?.endYear === undefined) return '—'
  return (details.startYear ?? '…') + ' — ' + (details.endYear ?? '…')
}

function entryId(entry: string | { id: string }) {
  return typeof entry === 'string' ? entry : entry.id
}

function entryName(entry: string | { name: string } | { title: string }) {
  return typeof entry === 'string' ? entry : 'title' in entry ? entry.title : entry.name
}

export function LorePage({ timeline, save, initialSection, initialEntry, archive, saveCharacters, onCancelCreate, navigate }: { timeline: Timeline; save: (lore: WorldLore, rename?: LoreRename) => void; initialSection?: string; initialEntry?: string; archive: ReactNode; saveCharacters: (characters: NonNullable<Timeline['characters']>) => void; onCancelCreate?: () => void; navigate?: (hash: string) => void }) {
  const lore = {
    ...emptyLore, ...timeline.lore,
    backgrounds: timeline.lore?.backgrounds ?? [], bestiary: timeline.lore?.bestiary ?? [],
    classes: timeline.lore?.classes ?? [], spells: timeline.lore?.spells ?? [], abilities: timeline.lore?.abilities ?? [],
  }
  const section = sections.find(([key]) => key === initialSection)?.[0] ?? 'surnames'
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    section === 'dynasties' ? lore.dynasties.find((name) => sameHouse(initialEntry, name)) ?? null : initialEntry ?? null)
  const [spellQuery, setSpellQuery] = useState('')
  const [spellSortDescending, setSpellSortDescending] = useState(false)
  const [editing, setEditing] = useState<string | null>(onCancelCreate && section !== 'items' && section !== 'locations' ? '' : null)
  const [error, setError] = useState('')
  const archiveSection = section === 'items' || section === 'locations'
  const entries = archiveSection ? [] : lore[section]
  const abilitySection = section === 'abilities'
  const spellSection = section === 'spells' || abilitySection
  const pairedGroup = referenceGroup(section)
  const powerDetails = abilitySection ? lore.abilityDetails : lore.spellDetails
  const spellDetails = new Map(powerDetails?.map((spell) => [spell.name, spell]))
  const tableEntries = spellSection
    ? entries.filter((entry) => `${entryName(entry)} ${spellDetails.get(entryName(entry))?.school ?? ''} ${glossaryDescription(lore, abilitySection ? 'abilities' : 'spells', entryName(entry)) ?? ''}`.toLocaleLowerCase('ru').includes(spellQuery.trim().toLocaleLowerCase('ru'))).sort((a, b) => entryName(a).localeCompare(entryName(b), 'ru') * (spellSortDescending ? -1 : 1))
    : entries
  const selected = entries.find((entry) => entryId(entry) === selectedId) ?? entries[0]
  const label = sections.find(([key]) => key === section)?.[1]
  const traditionKind = section === 'cultures' || section === 'faiths' ? section : null
  const tradition = traditionKind ? lore[traditionKind].find(({ id }) => id === editing) : undefined
  const surname = section === 'surnames' ? lore.surnameDetails?.find(({ name }) => name === editing) : undefined
  const house = section === 'dynasties' ? lore.houseDetails?.find(({ name }) => name === editing) : undefined
  const houseByName = new Map(lore.houseDetails?.map((details) => [details.name, details]))
  function houseLocations(name: string) {
    const ids = houseByName.get(name)?.locationIds ?? []
    return (timeline.locations ?? []).filter(({ id }) => ids.includes(id))
  }
  const beast = section === 'bestiary' ? lore.bestiary.find(({ id }) => id === editing) : undefined
  const background = section === 'backgrounds' ? lore.backgrounds.find(({ id }) => id === editing) : undefined

  function persist(next: WorldLore, rename?: LoreRename) {
    try {
      if (!validLore(next, timeline)) throw new Error(t('Проверьте поля записи и годы в пределах таймлайна.'))
      save(next, rename)
      setEditing(null)
      setError('')
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('Не удалось сохранить запись.'))
    }
  }

  function cancelDraft() {
    setEditing(null)
    setError('')
    if (editing === '') onCancelCreate?.()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (key: string) => String(data.get(key) ?? '').trim()
    const name = read('name')
    if (!name) {
      setError(t('Введите название.'))
      return
    }
    const id = editing || crypto.randomUUID()
    if (section === 'backgrounds') {
      if (backgroundNameTaken(timeline, id, name)) {
        setError(t('Такое значение уже есть в справочнике.'))
        return
      }
      const entry = {
        id, name, description: read('description'), image: read('background-image'),
        ...Object.fromEntries(backgroundFields.map(([key]) => [key, read(key)])),
      }
      const backgrounds = background
        ? lore.backgrounds.map(item => item.id === id ? entry : item) : [...lore.backgrounds, entry]
      persist({ ...lore, backgrounds }, background && name !== background.name
        ? { section, id, from: background.name, to: name } : undefined)
      setSelectedId(id)
    } else if (traditionKind) {
      const entry = {
        id, name, fields: fieldsByKind[traditionKind].map((_, index) => read('field-' + index)),
        links: tradition?.links ?? [],
      }
      persist({ ...lore, [traditionKind]: tradition
        ? lore[traditionKind].map((item) => item.id === id ? entry : item) : [...lore[traditionKind], entry] })
    } else if (section === 'bestiary') {
      const entry = { ...readMovement(data), id, name, abilityNames: data.getAll('ability-names').map(String), type: read('beast-type'), description: read('description'),
        image: read('beast-image'), abilities: readAbilityScores(data),
        combat: Object.fromEntries(beastCombatFields.flatMap(([key]) => {
          const oldSpeed = beast?.combat?.speed
          const value = key === 'speed'
            ? !read('speed-feet') && legacyBeastSpeed(oldSpeed) === undefined ? oldSpeed : undefined
            : read('beast-' + key)
          return value ? [[key, value]] : []
        })),
      }
      persist({ ...lore, bestiary: beast
        ? lore.bestiary.map((item) => item.id === id ? entry : item) : [...lore.bestiary, entry] })
      setSelectedId(id)
    } else if (isGlossarySection(section)) {
      if (lore[section].some((item) => item !== editing && item.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
        setError(t('Такое значение уже есть в справочнике.'))
        return
      }
      const text = read('description')
      const descriptions = (lore.descriptions ?? []).filter((entry) => entry.section !== section || entry.name !== editing)
      if (text) descriptions.push({ section, name, text })
      let next: WorldLore = { ...lore, descriptions, [section]: [...lore[section].filter((item) => item !== editing), name] }
      if (section === 'surnames') {
        const origin = surnameOrigins.find((item) => item === read('surname-origin')) ?? ''
        const locationId = read('surname-location')
        const dynasty = read('surname-dynasty')
        next.surnameDetails = [...(lore.surnameDetails ?? []).filter((entry) => entry.name !== editing), {
          name, origin, usage: read('surname-usage'),
          ...(locationId ? { locationId } : {}),
          ...(dynasty ? { dynasty } : {}),
        }]
      }
      if (section === 'dynasties') {
        const start = read('house-start')
        const end = read('house-end')
        const startYear = start ? Number(start) : undefined
        const endYear = end ? Number(end) : undefined
        if (!validHouseYears(startYear, endYear)) {
          setError(t('Проверьте порядок годов существования рода.'))
          return
        }
        next.houseDetails = [...(lore.houseDetails ?? []).filter((entry) => entry.name !== editing), {
          name, startYear, endYear,
          surnameInheritance: surnameInheritanceRules.find(([rule]) => rule === read('house-inheritance'))?.[0],
          locationIds: [...new Set(data.getAll('house-location').map(String))],
        }]
      }
      if (section === 'dynasties' && editing && name !== editing && lore.surnameDetails) {
        next.surnameDetails = lore.surnameDetails.map((entry) =>
          entry.dynasty === editing ? { ...entry, dynasty: name } : entry)
      }
      if (section === 'classes') {
        const primary = abilities.filter(([key]) => data.getAll('class-primary-ability').includes(key)).map(([key]) => key)
        next.classPrimaryAbilities = [...(lore.classPrimaryAbilities ?? []).filter(entry => entry.name !== editing && entry.name !== name), { name, abilities: primary }]
        const icon = read('class-icon')
        next.classBadges = [...(lore.classBadges ?? []).filter(entry => entry.name !== editing && entry.name !== name), ...(validClassIcon(icon) ? [{ name, icon }] : [])]
        const levels = JSON.parse(read('class-levels') || '[]')
        next.classProgression = [...(lore.classProgression ?? []).filter((entry) => entry.name !== editing), { name, levels }]
      }
      if (section === 'spells' || section === 'abilities') {
        if (section === 'abilities' && editing && editing !== name) next = updateLoreAbilityLinks(next, editing, name)
        if (section === 'spells' && editing && editing !== name && lore.classProgression) {
          next.classProgression = lore.classProgression.map((entry) => ({
            ...entry, levels: entry.levels.map((level) => ({
              ...level, spells: level.spells.map((spell) => spell === editing ? name : spell),
            })),
          }))
        }
        const damageFormula = read('spell-damage')
        if (damageFormula && !parseDamageFormula(damageFormula)) {
          setError(t('Проверьте формулу урона. Пример: 1d8 + СИЛ + 5'))
          return
        }
        const readDuration = (key: string) => read(key)
          ? { amount: Number(read(key)), unit: read(key + '-unit') }
          : undefined
        const castingTime = readDuration('spell-casting')
        const cooldown = readDuration('spell-cooldown')
        if ((castingTime && !validSpellDuration(castingTime)) || (cooldown && !validSpellDuration(cooldown))) {
          setError(t('Введите неотрицательное время и выберите единицу измерения.'))
          return
        }
        const detailKey = section === 'spells' ? 'spellDetails' : 'abilityDetails'
        next[detailKey] = [...(powerDetails ?? []).filter((entry) => entry.name !== editing), {
          name, image: read('lore-image'), mana: read('mana') ? Number(read('mana')) : null,
          school: read('spell-school') || undefined, damageFormula: damageFormula || undefined,
          castingTime, cooldown,
          ...(abilitySection ? {
            stamina: read('stamina') ? Number(read('stamina')) : undefined,
            armorBonus: read('power-armor-bonus') ? Number(read('power-armor-bonus')) : undefined,
            statBonuses: readAbilityScores(data, 'power-stat-'),
          } : {}),
          components: spellComponents.filter((component) => data.getAll('components').includes(component)),
          componentTexts: Object.fromEntries(spellComponents.map(component => [component, read('component-text-' + component)])),
        }]
      }
      if (section === 'races') {
        const prior = lore.raceDetails?.find((entry) => entry.name === editing)
        const lifespan = readRaceMeasure(data, 'lifespan', prior?.lifespan)
        const height = readRaceMeasure(data, 'height', prior?.height)
        if (lifespan === null || height === null) {
          setError(t('Укажите целые числа. Конец диапазона должен быть не меньше начала.'))
          return
        }
        next.raceDetails = [...(lore.raceDetails ?? []).filter((entry) => entry.name !== editing), {
          ...readMovement(data), name, image: read('lore-image'), lifespan, height,
          abilityNames: data.getAll('ability-names').map(String),
          size: read('size'), bonuses: read('bonuses'), debuffs: read('debuffs'),
          abilityBonuses: readAbilityScores(data, 'race-bonus-'),
          abilityPenalties: readAbilityScores(data, 'race-penalty-'),
        }]
      }
      setSelectedId(name)
      persist(next, createLoreRename(section, editing, name))
    }
  }

  function remove(id: string) {
    const inUse = section === 'backgrounds' && timeline.characters?.some(person => person.backgroundId === id)
    if (!window.confirm(t(inUse ? 'Удалить предысторию? Она исчезнет из карточек связанных персонажей.' : 'Удалить запись из справочника?'))) return
    persist({
      ...(section === 'abilities' ? updateLoreAbilityLinks(lore, id) : lore),
      ...(section === 'abilities' ? { abilityDetails: lore.abilityDetails?.filter((entry) => entry.name !== id) } : {}),
      ...(section === 'surnames' ? { surnameDetails: lore.surnameDetails?.filter((entry) => entry.name !== id) } : {}),
      ...(section === 'dynasties' ? { houseDetails: lore.houseDetails?.filter((entry) => entry.name !== id),
        surnameDetails: lore.surnameDetails?.map((entry) =>
        entry.dynasty === id ? { ...entry, dynasty: undefined } : entry) } : {}),
      ...(section === 'races' ? { raceDetails: lore.raceDetails?.filter((entry) => entry.name !== id) } : {}),
      ...(section === 'classes' ? { classProgression: lore.classProgression?.filter((entry) => entry.name !== id), classBadges: lore.classBadges?.filter(entry => entry.name !== id), classPrimaryAbilities: lore.classPrimaryAbilities?.filter(entry => entry.name !== id) } : {}),
      ...(section === 'spells' ? { spellDetails: lore.spellDetails?.filter((entry) => entry.name !== id),
        classProgression: lore.classProgression?.map((entry) => ({
          ...entry, levels: entry.levels.map((level) => ({ ...level, spells: level.spells.filter((spell) => spell !== id) })),
        })) } : {}),
      descriptions: lore.descriptions?.filter((entry) => entry.section !== section || entry.name !== id),
      [section]: entries.filter((entry) => typeof entry === 'string' ? entry !== id : entry.id !== id),
    })
  }

  function linkedName(kind: LinkKind, id: string) {
    return loreTargets(timeline, kind).find((entry) => entry.id === id)?.name
  }

  return (
    <main className={`section-page lore-page${spellSection ? ' atlas-magic-page' : ''}`}>
      <h1>{t("Справочник мира")}</h1>
      <nav className="directory-actions lore-sections" aria-label={t("Разделы справочника")}>
        {sections.map(([key, title]) => (
          <button type="button" className="lore-toggle" key={key} aria-pressed={section === key} onClick={() => {
            if (navigate) navigate('#lore?section=' + key)
            else window.location.hash = 'lore?section=' + key
          }}>{t(title)}</button>
        ))}
      </nav>
      {archiveSection ? archive : <>
      {error && editing === null && <p role="alert">{error}</p>}
      <div className={`directory-layout${section === 'bestiary' ? ' bestiary-layout' : ''}${spellSection ? ' atlas-magic-layout' : ''}`}>
        <div className={spellSection ? 'magic-detail-page' : undefined}>
        {selected === undefined ? <div className={spellSection ? 'magic-empty-state' : undefined}>{spellSection && <><span aria-hidden="true">✧</span><h2>{label && t(label)}</h2></>}<p>{t("В разделе пока нет записей.")}</p></div> : [selected].map((entry) => {
          const id = entryId(entry)
          const controls = <>
            <button type="button" aria-label={t('Редактировать')} title={t('Редактировать')}
              onClick={() => { setError(''); setEditing(id) }}>{spellSection ? <EditIcon /> : t('Редактировать')}</button>{' '}
            <button type="button" aria-label={t('Удалить')} title={t('Удалить')}
              onClick={() => remove(id)}>{spellSection ? <TrashIcon /> : t('Удалить')}</button>
          </>
          if (typeof entry !== 'string' && 'abilities' in entry) {
            return <BestiaryCard key={id} beast={entry} controls={controls} lore={lore} />
          }
          if (section === 'backgrounds' && typeof entry !== 'string' && 'description' in entry) {
            return <BackgroundCard key={id} background={entry} controls={controls}
              characters={timeline.characters?.filter(person => person.backgroundId === id) ?? []} />
          }
          const name = entryName(entry)
          const details = section === 'surnames' ? lore.surnameDetails?.find((item) => item.name === name) : undefined
          const location = timeline.locations?.find((item) => item.id === details?.locationId)
          const spell = spellSection ? spellDetails.get(name) : undefined
          if (spellSection) return <MagicCard key={id} name={name} details={spell} description={glossaryDescription(lore, abilitySection ? 'abilities' : 'spells', name)} ability={abilitySection} controls={controls} />
          const race = section === 'races' ? lore.raceDetails?.find((item) => item.name === name) : undefined
          const raceEffects = race && appliedAbilityEffects(lore, undefined, undefined, race)
          const magic = section === 'races' || spellSection
          return <article key={id} className={magic ? 'archive-card item-card item-tooltip lore-magic-card' : 'directory-card'}
            style={magic ? { '--item-accent': '#f4d28d' } as CSSProperties : undefined}>
            {spellSection && <div className="item-image-frame">
              {spell?.image && <img className="atlas-entry-image" src={spell?.image} alt="" />}
            </div>}
            <h2 title={spellSection ? shortWikiDescription(glossaryDescription(lore, abilitySection ? 'abilities' : 'spells', name)) : undefined}>{section === 'classes' ? <ClassName name={name} lore={lore} /> : name}</h2>
            {spell?.school && <p className="item-rarity">{t('Школа магии')} · {spell.school}</p>}
            {spellSection && spell?.mana != null && <p className="item-rarity lore-mana">
              {t('Мана · ')}{spell?.mana}
            </p>}
            {abilitySection && spell?.stamina !== undefined && <p className="item-rarity lore-stamina">
              {t('Выносливость')} · {spell.stamina}
            </p>}
            {spellSection && spell && spell.components.length > 0 && <div className="spell-components">
              <span>{t('Компоненты')}</span>
              <ul className="spell-component-list">
                {spell.components.map((component) => <li key={component}>{t(component)}</li>)}
              </ul>
            </div>}
            {spell?.castingTime && <p>{t('Время произнесения')} · {formatSpellDuration(spell.castingTime)}</p>}
            {spell?.cooldown && <p>{t('Время восстановления')} · {formatSpellDuration(spell.cooldown)}</p>}
            {spell?.damageFormula && <ItemDamage key={spell.damageFormula} formula={spell.damageFormula} />}
            {abilitySection && !!spell?.armorBonus && <p>{t('Бонус к защите')} · +{spell.armorBonus}</p>}
            {abilitySection && <AbilityBonuses scores={spell?.statBonuses} />}
            {race && <MagicDetails race={race} />}
            {isGlossarySection(section) && <p className={spellSection ? 'archive-copy' : undefined} hidden={!glossaryDescription(lore, section, name)}>
              <WikiText text={glossaryDescription(lore, section, name)} />
            </p>}
            {details?.origin && <p><strong>{t("Происхождение")}</strong> · {t(details.origin)}</p>}
            {location && <p><strong>{t("Локация")}</strong> · <a href={'#lore?section=locations&entry=' + encodeURIComponent(location.id)}>{location.title}</a></p>}
            {section === 'dynasties' && <>
              <p><strong>{t('Количество персонажей')}</strong> · {timeline.characters?.filter(({ dynasty }) => sameHouse(dynasty, name)).length ?? 0}</p>
              <p><strong>{t('Годы существования')}</strong> · {houseYears(houseByName.get(name))}</p>
              {houseLocations(name).length > 0 && <section>
                <h3>{t('Владения')}</h3>
                <ul>{houseLocations(name).map(({ id, title, type }) => <li key={id}>
                  <a href={'#lore?section=locations&entry=' + encodeURIComponent(id)}>{title}</a>{type && ' · ' + type}
                </li>)}</ul>
              </section>}
            </>}
            {raceEffects && <AppliedAbilities effects={raceEffects} showStats />}
            {section === 'classes' && <ClassProgressionDetails
              levels={lore.classProgression?.find((entry) => entry.name === name)?.levels ?? []} />}
            {section === 'classes' && !!lore.classPrimaryAbilities?.find(entry => entry.name === name)?.abilities.length && <p><strong>Основные характеристики</strong> · {abilities.filter(([key]) => lore.classPrimaryAbilities?.find(entry => entry.name === name)?.abilities.includes(key)).map(([, title]) => t(title)).join(', ')}</p>}
            {details?.dynasty && <p><strong>{t("Род")}</strong> · {details.dynasty}</p>}
            {details?.usage && <p className="archive-copy"><strong>{t("Значение и правила ношения")}</strong><br /><WikiText text={details.usage} /></p>}
            {typeof entry !== 'string' && 'fields' in entry && traditionKind && (
              <>
                {entry.fields.map((value, index) => value && <p key={index}><strong>{t(fieldsByKind[traditionKind][index]!)}</strong> · <WikiText text={value} /></p>)}
                {entry.links.map(({ kind, id }) => <p key={kind + id}>
                  <a href={(kind === 'locations' ? '#lore?section=locations&' : '#' + kind + '?') + linkParameters[kind] + '=' + encodeURIComponent(id)}>{linkedName(kind, id)}</a>
                </p>)}
              </>
            )}
            {controls}
          </article>
        })}
        </div>
        <section className={`directory-table${pairedGroup ? ' magic-catalog-panel' : ''}`} aria-label={label && t(label)} style={pairedGroup ? { '--magic-catalog-paper': `url("${import.meta.env.BASE_URL}spell-elements/catalog-parchment.png")`, '--magic-tab-green': `url("${import.meta.env.BASE_URL}spell-elements/tab-green.png")`, '--magic-tab-idle': `url("${import.meta.env.BASE_URL}spell-elements/tab-idle.png")` } as CSSProperties : undefined}>
          {pairedGroup && <nav className="magic-catalog-tabs" aria-label={t(pairedGroup.label)}>
            {pairedGroup.sections.map((member) => <a key={member.id} href={referenceHref(member.id)} aria-current={section === member.id ? 'page' : undefined}><span>{t(member.label)}</span></a>)}
          </nav>}
          <div className="directory-actions">
            <button type="button" onClick={() => { setError(''); setEditing('') }}>{t(abilitySection ? 'Добавить способность' : spellSection ? 'Добавить заклинание' : 'Добавить запись')}</button>
          </div>
          {spellSection && <label className="magic-catalog-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></svg><input type="search" value={spellQuery} aria-label={t('Поиск по названию, школе или эффекту')} placeholder={t('Поиск по названию, школе или эффекту…')} onChange={(event) => setSpellQuery(event.currentTarget.value)} /><button type="button" aria-label={t('Очистить поиск')} onClick={() => setSpellQuery('')}>×</button></label>}
          {tableEntries.length > 0 ? (
            <div className="directory-table-scroll">
              <table>
                <thead><tr>
                  <th scope="col" aria-sort={spellSection ? spellSortDescending ? 'descending' : 'ascending' : undefined}>{spellSection ? <button type="button" onClick={() => setSpellSortDescending(!spellSortDescending)}>{t('Название')} {spellSortDescending ? '▼' : '▲'}</button> : t('Название')}</th>
                  {spellSection && <>
                    <th scope="col">{t('Школа')}</th>
                    <th scope="col">{t('Стоимость')}</th>
                  </>}
                  {section === 'dynasties' && <>
                    <th scope="col">{t('Количество персонажей')}</th>
                    <th scope="col">{t('Годы существования')}</th>
                    <th scope="col">{t('Владения')}</th>
                  </>}
                  {section === 'bestiary' && <>
                    <th scope="col">{t("Вид существа")}</th>
                    <th scope="col">{t("Опасность")}</th>
                    <th scope="col">{t("Уровень")}</th>
                  </>}
                </tr></thead>
                <tbody>{tableEntries.map((entry) => {
                  const name = entryName(entry)
                  const spell = spellSection ? spellDetails.get(name) : undefined
                  return <tr key={entryId(entry)} data-selected={entry === selected}>
                    <td><button className={spellSection ? 'directory-select directory-select-link' : 'directory-select'} type="button" aria-pressed={entry === selected}
                      title={spellSection ? shortWikiDescription(glossaryDescription(lore, abilitySection ? 'abilities' : 'spells', name)) : undefined}
                      onClick={() => setSelectedId(entryId(entry))}>{spellSection && <span className="magic-catalog-icon" aria-hidden="true">{spell?.image ? <img src={spell.image} alt="" /> : '✧'}</span>}{section === 'classes' ? <ClassName name={name} lore={lore} /> : spellSection ? <span className="magic-catalog-name">{name}</span> : name}</button></td>
                    {spellSection && <>
                      <td className="magic-catalog-school" data-school={spell?.school?.toLocaleLowerCase()}>{spell?.school || '—'}</td>
                      <td><MagicCost mana={spell?.mana} stamina={spell?.stamina} ability={abilitySection} /></td>
                    </>}
                    {section === 'dynasties' && typeof entry === 'string' && <>
                      <td>{timeline.characters?.filter(({ dynasty }) => sameHouse(dynasty, entry)).length ?? 0}</td>
                      <td>{houseYears(houseByName.get(entry))}</td>
                      <td>{houseLocations(entry).map(({ title }) => title).join(', ') || '—'}</td>
                    </>}
                    {typeof entry !== 'string' && 'abilities' in entry && <>
                      <td>{entry.type || '—'}</td>
                      <td>{entry.combat?.challenge || '—'}</td>
                      <td>{entry.combat?.level || '—'}</td>
                    </>}
                  </tr>
                })}</tbody>
              </table>
            </div>
          ) : entries.length > 0 && <p>{t('По этому запросу ничего не найдено.')}</p>}
        </section>
      </div>
      {section === 'dynasties' && typeof selected === 'string' && <HouseTree key={selected} house={selected} timeline={timeline} save={saveCharacters} />}
      {editing !== null && (
        <CreationDialog onCancel={cancelDraft}>
          <h2 id="creation-dialog-title">{section === 'backgrounds'
            ? t(background ? 'Редактировать предысторию' : 'Новая предыстория') : label && t(label)}</h2>
          <form onSubmit={submit}>
            <p><label>{t("Название ")}<input name="name" required maxLength={section === 'backgrounds' ? 120 : undefined}
              defaultValue={tradition?.name ?? beast?.name ?? background?.name ?? editing} /></label></p>
            {section === 'backgrounds' && <BackgroundFields background={background} />}
            {section === 'classes' && <ClassIconPicker key={'class-icon:' + editing} initial={lore.classBadges?.find(entry => entry.name === editing)?.icon} />}
            {section === 'classes' && <fieldset className="class-primary-abilities"><legend>Основные характеристики класса</legend><p>Можно выбрать несколько характеристик.</p><div>{abilities.map(([key, title]) => <label key={key}><input type="checkbox" name="class-primary-ability" value={key} defaultChecked={lore.classPrimaryAbilities?.find(entry => entry.name === editing)?.abilities.includes(key) ?? false} />{t(title)}</label>)}</div></fieldset>}
            {isGlossarySection(section) && (
              <p><label>{t("Описание")}<br /><textarea name="description" rows={4}
                defaultValue={glossaryDescription(lore, section, editing)} /></label></p>
            )}
            {section === 'surnames' && (
              <fieldset>
                <legend>{t("Происхождение фамилии")}</legend>
                <p><label>{t("Тип происхождения ")}<select name="surname-origin" defaultValue={surname?.origin ?? ''}>
                  <option value="">{t("Не указан")}</option>
                  {surnameOrigins.filter(Boolean).map((origin) => <option key={origin} value={origin}>{t(origin)}</option>)}
                </select></label></p>
                <p><label>{t("Связанная локация ")}<select name="surname-location" defaultValue={surname?.locationId ?? ''}>
                  <option value="">{t("Не указана")}</option>
                  {(timeline.locations ?? []).map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
                </select></label></p>
                <p><label>{t("Связанный род ")}<select name="surname-dynasty" defaultValue={surname?.dynasty ?? ''}>
                  <option value="">{t("Не указана")}</option>
                  {lore.dynasties.map((dynasty) => <option key={dynasty}>{dynasty}</option>)}
                </select></label></p>
                <p><label>{t("Значение и кто вправе носить фамилию")}<br />
                  <textarea name="surname-usage" rows={3} defaultValue={surname?.usage} />
                </label></p>
              </fieldset>
            )}
            {section === 'dynasties' && <>
              <p><label>{t('Наследование фамилии')} <select name="house-inheritance" defaultValue={house?.surnameInheritance ?? ''}>
                <option value="">{t('Не указано')}</option>
                {surnameInheritanceRules.map(([rule, label]) => <option value={rule} key={rule}>{t(label)}</option>)}
              </select></label></p>
              <p><label>{t('Системный год основания')} <input type="number" step={1} name="house-start" defaultValue={house?.startYear} /></label></p>
              <p><label>{t('Системный год окончания')} <input type="number" step={1} name="house-end" defaultValue={house?.endYear} /></label></p>
              <fieldset>
                <legend>{t('Владения (локации и провинции)')}</legend>
                {timeline.locations?.length ? timeline.locations.map(({ id, title, type }) => <div key={id}>
                  <label><input type="checkbox" name="house-location" value={id} defaultChecked={house?.locationIds.includes(id)} />{' '}
                    {title}{type && ' · ' + type}</label>
                </div>) : <p>{t('В разделе пока нет записей.')}</p>}
              </fieldset>
            </>}
            {section === 'races' && <>
              <RaceFields race={lore.raceDetails?.find(({ name }) => name === editing)} />
              <AbilityPicker initial={lore.raceDetails?.find(({ name }) => name === editing)?.abilityNames} options={lore.abilities} />
            </>}
            {section === 'classes' && <ClassProgressionFields key={'class-progression:' + editing}
              initial={lore.classProgression?.find(({ name }) => name === editing)?.levels} spells={lore.spells} abilities={lore.abilities} />}
            {spellSection && <SpellFields ability={abilitySection} spell={editing ? spellDetails.get(editing) : undefined} />}
            {traditionKind && (
              <>
                {fieldsByKind[traditionKind].map((field, index) => (
                  <p key={field}><label>{t(field)}<br /><textarea name={'field-' + index} defaultValue={tradition?.fields[index]} /></label></p>
                ))}
              </>
            )}
            {section === 'bestiary' && (
              <>
                <ImageField name="beast-image" label={t("Изображение существа")} initial={beast?.image} largeIllustration />
                <p><label>{t("Вид существа ")}<input name="beast-type" defaultValue={beast?.type} /></label></p>
                <p><label>{t("Описание")}<br /><textarea name="description" rows={4} defaultValue={beast?.description} /></label></p>
                <AbilityPicker initial={beast?.abilityNames} options={lore.abilities} />
                <AbilityFields scores={beast?.abilities} />
                <BeastCombatFields combat={beast?.combat} />
                <MovementFields movement={beast} legacySpeed={beast?.combat?.speed} />
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button type="submit">{t("Сохранить")}</button>{' '}
            <button type="button" onClick={cancelDraft}>{t("Отмена")}</button>
          </form>
        </CreationDialog>
      )}
      </>}
    </main>
  )
}
